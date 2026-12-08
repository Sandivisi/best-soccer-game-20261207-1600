// Street Strikers — team AI: chasing, marking, goalkeeping, shooting.
// One clear job: decide what every non-controlled player does each frame.

import { PITCH, PLAYER, FORMATION_HOME, FORMATION_AWAY } from './config.js';
import { clamp, dist, kickBall } from './physics.js';

export function makePlayer(team, idx) {
  const formation = team === 'home' ? FORMATION_HOME : FORMATION_AWAY;
  const f = formation[idx];
  return {
    team, idx, role: f.role,
    homeX: 0, homeY: 0,   // formation spot, set by resetPositions
    x: 0, y: 0,
    faceX: team === 'home' ? 1 : -1, faceY: 0,
    stamina: PLAYER.staminaMax,
    speedMul: 0.92 + Math.random() * 0.16,
    moving: false,
    think: 0,             // countdown so AI decisions feel human, not robotic
    targetX: 0, targetY: 0,
  };
}

export function formationSpot(team, idx, ballX) {
  const f = (team === 'home' ? FORMATION_HOME : FORMATION_AWAY)[idx];
  const w = PITCH.right - PITCH.left;
  const h = PITCH.bottom - PITCH.top;
  // The outfield shifts with the ball: teams push up when the ball is theirs.
  const shift = clamp((ballX - (PITCH.left + PITCH.right) / 2) / w, -1, 1) * 0.22 * w;
  const dir = team === 'home' ? 1 : -1;
  return {
    x: PITCH.left + f.x * w + (f.role === 'GK' ? 0 : shift * dir * 0.5),
    y: PITCH.top + f.y * h,
  };
}

export function resetPositions(players, ballX) {
  for (const p of players) {
    const s = formationSpot(p.team, p.idx, ballX);
    p.homeX = s.x; p.homeY = s.y;
    p.x = s.x; p.y = s.y;
    p.faceX = p.team === 'home' ? 1 : -1; p.faceY = 0;
    p.stamina = PLAYER.staminaMax;
  }
}

// Nearest player of a team to the ball.
export function nearestToBall(players, team, ball) {
  let best = null, bestD = Infinity;
  for (const p of players) {
    if (p.team !== team) continue;
    const d = dist(p.x, p.y, ball.x, ball.y);
    if (d < bestD) { bestD = d; best = p; }
  }
  return best;
}

// Opponent goal centre for a team.
export function attackGoal(team) {
  return team === 'home'
    ? { x: PITCH.right, y: (PITCH.goalTop + PITCH.goalBottom) / 2 }
    : { x: PITCH.left, y: (PITCH.goalTop + PITCH.goalBottom) / 2 };
}

// The AI brain for one player. Returns a move vector {x, y} and an action.
export function aiDecide(p, players, ball, dt) {
  p.think -= dt;
  const goal = attackGoal(p.team);
  const dBall = dist(p.x, p.y, ball.x, ball.y);
  const isKeeper = p.role === 'GK';
  const hasBall = ball.owner === p;
  const myNearest = nearestToBall(players, p.team, ball) === p;

  // --- Goalkeeper: hold the line, shuffle with the ball, dive on close shots.
  if (isKeeper) {
    const ownGoalX = p.team === 'home' ? PITCH.left + 12 : PITCH.right - 12;
    const gy = clamp(ball.y, PITCH.goalTop + 10, PITCH.goalBottom - 10);
    const dive = ball.owner && ball.owner.team !== p.team && dBall < 150 && Math.abs(ball.vx) > 200;
    const tx = dive ? ball.x : ownGoalX;
    const ty = dive ? ball.y : gy;
    return { mx: tx - p.x, my: ty - p.y, sprint: dive, action: null };
  }

  // --- With the ball: dribble upfield, shoot in range, pass when pressed.
  if (hasBall) {
    const dGoal = dist(p.x, p.y, goal.x, goal.y);
    const pressed = players.some((o) => o.team !== p.team && dist(o.x, o.y, p.x, p.y) < 70);
    if (dGoal < 260 && p.think <= 0) {
      p.think = 1.1 + Math.random() * 0.8;
      const aimY = goal.y + (Math.random() * 90 - 45);
      return { mx: 0, my: 0, sprint: false, action: { type: 'shoot', tx: goal.x, ty: aimY } };
    }
    if (pressed && p.think <= 0) {
      p.think = 1.4 + Math.random();
      const mate = bestPassTarget(p, players);
      if (mate) return { mx: 0, my: 0, sprint: false, action: { type: 'pass', tx: mate.x, ty: mate.y } };
    }
    // Dribble: toward goal, veering away from the nearest opponent.
    let mx = goal.x - p.x, my = goal.y - p.y;
    const foe = nearestFoe(p, players);
    if (foe && dist(foe.x, foe.y, p.x, p.y) < 90) {
      mx += (p.x - foe.x) * 0.8; my += (p.y - foe.y) * 0.8;
    }
    return { mx, my, sprint: dGoal > 320, action: null };
  }

  // --- Chaser: the nearest outfielder hunts the ball.
  if (myNearest && !ball.owner) {
    return { mx: ball.x - p.x, my: ball.y - p.y, sprint: dBall > 120, action: null };
  }
  if (myNearest && ball.owner && ball.owner.team !== p.team) {
    return { mx: ball.x - p.x, my: ball.y - p.y, sprint: dBall > 120, action: null };
  }

  // --- Support / marking: drift to the formation spot, shifted by the ball.
  const spot = formationSpot(p.team, p.idx, ball.x);
  let tx = spot.x, ty = spot.y;
  if (ball.owner && ball.owner.team === p.team) {
    // Make a run: push up and wide when a teammate has the ball.
    tx += (p.team === 'home' ? 60 : -60) * (p.idx % 2 === 0 ? 1 : -0.4);
    ty += p.idx % 2 === 0 ? -40 : 40;
  }
  return { mx: tx - p.x, my: ty - p.y, sprint: false, action: null };
}

function nearestFoe(p, players) {
  let best = null, bestD = Infinity;
  for (const o of players) {
    if (o.team === p.team) continue;
    const d = dist(o.x, o.y, p.x, p.y);
    if (d < bestD) { bestD = d; best = o; }
  }
  return best;
}

function bestPassTarget(p, players) {
  let best = null, bestScore = -Infinity;
  const goal = attackGoal(p.team);
  for (const m of players) {
    if (m.team !== p.team || m === p) continue;
    const d = dist(p.x, p.y, m.x, m.y);
    if (d < 60 || d > 420) continue;
    // Prefer a mate further upfield with space around them.
    const forward = (m.x - p.x) * (p.team === 'home' ? 1 : -1);
    const foeNear = players.some((o) => o.team !== p.team && dist(o.x, o.y, m.x, m.y) < 55);
    const score = forward * 1.4 - d * 0.4 - (foeNear ? 90 : 0) + dist(m.x, m.y, goal.x, goal.y) * -0.05;
    if (score > bestScore) { bestScore = score; best = m; }
  }
  return best;
}
