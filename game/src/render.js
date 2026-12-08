// Street Strikers — all drawing: pitch, crowd, players, ball, HUD, overlays.
// One clear job: turn match state into pixels on the canvas.

import { VIEW_W, VIEW_H, PITCH, TEAMS, PLAYER, BALL } from './config.js';
import { PHASE } from './match.js';

let crowdDots = null;

function buildCrowd() {
  // Deterministic crowd: seeded dots around the stands so every frame matches.
  let seed = 1234567;
  const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
  const dots = [];
  const colors = ['#ffd23e', '#ffffff', '#ff8a5c', '#7ec8ff', '#ff5c8a', '#9dff6e', '#e8e8e8'];
  for (let i = 0; i < 900; i++) {
    const side = Math.floor(rnd() * 4); // 0 top, 1 bottom, 2 left, 3 right
    let x, y;
    if (side === 0) { x = 20 + rnd() * (VIEW_W - 40); y = 8 + rnd() * 46; }
    else if (side === 1) { x = 20 + rnd() * (VIEW_W - 40); y = VIEW_H - 54 + rnd() * 46; }
    else if (side === 2) { x = 8 + rnd() * 34; y = 90 + rnd() * 540; }
    else { x = VIEW_W - 42 + rnd() * 34; y = 90 + rnd() * 540; }
    dots.push({ x, y, c: colors[Math.floor(rnd() * colors.length)], r: 2.2 + rnd() * 2.4, ph: rnd() * Math.PI * 2 });
  }
  return dots;
}

function drawCrowd(ctx, t, excite) {
  if (!crowdDots) crowdDots = buildCrowd();
  ctx.fillStyle = '#123524';
  ctx.fillRect(0, 0, VIEW_W, 88);
  ctx.fillRect(0, VIEW_H - 56, VIEW_W, 56);
  ctx.fillRect(0, 88, 56, VIEW_H - 144);
  ctx.fillRect(VIEW_W - 56, 88, 56, VIEW_H - 144);
  for (const d of crowdDots) {
    const jump = excite > 0 ? Math.abs(Math.sin(t * 9 + d.ph)) * 7 * excite : Math.sin(t * 2 + d.ph) * 1.2;
    ctx.fillStyle = d.c;
    ctx.beginPath();
    ctx.arc(d.x, d.y - jump, d.r, 0, Math.PI * 2);
    ctx.fill();
  }
  // Stand banners: keep clear of the centred scoreboard pill.
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('★ STREET STRIKERS ★', 220, 38);
  ctx.fillText('★ 5-A-SIDE ★', VIEW_W - 220, 38);
  ctx.fillStyle = '#ffffff';
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillText('EMBER FC  •  TIDE FC', VIEW_W / 2, VIEW_H - 14);
}

function drawPitch(ctx) {
  const { left, right, top, bottom } = PITCH;
  // Mowing stripes.
  const stripeW = (right - left) / 12;
  for (let i = 0; i < 12; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#1f8a3d' : '#1b7a35';
    ctx.fillRect(left + i * stripeW, top, stripeW + 1, bottom - top);
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 3;
  // Boundary.
  ctx.strokeRect(left, top, right - left, bottom - top);
  // Halfway line and centre circle.
  const cx = (left + right) / 2, cy = (top + bottom) / 2;
  ctx.beginPath(); ctx.moveTo(cx, top); ctx.lineTo(cx, bottom); ctx.stroke();
  ctx.beginPath(); ctx.arc(cx, cy, 78, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(cx, cy, 4, 0, Math.PI * 2); ctx.fill();
  // Penalty boxes and arcs, both ends.
  for (const side of [0, 1]) {
    const gx = side === 0 ? left : right;
    const dir = side === 0 ? 1 : -1;
    ctx.strokeRect(side === 0 ? left : right - 150, top + 130, 150, bottom - top - 260);
    ctx.strokeRect(side === 0 ? left : right - 62, PITCH.goalTop - 34, 62, PITCH.goalBottom - PITCH.goalTop + 68);
    ctx.beginPath();
    ctx.arc(gx + dir * 150, cy, 62, side === 0 ? -Math.PI / 3 : Math.PI * 2 / 3, side === 0 ? Math.PI / 3 : Math.PI * 4 / 3);
    ctx.stroke();
    // Penalty spot.
    ctx.beginPath(); ctx.arc(gx + dir * 104, cy, 4, 0, Math.PI * 2); ctx.fill();
    // Corner arcs.
    for (const cy2 of [top, bottom]) {
      ctx.beginPath();
      ctx.arc(gx, cy2, 14, side === 0 ? (cy2 === top ? 0 : -Math.PI / 2) : (cy2 === top ? Math.PI / 2 : Math.PI), side === 0 ? (cy2 === top ? Math.PI / 2 : 0) : (cy2 === top ? Math.PI : Math.PI * 3 / 2));
      ctx.stroke();
    }
  }
}

function drawGoal(ctx, side) {
  const { left, right, goalTop, goalBottom, goalDepth } = PITCH;
  const gx = side === 'left' ? left : right;
  const dir = side === 'left' ? -1 : 1;
  // Net.
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.fillRect(Math.min(gx, gx + dir * goalDepth), goalTop, goalDepth, goalBottom - goalTop);
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 1;
  for (let y = goalTop; y <= goalBottom; y += 12) {
    ctx.beginPath(); ctx.moveTo(gx, y); ctx.lineTo(gx + dir * goalDepth, y); ctx.stroke();
  }
  for (let x = 0; x <= goalDepth; x += 12) {
    ctx.beginPath(); ctx.moveTo(gx + dir * x, goalTop); ctx.lineTo(gx + dir * x, goalBottom); ctx.stroke();
  }
  // Posts and crossbar.
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(gx, goalTop); ctx.lineTo(gx, goalBottom); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(gx, goalTop); ctx.lineTo(gx + dir * goalDepth, goalTop); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(gx, goalBottom); ctx.lineTo(gx + dir * goalDepth, goalBottom); ctx.stroke();
}

function drawPlayer(ctx, p, isControlled, t) {
  const team = TEAMS[p.team];
  const r = PLAYER.radius;
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath(); ctx.ellipse(p.x, p.y + r * 0.85, r * 0.95, r * 0.4, 0, 0, Math.PI * 2); ctx.fill();
  // Controlled-player ring.
  if (isControlled) {
    ctx.strokeStyle = '#ffd23e';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(p.x, p.y, r + 6 + Math.sin(t * 6) * 1.5, 0, Math.PI * 2); ctx.stroke();
  }
  // Body: shirt circle, head, direction tick.
  ctx.fillStyle = team.shirt;
  ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.fill();
  ctx.lineWidth = 2; ctx.strokeStyle = team.trim;
  ctx.stroke();
  ctx.fillStyle = team.skin;
  ctx.beginPath(); ctx.arc(p.x, p.y - 3, 6.5, 0, Math.PI * 2); ctx.fill();
  // Facing tick.
  ctx.strokeStyle = team.trim; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x + p.faceX * (r + 5), p.y + p.faceY * (r + 5)); ctx.stroke();
  // Shirt number.
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(String(p.idx + 1), p.x, p.y + 7);
  // Stamina bar under the controlled player.
  if (isControlled) {
    const w = 44, h = 5;
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(p.x - w / 2, p.y + r + 8, w, h);
    ctx.fillStyle = p.stamina > 30 ? '#ffd23e' : '#ff5c5c';
    ctx.fillRect(p.x - w / 2, p.y + r + 8, w * (p.stamina / 100), h);
  }
  // Keeper gloves.
  if (p.role === 'GK') {
    ctx.fillStyle = '#ffd23e';
    ctx.beginPath(); ctx.arc(p.x - 10, p.y + 4, 3.5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(p.x + 10, p.y + 4, 3.5, 0, Math.PI * 2); ctx.fill();
  }
}

function drawBall(ctx, ball) {
  const lift = ball.z;
  const x = ball.x, y = ball.y - lift;
  // Shadow shrinks as the ball rises.
  const sh = Math.max(0.3, 1 - lift / 160);
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath(); ctx.ellipse(ball.x, ball.y + BALL.radius * 0.8, BALL.radius * sh, BALL.radius * 0.45 * sh, 0, 0, Math.PI * 2); ctx.fill();
  // Ball: white with black patches.
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(x, y, BALL.radius, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#222222'; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.fillStyle = '#222222';
  ctx.beginPath(); ctx.arc(x - 2, y - 2, 3, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(x + 4, y + 3, 2, 0, Math.PI * 2); ctx.fill();
  // Speed trail.
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > 300) {
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x - (ball.vx / speed) * 26, y - (ball.vy / speed) * 26);
    ctx.stroke();
  }
}

function drawHud(ctx, m) {
  const cx = VIEW_W / 2;
  // Scoreboard pill.
  ctx.fillStyle = 'rgba(8,20,12,0.88)';
  roundRect(ctx, cx - 260, 8, 520, 56, 12); ctx.fill();
  ctx.strokeStyle = '#ffd23e'; ctx.lineWidth = 2;
  roundRect(ctx, cx - 260, 8, 520, 56, 12); ctx.stroke();
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = TEAMS.home.shirt;
  ctx.fillRect(cx - 246, 18, 26, 18);
  ctx.fillStyle = TEAMS.away.shirt;
  ctx.fillRect(cx + 220, 18, 26, 18);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText('EMBER FC', cx - 150, 28);
  ctx.fillText('TIDE FC', cx + 150, 28);
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillText(m.scoreLine(), cx, 30);
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.fillText(m.clockText(), cx, 52);
  // Controls hint, bottom-left.
  ctx.fillStyle = 'rgba(8,20,12,0.72)';
  roundRect(ctx, 62, VIEW_H - 48, 430, 30, 8); ctx.fill();
  ctx.fillStyle = '#e8e8e8';
  ctx.font = '13px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('WASD / Arrows move  •  SPACE shoot  •  X pass  •  SHIFT sprint  •  P pause  •  M mute', 72, VIEW_H - 32);
  // Goal flash banner, kept clear of the centre message above it.
  if (m.goalFlash > 0) {
    ctx.globalAlpha = Math.min(1, m.goalFlash);
    ctx.fillStyle = '#ffd23e';
    ctx.font = 'bold 56px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('GOAL!', cx, 250);
    ctx.globalAlpha = 1;
  }
  // Centre message (kickoff / goal).
  if (m.messageT > 0 && m.message) {
    ctx.globalAlpha = Math.min(1, m.messageT);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 40px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.shadowColor = 'rgba(0,0,0,0.7)'; ctx.shadowBlur = 12;
    ctx.fillText(m.message, cx, 150);
    ctx.shadowBlur = 0;
    ctx.globalAlpha = 1;
  }
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawOverlay(ctx, title, lines, accent) {
  ctx.fillStyle = 'rgba(6,16,10,0.72)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const cx = VIEW_W / 2;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = accent || '#ffd23e';
  ctx.font = 'bold 58px system-ui, sans-serif';
  ctx.fillText(title, cx, 250);
  ctx.fillStyle = '#ffffff';
  ctx.font = '22px system-ui, sans-serif';
  lines.forEach((line, i) => ctx.fillText(line, cx, 320 + i * 38));
}

export function render(ctx, m, t) {
  ctx.clearRect(0, 0, VIEW_W, VIEW_H);
  drawCrowd(ctx, t, m.crowdExcite);
  drawPitch(ctx);
  drawGoal(ctx, 'left');
  drawGoal(ctx, 'right');
  // Draw order: players sorted by y so nearer ones overlap.
  const sorted = [...m.players].sort((a, b) => a.y - b.y);
  for (const p of sorted) drawPlayer(ctx, p, p === m.controlled && m.phase === PHASE.PLAY, t);
  drawBall(ctx, m.ball);
  drawHud(ctx, m);

  if (m.phase === PHASE.MENU) {
    drawOverlay(ctx, 'STREET STRIKERS', [
      '5-a-side street soccer — you are EMBER FC (red).',
      'Outscore TIDE FC (blue) before the 2:00 clock runs out.',
      'WASD / Arrows to move  •  SPACE to shoot  •  X to pass  •  SHIFT to sprint',
      'Press ENTER or click to kick off!',
    ], '#ffd23e');
  } else if (m.phase === PHASE.PAUSED) {
    drawOverlay(ctx, 'PAUSED', ['Press P to resume.', 'Press R to restart the match.'], '#ffffff');
  } else if (m.phase === PHASE.FULLTIME) {
    const win = m.scoreHome > m.scoreAway;
    drawOverlay(ctx, 'FULL TIME', [
      `EMBER FC ${m.scoreHome}  —  ${m.scoreAway} TIDE FC`,
      m.winnerText(),
      `Shots taken: ${m.shotLog.length}`,
      'Press R to play again.',
    ], win ? '#ffd23e' : '#ffffff');
  }
}
