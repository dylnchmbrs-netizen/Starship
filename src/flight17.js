export const flight17 = {
  id: "F17",
  name: "Flight 17",
  site: "Site not settled",
  vehicles: "Vehicles not named",
  headline: "Estimated 19th of February",
  note: "Estimated date is the 19th of February. SpaceX has not announced the day, the vehicles, or the site. Starship Desk's typical estimate is Booster 25 and Ship 45 from Starbase. Booster 24 is in Florida and was receiving engines on 23 December.",
  steps: [
    step("named", "", "ahead", "Vehicles named", "SpaceX has not named the Flight 17 ship or booster."),
    step("dated", "", "ahead", "Date announced", "No launch date is announced."),
    step("ship-proof", "2026-12-14", "done", "Ship 45 proof test", "Ship 45 finished a cryo proof on 14 December. It is one candidate, not a named Flight 17 ship."),
    step("booster-florida", "2026-12-18", "done", "Booster 24 in Florida", "Booster 24 had a partial tanking test in Florida on 18 December and was in the Florida Gigabay on 23 December."),
    step("engines", "2027-01-16", "ahead", "Engines fitted", "Booster 24 was receiving engines on 23 December. All engines are not confirmed fitted."),
    step("booster-fire", "2027-02-06", "ahead", "Booster static fire", "The booster static fire is still ahead."),
    step("ship-fire", "2027-02-10", "ahead", "Ship static fire", "The ship static fire is still ahead."),
    step("stack", "2027-02-18", "ahead", "Stack the ship", "Expected the day before the typical launch estimate."),
    step("liftoff", "2027-02-19", "ahead", "Liftoff", "Starship Desk's typical estimate is 19 February. Not a SpaceX date."),
  ],
};

function step(id, when, status, label, quote) {
  return {
    id,
    when,
    predicted: status === "ahead" && Boolean(when),
    status,
    label,
    evidence: [{ quote, label: "Starship Desk", when: when || "2026-12-26", href: "https://starshipdesk.com/flights/F17/" }],
  };
}
