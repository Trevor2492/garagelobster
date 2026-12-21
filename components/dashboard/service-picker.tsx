"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Check, ChevronDown, Plus, Search, X } from "lucide-react";
import { Label } from "@/components/ui/label";
import { Popover, PopoverAnchor, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { joinServices, SERVICE_GROUPS } from "@/lib/garage/services";
import { cn } from "@/lib/utils";
import { FieldError } from "./vehicle-form";

const MAX_CUSTOM = 60;

type Option = { key: string; label: string; custom?: boolean };

/**
 * Searchable multi-select of common services. Anything typed that isn't in the
 * list can be added as a custom service. The joined selection is submitted
 * through a hidden input named `name`.
 */
export function ServicePicker({
  name,
  label,
  value,
  onChange,
  error,
}: {
  name: string;
  label: string;
  value: string[];
  onChange: (services: string[]) => void;
  error?: string;
}) {
  const id = useId();
  const listId = `${id}-list`;
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const listRef = useRef<HTMLDivElement>(null);
  const fieldRef = useRef<HTMLDivElement>(null);
  const prevCount = useRef(value.length);

  const selected = useMemo(() => new Set(value.map((s) => s.toLowerCase())), [value]);
  const q = query.trim().toLowerCase();

  // Selected custom entries aren't in the catalog, so list them first to keep them toggleable.
  const groups = useMemo(() => {
    const catalog = new Set(SERVICE_GROUPS.flatMap((g) => g.services.map((s) => s.toLowerCase())));
    const custom = value.filter((s) => !catalog.has(s.toLowerCase()));
    const all = [...(custom.length ? [{ label: "Custom", services: custom }] : []), ...SERVICE_GROUPS];
    return all
      .map((g) => ({ label: g.label, services: g.services.filter((s) => !q || s.toLowerCase().includes(q)) }))
      .filter((g) => g.services.length);
  }, [value, q]);

  const exactMatch = groups.some((g) => g.services.some((s) => s.toLowerCase() === q));
  const customLabel = query.trim().replace(/,/g, "").slice(0, MAX_CUSTOM);
  const options: Option[] = [
    ...groups.flatMap((g) => g.services.map((s) => ({ key: `${g.label}:${s}`, label: s }))),
    ...(customLabel && !exactMatch ? [{ key: "__custom", label: customLabel, custom: true }] : []),
  ];

  // Keep the highlighted option valid as the filter changes.
  useEffect(() => setActive(0), [q]);
  useEffect(() => {
    listRef.current?.querySelector(`[data-index="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [active]);

  // The chip box scrolls once it's full; keep newly added services in view.
  useEffect(() => {
    if (value.length > prevCount.current && fieldRef.current) fieldRef.current.scrollTop = fieldRef.current.scrollHeight;
    prevCount.current = value.length;
  }, [value.length]);

  const toggle = (service: string) => {
    const lower = service.toLowerCase();
    onChange(selected.has(lower) ? value.filter((s) => s.toLowerCase() !== lower) : [...value, service]);
  };

  const choose = (option: Option) => {
    toggle(option.label);
    if (option.custom) setQuery("");
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((i) => Math.min(i + 1, options.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((i) => Math.max(i - 1, 0));
    } else if (e.key === "Enter") {
      e.preventDefault();
      const option = options[active];
      if (option) choose(option);
    } else if (e.key === "Backspace" && !query && value.length) {
      onChange(value.slice(0, -1));
    }
  };

  let index = -1;

  // min-w-0 + grid-cols-1 let long chips truncate instead of widening the parent form column.
  return (
    <div className="grid min-w-0 grid-cols-1 content-start gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      <input type="hidden" name={name} value={joinServices(value)} />

      <Popover
        open={open}
        onOpenChange={(next) => {
          setOpen(next);
          if (!next) setQuery("");
        }}
      >
        <PopoverAnchor asChild>
          <div
            ref={fieldRef}
            className={cn(
              // Capped at ~3 rows of chips so the dropdown below always fits; the rest scrolls.
              "flex max-h-[5.75rem] min-h-10 w-full flex-wrap items-center gap-1 overflow-y-auto rounded-md border border-input bg-transparent py-1 pl-1.5 pr-1 shadow-sm transition-colors has-[:focus-visible]:ring-1 has-[:focus-visible]:ring-ring",
              error && "border-red-500 has-[:focus-visible]:ring-red-500",
            )}
          >
            {value.map((s) => (
              <span
                key={s}
                className="inline-flex max-w-full items-center gap-1 rounded-md bg-muted py-0.5 pl-2 pr-1 text-sm font-medium"
              >
                <span className="truncate">{s}</span>
                <button
                  type="button"
                  onClick={() => toggle(s)}
                  aria-label={`Remove ${s}`}
                  className="rounded p-0.5 text-muted-foreground hover:bg-background hover:text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            ))}
            <PopoverTrigger asChild>
              <button
                id={id}
                type="button"
                role="combobox"
                aria-expanded={open}
                aria-controls={listId}
                aria-invalid={error ? true : undefined}
                aria-describedby={error ? `${id}-error` : undefined}
                className="flex h-8 min-w-[8rem] flex-1 items-center justify-between gap-2 rounded px-1.5 text-left text-sm text-muted-foreground focus-visible:outline-none"
              >
                {value.length ? "Add more…" : "Choose services…"}
                <ChevronDown className="h-4 w-4 shrink-0 opacity-60" />
              </button>
            </PopoverTrigger>
          </div>
        </PopoverAnchor>

        <PopoverContent
          className="w-[var(--radix-popover-trigger-width)] p-0"
          collisionPadding={8}
          // Leave focus on the trigger so the search box doesn't grab focus (and pop the mobile keyboard).
          onOpenAutoFocus={(e) => e.preventDefault()}
          // The dialog's scroll lock swallows wheel/touch events outside it; this list is portaled out.
          onWheel={(e) => e.stopPropagation()}
          onTouchMove={(e) => e.stopPropagation()}
        >
          <div className="flex items-center gap-2 border-b px-3">
            <Search className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={onKeyDown}
              placeholder="Search or type a custom service"
              aria-label="Search services"
              aria-controls={listId}
              aria-activedescendant={options[active] ? `${id}-opt-${active}` : undefined}
              className="h-10 w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground"
            />
          </div>

          <div
            ref={listRef}
            id={listId}
            role="listbox"
            aria-multiselectable
            className="max-h-[min(18rem,calc(var(--radix-popover-content-available-height)_-_5.5rem))] overflow-y-auto p-1"
          >
            {groups.map((g) => (
              <div key={g.label} role="group" aria-label={g.label}>
                <div className="px-2 pb-1 pt-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  {g.label}
                </div>
                {g.services.map((s) => {
                  index += 1;
                  const i = index;
                  return (
                    <OptionRow
                      key={`${g.label}:${s}`}
                      id={`${id}-opt-${i}`}
                      index={i}
                      active={active === i}
                      selected={selected.has(s.toLowerCase())}
                      onHover={() => setActive(i)}
                      onSelect={() => choose({ key: s, label: s })}
                    >
                      {s}
                    </OptionRow>
                  );
                })}
              </div>
            ))}

            {customLabel && !exactMatch && (() => {
              const i = options.length - 1;
              return (
                <OptionRow
                  id={`${id}-opt-${i}`}
                  index={i}
                  active={active === i}
                  selected={false}
                  icon={<Plus className="h-4 w-4" />}
                  onHover={() => setActive(i)}
                  onSelect={() => choose({ key: "__custom", label: customLabel, custom: true })}
                >
                  Add “{customLabel}”
                </OptionRow>
              );
            })()}

            {!options.length && <p className="px-2 py-6 text-center text-sm text-muted-foreground">No matches.</p>}
          </div>

          <div className="flex items-center justify-between border-t px-3 py-2 text-xs text-muted-foreground">
            <span>{value.length ? `${value.length} selected` : "Pick as many as you need"}</span>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded px-2 py-1 font-medium text-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
            >
              Done
            </button>
          </div>
        </PopoverContent>
      </Popover>

      <FieldError id={`${id}-error`} error={error} />
    </div>
  );
}

function OptionRow({
  id,
  index,
  active,
  selected,
  icon,
  onHover,
  onSelect,
  children,
}: {
  id: string;
  index: number;
  active: boolean;
  selected: boolean;
  icon?: React.ReactNode;
  onHover: () => void;
  onSelect: () => void;
  children: React.ReactNode;
}) {
  return (
    <div
      id={id}
      role="option"
      aria-selected={selected}
      data-index={index}
      onMouseMove={onHover}
      // Keep focus in the search box so typing and arrow keys keep working.
      onMouseDown={(e) => e.preventDefault()}
      onClick={onSelect}
      className={cn(
        "flex cursor-pointer select-none items-center gap-2 rounded-sm px-2 py-1.5 text-sm",
        active && "bg-accent text-accent-foreground",
      )}
    >
      <span
        className={cn(
          "flex h-4 w-4 shrink-0 items-center justify-center rounded-sm border",
          selected ? "border-primary bg-primary text-primary-foreground" : "border-input",
          icon && "border-0 bg-transparent text-muted-foreground",
        )}
      >
        {icon ?? (selected && <Check className="h-3 w-3" />)}
      </span>
      {children}
    </div>
  );
}
