// Visit only records exposed by the engine and leads visible in records already read.
// A deliberate answer, confrontation or link is sent through the same API as the UI.
export function replayCase(engine, { conversations = true, links = true } = {}) {
  const { records, interviews, proof } = engine.caseData;
  let state = engine.createInitialState();
  for (let pass = 0; pass < records.length; pass++) {
    const before = state.read.length;
    for (const id of state.unlocked) {
      if (!state.read.includes(id)) state = engine.openRecord(state, id).state;
    }
    for (const concept of state.discovered) {
      if (!state.searched.includes(engine.resolveConcept(concept))) state = engine.search(state, concept).state;
    }
    for (const item of records) {
      if (item.puzzle && state.read.includes(item.id) && !state.searched.includes(item.puzzle.answer)) {
        state = engine.search(state, item.puzzle.answer).state;
      }
    }
    if (conversations) {
      for (const item of interviews) {
        if (engine.interviewStatus(state, item.id) === "ready") {
          state = engine.interview(state, item.id, "present", item.evidence).state;
          if (item.choices) state = engine.interview(state, item.id, "choose", item.choices[0].id).state;
        }
      }
    }
    if (links && state.read.includes(proof.left) && state.read.includes(proof.right) && !state.proofs.includes(proof.id)) {
      const added = engine.putLink(state, proof);
      state = engine.verifyLink(added.state, added.index).state;
    }
    if (state.read.length === before) break;
  }
  return state;
}
