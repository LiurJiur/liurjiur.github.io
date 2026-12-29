import { case001 } from "./cases/case-001/index.js";
import { case002 } from "./cases/case-002/index.js";
import { case003 } from "./cases/case-003/index.js";

export const caseCatalog = [case001, case002, case003];
export const casesById = new Map(caseCatalog.map((item) => [item.id, item]));

export function isCaseUnlocked(caseData, cases) {
  if (caseData.unlock.type === "start") return true;
  if (caseData.unlock.type === "case-solved") {
    const prior = cases[caseData.unlock.caseId];
    return Boolean(prior?.solved || prior?.wasSolved);
  }
  return false;
}
