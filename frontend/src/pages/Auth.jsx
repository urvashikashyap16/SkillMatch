import { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import api, { errorText } from "../api/axios.js";
import { getUser, homeFor, isLoggedIn, saveSession } from "../auth.js";
import { Logo } from "../components/Shell.jsx";

function AuthFrame({ title, sub, children, foot }) {
  return (
    <div className="auth">
      <aside className="auth-side">
        <Link to="/"><Logo light /></Link>
        <div>
          <p className="auth-quote">The topic you avoid is the one a recruiter will ask about.</p>
          <p className="auth-sub">SkillMatch keeps it at the top of your queue until it isn't a weak spot anymore.</p>
        </div>
        <p className="auth-foot">Team Kishori · CSE27-010</p>
      </aside>
      <main className="auth-main">
        <div className="auth-box">
          <h1>{title}</h1>
          <p className="auth-lede">{sub}</p>
          {children}
          <p className="auth-switch">{foot}</p>
        </div>
      </main>
    </div>
  );
}

function useAuthSubmit(path) {
  const navigate = useNavigate();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(body) {
    setBusy(true);
    setError("");
    try {
      const { data } = await api.post(path, body);
      saveSession(data);
      navigate(homeFor(data.user));
    } catch (err) {
      setError(
        err.response?.status === 401
          ? "That email and password don't match. Check both and try again."
          : errorText(err, "Couldn't sign you in. Try again.")
      );
    } finally {
      setBusy(false);
    }
  }
  return { submit, error, busy };
}

export function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const { submit, error, busy } = useAuthSubmit("/auth/login");
  if (isLoggedIn()) return <Navigate to={homeFor(getUser())} replace />;

  return (
    <AuthFrame title="Log in" sub="Pick up where your queue left off."
      foot={<>New here? <Link to="/signup">Create an account</Link></>}>
      <form onSubmit={(e) => { e.preventDefault(); submit({ email, password }); }}>
        <label className="field">Email
          <input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <label className="field">Password
          <input type="password" required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
        </label>
        {error && <p className="note note-error" role="alert">{error}</p>}
        <button className="btn btn-primary btn-block" disabled={busy}>{busy ? "Logging in…" : "Log in"}</button>
      </form>
      <div className="quick">
        <span>Showing this to someone?</span>
        <button type="button" className="btn btn-outline" disabled={busy} onClick={() => submit({ email: "demo@skillmatch.dev", password: "demo1234" })}>Demo student</button>
        <button type="button" className="btn btn-outline" disabled={busy} onClick={() => submit({ email: "admin@skillmatch.dev", password: "admin1234" })}>Placement cell</button>
      </div>
    </AuthFrame>
  );
}

export function Signup() {
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const { submit, error, busy } = useAuthSubmit("/auth/signup");
  if (isLoggedIn()) return <Navigate to={homeFor(getUser())} replace />;
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  return (
    <AuthFrame title="Create your account" sub="Your queue starts with every topic at the top. It sorts itself as you answer."
      foot={<>Already have an account? <Link to="/login">Log in</Link></>}>
      <form onSubmit={(e) => { e.preventDefault(); submit(form); }}>
        <label className="field">Full name
          <input required autoComplete="name" value={form.name} onChange={set("name")} />
        </label>
        <label className="field">Email
          <input type="email" required autoComplete="email" value={form.email} onChange={set("email")} />
        </label>
        <label className="field">Password
          <input type="password" required minLength={6} autoComplete="new-password" value={form.password} onChange={set("password")} />
          <small>At least 6 characters.</small>
        </label>
        {error && <p className="note note-error" role="alert">{error}</p>}
        <button className="btn btn-primary btn-block" disabled={busy}>{busy ? "Creating…" : "Create account"}</button>
      </form>
    </AuthFrame>
  );
}
