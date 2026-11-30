"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { ATTACHMENT_BUCKET, attachmentPath, attachmentProblem } from "./attachments";
import {
  DETAIL_FIELDS,
  FIELDS,
  getField,
  parseValue,
  RECORD_FIELDS,
  type DetailField,
  type RecordField,
  type FieldId,
  type StoredValue,
} from "./editable";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const NOT_FOUND = "That item no longer exists. Refresh the page and try again.";

export interface UpdateFieldInput {
  vehicleId: string;
  field: FieldId;
  /** Raw text from the input; validated and converted here. */
  raw: string;
  /** Row id for list rows (records, fill-ups, mods, upcoming) and drivers. */
  rowId?: string;
  /** Element index for JSON list fields (torque specs, fluids). */
  index?: number;
}

/**
 * Saves one field. The client only names a field from the registry; the table,
 * column and validation all come from the server-side copy of that registry.
 * RLS still guarantees every write is limited to the signed-in user's rows.
 */
export async function updateField(input: UpdateFieldInput): Promise<{ error?: string }> {
  const def = getField(input.field);
  if (!def || !UUID_RE.test(input.vehicleId)) return { error: "Invalid request." };
  if (typeof input.raw !== "string") return { error: "Invalid request." };

  const parsed = parseValue(def.kind, input.raw, def.label);
  if (!parsed.ok) return { error: parsed.error };
  const value = parsed.value;

  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims) return { error: "Your session expired. Sign in again." };

  const { vehicleId } = input;
  const store = def.store;
  let error: { message: string } | null = null;
  let found = true;

  switch (store.in) {
    case "vehicle": {
      const res = await supabase.from("vehicles").update({ [store.column]: value }).eq("id", vehicleId).select("id");
      error = res.error;
      found = !!res.data?.length;
      break;
    }

    case "single": {
      // Creates the row the first time a field in a missing section is saved.
      const res = await supabase
        .from(store.table)
        .upsert({ vehicle_id: vehicleId, [store.column]: value }, { onConflict: "vehicle_id" })
        .select("vehicle_id");
      error = res.error;
      found = !!res.data?.length;
      break;
    }

    case "tires": {
      const current = await supabase
        .from("tire_sets")
        .select("id")
        .eq("vehicle_id", vehicleId)
        .eq("is_current", true)
        .maybeSingle();
      if (current.error) {
        error = current.error;
        break;
      }
      const res = current.data
        ? await supabase.from("tire_sets").update({ [store.column]: value }).eq("id", current.data.id).select("id")
        : await supabase
            .from("tire_sets")
            .insert({ vehicle_id: vehicleId, is_current: true, [store.column]: value })
            .select("id");
      error = res.error;
      found = !!res.data?.length;
      break;
    }

    case "row": {
      if (!input.rowId || !UUID_RE.test(input.rowId)) return { error: "Invalid request." };
      const res = await supabase
        .from(store.table)
        .update({ [store.column]: value })
        .eq("id", input.rowId)
        .eq("vehicle_id", vehicleId)
        .select("id");
      error = res.error;
      found = !!res.data?.length;
      break;
    }

    case "driver": {
      if (!input.rowId || !UUID_RE.test(input.rowId)) return { error: "Invalid request." };
      const res = await supabase.from("drivers").update({ [store.column]: value }).eq("id", input.rowId).select("id");
      error = res.error;
      found = !!res.data?.length;
      break;
    }

    case "vehicleDriver": {
      if (!input.rowId || !UUID_RE.test(input.rowId)) return { error: "Invalid request." };
      // A vehicle has one primary driver: demote the current one first.
      if (value === "primary") {
        const demote = await supabase
          .from("vehicle_drivers")
          .update({ role: "secondary" })
          .eq("vehicle_id", vehicleId)
          .eq("role", "primary")
          .neq("driver_id", input.rowId);
        if (demote.error) {
          error = demote.error;
          break;
        }
      }
      const res = await supabase
        .from("vehicle_drivers")
        .update({ role: value })
        .eq("vehicle_id", vehicleId)
        .eq("driver_id", input.rowId)
        .select("driver_id");
      error = res.error;
      found = !!res.data?.length;
      break;
    }

    case "json": {
      const index = input.index;
      if (typeof index !== "number" || !Number.isInteger(index) || index < 0) return { error: "Invalid request." };
      const current = await supabase.from("vehicles").select(store.column).eq("id", vehicleId).maybeSingle();
      if (current.error) {
        error = current.error;
        break;
      }
      const list = (current.data as Record<string, unknown> | null)?.[store.column];
      if (!Array.isArray(list) || index >= list.length) {
        found = false;
        break;
      }
      const next = list.map((item, i) => {
        if (i !== index) return item;
        const updated: Record<string, StoredValue> = { ...item };
        if (value === null) delete updated[store.key];
        else updated[store.key] = value;
        return updated;
      });
      const res = await supabase.from("vehicles").update({ [store.column]: next }).eq("id", vehicleId).select("id");
      error = res.error;
      found = !!res.data?.length;
      break;
    }
  }

  if (error) return { error: `Couldn't save: ${error.message}` };
  if (!found) return { error: NOT_FOUND };

  // Vehicle fields also appear in the garage switcher in the layout's top bar.
  revalidatePath("/dashboard", store.in === "vehicle" ? "layout" : "page");
  return {};
}

// ---------------------------------------------------------------------------
// Vehicle details (hero card modal)
// ---------------------------------------------------------------------------

export type UpdateDetailsResult = { ok: true } | { ok: false; fieldErrors: Partial<Record<DetailField, string>>; formError?: string };

/** Saves every hero-card field at once. Form inputs are named by field id. */
export async function updateVehicleDetails(vehicleId: string, formData: FormData): Promise<UpdateDetailsResult> {
  if (!UUID_RE.test(vehicleId)) return { ok: false, fieldErrors: {}, formError: "Invalid request." };

  const fieldErrors: Partial<Record<DetailField, string>> = {};
  const update: Record<string, StoredValue> = {};
  for (const id of DETAIL_FIELDS) {
    const def = FIELDS[id];
    const parsed = parseValue(def.kind, String(formData.get(id) ?? ""), def.label);
    if (!parsed.ok) fieldErrors[id] = parsed.error;
    else update[def.store.column] = parsed.value;
  }
  if (Object.keys(fieldErrors).length) return { ok: false, fieldErrors };

  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims) return { ok: false, fieldErrors: {}, formError: "Your session expired. Sign in again." };

  const { data, error } = await supabase.from("vehicles").update(update).eq("id", vehicleId).select("id");
  if (error) return { ok: false, fieldErrors: {}, formError: `Couldn't save: ${error.message}` };
  if (!data?.length) return { ok: false, fieldErrors: {}, formError: NOT_FOUND };

  revalidatePath("/dashboard", "layout");
  return { ok: true };
}

// ---------------------------------------------------------------------------
// Service records (Records tab modal)
// ---------------------------------------------------------------------------

export type RecordResult = { ok: true } | { ok: false; fieldErrors: Partial<Record<RecordField, string>>; formError?: string };

/** Validates the modal's fields into column values. Form inputs are named by field id. */
function parseRecordForm(formData: FormData) {
  const fieldErrors: Partial<Record<RecordField, string>> = {};
  const values: Record<string, StoredValue> = {};
  for (const id of RECORD_FIELDS) {
    const def = FIELDS[id];
    const parsed = parseValue(def.kind, String(formData.get(id) ?? ""), def.label);
    if (!parsed.ok) fieldErrors[id] = parsed.error;
    else values[def.store.column] = parsed.value;
  }
  return { fieldErrors, values };
}

const ATTACHMENT_COLUMNS = ["attachment_path", "attachment_name", "attachment_type", "attachment_size"] as const;

/**
 * Reads the dialog's "attachment" field: empty = leave as is, "remove" = clear it,
 * or JSON describing a file the browser already uploaded via prepareAttachmentUpload.
 */
function parseAttachmentField(
  formData: FormData,
  userId: string,
  vehicleId: string,
): { change: "keep" } | { change: "set"; columns: Record<string, StoredValue> } | { error: string } {
  const raw = String(formData.get("attachment") ?? "");
  if (!raw) return { change: "keep" };
  if (raw === "remove") return { change: "set", columns: Object.fromEntries(ATTACHMENT_COLUMNS.map((c) => [c, null])) };

  let file: { path?: unknown; name?: unknown; type?: unknown; size?: unknown };
  try {
    file = JSON.parse(raw);
  } catch {
    return { error: "Invalid request." };
  }
  const { path, name, type, size } = file;
  if (typeof path !== "string" || typeof name !== "string" || typeof type !== "string" || typeof size !== "number")
    return { error: "Invalid request." };
  // Only accept objects in this user's folder for this vehicle (the bucket policies enforce the user part too).
  if (!path.startsWith(`${userId}/${vehicleId}/`) || path.includes("..")) return { error: "Invalid request." };
  const problem = attachmentProblem({ name, type, size });
  if (problem) return { error: problem };

  return {
    change: "set",
    columns: { attachment_path: path, attachment_name: name.trim(), attachment_type: type, attachment_size: Math.round(size) },
  };
}

/** Best-effort removal of a Storage object that no record points to anymore. */
async function removeAttachmentObject(supabase: Awaited<ReturnType<typeof createClient>>, path: unknown) {
  if (typeof path === "string" && path) await supabase.storage.from(ATTACHMENT_BUCKET).remove([path]);
}

/**
 * Gives the browser a one-time URL to upload an attachment straight to Storage
 * (server action bodies are capped at 1 MB, so files don't pass through here).
 */
export async function prepareAttachmentUpload(
  vehicleId: string,
  file: { name: string; type: string; size: number },
): Promise<{ path: string; token: string } | { error: string }> {
  if (!UUID_RE.test(vehicleId)) return { error: "Invalid request." };
  const problem = attachmentProblem(file);
  if (problem) return { error: problem };

  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims?.sub;
  if (!userId) return { error: "Your session expired. Sign in again." };

  const path = attachmentPath(userId, vehicleId, file.name);
  const { data, error } = await supabase.storage.from(ATTACHMENT_BUCKET).createSignedUploadUrl(path);
  if (error || !data) return { error: `Couldn't start the upload: ${error?.message ?? "unknown error"}` };
  return { path: data.path, token: data.token };
}

/** Inserts one service record. */
export async function addServiceRecord(vehicleId: string, formData: FormData): Promise<RecordResult> {
  if (!UUID_RE.test(vehicleId)) return { ok: false, fieldErrors: {}, formError: "Invalid request." };

  const { fieldErrors, values } = parseRecordForm(formData);
  if (Object.keys(fieldErrors).length) return { ok: false, fieldErrors };

  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims?.sub;
  if (!userId) return { ok: false, fieldErrors: {}, formError: "Your session expired. Sign in again." };

  const attachment = parseAttachmentField(formData, userId, vehicleId);
  if ("error" in attachment) return { ok: false, fieldErrors: {}, formError: attachment.error };
  if (attachment.change === "set") Object.assign(values, attachment.columns);

  // The (vehicle_id, user_id) foreign key plus RLS reject vehicles the user doesn't own.
  const { error } = await supabase.from("service_records").insert({ ...values, vehicle_id: vehicleId });
  if (error) return { ok: false, fieldErrors: {}, formError: `Couldn't save: ${error.message}` };

  revalidatePath("/dashboard", "page");
  return { ok: true };
}

/** Saves every field of an existing service record at once. */
export async function updateServiceRecord(vehicleId: string, recordId: string, formData: FormData): Promise<RecordResult> {
  if (!UUID_RE.test(vehicleId) || !UUID_RE.test(recordId)) return { ok: false, fieldErrors: {}, formError: "Invalid request." };

  const { fieldErrors, values } = parseRecordForm(formData);
  if (Object.keys(fieldErrors).length) return { ok: false, fieldErrors };

  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims?.sub;
  if (!userId) return { ok: false, fieldErrors: {}, formError: "Your session expired. Sign in again." };

  const attachment = parseAttachmentField(formData, userId, vehicleId);
  if ("error" in attachment) return { ok: false, fieldErrors: {}, formError: attachment.error };

  // Note the file being replaced or removed so it can be cleaned up after the save.
  let oldPath: unknown;
  if (attachment.change === "set") {
    const current = await supabase
      .from("service_records")
      .select("attachment_path")
      .eq("id", recordId)
      .eq("vehicle_id", vehicleId)
      .maybeSingle();
    if (current.error) return { ok: false, fieldErrors: {}, formError: `Couldn't save: ${current.error.message}` };
    oldPath = current.data?.attachment_path;
    Object.assign(values, attachment.columns);
  }

  const { data, error } = await supabase
    .from("service_records")
    .update(values)
    .eq("id", recordId)
    .eq("vehicle_id", vehicleId)
    .select("id");
  if (error) return { ok: false, fieldErrors: {}, formError: `Couldn't save: ${error.message}` };
  if (!data?.length) return { ok: false, fieldErrors: {}, formError: NOT_FOUND };

  if (oldPath && oldPath !== values.attachment_path) await removeAttachmentObject(supabase, oldPath);

  revalidatePath("/dashboard", "page");
  return { ok: true };
}

/** Permanently removes one service record. */
export async function deleteServiceRecord(vehicleId: string, recordId: string): Promise<{ error?: string }> {
  if (!UUID_RE.test(vehicleId) || !UUID_RE.test(recordId)) return { error: "Invalid request." };

  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims) return { error: "Your session expired. Sign in again." };

  const { data, error } = await supabase
    .from("service_records")
    .delete()
    .eq("id", recordId)
    .eq("vehicle_id", vehicleId)
    .select("id, attachment_path");
  if (error) return { error: `Couldn't delete: ${error.message}` };
  if (!data?.length) return { error: NOT_FOUND };

  await removeAttachmentObject(supabase, data[0].attachment_path);

  revalidatePath("/dashboard", "page");
  return {};
}
