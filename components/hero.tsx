import { HeroCar } from "@/components/landing/hero-car";
import { CONTAINER } from "@/components/landing/layout";
import { cn } from "@/lib/utils";

export function Hero() {
  return (
    <section className="w-full">
      <div className={cn(CONTAINER, "grid min-h-[80vh] grid-cols-[minmax(0,1fr)] items-center gap-10 py-12 md:grid-cols-2 md:gap-24")}>
      <div className="flex flex-col gap-6 text-center md:text-left">
        <p className="text-sm font-semibold uppercase tracking-widest text-muted-foreground">
          Garage Lobster
        </p>
        <h1 className="text-4xl font-bold tracking-tight lg:text-6xl">
          Every car in your garage, fully documented.
        </h1>
        <p className="text-lg text-muted-foreground lg:text-xl">
          Log maintenance, track your mods, and plan the next parts haul, all in
          one garage that remembers everything.
        </p>
      </div>
      <HeroCar />
      </div>
    </section>
  );
}
