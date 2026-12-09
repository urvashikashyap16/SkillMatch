import { Routes, Route, Navigate } from "react-router-dom";
import Shell from "./components/Shell.jsx";
import { getUser, homeFor, isLoggedIn } from "./auth.js";
import Landing from "./pages/Landing.jsx";
import { Login, Signup } from "./pages/Auth.jsx";
import Home from "./pages/Home.jsx";
import Practice from "./pages/Practice.jsx";
import Fair from "./pages/Fair.jsx";
import Code from "./pages/Code.jsx";
import Profile from "./pages/Profile.jsx";
import AdminHome from "./pages/AdminHome.jsx";
import MatchLab from "./pages/MatchLab.jsx";

// Wrap a page so only the right kind of person can open it
function Guard({ role, children }) {
  if (!isLoggedIn()) return <Navigate to="/login" replace />;
  const user = getUser();
  if (role && user?.role !== role) return <Navigate to={homeFor(user)} replace />;
  return <Shell>{children}</Shell>;
}

function Entry() {
  return isLoggedIn() ? <Navigate to={homeFor(getUser())} replace /> : <Landing />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Entry />} />
      <Route path="/login" element={<Login />} />
      <Route path="/signup" element={<Signup />} />
      <Route path="/home" element={<Guard role="student"><Home /></Guard>} />
      <Route path="/practice" element={<Guard role="student"><Practice /></Guard>} />
      <Route path="/code" element={<Guard role="student"><Code /></Guard>} />
      <Route path="/profile" element={<Guard role="student"><Profile /></Guard>} />
      <Route path="/fair" element={<Guard role="student"><Fair /></Guard>} />
      <Route path="/admin" element={<Guard role="admin"><AdminHome /></Guard>} />
      <Route path="/admin/match" element={<Guard role="admin"><MatchLab /></Guard>} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
