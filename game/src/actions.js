// What a player does with the ball: pass it to a teammate, shoot it at goal, or sprint
// on tired legs. Each action spends or respects stamina, so shaping a move costs something
// and chasing everything costs more.
import { BALL, PITCH, PLAYER } from './config.js';
import { attackGoal, dist, teamPlayers } from './world.js';

/** The speed a player runs at right now: sprinting, tired, or plain. */
export function runSpeed(player, sprinting) {
  if (player.stamina <= PLAYER.tiredAt) return PLAYER.tiredSpeed;
  return sprinting ? PLAYER.sprintSpeed : PLAYER.speed;
}

/** Spend or recover stamina for a step; sprinting drains, standing still recovers fastest. */
export function updateStamina(player, sprinting, moving, dt) {
  if (sprinting && moving && player.stamina > 0) {
    player.stamina = Math.max(0, player.stamina - PLAYER.sprintDrain * dt);
    player.sprinting = true;
  } else {
    player.sprinting = false;
    const rate = moving ? PLAYER.staminaRegen : PLAYER.idleRegen;
    player.stamina = Math.min(PLAYER.staminaMax, player.stamina + rate * dt);
  }
}

/** Pick the pass: the teammate best aligned with the passer's facing, ahead of the ball. */
export function choosePassTarget(state, passer) {
  const mates = teamPlayers(state, passer.team).filter((p) => p.id !== passer.id);
  let best = null;
  let bestScore = -Infinity;
  for (const mate of mates) {
    const dx = mate.x - passer.x;
    const dy = mate.y - passer.y;
    const d = Math.hypot(dx, dy) || 1;
    // Alignment with where the passer faces: a pass backwards is a last resort.
    const align = (dx * passer.face + dy * passer.faceY) / d;
    // Openness: how far the nearest opponent stands from the receiver.
    let nearestFoe = Infinity;
    for (const foe of teamPlayers(state, passer.team === 'home' ? 'away' : 'home')) {
      nearestFoe = Math.min(nearestFoe, dist(foe.x, foe.y, mate.x, mate.y));
    }
    // Forward progress matters: a pass up the pitch beats a square one.
    const team = passer.team === 'home' ? 1 : -1;
    const forward = ((mate.x - passer.x) * team) / PITCH.width;
    const score = align * 2 + Math.min(nearestFoe, 220) / 220 + forward * 1.2 - d / 1400;
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  return best;
}

/** Pass the ball to a teammate, leading them a little so the ball meets the run. */
export function passBall(state, passer) {
  const ball = state.ball;
  if (ball.owner !== passer.id) return false;
  const target = choosePassTarget(state, passer);
  if (!target) return false;
  const lead = 0.22;
  const tx = target.x + target.vx * lead;
  const ty = target.y + target.vy * lead;
  const dx = tx - ball.x;
  const dy = ty - ball.y;
  const d = Math.hypot(dx, dy) || 1;
  const speed = Math.min(BALL.passSpeedMax, BALL.passSpeed + d * 0.45);
  ball.owner = null;
  ball.lastTouch = passer.id;
  ball.intended = target.id;
  ball.vx = (dx / d) * speed;
  ball.vy = (dy / d) * speed;
  ball.z = 0;
  ball.vz = 0;
  passer.pickupCooldown = PLAYER.pickupCooldown;
  passer.passCooldown = 1.1;
  passer.face = dx / d;
  passer.faceY = dy / d;
  state.events.push({ type: 'pass', team: passer.team });
  return true;
}

/**
 * Shoot at a point (the mouse, or the goal's centre): the ball leaves fast and rising,
 * and the shooter pays a little stamina for the effort.
 */
export function shootBall(state, shooter, tx, ty) {
  const ball = state.ball;
  if (ball.owner !== shooter.id) return false;
  const dx = tx - ball.x;
  const dy = ty - ball.y;
  const d = Math.hypot(dx, dy) || 1;
  const goal = attackGoal({ attack: shooter.team === 'home' ? 1 : -1 });
  const goalDist = dist(ball.x, ball.y, goal.x, goal.y);
  const speed = Math.min(BALL.shotSpeedMax, BALL.shotSpeed + Math.max(0, 320 - goalDist) * 0.3);
  ball.owner = null;
  ball.lastTouch = shooter.id;
  ball.intended = null;
  shooter.shootCooldown = 2.0;
  ball.vx = (dx / d) * speed;
  ball.vy = (dy / d) * speed;
  ball.z = 2;
  ball.vz = BALL.shotRise;
  shooter.stamina = Math.max(0, shooter.stamina - 6);
  shooter.pickupCooldown = PLAYER.pickupCooldown;
  shooter.face = dx / d;
  shooter.faceY = dy / d;
  state.events.push({ type: 'shoot', team: shooter.team });
  return true;
}
