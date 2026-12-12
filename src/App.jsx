import { useEffect, useMemo, useState } from "react";
import { assess, formatChecked, formatWhen, statusLine, targetCopy } from "./model.js";
import snapshot from "./snapshot.json";

export default function App() {
  const [data, setData] = useState(snapshot);
  const [fresh, setFresh] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [open, setOpen] = useState(null);
  const report = useMemo(() => assess(data.claims), [data]);
  const burn = report.counts.done / report.counts.total;
  const steps = timelineSteps(report.items);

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

      <article className="rocket" style={{ "--burn": burn }}>
        <div className="nose">
          <p className="kicker">Starship</p>
          <h1>Flight 16</h1>
          <p className="place">{report.flight.site}</p>
        </div>
        <div className="window">
          <img src="/starbase.jpg" alt="A stacked Starship stands beside its launch tower over the Texas coast." />
        </div>
        <div className="hull">
          <p className="target">{targetCopy(report)}</p>
          <p className="status">{statusLine(report)}</p>
          <p className="vehicles">
            <strong>{report.flight.vehicles.ship.name}</strong>
            <span>and</span>
            <strong>{report.flight.vehicles.booster.name}</strong>
          </p>
          <p className="fine">{report.flight.officialNames ? "SpaceX has named this pair." : "Trackers name this pair. SpaceX has not posted a mission page."}</p>
          <h2 id="path-title">Path to launch</h2>
          <p className="legend">
            <span className="done">Done</span>
            <span className="underway">Now</span>
            <span className="ahead">Ahead</span>
            <span className="count">{report.counts.done} of {report.counts.total}</span>
          </p>
          <ol className="timeline" aria-labelledby="path-title">
            {steps.map((item, index) => {
              const previous = steps[index - 1];
              const stage = !previous || previous.status !== item.status;
              return (
                <li key={item.id} className={item.status}>
                  {stage && <p className="stage">{stageLabel(item.status)}</p>}
                  <button
                    type="button"
                    aria-expanded={open === item.id}
                    aria-current={item.status === "underway" ? "step" : undefined}
                    onClick={() => setOpen(open === item.id ? null : item.id)}
                  >
                    <time dateTime={item.when || undefined}>{item.when ? formatWhen(item.when) : "—"}</time>
                    <span className="dot" aria-hidden="true" />
                    <span>
                      <strong>{item.title}</strong>
                      <small>{item.detail}</small>
                    </span>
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

function timelineSteps(items) {
  const withDates = items.map((item, index) => ({
    ...item,
    when: item.evidence.map((entry) => entry.when).filter(Boolean).sort().at(-1) || "",
    index,
  }));
  const done = withDates.filter((item) => item.status === "done").sort((a, b) => a.when.localeCompare(b.when) || a.index - b.index);
  return done.concat(withDates.filter((item) => item.status !== "done"));
}

function stageLabel(status) {
  if (status === "done") return "Already done";
  if (status === "underway") return "Happening now";
  return "Still to come";
}
