// Static, screenshot-style previews of dashboard panels for the landing page.
// All data here is made up; nothing is read from a real garage.

import { Camera, Paperclip } from "lucide-react";
import { Pill, Stat } from "@/components/dashboard/fields";

/** Browser-window chrome around a mockup so it reads as a screenshot. */
export function ScreenshotFrame({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <figure role="img" aria-label={label} className="overflow-hidden rounded-2xl border bg-card shadow-xl shadow-foreground/5">
      <div aria-hidden className="flex items-center gap-1.5 border-b bg-muted/40 px-4 py-3">
        <span className="h-2.5 w-2.5 rounded-full bg-foreground/15" />
        <span className="h-2.5 w-2.5 rounded-full bg-foreground/15" />
        <span className="h-2.5 w-2.5 rounded-full bg-foreground/15" />
      </div>
      <div aria-hidden className="pointer-events-none select-none p-5 sm:p-6">
        {children}
      </div>
    </figure>
  );
}

const Heading = ({ children }: { children: React.ReactNode }) => (
  <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">{children}</h3>
);

const Row = ({ children }: { children: React.ReactNode }) => (
  <li className="flex items-center gap-3 border-t py-2.5 text-sm first:border-t-0">{children}</li>
);

export function MaintenanceMockup() {
  const records = [
    { date: "Nov 2", service: "Oil & filter change", miles: "48,210 mi", cost: "$64", file: "receipt.pdf", diy: true },
    { date: "Sep 14", service: "Front brake pads", miles: "46,900 mi", cost: "$182", file: "pads.jpg", photo: true },
    { date: "Jul 30", service: "Tire rotation", miles: "45,750 mi", cost: "$25", file: "invoice.pdf" },
  ];
  return (
    <>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
        <Heading>Service records</Heading>
        <span className="text-sm text-muted-foreground">
          Next oil change <Pill tone="good">in 41 days</Pill>
        </span>
      </div>
      <ul>
        {records.map((r) => (
          <Row key={r.service}>
            <span className="w-14 shrink-0 text-muted-foreground">{r.date}</span>
            <span className="min-w-0 flex-1">
              <span className="block truncate font-medium">{r.service}</span>
              <span className="text-xs text-muted-foreground">{r.miles}</span>
            </span>
            <span className="hidden items-center gap-1 rounded-md border px-2 py-0.5 text-xs text-muted-foreground sm:inline-flex">
              {r.photo ? <Camera className="h-3 w-3" /> : <Paperclip className="h-3 w-3" />}
              {r.file}
            </span>
            <span className="w-12 text-right tabular-nums">{r.cost}</span>
          </Row>
        ))}
      </ul>
    </>
  );
}

export function FuelMockup() {
  // MPG per fill-up, oldest to newest.
  const mpg = [29.8, 31.2, 30.4, 32.6, 31.9, 33.1, 30.7, 32.4];
  const max = Math.max(...mpg);
  return (
    <>
      <div className="mb-6 grid grid-cols-2 gap-3">
        <Stat label="Average MPG" value="31.5" hint="EPA combined 31" />
        <Stat label="Cost per mile" value="$0.11" hint="Last 8 fill-ups" />
      </div>
      <Heading>MPG by fill-up</Heading>
      <div className="flex h-32 items-end gap-2">
        {mpg.map((v, i) => (
          <div key={i} className="flex flex-1 flex-col items-center gap-1">
            <span className="text-[0.625rem] tabular-nums text-muted-foreground">{v}</span>
            <div
              className="w-full rounded-t-md bg-foreground/80"
              style={{ height: `${((v - 26) / (max - 26)) * 104}px` }}
            />
          </div>
        ))}
      </div>
    </>
  );
}

export function ModsMockup() {
  const mods = [
    { name: "Coilover suspension kit", category: "Suspension", status: "installed", tone: "good", price: "$1,150" },
    { name: "Cat-back exhaust", category: "Exhaust", status: "ordered", tone: "info", price: "$640" },
    { name: "Lightweight 17\" wheels", category: "Wheels", status: "wishlist", tone: "neutral", price: "$1,320" },
    { name: "Short shifter", category: "Drivetrain", status: "wishlist", tone: "neutral", price: "$210" },
  ] as const;
  return (
    <>
      <div className="mb-5 grid grid-cols-3 gap-3">
        <Stat label="Wishlist" value="$1,530" />
        <Stat label="On order" value="$640" />
        <Stat label="Installed" value="$1,150" />
      </div>
      <ul>
        {mods.map((m) => (
          <Row key={m.name}>
            <span className="min-w-0 flex-1">
              <span className="block truncate font-medium">{m.name}</span>
              <span className="text-xs text-muted-foreground">{m.category}</span>
            </span>
            <Pill tone={m.tone}>{m.status}</Pill>
            <span className="w-14 text-right tabular-nums">{m.price}</span>
          </Row>
        ))}
      </ul>
    </>
  );
}

export function FinancesMockup() {
  const due = [
    { label: "Loan payment", detail: "$312.00", when: "in 6 days", tone: "warn" },
    { label: "Registration renewal", detail: "Annual", when: "in 23 days", tone: "warn" },
    { label: "Insurance policy", detail: "6-month term", when: "in 74 days", tone: "good" },
  ] as const;
  return (
    <>
      <Heading>Coming up</Heading>
      <ul className="mb-6">
        {due.map((d) => (
          <Row key={d.label}>
            <span className="min-w-0 flex-1">
              <span className="block truncate font-medium">{d.label}</span>
              <span className="text-xs text-muted-foreground">{d.detail}</span>
            </span>
            <Pill tone={d.tone}>{d.when}</Pill>
          </Row>
        ))}
      </ul>
      <Heading>Loan progress</Heading>
      <div className="h-2.5 overflow-hidden rounded-full bg-muted">
        <div className="h-full w-[62%] rounded-full bg-foreground/80" />
      </div>
      <div className="mt-2 flex justify-between text-xs text-muted-foreground">
        <span>62% paid off</span>
        <span className="tabular-nums">$7,480 remaining</span>
      </div>
    </>
  );
}
