import { residentName } from "../content/residents.js";

export const relations = ["印证", "矛盾", "关联"];
export const noteLimit = 180;
const emptyInterview = () => ({ misses: [], resolved: false, pending: false, apologized: false, migrated: false });
const moods = ["happy", "wary", "neutral"];
const samePair = (a, b) => (a.left === b.left && a.right === b.right) || (a.left === b.right && a.right === b.left);

export const emptyInquiry = () => ({ board: [], proofs: [], interviews: {}, impressions: {} });

export function profileNotes(profile, state) {
  return profile.observations.filter((entry) => state.read.includes(entry.record));
}

export function previousMood(catalog, cases, caseId, witness) {
  const name = residentName(witness);
  let mood = "neutral";
  for (const chapter of catalog) {
    if (chapter.id === caseId) break;
    mood = cases[chapter.id]?.impressions?.[name] || mood;
  }
  return mood;
}

export function proofStatus(chapter, state) {
  const { left, right, id } = chapter.proof;
  if (state.proofs.includes(id)) return "done";
  if (state.read.includes(left) && state.read.includes(right)) return "ready";
  return state.read.includes(left) || state.read.includes(right) ? "waiting" : "hidden";
}

function validLink(link, state) {
  return link && link.left !== link.right && state.read.includes(link.left) && state.read.includes(link.right)
    && relations.includes(link.relation) && typeof link.note === "string" && link.note.length <= noteLimit;
}

function knownLink(chapter, link) {
  if (samePair(chapter.proof, link)) return chapter.proof;
  return chapter.interviews.find((item) => samePair({ left: item.source, right: item.evidence }, link))
    || chapter.connections.find((entry) => samePair(entry, link));
}

export function reviewLink(chapter, state, link) {
  if (!validLink(link, state)) return null;
  const known = knownLink(chapter, link);
  if (!known) return { feedback: "这组记录可以保留为你的猜想。现有线索还不能直接核实这条关系。", status: "open" };
  if (known.relation !== link.relation) {
    return { feedback: "记录找对了。两边的说法互相支持、存在冲突，还是只涉及同一件事？", status: "mismatch" };
  }
  return {
    status: state.proofs.includes(known.id) ? "verified" : "pending",
    id: known.id, feedback: known.finding,
  };
}

// Older v2 saves may have already unlocked interviews or facts. These stay earned,
// without inventing personal decisions or awarding friendship on the player's behalf.
export function restoreInquiry(chapter, state, source) {
  const clean = emptyInquiry();
  const previous = source.interviews || {};
  for (const item of chapter.interviews) {
    const name = residentName(item.witness);
    if (moods.includes(source.impressions?.[name])) clean.impressions[name] = source.impressions[name];
    const memo = previous[item.id];
    if (!memo || typeof memo !== "object") {
      if (state.unlocked.includes(item.id)) clean.interviews[item.id] = { ...emptyInterview(), migrated: true, resolved: true };
      continue;
    }
    const misses = Array.isArray(memo.misses)
      ? [...new Set(memo.misses.filter((id) => state.read.includes(id) && id !== item.evidence && id !== item.source))] : [];
    const resolved = state.unlocked.includes(item.id);
    const choice = item.choices?.find((option) => option.id === memo.choice)?.id;
    clean.interviews[item.id] = {
      misses, resolved, apologized: memo.apologized === true, migrated: resolved && memo.migrated === true,
      pending: !resolved && Boolean(item.choices && memo.pending && state.read.includes(item.evidence)),
      ...(choice && resolved ? { choice } : {}),
    };
  }
  const validIds = new Set([chapter.proof.id, ...chapter.interviews.map((item) => item.id), ...chapter.connections.map((entry) => entry.id)]);
  if (Array.isArray(source.proofs)) clean.proofs = [...new Set(source.proofs.filter((id) => validIds.has(id)))];
  if (state.confirmedFacts.includes(chapter.proof.id) && !clean.proofs.includes(chapter.proof.id)) clean.proofs.push(chapter.proof.id);
  if (Array.isArray(source.board)) {
    const seen = new Set();
    for (const link of source.board) {
      if (!validLink(link, state)) continue;
      const key = [link.left, link.right].sort().join("/") + "/" + link.relation;
      if (seen.has(key)) continue;
      seen.add(key);
      clean.board.push({ left: link.left, right: link.right, relation: link.relation, note: link.note });
    }
  }
  return clean;
}

export function createInquiry(chapter, eligible, recompute) {
  const records = new Map(chapter.records.map((item) => [item.id, item]));
  const interviews = new Map(chapter.interviews.map((item) => [item.id, item]));
  const unchanged = (state, error) => ({ state, error, newIds: [] });
  function update(state, next) {
    const computed = recompute(next);
    return { state: computed, newIds: computed.unlocked.filter((id) => !state.unlocked.includes(id)) };
  }

  function interviewStatus(state, id, mood = "neutral") {
    const item = interviews.get(id);
    if (!item) return "hidden";
    const memo = state.interviews[id];
    if (memo?.resolved) return "done";
    if (!state.read.includes(item.source)) return "hidden";
    if (!state.read.includes(item.evidence) || !eligible(records.get(id), state)) return "waiting";
    if (memo?.pending) return "choice";
    if (!memo?.apologized && (mood === "wary" || memo?.misses.length >= 2)) return "paused";
    return "ready";
  }

  function interview(state, id, action, value, mood = "neutral") {
    const phase = interviewStatus(state, id, mood);
    const item = interviews.get(id);
    const next = structuredClone(state);
    const memo = next.interviews[id] ??= emptyInterview();
    if (phase === "paused" && action === "apologize") {
      memo.apologized = true;
      return update(state, next);
    }
    if (phase === "ready" && action === "present") {
      if (value === item.source || !state.read.includes(value)) return unchanged(state, "请另选一份读过的记录。");
      if (value !== item.evidence) {
        if (!memo.misses.includes(value)) memo.misses.push(value);
        return { ...update(state, next), wrong: true };
      }
      if (item.choices) {
        memo.pending = true;
        return update(state, next);
      }
    } else if (phase === "choice" && action === "choose" && item.choices.some((option) => option.id === value)) {
      memo.choice = value;
    } else {
      return unchanged(state, "请先核对当前谈话进度。");
    }
    memo.resolved = true;
    memo.pending = false;
    const decision = item.choices?.find((option) => option.id === memo.choice);
    next.impressions[residentName(item.witness)] = decision?.mood
      || (memo.misses.length >= 2 ? "wary" : memo.misses.length ? "neutral" : "happy");
    const link = { left: item.source, right: item.evidence, relation: item.relation, note: "" };
    if (!next.board.some((entry) => samePair(entry, link) && entry.relation === link.relation)) next.board.unshift(link);
    if (!next.proofs.includes(id)) next.proofs.push(id);
    return update(state, next);
  }

  function putLink(state, draft, index = -1) {
    const link = { left: draft?.left, right: draft?.right, relation: draft?.relation, note: typeof draft?.note === "string" ? draft.note.trim() : "" };
    if (!validLink(link, state)) return unchanged(state, "请选择两份不同的已读记录和它们的关系。");
    if (index !== -1 && (!Number.isInteger(index) || !state.board[index])) return unchanged(state, "这条连线已移除。");
    const duplicate = state.board.findIndex((entry, position) => position !== index && samePair(entry, link) && entry.relation === link.relation);
    if (duplicate !== -1) return { ...unchanged(state, "已经有这条连线，可以在原连线上编辑。"), duplicate };
    const next = structuredClone(state);
    if (index === -1) next.board.unshift(link);
    else next.board[index] = link;
    return { state: next, newIds: [], index: index === -1 ? 0 : index };
  }

  function removeLink(state, index) {
    if (!Number.isInteger(index) || !state.board[index]) return unchanged(state, "这条连线已移除。");
    const next = structuredClone(state);
    next.board.splice(index, 1);
    return { state: next, newIds: [] };
  }

  function verifyLink(state, index) {
    const review = Number.isInteger(index) && reviewLink(chapter, state, state.board[index]);
    if (!review) return unchanged(state, "请先保存连线。");
    if (review.status !== "pending") return { ...unchanged(state), review };
    const next = structuredClone(state);
    next.proofs.push(review.id);
    return { ...update(state, next), review: { ...review, status: "verified" } };
  }

  function endingText(state, body) {
    if (!state.solved) return body;
    const notes = chapter.interviews.map((item) => {
      const memo = state.interviews[item.id];
      if (!memo?.resolved || memo.migrated) return null;
      return item.choices?.find((choice) => choice.id === memo.choice)?.ending;
    });
    return [body, ...notes.filter(Boolean)].join("\n\n");
  }

  return { interviewStatus, interview, putLink, removeLink, verifyLink, endingText };
}
