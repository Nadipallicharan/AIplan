import { createRoot } from "react-dom/client";
import { lazy, Suspense, useEffect, useState } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { QueryClientProvider } from "@tanstack/react-query";
import { type User } from "@firebase/auth";
import { LogOut, Moon, Sun } from "lucide-react";
import { auth } from "../services/auth";
import { client, useData, State } from "./providers";
import { pages } from "./router";
import Login from "../pages/auth";
import "./style.css";
import "./personal.css";
import { Offline, Reminders } from "./Personal";
const Studio = lazy(() => import("../pages/studio"));
const Tutor = lazy(() => import("../pages/tutor"));
const Workspace = lazy(() => import("../components/layout/Workspace"));
import Navigation from "../components/navigation";
function Protected() {
  const me = useData("/auth/me"),
    profile = useData(me.data ? "/users/profile" : "");

  const logout = (
    <button onClick={() => auth?.signOut()}>
      <LogOut size={17} />
      Sign out
    </button>
  );
  if (!me.data || !profile.data)
    return (
      <section>
        <State query={me} />
        <State query={profile} />
        {logout}
      </section>
    );
  return (
    <div className="shell">
      <Reminders />
      <Navigation name={profile.data.display_name} />

      <main className="content">
        <Routes>
          {pages.map((p) => (
            <Route
              path={"/" + p.id}
              key={p.id}
              element={
                <Suspense fallback="Loading workspace…">
                  {p.id === "studio" ? (
                    <Studio />
                  ) : p.id === "tutor" ? (
                    <Tutor />
                  ) : (
                    <Workspace key={p.id} page={p} />
                  )}
                </Suspense>
              }
            />
          ))}
          <Route
            path="*"
            element={
              <Navigate
                replace
                to={profile.data.institution ? "/dashboard" : "/settings"}
              />
            }
          />
        </Routes>
      </main>
    </div>
  );
}
function App() {
  const [user, set] = useState<User | null | undefined>(
    auth ? undefined : null,
  );
  const [dark, theme] = useState(localStorage.theme === "dark");
  const [palette, choose] = useState(
    localStorage.getItem("palette") || "Midnight",
  );
  const [offline, disconnect] = useState(!navigator.onLine);
  useEffect(() => {
    const apply = () => choose(localStorage.getItem("palette") || "Midnight");
    const changed = () => disconnect(!navigator.onLine);
    window.addEventListener("palette", apply);
    window.addEventListener("online", changed);
    window.addEventListener("offline", changed);
    return () => {
      window.removeEventListener("palette", apply);
      window.removeEventListener("online", changed);
      window.removeEventListener("offline", changed);
    };
  }, []);
  useEffect(
    () =>
      auth?.onAuthStateChanged((u) => {
        client.clear();
        set(u);
      }),
    [],
  );
  return (
    <div className={dark ? "app dark" : "app"} data-palette={palette}>
      <button
        className="theme"
        aria-label="Switch theme"
        onClick={() => {
          localStorage.theme = dark ? "light" : "dark";
          theme(!dark);
        }}
      >
        {dark ? <Sun /> : <Moon />}
      </button>
      {user === undefined ? (
        <div className="skeleton">Restoring session…</div>
      ) : user ? (
        offline ? (
          <Offline key={user.uid} />
        ) : (
          <Protected key={user.uid} />
        )
      ) : (
        <Login />
      )}
    </div>
  );
}
if (import.meta.env.PROD && "serviceWorker" in navigator)
  navigator.serviceWorker
    .register("/sw.js")
    .catch(() => console.warn("Offline study is unavailable."));
createRoot(document.getElementById("root")!).render(
  <QueryClientProvider client={client}>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </QueryClientProvider>,
);
