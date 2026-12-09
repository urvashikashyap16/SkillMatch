import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Reorder, useDragControls } from "framer-motion";
import { ChevronUp, ChevronDown, GripVertical, Save, CheckCircle2 } from "lucide-react";
import api, { errorText } from "../api/axios.js";
import { fitColor } from "../lib/heat.js";

function FitRing({ pct }) {
  const r = 24;
  const c = 2 * Math.PI * r;
  return (
    <svg className="ring" viewBox="0 0 60 60" role="img" aria-label={`${pct}% fit`}>
      <circle cx="30" cy="30" r={r} fill="none" stroke="var(--line)" strokeWidth="7" />
      <circle cx="30" cy="30" r={r} fill="none" stroke={fitColor(pct)} strokeWidth="7" strokeLinecap="round"
        strokeDasharray={`${(pct / 100) * c} ${c}`} transform="rotate(-90 30 30)" />
      <text x="30" y="35" textAnchor="middle" className="ring-txt">{pct}</text>
    </svg>
  );
}

function BoothRow({ booth, index, last, move }) {
  const controls = useDragControls();
  const weakest = [...booth.breakdown].sort((a, b) => a.accuracy - b.accuracy)[0];
  return (
    <Reorder.Item value={booth} dragListener={false} dragControls={controls} className="booth-row" as="li">
      <button className="grip" onPointerDown={(e) => controls.start(e)} aria-label={`Drag to reorder ${booth.recruiterName}`}>
        <GripVertical size={18} />
      </button>
      <span className="booth-rank">{index + 1}</span>
      <div className="booth-main">
        <div className="booth-title">
          <strong>{booth.recruiterName}</strong>
          <span>{booth.role}</span>
        </div>
        <ul className="skill-chips">
          {booth.breakdown.map((b) => (
            <li key={b.topic} className={b.accuracy < 40 ? "low" : b.accuracy >= 65 ? "high" : ""}>
              {b.topic} <b>{b.accuracy}%</b>
            </li>
          ))}
        </ul>
        <p className="booth-meta">
          {booth.capacity} seats · from {booth.slotTime}
          {weakest && weakest.accuracy < 50 && (
            <> · <Link className="link" to={`/practice?topic=${encodeURIComponent(weakest.topic)}`}>Raise your {weakest.topic}</Link></>
          )}
        </p>
      </div>
      <FitRing pct={booth.fit} />
      <div className="mover">
        <button className="icon-btn" onClick={() => move(index, -1)} disabled={index === 0} aria-label={`Move ${booth.recruiterName} up`}><ChevronUp size={18} /></button>
        <button className="icon-btn" onClick={() => move(index, 1)} disabled={last} aria-label={`Move ${booth.recruiterName} down`}><ChevronDown size={18} /></button>
      </div>
    </Reorder.Item>
  );
}

export default function Fair() {
  const [booths, setBooths] = useState(null);
  const [saved, setSaved] = useState(true);
  const [mine, setMine] = useState(null);
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");

  useEffect(() => {
    Promise.all([api.get("/match/fit"), api.get("/match/mine")])
      .then(([f, m]) => { setBooths(f.data.booths); setSaved(f.data.hasSavedOrder); setMine(m.data); })
      .catch((e) => setError(errorText(e)));
  }, []);

  function reorder(next) { setBooths(next); setSaved(false); setMsg(""); }
  function move(i, d) {
    const next = [...booths];
    [next[i], next[i + d]] = [next[i + d], next[i]];
    reorder(next);
  }
  async function save() {
    try {
      await api.put("/booths/preferences", { order: booths.map((b) => b.id) });
      setSaved(true);
      setMsg("Saved. The placement cell will use this order when it runs the match.");
    } catch (e) { setError(errorText(e)); }
  }

  if (error) return <p className="note note-error" role="alert">{error}</p>;
  if (!booths) return <p className="loading">Loading booths…</p>;

  return (
    <>
      <h1 className="page-title">Job fair</h1>

      {mine?.matched && (
        <section className="match-banner" aria-live="polite">
          <CheckCircle2 size={28} aria-hidden="true" />
          <div>
            <h2>You're matched with {mine.booth.recruiterName}</h2>
            <p>{mine.booth.role} · seat {mine.seat} · <b>{mine.slot}</b></p>
          </div>
        </section>
      )}
      {mine && !mine.matched && mine.ran && (
        <p className="note">The match has run and no seat was free for you this time. Raise your fit below and ask the placement cell about another round.</p>
      )}

      <p className="lede-sm">
        Put the booths in the order you'd like to visit them. Each booth ranks students by how well their practice results
        cover the skills it asks for. The ring shows your fit right now.
      </p>

      <Reorder.Group axis="y" values={booths} onReorder={reorder} className="booth-list">
        {booths.map((b, i) => (
          <BoothRow key={b.id} booth={b} index={i} last={i === booths.length - 1} move={move} />
        ))}
      </Reorder.Group>

      <div className="save-row">
        <button className="btn btn-primary" onClick={save} disabled={saved}><Save size={16} /> Save my order</button>
        <span className="muted" aria-live="polite">{msg || (saved ? "Your order is saved." : "You have unsaved changes.")}</span>
      </div>
    </>
  );
}
