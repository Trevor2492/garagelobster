"use client";

/**
 * Undoable vehicle deletes. Confirming hides the vehicle at once and shows a
 * snackbar; the real delete runs when the countdown ends, the snackbar is
 * dismissed, or the user leaves the dashboard / signs out. Undo just un-hides it.
 */

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import type { GarageVehicle } from "@/lib/garage/types";
import { DeleteSnackbar } from "./delete-snackbar";

export const UNDO_SECONDS = 10;

type Pending = { id: string; name: string; fallbackId: string | null };

type PendingDeleteContext = {
  hidden: ReadonlySet<string>;
  pending: Pending | null;
  requestDelete: (vehicle: GarageVehicle, garage: GarageVehicle[]) => void;
  flush: () => Promise<void>;
};

const Ctx = createContext<PendingDeleteContext | null>(null);

function usePendingDelete() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("usePendingDelete must be used inside PendingDeleteProvider");
  return ctx;
}

const deleteRequest = (id: string) =>
  // Manual redirects: an expired session redirects to login, which must not count as success.
  fetch(`/dashboard/vehicles/${id}`, { method: "DELETE", keepalive: true, redirect: "manual" });

export function PendingDeleteProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [pending, setPending] = useState<Pending | null>(null);
  const [hidden, setHidden] = useState<ReadonlySet<string>>(new Set());
  const [error, setError] = useState<string>();
  const pendingRef = useRef<Pending | null>(null);
  pendingRef.current = pending;

  const showVehicle = useCallback(
    (id: string) => {
      // Read the URL at call time so the layout-level provider needn't subscribe to it.
      const params = new URLSearchParams(window.location.search);
      params.set("vehicle", id);
      router.push(`/dashboard?${params.toString()}`);
    },
    [router],
  );

  const unhide = (id: string) =>
    setHidden((prev) => {
      const next = new Set(prev);
      next.delete(id);
      return next;
    });

  // Sends the delete; the id stays hidden afterwards so the stale list never flashes it.
  const commit = useCallback(
    async (p: Pending) => {
      if (pendingRef.current?.id === p.id) {
        pendingRef.current = null;
        setPending(null);
      }
      const res = await deleteRequest(p.id).catch(() => null);
      if (res?.ok) {
        router.refresh();
        return;
      }
      unhide(p.id);
      setError(`Couldn't delete the ${p.name}. Try again.`);
    },
    [router],
  );

  const requestDelete = (vehicle: GarageVehicle, garage: GarageVehicle[]) => {
    if (pendingRef.current) void commit(pendingRef.current);
    const fallback = garage.find((v) => v.id !== vehicle.id && !hidden.has(v.id));
    const next = { id: vehicle.id, name: `${vehicle.make} ${vehicle.model}`, fallbackId: fallback?.id ?? null };
    setError(undefined);
    setHidden((prev) => new Set(prev).add(vehicle.id));
    pendingRef.current = next;
    setPending(next);
    if (fallback) showVehicle(fallback.id);
  };

  const undo = () => {
    const p = pendingRef.current;
    if (!p) return;
    pendingRef.current = null;
    setPending(null);
    unhide(p.id);
    showVehicle(p.id);
  };

  const flush = useCallback(async () => {
    if (pendingRef.current) await commit(pendingRef.current);
  }, [commit]);

  // Countdown expiry.
  useEffect(() => {
    if (!pending) return;
    const timer = setTimeout(() => void commit(pending), UNDO_SECONDS * 1000);
    return () => clearTimeout(timer);
  }, [pending, commit]);

  // Closing the tab or leaving the dashboard counts as accepting the delete.
  useEffect(() => {
    const onLeave = () => {
      if (pendingRef.current) void deleteRequest(pendingRef.current.id);
      pendingRef.current = null;
    };
    window.addEventListener("pagehide", onLeave);
    return () => {
      window.removeEventListener("pagehide", onLeave);
      onLeave();
    };
  }, []);

  return (
    <Ctx.Provider value={{ hidden, pending, requestDelete, flush }}>
      {children}
      {pending && (
        <DeleteSnackbar
          key={pending.id}
          message={`${pending.name} deleted`}
          seconds={UNDO_SECONDS}
          onUndo={undo}
          onDismiss={() => void commit(pending)}
        />
      )}
      {!pending && error && <DeleteSnackbar message={error} onDismiss={() => setError(undefined)} />}
    </Ctx.Provider>
  );
}

/**
 * The garage minus vehicles being deleted, and the vehicle the dashboard is
 * showing. Mirrors the server: unknown or missing ?vehicle= falls back to the first.
 */
export function useGarageView(vehicles: GarageVehicle[]) {
  const { hidden, requestDelete, flush } = usePendingDelete();
  const requested = useSearchParams().get("vehicle");
  const shown = vehicles.find((v) => v.id === requested) ?? vehicles[0];
  const visible = vehicles.filter((v) => !hidden.has(v.id));
  const current = shown && !hidden.has(shown.id) ? shown : undefined;
  return {
    visible,
    current,
    flush,
    deleteVehicle: (v: GarageVehicle) => requestDelete(v, vehicles),
  };
}

/** Swaps out the dashboard while its vehicle is being deleted. */
export function HiddenVehicleGate({
  vehicleId,
  empty,
  loading,
  children,
}: {
  vehicleId: string;
  empty: React.ReactNode;
  loading: React.ReactNode;
  children: React.ReactNode;
}) {
  const { hidden, pending } = usePendingDelete();
  if (!hidden.has(vehicleId)) return children;
  // With another vehicle to show we're mid-navigation, so show the skeleton.
  return pending?.id === vehicleId && pending.fallbackId ? loading : empty;
}
