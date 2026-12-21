"use client";

import { useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import { CircleUserRound, EllipsisVertical, LogOut, Settings, Trash2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { GarageVehicle } from "@/lib/garage/types";
import { DeleteVehicleDialog } from "./delete-vehicle-dialog";
import { useGarageView } from "./pending-delete";

const pillButton =
  "flex h-full items-center justify-center px-3 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring";

// Same breakpoint as the hamburger nav (Tailwind `lg`).
const DESKTOP_QUERY = "(min-width: 1024px)";

function useIsDesktop() {
  return useSyncExternalStore(
    (onChange) => {
      const mql = window.matchMedia(DESKTOP_QUERY);
      mql.addEventListener("change", onChange);
      return () => mql.removeEventListener("change", onChange);
    },
    () => window.matchMedia(DESKTOP_QUERY).matches,
    () => true, // server render; menu contents only render client-side on open
  );
}

/**
 * Account | menu pill from the mockup's top-right corner. Below `lg` it
 * collapses into the single ⋮ menu, which then holds the account items too.
 */
export function AccountMenu({ email, vehicles = [] }: { email?: string; vehicles?: GarageVehicle[] }) {
  const router = useRouter();
  const { theme, setTheme } = useTheme();
  const isDesktop = useIsDesktop();
  const { current, deleteVehicle, flush } = useGarageView(vehicles);
  const [confirming, setConfirming] = useState(false);

  const logout = async () => {
    // Finish any undoable delete while the session is still valid.
    await flush();
    await createClient().auth.signOut();
    router.push("/auth/login");
  };

  const accountItems = (
    <>
      <DropdownMenuLabel className="truncate font-normal text-muted-foreground">
        {email ?? "Signed in"}
      </DropdownMenuLabel>
      <DropdownMenuSeparator />
      <DropdownMenuItem disabled>
        <Settings className="mr-2 h-4 w-4" /> Account settings
      </DropdownMenuItem>
      <DropdownMenuItem onSelect={logout}>
        <LogOut className="mr-2 h-4 w-4" /> Sign out
      </DropdownMenuItem>
    </>
  );

  return (
    <div className="flex h-10 shrink-0 items-stretch divide-x overflow-hidden rounded-full border bg-background">
      <DropdownMenu>
        <DropdownMenuTrigger className={`${pillButton} hidden lg:flex`} aria-label="Account">
          <CircleUserRound className="h-5 w-5" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-56">
          {accountItems}
        </DropdownMenuContent>
      </DropdownMenu>

      {/* Non-modal menu so focus hands off cleanly to the delete dialog. */}
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger className={pillButton} aria-label="Menu">
          <EllipsisVertical className="h-5 w-5" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className={isDesktop ? "w-48" : "w-56"}>
          {!isDesktop && (
            <>
              {accountItems}
              <DropdownMenuSeparator />
            </>
          )}
          <DropdownMenuLabel>Theme</DropdownMenuLabel>
          <DropdownMenuRadioGroup value={theme} onValueChange={setTheme}>
            <DropdownMenuRadioItem value="light">Light</DropdownMenuRadioItem>
            <DropdownMenuRadioItem value="dark">Dark</DropdownMenuRadioItem>
            <DropdownMenuRadioItem value="system">System</DropdownMenuRadioItem>
          </DropdownMenuRadioGroup>
          {current && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onSelect={() => setConfirming(true)}
                className="text-red-600 focus:bg-red-600/10 focus:text-red-600 dark:text-red-400 dark:focus:text-red-400"
              >
                <Trash2 className="mr-2 h-4 w-4" /> Delete vehicle
              </DropdownMenuItem>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
      {current && (
        <DeleteVehicleDialog
          vehicle={current}
          open={confirming}
          onOpenChange={setConfirming}
          onConfirm={() => deleteVehicle(current)}
        />
      )}
    </div>
  );
}

/** Static stand-in for the prerendered shell; reads no URL state. */
export function AccountMenuSkeleton() {
  return (
    <div
      aria-hidden
      className="flex h-10 shrink-0 items-stretch divide-x overflow-hidden rounded-full border bg-background"
    >
      <span className={`${pillButton} hidden lg:flex`}>
        <CircleUserRound className="h-5 w-5" />
      </span>
      <span className={pillButton}>
        <EllipsisVertical className="h-5 w-5" />
      </span>
    </div>
  );
}
