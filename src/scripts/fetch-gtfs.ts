/**
 * Download Hyderabad's public GTFS feeds and unzip them into .data/gtfs/<feed>/.
 *
 *   npx tsx src/scripts/fetch-gtfs.ts            # both feeds
 *   npx tsx src/scripts/fetch-gtfs.ts hmrl       # one feed
 *
 * The publishers hand out the zips through Google Forms (hmrl.co.in/open-data,
 * tgsrtc.telangana.gov.in/open-data), so the defaults are the Mobility Database
 * mirrors of the same files. Override with HMRL_GTFS_URL / TGSRTC_GTFS_URL.
 *
 * Licences (both: free, commercial use allowed, attribution required, no
 * implied endorsement, "shall not modify the Data to make it inaccurate"):
 *   HMRL:   "Contains data provided by Hyderabad Metro Rail Ltd."
 *   TGSRTC: "Contains data provided by TGSRTC"
 *
 * No zip dependency: a minimal reader for the zip central directory using
 * node:zlib (stored + deflate entries, which is all GTFS zips use).
 */
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { inflateRawSync } from "node:zlib";

export const GTFS_DIR = path.resolve(process.cwd(), ".data", "gtfs");

export const FEEDS = {
  hmrl: {
    name: "Hyderabad Metro Rail (HMRL)",
    url: process.env.HMRL_GTFS_URL ?? "https://files.mobilitydatabase.org/mdb-2457/latest.zip",
    licenceUrl: "https://hmrl.co.in/open-data/",
    attribution: "Contains data provided by Hyderabad Metro Rail Ltd.",
  },
  tgsrtc: {
    name: "TGSRTC city bus",
    url: process.env.TGSRTC_GTFS_URL ?? "https://files.mobilitydatabase.org/mdb-3361/latest.zip",
    licenceUrl: "https://www.tgsrtc.telangana.gov.in/open-data",
    attribution: "Contains data provided by TGSRTC",
  },
} as const;

export type FeedId = keyof typeof FEEDS;

/** Extract the flat *.txt members of a zip. Anything with a path or other name is ignored. */
export function unzipGtfs(zip: Buffer): Map<string, Buffer> {
  // End of central directory record: signature 0x06054b50, within the last 64 KiB.
  let eocd = -1;
  for (let i = zip.length - 22; i >= Math.max(0, zip.length - 65557); i--) {
    if (zip.readUInt32LE(i) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) throw new Error("Not a zip file (no end-of-central-directory record).");
  const count = zip.readUInt16LE(eocd + 10);
  let p = zip.readUInt32LE(eocd + 16);

  const out = new Map<string, Buffer>();
  for (let n = 0; n < count; n++) {
    if (zip.readUInt32LE(p) !== 0x02014b50) throw new Error("Corrupt zip central directory.");
    const method = zip.readUInt16LE(p + 10);
    const compSize = zip.readUInt32LE(p + 20);
    const nameLen = zip.readUInt16LE(p + 28);
    const extraLen = zip.readUInt16LE(p + 30);
    const commentLen = zip.readUInt16LE(p + 32);
    const localOffset = zip.readUInt32LE(p + 42);
    const name = zip.toString("utf8", p + 46, p + 46 + nameLen);
    p += 46 + nameLen + extraLen + commentLen;

    if (!/^[a-z_]+\.txt$/.test(name)) continue; // flat GTFS files only (no paths, no traversal)
    const lNameLen = zip.readUInt16LE(localOffset + 26);
    const lExtraLen = zip.readUInt16LE(localOffset + 28);
    const start = localOffset + 30 + lNameLen + lExtraLen;
    const data = zip.subarray(start, start + compSize);
    if (method === 0) out.set(name, Buffer.from(data));
    else if (method === 8) out.set(name, inflateRawSync(data));
    else throw new Error(`Unsupported zip compression method ${method} for ${name}.`);
  }
  return out;
}

async function fetchFeed(id: FeedId) {
  const feed = FEEDS[id];
  console.log(`${id}: downloading ${feed.url}`);
  const res = await fetch(feed.url, { redirect: "follow" });
  if (!res.ok) throw new Error(`${id}: HTTP ${res.status} from ${feed.url}`);
  const zip = Buffer.from(await res.arrayBuffer());
  if (zip.readUInt32LE(0) !== 0x04034b50) {
    throw new Error(`${id}: response is not a zip (got ${res.headers.get("content-type")}).`);
  }
  const files = unzipGtfs(zip);
  for (const required of ["stops.txt", "trips.txt", "stop_times.txt"]) {
    if (!files.has(required)) throw new Error(`${id}: GTFS zip has no ${required}.`);
  }

  const dir = path.join(GTFS_DIR, id);
  mkdirSync(dir, { recursive: true });
  writeFileSync(path.join(GTFS_DIR, `${id}.zip`), zip);
  for (const [name, data] of files) writeFileSync(path.join(dir, name), data);
  writeFileSync(
    path.join(dir, "_source.json"),
    JSON.stringify(
      { url: feed.url, licenceUrl: feed.licenceUrl, attribution: feed.attribution, fetchedAt: new Date().toISOString() },
      null,
      2,
    ),
  );

  const info = files.get("feed_info.txt")?.toString("utf8").trim().split(/\r?\n/);
  console.log(
    `${id}: ${(zip.length / 1e6).toFixed(1)} MB, ${files.size} files -> ${dir}` +
      (info?.[1] ? `\n  feed_info: ${info[0]}\n             ${info[1]}` : ""),
  );
  console.log(`  attribution: "${feed.attribution}"`);
}

async function main() {
  const wanted = process.argv.slice(2).filter((a) => !a.startsWith("-"));
  const ids = (wanted.length ? wanted : Object.keys(FEEDS)) as FeedId[];
  for (const id of ids) {
    if (!(id in FEEDS)) throw new Error(`Unknown feed "${id}" (expected: ${Object.keys(FEEDS).join(", ")}).`);
    await fetchFeed(id);
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(__filename)) {
  main().catch((err) => {
    console.error(err);
    process.exitCode = 1;
  });
}

