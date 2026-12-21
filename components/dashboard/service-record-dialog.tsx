"use client";

import { useId, useState, useTransition } from "react";
import { Loader2, Trash2, Wrench } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { createClient } from "@/lib/supabase/client";
import { ATTACHMENT_BUCKET } from "@/lib/garage/attachments";
import {
  addServiceRecord,
  deleteServiceRecord,
  prepareAttachmentUpload,
  updateServiceRecord,
} from "@/lib/garage/edit-actions";
import { FIELDS, parseValue, RECORD_FIELDS, sanitizeNumeric, type RecordField } from "@/lib/garage/editable";
import type { ServiceRecord, Vehicle } from "@/lib/garage/types";
import { cn } from "@/lib/utils";
import { categoryFor, splitServices } from "@/lib/garage/services";
import { AttachmentField, type AttachmentValue } from "./attachment-field";
import { ServicePicker } from "./service-picker";
import { FieldError, TextField } from "./vehicle-form";

type Errors = Partial<Record<RecordField, string>>;

const CATEGORIES = FIELDS["record.category"].kind.options;
// Stacked on mobile: half the modal, but never under 180px (or wider than the modal).
const HALF_WIDTH = "max-w-[max(50%,180px)] sm:max-w-none";

/** Today's date in the user's time zone, as YYYY-MM-DD. */
function localToday() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

// Mileage and cost show formatted ("40,500", "$48.60") except while being edited.
// The server's parser accepts either form, so the formatted text submits as-is.
const unformat = (value: string) => value.replace(/[$,\s]/g, "");

function formatMileage(raw: string) {
  const n = Number(unformat(raw));
  return raw && Number.isFinite(n) ? n.toLocaleString("en-US") : raw;
}

function formatCost(raw: string) {
  const clean = unformat(raw);
  const n = Number(clean);
  if (!clean || clean === "." || !Number.isFinite(n)) return raw;
  return `$${n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

/** Adds a new service record, or edits `record` when one is given. */
export function ServiceRecordDialog({
  vehicle,
  record,
  open,
  onOpenChange,
}: {
  vehicle: Vehicle;
  record?: ServiceRecord;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl">
        {/* Remount the form each time the dialog opens so it starts from the saved values (or blank). */}
        {open && <ServiceRecordForm vehicle={vehicle} record={record} onDone={() => onOpenChange(false)} />}
      </DialogContent>
    </Dialog>
  );
}

function ServiceRecordForm({
  vehicle,
  record,
  onDone,
}: {
  vehicle: Vehicle;
  record?: ServiceRecord;
  onDone: () => void;
}) {
  const editing = !!record;
  const [pending, startTransition] = useTransition();
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState<string>();
  const [services, setServices] = useState<string[]>(record ? splitServices(record.service) : []);
  const [category, setCategory] = useState<string>(record?.category ?? "other");
  // Picking services presets the category until the user chooses one themselves.
  // An existing record's category was already chosen, so leave it alone.
  const [categoryTouched, setCategoryTouched] = useState(editing);
  const [mileage, setMileage] = useState(formatMileage(String((record ? record.mileage : vehicle.mileage) || "")));
  const [cost, setCost] = useState(record ? formatCost(String(record.cost)) : "");
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [deleting, startDelete] = useTransition();
  const busy = pending || deleting;
  const [diy, setDiy] = useState(record?.diy ?? false);
  const diyId = useId();
  const categoryId = useId();
  const [attachment, setAttachment] = useState<AttachmentValue>(record?.attachment ? { kind: "saved" } : { kind: "none" });
  const [attachmentError, setAttachmentError] = useState<string>();
  const [uploading, setUploading] = useState(false);

  const submit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);

    // Same validation the server runs, so most mistakes show without a round trip.
    const clientErrors: Errors = {};
    for (const id of RECORD_FIELDS) {
      const def = FIELDS[id];
      const parsed = parseValue(def.kind, String(formData.get(id) ?? ""), def.label);
      if (!parsed.ok) clientErrors[id] = parsed.error;
    }
    setErrors(clientErrors);
    setFormError(undefined);
    if (Object.keys(clientErrors).length || attachmentError) return;

    startTransition(async () => {
      // A newly picked file goes straight to Storage first; the record then points at it.
      const storage = createClient().storage.from(ATTACHMENT_BUCKET);
      let uploadedPath: string | undefined;
      if (attachment.kind === "new") {
        const { file } = attachment;
        setUploading(true);
        const prep = await prepareAttachmentUpload(vehicle.id, { name: file.name, type: file.type, size: file.size });
        const upload =
          "error" in prep
            ? { error: { message: prep.error } }
            : await storage.uploadToSignedUrl(prep.path, prep.token, file, { contentType: file.type });
        setUploading(false);
        if (upload.error || "error" in prep) {
          setAttachmentError(`Couldn't upload the file: ${upload.error?.message ?? "unknown error"}`);
          return;
        }
        uploadedPath = prep.path;
        formData.set("attachment", JSON.stringify({ path: prep.path, name: file.name, type: file.type, size: file.size }));
      } else if (attachment.kind === "none" && record?.attachment) {
        formData.set("attachment", "remove");
      }

      const result = record
        ? await updateServiceRecord(vehicle.id, record.id, formData)
        : await addServiceRecord(vehicle.id, formData);
      if (!result.ok) {
        // Don't leave an orphaned upload behind if the record didn't save.
        if (uploadedPath) await storage.remove([uploadedPath]);
        setErrors(result.fieldErrors);
        setFormError(result.formError);
        return;
      }
      onDone();
    });
  };

  const confirmDelete = () => {
    if (!record) return;
    setFormError(undefined);
    startDelete(async () => {
      const result = await deleteServiceRecord(vehicle.id, record.id);
      if (result.error) {
        setFormError(result.error);
        setConfirmingDelete(false);
        return;
      }
      onDone();
    });
  };

  return (
    <form onSubmit={submit} noValidate className="flex min-h-0 flex-col">
      <div className="relative flex h-32 shrink-0 items-center justify-center border-b bg-[radial-gradient(ellipse_at_center,hsl(var(--muted))_0%,transparent_70%)] sm:h-36">
        <div className="flex h-16 w-16 items-center justify-center rounded-2xl border bg-card shadow-sm">
          <Wrench className="h-7 w-7 text-muted-foreground" aria-hidden />
        </div>
      </div>

      <div className="min-h-0 overflow-y-auto px-6 pb-2 pt-5">
        <DialogTitle>{editing ? "Edit service record" : "Add service record"}</DialogTitle>
        <DialogDescription className="mt-1">
          {editing
            ? `Update this record for your ${vehicle.year} ${vehicle.make} ${vehicle.model}.`
            : `Log work done on your ${vehicle.year} ${vehicle.make} ${vehicle.model}.`}
        </DialogDescription>

        <div className="mt-6 grid grid-cols-1 gap-4">
          <ServicePicker
            name="record.service"
            label="Services"
            value={services}
            onChange={(next) => {
              setServices(next);
              if (!categoryTouched) setCategory(categoryFor(next) ?? "other");
            }}
            error={errors["record.service"]}
          />

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-3">
            <TextField
              name="record.date"
              className={HALF_WIDTH}
              label="Date"
              type="date"
              error={errors["record.date"]}
              defaultValue={record?.date ?? localToday()}
            />
            <TextField
              name="record.mileage"
              className={HALF_WIDTH}
              label="Mileage"
              error={errors["record.mileage"]}
              inputMode="numeric"
              maxLength={7}
              placeholder="61,000"
              value={mileage}
              onFocus={() => setMileage(unformat)}
              onBlur={() => setMileage(formatMileage)}
              onChange={(e) => setMileage(sanitizeNumeric(FIELDS["record.mileage"].kind, e.target.value))}
            />
          </div>

          <div className="grid min-w-0 grid-cols-1 content-start gap-1.5">
            <Label htmlFor={categoryId}>Category</Label>
            <input type="hidden" name="record.category" value={category} />
            <Select
              value={category}
              onValueChange={(v) => {
                setCategory(v);
                setCategoryTouched(true);
              }}
            >
              <SelectTrigger
                id={categoryId}
                aria-invalid={errors["record.category"] ? true : undefined}
                className={cn(errors["record.category"] && "border-red-500 focus-visible:ring-red-500")}
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {CATEGORIES.map((c) => (
                  <SelectItem key={c.value} value={c.value}>
                    {c.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <FieldError error={errors["record.category"]} />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-3">
            <TextField
              name="record.performed_by"
              label="Performed by"
              optional
              error={errors["record.performed_by"]}
              maxLength={60}
              defaultValue={record?.performedBy}
              placeholder={diy ? "Me" : "Valvoline"}
            />
            <TextField
              name="record.cost"
              className={HALF_WIDTH}
              label="Cost"
              error={errors["record.cost"]}
              inputMode="decimal"
              maxLength={11}
              placeholder="$0.00"
              value={cost}
              onFocus={() => setCost(unformat)}
              onBlur={() => setCost(formatCost)}
              onChange={(e) => setCost(sanitizeNumeric(FIELDS["record.cost"].kind, e.target.value))}
            />
          </div>

          <div className="flex items-center gap-2">
            <Checkbox id={diyId} checked={diy} onCheckedChange={(v) => setDiy(v === true)} />
            <Label htmlFor={diyId} className="cursor-pointer">
              I did this myself (DIY)
            </Label>
            <input type="hidden" name="record.diy" value={String(diy)} />
          </div>

          <AttachmentField
            recordId={record?.id}
            saved={record?.attachment}
            value={attachment}
            onChange={setAttachment}
            error={attachmentError}
            onError={setAttachmentError}
            disabled={busy}
          />

          {formError && (
            <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950 dark:text-red-300">
              {formError}
            </p>
          )}
        </div>
      </div>

      {confirmingDelete ? (
        <div
          role="alertdialog"
          aria-label="Confirm delete"
          className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t bg-red-50 px-6 py-4 dark:bg-red-950/40"
        >
          <p className="text-sm font-medium text-red-800 dark:text-red-200">
            Delete this record? This can&rsquo;t be undone.
          </p>
          <div className="ml-auto flex gap-2">
            <Button type="button" variant="outline" onClick={() => setConfirmingDelete(false)} disabled={deleting} autoFocus>
              Keep it
            </Button>
            <Button type="button" variant="destructive" onClick={confirmDelete} disabled={deleting}>
              {deleting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {deleting ? "Deleting…" : "Delete record"}
            </Button>
          </div>
        </div>
      ) : (
        <div className="flex shrink-0 items-center gap-2 border-t bg-muted/30 px-6 py-4">
          {editing && (
            <Button
              type="button"
              variant="ghost"
              onClick={() => setConfirmingDelete(true)}
              disabled={busy}
              className="-ml-3 text-red-600 hover:bg-red-50 hover:text-red-700 dark:text-red-400 dark:hover:bg-red-950 dark:hover:text-red-300"
            >
              <Trash2 />
              Delete
            </Button>
          )}
          <div className="ml-auto flex gap-2">
            <Button type="button" variant="outline" onClick={onDone} disabled={busy}>
              Cancel
            </Button>
            <Button type="submit" disabled={busy}>
              {pending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {uploading ? "Uploading…" : editing ? (pending ? "Saving…" : "Save") : pending ? "Adding…" : "Add record"}
            </Button>
          </div>
        </div>
      )}
    </form>
  );
}
