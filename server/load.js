import { isRelevant } from "../src/model.js";
const SOURCES = [
  "https://starshipdesk.com/f/F16.json",
  "https://starshipdesk.com/v/S43.json",
  "https://starshipdesk.com/v/B23.json",
  "https://starshipdesk.com/f/F17.json",
];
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
  const files = await Promise.all(SOURCES.map(readJson));
  const allClaims = files.flatMap((file) => file.claims || []);
  const claims = allClaims.filter(isRelevant);
  const posts = (await Promise.all(statusIds(allClaims).map(readPost))).filter(Boolean);
  return {
    checkedAt: new Date().toISOString(),
    sourceUpdated: files.map((file) => file.updated).filter(Boolean).sort().at(-1) || null,
    claims: claims.map(trimClaim),
    posts,
  };
}

function statusIds(claims) {
  const rows = [];
  for (const claim of claims || []) {
    for (const source of claim.sources || []) {
      const id = String(source.url || "").match(/\/status\/(\d{15,22})/)?.[1];
      if (id) rows.push({ id, date: source.posted || claim.date || "" });
    }
  }
  rows.sort((a, b) => b.date.localeCompare(a.date));
  const seen = new Set();
  return rows.filter((row) => (seen.has(row.id) ? false : seen.add(row.id))).slice(0, 8).map((row) => row.id);
}

async function readPost(id) {
  try {
    const response = await fetch(`https://api.fxtwitter.com/status/${id}`, {
      signal: AbortSignal.timeout(8000),
      headers: { accept: "application/json", "user-agent": "Mozilla/5.0" },
    });
    if (!response.ok) return null;
    const tweet = (await response.json()).tweet;
    const handle = tweet?.author?.screen_name;
    const text = String(tweet?.text || "").replace(/https:\/\/t\.co\/\S+/g, "").replace(/\s+/g, " ").trim();
    if (!handle || !text) return null;
    const ms = Date.parse(tweet.created_at) || 0;
    return {
      id,
      handle,
      text,
      createdAt: ms ? new Date(ms).toISOString().slice(0, 10) : "",
      ms,
      href: `https://x.com/${handle}/status/${id}`,
    };
  } catch {
    return null;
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
