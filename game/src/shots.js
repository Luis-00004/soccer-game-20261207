// The screenshot scenes behind ?shot=start|play|goal|end. Each one plays the real rules
// forward from a fresh world for a fixed stretch, steered by the autopilot, so the frame
// is what a short game really looks like — and the same seed always gives the same frame.
// The query also takes &seed=N; the default seed is 1.
import { MATCH, STEP } from './config.js';
import { autopilotIntent } from './ai.js';
import { stepWorld } from './sim.js';
import { PHASE_END, PHASE_GOAL, PHASE_PLAY, PHASE_TITLE, createWorld } from './world.js';

const PLAY_SECONDS = 26;
const GOAL_LIMIT_SECONDS = 110;
const END_LIMIT_SECONDS = 420;

/** Step the world once with the autopilot driving the controlled player. */
function autopilotStep(state) {
  stepWorld(state, STEP, autopilotIntent(state));
}

/**
 * Set `state` to the named scene and return the screen to draw over it:
 * start (title over kickoff), play (mid-match), goal (the GOAL banner) or end (full time).
 * Any other name is start.
 */
export function stageShot(name, seed) {
  const state = createWorld(seed);
  if (name !== 'play' && name !== 'goal' && name !== 'end') {
    // The cover: kickoff formation under the title. A couple of steps in so the players
    // have settled, but the ball is still on the centre spot.
    for (let i = 0; i < 2 / STEP; i++) autopilotStep(state);
    state.phase = PHASE_TITLE;
    return state;
  }
  state.phase = PHASE_PLAY;
  state.events.push({ type: 'kickoff' });
  if (name === 'play') {
    let played = 0;
    let guard = 0;
    while (played < PLAY_SECONDS && guard < 60 / STEP) {
      autopilotStep(state);
      guard++;
      if (state.phase === PHASE_PLAY) played += STEP;
      if (state.phase === PHASE_END) break;
    }
    return state;
  }
  if (name === 'goal') {
    let guard = 0;
    while (state.phase !== PHASE_GOAL && guard < GOAL_LIMIT_SECONDS / STEP) {
      autopilotStep(state);
      guard++;
    }
    // A few frames into the banner so it reads at full size.
    if (state.phase === PHASE_GOAL) {
      for (let i = 0; i < 0.5 / STEP; i++) autopilotStep(state);
    }
    return state;
  }
  // end: play to the final whistle.
  let guard = 0;
  while (state.phase !== PHASE_END && guard < END_LIMIT_SECONDS / STEP) {
    autopilotStep(state);
    guard++;
  }
  return state;
}
