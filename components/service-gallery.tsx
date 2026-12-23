"use client";

import { useState } from "react";
import Link from "next/link";
import { Bike, CarFront, Check } from "lucide-react";
import { ImageTrail } from "@/components/image-trail";
import { RevealText } from "@/components/reveal-text";

const gallery = [
  {
    id: "car",
    label: "Car",
    icon: CarFront,
    title: "From bonnet to boot",
    summary: "Choose the parts of the car you want washed, from road dust on the outside to grit under the mats.",
    alt: "A wash worker guiding a microfiber mitt across the soapy bonnet of a green car",
    includes: ["Exterior Wash covers bodywork, wheels and outside glass.", "Inside & Out adds a cabin and mat vacuum plus a dash wipe.", "Deep Clean spends more time on seats, carpets and tight gaps."],
    href: "/book/?vehicle=hatchback",
    action: "Book a car wash",
  },
  {
    id: "bike",
    label: "Bike",
    icon: Bike,
    title: "Wheels, tank and trim",
    summary: "An everyday rinse tackles road dirt. Choose more time for the parts you touch on every ride.",
    alt: "A technician crouching beside a wet motorcycle and cleaning the front rim with a brush",
    includes: ["Exterior Wash covers the tank, body panels and wheels.", "Wash & Finish adds the seat, controls, mirrors and lamp lenses.", "Deep Clean includes detailing around trim and mudguards."],
    href: "/book/?vehicle=bike",
    action: "Book a bike wash",
  },
  {
    id: "auto",
    label: "Three-wheeler",
    icon: CarFront,
    title: "Body, glass and passenger area",
    summary: "Start with an exterior wash for working autos. Add interior care for the places passengers use throughout the day.",
    alt: "A wash worker wiping the wet windscreen of a green and yellow auto-rickshaw",
    includes: ["Exterior Wash covers the body, mudguards, wheels and windscreen.", "Inside & Out covers the passenger bench, rails and floor mat.", "Deep Clean adds attention to seat edges, corners and footwells."],
    href: "/book/?vehicle=three-wheeler",
    action: "Book a three-wheeler wash",
  },
] as const;

export function ServiceGallery() {
  const [selection, setSelection] = useState<(typeof gallery)[number]["id"]>("car");
  const active = gallery.find((item) => item.id === selection) ?? gallery[0];
  return (
    <section className="service-gallery" id="service-gallery" aria-labelledby="gallery-title">
      <div className="studio-section wrap">
        <div className="studio-section-heading" data-reveal="text">
          <h2 id="gallery-title"><RevealText>See the care up close.</RevealText></h2>
          <p>Pick a service to see the work that goes into it and which package covers each detail.</p>
        </div>
        <div className="gallery-layout">
          <ImageTrail className="gallery-photo">
            <div className="gallery-camera" data-gallery-camera data-photo-reveal>
              <picture key={active.id}>
                <source media="(min-width: 721px)" srcSet={"/images/work-" + active.id + ".webp"} />
                <img src={"/images/work-" + active.id + "-mobile.webp"} alt={active.alt}
                  width={860} height={607} loading="lazy" />
              </picture>
            </div>
          </ImageTrail>
          <div className="gallery-info" data-swarm-zone data-reveal data-pointer-surface="tilt3d">
            <div className="gallery-filters" role="group" aria-label="Services in the gallery">
              {gallery.map(({ id, label, icon: Icon }) => (
                <button key={id} type="button" aria-pressed={selection === id} onClick={() => setSelection(id)} data-swarm-target>
                  <Icon size={16} aria-hidden="true" />{label}
                </button>
              ))}
            </div>
            <div className="gallery-panel" aria-live="polite" key={active.id}>
              <h3>{active.title}</h3>
              <p>{active.summary}</p>
              <ul>
                {active.includes.map((item) => <li key={item}><Check size={17} aria-hidden="true" />{item}</li>)}
              </ul>
              <Link className="button button-lime" href={active.href} data-swarm-target>{active.action}</Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
