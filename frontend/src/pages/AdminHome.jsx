import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Plus, Trash2, Users, ArrowRight } from "lucide-react";
import api, { errorText } from "../api/axios.js";

export default function AdminHome() {
  const [sum, setSum] = useState(null);
  const [booths, setBooths] = useState([]);
  const [topics, setTopics] = useState([]);
  const [msg, setMsg] = useState("");
  const [error, setError] = useState("");
  const [form, setForm] = useState({ recruiterName: "", role: "", capacity: 3, slotTime: "10:00 AM", requiredSkills: [] });

  const refresh = useCallback(async () => {
    try {
      const [s, b, t] = await Promise.all([api.get("/demo/summary"), api.get("/booths"), api.get("/practice/topics")]);
      setSum(s.data); setBooths(b.data); setTopics(t.data.topics);
    } catch (e) { setError(errorText(e)); }
  }, []);
  useEffect(() => { refresh(); }, [refresh]);

  const flash = (text) => { setMsg(text); setError(""); };
  const toggle = (t) => setForm((f) => ({
    ...f,
    requiredSkills: f.requiredSkills.includes(t) ? f.requiredSkills.filter((x) => x !== t) : [...f.requiredSkills, t],
  }));

  async function addBooth(e) {
    e.preventDefault();
    try {
      await api.post("/booths", form);
      flash(`Added ${form.recruiterName}.`);
      setForm({ recruiterName: "", role: "", capacity: 3, slotTime: "10:00 AM", requiredSkills: [] });
      refresh();
    } catch (err) { setError(errorText(err)); }
  }
  async function removeBooth(b) {
    try { await api.delete(`/booths/${b._id}`); flash(`Removed ${b.recruiterName}.`); refresh(); }
    catch (err) { setError(errorText(err)); }
  }
  async function addStudents() {
    try { const { data } = await api.post("/demo/students", { count: 20 }); flash(data.message + "."); refresh(); }
    catch (err) { setError(errorText(err)); }
  }
  async function clearStudents() {
    try { const { data } = await api.delete("/demo/students"); flash(`${data.message}. Seats cleared.`); refresh(); }
    catch (err) { setError(errorText(err)); }
  }

  return (
    <>
      <h1 className="page-title">Placement cell</h1>

      {sum && (
        <dl className="figures figures-wide">
          <div><dt>Students</dt><dd>{sum.students}</dd></div>
          <div><dt>Booths</dt><dd>{sum.booths}</dd></div>
          <div><dt>Seats</dt><dd>{sum.seats}</dd></div>
          <div><dt>Questions</dt><dd>{sum.questions}</dd></div>
        </dl>
      )}

      {sum && sum.students > sum.seats && (
        <p className="note">There are more students ({sum.students}) than seats ({sum.seats}), so some students won't get a seat. The match still seats the best fits first.</p>
      )}
      {msg && <p className="note note-ok" role="status">{msg}</p>}
      {error && <p className="note note-error" role="alert">{error}</p>}

      <div className="admin-grid">
        <section className="panel">
          <div className="panel-head"><h2>Booths</h2></div>
          <ul className="admin-booths">
            {booths.map((b) => (
              <li key={b._id}>
                <div>
                  <strong>{b.recruiterName}</strong> <span className="muted">{b.role}</span>
                  <p className="booth-meta">{b.requiredSkills.join(", ")} · {b.capacity} seats · from {b.slotTime}</p>
                </div>
                <button className="icon-btn" onClick={() => removeBooth(b)} aria-label={`Remove ${b.recruiterName}`}><Trash2 size={17} /></button>
              </li>
            ))}
            {booths.length === 0 && <li className="muted">No booths yet. Add one using the form.</li>}
          </ul>
        </section>

        <section className="panel">
          <div className="panel-head"><h2>Add a booth</h2></div>
          <form onSubmit={addBooth} className="booth-form">
            <label className="field">Company
              <input required value={form.recruiterName} onChange={(e) => setForm({ ...form, recruiterName: e.target.value })} />
            </label>
            <label className="field">Role
              <input value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })} placeholder="e.g. Software Engineer" />
            </label>
            <div className="row2">
              <label className="field">Seats
                <input type="number" min="1" max="20" value={form.capacity} onChange={(e) => setForm({ ...form, capacity: e.target.value })} />
              </label>
              <label className="field">First slot
                <input value={form.slotTime} onChange={(e) => setForm({ ...form, slotTime: e.target.value })} placeholder="10:00 AM" />
              </label>
            </div>
            <fieldset className="field">
              <legend>Skills it asks for</legend>
              <div className="chip-pick">
                {topics.map((t) => (
                  <button type="button" key={t} aria-pressed={form.requiredSkills.includes(t)}
                    className={form.requiredSkills.includes(t) ? "on" : ""} onClick={() => toggle(t)}>{t}</button>
                ))}
              </div>
            </fieldset>
            <button className="btn btn-primary" disabled={!form.recruiterName || form.requiredSkills.length === 0}><Plus size={16} /> Add booth</button>
          </form>
        </section>
      </div>

      <section className="panel demo-tools">
        <div>
          <h2>Fill the room</h2>
          <p className="muted">Adds 20 practice-ready students with different strengths so you can show a full job fair. They use emails ending in @demo.skillmatch.dev.</p>
        </div>
        <div className="demo-btns">
          <button className="btn btn-outline" onClick={addStudents}><Users size={16} /> Add 20 demo students</button>
          <button className="btn btn-outline" onClick={clearStudents}>Remove demo students</button>
          <Link to="/admin/match" className="btn btn-primary">Open the matching lab <ArrowRight size={16} /></Link>
        </div>
      </section>
    </>
  );
}
