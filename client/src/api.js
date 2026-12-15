// This file talks to our backend server.
// Every function here calls one of the /api addresses in server.js.

// We keep the login token in the browser so the user stays logged in.
export function getToken() {
  return localStorage.getItem("token");
}
export function saveToken(token) {
  localStorage.setItem("token", token);
}
export function logout() {
  localStorage.removeItem("token");
}
export function isLoggedIn() {
  return !!getToken();
}

// A small helper that sends a request to the server and returns the answer.
async function request(url, method = "GET", body) {
  const options = { method, headers: { "Content-Type": "application/json" } };
  if (getToken()) options.headers.Authorization = "Bearer " + getToken();
  if (body) options.body = JSON.stringify(body);

  const res = await fetch("/api" + url, options);
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Something went wrong");
  return data;
}

// --- the actual actions the website uses ---
export const api = {
  register: (name, email, password) => request("/register", "POST", { name, email, password }),
  login: (email, password) => request("/login", "POST", { email, password }),
  me: () => request("/me"),
  getRuns: () => request("/runs"),
  saveRun: (name, cars, note) => request("/runs", "POST", { name, cars, note }),
  deleteRun: (id) => request("/runs/" + id, "DELETE"),
  getStats: () => request("/stats"),
};
