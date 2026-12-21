import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { ATTACHMENT_BUCKET } from "@/lib/garage/attachments";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Deletes a vehicle (child rows cascade) and its service record attachments.
 * A route handler rather than a server action so the browser can send it with
 * `keepalive` while the tab closes. RLS limits it to the user's own vehicles.
 */
export async function DELETE(_request: NextRequest, { params }: { params: Promise<{ vehicleId: string }> }) {
  const { vehicleId } = await params;
  if (!UUID_RE.test(vehicleId)) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims) return NextResponse.json({ error: "Sign in again." }, { status: 401 });

  // Collect file paths first; the cascade removes the rows that point to them.
  const { data: records } = await supabase
    .from("service_records")
    .select("attachment_path")
    .eq("vehicle_id", vehicleId)
    .not("attachment_path", "is", null);

  const { data: deleted, error } = await supabase.from("vehicles").delete().eq("id", vehicleId).select("id");
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  if (!deleted?.length) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const paths = (records ?? []).map((r) => r.attachment_path as string);
  if (paths.length) await supabase.storage.from(ATTACHMENT_BUCKET).remove(paths);

  return new NextResponse(null, { status: 204 });
}
