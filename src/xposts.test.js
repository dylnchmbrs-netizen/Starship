import assert from "node:assert/strict";
import test from "node:test";
import { applyFlight16, applyFlight17, latestPost, noteWithPost, postsFromProfile, targetFromPosts } from "./xposts.js";

const posts = [
  post("1", "SpaceX", "Full-duration static fire with Super Heavy Booster 23 in advance of Flight 16", 30),
  post("2", "SpaceX", "Liftoff!", 20),
  post("3", "NASASpaceflight", "Booster 23 is returning to the Production Site.", 25),
  post("4", "NASASpaceflight", "Booster 24 arriving into Port Canaveral and meeting the Falcon drone ships.", 18),
  post("5", "NASASpaceflight", "Welcome to Florida, Booster 24.", 10),
  post("6", "NASASpaceflight", "SpaceX Roberts Road Gigabay in the distance, which is where Booster 24 will be worked on before 39A testing.", 12),
  post("7", "SpaceNotices", "Flight 16 is now no earlier than 22 December.", 40),
];

test("a booster static fire post closes that step and a bare liftoff does not", () => {
  const items = applyFlight16([
    { id: "booster-fire", status: "ahead", evidence: [] },
    { id: "liftoff", status: "ahead", evidence: [] },
    { id: "booster-off-pad", status: "underway", evidence: [] },
  ], posts);
  const byId = Object.fromEntries(items.map((item) => [item.id, item]));
  assert.equal(byId["booster-fire"].status, "done");
  assert.equal(byId["booster-fire"].evidence[0].href, "https://x.com/SpaceX/status/1");
  assert.equal(byId.liftoff.status, "ahead");
  assert.equal(byId["booster-off-pad"].status, "done");
  assert.equal(byId["booster-off-pad"].evidence[0].when, "2026-12-12");
});

test("a ship rolling back to the production site does not count as the pad rollout", () => {
  const [item] = applyFlight16([
    { id: "ship-to-pad", status: "ahead", evidence: [] },
  ], [post("8", "TrackingTheSB", "Ship 43 has entered Highway 4 and is rolling towards the Production Site.", 50)]);
  assert.equal(item.status, "ahead");
});

test("an x post does not reopen a step that is already done", () => {
  const [item] = applyFlight16([
    { id: "booster-fire", status: "done", evidence: [{ when: "2026-12-11", quote: "Earlier" }] },
  ], posts);
  assert.equal(item.evidence[0].quote, "Earlier");
});

test("booster 24 arriving in florida closes the arrival step and not the engine step", () => {
  const steps = applyFlight17([
    { id: "arrived", status: "ahead", when: "2026-12-16", predicted: true, evidence: [] },
    { id: "engines", status: "ahead", when: "2027-01-18", predicted: true, evidence: [] },
    { id: "sailed", status: "done", when: "2026-12-08", predicted: false, evidence: [{ quote: "Left" }] },
  ], posts);
  const byId = Object.fromEntries(steps.map((step) => [step.id, step]));
  assert.equal(byId.arrived.status, "done");
  assert.equal(byId.arrived.predicted, false);
  assert.equal(byId.arrived.when, "2026-12-12");
  assert.equal(byId.engines.status, "ahead");
  assert.equal(byId.sailed.evidence[0].quote, "Left");
});

test("the newest named post becomes the note and can move the estimated day", () => {
  assert.equal(latestPost(posts, "F16").id, "7");
  assert.match(noteWithPost("Estimated date is the 20th of December.", posts, "F16"), /@SpaceNotices: Flight 16 is now no earlier than 22 December/);
  assert.equal(targetFromPosts(posts, "2026-12-20"), "2026-12-22");
  assert.equal(latestPost(posts, "F17").text.includes("Port Canaveral"), true);
});

test("a profile page yields the post text, author and day", () => {
  const html = String.raw`screen_name\":\"NASASpaceflight\" created_at_ms\":1797091011000,\"details\":{\"full_text\":\"Booster 23 is returning to the Production Site.\",\"hashtag_entities\":[],\"edit_tweet_ids\":[\"2131780328406614098\"]`;
  const [parsed] = postsFromProfile(html, "NASASpaceflight");
  assert.equal(parsed.handle, "NASASpaceflight");
  assert.equal(parsed.text, "Booster 23 is returning to the Production Site.");
  assert.equal(parsed.createdAt, "2026-12-12");
  assert.equal(parsed.href, "https://x.com/NASASpaceflight/status/2131780328406614098");
});

function post(id, handle, text, ms) {
  return {
    id,
    handle,
    text,
    createdAt: "2026-12-12",
    ms,
    href: `https://x.com/${handle}/status/${id}`,
  };
}
