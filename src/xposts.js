const MONTHS = {
  jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6,
  jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12,
};

const RULES = {
  F16: {
    "ship-cryo": (post) => about(post, "F16") && /ship 43|\bs43\b/i.test(post.text) && /cryo|proof/i.test(post.text),
    "booster-cryo": (post) => about(post, "F16") && /booster 23|\bb23\b/i.test(post.text) && /cryo|proof/i.test(post.text),
    "ship-fires": (post) => about(post, "F16") && /ship 43|\bs43\b/i.test(post.text) && /static fire/i.test(post.text),
    "booster-fire": (post) => about(post, "F16") && /booster 23|\bb23\b/i.test(post.text) && /static fire/i.test(post.text),
    "booster-off-pad": (post) => about(post, "F16") && /booster 23|\bb23\b/i.test(post.text) && /returning to the production|returned to the production|left the (?:pad|mount)|off the (?:pad|mount)|roll(?:ing|ed)? back/i.test(post.text),
    "ship-to-pad": (post) => about(post, "F16") && /ship 43|\bs43\b/i.test(post.text) && /roll(?:ing|ed)? (?:out )?to (?:the )?(?:launch )?pad\b|arrived at (?:starbase )?pad|at the pad/i.test(post.text) && !/production site|highway 4|mega bay|return/i.test(post.text),
    stack: (post) => about(post, "F16") && /stack(?:ed|ing)/i.test(post.text) && /booster/i.test(post.text),
    window: (post) => post.handle === "SpaceX" && /flight 16/i.test(post.text) && /window|liftoff time/i.test(post.text),
    authorization: (post) => about(post, "F16") && /faa/i.test(post.text) && /licen[cs]e/i.test(post.text) && /issued|approved|granted/i.test(post.text),
    liftoff: (post) => /flight 16/i.test(post.text) && /liftoff|lifted off/i.test(post.text) && !/falcon/i.test(post.text),
  },
  F17: {
    arrived: (post) => /booster 24|\bb24\b/i.test(post.text) && /arriv|welcome to florida|port canaveral|turn basin/i.test(post.text) && !/will arrive|before it arrives/i.test(post.text),
    tanking: (post) => /booster 24|\bb24\b/i.test(post.text) && /tanking|propellant load/i.test(post.text),
    "ship-fire": (post) => /ship 44|\bs44\b/i.test(post.text) && /static fire/i.test(post.text) && !/no static fire|not a static fire/i.test(post.text),
    "ship-florida": (post) => /ship 44|\bs44\b/i.test(post.text) && /florida|kennedy|canaveral|39a/i.test(post.text) && /arriv|offload|sail|barge/i.test(post.text),
    engines: (post) => /booster 24|\bb24\b/i.test(post.text) && /engines? (?:are |have been )?(?:fitted|installed)|raptors? installed/i.test(post.text),
    "booster-fire": (post) => /booster 24|\bb24\b/i.test(post.text) && /static fire/i.test(post.text),
    rehearsal: (post) => /wet dress|fueling rehearsal|\bwdr\b/i.test(post.text) && /flight 17|booster 24|ship 44|39a/i.test(post.text),
    liftoff: (post) => /flight 17/i.test(post.text) && /liftoff|lifted off/i.test(post.text),
  },
};

export function postsFromProfile(html, handle) {
  const source = String(html || "");
  const pattern = /full_text\\":\\"(.*?)\\",\\"hashtag_entities\\"[\s\S]{0,1200}?edit_tweet_ids\\":\[\\"(\d+)\\"\]/g;
  const posts = [];
  const seen = new Set();
  for (const match of source.matchAll(pattern)) {
    const id = match[2];
    if (seen.has(id)) continue;
    seen.add(id);
    const before = source.slice(Math.max(0, match.index - 2500), match.index);
    const names = [...before.matchAll(/screen_name\\":\\"([A-Za-z0-9_]+)\\"/g)];
    const times = [...before.matchAll(/created_at_ms\\":(\d+)/g)];
    const author = names.at(-1)?.[1] || handle;
    const ms = Number(times.at(-1)?.[1] || 0);
    const text = cleanText(match[1]);
    if (!text || blocked(text)) continue;
    posts.push({
      id,
      handle: author,
      text,
      createdAt: ms ? londonDay(ms) : "",
      ms,
      href: `https://x.com/${author}/status/${id}`,
    });
  }
  return posts;
}

export function applyFlight16(items, posts) {
  return (items || []).map((item) => advance(item, "F16", posts));
}

export function applyFlight17(steps, posts) {
  return (steps || []).map((step) => {
    const hit = matchingPost("F17", step.id, posts);
    if (!hit || step.status === "done") return { ...step, evidence: [...(step.evidence || [])] };
    return {
      ...step,
      status: "done",
      predicted: false,
      when: hit.createdAt || step.when,
      evidence: [evidence(hit), ...(step.evidence || [])],
    };
  });
}

export function targetFromPosts(posts, fallback) {
  const dated = (posts || [])
    .map((post) => ({ post, day: about(post, "F16") ? netDay(post.text) : "" }))
    .filter((item) => item.day)
    .sort((a, b) => (b.post.ms || 0) - (a.post.ms || 0));
  return dated[0]?.day || fallback || null;
}

export function latestPost(posts, flightId) {
  return (posts || [])
    .filter((post) => about(post, flightId))
    .sort((a, b) => (b.ms || 0) - (a.ms || 0))[0] || null;
}

export function noteWithPost(base, posts, flightId) {
  const post = latestPost(posts, flightId);
  if (!post) return base;
  const quote = post.text.length > 110 ? `${post.text.slice(0, 107)}...` : post.text;
  return `${base} Latest on X, @${post.handle}: ${quote}`;
}

function advance(item, flightId, posts) {
  const hit = matchingPost(flightId, item.id, posts);
  if (!hit || item.status === "done") return item;
  return {
    ...item,
    status: "done",
    evidence: [evidence(hit), ...(item.evidence || [])],
  };
}

function matchingPost(flightId, stepId, posts) {
  const rule = RULES[flightId]?.[stepId];
  if (!rule) return null;
  return (posts || [])
    .filter((post) => rule(post))
    .sort((a, b) => (b.ms || 0) - (a.ms || 0))[0] || null;
}

function about(post, flightId) {
  const text = post?.text || "";
  if (flightId === "F16") return /booster 23|\bb23\b|ship 43|\bs43\b|flight 16/i.test(text);
  return /booster 24|\bb24\b|booster 25|\bb25\b|ship 44|\bs44\b|ship 45|\bs45\b|flight 17/i.test(text);
}

function blocked(text) {
  return /abort|scrubbed|no static fire|not a static fire|postponed/i.test(text);
}

function evidence(post) {
  return {
    quote: post.text,
    label: `@${post.handle}`,
    when: post.createdAt,
    href: post.href,
  };
}

function cleanText(value) {
  return String(value || "")
    .replace(/\\+n/g, " ")
    .replace(/\\u([0-9a-fA-F]{4})/g, (_, hex) => String.fromCharCode(Number.parseInt(hex, 16)))
    .replace(/\\+/g, "")
    .replace(/https:\/\/t\.co\/\S+/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function netDay(text) {
  const months = "jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?";
  const dayFirst = text.match(new RegExp(`(?:no earlier than|\\bNET\\b)\\s+(\\d{1,2})(?:st|nd|rd|th)?\\s+(${months})`, "i"));
  const monthFirst = text.match(new RegExp(`(?:no earlier than|\\bNET\\b)\\s+(${months})\\s+(\\d{1,2})(?:st|nd|rd|th)?`, "i"));
  const day = dayFirst?.[1] || monthFirst?.[2];
  const monthName = (dayFirst?.[2] || monthFirst?.[1] || "").slice(0, 3).toLowerCase();
  const month = MONTHS[monthName];
  if (!day || !month) return "";
  const year = /202[6-9]/.exec(text)?.[0] || "2026";
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function londonDay(ms) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/London",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(ms));
}
