# Centralkomitee Calendar

A Cloudflare Worker that serves an ICS calendar feed from the [Centralkomitee Hamburg](https://tickets.centralkomitee.de) ticket API.

## Subscribe

Add to Google Calendar (or any calendar app) via URL:

```
https://centralkomitee-calendar.hasan-celik1501.workers.dev/calendar-4.ics
```

Google Calendar: **+ Other calendars → From URL** → paste the link.

## Features

- Fetches all upcoming events from the Centralkomitee ticket API
- Includes title, subtitle, doors/start time, price, venue, and ticket URL
- Refreshes on every calendar sync (~12h in Google Calendar)

## Deploy

```bash
npx wrangler deploy
```

## Files

- `cloudflare-worker.js` — the Worker source
- `wrangler.toml` — Cloudflare Worker config
