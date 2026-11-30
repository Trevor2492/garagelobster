import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { ATTACHMENT_BUCKET } from "@/lib/garage/attachments";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Opens a service record's attachment: redirects to a signed URL that expires
 * in a minute. `?download` asks the browser to save the file instead of showing it.
 * RLS on service_records means a user can only resolve their own records.
 */
export async function GET(request: NextRequest, { params }: { params: Promise<{ recordId: string }> }) {
  const { recordId } = await params;
  if (!UUID_RE.test(recordId)) return new NextResponse("Not found", { status: 404 });

  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims) return NextResponse.redirect(new URL("/auth/login", request.url));

  const { data: record } = await supabase
    .from("service_records")
    .select("attachment_path, attachment_name")
    .eq("id", recordId)
    .maybeSingle();
  if (!record?.attachment_path) return new NextResponse("This record has no attachment.", { status: 404 });

  const download = request.nextUrl.searchParams.has("download");
  const { data, error } = await supabase.storage
    .from(ATTACHMENT_BUCKET)
    .createSignedUrl(record.attachment_path, 60, download ? { download: record.attachment_name ?? true } : undefined);
  if (error || !data) return new NextResponse("Couldn't open the attachment. Try again.", { status: 502 });

  const response = NextResponse.redirect(data.signedUrl);
  response.headers.set("Cache-Control", "no-store");
  return response;
}
