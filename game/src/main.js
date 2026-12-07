// Lantern Cup — the loop: read the keys, step the match sixty times a second, draw it.
// With ?shot=start|play|goal|end in the URL the page instead stages one screenshot scene
// and holds that single frame, which is how the entry's screenshots are taken.
import { PITCH, STEP, VIEW } from './config.js';
import { attachInput, createInput, endFrame, moveVector, wasPressed } from './input.js';
import { stepWorld } from './sim.js';
import { draw } from './render.js';
import { createAudio, playCheer, playClick, playKick, playWhistle, unlock } from './audio.js';
import { PHASE_END, PHASE_PLAY, PHASE_TITLE, attackGoal, createWorld, kickOff, playerById, restartMatch } from './world.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW.width;
canvas.height = VIEW.height;

const audio = createAudio();
const input = createInput();

/** Map a client point to the canvas's 1280x800 logical pixels. */
function toCanvas(clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((clientX - rect.left) / rect.width) * VIEW.width,
    y: ((clientY - rect.top) / rect.height) * VIEW.height,
  };
}
attachInput(input, toCanvas);

/** Fit the canvas to the window while keeping its 16:10 shape. */
function fitCanvas() {
  const scale = Math.min(window.innerWidth / VIEW.width, window.innerHeight / VIEW.height);
  canvas.style.width = `${Math.floor(VIEW.width * scale)}px`;
  canvas.style.height = `${Math.floor(VIEW.height * scale)}px`;
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seed = Number(params.get('seed') ?? '1') || 1;

/** Read-only handle for play-testing: the live match state, nothing more. */
window.__lantern = {
  get state() {
    return state;
  },
};

let state;
if (shotName !== null) {
  // A screenshot scene: stage it once and hold the frame.
  state = stageShot(shotName, seed);
  draw(ctx, state);
} else {
  state = createWorld(seed);
  startLoop();
}

/** The human's intent for the controlled player this frame, or null. */
function humanIntent() {
  const controlled = playerById(state, state.controlledId);
  if (!controlled || state.phase !== PHASE_PLAY || state.paused) return null;
  const mv = moveVector(input);
  const len = Math.hypot(mv.x, mv.y);
  const nx = len > 0 ? mv.x / len : 0;
  const ny = len > 0 ? mv.y / len : 0;
  const shoot = input.mouseClicked || wasPressed(input, 'Enter') || wasPressed(input, 'k');
  let shootX = input.mouseX;
  let shootY = input.mouseY;
  if (!input.mouseClicked && shoot) {
    const goal = attackGoal({ attack: controlled.team === 'home' ? 1 : -1 });
    shootX = goal.x;
    shootY = goal.y;
  }
  return {
    tx: controlled.x + nx * 60,
    ty: controlled.y + ny * 60,
    sprint: input.keys.has('Shift'),
    pass: wasPressed(input, ' '),
    shoot,
    shootX: Math.max(PITCH.x, Math.min(PITCH.x + PITCH.width, shootX)),
    shootY: Math.max(PITCH.y, Math.min(PITCH.y + PITCH.height, shootY)),
    tackle: wasPressed(input, 'j') || wasPressed(input, 'x'),
  };
}

/** Play the sounds for the events the last step raised, then clear them. */
function drainEvents() {
  for (const event of state.events) {
    if (event.type === 'kickoff') playWhistle(audio, false);
    else if (event.type === 'goal') playCheer(audio);
    else if (event.type === 'fulltime') playWhistle(audio, true);
    else if (event.type === 'shoot') playKick(audio);
    else if (event.type === 'pass') playClick(audio);
    else if (event.type === 'tackle') playClick(audio);
  }
  state.events.length = 0;
}

/** Menu keys: Enter starts, R restarts, P pauses, M mutes, Tab changes player. */
function menuKeys() {
  if (wasPressed(input, 'Enter') && state.phase === PHASE_TITLE) {
    unlock(audio);
    kickOff(state);
    // The kickoff key must not leak into the first play frame as a shot.
    endFrame(input);
    return;
  }
  if (input.mouseClicked && state.phase === PHASE_TITLE) {
    unlock(audio);
    kickOff(state);
    // The kickoff click must not leak into the first play frame as a shot.
    endFrame(input);
    return;
  }
  if (wasPressed(input, 'r') && state.phase === PHASE_END) {
    unlock(audio);
    restartMatch(state);
    endFrame(input);
    return;
  }
  if (wasPressed(input, 'p') && (state.phase === PHASE_PLAY || state.paused)) {
    state.paused = !state.paused;
  }
  if (wasPressed(input, 'm')) {
    audio.muted = !audio.muted;
    state.muted = audio.muted;
  }
  if (wasPressed(input, 'Tab')) {
    const outfield = state.players.filter((p) => p.team === 'home' && p.role !== 'GK');
    const at = outfield.findIndex((p) => p.id === state.controlledId);
    const next = outfield[(at + 1) % outfield.length];
    if (next) state.controlledId = next.id;
  }
}

function startLoop() {
  let last = performance.now();
  let acc = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    const elapsed = Math.min(250, now - last);
    last = now;
    unlock(audio);
    menuKeys();
    if (!state.paused) {
      acc += elapsed / 1000;
      let steps = 0;
      const human = humanIntent();
      while (acc >= STEP && steps < 5) {
        stepWorld(state, STEP, human);
        acc -= STEP;
        steps++;
      }
      if (steps === 5) acc = 0;
      drainEvents();
    }
    draw(ctx, state);
    endFrame(input);
  }
  requestAnimationFrame(frame);
}
