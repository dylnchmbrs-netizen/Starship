import assert from "node:assert/strict";
import test from "node:test";
import { assess, choosePostIds, daysUntil, planSummary, safeAvatar, safeUrl, statusLine, targetCopy } from "./model.js";

const now = new Date("2026-12-12T15:00:00Z");

function claim(partial) {
  return {
    date: "2026-12-01",
    seq: 0,
    summary: partial.summary || partial.effect?.test || "Recorded",
    confidence: "confirmed",
    sources: [{ url: "https://x.com/NASASpaceflight/status/2131500974233534973", by: "@NASASpaceflight", posted: partial.date || "2026-12-01" }],
    ...partial,
  };
}

function record() {
  return [
    claim({ date: "2026-10-23", effect: { type: "test", vehicle: "S43", test: "cryo" }, summary: "Ship 43 cryogenic proof" }),
    claim({ date: "2026-10-15", effect: { type: "test", vehicle: "B23", test: "cryo" }, summary: "Booster 23 cryogenic proof" }),
    claim({ date: "2026-10-13", effect: { type: "test", vehicle: "S43.1", test: "cryo" }, summary: "S43.1 cryo test" }),
    claim({ date: "2026-09-15", effect: { type: "stack", vehicle: "S43", slot: "AX:4" }, summary: "Ship 43 AX:4 stacked in Mega Bay 2." }),
    claim({
      date: "2026-12-05",
      seq: 0,
      effect: { type: "test", vehicle: "S43", test: "static-fire" },
      summary: "Ship 43 completed a single-engine static fire.",
      sources: [{ url: "https://x.com/SpaceX/status/2129052493070123304", by: "@SpaceX", posted: "2026-12-05", quote: "deorbit burn" }],
    }),
    claim({
      date: "2026-12-05",
      seq: 1,
      effect: { type: "test", vehicle: "S43", test: "static-fire" },
      summary: "Ship 43 completed a six-engine static fire.",
      sources: [{ url: "https://x.com/SpaceX/status/2129625872361525345", by: "@SpaceX", posted: "2026-12-06", quote: "Full duration six-engine static fire" }],
    }),
    claim({
      date: "2026-12-11",
      effect: { type: "test", vehicle: "B23", test: "static-fire" },
      summary: "Booster 23 fired all 33 engines.",
      sources: [{ url: "https://x.com/NASASpaceflight/status/2131500974233534973", by: "@NASASpaceflight", posted: "2026-12-11", quote: "STATIC FIRE" }],
    }),
    claim({
      date: "2026-12-11",
      effect: { type: "schedule", flight: "F16", net: "2026-12-20", site: "pad2" },
      summary: "Flight 16 is now no earlier than 20 Dec 2026.",
      sources: [{ url: "https://x.com/SpaceNotices/status/2131353491721650363", by: "@SpaceNotices", posted: "2026-12-11", quote: "NET December 20" }],
    }),
    claim({
      date: "2026-12-12",
      effect: { type: "note", about: { type: "vehicle", vehicle: "B23" } },
      summary: "After Booster 23's static fire, a road delay was posted.",
      sources: [{ url: "https://x.com/TrackingTheSB/status/2131585145987600419", by: "@TrackingTheSB", posted: "2026-12-12" }],
    }),
    claim({
      date: "2026-10-26",
      effect: { type: "move", to: "pad2", pieces: [{ vehicle: "S43" }] },
      summary: "Ship 43 arrived at Pad 2 for chopstick testing.",
    }),
    claim({ date: "2026-10-09", effect: { type: "assign", flight: "F16", vehicle: "S43", role: "ship" }, summary: "Assign Ship 43" }),
    claim({ date: "2026-10-09", effect: { type: "assign", flight: "F16", vehicle: "B23", role: "booster" }, summary: "Assign Booster 23" }),
  ];
}

test("marks the completed engine and proof work without treating a bay stack as flight ready", () => {
  const report = assess(record());
  const status = Object.fromEntries(report.items.map((item) => [item.id, item.status]));
  assert.equal(status["ship-cryo"], "done");
  assert.equal(status["booster-cryo"], "done");
  assert.equal(status["ship-fires"], "done");
  assert.equal(status["booster-fire"], "done");
  assert.equal(status.target, "done");
  assert.equal(status["booster-off-pad"], "underway");
  assert.equal(status["ship-to-pad"], "ahead");
  assert.equal(status.stack, "ahead");
  assert.equal(status.window, "ahead");
  assert.equal(status.authorization, "ahead");
  assert.equal(status.liftoff, "ahead");
  assert.equal(report.counts.done, 5);
  assert.equal(report.flight.target, "2026-12-20");
  assert.equal(report.flight.targetOfficial, false);
  assert.equal(report.flight.officialNames, false);
  const fires = report.items.find((item) => item.id === "ship-fires");
  assert.equal(fires.evidence[0].href, "https://x.com/SpaceX/status/2129052493070123304");
  assert.equal(fires.evidence[1].href, "https://x.com/SpaceX/status/2129625872361525345");
});

test("a tank test of a different article does not complete Ship 43", () => {
  const report = assess([claim({ effect: { type: "test", vehicle: "S43.1", test: "cryo" }, summary: "test tank" })]);
  assert.equal(report.items.find((item) => item.id === "ship-cryo").status, "ahead");
});

test("an unconfirmed date does not become the target", () => {
  const report = assess([
    claim({
      confidence: "unconfirmed",
      effect: { type: "schedule", flight: "F16", net: "2026-12-16" },
      summary: "Unconfirmed target",
    }),
  ]);
  assert.equal(report.flight.target, null);
  assert.equal(report.items.find((item) => item.id === "target").status, "ahead");
});

test("a later booster move completes the post-fire checkpoint", () => {
  const claims = record().concat(claim({
    date: "2026-12-13",
    effect: { type: "move", from: "pad2", to: "mb1", pieces: [{ vehicle: "B23" }] },
    summary: "Booster 23 rolled back from Pad 2.",
  }));
  const report = assess(claims);
  assert.equal(report.items.find((item) => item.id === "booster-off-pad").status, "done");
});

test("a post-flight booster return does not replace the earlier pad departure", () => {
  const report = assess(record().concat(
    claim({
      date: "2026-12-12",
      effect: { type: "move", from: "pad2", to: "mb1", pieces: [{ vehicle: "B23" }] },
      summary: "Booster 23 rolled back from Pad 2.",
    }),
    claim({
      date: "2026-12-21",
      effect: { type: "schedule", flight: "F16", net: "2026-12-21" },
      summary: "SpaceX is targeting 21 Dec.",
      sources: [{ url: "https://x.com/SpaceX/status/1", by: "@SpaceX", posted: "2026-12-21" }],
    }),
    claim({
      date: "2026-12-22",
      effect: { type: "outcome", flight: "F16" },
      summary: "Flight 16 result recorded.",
    }),
    claim({
      date: "2026-12-22",
      seq: 1,
      effect: { type: "move", from: "pad2", to: "mb1", pieces: [{ vehicle: "B23" }] },
      summary: "Booster 23 returned to the production site after Flight 16.",
    }),
  ));
  const booster = report.items.find((item) => item.id === "booster-off-pad");
  const liftoff = report.items.find((item) => item.id === "liftoff");
  assert.equal(booster.status, "done");
  assert.equal(booster.evidence[0].when, "2026-12-12");
  assert.equal(liftoff.status, "done");
  assert.equal(liftoff.evidence[0].when, "2026-12-21");
});

test("lifting the ship onto the booster is the stack, and a workshop stack is not", () => {
  const stacked = assess(record().concat(claim({
    date: "2026-12-18",
    effect: { type: "note", about: { vehicle: "S43" } },
    summary: "Ship 43 was lifted onto Booster 23 and stacked for flight.",
  })));
  assert.equal(stacked.items.find((item) => item.id === "stack").status, "done");
});

test("a licence filing closes the authorization checkpoint and a notam does not", () => {
  const notices = assess(record().concat(claim({
    effect: { type: "filing", agency: "FAA", filing: "notam", flight: "F16" },
    summary: "Hazard notice",
  })));
  assert.equal(notices.items.find((item) => item.id === "authorization").status, "ahead");
  const licensed = assess(record().concat(claim({
    effect: { type: "filing", agency: "FAA", filing: "licence", flight: "F16" },
    summary: "FAA licence updated for Flight 16",
  })));
  assert.equal(licensed.items.find((item) => item.id === "authorization").status, "done");
});

test("an outcome records liftoff and changes the summary", () => {
  const report = assess(record().concat(claim({
    date: "2026-12-20",
    effect: { type: "outcome", flight: "F16" },
    summary: "Flight 16 lifted off.",
  })));
  assert.equal(report.items.find((item) => item.id === "liftoff").status, "done");
  assert.match(statusLine(report), /recorded result/);
});

test("the summary stays plain about what is and is not known", () => {
  const report = assess(record());
  assert.equal(statusLine(report), "Both vehicles have completed their engine tests. The booster’s move off the pad is underway. SpaceX has not posted a launch time.");
  assert.match(targetCopy(report, now), /Sunday 20 December is the earliest day, 8 days from today/);
  assert.match(targetCopy(report, now), /not a SpaceX launch time/);
});

test("a passed earliest day is described as passed", () => {
  const report = assess(record());
  assert.match(targetCopy(report, new Date("2026-12-21T12:00:00Z")), /has passed/);
  assert.equal(daysUntil("2026-12-20", new Date("2026-12-19T23:30:00Z")), 1);
});

test("a chopstick visit does not count as the launch rollout", () => {
  assert.equal(assess(record()).items.find((item) => item.id === "ship-to-pad").status, "ahead");
  const rolled = assess(record().concat(claim({
    date: "2026-12-18",
    effect: { type: "move", to: "pad2", pieces: [{ vehicle: "S43" }] },
    summary: "Ship 43 rolled to Pad 2.",
  })));
  assert.equal(rolled.items.find((item) => item.id === "ship-to-pad").status, "done");
  const arrived = assess(record().concat(claim({
    date: "2026-12-19",
    effect: { type: "note", about: { vehicle: "S43" } },
    summary: "Ship 43 has arrived at Starbase Pad 2 and is parked between the tower and Booster 23.",
  })));
  assert.equal(arrived.items.find((item) => item.id === "ship-to-pad").status, "done");
});

test("post selection keeps the static fire, the date change, the newest note, and SpaceX", () => {
  assert.deepEqual(choosePostIds(record()), [
    "2131585145987600419",
    "2131500974233534973",
    "2131353491721650363",
    "2129625872361525345",
  ]);
});

test("only https links and X avatars are accepted", () => {
  assert.equal(safeUrl("javascript:alert(1)"), null);
  assert.equal(safeUrl("https://x.com/SpaceX/status/1"), "https://x.com/SpaceX/status/1");
  assert.equal(safeAvatar("https://pbs.twimg.com/profile.jpg"), "https://pbs.twimg.com/profile.jpg");
  assert.equal(safeAvatar("https://example.com/profile.jpg"), null);
});

test("upcoming steps get forecast dates counted back from the earliest day", () => {
  const report = assess(record());
  const plan = planSummary(report.items, report.flight.target, now);
  const when = Object.fromEntries(plan.map((item) => [item.id, item.when]));
  assert.equal(when.liftoff, "2026-12-20");
  assert.equal(when.stack, "2026-12-19");
  assert.equal(when["ship-to-pad"], "2026-12-18");
  assert.equal(when.authorization, "2026-12-18");
  assert.equal(when.window, "2026-12-17");
  assert.equal(plan.find((item) => item.id === "liftoff").predicted, true);
  assert.equal(plan.find((item) => item.id === "booster-fire").predicted, false);
  assert.equal(plan.at(-1).id, "liftoff");
});

test("an empty record leaves every checkpoint ahead", () => {
  const report = assess([]);
  assert.equal(report.counts.ahead, report.counts.total);
  assert.match(statusLine(report), /not all recorded/);
});
