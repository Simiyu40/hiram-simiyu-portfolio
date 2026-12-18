# Live-Site Evidence Audit

Reviewed evidence from the public deployments inspected during Phase 1 on
2026-12-18 (UTC). This document records verified observations and findings
only; it does not publish unverified third-party metrics or infer features
from an unreachable site.

## Method and scope

- Raw capture: server-side `fetch` of each public URL recorded in
  `.artifacts/live-audit/site-audit.json` (run at `2026-12-18T10:51:02.401Z`,
  script `scripts/audit-live-sites.mjs`).
- Rendered capture: headless Chromium at 1440×900, dark color scheme, 3-second
  post-load wait; recorded rendered text, headings, links, counters, forms,
  canvas count, missing image `alt` attributes, and console/network failures.
- Raw HTML, rendered HTML, screenshots, and JSON captures are gitignored under
  `.artifacts/live-audit/`.
- No forms were submitted, no authentication was bypassed, no third-party data
  was modified, and no private records were copied.
- Scope limits: one viewport/theme; no screen-reader, keyboard, or contrast
  testing of third-party sites; external claims such as Google review counts
  were not independently validated.

## Summary

| Target | Raw HTTP | Rendered DOM | Key verified findings |
| --- | --- | --- | --- |
| `https://afritradeos.website/` | `200`, title present, raw HTML **2,909 bytes** | Verified: 10,275 text chars, 1 canvas, 0 forms, 0 images missing `alt` | Raw SSR is title-only shell; hydrated prototype features and simulated-rail disclosures are present; 7 failed network requests/console errors observed in headless run |
| `https://kipririabreeze.website/` | `200`, raw HTML **349,211 bytes** | Verified: 15,282 text chars, 0 canvas, 3 forms, 0 images missing `alt` | Persistent zero placeholders in rendered DOM; conflicting phone vs WhatsApp numbers; mixed `KES`/`Ksh` labels; unconfirmed TikTok profile labeled pending; guest stories/Google review content present |
| `https://d2i-school-management-system.vercel.app/` | Unreachable: `fetch failed` | Unreachable: `page.goto` timeout after 30,000 ms; 1 failed request | No status, title, body, or features verified; keep **In Discovery** until deployment responds or approved proof assets are supplied |

## AfriTrade OS

URL: `https://afritradeos.website/`  
Raw title: `AfriTrade OS — from the shamba to the world’s table`

### Verified observations

- **SSR gap:** raw HTML is 2,909 bytes and contains the document title/shell;
  main product copy appears only after client-side rendering (rendered text
  length 10,275 characters). This is an audit finding; it is not the pattern
  to copy for this portfolio, which requires semantic content in SSR HTML.
- **Rendered prototype scope:** hydrated DOM presents the prototype as a
  four-portal, single-record agricultural trade system covering offline till
  sales, packhouse grading/hubs, buyer escrow, and corridor settlement.
- **Rendered feature labels verified on the live page:** offline queue/replay;
  eTIMS receipts; harvest pledges; cold-chain monitoring against a 7.2 °C line;
  GS1 batches with hash-chained provenance; escrow `85/10/2/3` split reconciled
  to the cent; 10 currencies; PAPSS corridors; GPS shipment tracking and NTB
  tickets; micro-credit against sales records.
- **Trust disclosures verified in rendered DOM:**
  - “Rails are simulated”
  - “M-Pesa Daraja, KRA eTIMS, PAPSS, customs single windows,
    tradebarriers.africa and MQTT telemetry are deterministic local simulators
    behind adapter interfaces. Nothing in this prototype calls a live
    endpoint.”
  - “A working prototype…”; “Prototype, not a production settlement service.”
  - “Photography is illustrative and does not depict named customers or
    facilities.”
- **Runtime observation:** headless render logged 7 failed network
  requests/console errors including `Failed to load resource:
  net::ERR_NETWORK_CHANGED` and “An unknown error occurred when fetching the
  script.” The cause was not diagnosed. Do not claim a clean runtime baseline
  for the third-party site; the hydrated content and disclosures were still
  readable.

### Portfolio treatment

- Case study may describe only the verified prototype capabilities and must
  carry the simulation disclosure: external rails are deterministic local
  simulators, grading is rule-based, and photography is illustrative.
- Do not describe AfriTrade OS as a licensed, live, or production settlement
  service.
- Outcome status remains `Not Yet Measured`; no performance/test result claims
  are published.

## Kipriria Mountain Breeze Hotel

URL: `https://kipririabreeze.website/`  
Raw title: `Kipriria Mountain Breeze Hotel | Eldoret, Kenya`

### Verified observations

- **Rendered site scope:** live public hospitality site with rooms/suites,
  restaurant/dining, sauna & wellness, conference facilities, guest stories,
  location/map section, booking flow, and contact paths. Rendered DOM contains
  3 forms and 0 images missing `alt`.
- **Pricing content present:** room section lists prices including “FROM KES
  850”, “FROM KES 2,500”, “FROM KES 800”, “FROM KES 1,200”, “FROM KES 1,800”,
  “FROM KES 950”, and “FROM KES 1,650”; booking copy also shows “Rooms from Ksh
  6,500 / night”. Currency labels mix **KES** and **Ksh** on the same page.
- **Placeholder metrics visible in rendered DOM:** after render/wait the page
  displays:
  - `0+` — “DESIGNED ROOMS & SUITES”
  - `0★` — “AVERAGE GUEST RATING”
  - `0` — “CURATED EXPERIENCES UNDER ONE ROOF”
  - `0m` — “ABOVE SEA LEVEL, NANDI HILLS”, while body copy elsewhere states
    “1,600m above sea level”.
  These are persistent audit findings, not acceptable design patterns.
- **Contact-channel inconsistency:**
  - Phone/contact labels and `tel:` links use `+254 119 680 922`
    (`tel:+254119680922`), including “PHONE & WHATSAPP +254 119 680 922”.
  - WhatsApp links use a different number: `https://wa.me/254759956504`,
    labeled “WhatsApp +254 759 956504”.
  - Email shown as `kipririabreeze@gmail.com`.
  - The page states “Every channel below is real” while listing a TikTok entry
    labeled “@kipriria (pending)” linked to
    `https://www.tiktok.com/search?q=Kipriria%20Mountain%20Breeze%20Hotel%20Nandi%20Hills`
    rather than a confirmed profile.
- **Third-party review/testimonial content present (not independently
  verified):** rendered page includes a “GUEST STORIES” section with a guest
  quote attributed to “Wacera M.”, plus Google review claims (`4.7`,
  “128 reviews on Google”) whose links point to a Google Maps search URL for
  the hotel; these third-party counts were not verified independently and must
  not be republished as portfolio metrics.
- **Attribution:** raw HTML/loading shell contains “crafted by Hiram”; this is
  present in the site source, not treated as an independently verified outcome.

### Portfolio treatment

- Case study may describe the verified live site sections, booking/contact
  flows, room pricing content, guest-story section, and source attribution
  with those limits.
- The zero placeholders, conflicting phone/WhatsApp numbers, mixed currency
  labels, and pending TikTok link are documented audit findings; do not copy
  them into this portfolio. Any canonical Kipriria contact detail must be
  confirmed by the owner before publishing.
- Outcome status remains `Not Yet Measured`.

## D2i School Management System

URL: `https://d2i-school-management-system.vercel.app/`

### Verified observations

- Raw fetch failed (`fetch failed`); rendered Chromium navigation exceeded
  30,000 ms and failed (`page.goto: Timeout 30000ms exceeded`).
- No HTTP status, title, HTML body, feature inventory, screenshot, or
  deployment evidence was obtained.
- Timeout is not evidence of any feature or of permanent downtime.

### Portfolio treatment

- Status stays **In Discovery**; verified capabilities list is empty.
- Publish only after the user supplies verified proof assets, permission
  details, and deployable evidence; no feature claims from this audit.

## Follow-ups before Phase 2 publication

1. Keep canonical contact/identity in `src/data/contact.ts` only; never derive
   phone/WhatsApp from Kipriria's inconsistent third-party display.
2. Confirm whether D2i will supply proof assets and test/deployment evidence.
3. Confirm permissions before quoting Kipriria guest stories or AfriTrade copy.
4. Preserve simulation/live distinctions and `Not Yet Measured` outcomes.
5. Re-run `npm run audit:sites` after any live-site change; review new
   captures before editing this document.
