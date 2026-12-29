import { isCaseUnlocked } from "../content/case-catalog.js";
import { restoreInquiry } from "./inquiry.js";
import { normalizeExtras } from "../extras/engine.js";

export const SAVE_KEY = "cat-help-save-v2";
export const LEGACY_SAVE_KEY = "cat-help-save";
export const SCHEMA_VERSION = 2;

export const createPreferences = () => ({ settings: { fontScale: 1, reducedMotion: false, soundEnabled: true }, tutorial: { automatic: true, seen: [] } });

function sanitizePreferences(source = {}) {
  if (!source || typeof source !== "object") source = {};
  const defaults = createPreferences();
  const tutorial = source.tutorial && typeof source.tutorial === "object" ? source.tutorial : {};
  return {
    settings: {
      fontScale: [0.9, 1, 1.12, 1.25].includes(source.settings?.fontScale) ? source.settings.fontScale : defaults.settings.fontScale,
      reducedMotion: source.settings?.reducedMotion === true,
      soundEnabled: typeof source.settings?.soundEnabled === "boolean" ? source.settings.soundEnabled : defaults.settings.soundEnabled,
    },
    tutorial: {
      automatic: typeof tutorial.automatic === "boolean" ? tutorial.automatic : defaults.tutorial.automatic,
      seen: Array.isArray(tutorial.seen) ? tutorial.seen.filter((item) => typeof item === "string") : [],
    },
  };
}

function sanitizeCaseState(value, engine) {
  const initial = engine.createInitialState();
  if (!value || value.contentVersion !== engine.caseData.contentVersion) return initial;
  const next = Object.fromEntries(Object.keys(initial).map((key) => [key, value[key] ?? initial[key]]));
  for (const key of ["unlocked", "read", "discovered", "collected", "searched", "confirmedFacts", "history"]) {
    const strings = Array.isArray(value[key]) ? value[key].filter((item) => typeof item === "string") : initial[key];
    next[key] = key === "history" ? strings.slice(-30) : [...new Set(strings)];
  }
  // Old alternate unlock routes exposed puzzle answers as ordinary keywords.
  // Preserve the evidence, but keep unsolved answers out of notes and suggestions.
  next.discovered = engine.visibleConcepts(next.discovered, next);
  const { records, facts } = engine.caseData;
  const known = new Set(records.map((record) => record.id));
  next.solved = value.solved === true;
  next.wasSolved = next.solved || value.wasSolved === true;
  next.unlocked = [...new Set([...initial.unlocked, ...next.unlocked, ...next.read])]
    .filter((id) => known.has(id) && (id !== "END-01" || next.solved));
  next.read = next.read.filter((id) => next.unlocked.includes(id));
  next.confirmedFacts = next.confirmedFacts.filter((id) => facts.some((fact) => fact.id === id));
  next.hints = Object.fromEntries(facts.filter((fact) => [1, 2, 3].includes(value.hints?.[fact.id]))
    .map((fact) => [fact.id, value.hints[fact.id]]));
  next.hintCount = Number.isSafeInteger(value.hintCount) && value.hintCount >= 0 ? value.hintCount : 0;
  Object.assign(next, restoreInquiry(engine.caseData, next, value));
  return engine.recompute(next);
}

export function createSave(engines) {
  return {
    schemaVersion: SCHEMA_VERSION, activeCaseId: "case-001", preferences: createPreferences(), extras: normalizeExtras(),
    cases: Object.fromEntries([...engines].map(([id, engine]) => [id, engine.createInitialState()])),
  };
}

export function loadSave(storage, engines, onWriteError = () => {}) {
  const fresh = createSave(engines);
  try {
    const parsed = JSON.parse(storage.getItem(SAVE_KEY));
    if (parsed?.schemaVersion === SCHEMA_VERSION) {
      const cases = Object.fromEntries([...engines].map(([id, engine]) => [id, sanitizeCaseState(parsed.cases?.[id], engine)]));
      const requested = engines.get(parsed.activeCaseId)?.caseData;
      const activeCaseId = requested && isCaseUnlocked(requested, cases) ? requested.id : fresh.activeCaseId;
      return { ...fresh, activeCaseId, preferences: sanitizePreferences(parsed.preferences), cases, extras: normalizeExtras(parsed.extras) };
    }
    const legacy = JSON.parse(storage.getItem(LEGACY_SAVE_KEY));
    if (!legacy) return fresh;
    const firstEngine = engines.get("case-001");
    const migrated = {
      ...fresh,
      preferences: sanitizePreferences({ settings: legacy.settings, tutorial: legacy.tutorial }),
      cases: { ...fresh.cases, "case-001": sanitizeCaseState({ ...legacy, contentVersion: firstEngine.caseData.contentVersion, collected: Array.isArray(legacy.collected) ? legacy.collected : legacy.searched }, firstEngine) },
    };
    try { storage.setItem(SAVE_KEY, JSON.stringify(migrated)); }
    catch (error) { onWriteError(error); }
    return migrated;
  } catch { return fresh; }
}

export const saveGame = (storage, save) => storage.setItem(SAVE_KEY, JSON.stringify(save));

// A reset, a deleted link and an answer are all deliberate edits. Never union
// arrays from two stale saves. Apply the next action to the latest revision.
export function createSaveSession(storage, engines, report = () => {}) {
  let readable = true;
  function read(key) {
    try { return storage.getItem(key); }
    catch (error) {
      readable = false;
      report(error);
      return null;
    }
  }
  let revision = read(SAVE_KEY);
  function commit(data) {
    if (!readable) throw new Error("无法读取本地进度");
    if (storage.getItem(SAVE_KEY) !== revision) return false;
    storage.setItem(SAVE_KEY, data);
    revision = data;
    return true;
  }
  // Loading and migration use the same revision as subsequent writes. A separate
  // read after parsing could pair a stale board with another tab's newer revision.
  const initial = readable ? loadSave({
    getItem: (key) => key === SAVE_KEY ? revision : read(key),
    setItem: (_key, data) => commit(data),
  }, engines, report) : createSave(engines);
  return {
    initial,
    poll() {
      if (!readable) return null;
      const latest = read(SAVE_KEY);
      if (!readable || latest === revision) return null;
      revision = latest;
      // A cleared store must not resurrect the original pre-migration data.
      return loadSave({ getItem: (key) => key === SAVE_KEY ? latest : null }, engines);
    },
    write(next) {
      return commit(JSON.stringify(next));
    },
  };
}

export function resetCase(save, caseId, engine) {
  const next = structuredClone(save);
  next.cases[caseId] = engine.createInitialState();
  const prior = save.cases[caseId];
  next.cases[caseId].wasSolved = prior.wasSolved || prior.solved;
  next.cases[caseId].impressions = { ...prior.impressions };
  return next;
}
