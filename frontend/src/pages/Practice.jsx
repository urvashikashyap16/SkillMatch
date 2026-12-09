import { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Check, X, ArrowRight, Eye, MoveRight } from "lucide-react";
import api, { errorText } from "../api/axios.js";
import HeapTree, { HeapArray } from "../components/HeapTree.jsx";
import QueueList, { QueueKey } from "../components/QueueList.jsx";
import { topicMeta } from "../lib/topics.js";

const LEVELS = ["Any", "Easy", "Medium", "Hard"];
const hasAnswer = (t) => /[\p{L}\p{N}]/u.test(t);

export default function Practice() {
  const [params] = useSearchParams();
  const startTopic = params.get("topic");

  const [mode, setMode] = useState(startTopic ? "manual" : "adaptive");
  const [topics, setTopics] = useState([]);
  const [topic, setTopic] = useState(startTopic || "");
  const [level, setLevel] = useState("Any");
  const [question, setQuestion] = useState(null);
  const [why, setWhy] = useState(null);
  const [queue, setQueue] = useState(null);
  const [answer, setAnswer] = useState("");
  const [revealed, setRevealed] = useState(false);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [view, setView] = useState("list");
  const lastId = useRef(null);
  const answerBox = useRef(null);

  useEffect(() => {
    Promise.all([api.get("/practice/topics"), api.get("/practice/queue")])
      .then(([t, q]) => {
        setTopics(t.data.topics);
        setQueue(q.data);
        if (!topic) setTopic(t.data.topics[0] || "");
      })
      .catch((e) => setError(errorText(e)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const load = useCallback(async (m = mode, t = topic, l = level) => {
    setError("");
    setLoading(true);
    setResult(null);
    setRevealed(false);
    setAnswer("");
    try {
      const query = { difficulty: l, ...(lastId.current ? { exclude: lastId.current } : {}) };
      const url = m === "adaptive" ? "/practice/next" : `/practice/by-topic/${encodeURIComponent(t)}`;
      const { data } = await api.get(url, { params: query });
      setQuestion(data.question);
      setWhy(data.why);
      setQueue(data.queue);
      lastId.current = data.question._id;
      setTimeout(() => answerBox.current?.focus(), 50);
    } catch (e) {
      setQuestion(null);
      setError(errorText(e, "Couldn't load a question."));
    } finally {
      setLoading(false);
    }
  }, [mode, topic, level]);

  // Opened from "Practice <topic>" links elsewhere
  useEffect(() => {
    if (startTopic) load("manual", startTopic, "Any");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function grade(wasCorrect) {
    if (!question || result) return;
    try {
      const { data } = await api.post("/practice/attempt", { questionId: question._id, wasCorrect, answer });
      setResult({ wasCorrect, rankBefore: data.rankBefore, rankAfter: data.rankAfter, topic: data.topic });
      setQueue(data.after);
    } catch (e) {
      setError(errorText(e, "Couldn't save that answer."));
    }
  }

  // Keyboard: 1 = got it right, 2 = got it wrong, Enter = next (only when not typing)
  useEffect(() => {
    function onKey(e) {
      if (["TEXTAREA", "INPUT", "SELECT"].includes(document.activeElement?.tagName)) return;
      if (revealed && !result && e.key === "1") grade(true);
      if (revealed && !result && e.key === "2") grade(false);
      if (result && e.key === "Enter") load();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const Icon = question ? topicMeta(question.topic).icon : null;
  const moved = result ? result.rankBefore - result.rankAfter : 0;

  return (
    <>
      <h1 className="page-title">Practice</h1>

      <div className="controls">
        <div className="seg" role="group" aria-label="How to pick the next question">
          <button className={mode === "adaptive" ? "on" : ""} onClick={() => { setMode("adaptive"); setQuestion(null); setResult(null); }}>Let the queue choose</button>
          <button className={mode === "manual" ? "on" : ""} onClick={() => { setMode("manual"); setQuestion(null); setResult(null); }}>I'll pick a topic</button>
        </div>
        {mode === "manual" && (
          <select className="select" value={topic} onChange={(e) => setTopic(e.target.value)} aria-label="Topic">
            {topics.map((t) => <option key={t}>{t}</option>)}
          </select>
        )}
        <div className="seg seg-small" role="group" aria-label="Difficulty">
          {LEVELS.map((l) => (
            <button key={l} className={level === l ? "on" : ""} onClick={() => setLevel(l)}>{l}</button>
          ))}
        </div>
      </div>

      {error && <p className="note note-error" role="alert">{error}</p>}

      <div className="practice-grid">
        <section className="stage" aria-live="polite">
          {!question ? (
            <div className="stage-empty">
              <h2>{mode === "adaptive" ? "Ready when you are." : `Practice ${topic || "a topic"}.`}</h2>
              <p>
                {mode === "adaptive"
                  ? `The queue will serve ${queue?.ranking[0]?.topic ?? "your weakest topic"} first, because it has the highest priority right now.`
                  : "You choose the topic. Your answers still update the queue."}
              </p>
              <button className="btn btn-primary btn-lg" onClick={() => load()} disabled={loading || (mode === "manual" && !topic)}>
                {loading ? "Loading…" : "Get a question"}
              </button>
            </div>
          ) : (
            <>
              <div className="stage-tags">
                <span className="tag tag-topic">{Icon && <Icon size={14} aria-hidden="true" />}{question.topic}</span>
                <span className={`tag tag-${question.difficulty.toLowerCase()}`}>{question.difficulty}</span>
                {question.companyTag && <span className="tag">Asked by {question.companyTag}</span>}
              </div>

              {why && mode === "adaptive" && (
                <p className="why">
                  <b>Why this topic:</b> priority {why.priority.toFixed(0)} = {why.weakness.toFixed(0)} for missed answers
                  + {why.staleness.toFixed(0)} for time since you last practiced it.
                </p>
              )}

              <h2 className="q-text">{question.text}</h2>

              <label className="field" htmlFor="ans">Your answer
                <textarea id="ans" ref={answerBox} rows={5} value={answer} readOnly={revealed}
                  onChange={(e) => setAnswer(e.target.value)}
                  placeholder="Write it the way you'd say it in an interview." />
              </label>

              {!revealed ? (
                <>
                  <button className="btn btn-primary" onClick={() => setRevealed(true)} disabled={!hasAnswer(answer)}><Eye size={16} /> Show the ideal answer</button>
                  {!hasAnswer(answer) && <p className="muted small gate">Write your own answer first. Even a few words count, and it locks once you look at the ideal one.</p>}
                </>
              ) : (
                <>
                  <div className="ideal">
                    <h3>Ideal answer</h3>
                    <p>{question.idealAnswer || "No sample answer was added for this question."}</p>
                  </div>

                  {!result ? (
                    <div className="grade">
                      <p>Compare it with yours, then be honest. The queue learns from this.</p>
                      <div className="grade-btns">
                        <button className="btn btn-moss" onClick={() => grade(true)}><Check size={16} /> I got it right <kbd>1</kbd></button>
                        <button className="btn btn-flame" onClick={() => grade(false)}><X size={16} /> I missed it <kbd>2</kbd></button>
                      </div>
                    </div>
                  ) : (
                    <div className={`outcome ${result.wasCorrect ? "good" : "bad"}`}>
                      <p>
                        Saved as {result.wasCorrect ? "right" : "missed"}.{" "}
                        <b>{result.topic}</b>{" "}
                        {moved === 0
                          ? `stays at #${result.rankAfter} in your queue.`
                          : moved > 0
                            ? `moves up from #${result.rankBefore} to #${result.rankAfter}.`
                            : `moves down from #${result.rankBefore} to #${result.rankAfter}.`}{" "}
                        {moved < 0 && (result.wasCorrect
                          ? "You got it right, so it needs you less."
                          : "You just practiced it, so it's less overdue, but the miss keeps it near the top.")}
                      </p>
                      <button className="btn btn-primary" onClick={() => load()} disabled={loading}>Next question <ArrowRight size={16} /> <kbd>Enter</kbd></button>
                    </div>
                  )}
                </>
              )}
            </>
          )}
        </section>

        <aside className="side" aria-label="Your live queue">
          <div className="panel-head">
            <h2>Your queue</h2>
            <div className="seg seg-small" role="group" aria-label="Queue view">
              <button className={view === "list" ? "on" : ""} onClick={() => setView("list")}>List</button>
              <button className={view === "heap" ? "on" : ""} onClick={() => setView("heap")}>Heap</button>
            </div>
          </div>
          {queue ? (
            view === "list" ? (
              <>
                <QueueKey />
                <QueueList ranking={queue.ranking} highlight={result?.topic} activeTopic={question?.topic}
                  onPick={(t) => { setMode("manual"); setTopic(t); load("manual", t, level); }} />
              </>
            ) : (
              <>
                <HeapTree items={queue.heapArray} width={340} />
                <HeapArray items={queue.heapArray} />
                <p className="muted small">The root is served next. The number under each node is its priority; the badge is its place in the array.</p>
              </>
            )
          ) : <p className="loading">Loading…</p>}
          <details className="formula">
            <summary>How is priority worked out?</summary>
            <p><b>priority = (1 − accuracy) × 70 + days since practice × 5</b></p>
            <p>Days are capped at 30. A topic you've never tried counts as 0% accurate, so new topics don't get ignored.</p>
          </details>
        </aside>
      </div>
    </>
  );
}
