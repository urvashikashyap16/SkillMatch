import { useCallback, useEffect, useMemo, useState } from "react";
import CodeMirror from "@uiw/react-codemirror";
import { javascript } from "@codemirror/lang-javascript";
import { Play, RotateCcw, Lightbulb, Flag, CheckCircle2, XCircle, ArrowRight, Sparkles } from "lucide-react";
import api, { errorText } from "../api/axios.js";
import { runTests } from "../lib/runCode.js";
import { topicMeta } from "../lib/topics.js";

function show(v) {
  return JSON.stringify(v);
}

export default function Code() {
  const [list, setList] = useState([]);
  const [problem, setProblem] = useState(null);
  const [code, setCode] = useState("");
  const [ran, setRan] = useState(false);
  const [running, setRunning] = useState(false);
  const [out, setOut] = useState(null); // { results, logs } or { fatal }
  const [hint, setHint] = useState(false);
  const [solution, setSolution] = useState(null);
  const [recorded, setRecorded] = useState(null); // { passed, topic, rankBefore, rankAfter }
  const [error, setError] = useState("");
  const [picked, setPicked] = useState("");

  const loadList = useCallback(async () => {
    const { data } = await api.get("/code/problems");
    setList(data.problems);
    return data.problems;
  }, []);

  const open = useCallback(async (id, note = "") => {
    setError("");
    try {
      const { data } = await api.get(`/code/problems/${id}`);
      setProblem(data);
      setCode(data.starterCode);
      setRan(false); setOut(null); setHint(false); setSolution(null); setRecorded(null);
      setPicked(note);
    } catch (e) { setError(errorText(e)); }
  }, []);

  useEffect(() => {
    loadList().then((problems) => { if (problems.length) pickForMe(); }).catch((e) => setError(errorText(e)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function pickForMe() {
    try {
      const { data } = await api.get("/code/recommend");
      await open(data.problemId, data.rank ? `Picked for you: ${data.topic} is #${data.rank} in your queue.` : "You've solved everything. Here's one to revisit.");
    } catch (e) { setError(errorText(e)); }
  }

  const solvedBefore = useMemo(() => list.find((p) => p._id === problem?._id)?.solved, [list, problem]);
  const edited = problem ? code.trim() !== problem.starterCode.trim() && code.trim() !== "" : false;
  const locked = !!solution || !!recorded?.passed;

  async function record(passed) {
    try {
      const { data } = await api.post("/code/attempt", { problemId: problem._id, passed, code });
      setRecorded({ passed, topic: data.topic, rankBefore: data.rankBefore, rankAfter: data.rankAfter });
      loadList();
    } catch (e) { setError(errorText(e)); }
  }

  async function run() {
    if (!edited) return setError("Write some code first. The starting code only has the function name.");
    setError(""); setRunning(true);
    const res = await runTests(code, problem.functionName, problem.tests);
    setOut(res); setRan(true); setRunning(false);
    const allPass = res.results && res.results.every((r) => r.pass);
    if (allPass && !recorded && !solvedBefore) await record(true);
  }

  async function giveUp() {
    if (!window.confirm("Show the solution? This counts as a missed problem in your queue.")) return;
    try {
      const { data } = await api.get(`/code/problems/${problem._id}/solution`);
      setSolution(data.solution);
      if (!recorded && !solvedBefore) await record(false);
    } catch (e) { setError(errorText(e)); }
  }

  const passed = out?.results?.filter((r) => r.pass).length || 0;
  const total = problem?.tests.length || 0;
  const allPass = out?.results && passed === total;
  const Icon = problem ? topicMeta(problem.topic).icon : null;
  const moved = recorded ? recorded.rankBefore - recorded.rankAfter : 0;

  return (
    <>
      <h1 className="page-title">Code</h1>
      {error && <p className="note note-error" role="alert">{error}</p>}

      <div className="code-grid">
        <aside className="panel code-list" aria-label="Problems">
          <div className="panel-head">
            <h2>Problems</h2>
            <button className="btn btn-primary" onClick={pickForMe}><Sparkles size={15} /> Pick for me</button>
          </div>
          <ul>
            {list.map((p) => (
              <li key={p._id}>
                <button className={`prob ${problem?._id === p._id ? "on" : ""}`} onClick={() => open(p._id)}>
                  <span className={`done ${p.solved ? "yes" : ""}`} aria-label={p.solved ? "Solved" : "Not solved"}>
                    {p.solved ? <CheckCircle2 size={18} /> : <span className="dot" />}
                  </span>
                  <span className="prob-main">
                    <strong>{p.title}</strong>
                    <small>{p.topic}</small>
                  </span>
                  <span className={`tag tag-${p.difficulty.toLowerCase()}`}>{p.difficulty}</span>
                </button>
              </li>
            ))}
          </ul>
        </aside>

        {problem && (
          <section className="stage code-stage">
            {picked && <p className="why">{picked}</p>}
            <div className="stage-tags">
              <span className="tag tag-topic">{Icon && <Icon size={14} aria-hidden="true" />}{problem.topic}</span>
              <span className={`tag tag-${problem.difficulty.toLowerCase()}`}>{problem.difficulty}</span>
              {problem.companyTag && <span className="tag">Asked by {problem.companyTag}</span>}
              {solvedBefore && <span className="tag tag-easy">Solved</span>}
            </div>
            <h2 className="q-text">{problem.title}</h2>
            <p className="statement">{problem.statement}</p>

            <div className="examples">
              {problem.tests.slice(0, 2).map((t, i) => (
                <p key={i}><b>Example {i + 1}</b> <code>{problem.functionName}({t.args.map(show).join(", ")})</code> returns <code>{show(t.expected)}</code></p>
              ))}
            </div>

            <div className="editor">
              <CodeMirror value={code} height="260px" extensions={[javascript()]} editable={!locked} readOnly={locked}
                onChange={setCode} basicSetup={{ lineNumbers: true, foldGutter: false, highlightActiveLine: true }}
                aria-label="Code editor" />
            </div>

            <div className="code-actions">
              <button className="btn btn-primary" onClick={run} disabled={running || locked}><Play size={16} /> {running ? "Running…" : "Run tests"}</button>
              <button className="btn btn-outline" onClick={() => { setCode(problem.starterCode); setOut(null); }} disabled={locked}><RotateCcw size={16} /> Reset code</button>
              <button className="btn btn-outline" onClick={() => setHint((h) => !h)}><Lightbulb size={16} /> {hint ? "Hide hint" : "Hint"}</button>
              <button className="btn btn-outline" onClick={giveUp} disabled={!ran || !!solution || recorded?.passed}
                title={ran ? "" : "Run your code at least once first"}><Flag size={16} /> Show solution</button>
            </div>
            {!ran && <p className="muted small">Write your code and run the tests. The solution unlocks after your first run.</p>}
            {hint && <p className="ideal hint-box"><b>Hint:</b> {problem.hint}</p>}

            {out?.fatal && <p className="note note-error" role="alert">{out.fatal}</p>}
            {out?.results && (
              <div className="results" aria-live="polite">
                <p className={`result-sum ${allPass ? "good" : "bad"}`}>
                  {allPass ? <CheckCircle2 size={18} /> : <XCircle size={18} />}
                  {passed} of {total} tests passed
                </p>
                <ul>
                  {out.results.map((r, i) => (
                    <li key={i} className={r.pass ? "ok" : "no"}>
                      {r.pass ? <CheckCircle2 size={15} /> : <XCircle size={15} />}
                      <code>{problem.functionName}({problem.tests[i].args.map(show).join(", ")})</code>
                      {!r.pass && <span> returned <code>{r.got}</code>, expected <code>{show(problem.tests[i].expected)}</code></span>}
                    </li>
                  ))}
                </ul>
                {out.logs?.length > 0 && <pre className="logs">{out.logs.join("\n")}</pre>}
              </div>
            )}

            {solution && (
              <div className="ideal">
                <h3>Solution</h3>
                <pre className="sol">{solution}</pre>
              </div>
            )}

            {allPass && solvedBefore && !recorded && (
              <p className="note">You've already solved this one, so practicing it again doesn't change your queue.</p>
            )}
            {recorded && (
              <div className={`outcome ${recorded.passed ? "good" : "bad"}`}>
                <p>
                  {recorded.passed ? "Solved. " : "Saved as missed. "}
                  <b>{recorded.topic}</b>{" "}
                  {moved === 0 ? `stays at #${recorded.rankAfter} in your queue.`
                    : moved > 0 ? `moves up from #${recorded.rankBefore} to #${recorded.rankAfter}.`
                    : `moves down from #${recorded.rankBefore} to #${recorded.rankAfter}.`}
                </p>
                <button className="btn btn-primary" onClick={pickForMe}>Next problem <ArrowRight size={16} /></button>
              </div>
            )}
          </section>
        )}
      </div>
    </>
  );
}
