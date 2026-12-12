export const flight17 = {
  id: "F17",
  name: "Flight 17",
  site: "Kennedy, expected",
  vehicles: "Booster 24 · Ship 44",
  headline: "Estimated 20th of February",
  note: "Estimated date is the 20th of February. SpaceX has not announced the day or the vehicles. These are the steps still expected, in the order they usually happen.",
  steps: [
    step("ship-proof", "2026-11-23", "done", "Ship proof test", "Ship 44 finished a cryo proof at Massey's."),
    step("booster-proof", "2026-11-23", "done", "Booster proof test", "Booster 24 finished a cryo proof."),
    step("sailed", "2026-12-08", "done", "Sails for Florida", "Booster 24 left Brownsville by barge on 8 December."),
    step("arrive", "2026-12-16", "ahead", "Arrives in Florida", "The crossing is a few days. This day is a forecast."),
    step("engines", "2027-01-20", "ahead", "Engines fitted", "The booster is travelling without engines. They are fitted in Florida."),
    step("booster-fire", "2027-02-05", "ahead", "Booster static fire", "Expected at pad 39A after the engines are fitted."),
    step("ship-to-pad", "2027-02-12", "ahead", "Ship rolls to pad", "Ship 44 is still at Starbase. The rollout day is a forecast."),
    step("stack", "2027-02-18", "ahead", "Stack the ship", "Expected the day before the typical launch estimate."),
    step("liftoff", "2027-02-20", "ahead", "Liftoff", "Starship Desk's typical estimate is 20 February, from Kennedy. Not a SpaceX date."),
  ],
};

function step(id, when, status, label, quote) {
  return {
    id,
    when,
    predicted: status === "ahead",
    status,
    label,
    evidence: [{ quote, label: "Starship Desk", when, href: "https://starshipdesk.com/flights/F17/" }],
  };
}
