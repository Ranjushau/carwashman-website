# CarWashMan

CarWashMan is a doorstep vehicle wash booking platform: a Next.js frontend (customer site, staff portal and admin panel) backed by a real Node.js server (`preview.cjs`, started via `server.cjs`) with its own JSON file database at `data/carwashman-db.json`. Prices, neighbourhoods, staff and bookings that ship with the project are sample data for a Kolkata-area preview.

> This README previously described an older, frontend-only "Rinse Lane" demo build (no backend, data only in the browser). The project has since grown a real server with login, OTP, payments tracking and an admin/staff panel — this file now documents that current app. If you are comparing against an older copy of this README, trust this one.

## Run the application locally

Use Node.js 22.12 or later.

    npm ci
    npm run build
    node server.cjs

This builds the static frontend into `out/`, then starts the full server (frontend + `/api/*` backend) on `http://localhost:3000` (set `PORT` to change it). Open `/`, `/book/`, `/track/`, `/staff/` and `/admin/`.

For day-to-day frontend editing (hot reload, no backend), `npm run dev` also works, but booking/login/tracking calls will fail with nothing listening on `/api/*` unless `node server.cjs` is also running in another terminal on the same port.

## Pages

| Path | Purpose |
| --- | --- |
| / | Wash video, vehicle selection, package comparison and PIN code check |
| /car-wash/ | Wash inclusions and the on-site visit process |
| /pricing/ | Rates by vehicle type |
| /areas/ | PIN code coverage |
| /book/ | Vehicle, package, parking address, preferred time, payment and contact details |
| /track/ | Visit confirmation, technician travel and wash progress |
| /my-services/ | A signed-in customer's own booking history |
| /staff/ | Staff login, assigned jobs, job checklist, cash collection and earnings |
| /admin/ | Password-protected: scheduling, staff, rates, coupons, reviews, messages, tickets, settlements and payment records |
| /help/ | Questions about access, rates and appointments |

## Wash visit workflow

A customer selects a vehicle and wash package (Bike, Three-wheeler or Four-wheeler), picks a parking address, access instructions and preferred visit window, and pays cash-on-service or via UPI. The admin (or the assigned staff member from their own portal) advances the visit through Requested → Confirmed → Team on the way → Washing on site → Wash complete, and the customer follows the same visit on `/track/`.

Try `CWM-DEMO1` on the Track visit page to see the seeded sample booking. New real bookings get their own `CWM-...` reference. Booking, tracking, staff and admin views all read the same server-side data, so they stay in sync regardless of which browser or device opens them — unlike a browser-only demo store, nothing here is tied to one visitor's local storage.

## Deploying

This is **not** a static site that can simply be uploaded to shared/static hosting — `node server.cjs` must be kept running (e.g. under `pm2` or a `systemd` service) on the machine serving the site, because it both serves the built `out/` files and answers every `/api/*` request the frontend depends on (login, OTP, bookings, tracking, admin, staff). Put a reverse proxy (Nginx, Caddy, etc.) in front of it for TLS termination; see the Security notes below for the headers it already sends.

If you only need the static marketing pages (`/`, `/car-wash/`, `/pricing/`, `/areas/`, `/help/` and the legal pages) with no login, booking, tracking, staff or admin functionality, those alone could be hosted statically from `out/` — but that is not the full product.

## Environment variables

Copy `.env.example` to `.env` and fill it in before deploying — see that file for what each variable does (`ADMIN_PASSWORD`, `PORT`, `SMS_API_KEY`, `PDF_HMAC_SECRET`).

## Security notes before you go live

- **Change the admin password on first login** (Admin panel → Settings → Change password). It is no longer shown anywhere in the app.
- **Connect a real payment gateway.** Today, "Online · UPI" marks an order paid as soon as the customer *types in* a UPI reference — nothing on the server actually confirms money was received. Before accepting real payments, integrate a gateway (Razorpay, Cashfree, PayU, etc.) and verify its signed server-to-server webhook before setting `paymentStatus: "paid"`.
- **Connect a real SMS/Email OTP provider** and set `SMS_API_KEY`. Until then, OTPs are only printed to the server's own console — no code is actually sent to the customer or staff member.
- `data/carwashman-db.json` holds password hashes, staff Aadhaar numbers, phone numbers and session tokens. It is already excluded via `.gitignore` — never commit it, and back it up securely (it is the only copy of your data; there is no database replication here).
- The server sends a Content-Security-Policy (with a fresh per-request nonce for its own inline bootstrap scripts), HSTS and other security headers on every response. If you deploy behind a CDN/reverse proxy, make sure it forwards these headers (or sets equivalent ones) rather than stripping them.
- Sessions now expire (12h for admin, 30 days for staff/customers) instead of staying valid forever.

## Edit the project

- Edit packages, vehicle types, sample coverage, visit stages and FAQs in `lib/catalog.ts`.
- The client-side data layer and API calls to the backend are in `lib/demo-store.ts` (the name is historical — it talks to the real server, it does not store data only in the browser).
- The backend (routes, database, auth, rate limiting, PDF/CSV generation) lives entirely in `preview.cjs`; `server.cjs` just starts it.
- Shared styles are in `app/styles.css`. Landing and cursor styles are in `app/studio.css`.
- The theme control appears in the site header and dashboard. The page uses the system theme on a first visit and stores an explicit choice on this browser. The two palettes and page gradients are in `app/theme.css`; the pre-hydration script that applies the stored choice before paint is `public/theme-init.js`.
- Section entrances, staggered cards, text reveals and interactive highlights are in `components/site-motion.tsx` and `app/motion.css`. The booking controls remain usable with reduced motion or touch input.
- Desktop and mobile videos are in `public/media`. The hero has a pause control. Motion also stops when the video is off screen or the page is hidden.
- A single transparent canvas draws water ripples and a cooling glow trail across routes. Swarm particles gather around the homepage vehicle cards and service gallery controls.
- The hero uses an interactive canvas text lens and the coverage heading assembles from particles. The text and cursor effects work without WebGL, respect reduced motion and use regular text on touch devices.
- The 3D car uses a software-rendered turntable when WebGL is unavailable.

## Reference and footage credits

- The on-site appointment explanation, package detail structure and access FAQs draw on [Cleancy](https://cleancy.in/) and its [vehicle wash page](https://cleancy.in/car-wash).
- The edited hero uses illustrative stock footage from Tima Miroshnichenko's [brush and foam close-up](https://www.pexels.com/video/a-person-car-washing-6872065/) and kaboompics' [outdoor rinse](https://www.pexels.com/video/person-doing-a-car-wash-4863283/), under the [Pexels License](https://www.pexels.com/license/).
- The headline and cursor effects adapt [Warp Text](https://reactbits.dev/text-animations/warp-text), [Particle Text](https://reactbits.dev/text-animations/particle-text), [Glow Cursor](https://reactbits.dev/animations/glow-cursor) and [Swarm Cursor](https://reactbits.dev/animations/swarm-cursor) from React Bits by David Haz. The license is in `public/notices/react-bits.txt`.
- The gradients, motion and card interactions also draw on [Aurora](https://reactbits.dev/backgrounds/aurora), [Animated Content](https://reactbits.dev/animations/animated-content), [Blur Text](https://reactbits.dev/text-animations/blur-text), [Tilted Card](https://reactbits.dev/components/tilted-card), [Spotlight Card](https://reactbits.dev/components/spotlight-card), [Glare Hover](https://reactbits.dev/animations/glare-hover), [Magnet](https://reactbits.dev/animations/magnet) and [Count Up](https://reactbits.dev/text-animations/count-up).
- See [Next.js static exports](https://nextjs.org/docs/app/guides/static-exports), [GSAP ScrollTrigger](https://gsap.com/docs/v3/Plugins/ScrollTrigger/) and [React Three Fiber Canvas](https://r3f.docs.pmnd.rs/api/canvas) for build and animation frameworks.
