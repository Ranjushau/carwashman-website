"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { Packages } from "@/components/catalog-ui";
import { findVehicle, vehicleTypes, type VehicleId } from "@/lib/catalog";

export function Pricing() {
  const [vehicle, setVehicle] = useState<VehicleId>("hatchback");
  return (
    <>
      <div className="ride-plan-heading">
        <label className="ride-size">Vehicle type
          <span>
            <select value={vehicle} onChange={(event) => setVehicle(findVehicle(event.target.value).id)}>
              {vehicleTypes.map((type) => <option key={type.id} value={type.id}>{type.name}</option>)}
            </select>
            <ChevronDown size={17} aria-hidden="true" />
          </span>
        </label>
      </div>
      <Packages vehicle={findVehicle(vehicle)} />
      <p className="subtle pricing-note">Sample rates per visit for the selected vehicle.</p>
    </>
  );
}

