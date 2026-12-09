import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Check, X, CalendarPlus, RotateCcw } from "lucide-react";
import HeapTree, { HeapArray } from "../components/HeapTree.jsx";
import { Logo } from "../components/Shell.jsx";
import { buildQueue } from "../lib/queue.js";
import api, { errorText } from "../api/axios.js";
import { saveSession } from "../auth.js";

const START = [
  { topic: "Computer Networks", attempted: 6, correct: 2, daysSince: 8 },
  { topic: "DBMS", attempted: 8, correct: 3, daysSince: 6 },
  { topic: "Operating Systems", attempted: 9, correct: 5, daysSince: 3 },
  { topic: "Web Development", attempted: 9, correct: 6, daysSince: 2 },
  { topic: "OOP", attempted: 10, correct: 7, daysSince: 1 },
  { topic: "Data Structures", attempted: 15, correct: 12, daysSince: 0 },
];

function sentence(top) {
  const pct = Math.round(top.accuracy * 100);
  const when = top.daysSince === null ? "have never practiced it" : top.daysSince < 1 ? "practiced it today" : `last practiced it ${Math.floor(top.daysSince)} days ago`;
  return `${top.topic} is next. You got ${pct}% right and ${when}.`;
}

export default function Landing() {
  const navigate = useNavigate();
  const [topics, setTopics] = useState(START);
  const [shown, setShown] = useState(0); // topics are dropped into the heap one by one
  const [demoError, setDemoError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) return setShown(START.length);
    const id = setInterval(() => setShown((n) => (n >= START.length ? (clearInterval(id), n) : n + 1)), 420);
    return () => clearInterval(id);
  }, []);

  const queue = useMemo(() => buildQueue(topics.slice(0, shown)), [topics, shown]);
  const top = queue.ranking[0];
  const ready = shown >= START.length;

  function answer(right) {
    if (!top) return;
    setTopics((list) =>
      list.map((t) => (t.topic === top.topic ? { ...t, attempted: t.attempted + 1, correct: t.correct + (right ? 1 : 0), daysSince: 0 } : t))
    );
  }
  const skipDay = () => setTopics((list) => list.map((t) => ({ ...t, daysSince: t.daysSince === null ? null : t.daysSince + 1 })));
  const reset = () => setTopics(START);

  async function tryDemo() {
    setBusy(true);
    setDemoError("");
    try {
      const { data } = await api.post("/auth/login", { email: "demo@skillmatch.dev", password: "demo1234" });
      saveSession(data);
      navigate("/home");
    } catch (err) {
      setDemoError(errorText(err, "The demo account isn't set up yet. Run npm run seed in the backend folder."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="landing">
      <header className="land-top">
        <Logo />
        <nav className="land-nav">
          <Link to="/login" className="btn btn-quiet">Log in</Link>
          <Link to="/signup" className="btn btn-primary">Create account</Link>
        </nav>
      </header>

      <section className="hero">
        <div className="hero-copy">
          <h1>Practice what you're weakest at. Meet the recruiters who fit you.</h1>
          <p className="lede">
            SkillMatch is one app for placement season. It keeps a ranked queue of your topics so you always
            practice the one that needs you most, and it seats students at job fair booths so recruiters and students
            both end up with a good match.
          </p>
          <div className="hero-cta">
            <Link to="/signup" className="btn btn-primary btn-lg">Start practicing</Link>
            <button className="btn btn-outline btn-lg" onClick={tryDemo} disabled={busy}>
              {busy ? "Opening…" : "Open the demo student"}
            </button>
          </div>
          {demoError && <p className="note note-error" role="alert">{demoError}</p>}
        </div>

        <div className="demo" aria-label="Live demo of the adaptive practice queue">
          <div className="demo-head">
            <strong>Your topics, as a priority heap</strong>
            <span>The highest priority sits at the top.</span>
          </div>
          <HeapTree items={queue.heapArray} onDark />
          <HeapArray items={queue.heapArray} onDark />
          <p className="demo-say" aria-live="polite">{ready && top ? sentence(top) : "Adding your topics…"}</p>
          <div className="demo-actions">
            <button className="btn btn-moss" onClick={() => answer(true)} disabled={!ready}><Check size={16} /> Got it right</button>
            <button className="btn btn-flame" onClick={() => answer(false)} disabled={!ready}><X size={16} /> Got it wrong</button>
            <button className="btn btn-ghost-light" onClick={skipDay} disabled={!ready}><CalendarPlus size={16} /> Skip a day</button>
            <button className="btn btn-ghost-light" onClick={reset} disabled={!ready} aria-label="Reset demo"><RotateCcw size={16} /></button>
          </div>
        </div>
      </section>

      <section className="trio">
        <article>
          <h2>A queue that follows your weak spots</h2>
          <p>
            Every topic gets a priority: how often you miss it, plus how long since you last practiced it. The topic at the top of
            the heap is the one you practice next. Answer a question and the queue re-sorts straight away.
          </p>
        </article>
        <article>
          <h2>A job fair where nobody can swap for a better deal</h2>
          <p>
            Students rank the booths they want. Each booth ranks students by skill fit. A stable matching, the same idea behind
            hospital residency matching, seats everyone so no student and booth would both rather be together.
          </p>
        </article>
        <article>
          <h2>A clear view for the placement cell</h2>
          <p>
            Set up booths, run the match and watch it happen step by step. See the result next to a plain first-come
            first-served list, with the time slot for every student.
          </p>
        </article>
      </section>

      <footer className="land-foot">
        <span>Major project, B.Tech CSE, Graphic Era Hill University</span>
        <span>Team Kishori · CSE27-010 · Mentor: Dr. Ajay Narayan Shukla</span>
      </footer>
    </div>
  );
}
