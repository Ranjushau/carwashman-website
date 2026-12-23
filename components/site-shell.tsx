"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { CalendarDays, HelpCircle, Menu, MessageCircle, Send, X } from "lucide-react";
import { ThemeToggle } from "@/components/theme-toggle";
import { useAuthSession, useDemoStore } from "@/lib/demo-store";

export function CarWashManIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 28 28" fill="none" aria-hidden="true">
      <circle cx="8" cy="6.2" r="2.1" fill="currentColor" opacity="0.92" />
      <circle cx="14.2" cy="4.8" r="1.6" fill="currentColor" opacity="0.85" />
      <circle cx="20.2" cy="6.5" r="1.9" fill="currentColor" opacity="0.9" />
      <path d="M23.5 3.2L24.1 4.8L25.7 5.4L24.1 6L23.5 7.6L22.9 6L21.3 5.4L22.9 4.8L23.5 3.2Z" fill="currentColor" />
      <path
        d="M5.5 16.2L7.4 11.4C7.8 10.4 8.8 9.8 9.9 9.8H18.1C19.2 9.8 20.2 10.4 20.6 11.4L22.5 16.2"
        stroke="currentColor"
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <rect x="3.4" y="15.5" width="21.2" height="5.8" rx="2.4" fill="currentColor" />
      <circle cx="6.7" cy="18.4" r="1.1" fill="#0b2540" />
      <circle cx="21.3" cy="18.4" r="1.1" fill="#0b2540" />
      <rect x="5.4" y="21.3" width="3.6" height="2.4" rx="1.1" fill="currentColor" />
      <rect x="19" y="21.3" width="3.6" height="2.4" rx="1.1" fill="currentColor" />
    </svg>
  );
}

export function Brand({ dark = false }: { dark?: boolean }) {
  return (
    <Link href="/" className={"brand" + (dark ? " brand-light" : "")} aria-label="CarWashMan home">
      <span className="brand-mark brand-mark-cwm"><CarWashManIcon /></span>
      <span>CarWash<span className="brand-accent">Man</span></span>
    </Link>
  );
}

export function Header() {
  const path = usePathname();
  const auth = useAuthSession();
  const [open, setOpen] = useState(false);
  const headerRef = useRef<HTMLElement>(null);

  const hasUserServices = Boolean(
    auth?.user && (auth.user.totalServices ?? 0) > 0
  );

  const nav = [
    { href: "/", label: "Home" },
    { href: "/car-wash/", label: "Vehicle wash" },
    { href: "/pricing/", label: "Pricing" },
    hasUserServices
      ? { href: "/my-services/", label: "My services" }
      : { href: "/areas/", label: "Service areas" },
    { href: "/track/", label: "Track visit" },
    { href: "/contact/", label: "Contact us" },
  ];

  useEffect(() => {
    setOpen(false);
  }, [path]);

  useEffect(() => {
    if (!open) return;
    function escapeMenu(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    function clickOutside(event: PointerEvent) {
      if (headerRef.current && event.target instanceof Node && !headerRef.current.contains(event.target)) {
        setOpen(false);
      }
    }
    document.addEventListener("keydown", escapeMenu);
    document.addEventListener("pointerdown", clickOutside);
    return () => {
      document.removeEventListener("keydown", escapeMenu);
      document.removeEventListener("pointerdown", clickOutside);
    };
  }, [open]);

  function isCurrent(href: string) {
    if (href === "/") return path === "/" || path === "";
    return path === href || path === href.slice(0, -1);
  }

  return (
    <header className="site-header" ref={headerRef}>
      <div className="wrap nav-inner">
        <Brand />
        <nav className="main-nav" aria-label="Main navigation">
          {nav.map(({ href, label }) => (
            <Link key={href} href={href} aria-current={isCurrent(href) ? "page" : undefined}>{label}</Link>
          ))}
        </nav>
        <div className="nav-actions">
          <ThemeToggle />
          <Link href="/book/" className="button button-dark nav-book" aria-label="Book a wash"><CalendarDays size={19} aria-hidden="true" /><span>Book a wash</span></Link>
          <button type="button" className="icon-button menu-button" aria-label={open ? "Close menu" : "Open menu"} aria-expanded={open} aria-controls="mobile-menu" onClick={() => setOpen(!open)}>
            {open ? <X size={23} /> : <Menu size={23} />}
          </button>
        </div>
      </div>
      {open && (
        <nav id="mobile-menu" className="mobile-nav" aria-label="Mobile navigation" data-stagger>
          {nav.map(({ href, label }) => <Link key={href} href={href} aria-current={isCurrent(href) ? "page" : undefined} onClick={() => setOpen(false)}>{label}</Link>)}
          <Link href="/book/" className="button button-dark" onClick={() => setOpen(false)}>Book a wash</Link>
        </nav>
      )}
    </header>
  );
}


function FloatingSupportDock() {
  const { profile } = useDemoStore();
  const [waOpen, setWaOpen] = useState(false);
  const [waVehicle, setWaVehicle] = useState("Hatchback");
  const [waPackage, setWaPackage] = useState("Inside & Out Wash");
  const [waPin, setWaPin] = useState("");
  const [waSlot, setWaSlot] = useState("10:00 am – 12:00 pm");

  const rawPhone = String(profile?.phone || "9830012345").replace(/\D/g, "");
  const waPhone = rawPhone.length === 10 ? "91" + rawPhone : rawPhone || "919830012345";

  function openWhatsAppBooking() {
    const msg =
      `Hi CarWashMan! I want to book a doorstep wash:\n` +
      `• Vehicle: ${waVehicle}\n` +
      `• Package: ${waPackage}\n` +
      `• Preferred Slot: ${waSlot}\n` +
      (waPin.trim() ? `• Area / PIN: ${waPin.trim()}\n` : "") +
      `Please confirm availability.`;
    window.open(`https://wa.me/${waPhone}?text=${encodeURIComponent(msg)}`, "_blank", "noopener,noreferrer");
    setWaOpen(false);
  }

  return (
    <div className="floating-support-dock" aria-label="Quick WhatsApp booking and help">
      {waOpen && (
        <div className="paper-card wa-booking-popover" role="dialog" aria-label="Book on WhatsApp">
          <div className="wa-popover-head">
            <div>
              <strong>Book via WhatsApp</strong>
              <span>Instant doorstep slot confirmation</span>
            </div>
            <button type="button" className="cwm-modal-close" onClick={() => setWaOpen(false)} aria-label="Close WhatsApp booking">
              <X size={16} aria-hidden="true" />
            </button>
          </div>
          <div className="wa-popover-body">
            <label>
              Vehicle
              <select value={waVehicle} onChange={(e) => setWaVehicle(e.target.value)}>
                <option value="Hatchback">Hatchback</option>
                <option value="Sedan">Sedan</option>
                <option value="SUV / MUV">SUV / MUV</option>
                <option value="Bike / Scooter">Bike / Scooter</option>
                <option value="Three-wheeler">Three-wheeler</option>
              </select>
            </label>
            <label>
              Wash Package
              <select value={waPackage} onChange={(e) => setWaPackage(e.target.value)}>
                <option value="Exterior Wash">Exterior Wash</option>
                <option value="Inside & Out Wash">Inside &amp; Out Wash</option>
                <option value="Deep Clean">Deep Clean</option>
              </select>
            </label>
            <label>
              Preferred Time
              <select value={waSlot} onChange={(e) => setWaSlot(e.target.value)}>
                <option value="8:00 am – 10:00 am">8:00 am – 10:00 am</option>
                <option value="10:00 am – 12:00 pm">10:00 am – 12:00 pm</option>
                <option value="1:00 pm – 3:00 pm">1:00 pm – 3:00 pm</option>
                <option value="3:00 pm – 5:00 pm">3:00 pm – 5:00 pm</option>
                <option value="5:00 pm – 7:00 pm">5:00 pm – 7:00 pm</option>
              </select>
            </label>
            <label>
              Area / PIN (optional)
              <input
                type="text"
                value={waPin}
                onChange={(e) => setWaPin(e.target.value)}
                placeholder="e.g. 700019, Ballygunge"
                maxLength={40}
              />
            </label>
            <button type="button" className="button wa-send-btn" onClick={openWhatsAppBooking}>
              <Send size={15} aria-hidden="true" /> Book on WhatsApp
            </button>
          </div>
        </div>
      )}

      <button
        type="button"
        className="floating-fab floating-fab-wa"
        onClick={() => setWaOpen((v) => !v)}
        aria-label="Book on WhatsApp"
        title="Book on WhatsApp"
      >
        <MessageCircle size={23} aria-hidden="true" />
      </button>

      <Link
        href="/help/"
        className="floating-fab floating-fab-help"
        aria-label="Help & Support"
        title="Help & FAQs"
      >
        <HelpCircle size={23} aria-hidden="true" />
      </Link>
    </div>
  );
}

export function Footer() {
  return (
    <footer className="site-footer">
      <div className="wrap footer-grid footer-grid-5" data-stagger>
        <div>
          <Brand dark />
          <p>CarWashMan delivers on-site doorstep washes for cars, bikes and three-wheelers right where you park.</p>
        </div>
        <div>
          <h2>Vehicle care</h2>
          <Link href="/">Home</Link>
          <Link href="/car-wash/">Doorstep wash</Link>
          <Link href="/pricing/">Compare packages</Link>
          <Link href="/#equipment">Wash machines</Link>
        </div>
        <div>
          <h2>Appointments</h2>
          <Link href="/book/">Book a wash</Link>
          <Link href="/areas/">Service areas</Link>
          <Link href="/my-services/">My services</Link>
          <Link href="/track/">Track visit</Link>
          <Link href="/contact/">Contact us</Link>
        </div>
        <div>
          <h2>Legal</h2>
          <Link href="/privacy-policy/">Privacy policy</Link>
          <Link href="/terms-and-conditions/">Terms &amp; conditions</Link>
          <Link href="/refund-policy/">Refund &amp; cancellation</Link>
          <Link href="/disclaimer/">Disclaimer</Link>
          <Link href="/cookie-policy/">Cookie policy</Link>
        </div>
        <div>
          <h2>Support</h2>
          <Link href="/help/">Booking FAQs</Link>
          <Link href="/#reviews">Customer reviews</Link>
          <Link href="/staff/">Service Man portal</Link>
          <Link href="/admin/">Admin dashboard</Link>
        </div>
      </div>
      <div className="wrap footer-bottom">
        <span>© {new Date().getFullYear()} CarWashMan. All rights reserved.</span>
        <span>Doorstep Vehicle Care</span>
      </div>
      <FloatingSupportDock />
    </footer>
  );
}
