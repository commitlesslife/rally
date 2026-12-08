/**
 * Structured opening hours, in Hyderabad time (IST, UTC+5:30, no DST).
 *
 * A slot is open on `days` (0 = Sunday … 6 = Saturday) from `open` to `close`.
 * A close at or before the open time runs past midnight ("12:00"–"01:00").
 * Unknown hours stay null: we never guess that a place is open or closed.
 */
export interface OpeningSlot {
  days: number[];
  open: string; // "HH:MM"
  close: string; // "HH:MM"; "00:00" or earlier than open = next day
}
export type OpeningHours = OpeningSlot[];

const IST_MS = 5.5 * 60 * 60_000;
const DAY_MS = 86_400_000;

function clock(hhmm: string): number {
  const [h = 0, m = 0] = hhmm.split(":").map(Number);
  return (h * 60 + m) * 60_000;
}

/** Minutes the place is open between start and end. */
export function minutesOpenDuring(hours: OpeningHours, start: Date, end: Date): number {
  const s = start.getTime();
  const e = end.getTime();
  if (e <= s) return 0;
  // Collect open intervals for every IST day touching the window (plus the day before, for past-midnight slots).
  const firstDay = Math.floor((s + IST_MS) / DAY_MS) - 1;
  const lastDay = Math.floor((e + IST_MS) / DAY_MS);
  const intervals: Array<[number, number]> = [];
  for (let d = firstDay; d <= lastDay; d++) {
    const dayStart = d * DAY_MS - IST_MS; // IST midnight as UTC ms
    const weekday = new Date(d * DAY_MS).getUTCDay();
    for (const slot of hours) {
      if (!slot.days.includes(weekday)) continue;
      const o = dayStart + clock(slot.open);
      let c = dayStart + clock(slot.close);
      if (c <= o) c += DAY_MS;
      intervals.push([Math.max(o, s), Math.min(c, e)]);
    }
  }
  // Merge overlapping pieces so overlapping slots aren't counted twice.
  const pieces = intervals.filter(([a, b]) => b > a).sort((x, y) => x[0] - y[0]);
  let total = 0;
  let curA = -Infinity;
  let curB = -Infinity;
  for (const [a, b] of pieces) {
    if (a > curB) {
      if (curB > curA) total += curB - curA;
      curA = a;
      curB = b;
    } else curB = Math.max(curB, b);
  }
  if (curB > curA) total += curB - curA;
  return Math.round(total / 60_000);
}

/**
 * Is the place open long enough during the outing? Needs at least an hour
 * (or the whole visit, if shorter) inside the outing window. Unknown hours → null.
 */
export function isOpenForOuting(
  hours: OpeningHours | null | undefined,
  outingStart: Date,
  outingMinutes: number,
  visitMinutes: number | null,
): boolean | null {
  if (!hours || hours.length === 0) return null;
  const needed = Math.min(60, visitMinutes ?? 60, outingMinutes);
  const end = new Date(outingStart.getTime() + outingMinutes * 60_000);
  return minutesOpenDuring(hours, outingStart, end) >= needed;
}
