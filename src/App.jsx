import { useEffect, useMemo, useRef, useState } from "react";
import { flight17 } from "./flight17.js";
import { assess, formatWhen, planSummary } from "./model.js";
import { applyFlight16, applyFlight17, noteWithPost, targetFromPosts } from "./xposts.js";
import snapshot from "./snapshot.json";

const LABELS = {
  "ship-cryo": "Ship proof test",
  "booster-cryo": "Booster proof test",
  "ship-fires": "Ship static fire",
  "booster-fire": "Booster static fire",
  target: "Earliest date",
  "booster-off-pad": "Booster leaves pad",
  "ship-to-pad": "Ship rolls to pad",
  stack: "Stack the ship",
  window: "Launch time posted",
  authorization: "FAA licence",
  liftoff: "Liftoff",
};

export default function App() {
  const [data, setData] = useState(snapshot);
  const [busy, setBusy] = useState(false);
  const [offline, setOffline] = useState(false);
  const [page, setPage] = useState(0);
  const [open, setOpen] = useState(null);
  const gesture = useRef(null);
  const report = useMemo(() => assess(data.claims), [data]);
  const posts = data.posts || [];
  const current = page === 0 ? flight17View(posts) : flight16View(report, posts);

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

  function go(next) {
    setPage(next);
    setOpen(null);
  }

  function onPointerDown(event) {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    gesture.current = { x: event.clientX, y: event.clientY, id: event.pointerId };
  }

  function onPointerUp(event) {
    const start = gesture.current;
    gesture.current = null;
    if (!start || start.id !== event.pointerId) return;
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    if (Math.abs(dx) < 56 || Math.abs(dx) < Math.abs(dy)) return;
    go(page === 0 ? 1 : 0);
  }

  return (
    <main>
      <header>
        <p>{current.name}</p>
        <button type="button" onClick={refresh} disabled={busy} aria-busy={busy}>
          {busy ? "Checking" : offline ? "Offline" : "Refresh"}
        </button>
      </header>
      <div className="pager" role="tablist" aria-label="Flights">
        <button type="button" role="tab" aria-selected={page === 0} onClick={() => go(0)}>Flight 17</button>
        <button type="button" role="tab" aria-selected={page === 1} onClick={() => go(1)}>Flight 16</button>
      </div>

      <div className="deck" onPointerDown={onPointerDown} onPointerUp={onPointerUp} onPointerCancel={() => { gesture.current = null; }}>
        <div className="reel" style={{ transform: `translateX(-${page * 100}%)` }}>
          <FlightSlide view={flight17View(posts)} active={page === 0} open={open} onToggle={setOpen} />
          <FlightSlide view={flight16View(report, posts)} active={page === 1} open={open} onToggle={setOpen} />
        </div>
      </div>
    </main>
  );
}

function FlightSlide({ view, active, open, onToggle }) {
  return (
    <section className="slide" aria-label={view.name} aria-hidden={!active} inert={!active || undefined}>
      <article className="rocket" style={{ "--burn": view.burn }}>
        <div className="nose">
          <p className="kicker">Starship</p>
          <h1>{view.name}</h1>
          <p className="place">{view.site}</p>
        </div>
        <a className="window" href="https://www.flickr.com/photos/spacex/52822624215/" target="_blank" rel="noreferrer">
          <img src="/starbase.jpg" alt="SpaceX photograph of a stacked Starship at Starbase." />
        </a>
        <div className="hull">
          <p className="target">{view.headline}</p>
          <p className="vehicles">{view.vehicles}</p>
          <h2 id={`${view.id}-path`}>Checkpoints <span>{view.done}/{view.total}</span></h2>
          <ol className="timeline" aria-labelledby={`${view.id}-path`}>
            {view.steps.map((item) => {
              const key = `${view.id}:${item.id}`;
              return (
              <li key={item.id} className={item.status}>
                <button
                  type="button"
                  aria-expanded={open === key}
                  aria-current={item.status === "underway" ? "step" : undefined}
                  onClick={() => onToggle(open === key ? null : key)}
                >
                  <time dateTime={item.when || undefined} className={item.predicted ? "predicted" : undefined}>
                    {item.when ? `${item.predicted ? "~" : ""}${formatWhen(item.when)}` : ""}
                  </time>
                  <span className="dot" aria-hidden="true" />
                  <strong>{item.label}</strong>
                  {item.status === "underway" && <em>Now</em>}
                </button>
                {open === key && (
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
      <p className="summary">{view.note}</p>
    </section>
  );
}

function flight16View(report, posts) {
  const target = targetFromPosts(posts, report.flight.target);
  const steps = planSummary(applyFlight16(report.items, posts), target).map((item) => ({
    ...item,
    label: LABELS[item.id] || item.title,
  }));
  const flew = steps.some((item) => item.id === "liftoff" && item.status === "done");
  const shown = flew
    ? steps.map((item) => (item.status === "done" ? item : { ...item, status: "done", predicted: false }))
    : steps;
  const shownDay = flew ? report.flight.target : target;
  const day = shownDay ? spokenDay(shownDay) : "";
  const base = flew
    ? `Flight 16 flew on the ${day || "21st of December"}. The tower caught both vehicles.`
    : day
      ? `Estimated date is the ${day}. These are the things that need to happen, and the dates we expect them.`
      : "No estimated date yet. These are the things that need to happen.";
  return {
    id: "F16",
    name: "Flight 16",
    site: report.flight.site,
    vehicles: `${report.flight.vehicles.ship.name} · ${report.flight.vehicles.booster.name}`,
    headline: flew ? `Flew ${day || "21st of December"}` : day ? `Estimated ${day}` : "No date yet",
    note: flew ? base : noteWithPost(base, posts, "F16"),
    burn: shown.filter((item) => item.status === "done").length / shown.length,
    done: shown.filter((item) => item.status === "done").length,
    total: shown.length,
    steps: shown,
  };
}

function flight17View(posts) {
  const steps = applyFlight17(flight17.steps, posts);
  const done = steps.filter((item) => item.status === "done").length;
  return {
    id: flight17.id,
    name: flight17.name,
    site: flight17.site,
    vehicles: flight17.vehicles,
    headline: flight17.headline,
    note: noteWithPost(flight17.note, posts, "F17"),
    burn: done / steps.length,
    done,
    total: steps.length,
    steps,
  };
}

function spokenDay(iso) {
  const date = new Date(`${iso}T12:00:00Z`);
  const day = Number(new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", day: "numeric" }).format(date));
  const month = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", month: "long" }).format(date);
  const ending = day % 100 >= 11 && day % 100 <= 13 ? "th" : ["th", "st", "nd", "rd"][day % 10] || "th";
  return `${day}${ending} of ${month}`;
}
