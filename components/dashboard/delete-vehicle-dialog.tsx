"use client";

import { useRef } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import type { GarageVehicle } from "@/lib/garage/types";

export function DeleteVehicleDialog({
  vehicle,
  open,
  onOpenChange,
  onConfirm,
}: {
  vehicle: GarageVehicle;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => void;
}) {
  const keepRef = useRef<HTMLButtonElement>(null);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="max-w-md p-6"
        // Focus the safe choice, not the first focusable element.
        onOpenAutoFocus={(e) => {
          e.preventDefault();
          keepRef.current?.focus();
        }}
      >
        <DialogTitle className="pr-8">Delete vehicle?</DialogTitle>
        <DialogDescription className="mt-2">
          Are you sure you want to delete {vehicle.make} {vehicle.model}?
        </DialogDescription>
        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button
            variant="ghost"
            className="text-red-600 hover:bg-red-600/10 hover:text-red-600 dark:text-red-400 dark:hover:text-red-400"
            onClick={() => {
              onOpenChange(false);
              onConfirm();
            }}
          >
            Yes, delete vehicle
          </Button>
          <Button ref={keepRef} variant="outline" onClick={() => onOpenChange(false)}>
            No, keep vehicle
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
