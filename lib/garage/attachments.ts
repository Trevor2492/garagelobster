// Rules for service record attachments, shared by the dialog (instant feedback)
// and the server actions (authoritative checks). The Storage bucket enforces the
// same size and type limits; see the attachments migration.

export const ATTACHMENT_BUCKET = "service-attachments";
export const MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024;
export const ATTACHMENT_TYPES = ["application/pdf", "image/jpeg", "image/png", "image/webp", "image/gif"] as const;
export const ATTACHMENT_ACCEPT = ATTACHMENT_TYPES.join(",");
const MAX_NAME = 200;

export function isAllowedType(type: string): type is (typeof ATTACHMENT_TYPES)[number] {
  return (ATTACHMENT_TYPES as readonly string[]).includes(type);
}

/** Returns a user-facing problem with the file, or undefined if it's acceptable. */
export function attachmentProblem(file: { name: string; type: string; size: number }): string | undefined {
  if (!isAllowedType(file.type)) return "Attach a PDF or an image (JPG, PNG, WebP or GIF).";
  if (file.size <= 0) return "That file is empty.";
  if (file.size > MAX_ATTACHMENT_BYTES) return "Files can be up to 10 MB.";
  if (!file.name.trim() || file.name.length > MAX_NAME) return "Rename the file to something shorter and try again.";
  return undefined;
}

/** Storage path for a new upload. The first folder must be the user's id (see the bucket policies). */
export function attachmentPath(userId: string, vehicleId: string, fileName: string) {
  const safe = fileName.replace(/[^\w.-]+/g, "-").replace(/^-+|-+$/g, "").slice(-80) || "file";
  return `${userId}/${vehicleId}/${crypto.randomUUID()}-${safe}`;
}

export function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/** App route that redirects to a short-lived signed URL for viewing or downloading. */
export function attachmentUrl(recordId: string, download = false) {
  return `/dashboard/attachments/${recordId}${download ? "?download" : ""}`;
}
