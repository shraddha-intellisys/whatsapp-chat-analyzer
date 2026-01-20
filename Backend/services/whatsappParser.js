const { ymd, addDays, startOfDay } = require("../utils/date");

const LINE_START =
  /^(\d{1,2}[\/.-]\d{1,2}[\/.-]\d{2,4}),\s(\d{1,2}:\d{2}(?::\d{2})?(?:\s?[ap]m)?)\s-\s(.*)$/i;

const LINE_START_IOS =
  /^\[(\d{1,2}[\/.-]\d{1,2}[\/.-]\d{2,4}),\s(\d{1,2}:\d{2}(?::\d{2})?)\]\s(.*)$/i;
const AUTHOR_MSG = /^([^:]{1,80}):\s(.*)$/;

const JOIN_PATTERNS = [
  { re: /^(.+?)\sjoined using this group's invite link/i, pick: 1 },
  { re: /^(.+?)\sjoined from the community/i, pick: 1 },
  { re: /^(.+?)\swas added/i, pick: 1 },
  { re: /^You added\s(.+)$/i, pick: 1 },
  { re: /^(.+?)\sadded\s(.+)$/i, pick: 2 }
];

function parseDateTime(dateStr, timeStr) {
  // Support dd/mm/yyyy OR dd-mm-yyyy OR dd.mm.yyyy
  const parts = dateStr.trim().split(/[\/.-]/).map(s => s.trim());
  const dd = Number(parts[0]);
  const mm = Number(parts[1]);
  let yyyy = Number(parts[2]);

  if (yyyy < 100) yyyy = 2000 + yyyy;

  let time = timeStr.trim().toLowerCase();
  const isPM = time.includes("pm");
  const isAM = time.includes("am");

  time = time.replace("am", "").replace("pm", "").trim();

  // Support HH:mm OR HH:mm:ss
  const tparts = time.split(":").map(Number);
  let hh = tparts[0];
  const min = tparts[1] ?? 0;
  const sec = tparts[2] ?? 0;

  if (isPM && hh < 12) hh += 12;
  if (isAM && hh === 12) hh = 0;

  const dt = new Date(yyyy, mm - 1, dd, hh, min, sec, 0);

  if (Number.isNaN(dt.getTime())) {
    throw new Error(`Invalid datetime: ${dateStr} ${timeStr}`);
  }
  return dt;
}

function detectJoin(systemText) {
  const txt = systemText.trim();
  for (const p of JOIN_PATTERNS) {
    const m = txt.match(p.re);
    if (m) return (m[p.pick] || "").trim();
  }
  return null;
}

function parseMessages(text) {
  const lines = text.split(/\r?\n/);
  const messages = [];

  let current = null;

  for (const raw of lines) {
    // Android format
    let m =
      raw.match(/^(\d{1,2}[\/.-]\d{1,2}[\/.-]\d{2,4}),\s(\d{1,2}:\d{2}(?::\d{2})?(?:\s?[ap]m)?)\s-\s(.*)$/i) ||
      // iPhone format
      raw.match(/^\[(\d{1,2}[\/.-]\d{1,2}[\/.-]\d{2,4}),\s(\d{1,2}:\d{2}(?::\d{2})?)\]\s(.*)$/i);

    if (m) {
      if (current) messages.push(current);

      let dt;
      try {
        dt = parseDateTime(m[1], m[2]);
      } catch {
        continue; // skip invalid date lines safely
      }

      const rest = m[3].trim();

      const authorMatch = rest.match(/^([^:]{1,80}):\s(.*)$/);

      if (authorMatch) {
        current = {
          dt,
          dateKey: ymd(startOfDay(dt)),
          isSystem: false,
          author: authorMatch[1].trim(),
          message: authorMatch[2] || ""
        };
      } else {
        current = {
          dt,
          dateKey: ymd(startOfDay(dt)),
          isSystem: true,
          author: null,
          message: rest,
          joinUser: detectJoin(rest)
        };
      }
    } else {
      if (current) current.message += "\n" + raw;
    }
  }

  if (current) messages.push(current);

  console.log("✅ Parsed messages:", messages.length);
  return messages;
}


function analyzeWhatsAppText(text) {
  const msgs = parseMessages(text);
  if (!msgs.length) {
    return { window: { start: null, end: null }, dayWise: [], active4of7: [], meta: { totalParsed: 0 } };
  }

  const maxDt = msgs.reduce((a, b) => (a.dt > b.dt ? a : b)).dt;
  const end = startOfDay(maxDt);
  const start = addDays(end, -6);

  const dayKeys = Array.from({ length: 7 }, (_, i) => ymd(addDays(start, i)));
  const activeUsersByDay = new Map(dayKeys.map(k => [k, new Set()]));
  const newUsersByDay = new Map(dayKeys.map(k => [k, new Set()]));

  const startKey = dayKeys[0];
  const endKey = dayKeys[6];

  for (const m of msgs) {
    if (m.dateKey < startKey || m.dateKey > endKey) continue;

    if (!m.isSystem && m.author) activeUsersByDay.get(m.dateKey).add(m.author);
    if (m.isSystem && m.joinUser) newUsersByDay.get(m.dateKey).add(m.joinUser);
  }

  const dayWise = dayKeys.map(k => ({
    date: k,
    activeUsersCount: activeUsersByDay.get(k).size,
    newUsersCount: newUsersByDay.get(k).size
  }));

  const userActiveDays = new Map();
  for (const k of dayKeys) {
    for (const u of activeUsersByDay.get(k)) {
      if (!userActiveDays.has(u)) userActiveDays.set(u, new Set());
      userActiveDays.get(u).add(k);
    }
  }

  const active4of7 = Array.from(userActiveDays.entries())
    .filter(([, days]) => days.size >= 4)
    .map(([user, days]) => ({ user, activeDays: days.size }))
    .sort((a, b) => b.activeDays - a.activeDays || a.user.localeCompare(b.user));

  return {
    window: { start: startKey, end: endKey },
    dayWise,
    active4of7,
    meta: { totalParsed: msgs.length }
  };
}

module.exports = { analyzeWhatsAppText };
