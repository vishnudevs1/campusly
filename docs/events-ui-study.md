# Events UI study & Campusly uplevel

A study of a live campus event hub (reference site) and what Campusly took from it. The reference site is a third-party product; it is described generically here, and none of its branding or imagery is reused.

## How this was captured

- Loaded with Playwright (Chromium) on 2 Jan 2027, signed out, at 1440×900 desktop and 390×844 mobile.
- The reference site is a client-rendered React SPA: a plain `curl` returns only the shell. Everything below comes from the rendered DOM, computed styles and screenshots.
- Every event listed on the live site was already past its registration window ("Registration Closed"), so the register-to-ticket flow could not be clicked through. That part is described from the shipped landing copy and the route bundles (`OrganizerDashboard`, `RegisteredEvents`, `ticket`, `AdminDashboard`) rather than from a live session.

## Screens reached signed out

| Screen | What it is |
| --- | --- |
| `/` | Marketing landing: hero with rotating event posters, a problem/solution block, "3 Steps to LAUNCH" (Discover · Register · Track), feature carousel, student vs club split, dark footer. |
| `/home` | The app home: a display headline, club/initiative marquee, category grid, then the all-events feed. |
| `/event/<slug>` | Event detail: poster hero, date/venue, registration state, fee, about, organiser card. |
| `/clubs` | Club & centre directory (~25 clubs). |
| `/gallery` | Full-bleed photo gallery. |
| `/signin` | Google sign-in and continue with email. |

## What is actually unique

1. **Poster-led discovery.** Every event is a poster image, a date (or date range), a title, a venue and a scarcity line ("Limited Seats left"); a category chip rail and search sit above it. Browsing reads like flipping through gig posters, not a table.
2. **Category vocabulary.** Nine icon-tiled categories (`Tech`, `Gaming`, `Music`, `Culture`, `Arts`, `Sports`, `Workshops`, `Media`, `Literature`) double as the feed's filter chips.
3. **Detail page is a conversion page.** Poster as hero, then a tight spec stack: date block, venue, Offline/Online, registration deadline, fee ("Free"), a single unmissable status button (red when closed), the about copy, and an "Organized by" card with the organiser's avatar.
4. **Register → QR ticket.** One account, one tap to register, and the registration becomes a QR ticket at the gate. The app keeps a "Registered" list and frames the loop as Discover → Register → Track (tickets, certificates, memories).
5. **Organiser side.** Create events, manage registrations, notify attendees, and read analytics; dedicated organiser and admin dashboards ship alongside the student app.
6. **Visual language.**
   - Light canvas, near-black ink; Inter for headings (600–800), rounded sans for body; pill-shaped black primary buttons.
   - Display headlines mix a bold word with an italic, marker-highlighted accent word ("*Comes* Alive", "What's Happening!").
   - Soft large radii, generous card padding, tilted poster marquee, illustrated feature panels, scroll-reveal motion, smooth scrolling, a near-black footer with a giant wordmark, and a black mobile bottom nav.
   - Light-only; no accent colour system beyond category hues.

## What the reference does that Campusly's events surfaces did not

- Campusly's events board was a day-grouped text list with a right-aligned "RSVP" chip: no search, no art, no visual hierarchy between the next event and the rest.
- The event detail hero was a soft gradient block, with venue/host as generic cards; the RSVP sidebar did not know your current status, had no countdown, no pass, no attendees, and the host line collided with the source link.
- There was no organiser view at all: a host could not see who RSVP'd or how many were interested.
- Home surfaced events only as plain rows in the rail, with no date at a glance.

## What Campusly took (structure, not look)

Kept Campusly's own brand: Geist type, coral/lilac/lime/sun/sky palette, existing tokens (radius, elevation, controls, focus rings), `going` / `interested` semantics, and reduced-motion support.

- **Events board**: search + category chips, a "Next up at VGU" featured card, a responsive art-led card grid with date badge, category tone, status pill (`Starts in N days`), venue and going count. Cards lift on hover; the arrow slides; everything stops under `prefers-reduced-motion`.
- **Event detail**: poster-style hero with category/official pills, title, and icon meta line; a sticky registration panel with live countdown, current RSVP state, and the **Campusly pass**: a perforated ticket with your name, event details and a real scannable QR (generated server-side from a deterministic `CL-XXXX-XXXX` code derived from event + user). Attendee avatars, organiser shortcut and the existing schedule/venues/photo wall/Q&A are preserved.
- **Organiser view**: a `Hosting` tab on Events with totals (events, going, interested) and per-event cards showing approval status, counts, and attendee avatars — all from existing `rsvps` data.
- **Home rail**: date-block event rows with a "Next up" kicker.
- **Public event page** (`/e/[id]`): the same poster hero, meta line and schedule styling, plus the header alignment fix that was previously overlapping the brand mark.

Deliberately not copied because Campusly has no data for it: poster photography (application-generated event art keyed to the category is used instead), ticket prices, seat scarcity, and the club directory.

## Screenshots after the change

Taken at 1440×900 and 390×844 against `npm run dev` with seeded VGU data.

- `docs/events-ui-study/campusly-events-desktop.webp` — board with featured card and grid
- `docs/events-ui-study/campusly-event-detail-desktop.webp` — detail with registration panel
- `docs/events-ui-study/campusly-ticket-desktop.webp` — pass after RSVP with QR
- `docs/events-ui-study/campusly-hosting-desktop.webp` — organiser view
- `docs/events-ui-study/campusly-events-mobile.webp` — mobile board
- `docs/events-ui-study/campusly-event-detail-mobile.webp` — mobile detail
- `docs/events-ui-study/campusly-public-event-desktop.webp` — signed-out public event page

## Verification

- `npm run test:unit` — 82 passed.
- `TEST_BASE_URL=… npm run test:api` — 20 passed.
- `npm run test:e2e` against a production build (`npm run build && npm start`) — 82 passed. The mobile lounge-chat sticker assertion used `.first()` over the whole page, which could match the hidden lounge preview in the sidebar; it now asserts on the visible `chat-message` list and passed the mobile flows file five times in a row.
- `npx tsc --noEmit` and `npm run lint` — clean (4 pre-existing warnings in untouched admin/notice files).
- Axe checks on `/events/evt-unifest` and `/e/evt-unifest` pass desktop and mobile.
- No schema migration was needed: the ticket pass derives a stable code from event + user, and the organiser view reads the existing `rsvps` rows.
