export const flight17 = {
  id: "F17",
  name: "Flight 17",
  site: "Kennedy, expected",
  vehicles: "Booster 24 · Ship 44",
  headline: "Estimated 17th of February",
  note: "Estimated date is the 17th of February. SpaceX has not announced the day. Booster 24 is in Florida receiving engines. Ship 44 still needs its static fire in Texas.",
  steps: [
    step("ship-proof", "2026-11-23", "done", "Ship proof test", "Ship 44 finished cryo proof testing at Massey's on 23 November.", "https://starshipdesk.com/v/S44/"),
    step("booster-proof", "2026-11-23", "done", "Booster proof test", "Booster 24 finished cryo proof testing on 23 November.", "https://starshipdesk.com/v/B24/"),
    step("sailed", "2026-12-08", "done", "Sails for Florida", "Booster 24 left Brownsville on the barge You'll Thank Me Later on 8 December.", "https://starshipdesk.com/v/B24/"),
    step("arrived", "2026-12-12", "done", "Arrives in Florida", "The barge reached the Kennedy Space Center turn basin on 12 December.", "https://starshipdesk.com/v/B24/"),
    step("tanking", "2026-12-18", "done", "Pad tanking test", "Booster 24 completed a partial tanking test at LC-39A on 18 December.", "https://starshipdesk.com/v/B24/"),
    step("ship-fire", "2026-12-29", "ahead", "Ship static fire", "Ship 44 is in Mega Bay 2 preparing for static fire. The best-case estimate is 29 December.", "https://starshipdesk.com/v/S44/"),
    step("ship-florida", "2027-01-08", "ahead", "Ship sails to Florida", "Ship 44 still has to finish testing in Texas, then travel to Florida. Offload is estimated for 8 January.", "https://starshipdesk.com/readiness/"),
    step("engines", "2027-01-18", "ahead", "Engines fitted", "Booster 24 was receiving engines on 23 December. All engines are not confirmed fitted. The estimate is 18 January.", "https://starshipdesk.com/v/B24/"),
    step("booster-fire", "2027-01-21", "ahead", "Booster static fire", "SpaceX plans a Booster 24 static fire in January. The estimate is 21 January.", "https://starshipdesk.com/v/B24/"),
    step("rehearsal", "2027-01-31", "ahead", "Wet dress rehearsal", "The first full stack at LC-39A still needs a fueling rehearsal. The estimate is 31 January.", "https://starshipdesk.com/readiness/"),
    step("liftoff", "2027-02-17", "ahead", "Liftoff", "Starship Desk's typical estimate for Booster 24 and Ship 44 is 17 February. Not a SpaceX date.", "https://starshipdesk.com/readiness/"),
  ],
};

function step(id, when, status, label, quote, href) {
  return {
    id,
    when,
    predicted: status === "ahead" && Boolean(when),
    status,
    label,
    evidence: [{ quote, label: "Starship Desk", when: status === "done" ? when : "2026-12-26", href }],
  };
}
