"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { CircleCheck, Clock, Mail, MapPin, Phone } from "lucide-react";
import { addContactMessage, useDemoStore } from "@/lib/demo-store";

const topics = [
  "Booking & scheduling",
  "Parking, water or power query",
  "Society / apartment bulk wash",
  "Refund or cancellation help",
  "Feedback or general question",
];

export function ContactForm() {
  const { profile } = useDemoStore();
  const [name, setName] = useState("");
  const [contact, setContact] = useState("");
  const [topic, setTopic] = useState(topics[0]);
  const [message, setMessage] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    if (name.trim().length < 2 || contact.trim().length < 5 || message.trim().length < 6) {
      setError("Please fill in your name, phone or email, and message.");
      return;
    }
    addContactMessage({ name, contact, topic, message });
    setName("");
    setContact("");
    setMessage("");
    setSent(true);
  }

  return (
    <div className="contact-layout">
      <div className="paper-card contact-card" data-reveal>
        <h2>Send us a message</h2>
        <p className="subtle">Messages submitted here appear directly in the CarWashMan Admin Dashboard.</p>
        {sent ? (
          <div className="contact-success" role="status" aria-live="polite">
            <div className="success-emblem"><CircleCheck size={34} aria-hidden="true" /></div>
            <h3>Message received</h3>
            <p>Thank you for contacting {profile.brandName}. Our team will follow up shortly.</p>
            <div className="confirm-actions">
              <button type="button" className="button button-dark button-small" onClick={() => setSent(false)}>Send another message</button>
              <Link href="/book/" className="button button-outline button-small">Book a wash</Link>
            </div>
          </div>
        ) : (
          <form className="form-group" onSubmit={submit}>
            <div className="form-row">
              <label>Full name
                <input value={name} onChange={(event) => setName(event.target.value)} placeholder="Your name" minLength={2} maxLength={80} required />
              </label>
              <label>Phone or email
                <input value={contact} onChange={(event) => setContact(event.target.value)} placeholder="+91 98... or email" minLength={5} maxLength={100} required />
              </label>
            </div>
            <label>Topic
              <select value={topic} onChange={(event) => setTopic(event.target.value)}>
                {topics.map((item) => <option key={item} value={item}>{item}</option>)}
              </select>
            </label>
            <label>Message
              <textarea value={message} onChange={(event) => setMessage(event.target.value)} placeholder="Share your vehicle type, parking area or question..." minLength={6} maxLength={500} rows={4} required />
            </label>
            {error && <p className="form-error" role="alert">{error}</p>}
            <div>
              <button type="submit" className="button button-dark" data-pointer-surface="magnet">Send message</button>
            </div>
          </form>
        )}
      </div>

      <aside className="paper-card contact-info" data-reveal data-pointer-surface="tilt3d">
        <h2 className="depth-layer-2">Reach {profile.brandName}</h2>
        <ul className="contact-detail-list depth-layer-1">
          <li><span className="service-emblem"><Phone size={20} aria-hidden="true" /></span><div><strong>Phone</strong><span>{profile.phone}</span></div></li>
          <li><span className="service-emblem"><Mail size={20} aria-hidden="true" /></span><div><strong>Email</strong><span>{profile.email}</span></div></li>
          <li><span className="service-emblem"><Clock size={20} aria-hidden="true" /></span><div><strong>Service hours</strong><span>{profile.hours}</span></div></li>
          <li><span className="service-emblem"><MapPin size={20} aria-hidden="true" /></span><div><strong>Service hub</strong><span>{profile.address}</span></div></li>
        </ul>
        <div className="contact-quick-links depth-layer-1">
          <Link className="text-link" href="/areas/">Check PIN code coverage</Link>
          <Link className="text-link" href="/refund-policy/">Read refund &amp; cancellation policy</Link>
        </div>
      </aside>
    </div>
  );
}
