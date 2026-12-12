import { useEffect, useMemo, useState } from "react";
import { assess, daysUntil, formatWhen, planSummary } from "./model.js";
import snapshot from "./snapshot.json";

export default function App() {
  const [data, setData] = useState(snapshot);
  const [busy, setBusy] = useState(false);
  const [offline, setOffline] = useState(false);
  const [open, setOpen] = useState(null);
  const report = useMemo(() => assess(data.claims), [data]);
  const burn = report.counts.done / report.counts.total;
  const steps = planSummary(report.items, report.flight.target);

  async function refresh() {
    setBusy(true);
    setOffline(false);
    try {
      const response = await fetch("/api/flight", { cache: "no-store" });
      if (!response.ok) throw new Error("unavailable");
      const next = await response.json();
      if (!Array.isArray(next.claims)) throw new Error("unavailable");
      setData(next);
    } catch {
      setOffline(true);
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    refresh();
  }, []);

  return (
    <main>
      <header>
        <p>Next flight</p>
        <button type="button" onClick={refresh} disabled={busy} aria-busy={busy}>
          {busy ? "Checking" : offline ? "Offline" : "Refresh"}
        </button>
      </header>

      <article className="rocket" style={{ "--burn": burn }}>
        <div className="nose">
          <p className="kicker">Starship</p>
          <h1>Flight 16</h1>
          <p className="place">{report.flight.site}</p>
        </div>
        <a className="window" href="https://www.flickr.com/photos/spacex/52822624215/" target="_blank" rel="noreferrer">
          <img src="/starbase.jpg" alt="SpaceX photograph of a stacked Starship at Starbase." />
        </a>
        <div className="hull">
          <p className="target">{shortTarget(report)}</p>
          <p className="vehicles">{report.flight.vehicles.ship.name} · {report.flight.vehicles.booster.name}</p>
          <h2 id="path-title">Path <span>{report.counts.done}/{report.counts.total}</span></h2>
          <ol className="timeline" aria-labelledby="path-title">
            {steps.map((item) => {
              return (
                <li key={item.id} className={item.status}>
                  <button
                    type="button"
                    aria-expanded={open === item.id}
                    aria-current={item.status === "underway" ? "step" : undefined}
                    onClick={() => setOpen(open === item.id ? null : item.id)}
                  >
                    <time dateTime={item.when || undefined} className={item.predicted ? "predicted" : undefined}>{item.when ? `${item.predicted ? "~" : ""}${formatWhen(item.when)}` : ""}</time>
                    <span className="dot" aria-hidden="true" />
                    <strong>{labelFor(item.id)}</strong>
                    {item.status === "underway" && <em>Now</em>}
                  </button>
                  {open === item.id && (
                    <div className="evidence">
                      {item.evidence.length === 0 && <p>Not yet.</p>}
                      {item.evidence.map((entry) => (
                        <article key={`${entry.href}-${entry.when}`}>
                          <blockquote>{entry.quote}</blockquote>
                          <p>
                            {entry.label} · {formatWhen(entry.when)}
                            {entry.href && <> · <a href={entry.href} target="_blank" rel="noreferrer">{entry.href.includes("x.com") || entry.href.includes("twitter.com") ? "View on X" : "View source"}</a></>}
                          </p>
                        </article>
                      ))}
                    </div>
                  )}
                </li>
              );
            })}
          </ol>
        </div>
        <div className="fin left" aria-hidden="true" />
        <div className="fin right" aria-hidden="true" />
        <div className="engines" aria-hidden="true">
          <span /><span /><span />
        </div>
      </article>
    </main>
  );
}

const LABELS = {
  "ship-cryo": "Ship cold proof",
  "booster-cryo": "Booster cold proof",
  "ship-fires": "Ship engine tests",
  "booster-fire": "Booster static fire",
  target: "Date set",
  "booster-off-pad": "Off the pad",
  "ship-to-pad": "Ship to the pad",
  stack: "Stack the ship",
  window: "Launch time",
  authorization: "FAA licence",
  liftoff: "Liftoff",
};

function labelFor(id) {
  return LABELS[id] || id;
}

function shortTarget(report) {
  if (!report.flight.target) return "No date yet";
  const day = formatWhen(report.flight.target);
  const days = daysUntil(report.flight.target);
  if (days > 1) return `${day} · ${days} days`;
  if (days === 1) return `${day} · tomorrow`;
  if (days === 0) return `${day} · today`;
  return `${day} · passed`;
}
