export type ScheduleWindow = {
  days: number[];
  start: string;
  end: string;
};

export type Venue = {
  id: string;
  name: string;
  neighborhood: string;
  borough: string;
  address: string;
  latitude: number | null;
  longitude: number | null;
  vibe: string;
  price: "$" | "$$" | "$$$" | "$$$$";
  days: number[];
  start: string;
  end: string;
  note: string;
  source: "starter" | "custom" | "5pm";
  scheduleWindows?: ScheduleWindow[];
  rawDays?: string;
  rawTimes?: string;
  deal?: string;
  website?: string;
  rating?: number | null;
  ratingCount?: number | null;
  dateChecked?: string;
  sourceKind?: string;
};

export type CatalogBar = {
  address?: string;
  borough?: string;
  date_checked?: string;
  deal?: string;
  happy_hour_days?: string;
  happy_hour_times?: string;
  lat?: number | string | null;
  lng?: number | string | null;
  name?: string;
  neighborhood?: string;
  place_id?: string;
  price?: number | string;
  rating?: number | string | null;
  rating_count?: number | string | null;
  slug?: string;
  source?: string;
  vibe?: string;
  website?: string;
};

export type NeighborhoodInfo = {
  name: string;
  borough: string;
  lat: number;
  lng: number;
  count: number;
};

const DAY_INDEX: Record<string, number> = {
  sun: 0,
  mon: 1,
  tue: 2,
  wed: 3,
  thu: 4,
  fri: 5,
  sat: 6,
};

const DAY_PATTERN = "Sun|Mon|Tue|Tues|Wed|Thu|Thur|Thurs|Fri|Sat";

function normalizeDashes(value: string) {
  return value.replace(/[–—−]/g, "-");
}

function dayNumber(value: string) {
  return DAY_INDEX[value.slice(0, 3).toLowerCase()];
}

function expandDayRange(start: number, end: number) {
  const result = [start];
  let cursor = start;
  while (cursor !== end && result.length < 7) {
    cursor = (cursor + 1) % 7;
    result.push(cursor);
  }
  return result;
}

export function parseDays(value?: string) {
  if (!value?.trim()) return [];
  const normalized = normalizeDashes(value);
  if (/\b(daily|every day|all week)\b/i.test(normalized)) {
    return [0, 1, 2, 3, 4, 5, 6];
  }

  const days = new Set<number>();
  const rangePattern = new RegExp(
    `\\b(${DAY_PATTERN})\\s*-\\s*(${DAY_PATTERN})\\b`,
    "gi",
  );
  for (const match of normalized.matchAll(rangePattern)) {
    expandDayRange(dayNumber(match[1]), dayNumber(match[2])).forEach((day) =>
      days.add(day),
    );
  }

  const singlePattern = new RegExp(`\\b(${DAY_PATTERN})\\b`, "gi");
  for (const match of normalized.matchAll(singlePattern)) {
    days.add(dayNumber(match[1]));
  }
  return [...days].sort();
}

function timeParts(token: string, inferredPeriod?: "AM" | "PM") {
  const normalized = token.trim().toUpperCase();
  const match = normalized.match(/^(\d{1,2})(?::(\d{2}))?\s*(AM|PM)?$/);
  if (!match) return null;
  let hour = Number(match[1]);
  const minute = Number(match[2] ?? 0);
  const period = (match[3] as "AM" | "PM" | undefined) ?? inferredPeriod;

  if (period === "AM") {
    if (hour === 12) hour = 0;
  } else if (period === "PM") {
    if (hour !== 12) hour += 12;
  } else if (hour <= 7) {
    hour += 12;
  }

  if (hour > 23 || minute > 59) return null;
  return hour * 60 + minute;
}

function minutesToTime(minutes: number) {
  const bounded = Math.max(0, Math.min(1439, minutes));
  return `${String(Math.floor(bounded / 60)).padStart(2, "0")}:${String(
    bounded % 60,
  ).padStart(2, "0")}`;
}

function parseTimeRanges(value: string) {
  const normalized = normalizeDashes(value)
    .replace(/\bUNTIL\s+/gi, "Open-")
    .replace(/\bALL\s+(DAY|NIGHT)\b/gi, "Open-Close");
  const ranges: Array<{ start: string; end: string }> = [];
  const pattern =
    /(Open|\d{1,2}(?::\d{2})?\s*(?:AM|PM)?)\s*-\s*(Close|Late|\d{1,2}(?::\d{2})?\s*(?:AM|PM)?)/gi;

  for (const match of normalized.matchAll(pattern)) {
    const rawStart = match[1];
    const rawEnd = match[2];
    const endPeriod = rawEnd.toUpperCase().match(/\b(AM|PM)\b/)?.[1] as
      | "AM"
      | "PM"
      | undefined;
    const startMinutes =
      /^open$/i.test(rawStart) ? 0 : timeParts(rawStart, endPeriod);
    const endMinutes =
      /^(close|late)$/i.test(rawEnd) ? 1439 : timeParts(rawEnd);
    if (startMinutes === null || endMinutes === null) continue;
    ranges.push({
      start: minutesToTime(startMinutes),
      end: minutesToTime(endMinutes),
    });
  }
  return ranges;
}

export function parseSchedule(rawDays?: string, rawTimes?: string) {
  if (!rawTimes?.trim() || /^(NA|N\/A|None)$/i.test(rawTimes.trim())) return [];
  const fallbackDays = parseDays(rawDays);
  const windows: ScheduleWindow[] = [];
  const segments = rawTimes.split(/\s*\|\s*|,(?=\s*(?:Sun|Mon|Tue|Wed|Thu|Fri|Sat))/i);

  for (const segment of segments) {
    const segmentDays = parseDays(segment);
    const days = segmentDays.length ? segmentDays : fallbackDays;
    if (!days.length) continue;
    for (const range of parseTimeRanges(segment)) {
      windows.push({ days, ...range });
    }
  }

  if (!windows.length) {
    for (const range of parseTimeRanges(rawTimes)) {
      windows.push({ days: fallbackDays, ...range });
    }
  }
  return windows.filter((window) => window.days.length);
}

function asNumber(value: unknown) {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim()) {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return null;
}

function priceLabel(value: unknown): Venue["price"] {
  const numeric = Math.max(1, Math.min(4, Math.round(asNumber(value) ?? 2)));
  return "$".repeat(numeric) as Venue["price"];
}

function stableId(bar: CatalogBar, index: number) {
  const base =
    bar.slug?.trim() ||
    bar.place_id?.trim() ||
    `${bar.name ?? "spot"}-${bar.neighborhood ?? "nyc"}-${index}`
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
  return `5pm-${base}`;
}

export function normalizeCatalog(rows: CatalogBar[]) {
  const seen = new Set<string>();
  return rows.flatMap<Venue>((bar, index) => {
    if (!bar.name?.trim() || !bar.neighborhood?.trim()) return [];
    let id = stableId(bar, index);
    if (seen.has(id)) id = `${id}-${index}`;
    seen.add(id);

    const rawDays = bar.happy_hour_days?.trim() ?? "";
    const rawTimes = bar.happy_hour_times?.trim() ?? "";
    const scheduleWindows = parseSchedule(rawDays, rawTimes);
    const firstWindow = scheduleWindows[0];
    const sourceKind = bar.source?.trim() || "catalog";
    return [
      {
        id,
        name: bar.name.trim(),
        neighborhood: bar.neighborhood.trim(),
        borough: bar.borough?.trim() || "New York City",
        address: bar.address?.trim() ?? "",
        latitude: asNumber(bar.lat),
        longitude: asNumber(bar.lng),
        vibe: bar.vibe?.trim() || "Happy hour",
        price: priceLabel(bar.price),
        days: parseDays(rawDays),
        start: firstWindow?.start ?? "16:00",
        end: firstWindow?.end ?? "19:00",
        note: bar.deal?.trim() || "Check the current deal before heading out.",
        source: "5pm",
        scheduleWindows,
        rawDays,
        rawTimes,
        deal: bar.deal?.trim() ?? "",
        website: bar.website?.trim() ?? "",
        rating: asNumber(bar.rating),
        ratingCount: asNumber(bar.rating_count),
        dateChecked: bar.date_checked?.trim() ?? "",
        sourceKind,
      },
    ];
  });
}

export function venueMatchesDay(venue: Venue, day: number) {
  if (venue.source !== "5pm") return venue.days.includes(day);
  return (venue.scheduleWindows ?? []).some((window) =>
    window.days.includes(day),
  );
}

function minutesFromClock(time: string) {
  const [hours, minutes] = time.split(":").map(Number);
  return hours * 60 + minutes;
}

function isWithin(time: string, start: string, end: string) {
  const current = minutesFromClock(time);
  const startMinutes = minutesFromClock(start);
  const endMinutes = minutesFromClock(end);
  if (endMinutes >= startMinutes) {
    return current >= startMinutes && current <= endMinutes;
  }
  return current >= startMinutes || current <= endMinutes;
}

export function venueMatchesNow(venue: Venue, day: number, time: string) {
  if (venue.source !== "5pm") {
    return venue.days.includes(day) && isWithin(time, venue.start, venue.end);
  }
  return (venue.scheduleWindows ?? []).some(
    (window) =>
      window.days.includes(day) && isWithin(time, window.start, window.end),
  );
}

export function scheduleLabel(venue: Venue) {
  if (venue.source === "5pm") {
    const days = venue.rawDays || "Days not listed";
    const times =
      !venue.rawTimes || /^(NA|N\/A)$/i.test(venue.rawTimes)
        ? "time not listed"
        : venue.rawTimes;
    return `${days} · ${times}`;
  }
  return "";
}

export function buildNeighborhoods(venues: Venue[]) {
  const grouped = new Map<
    string,
    {
      borough: string;
      latTotal: number;
      lngTotal: number;
      coordinateCount: number;
      count: number;
    }
  >();

  for (const venue of venues) {
    const current = grouped.get(venue.neighborhood) ?? {
      borough: venue.borough,
      latTotal: 0,
      lngTotal: 0,
      coordinateCount: 0,
      count: 0,
    };
    current.count += 1;
    if (venue.latitude !== null && venue.longitude !== null) {
      current.latTotal += venue.latitude;
      current.lngTotal += venue.longitude;
      current.coordinateCount += 1;
    }
    grouped.set(venue.neighborhood, current);
  }

  return [...grouped.entries()]
    .map<NeighborhoodInfo>(([name, value]) => ({
      name,
      borough: value.borough,
      lat: value.coordinateCount ? value.latTotal / value.coordinateCount : 40.7128,
      lng: value.coordinateCount ? value.lngTotal / value.coordinateCount : -74.006,
      count: value.count,
    }))
    .sort(
      (a, b) =>
        a.borough.localeCompare(b.borough) || a.name.localeCompare(b.name),
    );
}
