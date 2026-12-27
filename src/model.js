const FLIGHT_ID = "F16";

const CHECKPOINTS = [
  {
    id: "ship-cryo",
    title: "Ship 43 cryogenic proof",
    pending: "The ship’s tanks still need a cold pressure test.",
    resolve: (claims) => {
      const test = findTest(claims, "S43", "cryo");
      if (!test) return waiting();
      return done([evidence(test)], "Cold proof recorded at Massey’s.");
    },
  },
  {
    id: "booster-cryo",
    title: "Booster 23 cryogenic proof",
    pending: "The booster’s tanks still need a cold pressure test.",
    resolve: (claims) => {
      const test = findTest(claims, "B23", "cryo");
      if (!test) return waiting();
      return done([evidence(test)], "Cold proof recorded at Massey’s.");
    },
  },
  {
    id: "ship-fires",
    title: "Ship 43 engine tests",
    pending: "The ship still needs its deorbit firing and its six-engine static fire.",
    resolve: (claims) => {
      const fires = tests(claims, "S43", "static-fire");
      const single = fires.find((claim) => /single-engine|deorbit/i.test(claim.summary));
      const six = fires.find((claim) => /six-engine/i.test(claim.summary));
      const officialSingle = claims.find((claim) => hasSpaceX(claim) && /deorbit|single-engine/i.test(claim.summary));
      const items = [officialSingle || single, six].filter(Boolean).map(evidence);
      if (single && six) {
        return done(items, "SpaceX posted both the deorbit firing and the six-engine static fire.");
      }
      if (items.length) return underway(items, "One of the two ship firings is still missing.");
      return waiting();
    },
  },
  {
    id: "booster-fire",
    title: "Booster 23 static fire",
    pending: "All 33 booster engines still need a hold-down firing.",
    resolve: (claims) => {
      const test = findTest(claims, "B23", "static-fire");
      if (!test) return waiting();
      const postedBySpaceX = hasSpaceX(test);
      const detail = postedBySpaceX
        ? "SpaceX posted the 33-engine firing."
        : "Trackers posted the full-duration 33-engine firing. SpaceX has not.";
      return done([evidence(test)], detail);
    },
  },
  {
    id: "target",
    title: "Earliest launch day",
    pending: "No confirmed earliest day is in the flight record.",
    resolve: (claims) => {
      const schedule = latestSchedule(claims);
      if (!schedule) return waiting();
      const when = scheduleDate(schedule);
      const official = hasSpaceX(schedule);
      const detail = official
        ? `SpaceX has posted ${formatDay(when)} as the target.`
        : `${formatDay(when)} comes from airspace notices and trackers. SpaceX has not posted it.`;
      return done([evidence(schedule)], detail);
    },
  },
  {
    id: "booster-off-pad",
    title: "Booster leaves the pad",
    pending: "After the static fire, the booster comes off the mount for final work.",
    resolve: (claims) => {
      const fire = findTest(claims, "B23", "static-fire");
      if (!fire) return waiting();
      const outcome = flightOutcome(claims);
      const later = claims.filter((claim) => after(claim, fire) && aboutVehicle(claim, "B23") && beforeOutcome(claim, outcome));
      const moved = later
        .filter((claim) => claim.effect?.type === "move" && claim.effect.from === "pad2")
        .sort(oldestFirst)[0];
      if (moved) return done([evidence(moved)], "The booster has left Pad 2.");
      const motion = later.find((claim) => /road delay|roll(?:ing|ed)? back|rollback/i.test(claim.summary));
      if (motion) {
        return underway([evidence(motion)], "A road delay toward production is posted. The booster is not logged off the pad yet.");
      }
      return waiting();
    },
  },
  {
    id: "ship-to-pad",
    title: "Ship rolls to the pad",
    pending: "The ship has not rolled to the launch pad since its engine tests.",
    resolve: (claims) => {
      const fire = findTest(claims, "S43", "static-fire");
      if (!fire) return waiting();
      const outcome = flightOutcome(claims);
      const rollout = claims
        .filter((claim) => after(claim, fire) && beforeOutcome(claim, outcome) && shipReachedPad(claim))
        .sort(newestFirst)[0];
      if (!rollout) return waiting();
      const left = claims.find((claim) => claim.effect?.type === "move" && wholeVehicle(claim, "S43") && /^pad/.test(claim.effect.from || "") && after(claim, rollout) && beforeOutcome(claim, outcome));
      if (left) return waiting();
      return done([evidence(rollout)], "The ship is recorded at the launch pad.");
    },
  },
  {
    id: "stack",
    title: "Ship stacked on the booster",
    pending: "The ship has not been lifted onto Booster 23.",
    resolve: (claims) => {
      const stacked = claims.find(isFlightStack);
      if (!stacked) return waiting();
      return done([evidence(stacked)], "The full stack is recorded.");
    },
  },
  {
    id: "window",
    title: "SpaceX launch time",
    pending: "SpaceX has not posted a launch window.",
    resolve: (claims) => {
      const posted = claims.find((claim) => hasSpaceX(claim) && /window|liftoff time|launch (?:is|set|targeted|scheduled)|no earlier than/i.test(blob(claim)));
      if (!posted) return waiting();
      return done([evidence(posted)], "SpaceX has posted a launch target.");
    },
  },
  {
    id: "authorization",
    title: "FAA launch authorization",
    pending: "No public FAA licence update for this flight is in the record.",
    resolve: (claims) => {
      const filed = claims.find((claim) => {
        const effect = claim.effect || {};
        return effect.type === "filing" && effect.agency === "FAA" && effect.filing === "licence" && effect.flight === FLIGHT_ID;
      });
      if (!filed) return waiting();
      return done([evidence(filed)], "An FAA licence update for this flight is recorded.");
    },
  },
  {
    id: "liftoff",
    title: "Liftoff",
    pending: "Weather, the range, and the countdown still have to line up.",
    resolve: (claims) => {
      const outcome = flightOutcome(claims);
      if (!outcome) return waiting();
      const item = evidence(outcome);
      const schedule = latestSchedule(claims);
      if (schedule) item.when = scheduleDate(schedule);
      return done([item], "A result is recorded for this flight.");
    },
  },
];

export function assess(claims) {
  const relevant = (claims || []).filter(isRelevant);
  const items = CHECKPOINTS.map((checkpoint) => {
    const result = checkpoint.resolve(relevant);
    return {
      id: checkpoint.id,
      title: checkpoint.title,
      status: result.status,
      detail: result.detail || checkpoint.pending,
      evidence: result.evidence || [],
    };
  });
  const schedule = latestSchedule(relevant);
  const vehicles = vehiclesFrom(relevant);
  return {
    flight: {
      id: FLIGHT_ID,
      name: "Flight 16",
      target: schedule ? scheduleDate(schedule) : null,
      targetOfficial: schedule ? hasSpaceX(schedule) : false,
      site: "Starbase, Texas",
      vehicles,
      officialNames: vehicles.ship.official && vehicles.booster.official,
    },
    items,
    counts: {
      done: items.filter((item) => item.status === "done").length,
      underway: items.filter((item) => item.status === "underway").length,
      ahead: items.filter((item) => item.status === "ahead").length,
      total: items.length,
    },
  };
}

export function statusLine(report) {
  const byId = Object.fromEntries(report.items.map((item) => [item.id, item]));
  if (byId.liftoff.status === "done") return "Flight 16 has a recorded result.";
  const sentences = [];
  if (byId["ship-fires"].status === "done" && byId["booster-fire"].status === "done") {
    sentences.push("Both vehicles have completed their engine tests.");
  } else {
    sentences.push("The engine tests are not all recorded yet.");
  }
  if (byId["booster-off-pad"].status === "underway") sentences.push("The booster’s move off the pad is underway.");
  if (byId["booster-off-pad"].status === "done") sentences.push("The booster has left the pad for final work.");
  if (byId.window.status === "done") sentences.push("SpaceX has posted a launch target.");
  else sentences.push("SpaceX has not posted a launch time.");
  return sentences.join(" ");
}

export function targetCopy(report, now = new Date()) {
  if (!report.flight.target) return "No confirmed earliest day yet.";
  const day = formatDay(report.flight.target);
  const days = daysUntil(report.flight.target, now);
  const source = report.flight.targetOfficial ? "SpaceX has posted this day." : "This is from airspace notices, not a SpaceX launch time.";
  if (days > 1) return `${day} is the earliest day, ${days} days from today. ${source}`;
  if (days === 1) return `${day} is the earliest day, tomorrow. ${source}`;
  if (days === 0) return `${day} is the earliest day, and it is today. ${source}`;
  return `${day} was the earliest day in the notices. It has passed, and there is still no SpaceX launch time.`;
}

const FORECAST_DAYS_BEFORE_LAUNCH = {
  window: 3,
  "ship-to-pad": 2,
  authorization: 2,
  stack: 1,
  liftoff: 0,
};

export function planSummary(items, target, now = new Date()) {
  const today = londonDay(now);
  const dated = (items || []).map((item, index) => {
    const actual = (item.evidence || []).map((entry) => entry.when).filter(Boolean).sort().at(-1) || "";
    if (item.status !== "ahead" || actual) return { ...item, when: actual, predicted: false, index };
    const lead = FORECAST_DAYS_BEFORE_LAUNCH[item.id];
    if (!target || lead === undefined) return { ...item, when: "", predicted: false, index };
    const forecast = shiftDay(target, -lead);
    return { ...item, when: forecast < today ? today : forecast, predicted: true, index };
  });
  return dated.sort((a, b) => (a.when || "9999").localeCompare(b.when || "9999") || a.index - b.index);
}

function shiftDay(day, delta) {
  const date = new Date(`${day}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + delta);
  return date.toISOString().slice(0, 10);
}

export function daysUntil(day, now = new Date()) {
  const target = Date.parse(`${day}T00:00:00Z`);
  const current = Date.parse(`${londonDay(now)}T00:00:00Z`);
  return Math.round((target - current) / 86_400_000);
}

export function formatWhen(value) {
  const date = value.length === 10 ? new Date(`${value}T12:00:00Z`) : new Date(value);
  const london = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/London",
    day: "numeric",
    month: "short",
    hour: value.length === 10 ? undefined : "2-digit",
    minute: value.length === 10 ? undefined : "2-digit",
    hourCycle: "h23",
    timeZoneName: value.length === 10 ? undefined : "short",
  }).format(date);
  return value.length === 10 ? london : london.replace(",", "");
}

export function formatChecked(value) {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/London",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    timeZoneName: "short",
  }).format(new Date(value)).replace(",", "");
}

export function isRelevant(claim) {
  return /S43|B23|F16|Ship 43|Booster 23|Flight 16/.test(`${JSON.stringify(claim.effect || {})} ${claim.summary || ""}`);
}

export function choosePostIds(claims) {
  const confirmed = (claims || []).filter((claim) => claim.confidence !== "unconfirmed");
  const picked = [
    postFrom(confirmed, (claim) => hasSpaceX(claim)),
    postFrom(confirmed, (claim) => claim.effect?.type === "test" && claim.effect.test === "static-fire"),
    postFrom(confirmed, (claim) => claim.effect?.type === "schedule"),
    postFrom(confirmed, () => true),
  ].filter(Boolean);
  const seen = new Set();
  return picked
    .filter((item) => seen.has(item.id) ? false : seen.add(item.id))
    .sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id))
    .map((item) => item.id);
}

function postFrom(claims, predicate) {
  const claim = claims.filter(predicate).sort(newestFirst)[0];
  const sources = (claim?.sources || [])
    .map((source) => ({ ...source, id: statusId(source.url), date: source.posted || claim.date || "" }))
    .filter((source) => source.id)
    .sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));
  return sources.find((source) => /nasaspaceflight|^@?spacex$/i.test(source.by || "")) || sources[0] || null;
}

export function safeUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" ? url.href : null;
  } catch {
    return null;
  }
}

export function safeAvatar(value) {
  const url = safeUrl(value);
  if (!url) return null;
  const host = new URL(url).hostname;
  return host === "pbs.twimg.com" || host === "abs.twimg.com" ? url : null;
}

function waiting() {
  return { status: "ahead", evidence: [] };
}

function done(evidence, detail) {
  return { status: "done", evidence, detail };
}

function underway(evidence, detail) {
  return { status: "underway", evidence, detail };
}

function findTest(claims, vehicle, test) {
  return tests(claims, vehicle, test)[0] || null;
}

function tests(claims, vehicle, test) {
  return claims
    .filter((claim) => claim.effect?.type === "test" && claim.effect.vehicle === vehicle && claim.effect.test === test && claim.confidence !== "unconfirmed")
    .sort(newestFirst);
}

function latestSchedule(claims) {
  return claims
    .filter((claim) => claim.effect?.type === "schedule" && claim.effect.flight === FLIGHT_ID && claim.effect.net && claim.confidence !== "unconfirmed")
    .sort(newestFirst)[0] || null;
}

function scheduleDate(claim) {
  return String(claim.effect.net).slice(0, 10);
}

function vehiclesFrom(claims) {
  return {
    ship: vehicleRole(claims, "ship", "S43", "Ship 43"),
    booster: vehicleRole(claims, "booster", "B23", "Booster 23"),
  };
}

function vehicleRole(claims, role, fallbackId, fallbackName) {
  const assignment = claims.find((claim) => claim.effect?.type === "assign" && claim.effect.flight === FLIGHT_ID && claim.effect.role === role && claim.confidence !== "unconfirmed");
  const id = assignment?.effect.vehicle || fallbackId;
  return { id, name: id === "S43" ? "Ship 43" : id === "B23" ? "Booster 23" : fallbackName, official: assignment ? hasSpaceX(assignment) : false };
}

function isFlightStack(claim) {
  if (claim.confidence === "unconfirmed") return false;
  if (claim.effect?.type === "stack" && claim.effect.slot) return false;
  const text = claim.summary.toLowerCase();
  if (/stacked in mega bay|section/.test(text)) return false;
  return /lifted onto booster|stacked for flight/.test(text);
}

function wholeVehicle(claim, vehicle) {
  return (claim.effect?.pieces || []).some((piece) => piece.vehicle === vehicle && !piece.slot);
}

function aboutVehicle(claim, vehicle) {
  const effect = claim.effect || {};
  if (effect.vehicle === vehicle) return true;
  if (effect.about?.vehicle === vehicle) return true;
  return (effect.pieces || []).some((piece) => piece.vehicle === vehicle);
}

function after(claim, earlier) {
  return claim.date > earlier.date || (claim.date === earlier.date && (claim.seq || 0) > (earlier.seq || 0));
}

function hasSpaceX(claim) {
  return (claim.sources || []).some((source) => /^(?:@)?spacex$/i.test(source.by || "") || /\/\/(?:www\.)?(?:x|twitter)\.com\/spacex\//i.test(source.url || ""));
}

function evidence(claim) {
  const sources = claim.sources || [];
  const source = sources.find((item) => statusId(item.url) && /^(?:@)?spacex$/i.test(item.by || ""))
    || sources.find((item) => statusId(item.url))
    || sources[0]
    || {};
  return {
    label: source.by || "Source",
    href: safeUrl(source.url),
    when: source.posted || claim.date,
    quote: brief(source.quote || claim.summary || ""),
  };
}

function brief(text) {
  const clean = text.replace(/\s+/g, " ").trim();
  const sentences = clean.match(/[^.!?]+[.!?]+(?:\s|$)/g) || [clean];
  const take = sentences[0].trim().length < 100 ? sentences.slice(0, 2) : sentences.slice(0, 1);
  return take.join(" ").trim();
}

function blob(claim) {
  return `${claim.summary || ""} ${(claim.sources || []).map((source) => source.quote || "").join(" ")}`;
}

function flightOutcome(claims) {
  return (claims || []).find((claim) => claim.effect?.type === "outcome" && claim.effect.flight === FLIGHT_ID) || null;
}

function beforeOutcome(claim, outcome) {
  if (!outcome) return true;
  return claim.date < outcome.date || (claim.date === outcome.date && (claim.seq || 0) < (outcome.seq || 0));
}

function shipReachedPad(claim) {
  if (claim.effect?.type === "move" && wholeVehicle(claim, "S43") && /^pad\d?$/.test(claim.effect.to || "")) return true;
  const text = claim.summary || "";
  if (!/ship 43/i.test(text) || /return|catch|rollback|after (?:its|the) flight/i.test(text)) return false;
  return /arrived at (?:starbase )?pad|toward the pad|parked between the tower/i.test(text);
}

function oldestFirst(a, b) {
  return a.date.localeCompare(b.date) || (a.seq || 0) - (b.seq || 0);
}

function newestFirst(a, b) {
  return b.date.localeCompare(a.date) || (b.seq || 0) - (a.seq || 0);
}

function statusId(value) {
  return value?.match(/status\/(\d{15,22})/)?.[1] || null;
}

function formatDay(day) {
  const formatted = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/London",
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(new Date(`${day}T12:00:00Z`));
  return formatted.replace(",", "");
}

export function londonDay(now) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/London",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}
