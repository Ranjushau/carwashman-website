"use client";

import { useState } from "react";
import Link from "next/link";
import { CarFront, Check, ChevronDown } from "lucide-react";
import { Packages } from "@/components/catalog-ui";
import { Hero } from "@/components/hero";
import { RevealText } from "@/components/reveal-text";
import { findVehicle, vehicleTypes, type VehicleId } from "@/lib/catalog";

const categories = [
  { id: "bike", defaultVehicle: "bike", name: "Bike", details: "Bike or scooter", image: "lane-bike" },
  { id: "three-wheeler", defaultVehicle: "three-wheeler", name: "Three-wheeler", details: "Auto-rickshaw", image: "lane-auto" },
  { id: "four-wheeler", defaultVehicle: "hatchback", name: "Four-wheeler", details: "Hatchback, sedan, SUV", image: "work-car" },
] as const;

export function HomeShowcase() {
  const [vehicleId, setVehicleId] = useState<VehicleId>("hatchback");
  const vehicle = findVehicle(vehicleId);
  return (
    <>
      <Hero />
      <section className="studio-section wrap ride-booking" id="car-wash-packages" aria-labelledby="vehicle-heading">
        <div className="studio-section-heading ride-heading" data-reveal="text">
          <div>
            <div className="studio-kicker"><CarFront size={19} aria-hidden="true" /> Doorstep vehicle wash</div>
            <h2 id="vehicle-heading"><RevealText>Choose your ride.</RevealText></h2>
          </div>
          <p>Pick a vehicle to see the wash options and estimated price for your visit.</p>
        </div>

        <fieldset className="ride-choices" data-stagger data-swarm-zone>
          <legend className="sr-only">Vehicle category</legend>
          {categories.map((category) => (
            <label className="ride-choice" key={category.id} data-swarm-target data-pointer-surface="tilt3d">
              <input className="sr-only" type="radio" name="home-vehicle" value={category.id} checked={vehicle.category === category.id}
                onChange={() => setVehicleId(category.defaultVehicle)} aria-label={category.name} />
              <picture>
                <source media="(min-width: 721px)" srcSet={"/images/" + category.image + ".webp"} />
                <img src={"/images/" + category.image + "-mobile.webp"} alt="" width={860} height={650} loading="lazy" />
              </picture>
              <span className="ride-choice-shade" />
              <span className="ride-choice-copy"><strong>{category.name}</strong><span>{category.details}</span></span>
              <span className="ride-choice-marker" aria-hidden="true"><Check size={15} strokeWidth={3} /></span>
            </label>
          ))}
        </fieldset>

        <div className="ride-plan-heading" data-reveal>
          <div>
            <h3>Compare wash packages</h3>
            <p aria-live="polite">Showing estimates for {vehicle.name.toLowerCase()}.</p>
          </div>
          {vehicle.category === "four-wheeler" && (
            <label className="ride-size">Car type
              <span>
                <select value={vehicle.id} onChange={(event) => setVehicleId(findVehicle(event.target.value).id)}>
                  {vehicleTypes.filter((type) => type.category === "four-wheeler").map((type) => <option key={type.id} value={type.id}>{type.name}</option>)}
                </select>
                <ChevronDown size={17} aria-hidden="true" />
              </span>
            </label>
          )}
        </div>
        <Packages vehicle={vehicle} />
        <div className="studio-section-note"><p>Sample rates per visit.</p><Link className="text-link" href="/car-wash/">See how a wash visit works</Link></div>
      </section>
    </>
  );
}
