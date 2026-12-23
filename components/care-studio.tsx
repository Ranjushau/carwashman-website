"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Bike, Box, CarFront, Check, Wrench } from "lucide-react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/dist/ScrollTrigger";
import { RevealText } from "@/components/reveal-text";
import { washMachines } from "@/lib/catalog";
import type { StudioVehicle } from "./scene";

const Scene = dynamic(() => import("./scene"), {
  ssr: false,
  loading: () => <p className="scene-message" role="status">Preparing the 3D wash studio…</p>,
});

const studioVehicles: {
  id: StudioVehicle;
  label: string;
  headline: string;
  summary: string;
  focus: string[];
  bookHref: string;
}[] = [
  {
    id: "four-wheeler",
    label: "Four-wheeler",
    headline: "Full-body snow foam, wheel arches & cabin care.",
    summary: "Watch our technician pre-rinse panels with a controlled 120-bar lance, lift road grit with pH-neutral foam and vacuum floor mats on site.",
    focus: ["Paint-safe foam wash for bonnet, roof, doors & glass", "Controlled jet rinse for alloys, tyres & wheel wells", "Wet & dry vacuum for seats, mats & boot carpets"],
    bookHref: "/book/?vehicle=hatchback",
  },
  {
    id: "bike",
    label: "Bike / Scooter",
    headline: "Gentle rinse for tank, fairings, spokes & controls.",
    summary: "Dedicated low-splash spray and soft detailing brushes clean tight engine fins, rims and mudguards while keeping switches safe.",
    focus: ["pH-neutral foam wash for tank, panels & headlamp", "Soft brush detailing for spokes, forks & mudguards", "Microfiber finish on mirrors, seat & handlebar controls"],
    bookHref: "/book/?vehicle=bike",
  },
  {
    id: "three-wheeler",
    label: "Three-wheeler",
    headline: "Exterior panels, windscreen & passenger bench.",
    summary: "Built for autos that spend all day in city dust—combining a fast exterior wash with a clean windscreen, rails and passenger floor.",
    focus: ["Exterior body, front nose, mudguards & three wheels", "Streak-free windscreen & canopy wipe-down", "Passenger bench, grab rails & footwell vacuum clean"],
    bookHref: "/book/?vehicle=three-wheeler",
  },
];

export function CareStudio() {
  const track = useRef<HTMLDivElement>(null);
  const display = useRef<HTMLDivElement>(null);
  const manual = useRef(false);
  const [loaded, setLoaded] = useState(false);
  const [angle, setAngle] = useState(-14);
  const [vehicle, setVehicle] = useState<StudioVehicle>("four-wheeler");

  const active = studioVehicles.find((item) => item.id === vehicle) ?? studioVehicles[0];

  useEffect(() => {
    const target = display.current;
    if (!target) return;
    if (!("IntersectionObserver" in window)) {
      setLoaded(true);
      return;
    }
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      setLoaded(true);
      observer.disconnect();
    }, { rootMargin: "240px" });
    observer.observe(target);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!loaded || !track.current) return;
    const section = track.current;
    gsap.registerPlugin(ScrollTrigger);
    const media = gsap.matchMedia();
    media.add("(min-width: 920px) and (prefers-reduced-motion: no-preference)", () => {
      const scroll = ScrollTrigger.create({
        trigger: section,
        start: "top 68%",
        end: "bottom 48%",
        onUpdate: ({ progress }) => {
          if (manual.current) return;
          setAngle(Math.round((-24 + progress * 64) / 6) * 6);
        },
      });
      return () => scroll.kill();
    });
    return () => media.revert();
  }, [loaded]);

  return (
    <section className="studio-story-section" id="care-studio" aria-labelledby="studio-heading">
      <div className="wrap">
        <div className="studio-section-heading" data-reveal="text">
          <div>
            <div className="studio-kicker"><Box size={17} aria-hidden="true" /> Interactive 3D wash studio</div>
            <h2 id="studio-heading"><RevealText>Get a closer look.</RevealText></h2>
          </div>
          <p>Switch between a car, bike or three-wheeler, rotate the live 3D wash scene and see the machines our technician brings to your parking spot.</p>
        </div>

        <div className="studio-switcher" role="group" aria-label="Choose 3D vehicle model">
          {studioVehicles.map((item) => (
            <button
              key={item.id}
              type="button"
              aria-pressed={vehicle === item.id}
              onClick={() => {
                setVehicle(item.id);
                manual.current = true;
              }}
            >
              {item.id === "bike" ? <Bike size={17} aria-hidden="true" /> : <CarFront size={17} aria-hidden="true" />}
              <span>{item.label}</span>
            </button>
          ))}
        </div>

        <div className="studio-track" ref={track}>
          <div className="studio-display" ref={display}>
            {loaded ? (
              <Scene
                vehicle={vehicle}
                angle={angle}
                onTurn={(value) => {
                  manual.current = true;
                  setAngle(value);
                }}
                onInteract={() => { manual.current = true; }}
              />
            ) : (
              <img src="/images/car-wash.webp" alt="" width={1080} height={720} loading="lazy" />
            )}
          </div>
          <div className="studio-chapters">
            <article className="studio-chapter" key={active.id} data-reveal>
              <span className="studio-chapter-icon"><CarFront size={23} aria-hidden="true" /></span>
              <h3>{active.headline}</h3>
              <p>{active.summary}</p>
              <ul className="chapter-list">
                {active.focus.map((point) => (
                  <li key={point}><Check size={16} aria-hidden="true" /><span>{point}</span></li>
                ))}
              </ul>
              <div className="studio-machine-chips" aria-label="Machines shown in this 3D scene">
                <span className="studio-machine-label"><Wrench size={15} aria-hidden="true" /> Machines on site:</span>
                <div className="machine-chip-row">
                  {washMachines.map((machine) => (
                    <span className="machine-chip" key={machine.id}>{machine.name}</span>
                  ))}
                </div>
              </div>
              <div className="studio-chapter-actions">
                <Link href={active.bookHref} className="button button-lime button-small" data-pointer-surface="magnet">Book {active.label.toLowerCase()} wash</Link>
                <a href="#equipment" className="text-link">See machine specs</a>
              </div>
            </article>
          </div>
        </div>
      </div>
    </section>
  );
}
