import type { Operation } from "../services/contracts";
import page0 from "../pages/dashboard/config";
import page1 from "../pages/syllabus/config";
import page2 from "../pages/semester/config";
import page3 from "../pages/notes/config";
import page4 from "../pages/tutor/config";
import page5 from "../pages/rooms/config";
import page6 from "../pages/concept-maps/config";
import page7 from "../pages/coding/config";
import page8 from "../pages/resources/config";
import page9 from "../pages/question-papers/config";
import page10 from "../pages/partners/config";
import page11 from "../pages/portfolio/config";
import page12 from "../pages/reports/config";
import page13 from "../pages/settings/config";
export type Page = {
  id: string;
  title: string;
  url: string;
  actions: Record<string, Operation>;
};
export const pages: Page[] = [
  page0,
  page1,
  page2,
  page3,
  page4,
  page5,
  page6,
  page7,
  page8,
  page9,
  page10,
  page11,
  page12,
  page13,
  { id: "studio", title: "Study Studio", url: "/studio", actions: {} },
];
