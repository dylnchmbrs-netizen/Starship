import { choosePostIds, isRelevant, safeAvatar } from "../src/model.js";

const SOURCES = [
  "https://starshipdesk.com/f/F16.json",
  "https://starshipdesk.com/v/S43.json",
  "https://starshipdesk.com/v/B23.json",
];

export async function loadFlight() {
  const files = await Promise.all(SOURCES.map(readJson));
  const claims = files.flatMap((file) => file.claims || []).filter(isRelevant);
  const ids = choosePostIds(claims);
  const posts = (await Promise.all(ids.map(readPost))).filter(Boolean);
  return {
    checkedAt: new Date().toISOString(),
    sourceUpdated: files.map((file) => file.updated).filter(Boolean).sort().at(-1) || null,
    claims: claims.map(trimClaim),
    posts,
  };
}

async function readJson(url) {
  const response = await fetch(url, { signal: AbortSignal.timeout(8000), headers: { accept: "application/json" } });
  if (!response.ok) throw new Error(`Flight record failed (${response.status})`);
  const text = await response.text();
  if (text.length > 2_000_000) throw new Error("Flight record was too large");
  return JSON.parse(text);
}

async function readPost(id) {
  if (!/^\d{15,22}$/.test(id)) return null;
  try {
    const response = await fetch(`https://cdn.syndication.twimg.com/tweet-result?id=${id}&token=0`, { signal: AbortSignal.timeout(8000) });
    if (!response.ok) return null;
    const tweet = await response.json();
    const handle = tweet.user?.screen_name;
    const text = String(tweet.text || "")
      .replace(/https:\/\/t\.co\/\S+/g, "")
      .replace(/📸[\s\S]*$/u, "")
      .replace(/Follow Our Journey:[\s\S]*$/i, "")
      .replace(/#\w+/g, "")
      .replace(/[\u200b-\u206f\uFE0F]/g, "")
      .replace(/\s*[➡↗]+\s*$/u, "")
      .replace(/\s+/g, " ")
      .trim();
    if (!handle || !text) return null;
    return {
      id,
      name: tweet.user.name || handle,
      handle,
      avatar: safeAvatar(tweet.user.profile_image_url_https),
      createdAt: tweet.created_at,
      text,
      href: `https://x.com/${handle}/status/${id}`,
    };
  } catch {
    return null;
  }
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
