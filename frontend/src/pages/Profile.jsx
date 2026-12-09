import { useEffect, useMemo, useState } from "react";
import { Plus, Trash2, Printer, CheckCircle2, Circle } from "lucide-react";
import api, { errorText } from "../api/axios.js";

const EMPTY = {
  name: "",
  email: "",
  profile: { headline: "", summary: "", phone: "", location: "", college: "", branch: "", year: "", targetRole: "", github: "", linkedin: "" },
  education: [],
  projects: [],
  extraSkills: [],
  achievements: [],
};

function Field({ label, value, onChange, ...rest }) {
  return (
    <label className="field">{label}
      <input value={value || ""} onChange={(e) => onChange(e.target.value)} {...rest} />
    </label>
  );
}

function Resume({ data, stats, solvedCount }) {
  const p = data.profile;
  const record = stats.filter((t) => t.attempted >= 3).sort((a, b) => b.correct / b.attempted - a.correct / a.attempted);
  const contact = [data.email, p.phone, p.location, p.github, p.linkedin].filter(Boolean);
  return (
    <article className="resume-sheet" aria-label="Resume preview">
      <header>
        <h2>{data.name || "Your name"}</h2>
        {p.headline && <p className="r-head">{p.headline}</p>}
        {contact.length > 0 && <p className="r-contact">{contact.join("  |  ")}</p>}
      </header>

      {p.summary && <section><h3>Summary</h3><p>{p.summary}</p></section>}

      {data.education.length > 0 && (
        <section>
          <h3>Education</h3>
          {data.education.map((e, i) => (
            <div className="r-row" key={i}>
              <div><b>{e.school}</b><br />{e.degree}</div>
              <div className="r-right">{e.years}<br />{e.score}</div>
            </div>
          ))}
        </section>
      )}

      {data.projects.length > 0 && (
        <section>
          <h3>Projects</h3>
          {data.projects.map((x, i) => (
            <div key={i} className="r-proj">
              <p><b>{x.title}</b>{x.tech && <span> | {x.tech}</span>}</p>
              {x.description && <p>{x.description}</p>}
            </div>
          ))}
        </section>
      )}

      {(record.length > 0 || solvedCount > 0) && (
        <section>
          <h3>Practice record on SkillMatch</h3>
          <ul className="r-record">
            {record.map((t) => (
              <li key={t.topic}>
                <span>{t.topic}</span>
                <i><b style={{ width: `${Math.round((t.correct / t.attempted) * 100)}%` }} /></i>
                <span>{Math.round((t.correct / t.attempted) * 100)}% over {t.attempted} answers</span>
              </li>
            ))}
          </ul>
          {solvedCount > 0 && <p>{solvedCount} coding problem{solvedCount === 1 ? "" : "s"} solved with passing tests.</p>}
        </section>
      )}

      {data.extraSkills.length > 0 && <section><h3>Skills</h3><p>{data.extraSkills.join(", ")}</p></section>}
      {data.achievements.length > 0 && (
        <section><h3>Achievements</h3><ul>{data.achievements.map((a, i) => <li key={i}>{a}</li>)}</ul></section>
      )}
    </article>
  );
}

export default function Profile() {
  const [data, setData] = useState(null);
  const [stats, setStats] = useState([]);
  const [solved, setSolved] = useState(0);
  const [tab, setTab] = useState("details");
  const [skillText, setSkillText] = useState("");
  const [msg, setMsg] = useState("");
  const [error, setError] = useState("");
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    Promise.all([api.get("/profile"), api.get("/practice/progress")])
      .then(([p, g]) => {
        setData({ ...EMPTY, ...p.data, profile: { ...EMPTY.profile, ...p.data.profile } });
        setStats(g.data.topicStats);
        setSolved(g.data.solvedCount || 0);
      })
      .catch((e) => setError(errorText(e)));
  }, []);

  useEffect(() => {
    document.body.classList.toggle("print-resume", tab === "resume");
    return () => document.body.classList.remove("print-resume");
  }, [tab]);

  const set = (patch) => { setData((d) => ({ ...d, ...patch })); setDirty(true); setMsg(""); };
  const setP = (k) => (v) => set({ profile: { ...data.profile, [k]: v } });
  const editList = (key, i, patch) => set({ [key]: data[key].map((x, j) => (j === i ? { ...x, ...patch } : x)) });

  const checks = useMemo(() => data && [
    ["A headline", !!data.profile.headline.trim()],
    ["A short summary", !!data.profile.summary.trim()],
    ["Education", data.education.length > 0],
    ["One project", data.projects.length > 0],
    ["Skills", data.extraSkills.length > 0],
  ], [data]);

  async function save() {
    setError("");
    try {
      await api.put("/profile", data);
      setDirty(false);
      setMsg("Saved.");
    } catch (e) { setError(errorText(e)); }
  }

  function addSkill() {
    const parts = skillText.split(",").map((s) => s.trim()).filter(Boolean);
    if (parts.length) set({ extraSkills: [...new Set([...data.extraSkills, ...parts])].slice(0, 20) });
    setSkillText("");
  }

  if (error && !data) return <p className="note note-error" role="alert">{error}</p>;
  if (!data) return <p className="loading">Loading your profile…</p>;
  const done = checks.filter(([, ok]) => ok).length;

  return (
    <>
      <h1 className="page-title">Profile</h1>
      <div className="seg tabs" role="tablist" aria-label="Profile sections">
        <button role="tab" aria-selected={tab === "details"} className={tab === "details" ? "on" : ""} onClick={() => setTab("details")}>Details</button>
        <button role="tab" aria-selected={tab === "resume"} className={tab === "resume" ? "on" : ""} onClick={() => setTab("resume")}>Resume</button>
      </div>
      {error && <p className="note note-error" role="alert">{error}</p>}

      {tab === "details" ? (
        <div className="profile-grid">
          <div className="profile-form">
            <section className="panel">
              <div className="panel-head"><h2>About you</h2></div>
              <Field label="Full name" value={data.name} onChange={(v) => set({ name: v })} />
              <Field label="Headline" value={data.profile.headline} onChange={setP("headline")} placeholder="e.g. B.Tech CSE student | Full-stack and algorithms" />
              <label className="field">Summary
                <textarea rows={3} maxLength={600} value={data.profile.summary} onChange={(e) => setP("summary")(e.target.value)} placeholder="Two sentences on what you do and what you're looking for." />
              </label>
              <div className="row2">
                <Field label="College" value={data.profile.college} onChange={setP("college")} />
                <Field label="Branch" value={data.profile.branch} onChange={setP("branch")} />
              </div>
              <div className="row2">
                <Field label="Year" value={data.profile.year} onChange={setP("year")} placeholder="4th year" />
                <Field label="Role you want" value={data.profile.targetRole} onChange={setP("targetRole")} placeholder="Software Engineer" />
              </div>
              <div className="row2">
                <Field label="Phone" value={data.profile.phone} onChange={setP("phone")} />
                <Field label="Location" value={data.profile.location} onChange={setP("location")} />
              </div>
              <div className="row2">
                <Field label="GitHub" value={data.profile.github} onChange={setP("github")} placeholder="github.com/you" />
                <Field label="LinkedIn" value={data.profile.linkedin} onChange={setP("linkedin")} placeholder="linkedin.com/in/you" />
              </div>
            </section>

            <section className="panel">
              <div className="panel-head">
                <h2>Education</h2>
                <button className="btn btn-outline" onClick={() => set({ education: [...data.education, { school: "", degree: "", years: "", score: "" }] })} disabled={data.education.length >= 5}><Plus size={15} /> Add</button>
              </div>
              {data.education.length === 0 && <p className="muted">Add your college, and school if you like.</p>}
              {data.education.map((e, i) => (
                <div className="entry" key={i}>
                  <div className="row2">
                    <Field label="School or college" value={e.school} onChange={(v) => editList("education", i, { school: v })} />
                    <Field label="Degree" value={e.degree} onChange={(v) => editList("education", i, { degree: v })} />
                  </div>
                  <div className="row2">
                    <Field label="Years" value={e.years} onChange={(v) => editList("education", i, { years: v })} placeholder="2023 - 2027" />
                    <Field label="Score" value={e.score} onChange={(v) => editList("education", i, { score: v })} placeholder="CGPA 8.2" />
                  </div>
                  <button className="btn btn-quiet" onClick={() => set({ education: data.education.filter((_, j) => j !== i) })}><Trash2 size={15} /> Remove</button>
                </div>
              ))}
            </section>

            <section className="panel">
              <div className="panel-head">
                <h2>Projects</h2>
                <button className="btn btn-outline" onClick={() => set({ projects: [...data.projects, { title: "", tech: "", description: "" }] })} disabled={data.projects.length >= 6}><Plus size={15} /> Add</button>
              </div>
              {data.projects.length === 0 && <p className="muted">Recruiters read projects first. Add at least one.</p>}
              {data.projects.map((x, i) => (
                <div className="entry" key={i}>
                  <div className="row2">
                    <Field label="Project name" value={x.title} onChange={(v) => editList("projects", i, { title: v })} />
                    <Field label="Tech used" value={x.tech} onChange={(v) => editList("projects", i, { tech: v })} />
                  </div>
                  <label className="field">What it does
                    <textarea rows={2} maxLength={500} value={x.description} onChange={(e) => editList("projects", i, { description: e.target.value })} />
                  </label>
                  <button className="btn btn-quiet" onClick={() => set({ projects: data.projects.filter((_, j) => j !== i) })}><Trash2 size={15} /> Remove</button>
                </div>
              ))}
            </section>

            <section className="panel">
              <div className="panel-head"><h2>Skills and achievements</h2></div>
              <label className="field">Skills
                <input value={skillText} onChange={(e) => setSkillText(e.target.value)}
                  onKeyDown={(e) => { if (e.key === "Enter" || e.key === ",") { e.preventDefault(); addSkill(); } }}
                  onBlur={addSkill} placeholder="Type a skill and press Enter" />
              </label>
              <div className="chip-pick" aria-label="Your skills">
                {data.extraSkills.map((s) => (
                  <button type="button" key={s} className="on" onClick={() => set({ extraSkills: data.extraSkills.filter((x) => x !== s) })} aria-label={`Remove ${s}`}>{s} ×</button>
                ))}
              </div>
              <label className="field achievements">One achievement per line
                <textarea rows={3} value={data.achievements.join("\n")}
                  onChange={(e) => set({ achievements: e.target.value.split("\n") })} />
              </label>
            </section>

            <div className="save-row">
              <button className="btn btn-primary" onClick={save} disabled={!dirty}>Save profile</button>
              <span className="muted" aria-live="polite">{msg || (dirty ? "You have unsaved changes." : "")}</span>
            </div>
          </div>

          <aside className="panel complete">
            <h2>Resume checklist</h2>
            <p className="muted">{done} of {checks.length} done</p>
            <ul>
              {checks.map(([label, ok]) => (
                <li key={label} className={ok ? "ok" : ""}>{ok ? <CheckCircle2 size={17} /> : <Circle size={17} />} {label}</li>
              ))}
            </ul>
            <p className="small muted">Your practice results are added to your resume automatically. Nothing else to fill in.</p>
            <button className="btn btn-outline btn-block" onClick={() => setTab("resume")}>See your resume</button>
          </aside>
        </div>
      ) : (
        <>
          <div className="resume-actions">
            {dirty && <p className="note">You have unsaved changes. Save them on the Details tab so the resume matches.</p>}
            <button className="btn btn-primary" onClick={() => window.print()}><Printer size={16} /> Download as PDF</button>
            <span className="muted small">In the print window, choose "Save as PDF" as the destination.</span>
          </div>
          <div className="resume-wrap"><Resume data={data} stats={stats} solvedCount={solved} /></div>
        </>
      )}
    </>
  );
}
