"use client";

import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { Check, Droplets, Layers3, MapPin, Sparkles } from "lucide-react";
import { estimateVehicleWash, formatRupees, getVehicleWashCopy, packages, type VehicleType } from "@/lib/catalog";
import { useDemoStore } from "@/lib/demo-store";

const packageStyles = {
  exterior: { icon: Droplets, category: "Exterior" },
  "inside-out": { icon: Layers3, category: "Wash + refresh" },
  "deep-clean": { icon: Sparkles, category: "Detailed care" },
};

function RollingPrice({ amount }: { amount: number }) {
  const ref = useRef<HTMLElement>(null);
  const previous = useRef(amount);
  const exact = formatRupees(amount);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const motion = window.matchMedia("(prefers-reduced-motion: no-preference)");
    const from = previous.current;
    if (!motion.matches || from === amount) {
      previous.current = amount;
      el.textContent = exact;
      return;
    }
    let frame = 0;
    const start = performance.now();
    const step = (now: number) => {
      const p = Math.min(1, Math.max(0, (now - start) / 420));
      const eased = 1 - (1 - p) ** 3;
      const val = Math.round(from + (amount - from) * eased);
      previous.current = val;
      el.textContent = formatRupees(val);
      if (p < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [amount, exact]);

  return (
    <>
      <span className="sr-only">{exact}</span>
      <strong ref={ref} aria-hidden="true" className="shimmer-price">{exact}</strong>
    </>
  );
}

export function Packages({ vehicle }: { vehicle: VehicleType }) {
  const { rates } = useDemoStore();
  return (
    <div className="plan-grid" data-stagger>
      {packages.map((item) => {
        const style = packageStyles[item.id];
        const Icon = style.icon;
        const featured = item.id === "inside-out";
        const copy = getVehicleWashCopy(item, vehicle);
        const rate = estimateVehicleWash(rates[item.id], vehicle);
        const href = "/book/?package=" + item.id + "&vehicle=" + vehicle.id;
        return (
          <article className={"plan-card plan-card-" + item.id + (featured ? " plan-card-featured" : "")} key={item.id} data-pointer-surface="tilt3d">
            <div className="plan-category depth-layer-1"><span className="plan-icon"><Icon size={22} aria-hidden="true" /></span><span>{style.category}</span></div>
            <h3 className="depth-layer-2">{copy.name}</h3>
            <p className="depth-layer-1">{copy.description}</p>
            <div className="plan-price depth-layer-2"><RollingPrice amount={rate} /> <span>/ visit</span></div>
            <ul className="depth-layer-1">{copy.includes.map((benefit) => <li key={benefit}><Check size={17} aria-hidden="true" />{benefit}</li>)}</ul>
            <Link className={"button depth-layer-2 " + (featured ? "button-lime" : "button-dark")} href={href} data-pointer-surface="magnet">Choose {copy.name}</Link>
          </article>
        );
      })}
    </div>
  );
}

export function PinChecker({ inverse = false }: { inverse?: boolean }) {
  const inputId = useId();
  const { areas } = useDemoStore();
  const [pin, setPin] = useState("");
  const [checked, setChecked] = useState("");
  const area = areas.find((candidate) => candidate.active && candidate.pin === checked);
  function check(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setChecked(pin);
  }
  return (
    <div className={"pin-checker" + (inverse ? " pin-inverse" : "")}>
      <form onSubmit={check}>
        <label className="sr-only" htmlFor={inputId}>Enter your PIN code</label>
        <div className="pin-field">
          <MapPin size={20} aria-hidden="true" />
          <input id={inputId} type="text" inputMode="numeric" autoComplete="postal-code" pattern="[0-9]{6}" maxLength={6} placeholder="Enter 6-digit PIN code" required value={pin} onChange={(event) => { setPin(event.target.value.replace(/\D/g, "")); setChecked(""); }} />
        </div>
        <button type="submit" className={"button " + (inverse ? "button-lime" : "button-dark")}>Check PIN</button>
      </form>
      <div aria-live="polite" className="pin-result">
        {checked && (area ? <><strong>{area.name} is in the preview service area.</strong> <Link href={"/book/?pin=" + checked}>Book a wash</Link></> : <span>This PIN code is outside the preview service area.</span>)}
      </div>
    </div>
  );
}

export function AreaList() {
  const { areas } = useDemoStore();
  return <div className="area-list" data-stagger>{areas.filter((area) => area.active).map((area) => (
    <Link href={"/book/?pin=" + area.pin} key={area.pin} data-pointer-surface="tilt3d"><MapPin size={19} aria-hidden="true" /><strong>{area.name}</strong><span>{area.pin}</span></Link>
  ))}</div>;
}
