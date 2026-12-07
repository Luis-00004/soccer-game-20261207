// Everything the eye sees: the floodlit stands and their crowd, the striped pitch and its
// markings, the goals and nets, the two teams, the ball with its shadow, the scoreboard
// and clock, and the title, goal and full-time screens. All drawing is canvas 2D with
// system fonts — no images, no network.
import { BALL, COLORS, PITCH, PLAYER, VIEW } from './config.js';
import { clockText } from './world.js';

/** A rounded rectangle path, for panels. */
function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawStands(ctx, state) {
  ctx.fillStyle = COLORS.stands;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // Floodlight glow from the four corners.
  for (const [gx, gy] of [[120, 40], [1160, 40], [120, 760], [1160, 760]]) {
    const glow = ctx.createRadialGradient(gx, gy, 10, gx, gy, 320);
    glow.addColorStop(0, 'rgba(255,244,200,0.20)');
    glow.addColorStop(1, 'rgba(255,244,200,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  }
  // The crowd: dots that bob with the match, and jump when a goal goes in.
  for (const dot of state.crowd) {
    const jump = state.excitement * Math.abs(Math.sin(state.tick * 0.35 + dot.phase)) * 7;
    const bob = Math.sin(state.tick * 0.06 + dot.phase) * 1.2;
    ctx.fillStyle = dot.color;
    ctx.globalAlpha = 0.92;
    ctx.beginPath();
    ctx.arc(dot.x, dot.y - jump - bob, dot.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Stand edges around the pitch.
  ctx.strokeStyle = COLORS.standEdge;
  ctx.lineWidth = 4;
  ctx.strokeRect(PITCH.x - 26, PITCH.y - 26, PITCH.width + 52, PITCH.height + 52);
}

function drawPitch(ctx) {
  const stripes = 10;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? COLORS.stripeA : COLORS.stripeB;
    ctx.fillRect(PITCH.x + (i * PITCH.width) / stripes, PITCH.y, PITCH.width / stripes + 1, PITCH.height);
  }
  ctx.strokeStyle = COLORS.line;
  ctx.lineWidth = 3;
  ctx.strokeRect(PITCH.x, PITCH.y, PITCH.width, PITCH.height);
  // Halfway line and centre circle.
  ctx.beginPath();
  ctx.moveTo(PITCH.x + PITCH.width / 2, PITCH.y);
  ctx.lineTo(PITCH.x + PITCH.width / 2, PITCH.y + PITCH.height);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(PITCH.x + PITCH.width / 2, PITCH.y + PITCH.height / 2, 74, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = COLORS.line;
  ctx.beginPath();
  ctx.arc(PITCH.x + PITCH.width / 2, PITCH.y + PITCH.height / 2, 4, 0, Math.PI * 2);
  ctx.fill();
  // Penalty boxes, goal areas and arcs, both ends.
  for (const side of [0, 1]) {
    const x0 = side === 0 ? PITCH.x : PITCH.x + PITCH.width;
    const dir = side === 0 ? 1 : -1;
    ctx.strokeRect(Math.min(x0, x0 + dir * 150), PITCH.y + PITCH.height / 2 - 150, 150, 300);
    ctx.strokeRect(Math.min(x0, x0 + dir * 64), PITCH.y + PITCH.height / 2 - 100, 64, 200);
    ctx.beginPath();
    ctx.arc(x0 + dir * 150, PITCH.y + PITCH.height / 2, 92, side === 0 ? -Math.PI / 3 : Math.PI - Math.PI / 3, side === 0 ? Math.PI / 3 : Math.PI + Math.PI / 3);
    ctx.stroke();
    // Corner arcs.
    for (const cy of [PITCH.y, PITCH.y + PITCH.height]) {
      ctx.beginPath();
      ctx.arc(x0, cy, 18, side === 0 ? (cy === PITCH.y ? 0 : -Math.PI / 2) : (cy === PITCH.y ? Math.PI / 2 : Math.PI), side === 0 ? (cy === PITCH.y ? Math.PI / 2 : 0) : (cy === PITCH.y ? Math.PI : Math.PI / 2));
      ctx.stroke();
    }
  }
}

function drawGoal(ctx, side) {
  const x0 = side === 0 ? PITCH.x : PITCH.x + PITCH.width;
  const dir = side === 0 ? -1 : 1;
  const top = PITCH.y + PITCH.height / 2 - PITCH.goalMouth / 2;
  const depth = PITCH.goalDepth;
  // Net: a pale box behind the line with a grid.
  ctx.fillStyle = 'rgba(255,255,255,0.10)';
  ctx.fillRect(Math.min(x0, x0 + dir * depth), top, depth, PITCH.goalMouth);
  ctx.strokeStyle = COLORS.net;
  ctx.lineWidth = 1;
  for (let i = 0; i <= 4; i++) {
    const gx = x0 + (dir * depth * i) / 4;
    ctx.beginPath();
    ctx.moveTo(gx, top);
    ctx.lineTo(gx, top + PITCH.goalMouth);
    ctx.stroke();
  }
  for (let i = 0; i <= 5; i++) {
    const gy = top + (PITCH.goalMouth * i) / 5;
    ctx.beginPath();
    ctx.moveTo(x0, gy);
    ctx.lineTo(x0 + dir * depth, gy);
    ctx.stroke();
  }
  // Posts and crossbar, bright white.
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(x0, top);
  ctx.lineTo(x0 + dir * depth, top);
  ctx.lineTo(x0 + dir * depth, top + PITCH.goalMouth);
  ctx.lineTo(x0, top + PITCH.goalMouth);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(x0, top, 5, 0, Math.PI * 2);
  ctx.arc(x0, top + PITCH.goalMouth, 5, 0, Math.PI * 2);
  ctx.fill();
}

function drawPlayers(ctx, state) {
  const sorted = [...state.players].sort((a, b) => a.y - b.y);
  for (const p of sorted) {
    const shirt = p.team === 'home' ? '#ff7a1a' : '#17b6c9';
    const dark = p.team === 'home' ? '#c85a08' : '#0d7f8f';
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.30)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + PLAYER.radius - 2, PLAYER.radius, PLAYER.radius * 0.45, 0, 0, Math.PI * 2);
    ctx.fill();
    // Body.
    ctx.fillStyle = shirt;
    ctx.beginPath();
    ctx.arc(p.x, p.y, PLAYER.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = dark;
    ctx.stroke();
    // Facing tick.
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(p.x + p.face * (PLAYER.radius + 5), p.y + p.faceY * (PLAYER.radius + 5));
    ctx.stroke();
    // Number.
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(p.number), p.x, p.y + 0.5);
    // The controlled player: a white ring and a marker above.
    if (p.id === state.controlledId) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(p.x, p.y, PLAYER.radius + 5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#ffd166';
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - PLAYER.radius - 16);
      ctx.lineTo(p.x - 6, p.y - PLAYER.radius - 7);
      ctx.lineTo(p.x + 6, p.y - PLAYER.radius - 7);
      ctx.closePath();
      ctx.fill();
      // Tired legs show: a faint red ring when stamina is low.
      if (p.stamina <= 22) {
        ctx.strokeStyle = 'rgba(230,57,70,0.9)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(p.x, p.y, PLAYER.radius + 9, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
  }
}

function drawBall(ctx, state) {
  const ball = state.ball;
  const speed = Math.hypot(ball.vx, ball.vy);
  // Motion streak when the ball flies.
  if (speed > 380) {
    const len = Math.min(46, speed * 0.06);
    const nx = ball.vx / speed;
    const ny = ball.vy / speed;
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(ball.x - nx * len, ball.y - ny * len);
    ctx.lineTo(ball.x, ball.y);
    ctx.stroke();
  }
  // Shadow stays on the grass; the ball itself rises with z.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(ball.x, ball.y + 3, 9, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  const by = ball.y - ball.z * 0.9;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(ball.x, by, BALL.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#20242e';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#20242e';
  ctx.beginPath();
  ctx.arc(ball.x - 2, by - 1, 2, 0, Math.PI * 2);
  ctx.arc(ball.x + 3, by + 2, 1.4, 0, Math.PI * 2);
  ctx.arc(ball.x + 1, by - 3.5, 1.2, 0, Math.PI * 2);
  ctx.fill();
}

function drawScoreboard(ctx, state) {
  const w = 420;
  const x = (VIEW.width - w) / 2;
  const y = 14;
  ctx.fillStyle = 'rgba(10,16,30,0.88)';
  roundRect(ctx, x, y, w, 66, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1;
  roundRect(ctx, x, y, w, 66, 10);
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.fillText('L A N T E R N   C U P  ·  F I N A L', VIEW.width / 2, y + 13);
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillStyle = '#ff7a1a';
  ctx.fillText('EMB', VIEW.width / 2 - 132, y + 42);
  ctx.fillStyle = '#f4f1de';
  ctx.fillText(`${state.scoreHome} – ${state.scoreAway}`, VIEW.width / 2, y + 42);
  ctx.fillStyle = '#17b6c9';
  ctx.fillText('TID', VIEW.width / 2 + 132, y + 42);
  ctx.fillStyle = '#9fb2c8';
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.fillText(clockText(state), VIEW.width / 2 + 178, y + 42);
}

function drawHints(ctx, state) {
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = 'rgba(244,241,222,0.75)';
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillText('WASD / arrows — move    SPACE — pass    CLICK / ENTER — shoot    J — tackle    SHIFT — sprint    P — pause    M — mute', 24, VIEW.height - 16);
  // Stamina of the controlled player.
  const controlled = state.players.find((p) => p.id === state.controlledId);
  if (controlled) {
    const bw = 170;
    const bx = VIEW.width - bw - 24;
    const by = VIEW.height - 30;
    ctx.fillStyle = 'rgba(10,16,30,0.8)';
    roundRect(ctx, bx - 8, by - 16, bw + 16, 34, 8);
    ctx.fill();
    ctx.fillStyle = '#9fb2c8';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.fillText(`STAMINA · #${controlled.number}`, bx, by - 2);
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.fillRect(bx, by + 2, bw, 8);
    const frac = controlled.stamina / 100;
    ctx.fillStyle = frac > 0.5 ? '#51cf66' : frac > 0.22 ? '#ffd166' : '#e63946';
    ctx.fillRect(bx, by + 2, bw * frac, 8);
  }
}

function drawGoalBanner(ctx, state) {
  const banner = state.banner;
  if (!banner) return;
  const pulse = 1 + 0.06 * Math.sin(state.tick * 0.5);
  ctx.save();
  ctx.translate(VIEW.width / 2, 330);
  ctx.scale(pulse, pulse);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 92px system-ui, sans-serif';
  ctx.fillStyle = banner.team === 'home' ? '#ff7a1a' : '#17b6c9';
  ctx.strokeStyle = 'rgba(0,0,0,0.55)';
  ctx.lineWidth = 10;
  ctx.strokeText('GOAL!', 0, 0);
  ctx.fillText('GOAL!', 0, 0);
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillStyle = '#f4f1de';
  const name = banner.team === 'home' ? 'Ember FC' : 'Tide FC';
  ctx.fillText(`${name} score — ${state.scoreHome}–${state.scoreAway}`, 0, 66);
  ctx.restore();
}

function drawTitle(ctx, state) {
  ctx.fillStyle = 'rgba(8,12,24,0.66)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 84px system-ui, sans-serif';
  ctx.fillText('LANTERN CUP', VIEW.width / 2, 250);
  ctx.fillStyle = '#f4f1de';
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillText('Ember FC  vs  Tide FC', VIEW.width / 2, 322);
  ctx.fillStyle = '#9fb2c8';
  ctx.font = '19px system-ui, sans-serif';
  ctx.fillText('Five-a-side street soccer under the lights — two minutes, one winner.', VIEW.width / 2, 362);
  ctx.fillStyle = '#f4f1de';
  ctx.font = '17px system-ui, sans-serif';
  ctx.fillText('WASD / arrows — move      SPACE — pass      CLICK / ENTER — shoot', VIEW.width / 2, 430);
  ctx.fillText('J — tackle      SHIFT — sprint (watch your stamina)', VIEW.width / 2, 458);
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText('Press ENTER to kick off', VIEW.width / 2, 530);
}

function drawEnd(ctx, state) {
  ctx.fillStyle = 'rgba(8,12,24,0.66)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.fillText('FULL TIME', VIEW.width / 2, 300);
  ctx.fillStyle = '#f4f1de';
  ctx.font = 'bold 44px system-ui, sans-serif';
  ctx.fillText(state.result, VIEW.width / 2, 372);
  ctx.fillStyle = '#9fb2c8';
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillText(`Ember FC ${state.scoreHome} – ${state.scoreAway} Tide FC`, VIEW.width / 2, 424);
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText('Press R to play again', VIEW.width / 2, 490);
}

function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(8,12,24,0.6)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#f4f1de';
  ctx.font = 'bold 52px system-ui, sans-serif';
  ctx.fillText('PAUSED', VIEW.width / 2, VIEW.height / 2);
  ctx.font = '19px system-ui, sans-serif';
  ctx.fillStyle = '#9fb2c8';
  ctx.fillText('Press P to resume', VIEW.width / 2, VIEW.height / 2 + 48);
}

/** Draw the whole frame for the current state. */
export function draw(ctx, state) {
  ctx.clearRect(0, 0, VIEW.width, VIEW.height);
  drawStands(ctx, state);
  drawPitch(ctx);
  drawGoal(ctx, 0);
  drawGoal(ctx, 1);
  drawPlayers(ctx, state);
  drawBall(ctx, state);
  drawScoreboard(ctx, state);
  drawHints(ctx, state);
  if (state.phase === 'goal') drawGoalBanner(ctx, state);
  if (state.kickoffFreeze > 0 && state.phase === 'play') {
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(244,241,222,0.9)';
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillText('KICK-OFF', VIEW.width / 2, 190);
  }
  if (state.phase === 'title') drawTitle(ctx, state);
  if (state.phase === 'end') drawEnd(ctx, state);
  if (state.paused) drawPaused(ctx);
}
