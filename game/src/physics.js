// Street Strikers — ball and player physics.
// One clear job: move the ball and the players, resolve contact, spot goals.

import { PITCH, BALL, PLAYER } from './config.js';

export function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
export function dist(ax, ay, bx, by) { return Math.hypot(ax - bx, ay - by); }

export function makeBall() {
  return { x: (PITCH.left + PITCH.right) / 2, y: (PITCH.top + PITCH.bottom) / 2, vx: 0, vy: 0, z: 0, vz: 0, owner: null, lastTouch: null };
}

export function kickBall(ball, fromX, fromY, tx, ty, power, lift) {
  const dx = tx - fromX, dy = ty - fromY;
  const d = Math.hypot(dx, dy) || 1;
  const p = Math.min(power, BALL.maxSpeed);
  ball.vx = (dx / d) * p;
  ball.vy = (dy / d) * p;
  ball.vz = lift || 0;
  ball.owner = null;
}

// Step the ball one frame. Returns 'home' | 'away' | null when a goal is scored.
export function stepBall(ball, dt, onBounce) {
  const damp = Math.pow(BALL.friction, dt * 60);
  ball.vx *= damp; ball.vy *= damp;
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;

  // Ball height: a shot rises and falls back (simple gravity arc).
  if (ball.z > 0 || ball.vz !== 0) {
    ball.z += ball.vz * dt;
    ball.vz -= 520 * dt;
    if (ball.z <= 0) { ball.z = 0; ball.vz = 0; if (onBounce) onBounce(); }
  }
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed < BALL.stopSpeed) { ball.vx = 0; ball.vy = 0; }

  const inMouth = ball.y > PITCH.goalTop && ball.y < PITCH.goalBottom;
  // Goals: ball crosses the line inside the mouth.
  if (ball.x - BALL.radius <= PITCH.left && inMouth) return 'away';
  if (ball.x + BALL.radius >= PITCH.right && inMouth) return 'home';
  // Walls: bounce off the touchlines and the goal line outside the mouth.
  if (ball.x < PITCH.left + BALL.radius) {
    if (inMouth) { ball.x = PITCH.left + BALL.radius; }
    else { ball.x = PITCH.left + BALL.radius; ball.vx = Math.abs(ball.vx) * 0.55; if (onBounce) onBounce(); }
  }
  if (ball.x > PITCH.right - BALL.radius) {
    if (inMouth) { ball.x = PITCH.right - BALL.radius; }
    else { ball.x = PITCH.right - BALL.radius; ball.vx = -Math.abs(ball.vx) * 0.55; if (onBounce) onBounce(); }
  }
  if (ball.y < PITCH.top + BALL.radius) { ball.y = PITCH.top + BALL.radius; ball.vy = Math.abs(ball.vy) * 0.55; if (onBounce) onBounce(); }
  if (ball.y > PITCH.bottom - BALL.radius) { ball.y = PITCH.bottom - BALL.radius; ball.vy = -Math.abs(ball.vy) * 0.55; if (onBounce) onBounce(); }
  return null;
}

// A loose ball touching a player is trapped: the player owns it.
export function tryTrap(ball, player) {
  if (ball.owner) return false;
  if (ball.z > 26) return false;
  if (dist(ball.x, ball.y, player.x, player.y) < PLAYER.trapRadius) {
    ball.owner = player;
    ball.vx = 0; ball.vy = 0; ball.vz = 0; ball.z = 0;
    return true;
  }
  return false;
}

// The owner dribbles: the ball sits a step ahead of the player's facing.
export function dribbleBall(ball, player) {
  const fx = player.faceX, fy = player.faceY;
  ball.x = player.x + fx * (PLAYER.radius + BALL.radius + 2);
  ball.y = player.y + fy * (PLAYER.radius + BALL.radius + 2);
  ball.z = 0;
}

export function movePlayer(player, dx, dy, dt, sprinting) {
  const len = Math.hypot(dx, dy);
  if (len > 0.01) {
    const nx = dx / len, ny = dy / len;
    const speed = (sprinting ? PLAYER.sprintSpeed : PLAYER.walkSpeed) * player.speedMul;
    player.x += nx * speed * dt;
    player.y += ny * speed * dt;
    player.faceX = nx; player.faceY = ny;
    player.moving = true;
  } else {
    player.moving = false;
  }
  // Keep players on the pitch (keepers may step a little into the goal).
  const m = PLAYER.radius;
  player.x = clamp(player.x, PITCH.left - 6 + m * 0.4, PITCH.right + 6 - m * 0.4);
  player.y = clamp(player.y, PITCH.top + m, PITCH.bottom - m);
}

// Soft separation so players never stack on one spot.
// The ball carrier holds their ground: a defender cannot shove them around,
// they have to win the ball with a tackle instead.
export function separatePlayers(players, ballOwner) {
  for (let i = 0; i < players.length; i++) {
    for (let j = i + 1; j < players.length; j++) {
      const a = players[i], b = players[j];
      const d = dist(a.x, a.y, b.x, b.y);
      const min = PLAYER.radius * 2 - 2;
      if (d > 0.01 && d < min) {
        const push = (min - d) / 2;
        const nx = (b.x - a.x) / d, ny = (b.y - a.y) / d;
        if (a === ballOwner) { b.x += nx * push * 2; b.y += ny * push * 2; }
        else if (b === ballOwner) { a.x -= nx * push * 2; a.y -= ny * push * 2; }
        else {
          a.x -= nx * push; a.y -= ny * push;
          b.x += nx * push; b.y += ny * push;
        }
      }
    }
  }
}
