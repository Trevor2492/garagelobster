"use client";

import dynamic from "next/dynamic";

// WebGL only exists in the browser, so skip SSR for the 3D scene.
const CarScene = dynamic(() => import("@/components/dashboard/car-scene").then((m) => m.CarScene), {
  ssr: false,
  loading: () => <div className="h-full w-full animate-pulse rounded-2xl bg-muted/60" />,
});

/** Example vehicle for the landing hero; not tied to any user's garage. */
export function HeroCar() {
  return (
    <div className="relative h-72 min-w-0 sm:h-96 lg:h-[28rem]">
      <div
        aria-hidden
        className="absolute inset-x-4 bottom-6 top-10 rounded-full bg-[radial-gradient(closest-side,hsl(var(--muted))_0%,transparent_100%)]"
      />
      <div className="relative h-full">
        <CarScene bodyColor="#d9482b" roofColor="#f4f1ea" bodyType="hatchback" />
      </div>
      <p className="pointer-events-none absolute bottom-0 right-0 text-[0.6875rem] text-muted-foreground">
        Drag to rotate
      </p>
    </div>
  );
}
