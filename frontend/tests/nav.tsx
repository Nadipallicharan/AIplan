import MapView from "../src/pages/concept-maps";
import Schedule from "../src/pages/semester";
import { createRoot } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import Navigation from "../src/components/navigation";
import "../src/app/style.css";
createRoot(document.getElementById("root")!).render(
  <MemoryRouter>
    <Navigation />
    <main className="content">
      <MapView
        nodes={[{ id: "1", label: "Test node", position: { x: 0, y: 0 } }]}
        edges={[]}
      />
      <Schedule sessions={[]} edit={() => {}} />
    </main>
  </MemoryRouter>,
);
