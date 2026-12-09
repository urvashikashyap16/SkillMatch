import { useEffect, useMemo, useRef, useState } from "react";
import { LayoutGroup, motion } from "framer-motion";
import { Play, Pause, SkipBack, SkipForward, FastForward, Printer, Shuffle } from "lucide-react";
import api, { errorText } from "../api/axios.js";
import { fitColor } from "../lib/heat.js";

const SPEEDS = [
  { label: "0.5×", ms: 900 },
  { label: "1×", ms: 450 },
  { label: "2×", ms: 220 },
  { label: "4×", ms: 90 },
];

function slotFor(start, i, minutes = 15) {
  const m = /^(\d{1,2}):(\d{2})\s*(AM|PM)$/i.exec((start || "").trim());
  if (!m) return start || "";
  let h = Number(m[1]) % 12;
  if (m[3].toUpperCase() === "PM") h += 12;
  const total = h * 60 + Number(m[2]) + i * minutes;
  const hh = Math.floor(total / 60) % 24;
  const mm = total % 60;
  return `${hh % 12 === 0 ? 12 : hh % 12}:${String(mm).padStart(2, "0")} ${hh >= 12 ? "PM" : "AM"}`;
}

// Replay the first k steps of the run to know who is where.
function stateAt(run, k) {
  const held = Object.fromEntries(run.booths.map((b) => [b.id, []]));
  for (let i = 0; i < k; i++) {
    const e = run.trace[i];
    if (e.type === "hold") held[e.booth].push(e.student);
    if (e.type === "bump") {
      held[e.booth] = held[e.booth].filter((s) => s !== e.bumped);
      held[e.booth].push(e.student);
    }
  }
  const seated = new Set(Object.values(held).flat());
  return { held, pool: run.students.filter((s) => !seated.has(s.id)), event: k > 0 ? run.trace[k - 1] : null };
}

function Chip({ student, tone, fit }) {
  return (
    <motion.span layout layoutId={`chip-${student.id}`} className={`chip ${tone || ""}`}
      transition={{ type: "spring", stiffness: 260, damping: 28 }} title={student.name}>
      {student.name.split(" ")[0]}
      {fit !== undefined && <b style={{ color: fitColor(fit) }}>{fit}</b>}
    </motion.span>
  );
}

export default function MatchLab() {
  const [run, setRun] = useState(null);
  const [k, setK] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const timer = useRef(null);

  useEffect(() => {
    api.get("/match/last").then(({ data }) => {
      if (data.run) { setRun(data.run); setK(data.run.trace.length); }
    }).catch((e) => setError(errorText(e)));
  }, []);

  const total = run?.trace.length || 0;
  useEffect(() => {
    if (!playing) return;
    timer.current = setInterval(() => setK((n) => {
      if (n >= total) { setPlaying(false); return n; }
      return n + 1;
    }), SPEEDS[speed].ms);
    return () => clearInterval(timer.current);
  }, [playing, speed, total]);

  async function start() {
    setBusy(true); setError(""); setPlaying(false);
    try {
      const { data } = await api.post("/match/run");
      setRun(data); setK(0);
      setTimeout(() => setPlaying(true), 300);
    } catch (e) { setError(errorText(e)); }
    finally { setBusy(false); }
  }

  const nameOf = useMemo(() => Object.fromEntries((run?.students || []).map((s) => [s.id, s])), [run]);
  const boothOf = useMemo(() => Object.fromEntries((run?.booths || []).map((b) => [b.id, b])), [run]);
  const st = run ? stateAt(run, k) : null;
  const done = run && k >= total;

  function caption(e) {
    if (!e) return "Press play. Every student starts in the waiting room.";
    const s = nameOf[e.student]?.name.split(" ")[0];
    const b = boothOf[e.booth]?.recruiterName;
    if (e.type === "propose") return `${s} asks ${b} for a seat. It's ${s}'s choice number ${e.choice}.`;
    if (e.type === "hold") return `${b} has a free seat and holds it for ${s}.`;
    if (e.type === "bump") return `${b} is full, but ${s} fits better than ${nameOf[e.bumped]?.name.split(" ")[0]}. ${nameOf[e.bumped]?.name.split(" ")[0]} goes back to the waiting room.`;
    if (e.type === "reject") return `${b} is full and prefers who it has. ${s} will try the next choice.`;
    if (e.type === "exhausted") return `${s} has tried every booth and has no seat.`;
    return "";
  }
  const evTone = (id) => {
    const e = st?.event;
    if (!e) return "";
    if ((e.type === "propose" || e.type === "hold" || e.type === "reject") && e.student === id) return e.type === "reject" ? "bad" : "live";
    if (e.type === "bump" && e.student === id) return "live";
    if (e.type === "bump" && e.bumped === id) return "bad";
    return "";
  };

  return (
    <>
      <div className="lab-head">
        <h1 className="page-title">Matching lab</h1>
        <button className="btn btn-primary" onClick={start} disabled={busy}><Shuffle size={16} /> {busy ? "Running…" : run ? "Run the match again" : "Run the match"}</button>
      </div>
      {error && <p className="note note-error" role="alert">{error}</p>}

      {!run ? (
        <section className="panel empty-lab">
          <h2>No match has been run yet.</h2>
          <p className="muted">Add booths and students on the Placement cell page, then press Run the match. You'll see every step, then a comparison with first-come first-served.</p>
        </section>
      ) : (
        <>
          <section className="transport" aria-label="Playback controls">
            <button className="icon-btn" onClick={() => { setPlaying(false); setK(0); }} aria-label="Back to start"><SkipBack size={18} /></button>
            <button className="btn btn-outline" onClick={() => { if (done) setK(0); setPlaying((p) => !p); }}>
              {playing ? <><Pause size={16} /> Pause</> : <><Play size={16} /> {done ? "Replay" : "Play"}</>}
            </button>
            <button className="icon-btn" onClick={() => { setPlaying(false); setK((n) => Math.min(total, n + 1)); }} aria-label="Next step"><SkipForward size={18} /></button>
            <input type="range" min="0" max={total} value={k} onChange={(e) => { setPlaying(false); setK(Number(e.target.value)); }} aria-label="Step" />
            <span className="step-count">Step {k} of {total}</span>
            <div className="seg seg-small" role="group" aria-label="Speed">
              {SPEEDS.map((s, i) => <button key={s.label} className={speed === i ? "on" : ""} onClick={() => setSpeed(i)}>{s.label}</button>)}
            </div>
            <button className="icon-btn" onClick={() => { setPlaying(false); setK(total); }} aria-label="Skip to the result" title="Skip to the result"><FastForward size={18} /></button>
          </section>

          <p className="caption" aria-live="polite">{done ? `Done. ${run.metrics.stable.matched} students seated, ${run.metrics.stable.unmatched} without a seat.` : caption(st.event)}</p>

          <LayoutGroup>
            <section className="pool" aria-label="Waiting room">
              <h2>{done ? "No seat this time" : "Waiting room"} <span>{st.pool.length}</span></h2>
              <div className="chips">
                {st.pool.map((s) => <Chip key={s.id} student={s} tone={evTone(s.id)} />)}
                {st.pool.length === 0 && <span className="muted">Everyone has a seat.</span>}
              </div>
            </section>

            <section className="booth-grid" aria-label="Booths">
              {run.booths.map((b) => {
                const ids = [...st.held[b.id]].sort((a, c) => nameOf[c].fit[b.id] - nameOf[a].fit[b.id]);
                const active = st.event?.booth === b.id;
                return (
                  <article key={b.id} className={`lab-booth ${active ? "active" : ""} ${active && st.event.type === "reject" ? "reject" : ""}`}>
                    <header>
                      <strong>{b.recruiterName}</strong>
                      <span>{b.role}</span>
                      <small>{b.requiredSkills.join(" · ")}</small>
                    </header>
                    <div className="seats">
                      {Array.from({ length: b.capacity }).map((_, i) => (
                        <div key={i} className={`seat-slot ${ids[i] ? "filled" : ""}`}>
                          {ids[i] ? <Chip student={nameOf[ids[i]]} tone={evTone(ids[i])} fit={nameOf[ids[i]].fit[b.id]} /> : <span className="seat-empty">open</span>}
                        </div>
                      ))}
                    </div>
                  </article>
                );
              })}
            </section>
          </LayoutGroup>

          {done && (
            <>
              <section className="panel compare">
                <div className="panel-head"><h2>Stable matching vs first-come first-served</h2></div>
                <table>
                  <thead>
                    <tr><th scope="col">Measure</th><th scope="col">Stable matching</th><th scope="col">First-come first-served</th></tr>
                  </thead>
                  <tbody>
                    <tr><th scope="row">Average skill fit of seated students</th><td className="win">{Math.round(run.metrics.stable.avgFit * 100)}%</td><td>{Math.round(run.metrics.baseline.avgFit * 100)}%</td></tr>
                    <tr><th scope="row">Students who got their first choice</th><td className="win">{run.metrics.stable.topChoicePct}%</td><td>{run.metrics.baseline.topChoicePct}%</td></tr>
                    <tr><th scope="row">Blocking pairs</th><td className="win">{run.metrics.stable.blockingPairs}</td><td>{run.metrics.baseline.blockingPairs}</td></tr>
                  </tbody>
                </table>
                <p className="muted small">
                  A blocking pair is a student and a booth who would both rather be together than stay where they are.
                  Zero means the match is stable: nobody can do better by walking away from it.
                </p>
              </section>

              <section className="panel schedule">
                <div className="panel-head">
                  <h2>Final schedule</h2>
                  <button className="btn btn-outline" onClick={() => window.print()}><Printer size={16} /> Print</button>
                </div>
                <div className="sched-grid">
                  {run.booths.map((b) => (
                    <div key={b.id}>
                      <h3>{b.recruiterName} <span>{b.role}</span></h3>
                      <ol>
                        {run.matches[b.id].map((sid, i) => (
                          <li key={sid}><time>{slotFor(b.slotTime, i)}</time> {nameOf[sid].name} <b style={{ color: fitColor(nameOf[sid].fit[b.id]) }}>{nameOf[sid].fit[b.id]}%</b></li>
                        ))}
                        {run.matches[b.id].length === 0 && <li className="muted">No students seated.</li>}
                      </ol>
                    </div>
                  ))}
                </div>
              </section>
            </>
          )}
        </>
      )}
    </>
  );
}
