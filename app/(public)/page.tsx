import Link from "next/link";
import { CalendarDays, Check, CircleCheck, ClipboardCheck, Droplets, Gauge, MapPin, ShieldCheck, Sparkles, Wind, Wrench } from "lucide-react";
import { CareStudio } from "@/components/care-studio";
import { FaqList } from "@/components/faq-list";
import { HomeShowcase } from "@/components/home-showcase";
import { ImageTrail } from "@/components/image-trail";
import { LandingMotion } from "@/components/landing-motion";
import { ParticleText } from "@/components/particle-text";
import { RevealText } from "@/components/reveal-text";
import { ReviewsSection } from "@/components/reviews-section";
import { ServiceGallery } from "@/components/service-gallery";
import { PinChecker } from "@/components/catalog-ui";
import { careAddons, faqs, formatRupees, studioHighlights, visitSteps, washMachines } from "@/lib/catalog";

const stepIcons = [CalendarDays, MapPin, ClipboardCheck, CircleCheck];
const machineIcons = [Gauge, Droplets, Wind, Sparkles];

const parkingChecklist = [
  "Leave room around the vehicle for the technician to work.",
  "Remove loose items from the seats and footwells before a cabin clean.",
  "Share the gate, parking bay and any water or power restrictions when you book.",
];

export default function Home() {
  return (
    <LandingMotion>
      <HomeShowcase />
      <nav className="service-jump service-jump-4 wrap" aria-label="Explore vehicle care" data-stagger>
        <a href="#service-gallery"><Droplets size={22} aria-hidden="true" /><span>What we clean</span></a>
        <a href="#care-studio"><Wrench size={22} aria-hidden="true" /><span>3D wash &amp; machines</span></a>
        <a href="#how-it-works"><CalendarDays size={22} aria-hidden="true" /><span>How visits work</span></a>
        <a href="#coverage"><MapPin size={22} aria-hidden="true" /><span>Check your area</span></a>
      </nav>

      <section className="studio-section wrap eco-highlights" aria-labelledby="highlights-heading">
        <div className="studio-section-heading" data-reveal="text">
          <div>
            <div className="studio-kicker"><ShieldCheck size={18} aria-hidden="true" /> Built for modern parking spaces</div>
            <h2 id="highlights-heading"><RevealText>Cleaner finish, less water.</RevealText></h2>
          </div>
          <p>Designed for apartment basements, society bays and home driveways with controlled spray equipment and paint-safe formulas.</p>
        </div>
        <div className="highlights-grid" data-stagger>
          {studioHighlights.map((item) => (
            <article className="highlight-card paper-card" key={item.label} data-pointer-surface="tilt3d">
              <strong className="highlight-value depth-layer-2">{item.value}</strong>
              <h3 className="depth-layer-1">{item.label}</h3>
              <p className="depth-layer-1">{item.detail}</p>
            </article>
          ))}
        </div>
      </section>

      <ServiceGallery />
      <CareStudio />

      <section className="studio-section wrap equipment-section" id="equipment" aria-labelledby="equipment-heading">
        <div className="studio-section-heading" data-reveal="text">
          <div>
            <div className="studio-kicker"><Wrench size={18} aria-hidden="true" /> On-site wash equipment</div>
            <h2 id="equipment-heading"><RevealText>Machines we bring to your spot.</RevealText></h2>
          </div>
          <p>Every technician arrives with portable, low-splash wash gear tailored for cars, bikes and three-wheelers.</p>
        </div>
        <div className="equipment-grid" data-stagger>
          {washMachines.map((machine, index) => {
            const Icon = machineIcons[index % machineIcons.length];
            return (
              <article className="equipment-card paper-card" key={machine.id} data-pointer-surface="tilt3d">
                <div className="equipment-top depth-layer-1">
                  <span className="service-emblem"><Icon size={22} aria-hidden="true" /></span>
                  <span className="equipment-spec">{machine.spec}</span>
                </div>
                <h3 className="depth-layer-2">{machine.name}</h3>
                <p className="depth-layer-1">{machine.summary}</p>
                <div className="equipment-use depth-layer-1"><Check size={16} aria-hidden="true" /><span>{machine.usedFor}</span></div>
              </article>
            );
          })}
        </div>
      </section>

      <section className="booking-story" id="how-it-works" aria-labelledby="booking-story-heading">
        <div className="studio-section wrap journey-layout">
          <div className="journey-intro">
            <div data-reveal>
              <h2 id="booking-story-heading"><RevealText>From booking to clean.</RevealText></h2>
              <p>Choose the wash, share the parking spot and follow the technician’s visit from confirmation to completion.</p>
              <Link href="/track/" className="button button-dark" data-pointer-surface="magnet">Track a visit</Link>
            </div>
          </div>
          <div className="journey-rail" data-journey>
            <div aria-hidden="true" className="journey-guide-line"><span data-journey-track /></div>
            <ol className="journey-steps">
              {visitSteps.map(({ title, body }, index) => {
                const Icon = stepIcons[index];
                return <li key={title} data-reveal><span className="journey-icon"><Icon size={22} aria-hidden="true" /></span><h3>{title}</h3><p>{body}</p></li>;
              })}
            </ol>
          </div>
        </div>
      </section>

      <section className="studio-section wrap addons-section" id="addons" aria-labelledby="addons-heading">
        <div className="studio-section-heading" data-reveal="text">
          <div>
            <div className="studio-kicker"><Sparkles size={18} aria-hidden="true" /> Extra protection</div>
            <h2 id="addons-heading"><RevealText>Popular care add-ons.</RevealText></h2>
          </div>
          <p>Mention any of these extras in your booking notes to pair them with your exterior or cabin wash.</p>
        </div>
        <div className="addons-grid" data-stagger>
          {careAddons.map((addon) => (
            <article className="addon-card paper-card" key={addon.name} data-pointer-surface="tilt3d">
              <div className="addon-head depth-layer-2">
                <h3>{addon.name}</h3>
                <span className="addon-price">+{formatRupees(addon.price)}</span>
              </div>
              <p className="depth-layer-1">{addon.detail}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="studio-section wrap wash-prep" aria-labelledby="parking-heading">
        <ImageTrail className="wash-prep-photo">
          <div className="gallery-camera" data-gallery-camera data-photo-reveal>
            <img src="/images/wash-visit-mobile.webp" alt="A detail brush working over soap suds on a car panel" width={768} height={558} loading="lazy" />
          </div>
        </ImageTrail>
        <div className="wash-prep-copy" data-reveal>
          <div className="studio-kicker"><MapPin size={18} aria-hidden="true" /> Visit preparation</div>
          <h2 id="parking-heading"><RevealText>Get your parking spot ready.</RevealText></h2>
          <ul data-stagger>{parkingChecklist.map((item) => <li key={item}><Check size={19} aria-hidden="true" />{item}</li>)}</ul>
          <Link className="text-link" href="/help/">Read booking help</Link>
        </div>
      </section>

      <ReviewsSection />

      <section className="studio-section wrap booking-questions" aria-labelledby="question-heading">
        <div data-reveal="text"><h2 id="question-heading"><RevealText>Before you book.</RevealText></h2><p>Check what the team needs for an on-site wash and how to follow your visit.</p><Link className="text-link" href="/help/">See all booking help</Link></div>
        <div><FaqList items={faqs} /></div>
      </section>

      <section className="studio-section wrap studio-coverage" id="coverage" aria-labelledby="coverage-heading">
        <div className="coverage-panel" data-reveal data-pointer-surface="tilt3d">
          <div className="depth-layer-1">
            <span className="coverage-icon"><MapPin size={25} aria-hidden="true" /></span>
            <h2 id="coverage-heading">Can we reach<br /><ParticleText>your spot?</ParticleText></h2>
            <p>Check the PIN code where your vehicle is parked.</p>
          </div>
          <div className="depth-layer-1"><PinChecker inverse /><Link href="/areas/" className="coverage-link">Browse service areas</Link></div>
        </div>
      </section>
    </LandingMotion>
  );
}
