import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { createSoundPlayer, soundFiles } from "../src/ui/sound.js";

test("every sound is a short local PCM recording and the two bell lengths match the clue", () => {
  for (const [cue, path] of Object.entries(soundFiles)) {
    assert.match(path, /^sounds\/[a-z-]+\.wav$/);
    const file = readFileSync(new URL("../" + path, import.meta.url));
    assert.equal(file.toString("ascii", 0, 4), "RIFF");
    assert.equal(file.toString("ascii", 8, 12), "WAVE");
    const fmt = file.indexOf("fmt ") + 8;
    assert.equal(file.readUInt16LE(fmt), 1);
    assert.equal(file.readUInt16LE(fmt + 2), 1);
    assert.equal(file.readUInt16LE(fmt + 14), 16);
    const data = file.indexOf("data") + 8;
    const size = file.readUInt32LE(data - 4);
    const duration = size / file.readUInt32LE(fmt + 8);
    assert.ok(duration > 0 && duration < 1.2, cue);
    assert.equal(size, file.length - data);
    if (cue === "shortBell") assert.equal(duration, 0.2);
    if (cue === "longBell") assert.equal(duration, 0.6);
    let peak = 0;
    for (let i = data; i < file.length; i += 2) peak = Math.max(peak, Math.abs(file.readInt16LE(i)));
    assert.ok(peak > 300 && peak < 32767, cue);
  }
});

test("no autoplay, rapid taps replace the current effect, muting interrupts it immediately", () => {
  const log = [];
  const player = createSoundPlayer((src) => ({
    currentTime: 0,
    play() { log.push(["play", src, this.currentTime]); this.currentTime = 0.1; },
    pause() { log.push(["pause", src]); },
  }));
  player.setEnabled(false);
  player.play("stamp");
  player.setEnabled(true);
  player.play("unknown");
  assert.deepEqual(log, []);
  player.play("mew");
  player.play("mew");
  player.play("stamp");
  player.setEnabled(false);
  player.play("mew");
  player.setEnabled(true);
  player.stop();
  assert.deepEqual(log, [
    ["play", soundFiles.mew, 0], ["pause", soundFiles.mew],
    ["play", soundFiles.mew, 0], ["pause", soundFiles.mew],
    ["play", soundFiles.stamp, 0], ["pause", soundFiles.stamp],
  ]);
});

test("missing media support, a broken sound or rejected playback never blocks the next action", async () => {
  const missing = createSoundPlayer();
  missing.setEnabled(true);
  missing.play("mew");
  const played = [];
  const player = createSoundPlayer((file) => ({
    error: file === soundFiles.paper,
    pause() {},
    play() {
      if (file === soundFiles.mew) return Promise.reject(new Error("blocked"));
      if (file === soundFiles.stamp) throw new Error("unsupported");
      played.push(file);
    },
  }));
  player.setEnabled(true);
  for (const cue of ["mew", "paper", "stamp", "shortBell"]) player.play(cue);
  await Promise.resolve();
  assert.deepEqual(played, [soundFiles.shortBell]);
});
