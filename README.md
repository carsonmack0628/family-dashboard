<p align="center">
  <img src="icons/icon-192.png" alt="HomeWell app icon" width="96" height="96">
</p>

<h1 align="center">HomeWell</h1>
<p align="center">Your shared household dashboard.</p>

## Overview

An installable web app for organizing everyday life in one shared place. The dashboard brings together household planning, lists, weather and a clock, with authenticated access and shared data across devices.

## Features

- View and manage the week's events and appointments.
- Share to-do lists, shopping lists and activity ideas.
- Add and browse personal reminders in the “Reason I Like You” card.
- See current weather, the weekly forecast, time and date.
- Sync household information between authorized accounts.
- Install as a home-screen app on a phone or tablet.

## Technology

| Layer | Technology |
| --- | --- |
| Frontend | HTML, CSS, JavaScript |
| Hosting | Cloudflare Workers (static assets) |
| Data | Supabase |
| Weather | Open-Meteo |
| Authentication | Supabase email/password and household membership |

## Getting started

Open [HomeWell](https://homewell.carsonmack.workers.dev) and sign in using your authorized household account. On iPhone or iPad, open in Safari and choose **Share → Add to Home Screen**.

An existing Supabase project is required, with the app's `family_members` and `family_items` tables, appropriate row-level access policies, and authorized users. The public client configuration lives in `config.js`; never put a Supabase service-role key or administrative credentials in the frontend. The Cloudflare host serves the application files, not the household database.

## Local development

Install Node.js, clone the repository, and stage the runtime assets:

```bash
node scripts/build-cloudflare.mjs
npx wrangler dev
```

The local frontend uses the Supabase project configured in `config.js`. Use a separate, correctly configured development project if you need to test data changes without modifying the shared household data. Rerun the build command after editing the source.

## Deployment

Cloudflare Workers publishes the contents of `dist/`, which are staged using an explicit allowlist of runtime assets. The existing Supabase authentication and household data are unchanged by a normal frontend deployment.

For Cloudflare Workers Builds, connect this repository's `main` branch:

| Setting | Value |
| --- | --- |
| Worker name | `homewell` |
| Root directory | Repository root |
| Build command | `node scripts/build-cloudflare.mjs` |
| Deploy command | `npx wrangler deploy` |

For a manual deployment:

```bash
node scripts/build-cloudflare.mjs
npx wrangler deploy
```

After deploying, verify sign-in, data sync, weather and the offline app shell. Shared data changes require an internet connection. Browser sessions and local caches are origin-specific; sign in again when switching hosts. The legacy GitHub Pages deployment can be disabled separately now that the Cloudflare deployment has been verified.

## Project structure

- `index.html` — dashboard and sign-in interface.
- `styles.css` — dashboard styling and responsive layout.
- `app.js` — dashboard interactions and rendering.
- `database.js` and `config.js` — shared data and authentication configuration.
- `weather.js` — weather display and forecasts.
- `sw.js`, `manifest.webmanifest`, `icons/` — installable web app assets.
- `scripts/build-cloudflare.mjs` and `wrangler.jsonc` — Cloudflare build and hosting configuration.

## The Well collection

- **WatchWell** — a curated video library.
- **ListenWell** — a personal audio library.
- **HomeWell** — a shared household dashboard (this project).
