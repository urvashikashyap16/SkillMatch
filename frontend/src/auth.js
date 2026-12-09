export function getUser() {
  try {
    return JSON.parse(localStorage.getItem("user") || "null");
  } catch {
    return null;
  }
}
export const isLoggedIn = () => !!localStorage.getItem("token");
export const isAdmin = () => getUser()?.role === "admin";
export function saveSession({ token, user }) {
  localStorage.setItem("token", token);
  localStorage.setItem("user", JSON.stringify(user));
}
export function clearSession() {
  localStorage.removeItem("token");
  localStorage.removeItem("user");
}
export const homeFor = (user) => (user?.role === "admin" ? "/admin" : "/home");
