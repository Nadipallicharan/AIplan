import users from "./users";
import syllabus from "./syllabus";
import semester from "./semester";
import notes from "./notes";
import rooms from "./rooms";
import conceptMaps from "./conceptMaps";
import coding from "./coding";
import resources from "./resources";
import portfolio from "./portfolio";
import questionPapers from "./questionPapers";
import partners from "./partners";
import reports from "./reports";
import tutor from "./tutor";
import studio from "./studio";
export const contracts = {
  ...users,
  ...syllabus,
  ...semester,
  ...notes,
  ...rooms,
  ...conceptMaps,
  ...coding,
  ...resources,
  ...portfolio,
  ...questionPapers,
  ...partners,
  ...reports,
  ...tutor,
  ...studio,
};
export type Operation = keyof typeof contracts;
