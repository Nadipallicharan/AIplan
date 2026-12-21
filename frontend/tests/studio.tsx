import Studio from "../src/pages/studio";
import { createRoot } from "react-dom/client";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import { QueryClientProvider } from "@tanstack/react-query";
import { Moon } from "lucide-react";
import { client } from "../src/app/providers";
import { pages } from "../src/app/router";
import Navigation from "../src/components/navigation";
import Workspace from "../src/components/layout/Workspace";
import Tutor from "../src/pages/tutor";
import "../src/app/style.css";
import "../src/app/personal.css";
const root = document.getElementById("root")!;
createRoot(root).render(
  <QueryClientProvider client={client}>
    <MemoryRouter initialEntries={["/tutor"]}>
      <div className="shell">
        <button
          className="theme"
          aria-label="Switch theme"
          onClick={() => root.classList.toggle("dark")}
        >
          <Moon />
        </button>
        <Navigation />
        <main className="content">
          <Routes>
            {pages.map((p) => (
              <Route
                key={p.id}
                path={"/" + p.id}
                element={
                  p.id === "studio" ? (
                    <Studio />
                  ) : p.id === "tutor" ? (
                    <Tutor />
                  ) : (
                    <Workspace key={p.id} page={p} />
                  )
                }
              />
            ))}
          </Routes>
        </main>
      </div>
    </MemoryRouter>
  </QueryClientProvider>,
);
