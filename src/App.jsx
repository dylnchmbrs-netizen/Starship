import { useEffect, useMemo, useState } from "react";
import { assess, formatChecked, formatWhen, statusLine, targetCopy } from "./model.js";
import snapshot from "./snapshot.json";

const FILTERS = [
  ["all", "All"],
  ["done", "Done"],
  ["left", "Left"],
];

export default function App() {
  const [data, setData] = useState(snapshot);
  const [fresh, setFresh] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [filter, setFilter] = useState("all");
  const [open, setOpen] = useState("booster-off-pad");
  const report = useMemo(() => assess(data.claims), [data]);
  const visible = report.items.filter((item) => {
    if (filter === "done") return item.status === "done";
    if (filter === "left") return item.status !== "done";
    return true;
  });

  async function refresh() {
    setBusy(true);
    setNotice("");
    try {
      const response = await fetch("/api/flight", { cache: "no-store" });
      if (!response.ok) throw new Error("unavailable");
      const next = await response.json();
      if (!Array.isArray(next.claims)) throw new Error("unavailable");
      setData(next);
      setFresh(true);
    } catch {
      setNotice(fresh
        ? "Could not refresh. Still showing the last check."
        : "Live refresh did not answer. Showing the saved check.");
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
          {busy ? "Checking" : "Refresh"}
        </button>
      </header>

      <section className="hero">
        <img src="/starbase.jpg" alt="A stacked Starship stands beside its launch tower over the Texas coast." />
      </section>

      <section className="summary">
        <p className="kicker">Starship</p>
        <h1>Flight 16</h1>
        <p className="place">{report.flight.site}</p>
        <p className="target">{targetCopy(report)}</p>
        <p className="status">{statusLine(report)}</p>
        <div className="vehicles">
          <Vehicle vehicle={report.flight.vehicles.ship} role="Upper stage" />
          <Vehicle vehicle={report.flight.vehicles.booster} role="Super Heavy" />
        </div>
        <p className="fine">{report.flight.officialNames ? "SpaceX has named this pair." : "Trackers name this pair. SpaceX has not posted a Flight 16 mission page."}</p>
        <div className="meter" style={{ gridTemplateColumns: `repeat(${report.items.length}, 1fr)` }} aria-label={`${report.counts.done} of ${report.counts.total} checkpoints done`}>
          {report.items.map((item) => <span key={item.id} className={item.status} />)}
        </div>
        <p className="count">{report.counts.done} of {report.counts.total} done{report.counts.underway ? ` · ${report.counts.underway} happening` : ""}</p>
      </section>

      <section className="path" aria-labelledby="path-title">
        <div className="path-head">
          <h2 id="path-title">Path to launch</h2>
          <div role="group" aria-label="Filter checkpoints">
            {FILTERS.map(([id, label]) => (
              <button key={id} type="button" aria-pressed={filter === id} onClick={() => setFilter(id)}>{label}</button>
            ))}
          </div>
        </div>
        <ol>
          {visible.map((item) => (
            <li key={item.id} className={item.status}>
              <button
                type="button"
                aria-expanded={open === item.id}
                onClick={() => setOpen(open === item.id ? null : item.id)}
              >
                <span>{String(report.items.findIndex((entry) => entry.id === item.id) + 1).padStart(2, "0")}</span>
                <span>
                  <strong>{item.title}</strong>
                  <small>{item.detail}</small>
                </span>
                <em>{item.status === "done" ? "Done" : item.status === "underway" ? "Now" : "Ahead"}</em>
              </button>
              {open === item.id && (
                <div className="evidence">
                  {item.evidence.length === 0 && <p>Nothing public has checked this off yet.</p>}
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
          ))}
          {visible.length === 0 && <li className="empty">Nothing in this filter.</li>}
        </ol>
      </section>

      <section className="posts" aria-labelledby="posts-title">
        <h2 id="posts-title">Latest on X</h2>
        {(data.posts || []).map((post) => (
          <article key={post.id}>
            <header>
              {post.avatar && <img src={post.avatar} alt="" />}
              <p><strong>{post.name}</strong><span>@{post.handle}</span></p>
              <time dateTime={post.createdAt}>{formatWhen(post.createdAt)}</time>
            </header>
            <p>{post.text}</p>
            <a href={post.href} target="_blank" rel="noreferrer">Open on X</a>
          </article>
        ))}
      </section>

      <footer>
        <p aria-live="polite">{notice || (fresh ? `Checked ${formatChecked(data.checkedAt)}.` : `Saved check from ${formatChecked(data.checkedAt)}.`)}</p>
        <p>Flight record from <a href="https://starshipdesk.com/flights/F16/">Starship Desk</a>. Posts are read from X and belong to their authors. Photograph by SpaceX on <a href="https://www.flickr.com/photos/spacex/52822624215/">Flickr</a>, CC BY-NC 2.0. It shows an earlier stacked vehicle, not Flight 16.</p>
      </footer>
    </main>
  );
}

function Vehicle({ vehicle, role }) {
  return (
    <p>
      <strong>{vehicle.name}</strong>
      <span>{role}</span>
    </p>
  );
}
