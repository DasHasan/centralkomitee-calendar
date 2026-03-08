// Cloudflare Worker — serves an ICS calendar feed
// Deploy at https://dash.cloudflare.com → Workers & Pages → Create Worker
// Then subscribe Google Calendar to: https://your-worker.workers.dev/calendar.ics

const API_URL = "https://tickets.centralkomitee.de/faceless/pwa/1/catalog/products?type=Ticket";

const LOCATIONS = {
  9606:  { name: "Centralkomitee",          address: "Neuer Kamp 30, 20357 Hamburg" },
  11896: { name: "Deutsches Schauspielhaus", address: "Kirchenallee 39, 20099 Hamburg" },
  17101: { name: "Venue Hamburg",            address: "Hamburg" },
};

export default {
  async fetch(request) {
    const url = new URL(request.url);
    if (url.pathname !== "/calendar-4.ics") {
      return new Response("Not found", { status: 404 });
    }

    const res = await fetch(API_URL, { headers: { Accept: "application/json" } });
    if (!res.ok) return new Response("Upstream error", { status: 502 });

    const events = await res.json();
    const ics = buildICS(events);

    return new Response(ics, {
      headers: {
        "Content-Type": "text/calendar; charset=utf-8",
        "Content-Disposition": 'attachment; filename="centralkomitee.ics"',
        // Cache for 6 hours so Google Calendar gets fresh data
        "Cache-Control": "public, max-age=21600",
      },
    });
  },
};

function buildICS(events) {
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Centralkomitee//Events//DE",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "X-WR-CALNAME:Centralkomitee Events",
    "X-WR-TIMEZONE:Europe/Berlin",
  ];

  for (const e of events) {
    const loc = LOCATIONS[e.location_id] || { name: "Hamburg", address: "Hamburg" };
    const startTime = e.time_begin || e.time_open || "20:00";
    const endTime   = addHours(startTime, 2);

    const dtstart = formatDT(e.valid_start_on, startTime);
    const dtend   = formatDT(e.valid_start_on, endTime);
    const dtstamp = formatNow();

    const title = e.supertitle ? `${e.supertitle}: ${e.title}` : e.title;
    const desc  = buildDescription(e, loc);

    lines.push("BEGIN:VEVENT");
    lines.push(`UID:ck-event-${e.id}@centralkomitee.de`);
    lines.push(`DTSTAMP:${dtstamp}`);
    lines.push(`DTSTART;TZID=Europe/Berlin:${dtstart}`);
    lines.push(`DTEND;TZID=Europe/Berlin:${dtend}`);
    lines.push(`SUMMARY:${escapeICS(title)}`);
    lines.push(`DESCRIPTION:${escapeICS(desc)}`);
    lines.push(`LOCATION:${escapeICS(loc.name + ", " + loc.address)}`);
    const eventUrl = e.redirect || `https://tickets.centralkomitee.de/product/${e.id}/${e.ptitle}`;
    lines.push(`URL:${eventUrl}`);
    lines.push("END:VEVENT");
  }

  lines.push("END:VCALENDAR");

  // ICS requires CRLF line endings and max 75 chars per line (fold longer lines)
  return lines.map(foldLine).join("\r\n") + "\r\n";
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function formatDT(dateStr, timeStr) {
  // "2026-03-08", "19:00" → "20260308T190000"
  return dateStr.replace(/-/g, "") + "T" + timeStr.replace(":", "") + "00";
}

function formatNow() {
  return new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "").replace("Z", "Z");
}

function addHours(timeStr, hours) {
  const [h, m] = timeStr.split(":").map(Number);
  return `${String((h + hours) % 24).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

function buildDescription(e, loc) {
  const eventUrl = e.redirect || `https://tickets.centralkomitee.de/product/${e.id}/${e.ptitle}`;
  const parts = [];
  if (e.subtitle)   parts.push(e.subtitle);
  if (e.time_open)  parts.push(`Einlass: ${e.time_open} Uhr`);
  if (e.time_begin) parts.push(`Beginn: ${e.time_begin} Uhr`);
  if (e.min_price)  parts.push(`Ab ${e.min_price.toFixed(2)} €`);
  parts.push(`Tickets: ${eventUrl}`);
  return parts.join("\n");
}

function escapeICS(str) {
  return str
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    // newlines in values must be literal \n (escaped)
    .replace(/\r\n|\r|\n/g, "\\n");
}

// RFC 5545: fold lines longer than 75 octets
function foldLine(line) {
  if (line.length <= 75) return line;
  let result = "";
  while (line.length > 75) {
    result += line.substring(0, 75) + "\r\n ";
    line = line.substring(75);
  }
  return result + line;
}
