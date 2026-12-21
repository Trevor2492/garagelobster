import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { getGarage } from "@/lib/garage/queries";
import type { GarageVehicle } from "@/lib/garage/types";
import { AccountMenu, AccountMenuSkeleton } from "./account-menu";
import { MobileNav } from "./mobile-nav";
import { VehicleSwitcher, VehicleSwitcherSkeleton } from "./vehicle-switcher";

export function TopBarFrame({ email, vehicles }: { email?: string; vehicles?: GarageVehicle[] }) {
  return (
    <header className="border-b bg-card/80 backdrop-blur">
      <div className="mx-auto flex h-16 w-full max-w-7xl items-center gap-2 px-4 sm:gap-4 sm:px-6">
        {/* Section menu only makes sense once there's a vehicle to show. */}
        {vehicles && vehicles.length > 0 && <MobileNav vehicles={vehicles} />}
        <Link
          href="/dashboard"
          aria-label="Garage Lobster home"
          className="flex shrink-0 items-center gap-2 font-semibold tracking-tight"
        >
          <span className="text-2xl leading-none" aria-hidden>🦞</span>
          <span className="hidden sm:inline">Garage Lobster</span>
        </Link>

        {vehicles ? <VehicleSwitcher vehicles={vehicles} /> : <VehicleSwitcherSkeleton />}

        {vehicles ? <AccountMenu email={email} vehicles={vehicles} /> : <AccountMenuSkeleton />}
      </div>
    </header>
  );
}

export async function TopBar() {
  const supabase = await createClient();
  const [{ data }, vehicles] = await Promise.all([supabase.auth.getClaims(), getGarage()]);
  return <TopBarFrame email={data?.claims?.email as string | undefined} vehicles={vehicles} />;
}
