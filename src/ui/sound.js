// Relative to index.html in both the module build and the offline ZIP.
export const soundFiles = {
  mew: "sounds/mew.wav",
  chirp: "sounds/chirp.wav",
  meow: "sounds/meow.wav",
  paper: "sounds/paper.wav",
  jingle: "sounds/jingle.wav",
  stamp: "sounds/stamp.wav",
  closed: "sounds/closed.wav",
  shortBell: "sounds/bell-short.wav",
  longBell: "sounds/bell-long.wav",
};

export function createSoundPlayer(makeAudio = (file) => new Audio(file)) {
  const clips = new Map();
  let enabled = false;
  let active;

  function stop() {
    active?.pause();
    active = undefined;
  }

  function setEnabled(next) {
    if (next === enabled) return;
    enabled = next;
    if (!enabled) return stop();
    // Warm the small local clips without starting playback. Mobile browsers
    // may defer loading until play() runs directly inside a user gesture.
    for (const [name, file] of Object.entries(soundFiles)) {
      if (clips.has(name)) continue;
      try { clips.set(name, makeAudio(file)); }
      catch { /* The game also works in webviews without media support. */ }
    }
  }

  function play(name) {
    const clip = clips.get(name);
    if (!enabled || !clip || clip.error) return;
    // A new action replaces an old cue, even while its file is loading.
    stop();
    try {
      if (clip.currentTime) clip.currentTime = 0;
      active = clip;
      clip.play()?.catch(() => {}); // Interrupted playback or browser policy.
    } catch {
      active = undefined;
    }
  }

  return { play, setEnabled, stop };
}
