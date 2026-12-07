// One step of the match: decide what every player does, apply their passes, shots and
// tackles, move them, move the ball, and advance the clock. The render loop in main.js
// calls this sixty times a second; the screenshot scenes in shots.js call it directly.
// `human` is the human's intent for the controlled player, or null when the autopilot
// drives (screenshots) or no human is playing.
import { PLAYER } from './config.js';
import { afterGoal, ballOwner, playerById, updateClock } from './world.js';
import { decideIntents, switchControl } from './ai.js';
import { passBall, runSpeed, shootBall, updateStamina } from './actions.js';
import { carryBall, coolTackles, movePlayerToward, separatePlayers, stepBall, tryKeeperSave, tryPickup, tryTackle } from './physics.js';

/** Apply one player's intent for this step: actions first, then movement. */
function applyIntent(state, player, intent, dt) {
  const ball = state.ball;
  if (intent.pass && ball.owner === player.id) passBall(state, player);
  if (intent.shoot && ball.owner === player.id) shootBall(state, player, intent.shootX, intent.shootY);
  if (intent.tackle) tryTackle(state, player);
  const moving = Math.hypot(intent.tx - player.x, intent.ty - player.y) > 4;
  const sprinting = intent.sprint && player.stamina > 0;
  const speed = runSpeed(player, sprinting);
  // A carrier dribbles a touch slower than a free runner.
  const carrying = ball.owner === player.id;
  movePlayerToward(player, intent.tx, intent.ty, speed * (carrying ? PLAYER.dribbleFactor : 1), dt);
  updateStamina(player, sprinting, moving, dt);
}

/** Advance the world by `dt` seconds. */
export function stepWorld(state, dt, human) {
  state.tick += 1;
  // The goal banner holds the game: the crowd jumps, then the conceding team kicks off.
  if (state.phase === 'goal') {
    if (state.banner) {
      state.banner.secondsLeft -= dt;
      if (state.banner.secondsLeft <= 0) afterGoal(state);
    }
    state.excitement = Math.max(0.25, state.excitement - dt * 0.05);
    return;
  }
  if (state.phase !== 'play') return;
  // Kickoff freeze: everyone holds still for a beat after a goal.
  if (state.kickoffFreeze > 0) {
    state.kickoffFreeze -= dt;
    return;
  }
  state.controlHold = Math.max(0, state.controlHold - dt);
  const ownerBefore = state.ball.owner;
  const intents = decideIntents(state, human);
  for (const player of state.players) {
    const intent = intents.get(player.id);
    if (intent) applyIntent(state, player, intent, dt);
  }
  for (const player of state.players) {
    if (player.role === 'GK') tryKeeperSave(state, player);
  }
  carryBall(state);
  stepBall(state, dt);
  // A goal ends the move at once: nobody picks the ball up during the banner.
  if (state.phase !== 'play') return;
  tryPickup(state, dt);
  separatePlayers(state.players);
  coolTackles(state, dt);
  for (const player of state.players) player.passCooldown = Math.max(0, player.passCooldown - dt);
  for (const player of state.players) player.shootCooldown = Math.max(0, player.shootCooldown - dt);
  if (state.ball.owner !== ownerBefore) state.ball.ownerSinceTick = state.tick;
  switchControl(state);
  updateClock(state, dt);
  state.excitement = Math.max(0.25, state.excitement - dt * 0.06);
}
