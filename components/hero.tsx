"use client";

import { useEffect, useRef, useState } from "react";
import { Droplets, MapPin, Pause, Play } from "lucide-react";
import { TextPressure } from "@/components/text-pressure";

function WashFilm({ source, playing }: { source: string; playing: boolean }) {
  const player = useRef<HTMLVideoElement>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const video = player.current;
    if (!video || !playing) return;
    video.muted = true;
    void video.play().catch(() => {});
    return () => video.pause();
  }, [playing]);

  return <video ref={player} className="hero-clip" data-playing={ready} src={source}
    muted playsInline loop preload="none" onPlaying={() => setReady(true)} />;
}

export function Hero() {
  const section = useRef<HTMLElement>(null);
  const [enabled, setEnabled] = useState(false);
  const [inView, setInView] = useState(false);
  const [visible, setVisible] = useState(true);
  const [phone, setPhone] = useState(false);

  useEffect(() => {
    const target = section.current;
    if (!target) return;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const viewport = window.matchMedia("(max-width: 720px)");
    const syncMotion = () => setEnabled(!motion.matches);
    const syncViewport = () => setPhone(viewport.matches);
    const syncVisibility = () => setVisible(!document.hidden);
    const observer = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting), { threshold: 0.25 });
    syncMotion();
    syncViewport();
    syncVisibility();
    observer.observe(target);
    motion.addEventListener("change", syncMotion);
    viewport.addEventListener("change", syncViewport);
    document.addEventListener("visibilitychange", syncVisibility);
    return () => {
      observer.disconnect();
      motion.removeEventListener("change", syncMotion);
      viewport.removeEventListener("change", syncViewport);
      document.removeEventListener("visibilitychange", syncVisibility);
    };
  }, []);

  const source = phone ? "/media/wash-visit-mobile.mp4" : "/media/wash-visit.mp4";

  return (
    <section className="studio-hero" data-hero ref={section} aria-labelledby="hero-title">
      <div className="wrap studio-hero-inner">
        <div className="studio-hero-copy">
          <span className="hero-service-label"><Droplets size={19} aria-hidden="true" /> Doorstep vehicle wash</span>
          <h1 id="hero-title">
            <span className="hero-heading-line">
              <TextPressure text="Washed where" />
            </span>
            <br />
            <em className="hero-pressure-accent">
              <TextPressure text="you park." maxScaleX={1.28} maxScaleY={1.22} />
            </em>
          </h1>
          <p>Pick a wash for your car, bike or auto. Share the parking location and book a time for the team to come to you.</p>
          <div className="studio-hero-actions">
            <a href="#car-wash-packages" className="button button-dark" data-pointer-surface="magnet">Choose a wash</a>
            <a href="#coverage" className="button button-outline"><MapPin size={17} aria-hidden="true" /> Check PIN code</a>
          </div>
        </div>
        <div className="hero-film-frame" data-pointer-surface="spotlight">
          <div className="studio-hero-media" aria-hidden="true">
            <div className="studio-hero-visual" data-hero-camera>
              <picture>
                <source media="(max-width: 720px)" srcSet="/images/wash-visit-mobile.webp" />
                <img src="/images/wash-visit.webp" alt="" width={1440} height={810} fetchPriority="high" />
              </picture>
              <WashFilm key={source} source={source} playing={enabled && inView && visible} />
            </div>
            <div className="studio-hero-shade" />
          </div>
          <button type="button" className="hero-film-control" onClick={() => setEnabled(!enabled)}>
            {enabled ? <Pause size={17} aria-hidden="true" /> : <Play size={17} aria-hidden="true" />}
            {enabled ? "Pause wash video" : "Play wash video"}
          </button>
        </div>
      </div>
    </section>
  );
}
