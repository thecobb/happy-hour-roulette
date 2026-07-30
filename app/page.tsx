"use client";

import {
  FormEvent,
  MouseEvent as ReactMouseEvent,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  buildNeighborhoods,
  type CatalogBar,
  type NeighborhoodInfo,
  normalizeCatalog,
  scheduleLabel,
  type Venue,
  venueMatchesDay,
  venueMatchesNow,
} from "@/lib/catalog";

type AvailabilityMode = "now" | "today" | "any";
type ScopeMode = "areas" | "nearby" | "all";

type DraftVenue = Omit<Venue, "id" | "source">;

const STORAGE_KEY = "happy-hour-roulette-v2";
const LEGACY_STORAGE_KEY = "happy-hour-roulette-v1";
const APP_BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH || "";
const INITIAL_NYC_DEFAULTS = {
  date: "2026-01-01",
  time: "17:00",
};
const MAX_VISIBLE_VENUES = 160;
const MAX_WHEEL_SLICES = 72;
const DAY_LABELS = ["S", "M", "T", "W", "T", "F", "S"];
const DAY_NAMES = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];

const FALLBACK_NEIGHBORHOODS: NeighborhoodInfo[] = [
  { name: "Morningside Heights", borough: "Manhattan", lat: 40.8075, lng: -73.9626, count: 0 },
  { name: "Hamilton Heights", borough: "Manhattan", lat: 40.8259, lng: -73.9496, count: 0 },
  { name: "Harlem", borough: "Manhattan", lat: 40.8116, lng: -73.9465, count: 0 },
  { name: "Upper West Side", borough: "Manhattan", lat: 40.787, lng: -73.9754, count: 0 },
  { name: "Hell's Kitchen", borough: "Manhattan", lat: 40.7644, lng: -73.9922, count: 0 },
  { name: "Chelsea", borough: "Manhattan", lat: 40.7465, lng: -74.0014, count: 0 },
  { name: "West Village", borough: "Manhattan", lat: 40.734, lng: -74.0067, count: 0 },
  { name: "East Village", borough: "Manhattan", lat: 40.7265, lng: -73.9815, count: 0 },
  { name: "Lower East Side", borough: "Manhattan", lat: 40.715, lng: -73.9843, count: 0 },
  { name: "Williamsburg", borough: "Brooklyn", lat: 40.7081, lng: -73.9571, count: 0 },
  { name: "Greenpoint", borough: "Brooklyn", lat: 40.7305, lng: -73.9545, count: 0 },
  { name: "Astoria", borough: "Queens", lat: 40.7644, lng: -73.9235, count: 0 },
];

const STARTER_VENUES: Venue[] = [
  {
    id: "arts-crafts",
    name: "Arts and Crafts Beer Parlor",
    neighborhood: "Morningside Heights",
    borough: "Manhattan",
    address: "1135 Amsterdam Ave, New York, NY",
    latitude: 40.8068,
    longitude: -73.9606,
    vibe: "Beer hall",
    price: "$$",
    days: [1, 2, 3, 4, 5],
    start: "16:00",
    end: "19:00",
    note: "Starter schedule — confirm today",
    source: "starter",
  },
  {
    id: "amity-hall",
    name: "Amity Hall Uptown",
    neighborhood: "Morningside Heights",
    borough: "Manhattan",
    address: "982 Amsterdam Ave, New York, NY",
    latitude: 40.8021,
    longitude: -73.9647,
    vibe: "Sports bar",
    price: "$$",
    days: [1, 2, 3, 4, 5],
    start: "16:00",
    end: "19:00",
    note: "Starter schedule — confirm today",
    source: "starter",
  },
  {
    id: "lion-head",
    name: "Lion's Head Tavern",
    neighborhood: "Morningside Heights",
    borough: "Manhattan",
    address: "995 Amsterdam Ave, New York, NY",
    latitude: 40.8025,
    longitude: -73.9640,
    vibe: "College bar",
    price: "$",
    days: [1, 2, 3, 4, 5],
    start: "16:00",
    end: "20:00",
    note: "Starter schedule — confirm today",
    source: "starter",
  },
  {
    id: "nobody-told-me",
    name: "Nobody Told Me",
    neighborhood: "Upper West Side",
    borough: "Manhattan",
    address: "951 Amsterdam Ave, New York, NY",
    latitude: 40.8008,
    longitude: -73.9652,
    vibe: "Cocktails",
    price: "$$",
    days: [1, 2, 3, 4, 5],
    start: "16:00",
    end: "19:00",
    note: "Starter schedule — confirm today",
    source: "starter",
  },
  {
    id: "dead-poet",
    name: "The Dead Poet",
    neighborhood: "Upper West Side",
    borough: "Manhattan",
    address: "450 Amsterdam Ave, New York, NY",
    latitude: 40.7843,
    longitude: -73.9778,
    vibe: "Cozy pub",
    price: "$",
    days: [1, 2, 3, 4, 5],
    start: "15:00",
    end: "19:00",
    note: "Starter schedule — confirm today",
    source: "starter",
  },
  {
    id: "honey-well",
    name: "The Honey Well",
    neighborhood: "Hamilton Heights",
    borough: "Manhattan",
    address: "3604 Broadway, New York, NY",
    latitude: 40.8286,
    longitude: -73.9487,
    vibe: "Retro cocktails",
    price: "$$",
    days: [1, 2, 3, 4, 5],
    start: "17:00",
    end: "19:00",
    note: "Starter schedule — confirm today",
    source: "starter",
  },
  {
    id: "harlem-public",
    name: "Harlem Public",
    neighborhood: "Hamilton Heights",
    borough: "Manhattan",
    address: "3612 Broadway, New York, NY",
    latitude: 40.8290,
    longitude: -73.9482,
    vibe: "Burgers + beer",
    price: "$$",
    days: [1, 2, 3, 4, 5],
    start: "16:00",
    end: "19:00",
    note: "Starter schedule — confirm today",
    source: "starter",
  },
  {
    id: "at-the-wallace",
    name: "At The Wallace",
    neighborhood: "Hamilton Heights",
    borough: "Manhattan",
    address: "3612 Broadway, New York, NY",
    latitude: 40.8291,
    longitude: -73.9481,
    vibe: "Playful dive",
    price: "$",
    days: [1, 2, 3, 4, 5],
    start: "16:00",
    end: "19:00",
    note: "Starter schedule — confirm today",
    source: "starter",
  },
  {
    id: "alfie",
    name: "Alfie's Kitchen & Craft Beer Bar",
    neighborhood: "Hell's Kitchen",
    borough: "Manhattan",
    address: "800 9th Ave, New York, NY",
    latitude: 40.7667,
    longitude: -73.9871,
    vibe: "Craft beer",
    price: "$$",
    days: [1, 2, 3, 4, 5],
    start: "15:00",
    end: "19:00",
    note: "Starter schedule — confirm today",
    source: "starter",
  },
  {
    id: "valerie",
    name: "Valerie",
    neighborhood: "Hell's Kitchen",
    borough: "Manhattan",
    address: "45 W 45th St, New York, NY",
    latitude: 40.7565,
    longitude: -73.9818,
    vibe: "Art deco",
    price: "$$$",
    days: [1, 2, 3, 4, 5],
    start: "16:00",
    end: "19:00",
    note: "Starter schedule — confirm today",
    source: "starter",
  },
  {
    id: "frying-pan",
    name: "Frying Pan",
    neighborhood: "Chelsea",
    borough: "Manhattan",
    address: "207 12th Ave, New York, NY",
    latitude: 40.7523,
    longitude: -74.0091,
    vibe: "Waterfront",
    price: "$$",
    days: [1, 2, 3, 4, 5],
    start: "16:00",
    end: "19:00",
    note: "Seasonal starter — confirm today",
    source: "starter",
  },
  {
    id: "art-bar",
    name: "Art Bar",
    neighborhood: "West Village",
    borough: "Manhattan",
    address: "52 8th Ave, New York, NY",
    latitude: 40.7383,
    longitude: -74.0043,
    vibe: "Lounge",
    price: "$",
    days: [0, 1, 2, 3, 4, 5, 6],
    start: "16:00",
    end: "19:00",
    note: "Starter schedule — confirm today",
    source: "starter",
  },
  {
    id: "tile-bar",
    name: "Tile Bar",
    neighborhood: "East Village",
    borough: "Manhattan",
    address: "115 1st Ave, New York, NY",
    latitude: 40.7270,
    longitude: -73.9855,
    vibe: "No-frills dive",
    price: "$",
    days: [1, 2, 3, 4, 5],
    start: "16:00",
    end: "20:00",
    note: "Starter schedule — confirm today",
    source: "starter",
  },
  {
    id: "169-bar",
    name: "169 Bar",
    neighborhood: "Lower East Side",
    borough: "Manhattan",
    address: "169 E Broadway, New York, NY",
    latitude: 40.7139,
    longitude: -73.9897,
    vibe: "Iconic dive",
    price: "$",
    days: [0, 1, 2, 3, 4, 5, 6],
    start: "12:00",
    end: "19:30",
    note: "Starter schedule — confirm today",
    source: "starter",
  },
  {
    id: "commodore",
    name: "The Commodore",
    neighborhood: "Williamsburg",
    borough: "Brooklyn",
    address: "366 Metropolitan Ave, Brooklyn, NY",
    latitude: 40.7139,
    longitude: -73.9557,
    vibe: "Dive + fried food",
    price: "$",
    days: [1, 2, 3, 4, 5],
    start: "16:00",
    end: "19:00",
    note: "Starter schedule — confirm today",
    source: "starter",
  },
  {
    id: "the-gutter",
    name: "The Gutter",
    neighborhood: "Williamsburg",
    borough: "Brooklyn",
    address: "200 N 14th St, Brooklyn, NY",
    latitude: 40.7225,
    longitude: -73.9561,
    vibe: "Bowling bar",
    price: "$$",
    days: [1, 2, 3, 4, 5],
    start: "16:00",
    end: "19:00",
    note: "Starter schedule — confirm today",
    source: "starter",
  },
  {
    id: "diamond",
    name: "The Diamond",
    neighborhood: "Greenpoint",
    borough: "Brooklyn",
    address: "43 Franklin St, Brooklyn, NY",
    latitude: 40.7271,
    longitude: -73.9574,
    vibe: "Beer + backyard",
    price: "$$",
    days: [1, 2, 3, 4, 5],
    start: "16:00",
    end: "19:00",
    note: "Starter schedule — confirm today",
    source: "starter",
  },
  {
    id: "mosaic",
    name: "Mosaic",
    neighborhood: "Astoria",
    borough: "Queens",
    address: "25-19 24th Ave, Astoria, NY",
    latitude: 40.7758,
    longitude: -73.9205,
    vibe: "Cocktail lounge",
    price: "$$",
    days: [1, 2, 3, 4, 5],
    start: "16:00",
    end: "19:00",
    note: "Starter schedule — confirm today",
    source: "starter",
  },
];

const WHEEL_COLORS = [
  "#ff4b2b",
  "#f9c846",
  "#205b45",
  "#ff8da1",
  "#6d5dfc",
  "#00a7a0",
  "#ff7a00",
  "#9bd36a",
  "#e34a8d",
  "#1676d2",
  "#efb0ff",
  "#ffd166",
];

function getNYCDefaults() {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/New_York",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(new Date());
  const value = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  const hour = value.hour === "24" ? "00" : value.hour;
  return {
    date: `${value.year}-${value.month}-${value.day}`,
    time: `${hour}:${value.minute}`,
  };
}

function emptyDraft(
  neighborhood = "Morningside Heights",
  neighborhoods = FALLBACK_NEIGHBORHOODS,
): DraftVenue {
  const area = neighborhoods.find((item) => item.name === neighborhood);
  return {
    name: "",
    neighborhood,
    borough: area?.borough ?? "Manhattan",
    address: "",
    latitude: null,
    longitude: null,
    vibe: "Casual",
    price: "$$",
    days: [1, 2, 3, 4, 5],
    start: "16:00",
    end: "19:00",
    note: "Added by the group",
  };
}

function formatTime(time: string) {
  const [hour, minute] = time.split(":").map(Number);
  return new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    minute: minute ? "2-digit" : undefined,
  }).format(new Date(2026, 0, 1, hour, minute));
}

function haversineMiles(lat1: number, lng1: number, lat2: number, lng2: number) {
  const earthRadius = 3958.8;
  const toRadians = (degrees: number) => (degrees * Math.PI) / 180;
  const dLat = toRadians(lat2 - lat1);
  const dLng = toRadians(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRadians(lat1)) *
      Math.cos(toRadians(lat2)) *
      Math.sin(dLng / 2) ** 2;
  return 2 * earthRadius * Math.asin(Math.sqrt(a));
}

function nearestNeighborhood(
  latitude: number,
  longitude: number,
  neighborhoods = FALLBACK_NEIGHBORHOODS,
) {
  return [...neighborhoods].sort(
    (a, b) =>
      haversineMiles(latitude, longitude, a.lat, a.lng) -
      haversineMiles(latitude, longitude, b.lat, b.lng),
  )[0];
}

function randomIndex(length: number) {
  if (length <= 0) return 0;
  if (typeof crypto !== "undefined" && crypto.getRandomValues) {
    const values = new Uint32Array(1);
    crypto.getRandomValues(values);
    return values[0] % length;
  }
  return Math.floor(Math.random() * length);
}

function polarToCartesian(cx: number, cy: number, radius: number, angle: number) {
  const radians = ((angle - 90) * Math.PI) / 180;
  return {
    x: cx + radius * Math.cos(radians),
    y: cy + radius * Math.sin(radians),
  };
}

function wheelSlicePath(index: number, total: number) {
  const startAngle = (index * 360) / total;
  const endAngle = ((index + 1) * 360) / total;
  const start = polarToCartesian(200, 200, 190, endAngle);
  const end = polarToCartesian(200, 200, 190, startAngle);
  const largeArc = endAngle - startAngle <= 180 ? 0 : 1;
  return `M 200 200 L ${start.x} ${start.y} A 190 190 0 ${largeArc} 0 ${end.x} ${end.y} Z`;
}

function Icon({
  name,
  size = 20,
}: {
  name:
    | "pin"
    | "plus"
    | "edit"
    | "trash"
    | "spark"
    | "external"
    | "share"
    | "refresh"
    | "close"
    | "clock"
    | "check"
    | "menu";
  size?: number;
}) {
  const paths = {
    pin: (
      <>
        <path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z" />
        <circle cx="12" cy="10" r="2.5" />
      </>
    ),
    plus: <path d="M12 5v14M5 12h14" />,
    edit: (
      <>
        <path d="m4 20 4.5-1 10-10a2.1 2.1 0 0 0-3-3l-10 10L4 20Z" />
        <path d="m14 7 3 3" />
      </>
    ),
    trash: (
      <>
        <path d="M4 7h16M9 7V4h6v3M7 7l1 13h8l1-13" />
        <path d="M10 11v5M14 11v5" />
      </>
    ),
    spark: (
      <>
        <path d="m12 3 1.6 4.4L18 9l-4.4 1.6L12 15l-1.6-4.4L6 9l4.4-1.6L12 3Z" />
        <path d="m19 15 .8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8L19 15Z" />
      </>
    ),
    external: (
      <>
        <path d="M14 4h6v6M20 4l-9 9" />
        <path d="M20 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1h5" />
      </>
    ),
    share: (
      <>
        <circle cx="18" cy="5" r="2" />
        <circle cx="6" cy="12" r="2" />
        <circle cx="18" cy="19" r="2" />
        <path d="m8 11 8-5M8 13l8 5" />
      </>
    ),
    refresh: (
      <>
        <path d="M20 7v5h-5" />
        <path d="M18.5 17a8 8 0 1 1 .8-9L20 12" />
      </>
    ),
    close: <path d="m6 6 12 12M18 6 6 18" />,
    clock: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="M12 7v5l3 2" />
      </>
    ),
    check: <path d="m5 12 4 4L19 6" />,
    menu: (
      <>
        <path d="M4 7h16M4 12h16M4 17h16" />
      </>
    ),
  };
  return (
    <svg
      aria-hidden="true"
      className="icon"
      fill="none"
      height={size}
      viewBox="0 0 24 24"
      width={size}
    >
      <g stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8">
        {paths[name]}
      </g>
    </svg>
  );
}

export default function Home() {
  const [venues, setVenues] = useState<Venue[]>(STARTER_VENUES);
  const [activeIds, setActiveIds] = useState<Set<string>>(
    () => new Set(STARTER_VENUES.map((venue) => venue.id)),
  );
  const [availabilityMode, setAvailabilityMode] =
    useState<AvailabilityMode>("today");
  const [scopeMode, setScopeMode] = useState<ScopeMode>("areas");
  const [selectedDate, setSelectedDate] = useState(INITIAL_NYC_DEFAULTS.date);
  const [selectedTime, setSelectedTime] = useState(INITIAL_NYC_DEFAULTS.time);
  const [selectedAreas, setSelectedAreas] = useState<string[]>([
    "Morningside Heights",
  ]);
  const [radiusMiles, setRadiusMiles] = useState(1);
  const [userLocation, setUserLocation] = useState<{
    latitude: number;
    longitude: number;
  } | null>(null);
  const [locationMessage, setLocationMessage] = useState("");
  const [isLocating, setIsLocating] = useState(false);
  const [search, setSearch] = useState("");
  const [areaSearch, setAreaSearch] = useState("");
  const [rotation, setRotation] = useState(0);
  const [isSpinning, setIsSpinning] = useState(false);
  const [winner, setWinner] = useState<Venue | null>(null);
  const [history, setHistory] = useState<string[]>([]);
  const [toast, setToast] = useState("");
  const [showEditor, setShowEditor] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState<DraftVenue>(() => emptyDraft());
  const [bulkList, setBulkList] = useState("");
  const [hydrated, setHydrated] = useState(false);
  const [catalogStatus, setCatalogStatus] = useState<
    "loading" | "live" | "snapshot" | "error"
  >("loading");
  const [showMobileSetup, setShowMobileSetup] = useState(false);
  const spinTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const chosenDate = useMemo(() => {
    const [year, month, day] = selectedDate.split("-").map(Number);
    return new Date(year, month - 1, day, 12);
  }, [selectedDate]);
  const dayIndex = chosenDate.getDay();

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const defaults = getNYCDefaults();
      setSelectedDate(defaults.date);
      setSelectedTime(defaults.time);
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      let customVenues: Venue[] = [];
      let excludedIds: string[] = [];
      try {
        const currentStored = localStorage.getItem(STORAGE_KEY);
        const legacyStored = localStorage.getItem(LEGACY_STORAGE_KEY);
        const parsed = currentStored
          ? JSON.parse(currentStored)
          : legacyStored
            ? JSON.parse(legacyStored)
            : {};

        customVenues = Array.isArray(parsed.customVenues)
          ? parsed.customVenues.filter(
              (venue: Venue) => venue?.source === "custom",
            )
          : Array.isArray(parsed.venues)
            ? parsed.venues.filter(
                (venue: Venue) => venue?.source === "custom",
              )
            : [];
        excludedIds = Array.isArray(parsed.excludedIds)
          ? parsed.excludedIds
          : [];

        if (Array.isArray(parsed.history)) setHistory(parsed.history);
        if (Array.isArray(parsed.selectedAreas) && parsed.selectedAreas.length) {
          setSelectedAreas(parsed.selectedAreas);
        }
      } catch {
        setToast("Your saved choices could not be read. The full catalog is still available.");
      }

      let rows: CatalogBar[] | null = null;
      let nextStatus: "live" | "snapshot" | "error" = "live";
      try {
        const response = await fetch(`${APP_BASE_PATH}/api/catalog`, { cache: "no-store" });
        if (!response.ok) throw new Error("Live catalog unavailable");
        const payload = await response.json();
        if (!Array.isArray(payload)) throw new Error("Invalid live catalog");
        rows = payload;
      } catch {
        try {
          const response = await fetch(`${APP_BASE_PATH}/data/5pm-bars.json`);
          if (!response.ok) throw new Error("Snapshot unavailable");
          const payload = await response.json();
          if (!Array.isArray(payload)) throw new Error("Invalid snapshot");
          rows = payload;
          nextStatus = "snapshot";
        } catch {
          nextStatus = "error";
        }
      }

      if (cancelled) return;
      if (rows) {
        const catalogVenues = normalizeCatalog(rows);
        const merged = [...catalogVenues, ...customVenues];
        const excluded = new Set(excludedIds);
        setVenues(merged);
        setActiveIds(
          new Set(
            merged
              .filter((venue) => !excluded.has(venue.id))
              .map((venue) => venue.id),
          ),
        );
      } else {
        const merged = [...STARTER_VENUES, ...customVenues];
        setVenues(merged);
        setActiveIds(new Set(merged.map((venue) => venue.id)));
        setToast("The catalog could not load, so a small offline list is showing.");
      }
      setCatalogStatus(nextStatus);
      setHydrated(true);
    }, 0);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        customVenues: venues.filter((venue) => venue.source === "custom"),
        excludedIds: venues
          .filter((venue) => !activeIds.has(venue.id))
          .map((venue) => venue.id),
        history,
        selectedAreas,
      }),
    );
  }, [venues, activeIds, history, selectedAreas, hydrated]);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(""), 3200);
    return () => clearTimeout(timer);
  }, [toast]);

  useEffect(
    () => () => {
      if (spinTimer.current) clearTimeout(spinTimer.current);
    },
    [],
  );

  const neighborhoods = useMemo(() => {
    const built = buildNeighborhoods(venues);
    return built.length ? built : FALLBACK_NEIGHBORHOODS;
  }, [venues]);

  const neighborhoodByName = useMemo(
    () => new Map(neighborhoods.map((area) => [area.name, area])),
    [neighborhoods],
  );

  const roundCandidates = useMemo(() => {
    return venues.filter((venue) => {
      if (scopeMode === "areas" && !selectedAreas.includes(venue.neighborhood)) {
        return false;
      }

      if (scopeMode === "nearby") {
        if (!userLocation || venue.latitude === null || venue.longitude === null) {
          return false;
        }
        const distance = haversineMiles(
          userLocation.latitude,
          userLocation.longitude,
          venue.latitude,
          venue.longitude,
        );
        if (distance > radiusMiles) return false;
      }

      if (availabilityMode === "any") return true;
      if (availabilityMode === "now") {
        return venueMatchesNow(venue, dayIndex, selectedTime);
      }
      return venueMatchesDay(venue, dayIndex);
    });
  }, [
    venues,
    scopeMode,
    selectedAreas,
    userLocation,
    radiusMiles,
    availabilityMode,
    dayIndex,
    selectedTime,
  ]);

  const eligibleVenues = useMemo(
    () => roundCandidates.filter((venue) => activeIds.has(venue.id)),
    [roundCandidates, activeIds],
  );

  const filteredVenues = useMemo(() => {
    const term = search.trim().toLowerCase();
    const pool = term ? venues : roundCandidates;
    if (!term) return pool;
    return pool.filter((venue) =>
      [
        venue.name,
        venue.neighborhood,
        venue.borough,
        venue.vibe,
        venue.deal ?? "",
      ].some((value) =>
        value.toLowerCase().includes(term),
      ),
    );
  }, [venues, roundCandidates, search]);

  const visibleVenues = useMemo(
    () => filteredVenues.slice(0, MAX_VISIBLE_VENUES),
    [filteredVenues],
  );

  const eligibleIndexById = useMemo(
    () => new Map(eligibleVenues.map((venue, index) => [venue.id, index + 1])),
    [eligibleVenues],
  );

  const displayedNeighborhoods = useMemo(() => {
    const term = areaSearch.trim().toLowerCase();
    if (!term) return neighborhoods;
    return neighborhoods.filter((area) =>
      `${area.name} ${area.borough}`.toLowerCase().includes(term),
    );
  }, [areaSearch, neighborhoods]);

  const catalogCount = useMemo(
    () => venues.filter((venue) => venue.source === "5pm").length,
    [venues],
  );

  const latestCatalogDate = useMemo(
    () =>
      venues
        .map((venue) => venue.dateChecked ?? "")
        .filter(Boolean)
        .sort()
        .at(-1) ?? "",
    [venues],
  );

  const visualSliceCount = Math.min(eligibleVenues.length, MAX_WHEEL_SLICES);

  const activeAreaLabel =
    scopeMode === "all"
      ? "All NYC"
      : scopeMode === "nearby"
        ? userLocation
          ? `Within ${radiusMiles} mi`
          : "Location needed"
        : selectedAreas.length === 1
          ? selectedAreas[0]
          : `${selectedAreas.length} neighborhoods`;

  const dateLabel = new Intl.DateTimeFormat("en-US", {
    weekday: "long",
    month: "short",
    day: "numeric",
  }).format(chosenDate);

  function beep(frequency = 540, duration = 0.08) {
    try {
      const AudioContextClass =
        window.AudioContext ||
        (window as typeof window & { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioContextClass) return;
      const context = new AudioContextClass();
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.type = "sine";
      oscillator.frequency.value = frequency;
      gain.gain.setValueAtTime(0.05, context.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, context.currentTime + duration);
      oscillator.connect(gain);
      gain.connect(context.destination);
      oscillator.start();
      oscillator.stop(context.currentTime + duration);
      oscillator.addEventListener("ended", () => context.close());
    } catch {
      // Sound is a progressive enhancement.
    }
  }

  function spin() {
    if (isSpinning) return;
    if (eligibleVenues.length < 2) {
      setToast(
        eligibleVenues.length === 1
          ? "Add one more eligible spot so roulette has a choice."
          : "No spots match this round. Widen the time, area, or subset.",
      );
      return;
    }

    const selectedIndex = randomIndex(eligibleVenues.length);
    const selectedWinner = eligibleVenues[selectedIndex];
    const selectedVisualIndex =
      eligibleVenues.length <= MAX_WHEEL_SLICES
        ? selectedIndex
        : selectedIndex % MAX_WHEEL_SLICES;
    const slice = 360 / visualSliceCount;
    const desiredModulo = (360 - (selectedVisualIndex + 0.5) * slice) % 360;
    const nextTurns = Math.ceil((rotation - desiredModulo) / 360) + 6;
    const nextRotation = nextTurns * 360 + desiredModulo;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const duration = reducedMotion ? 700 : 4800;

    setWinner(null);
    setIsSpinning(true);
    setRotation(nextRotation);
    beep(320, 0.05);

    if (spinTimer.current) clearTimeout(spinTimer.current);
    spinTimer.current = setTimeout(() => {
      setWinner(selectedWinner);
      setHistory((previous) => [
        selectedWinner.name,
        ...previous.filter((name) => name !== selectedWinner.name),
      ].slice(0, 5));
      setIsSpinning(false);
      beep(760, 0.18);
      navigator.vibrate?.([40, 35, 90]);
    }, duration);
  }

  function locateMe() {
    if (!navigator.geolocation) {
      setLocationMessage("Location is not supported by this browser.");
      return;
    }
    setIsLocating(true);
    setLocationMessage("Finding your NYC neighborhood…");
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const nextLocation = {
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
        };
        const nearest = nearestNeighborhood(
          nextLocation.latitude,
          nextLocation.longitude,
          neighborhoods,
        );
        setUserLocation(nextLocation);
        setSelectedAreas([nearest.name]);
        setScopeMode("nearby");
        setLocationMessage(`Near ${nearest.name} · used only on this device`);
        setIsLocating(false);
      },
      () => {
        setLocationMessage(
          "Location permission was not available. Pick neighborhoods instead.",
        );
        setIsLocating(false);
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 300000 },
    );
  }

  function toggleArea(name: string) {
    setScopeMode("areas");
    setSelectedAreas((current) => {
      if (current.includes(name)) {
        return current.length === 1
          ? current
          : current.filter((area) => area !== name);
      }
      return [...current, name];
    });
  }

  function toggleVenue(id: string) {
    setActiveIds((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function openNewVenue() {
    const preferredArea =
      selectedAreas[0] ??
      nearestNeighborhood(40.8075, -73.9626, neighborhoods).name;
    setEditingId(null);
    setDraft(emptyDraft(preferredArea, neighborhoods));
    setBulkList("");
    setShowEditor(true);
  }

  function openEditVenue(venue: Venue) {
    if (venue.source !== "custom") return;
    const { id, source, ...venueDraft } = venue;
    void id;
    void source;
    setEditingId(venue.id);
    setDraft(venueDraft);
    setBulkList("");
    setShowEditor(true);
  }

  function saveVenue(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!draft.name.trim()) {
      setToast("Give the spot a name first.");
      return;
    }
    if (!draft.days.length) {
      setToast("Choose at least one available day.");
      return;
    }

    if (editingId) {
      setVenues((current) =>
        current.map((venue) =>
          venue.id === editingId
            ? {
                ...venue,
                ...draft,
                name: draft.name.trim(),
                address: draft.address.trim(),
                note: draft.note.trim() || "Added by the group",
              }
            : venue,
        ),
      );
      setToast("Spot updated.");
    } else {
      const area = neighborhoodByName.get(draft.neighborhood);
      const venue: Venue = {
        ...draft,
        id: `custom-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        name: draft.name.trim(),
        address: draft.address.trim(),
        latitude: area?.lat ?? null,
        longitude: area?.lng ?? null,
        note: draft.note.trim() || "Added by the group",
        source: "custom",
      };
      setVenues((current) => [...current, venue]);
      setActiveIds((current) => new Set([...current, venue.id]));
      setSelectedAreas((current) =>
        current.includes(venue.neighborhood)
          ? current
          : [...current, venue.neighborhood],
      );
      setToast("Spot added to the wheel.");
    }
    setShowEditor(false);
  }

  function addBulkVenues() {
    const names = bulkList
      .split("\n")
      .map((line) => line.trim().replace(/^[-•\d.)\s]+/, ""))
      .filter(Boolean)
      .slice(0, 30);
    if (!names.length) {
      setToast("Paste at least one spot, one per line.");
      return;
    }
    const area =
      neighborhoodByName.get(draft.neighborhood) ?? neighborhoods[0];
    const timestamp = Date.now();
    const nextVenues = names.map<Venue>((name, index) => ({
      ...emptyDraft(area.name, neighborhoods),
      id: `pasted-${timestamp}-${index}`,
      name,
      borough: area.borough,
      latitude: area.lat,
      longitude: area.lng,
      source: "custom",
    }));
    setVenues((current) => [...current, ...nextVenues]);
    setActiveIds((current) =>
      new Set([...current, ...nextVenues.map((venue) => venue.id)]),
    );
    setSelectedAreas((current) =>
      current.includes(area.name) ? current : [...current, area.name],
    );
    setShowEditor(false);
    setBulkList("");
    setToast(`${nextVenues.length} spots added.`);
  }

  function deleteVenue(id: string, event?: ReactMouseEvent) {
    event?.stopPropagation();
    setVenues((current) => current.filter((venue) => venue.id !== id));
    setActiveIds((current) => {
      const next = new Set(current);
      next.delete(id);
      return next;
    });
    if (winner?.id === id) setWinner(null);
    setToast("Spot removed.");
  }

  function resetChoices() {
    const catalogVenues = venues.filter((venue) => venue.source !== "custom");
    setVenues(catalogVenues);
    setActiveIds(new Set(catalogVenues.map((venue) => venue.id)));
    setSelectedAreas(["Morningside Heights"]);
    setScopeMode("areas");
    setHistory([]);
    setWinner(null);
    setSearch("");
    setToast("Your choices were reset. The full catalog is selected.");
  }

  function removeWinnerForRound() {
    if (!winner) return;
    toggleVenue(winner.id);
    setWinner(null);
    setToast("Removed for this round. Spin again.");
  }

  async function shareWinner() {
    if (!winner) return;
    const message = `Happy Hour Roulette picked ${winner.name} in ${winner.neighborhood}. Drinks decided.`;
    try {
      if (navigator.share) {
        await navigator.share({ title: "Happy Hour Roulette", text: message });
      } else {
        await navigator.clipboard.writeText(message);
        setToast("Winner copied to your clipboard.");
      }
    } catch {
      // The user can dismiss the native share sheet.
    }
  }

  const mapLink = winner
    ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
        winner.address || `${winner.name}, ${winner.neighborhood}, NYC`,
      )}`
    : "#";

  return (
    <main className="site-shell">
      <header className="topbar">
        <a className="brand" href="#top" aria-label="Happy Hour Roulette home">
          <span className="brand-mark">HHR</span>
          <span className="brand-name">Happy Hour Roulette</span>
        </a>
        <div className="topbar-status">
          <span className="live-dot" aria-hidden="true" />
          {catalogStatus === "loading"
            ? "Loading NYC catalog…"
            : `${catalogCount.toLocaleString()} NYC spots · ${dateLabel}`}
        </div>
        <div className="header-actions">
          <button className="button button-ghost" onClick={openNewVenue}>
            <Icon name="plus" size={18} />
            Add spots
          </button>
          <button
            aria-label="Open setup"
            className="mobile-menu"
            onClick={() => setShowMobileSetup((current) => !current)}
          >
            <Icon name="menu" />
          </button>
        </div>
      </header>

      <section className="hero" id="top">
        <div className="hero-copy">
          <p className="eyebrow">NYC · zero group-chat gridlock</p>
          <h1>
            Let fate pick
            <br />
            the <span>first round.</span>
          </h1>
          <p className="hero-subtitle">
            Pick from the full 5PM NYC catalog, choose your neighborhoods or
            current location, and spin. No “I’m down for whatever” allowed.
          </p>
        </div>
        <div className="round-stamp" aria-label={`${eligibleVenues.length} spots in this round`}>
          <span className="stamp-count">{eligibleVenues.length.toLocaleString()}</span>
          <span>spots</span>
          <span>in play</span>
        </div>
      </section>

      <section className="game-grid" aria-label="Happy hour roulette game">
        <div className="wheel-stage">
          <div className="wheel-kicker">
            <span>{activeAreaLabel}</span>
            <span aria-hidden="true">/</span>
            <span>
              {availabilityMode === "now"
                ? "Available now"
                : availabilityMode === "today"
                  ? `Happy hour ${DAY_NAMES[dayIndex]}`
                  : "Any time"}
            </span>
          </div>

          <div className={`wheel-wrap ${isSpinning ? "is-spinning" : ""}`}>
            <div className="wheel-pointer" aria-hidden="true">
              <span />
            </div>
            <div
              className="wheel"
              style={{
                transform: `rotate(${rotation}deg)`,
                transitionDuration: windowSafeReducedMotion() ? "700ms" : "4800ms",
              }}
            >
              <svg
                aria-label={`Roulette wheel with ${eligibleVenues.length} eligible spots`}
                role="img"
                viewBox="0 0 400 400"
              >
                {visualSliceCount === 1 ? (
                  <circle
                    cx="200"
                    cy="200"
                    fill={WHEEL_COLORS[0]}
                    r="190"
                    stroke="#17130f"
                    strokeWidth="4"
                  />
                ) : visualSliceCount > 1 ? (
                  Array.from({ length: visualSliceCount }, (_, index) => {
                    const showNumber = eligibleVenues.length <= 32;
                    const angle = ((index + 0.5) * 360) / visualSliceCount;
                    const point = polarToCartesian(200, 200, 145, angle);
                    return (
                      <g key={`slice-${index}`}>
                        <path
                          d={wheelSlicePath(index, visualSliceCount)}
                          fill={WHEEL_COLORS[index % WHEEL_COLORS.length]}
                          stroke="#17130f"
                          strokeWidth={visualSliceCount > 36 ? "1.25" : "3"}
                        />
                        {showNumber && (
                          <>
                            <circle
                              cx={point.x}
                              cy={point.y}
                              fill="#fff8e9"
                              r={eligibleVenues.length > 10 ? 13 : 16}
                              stroke="#17130f"
                              strokeWidth="2"
                            />
                            <text
                              dominantBaseline="central"
                              fill="#17130f"
                              fontSize={eligibleVenues.length > 10 ? 12 : 14}
                              fontWeight="900"
                              textAnchor="middle"
                              x={point.x}
                              y={point.y}
                            >
                              {index + 1}
                            </text>
                          </>
                        )}
                      </g>
                    );
                  })
                ) : (
                  <>
                    <circle cx="200" cy="200" fill="#efe4d1" r="190" stroke="#17130f" strokeWidth="4" />
                    <text
                      fill="#6f655c"
                      fontSize="15"
                      fontWeight="800"
                      textAnchor="middle"
                      x="200"
                      y="195"
                    >
                      NO MATCHES
                    </text>
                    <text fill="#6f655c" fontSize="12" textAnchor="middle" x="200" y="220">
                      widen this round
                    </text>
                  </>
                )}
              </svg>
            </div>
            <button
              aria-label="Spin the happy hour roulette wheel"
              className="spin-center"
              disabled={isSpinning}
              onClick={spin}
            >
              <span>{isSpinning ? "WHEE" : "SPIN"}</span>
              <small>
                {isSpinning
                  ? "hold on"
                  : eligibleVenues.length > MAX_WHEEL_SLICES
                    ? `all ${eligibleVenues.length.toLocaleString()}`
                    : "tap me"}
              </small>
            </button>
          </div>

          <button className="button spin-button" disabled={isSpinning} onClick={spin}>
            <Icon name="spark" />
            {isSpinning ? "THE WHEEL HAS SPOKEN…" : "SPIN THE NIGHT"}
          </button>

          <p className="wheel-caption">
            Every eligible spot gets an equal chance—even when the wheel groups
            thousands into visual slices.
          </p>
        </div>

        <aside className={`setup-panel ${showMobileSetup ? "mobile-open" : ""}`}>
          <div className="panel-heading">
            <div>
              <p className="panel-number">01</p>
              <h2>Set the room</h2>
            </div>
            <button
              aria-label="Close setup"
              className="mobile-close"
              onClick={() => setShowMobileSetup(false)}
            >
              <Icon name="close" />
            </button>
          </div>

          <div className="setup-section">
            <div className="section-label">
              <span>When?</span>
              <span>{formatTime(selectedTime)} ET</span>
            </div>
            <div className="segmented-control" role="group" aria-label="Availability window">
              {([
                ["now", "Right now"],
                ["today", "Today"],
                ["any", "Any time"],
              ] as const).map(([value, label]) => (
                <button
                  aria-pressed={availabilityMode === value}
                  className={availabilityMode === value ? "active" : ""}
                  key={value}
                  onClick={() => setAvailabilityMode(value)}
                >
                  {label}
                </button>
              ))}
            </div>
            <div className="date-time-row">
              <label>
                <span>Date</span>
                <input
                  aria-label="Date"
                  onChange={(event) => setSelectedDate(event.target.value)}
                  type="date"
                  value={selectedDate}
                />
              </label>
              <label>
                <span>Time</span>
                <input
                  aria-label="Time in New York"
                  onChange={(event) => setSelectedTime(event.target.value)}
                  type="time"
                  value={selectedTime}
                />
              </label>
            </div>
          </div>

          <div className="setup-section">
            <div className="section-label">
              <span>Where?</span>
              <span>{activeAreaLabel}</span>
            </div>
            <div className="scope-buttons">
              <button
                aria-pressed={scopeMode === "all"}
                className={scopeMode === "all" ? "active" : ""}
                onClick={() => setScopeMode("all")}
              >
                All NYC
              </button>
              <button
                aria-pressed={scopeMode === "nearby"}
                className={scopeMode === "nearby" ? "active" : ""}
                disabled={isLocating}
                onClick={locateMe}
              >
                <Icon name="pin" size={16} />
                {isLocating ? "Locating…" : "Near me"}
              </button>
              <button
                aria-pressed={scopeMode === "areas"}
                className={scopeMode === "areas" ? "active" : ""}
                onClick={() => setScopeMode("areas")}
              >
                Neighborhoods
              </button>
            </div>
            {locationMessage && <p className="location-note">{locationMessage}</p>}
            {scopeMode === "nearby" && userLocation && (
              <label className="radius-control">
                <span>
                  Radius <strong>{radiusMiles} mi</strong>
                </span>
                <input
                  aria-label="Nearby radius in miles"
                  max="3"
                  min="0.5"
                  onChange={(event) => setRadiusMiles(Number(event.target.value))}
                  step="0.5"
                  type="range"
                  value={radiusMiles}
                />
              </label>
            )}
            <input
              aria-label="Search neighborhoods"
              className="area-search"
              onChange={(event) => setAreaSearch(event.target.value)}
              placeholder={`Find among ${neighborhoods.length} neighborhoods…`}
              type="search"
              value={areaSearch}
            />
            <div className="area-chips" aria-label="Select neighborhoods">
              {displayedNeighborhoods.map((area) => (
                <button
                  aria-pressed={selectedAreas.includes(area.name)}
                  className={selectedAreas.includes(area.name) ? "active" : ""}
                  key={area.name}
                  onClick={() => toggleArea(area.name)}
                  title={`${area.borough} · ${area.count} spots`}
                >
                  {selectedAreas.includes(area.name) && <Icon name="check" size={13} />}
                  {area.name}
                  <small>{area.count}</small>
                </button>
              ))}
            </div>
          </div>

          <div className="setup-section contenders">
            <div className="section-label">
              <span>Who’s in?</span>
              <span>
                {eligibleVenues.length.toLocaleString()} in play ·{" "}
                {activeIds.size.toLocaleString()}/{venues.length.toLocaleString()} selected
              </span>
            </div>
            <div className="search-row">
              <input
                aria-label="Search spots"
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search spots or vibes…"
                type="search"
                value={search}
              />
              <button aria-label="Add a spot" onClick={openNewVenue}>
                <Icon name="plus" size={18} />
              </button>
            </div>
            <div className="selection-shortcuts">
              <button onClick={() => setActiveIds(new Set(venues.map((venue) => venue.id)))}>
                Select all
              </button>
              <button onClick={() => setActiveIds(new Set())}>Clear</button>
            </div>
            <div className="venue-list">
              {visibleVenues.map((venue) => {
                const wheelNumber = eligibleIndexById.get(venue.id);
                const eligible = wheelNumber !== undefined;
                const catalogSchedule = scheduleLabel(venue);
                return (
                  <article
                    className={`venue-row ${activeIds.has(venue.id) ? "selected" : ""}`}
                    key={venue.id}
                  >
                    <button
                      aria-label={`${activeIds.has(venue.id) ? "Remove" : "Add"} ${venue.name} ${activeIds.has(venue.id) ? "from" : "to"} this round`}
                      aria-pressed={activeIds.has(venue.id)}
                      className="venue-check"
                      onClick={() => toggleVenue(venue.id)}
                    >
                      {activeIds.has(venue.id) && <Icon name="check" size={15} />}
                    </button>
                    <button className="venue-main" onClick={() => toggleVenue(venue.id)}>
                      <span className="venue-title">
                        {eligible && eligibleVenues.length <= 32 && <b>{wheelNumber}</b>}
                        {venue.name}
                        {venue.source === "5pm" && <em>5PM</em>}
                      </span>
                      <span className="venue-meta">
                        {venue.neighborhood} · {venue.vibe} ·{" "}
                        {catalogSchedule ||
                          `${formatTime(venue.start)}–${formatTime(venue.end)}`}
                      </span>
                    </button>
                    {venue.source === "custom" && (
                      <div className="venue-actions">
                        <button
                          aria-label={`Edit ${venue.name}`}
                          onClick={() => openEditVenue(venue)}
                        >
                          <Icon name="edit" size={16} />
                        </button>
                        <button
                          aria-label={`Delete ${venue.name}`}
                          onClick={(event) => deleteVenue(venue.id, event)}
                        >
                          <Icon name="trash" size={16} />
                        </button>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
            {filteredVenues.length > visibleVenues.length && (
              <p className="list-limit-note">
                Showing {visibleVenues.length} of{" "}
                {filteredVenues.length.toLocaleString()}. Search to narrow the
                list; all matching spots still remain in the wheel.
              </p>
            )}
          </div>
        </aside>
      </section>

      {winner && (
        <section className="winner-section" aria-live="polite">
          <div className="confetti" aria-hidden="true">
            {Array.from({ length: 36 }, (_, index) => (
              <i
                key={index}
                style={
                  {
                    "--confetti-delay": `${(index % 9) * 0.08}s`,
                    "--confetti-left": `${(index * 29) % 100}%`,
                    "--confetti-color": WHEEL_COLORS[index % WHEEL_COLORS.length],
                    "--confetti-rotate": `${(index * 47) % 360}deg`,
                  } as React.CSSProperties
                }
              />
            ))}
          </div>
          <div className="winner-copy">
            <p className="eyebrow">The wheel has spoken</p>
            <h2>{winner.name}</h2>
            <p>
              {winner.neighborhood} · {winner.vibe} · {winner.price}
            </p>
            <div className="winner-schedule">
              <Icon name="clock" size={18} />
              <span>
                {scheduleLabel(winner) ||
                  `Your saved window: ${formatTime(winner.start)}–${formatTime(winner.end)}`}
              </span>
            </div>
            <small>{winner.note}</small>
          </div>
          <div className="winner-actions">
            <a className="button button-dark" href={mapLink} rel="noreferrer" target="_blank">
              Open in Maps
              <Icon name="external" size={18} />
            </a>
            {winner.website && (
              <a
                className="button button-outline"
                href={winner.website}
                rel="noreferrer"
                target="_blank"
              >
                Venue website
                <Icon name="external" size={18} />
              </a>
            )}
            <button className="button button-outline" onClick={shareWinner}>
              <Icon name="share" size={18} />
              Share the verdict
            </button>
            <button className="text-button" onClick={removeWinnerForRound}>
              Remove and spin again
            </button>
          </div>
        </section>
      )}

      <section className="lower-grid">
        <div className="how-it-works">
          <p className="panel-number">02</p>
          <h2>Three rules. No appeals.</h2>
          <ol>
            <li>
              <span>1</span>
              <div>
                <strong>Build the field</strong>
                <p>Start with the full NYC catalog, then add or remove your own wildcards.</p>
              </div>
            </li>
            <li>
              <span>2</span>
              <div>
                <strong>Pick the constraints</strong>
                <p>Filter by New York time, neighborhood, distance, and your chosen subset.</p>
              </div>
            </li>
            <li>
              <span>3</span>
              <div>
                <strong>Honor the wheel</strong>
                <p>One spin. Five seconds. Your group chat finally has a plan.</p>
              </div>
            </li>
          </ol>
        </div>

        <div className="night-log">
          <div className="night-log-heading">
            <div>
              <p className="panel-number">03</p>
              <h2>Tonight’s receipts</h2>
            </div>
            {history.length > 0 && (
              <button onClick={() => setHistory([])}>Clear history</button>
            )}
          </div>
          {history.length ? (
            <ol>
              {history.map((name, index) => (
                <li key={name}>
                  <span>{String(index + 1).padStart(2, "0")}</span>
                  <strong>{name}</strong>
                </li>
              ))}
            </ol>
          ) : (
            <div className="empty-log">
              <Icon name="refresh" size={26} />
              <p>Your last five winners will land here.</p>
            </div>
          )}
        </div>
      </section>

      <section className="data-note">
        <div>
          <p className="eyebrow">Keep it current</p>
          <h2>Deals move fast. Your list should too.</h2>
          <p>
            {catalogCount.toLocaleString()} venues across {neighborhoods.length}{" "}
            neighborhoods are loaded from the public 5PM NYC catalog
            {latestCatalogDate ? `, last checked through ${latestCatalogDate}` : ""}.
            The app refreshes live and falls back to a bundled snapshot. Confirm
            the deal before leaving; Happy Hour Roulette is not affiliated with
            5PM NYC.
          </p>
        </div>
        <div className="data-actions">
          <a
            className="button button-dark"
            href="https://5pm.nyc/"
            rel="noreferrer"
            target="_blank"
          >
            View the source catalog on 5PM NYC
            <Icon name="external" size={18} />
          </a>
          <button className="text-button" onClick={resetChoices}>
            Reset my choices
          </button>
        </div>
      </section>

      <footer>
        <div>
          <span className="brand-mark">HHR</span>
          <p>Made for indecisive New Yorkers with decisive thirst.</p>
        </div>
        <p>Location and lists stay in your browser. No account required.</p>
      </footer>

      {showEditor && (
        <div
          aria-labelledby="editor-title"
          aria-modal="true"
          className="modal-backdrop"
          onMouseDown={(event) => {
            if (event.currentTarget === event.target) setShowEditor(false);
          }}
          role="dialog"
        >
          <div className="editor-modal">
            <div className="modal-heading">
              <div>
                <p className="eyebrow">{editingId ? "Tune the contender" : "Load the wheel"}</p>
                <h2 id="editor-title">{editingId ? "Edit this spot" : "Add happy hour spots"}</h2>
              </div>
              <button aria-label="Close" onClick={() => setShowEditor(false)}>
                <Icon name="close" />
              </button>
            </div>

            {!editingId && (
              <div className="bulk-add">
                <label>
                  <span>Fast lane · paste one spot per line</span>
                  <textarea
                    onChange={(event) => setBulkList(event.target.value)}
                    placeholder={"The Expat\nNobody Told Me\nYour friend's wildcard"}
                    rows={3}
                    value={bulkList}
                  />
                </label>
                <div className="bulk-row">
                  <label>
                    <span>Put them in</span>
                    <select
                      onChange={(event) => {
                        const area = neighborhoodByName.get(event.target.value);
                        setDraft((current) => ({
                          ...current,
                          neighborhood: event.target.value,
                          borough: area?.borough ?? current.borough,
                        }));
                      }}
                      value={draft.neighborhood}
                    >
                      {neighborhoods.map((area) => (
                        <option key={area.name} value={area.name}>
                          {area.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <button className="button button-outline" onClick={addBulkVenues} type="button">
                    Add pasted list
                  </button>
                </div>
                <div className="or-divider">
                  <span>or add one with details</span>
                </div>
              </div>
            )}

            <form onSubmit={saveVenue}>
              <div className="form-grid">
                <label className="full">
                  <span>Spot name</span>
                  <input
                    autoFocus
                    onChange={(event) =>
                      setDraft((current) => ({ ...current, name: event.target.value }))
                    }
                    placeholder="e.g. The Honey Well"
                    value={draft.name}
                  />
                </label>
                <label>
                  <span>Neighborhood</span>
                  <select
                    onChange={(event) => {
                      const area = neighborhoodByName.get(event.target.value);
                      setDraft((current) => ({
                        ...current,
                        neighborhood: event.target.value,
                        borough: area?.borough ?? current.borough,
                      }));
                    }}
                    value={draft.neighborhood}
                  >
                    {neighborhoods.map((area) => (
                      <option key={area.name} value={area.name}>
                        {area.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  <span>Vibe</span>
                  <input
                    onChange={(event) =>
                      setDraft((current) => ({ ...current, vibe: event.target.value }))
                    }
                    placeholder="Rooftop, dive, wine…"
                    value={draft.vibe}
                  />
                </label>
                <label className="full">
                  <span>Address · optional</span>
                  <input
                    onChange={(event) =>
                      setDraft((current) => ({ ...current, address: event.target.value }))
                    }
                    placeholder="Used for the winner's Maps button"
                    value={draft.address}
                  />
                </label>
                <fieldset className="full day-picker">
                  <legend>Available days</legend>
                  <div>
                    {DAY_LABELS.map((label, index) => (
                      <button
                        aria-label={DAY_NAMES[index]}
                        aria-pressed={draft.days.includes(index)}
                        className={draft.days.includes(index) ? "active" : ""}
                        key={`${label}-${index}`}
                        onClick={() =>
                          setDraft((current) => ({
                            ...current,
                            days: current.days.includes(index)
                              ? current.days.filter((day) => day !== index)
                              : [...current.days, index].sort(),
                          }))
                        }
                        type="button"
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </fieldset>
                <label>
                  <span>Starts</span>
                  <input
                    onChange={(event) =>
                      setDraft((current) => ({ ...current, start: event.target.value }))
                    }
                    type="time"
                    value={draft.start}
                  />
                </label>
                <label>
                  <span>Ends</span>
                  <input
                    onChange={(event) =>
                      setDraft((current) => ({ ...current, end: event.target.value }))
                    }
                    type="time"
                    value={draft.end}
                  />
                </label>
                <label>
                  <span>Price feel</span>
                  <select
                    onChange={(event) =>
                      setDraft((current) => ({
                        ...current,
                        price: event.target.value as Venue["price"],
                      }))
                    }
                    value={draft.price}
                  >
                    <option value="$">$ · wallet-friendly</option>
                    <option value="$$">$$ · standard NYC</option>
                    <option value="$$$">$$$ · treat mode</option>
                    <option value="$$$$">$$$$ · celebration mode</option>
                  </select>
                </label>
                <label>
                  <span>Quick note</span>
                  <input
                    onChange={(event) =>
                      setDraft((current) => ({ ...current, note: event.target.value }))
                    }
                    placeholder="Deal, reservation, patio…"
                    value={draft.note}
                  />
                </label>
              </div>

              <div className="form-actions">
                {editingId && (
                  <button
                    className="delete-button"
                    onClick={() => {
                      deleteVenue(editingId);
                      setShowEditor(false);
                    }}
                    type="button"
                  >
                    <Icon name="trash" size={17} />
                    Delete spot
                  </button>
                )}
                <button className="button button-dark" type="submit">
                  {editingId ? "Save changes" : "Add to wheel"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {toast && (
        <div aria-live="polite" className="toast" role="status">
          {toast}
        </div>
      )}
    </main>
  );
}

function windowSafeReducedMotion() {
  if (typeof window === "undefined") return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}
