import { Link, NavLink, useNavigate } from "react-router-dom";
import { LayoutDashboard, Target, Code2, Building2, User, Users, Network, LogOut } from "lucide-react";
import { clearSession, getUser } from "../auth.js";

export function Logo({ light = false }) {
  return (
    <span className={`logo ${light ? "light" : ""}`}>
      <svg viewBox="0 0 32 32" width="30" height="30" aria-hidden="true">
        <rect width="32" height="32" rx="9" fill={light ? "#fff" : "var(--ink)"} />
        <path d="M16 10 L10 21 M16 10 L22 21" stroke="var(--sun)" strokeWidth="2" strokeLinecap="round" />
        <circle cx="16" cy="10" r="3.4" fill="var(--flame)" />
        <circle cx="10" cy="21" r="3" fill="var(--cobalt)" />
        <circle cx="22" cy="21" r="3" fill="var(--moss)" />
      </svg>
      <span>SkillMatch</span>
    </span>
  );
}

const STUDENT_NAV = [
  { to: "/home", label: "Today", icon: LayoutDashboard },
  { to: "/practice", label: "Practice", icon: Target },
  { to: "/code", label: "Code", icon: Code2 },
  { to: "/fair", label: "Job fair", icon: Building2 },
  { to: "/profile", label: "Profile", icon: User },
];
const ADMIN_NAV = [
  { to: "/admin", label: "Placement cell", icon: Users, end: true },
  { to: "/admin/match", label: "Matching lab", icon: Network },
];

export default function Shell({ children }) {
  const user = getUser();
  const navigate = useNavigate();
  const nav = user?.role === "admin" ? ADMIN_NAV : STUDENT_NAV;

  function logout() {
    clearSession();
    navigate("/");
  }

  return (
    <div className="shell">
      <header className="topbar">
        <Link to={user?.role === "admin" ? "/admin" : "/home"} aria-label="SkillMatch home"><Logo /></Link>
        <nav className="nav" aria-label="Main">
          {nav.map(({ to, label, icon: Icon, end }) => (
            <NavLink key={to} to={to} end={end} className={({ isActive }) => `nav-item ${isActive ? "active" : ""}`}>
              <Icon size={18} aria-hidden="true" />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>
        <div className="who">
          <span className="who-name">{user?.name}</span>
          <button className="icon-btn" onClick={logout} aria-label="Log out" title="Log out">
            <LogOut size={18} />
          </button>
        </div>
      </header>
      <main className="page">{children}</main>
    </div>
  );
}
