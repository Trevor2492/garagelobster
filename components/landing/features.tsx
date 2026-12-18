import Link from "next/link";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  FinancesMockup,
  FuelMockup,
  MaintenanceMockup,
  ModsMockup,
  ScreenshotFrame,
} from "./mockups";
import { ALT_BG, CONTAINER } from "./layout";

const FEATURES = [
  {
    eyebrow: "Maintenance",
    title: "A service history that keeps the receipts.",
    body: "Log every oil change and repair, attach the invoice or a photo, and see what's due next at a glance.",
    Mockup: MaintenanceMockup,
  },
  {
    eyebrow: "Fuel",
    title: "Know exactly what every mile costs.",
    body: "Record fill-ups in seconds. Garage Lobster works out your real MPG and cost per mile automatically.",
    Mockup: FuelMockup,
  },
  {
    eyebrow: "Mods & parts",
    title: "Plan the build, track the spend.",
    body: "Keep a wishlist of parts, follow what's on order, and total up everything already installed.",
    Mockup: ModsMockup,
  },
  {
    eyebrow: "Finances",
    title: "Never miss another payment.",
    body: "Loan payments, insurance and registration in one place, with reminders before anything comes due.",
    Mockup: FinancesMockup,
  },
];

export function Features() {
  return (
    <>
      {FEATURES.map(({ eyebrow, title, body, Mockup }, i) => (
        <section
          key={eyebrow}
          id={eyebrow.toLowerCase().replace(/\W+/g, "-")}
          className={cn("w-full", i % 2 === 0 && ALT_BG)}
        >
          <div className={cn(CONTAINER, "grid min-h-[80vh] grid-cols-[minmax(0,1fr)] items-center gap-10 py-12 md:grid-cols-2 md:gap-24")}>
            {/* Odd rows put the screenshot first on desktop for the alternating layout. */}
            <div className={cn("flex flex-col gap-4", i % 2 === 1 && "md:order-2")}>
              <p className="text-sm font-semibold uppercase tracking-widest text-muted-foreground">{eyebrow}</p>
              <h2 className="text-3xl font-bold tracking-tight lg:text-4xl">{title}</h2>
              <p className="text-lg text-muted-foreground">{body}</p>
            </div>
            <ScreenshotFrame label={`${eyebrow} screen preview with example data`}>
              <Mockup />
            </ScreenshotFrame>
          </div>
        </section>
      ))}
    </>
  );
}

export function SignUpCta() {
  return (
    <section id="sign-up" className={cn(ALT_BG, "flex w-full flex-col items-center gap-6 px-5 py-24 text-center")}>
      <h2 className="max-w-2xl text-3xl font-bold tracking-tight lg:text-5xl">Start your garage today.</h2>
      <p className="max-w-md text-lg text-muted-foreground">Add your first car in under a minute.</p>
      <Button asChild size="lg" className="px-8 text-base">
        <Link href="/auth/sign-up">Sign up</Link>
      </Button>
    </section>
  );
}
