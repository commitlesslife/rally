/** UI-only flavour for taxonomy ids (emoji "stickers") and formatting helpers. */

export const TAG_EMOJI: Record<string, string> = {
  tag_walks: "🌿",
  tag_sunrise_view: "🌅",
  tag_easy_hike: "⛰️",
  tag_pottery_craft: "🏺",
  tag_museums: "🖼️",
  tag_theatre: "🎭",
  tag_live_music: "🎸",
  tag_board_games: "🎲",
  tag_active_play: "🎳",
  tag_monuments: "🏰",
  tag_heritage_walk: "🧭",
  tag_chai_bakery: "☕",
  tag_casual_cafes: "🧁",
  tag_bookstores: "📚",
  tag_quiet_gardens: "🌸",
};

export const MOOD_EMOJI: Record<string, string> = {
  chill: "🌙",
  curious: "🔍",
  adventurous: "🧗",
  high_energy: "⚡",
  social: "🎉",
};

export const AVOID_EMOJI: Record<string, string> = {
  avoid_crowds: "🫣",
  avoid_sun: "☀️",
  avoid_loud: "🔊",
  avoid_booking: "📅",
};

export const CATEGORY_EMOJI: Record<string, string> = {
  outdoors: "🌿",
  arts_making: "🎨",
  live_culture: "🎤",
  play_movement: "🎲",
  heritage: "🏰",
  food_drink: "☕",
  quiet_places: "📚",
};

export const TRAVEL_MODES = [
  { id: "cab_auto", label: "Auto / cab", emoji: "🛺" },
  { id: "metro_bus", label: "Metro / bus", emoji: "🚇" },
  { id: "two_wheeler", label: "Bike", emoji: "🛵" },
  { id: "walking", label: "Walking", emoji: "🚶" },
] as const;

export function travelLabel(minutes: number | null, source: string | null, mode: string): string {
  if (minutes === null) return "Travel time unknown";
  const how = TRAVEL_MODES.find((m) => m.id === mode)?.label.toLowerCase() ?? "auto / cab";
  const approx = source === "distance_estimate" ? "~" : "";
  return `${approx}${minutes} min by ${how}`;
}

export function travelSourceNote(source: string | null): string | null {
  switch (source) {
    case "distance_estimate":
      return "Rough estimate from distance and time of day.";
    case "road_network_osm":
      return "Road-network estimate (OpenStreetMap) with a rush-hour factor.";
    case "gtfs_hmrl_tgsrtc":
      return "From published Metro & TGSRTC timetables, incl. walking and waiting.";
    default:
      return null;
  }
}

export function freshnessBadge(dataStatus: string, permissionStatus: string): { label: string; tone: "lime" | "cyan" | "tangerine" | "paper" } {
  if (permissionStatus === "demo_only") return { label: "Demo data", tone: "paper" };
  switch (dataStatus) {
    case "verified_current":
      return { label: "Checked", tone: "lime" };
    case "source_listed":
      return { label: "Listed by source", tone: "cyan" };
    default:
      return { label: "Needs confirming", tone: "tangerine" };
  }
}

export function formatWhen(iso: string, locale = "en-IN"): string {
  return new Date(iso).toLocaleString(locale, {
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
    timeZone: "Asia/Kolkata",
  });
}

export function rupees(paise: number): string {
  return `₹${Math.round(paise / 100).toLocaleString("en-IN")}`;
}

export function trackNo(i: number): string {
  return String(i + 1).padStart(2, "0");
}
