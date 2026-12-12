import { isRelevant } from "../src/model.js";
import { postsFromProfile } from "../src/xposts.js";

const SOURCES = [
  "https://starshipdesk.com/f/F16.json",
  "https://starshipdesk.com/v/S43.json",
  "https://starshipdesk.com/v/B23.json",
];

const ACCOUNTS = ["SpaceX", "NASASpaceflight", "FelixSchlang", "TrackingTheSB", "SpaceNotices"];
const CACHE_MS = 60_000;

let cached = null;
let cachedAt = 0;
let pending = null;

export function loadFlight() {
  if (cached && Date.now() - cachedAt < CACHE_MS) return Promise.resolve(cached);
  if (pending) return pending;
  pending = readFlight()
    .then((result) => {
      cached = result;
      cachedAt = Date.now();
      return result;
    })
    .finally(() => {
      pending = null;
    });
  return pending;
}

async function readFlight() {
  const [files, postGroups] = await Promise.all([
    Promise.all(SOURCES.map(readJson)),
    Promise.all(ACCOUNTS.map(readAccount)),
  ]);
  const claims = files.flatMap((file) => file.claims || []).filter(isRelevant);
  const seen = new Set();
  const posts = postGroups.flat().filter((post) => {
    if (!post?.id || seen.has(post.id)) return false;
    seen.add(post.id);
    return true;
  });
  return {
    checkedAt: new Date().toISOString(),
    sourceUpdated: files.map((file) => file.updated).filter(Boolean).sort().at(-1) || null,
    claims: claims.map(trimClaim),
    posts,
  };
}

async function readAccount(handle) {
  try {
    const response = await fetch(`https://x.com/${handle}`, {
      signal: AbortSignal.timeout(8000),
      headers: {
        accept: "text/html",
        "user-agent": "Mozilla/5.0",
      },
    });
    if (!response.ok) return [];
    const html = await response.text();
    if (html.length > 3_000_000) return [];
    return postsFromProfile(html, handle).slice(0, 12);
  } catch {
    return [];
  }
}

async function readJson(url) {
  const response = await fetch(url, { signal: AbortSignal.timeout(8000), headers: { accept: "application/json" } });
  if (!response.ok) throw new Error(`Flight record failed (${response.status})`);
  const text = await response.text();
  if (text.length > 2_000_000) throw new Error("Flight record was too large");
  return JSON.parse(text);
}

function trimClaim(claim) {
  return {
    id: claim.id,
    date: claim.date,
    seq: claim.seq || 0,
    summary: claim.summary,
    confidence: claim.confidence,
    effect: claim.effect,
    sources: (claim.sources || []).slice(0, 4).map((source) => ({
      url: source.url,
      by: source.by,
      posted: source.posted,
      quote: source.quote,
    })),
  };
}
