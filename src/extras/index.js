import { extrasSummary, normalizeExtras, playExtra } from "./engine.js";
import { dailies, special } from "./stories.js";
import { hub, investigation } from "./views.js";

export { avatar } from "./avatars.js";
export { caseArt } from "./art.js";
export { extrasSummary, normalizeExtras };

// Attach listeners to this view only. Replacing the main workspace detaches
// the entire view without leaving duplicate form or keyboard handlers behind.
export function mountExtras(container, options) {
  const { cases, save, exit, relationship } = options;
  const root = document.createElement("section");
  root.className = "extras";
  container.replaceChildren(root);
  let state = normalizeExtras(options.state);
  let story = null;
  const folded = new Set();

  function feedback(message) {
    const region = root.querySelector(".extra-feedback");
    if (!region) return;
    region.textContent = message;
    region.scrollIntoView({ block: "nearest" });
  }

  function render(target) {
    root.innerHTML = story
      ? investigation(story, state.runs[story.id], folded, relationship)
      : hub(state, cases);
    if (!target) {
      container.scrollTop = 0;
      root.querySelector("h1").focus({ preventScroll: true });
      return;
    }
    const next = [...root.querySelectorAll("[data-extra]")].find(
      (node) => node.dataset.extra === target.dataset.extra && node.value === target.value
    );
    if (!next) return;
    const focus = next.disabled ? root.querySelector('[data-extra="pick"]') : next;
    focus?.focus({ preventScroll: true });
    if (target.dataset.extra === "read" || target.dataset.extra === "hint") {
      next.parentElement.scrollIntoView({ block: "nearest" });
    }
  }

  function apply(action) {
    const result = playExtra(state, cases, action);
    if (result.status === "error" || result.status === "wrong") {
      feedback(result.message);
      return false;
    }
    state = result.state;
    save(state);
    if (result.status === "read") options.playSound?.("paper");
    if (result.status === "solved") options.playSound?.("stamp");
    if (result.status === "ending") options.playSound?.("closed");
    return true;
  }

  root.addEventListener("submit", (event) => {
    if (!event.target.matches(".extra-unlock")) return;
    event.preventDefault();
    const input = event.target.elements.phrase;
    if (!apply({ type: "unlock", code: input.value })) {
      input.focus();
      input.select();
      return;
    }
    story = special;
    render();
  });

  root.addEventListener("click", (event) => {
    const button = event.target.closest("[data-extra]");
    if (!button || button.disabled) return;
    const type = button.dataset.extra;
    if (type === "exit") return exit();
    if (type === "hub" || type === "open") {
      const next = type === "hub" ? null : [...dailies, special].find((item) => item.id === button.value);
      if (next === undefined) return;
      if (next === special && !state.unlocked && !apply({ type: "unlock" })) return;
      story = next;
      folded.clear();
      return render();
    }
    if (!story) return;
    const run = state.runs[story.id];
    const index = Number(button.value);
    if (type === "read" && run.read.includes(index)) {
      if (folded.has(index)) folded.delete(index);
      else folded.add(index);
      return render(button);
    }
    if (!apply({ id: story.id, step: run.step, type, index, value: button.value })) return;
    if (type === "pick") {
      const choice = story.stages[run.step].options.find((item) => item.id === button.value);
      if (choice?.label === "短铃") options.playSound?.("shortBell");
      if (choice?.label === "长铃") options.playSound?.("longBell");
    }
    if (type === "submit" || type === "restart") {
      folded.clear();
      return render();
    }
    render(button);
  });

  render();
}
