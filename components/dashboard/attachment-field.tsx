"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Download, ExternalLink, FileText, Paperclip, X } from "lucide-react";
import { Label } from "@/components/ui/label";
import { ATTACHMENT_ACCEPT, attachmentProblem, attachmentUrl, formatBytes } from "@/lib/garage/attachments";
import type { ServiceRecord } from "@/lib/garage/types";
import { cn } from "@/lib/utils";
import { FieldError } from "./vehicle-form";

/** The attachment as the dialog sees it: the saved file, a newly picked one, or nothing. */
export type AttachmentValue = { kind: "saved" } | { kind: "new"; file: File } | { kind: "none" };

export function AttachmentField({
  recordId,
  saved,
  value,
  onChange,
  error,
  onError,
  disabled,
}: {
  recordId?: string;
  saved?: ServiceRecord["attachment"];
  value: AttachmentValue;
  onChange: (value: AttachmentValue) => void;
  error?: string;
  onError: (error: string | undefined) => void;
  disabled?: boolean;
}) {
  const id = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const preview = usePreviewUrl(value.kind === "new" ? value.file : undefined);

  const pick = (file: File | undefined) => {
    if (!file) return;
    const problem = attachmentProblem(file);
    onError(problem);
    if (!problem) onChange({ kind: "new", file });
  };

  const shown =
    value.kind === "new"
      ? { name: value.file.name, type: value.file.type, size: value.file.size, thumb: preview }
      : value.kind === "saved" && saved && recordId
        ? { ...saved, thumb: saved.type.startsWith("image/") ? attachmentUrl(recordId) : undefined }
        : undefined;

  return (
    <div className="grid min-w-0 grid-cols-1 content-start gap-1.5">
      <Label htmlFor={id}>
        Attachment<span className="ml-1 font-normal text-muted-foreground">(optional)</span>
      </Label>
      {/* No `name`: the file is uploaded to Storage separately, never posted with the form. */}
      <input
        ref={inputRef}
        id={id}
        type="file"
        accept={ATTACHMENT_ACCEPT}
        className="sr-only"
        tabIndex={-1}
        disabled={disabled}
        onChange={(e) => {
          pick(e.target.files?.[0]);
          e.target.value = ""; // allow picking the same file again after removing it
        }}
      />

      {shown ? (
        <div className={cn("flex items-center gap-3 rounded-md border p-2 pr-1.5", error && "border-red-500")}>
          <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded bg-muted">
            {shown.thumb ? (
              // eslint-disable-next-line @next/next/no-img-element -- signed/blob URLs, not optimizable
              <img src={shown.thumb} alt="" className="h-full w-full object-cover" />
            ) : (
              <FileText className="h-5 w-5 text-muted-foreground" aria-hidden />
            )}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium" title={shown.name}>
              {shown.name}
            </p>
            <p className="text-xs text-muted-foreground">
              {shown.type === "application/pdf" ? "PDF" : "Image"}
              {shown.size ? ` · ${formatBytes(shown.size)}` : ""}
              {value.kind === "new" && " · uploads when you save"}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-0.5">
            {value.kind === "saved" && recordId && (
              <>
                <IconLink href={attachmentUrl(recordId)} label="View" newTab>
                  <ExternalLink className="h-4 w-4" />
                </IconLink>
                <IconLink href={attachmentUrl(recordId, true)} label="Download">
                  <Download className="h-4 w-4" />
                </IconLink>
              </>
            )}
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              disabled={disabled}
              className="rounded px-2 py-1 text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
            >
              Replace
            </button>
            <button
              type="button"
              onClick={() => {
                onError(undefined);
                onChange({ kind: "none" });
              }}
              disabled={disabled}
              aria-label="Remove attachment"
              title="Remove"
              className="rounded p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          disabled={disabled}
          onClick={() => inputRef.current?.click()}
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            pick(e.dataTransfer.files?.[0]);
          }}
          className={cn(
            "flex items-center gap-3 rounded-md border border-dashed px-3 py-3 text-left transition-colors hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring",
            dragging && "border-foreground bg-muted/50",
            error && "border-red-500",
          )}
        >
          <Paperclip className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
          <span className="text-sm">
            <span className="font-medium">Attach a receipt or invoice</span>
            <span className="block text-xs text-muted-foreground">PDF or image, up to 10 MB. Click or drop a file here.</span>
          </span>
        </button>
      )}

      <FieldError error={error} />
    </div>
  );
}

function IconLink({ href, label, newTab, children }: { href: string; label: string; newTab?: boolean; children: React.ReactNode }) {
  return (
    <a
      href={href}
      target={newTab ? "_blank" : undefined}
      rel={newTab ? "noopener noreferrer" : undefined}
      aria-label={label}
      title={label}
      className="rounded p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
    >
      {children}
    </a>
  );
}

/** Object URL for previewing a picked image before it's uploaded. */
function usePreviewUrl(file: File | undefined) {
  const [url, setUrl] = useState<string>();
  useEffect(() => {
    if (!file?.type.startsWith("image/")) {
      setUrl(undefined);
      return;
    }
    const next = URL.createObjectURL(file);
    setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [file]);
  return url;
}
