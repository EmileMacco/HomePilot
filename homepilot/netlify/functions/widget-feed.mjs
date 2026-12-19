// HomePilot widget-feed: read-only snapshot for the iPhone Home Screen widget.
// Place at: homepilot/netlify/functions/widget-feed.mjs
// URL: https://<jouw-site>.netlify.app/widget-feed/<WIDGET_FEED_TOKEN>

export const config = { path: "/widget-feed/*" };

const TZ = "Europe/Amsterdam";
const DEFAULT_PREGNANCY_START = "2026-08-08";

function todayIsoInTz() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(new Date());
}
function dayNum(iso) {
  const [y, m, d] = iso.split("-").map(Number);
  return Math.round(Date.UTC(y, m - 1, d) / 86400000);
}
function addDaysIso(iso, n) {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}
function dayOfMonth(iso) {
  return Number(iso.slice(8, 10));
}

function eventsFor(iso, data) {
  const out = [];
  const [y, m, d] = iso.split("-").map(Number);

  (data.birthdays || []).forEach((b) => {
    if (b.day === d && b.month === m) {
      out.push({
        title: b.year ? `${b.name} wordt ${y - b.year}` : b.name,
        time: "",
        endTime: "",
        allDay: true,
        owner: "Samen",
        isBirthday: true,
      });
    }
  });

  (data.events || []).forEach((e) => {
    const excluded = (e.excludedDates || []).includes(iso);
    let hit = false;
    if (e.date === iso) {
      hit = !excluded;
    } else if (e.repeat && e.repeat !== "none" && !excluded) {
      const diff = dayNum(iso) - dayNum(e.date);
      if (diff >= 0) {
        if (e.repeat === "week") hit = diff % 7 === 0;
        else if (e.repeat === "2week") hit = diff % 14 === 0;
        else if (e.repeat === "4week") hit = diff % 28 === 0;
        else if (e.repeat === "month") hit = dayOfMonth(iso) === dayOfMonth(e.date);
      }
    }
    if (!hit && e.endDate && e.endDate > e.date && iso > e.date && iso <= e.endDate) hit = true;
    if (hit) {
      out.push({
        title: e.title,
        time: e.allDay ? "" : e.time || "",
        endTime: e.allDay ? "" : e.endTime || "",
        allDay: !!e.allDay,
        owner: e.owner || "Samen",
        isBirthday: false,
      });
    }
  });

  return out.sort((a, b) => (a.time || "").localeCompare(b.time || ""));
}

function groceriesFor(iso, data) {
  const stores = data.stores || [];
  const items = [];
  const perStore = [];
  stores.forEach((s) => {
    const open = ((data.lists || {})[s] || []).filter((i) => !i.done && (!i.validFrom || i.validFrom <= iso));
    if (open.length) perStore.push({ name: s, count: open.length });
    open.forEach((i) => items.push({ text: i.text, qty: i.qty || 1, store: s }));
  });
  return { count: items.length, stores: perStore, items: items.slice(0, 20) };
}

function pregnancyFor(iso, data) {
  const start = data.pregnancy?.startDate || DEFAULT_PREGNANCY_START;
  const days = dayNum(iso) - dayNum(start);
  if (days < 0) return null;
  const total = 280;
  return {
    week: Math.floor(days / 7),
    day: days % 7,
    daysLeft: Math.max(0, total - days),
    dueDate: addDaysIso(start, total),
    progress: Math.min(1, days / total),
  };
}

export default async (req) => {
  const token = new URL(req.url).pathname.split("/").filter(Boolean).pop();
  const expected = process.env.WIDGET_FEED_TOKEN;
  const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!expected || !supabaseUrl || !serviceKey) {
    return new Response("Feed not configured", { status: 500 });
  }
  if (token !== expected) return new Response("Not found", { status: 404 });

  // New "sb_secret_..." keys go in apikey only; legacy service_role keys (JWT) also need Authorization.
  const headers = { apikey: serviceKey };
  if (serviceKey.startsWith("eyJ")) headers.Authorization = `Bearer ${serviceKey}`;
  const res = await fetch(`${supabaseUrl}/rest/v1/household?id=eq.homepilot&select=data`, { headers });
  if (!res.ok) return new Response("Upstream error", { status: 502 });
  const rows = await res.json();
  const data = rows?.[0]?.data;
  if (!data) return new Response("No data", { status: 502 });

  const today = todayIsoInTz();
  const body = {
    today,
    pregnancy: pregnancyFor(today, data),
    agenda: eventsFor(today, data),
    groceries: groceriesFor(today, data),
  };
  return new Response(JSON.stringify(body), {
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });
};
