import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Battle, cell, squidPeriod } from "../app/td/game.ts";
import { clips, SoundPlayer } from "../app/td/sound.ts";

test("the effects file has a distinct, non-silent slice for every cue", () => {
  const wav = readFileSync(new URL("../public/defense/effects.wav", import.meta.url));
  assert.equal(wav.toString("ascii", 8, 12), "WAVE");
  assert.equal(wav.readUInt16LE(22), 1);
  assert.equal(wav.readUInt16LE(34), 16);
  const rate = wav.readUInt32LE(24);
  const samples = new Int16Array(wav.buffer, wav.byteOffset + 44, (wav.length - 44) / 2);
  let end = 0;
  for (const [cue, [start, length, volume]] of Object.entries(clips)) {
    assert.ok(start >= end && volume > 0 && volume < 1, cue);
    end = start + length;
    assert.ok(end * rate / 1000 <= samples.length);
    const clip = samples.subarray(start * rate / 1000, end * rate / 1000);
    assert.ok(clip.some(value => Math.abs(value) > 1000), cue);
  }
});

test("the arrow impact peaks as the animation reaches its target", () => {
  const wav = readFileSync(new URL("../public/defense/effects.wav", import.meta.url));
  const rate = wav.readUInt32LE(24);
  const [offset, duration] = clips.arrow;
  const samples = new Int16Array(wav.buffer, wav.byteOffset + 44 + offset * rate / 500, duration * rate / 1000);
  const peak = samples.reduce((best, value, i) => Math.abs(value) > Math.abs(samples[best]) ? i : best, 0);
  assert.ok(Math.abs(peak / rate - 0.11) < 0.01);
  assert.ok(samples.subarray(0, rate * 0.04).some(value => Math.abs(value) > 1000), "bowstring release");
});

test("menu music respects late loads, mute, re-entry and the shared volume control", async (t) => {
  const wav = readFileSync(new URL("../public/defense/orbit.wav", import.meta.url));
  assert.equal(wav.toString("ascii", 8, 12), "WAVE");
  assert.equal(wav.readUInt32LE(40), wav.length - 44);
  const requests = [];
  t.mock.method(globalThis, "fetch", async url => {
    requests.push(url);
    return new Response(wav);
  });
  const sources = [];
  const player = new SoundPlayer();
  player.context = {
    currentTime: 1,
    decodeAudioData: async bytes => bytes,
    createGain: () => ({ gain: { setTargetAtTime() {} }, connect: output => assert.equal(output, player.output) }),
    createBufferSource: () => ({
      connect: node => node,
      start() { sources.push(this); },
      stop(time) { this.stopTime = time; },
    }),
  };
  player.output = { gain: { setTargetAtTime() {} } };
  player.setMenu(true);
  assert.equal(requests.length, 0, "muted on arrival");
  player.setVolume(0.35);
  player.setMenu(false);
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(sources.length, 0, "starting a run cancels pending music");
  player.setMenu(true);
  player.setVolume(0.4);
  assert.equal(sources.length, 1);
  assert.equal(sources[0].loop, true);
  player.setVolume(0);
  assert.ok(sources[0].stopTime > player.context.currentTime);
  player.setVolume(0.35);
  assert.equal(sources.length, 2);
  player.setMenu(false);
  assert.ok(sources[1].stopTime > player.context.currentTime);
  assert.deepEqual(requests, ["/defense/orbit.wav"]);
});

test("each tower sounds when firing, shells explode on landing and failed upgrades stay quiet", () => {
  for (const [kind, cue] of ["arrow", "laser", "cannon", "beam", "freeze"].entries()) {
    const b = new Battle(0);
    const cues = [];
    b.setSound(name => cues.push(name));
    b.gold = 3000;
    const tower = b.build(kind, cell(14, 1));
    b.upgrade(tower, 1);
    assert.deepEqual(cues, ["build"]);
    b.start();
    b.mobs[0].freeze = 5;
    for (let i = 0; i < (kind === 4 ? 61 : 1); i++) b.step(1 / 60);
    assert.deepEqual(cues, ["build", cue]);
    if (kind === 2) {
      for (let i = 0; i < 60; i++) b.step(1 / 60);
      assert.equal(cues.at(-1), "blast");
    }
    tower.shots = 25;
    b.upgrade(tower, 1);
    assert.equal(cues.at(-1), "upgrade");
  }
});

test("boss sounds follow real spawns, dashes, fire and shields, including in Endless", () => {
  const b = new Battle(0, true);
  const cues = [];
  b.gold = 550;
  b.build(0, 0);
  b.build(0, 1);
  b.setSound(name => cues.push(name));
  b.wave = 79;
  b.start();
  assert.deepEqual(cues, ["squid", "rush", "giant", "dragon", "fire"]);
  const cannon = b.build(2, 0);
  b.hit(cannon, b.mobs[1], b.mobs[1].max * 0.4, 100);
  assert.equal(cues.at(-1), "shield");
  const squid = b.mobs[0];
  squid.sprintClock = squidPeriod - 0.01;
  cues.length = 0;
  b.fireShell(cannon, squid, 0, 0);
  assert.deepEqual(cues, []);
  b.step(1 / 60);
  assert.deepEqual(cues, ["rush"]);
  b.setPaused(true);
  b.step(1);
  assert.deepEqual(cues, ["rush"]);
});

test("the mixer limits volleys in real time, leaves room for bosses and stops on mute", () => {
  const starts = [];
  let stops = 0;
  const player = new SoundPlayer();
  // Substitute just the Web Audio nodes used by play().
  player.context = {
    currentTime: 0,
    state: "running",
    createGain: () => ({ gain: {}, connect() {} }),
    createBufferSource: () => ({
      playbackRate: {},
      connect: node => node,
      start: (_, offset) => starts.push(offset),
      stop: () => stops++,
    }),
  };
  player.output = { gain: { setTargetAtTime() {} } };
  player.buffer = {};
  player.setVolume(0.35);
  for (let i = 0; i < 100; i++) player.play("laser");
  assert.equal(starts.length, 1);
  player.context.currentTime = 0.16;
  for (const cue of ["laser", "cannon", "arrow", "beam", "blast", "burst", "dragon"]) player.play(cue);
  assert.equal(starts.length, 5);
  assert.equal(starts.at(-1), clips.dragon[0] / 1000);
  player.setVolume(0);
  player.play("giant");
  assert.equal(stops, 5);
  assert.equal(starts.length, 5);
});
