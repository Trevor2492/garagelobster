import type { ServiceCategory } from "./types";

// Common services offered in the Add Service Record picker. Each group maps to
// the record category it implies, so picking services can preset the category.

export interface ServiceGroup {
  label: string;
  category: ServiceCategory;
  services: string[];
}

export const SERVICE_GROUPS: ServiceGroup[] = [
  {
    label: "Oil",
    category: "oil",
    services: ["Oil & filter change", "Oil change", "Oil filter replacement"],
  },
  {
    label: "Transmission & drivetrain",
    category: "transmission",
    services: [
      "Transmission fluid change",
      "Transmission fluid flush",
      "Transmission filter replacement",
      "Clutch replacement",
      "Differential fluid change",
      "Transfer case fluid change",
      "CV axle replacement",
    ],
  },
  {
    label: "Tires & wheels",
    category: "tires",
    services: [
      "Tire rotation",
      "Tire balance",
      "Wheel alignment",
      "New tires",
      "Flat repair",
      "TPMS sensor replacement",
      "Seasonal tire swap",
    ],
  },
  {
    label: "Brakes",
    category: "brakes",
    services: [
      "Front brake pads",
      "Rear brake pads",
      "Front rotors",
      "Rear rotors",
      "Brake fluid flush",
      "Brake caliper replacement",
      "Parking brake adjustment",
    ],
  },
  {
    label: "Fluids & filters",
    category: "other",
    services: [
      "Engine air filter",
      "Cabin air filter",
      "Fuel filter",
      "Coolant flush",
      "Power steering fluid",
      "Windshield washer fluid top-off",
    ],
  },
  {
    label: "Engine & ignition",
    category: "other",
    services: [
      "Spark plugs",
      "Ignition coils",
      "Serpentine belt",
      "Timing belt",
      "Water pump",
      "Thermostat",
      "Throttle body cleaning",
      "Fuel system cleaning",
      "PCV valve",
    ],
  },
  {
    label: "Electrical",
    category: "other",
    services: ["Battery replacement", "Battery test", "Alternator replacement", "Starter replacement", "Headlight bulb", "Taillight bulb"],
  },
  {
    label: "Suspension & steering",
    category: "other",
    services: ["Shocks / struts", "Control arms", "Tie rod ends", "Ball joints", "Sway bar links", "Wheel bearing"],
  },
  {
    label: "Climate",
    category: "other",
    services: ["A/C recharge", "A/C compressor", "Heater core"],
  },
  {
    label: "Inspection & other",
    category: "other",
    services: [
      "Multi-point inspection",
      "State inspection",
      "Emissions test",
      "Wiper blades",
      "Diagnostic scan",
      "Recall service",
      "Car wash / detail",
    ],
  },
];

const CATEGORY_BY_SERVICE = new Map(
  SERVICE_GROUPS.flatMap((g) => g.services.map((s) => [s.toLowerCase(), g.category] as const)),
);

/** The category implied by a set of services: shared category if they agree, otherwise "other". */
export function categoryFor(services: string[]): ServiceCategory | undefined {
  const cats = new Set(services.map((s) => CATEGORY_BY_SERVICE.get(s.toLowerCase())).filter(Boolean));
  if (cats.size === 0) return undefined;
  return cats.size === 1 ? [...cats][0] : "other";
}

/** Joins selected services into the single text value stored on the record. */
export const joinServices = (services: string[]) => services.join(", ");

/** Splits a stored service value back into the picker's chips. */
export const splitServices = (value: string) =>
  value
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
