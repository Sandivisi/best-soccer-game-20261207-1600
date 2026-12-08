// Street Strikers — match state: clock, score, kickoffs, scenes, stamina.
// One clear job: own the match lifecycle from menu to full time.

import { PITCH, MATCH_SECONDS, PLAYER, TEAMS } from './config.js';
import { makeBall, kickBall, tryTrap, dribbleBall, movePlayer, separatePlayers, stepBall, dist } from './physics.js';
import { makePlayer, resetPositions, nearestToBall, attackGoal, aiDecide } from './ai.js';

export const PHASE = { MENU: 'menu', PLAY: 'play', GOAL: 'goal', FULLTIME: 'fulltime', PAUSED: 'paused' };

export function createMatch(audio) {
  const players = [];
  for (let i = 0; i < 5; i++) players.push(makePlayer('home', i));
  for (let i = 0; i < 5; i++) players.push(makePlayer('away', i));
  // makePlayer needs a formation; it reads the slot from config by index.
  const ball = makeBall();
  const m = {
    players, ball,
    phase: PHASE.MENU,
    phaseT: 0,
    clock: MATCH_SECONDS,
    scoreHome: 0, scoreAway: 0,
    controlled: players[0],
    scorer: null,
    goalFlash: 0,
    crowdExcite: 0,
    message: '',
    messageT: 0,
    shotLog: [],
  };

  function kickoff(kickTeam) {
    resetPositions(players, ball.x);
    ball.x = (PITCH.left + PITCH.right) / 2;
    ball.y = (PITCH.top + PITCH.bottom) / 2;
    ball.vx = 0; ball.vy = 0; ball.vz = 0; ball.z = 0;
    const kicker = players.find((p) => p.team === kickTeam && p.role === 'FW');
    ball.owner = kicker || null;
    m.controlled = players.find((p) => p.team === 'home' && p.role === 'MF');
    m.phase = PHASE.PLAY;
    m.phaseT = 0;
  }

  m.startMatch = () => {
    m.scoreHome = 0; m.scoreAway = 0;
    m.clock = MATCH_SECONDS;
    m.shotLog = [];
    kickoff('home');
    audio.whistle(false);
    m.message = 'KICK OFF!'; m.messageT = 2;
  };

  m.restart = () => { m.startMatch(); };

  m.pauseToggle = () => {
    if (m.phase === PHASE.PLAY) { m.phase = PHASE.PAUSED; }
    else if (m.phase === PHASE.PAUSED) { m.phase = PHASE.PLAY; }
  };

  // --- Staged scenes for screenshots (also reachable with ?scene=...).
  m.applyScene = (name) => {
    if (name === 'attack') {
      m.startMatch();
      m.scoreHome = 1; m.scoreAway = 0; m.clock = 48;
      const fw = players.find((p) => p.team === 'home' && p.role === 'FW');
      const mf = players.find((p) => p.team === 'home' && p.role === 'MF');
      fw.x = 980; fw.y = 380; fw.faceX = 1; fw.faceY = 0;
      mf.x = 900; mf.y = 300;
      ball.owner = fw; dribbleBall(ball, fw);
      m.controlled = fw;
      const gk = players.find((p) => p.team === 'away' && p.role === 'GK');
      gk.x = PITCH.right - 40; gk.y = 370;
      const df = players.find((p) => p.team === 'away' && p.role === 'DF');
      df.x = 1020; df.y = 430;
      m.message = ''; m.messageT = 0;
    } else if (name === 'goal') {
      m.startMatch();
      m.scoreHome = 2; m.scoreAway = 1; m.clock = 31;
      m.phase = PHASE.GOAL; m.phaseT = 0.6;
      m.scorer = players.find((p) => p.team === 'home' && p.role === 'FW');
      m.goalFlash = 1; m.crowdExcite = 1;
      m.message = 'GOAL! EMBER FC'; m.messageT = 2.4;
      ball.x = PITCH.right - 8; ball.y = 360; ball.owner = null;
    } else if (name === 'fulltime') {
      m.startMatch();
      m.scoreHome = 3; m.scoreAway = 2; m.clock = 0;
      m.phase = PHASE.FULLTIME; m.phaseT = 0;
      m.message = ''; m.messageT = 0;
    }
    // 'kickoff' (and anything else) keeps the plain kickoff state.
  };

  function doShoot(p, tx, ty) {
    const goal = attackGoal(p.team);
    const aimX = tx !== undefined ? tx : goal.x;
    const aimY = ty !== undefined ? ty : goal.y;
    kickBall(ball, p.x, p.y, aimX, aimY, PLAYER.shotPower, 150 + Math.random() * 120);
    ball.lastTouch = p;
    audio.kick(1);
    m.shotLog.push({ team: p.team, t: MATCH_SECONDS - m.clock });
  }

  function doPass(p, tx, ty) {
    kickBall(ball, p.x, p.y, tx, ty, PLAYER.passPower, 20);
    ball.lastTouch = p;
    audio.pass();
  }

  function pickControlled() {
    // Control switches to the home player nearest the ball when the ball is loose
    // or an opponent has it; it stays put while we own it.
    if (ball.owner && ball.owner.team === 'home') { m.controlled = ball.owner; return; }
    m.controlled = nearestToBall(players, 'home', ball);
  }

  m.update = (input, dt) => {
    m.goalFlash = Math.max(0, m.goalFlash - dt * 0.7);
    m.crowdExcite = Math.max(0, m.crowdExcite - dt * 0.35);
    m.messageT = Math.max(0, m.messageT - dt);

    if (m.phase === PHASE.MENU || m.phase === PHASE.FULLTIME || m.phase === PHASE.PAUSED) {
      // Idle drift: keep the crowd alive behind the overlays.
      return;
    }

    if (m.phase === PHASE.GOAL) {
      m.phaseT += dt;
      // Players jog toward the scorer to celebrate.
      for (const p of players) {
        if (p.team === m.scorer?.team && p !== m.scorer) {
          movePlayer(p, m.scorer.x - p.x, m.scorer.y - p.y, dt, false);
        }
      }
      if (m.phaseT > 2.6) kickoff(m.scoreHome > m.scoreAway ? 'away' : 'home');
      return;
    }

    // --- PLAY
    m.clock -= dt;
    if (m.clock <= 0) {
      m.clock = 0;
      m.phase = PHASE.FULLTIME; m.phaseT = 0;
      audio.whistle(true);
      return;
    }

    pickControlled();
    const ctrl = m.controlled;
    // Dribble first, so a shot or pass this frame uses the ball's true spot.
    if (ball.owner) dribbleBall(ball, ball.owner);

    for (const p of players) {
      // Stamina: sprinting drains, everything else regens.
      let sprinting = false;
      if (p === ctrl) {
        const ix = (input.right ? 1 : 0) - (input.left ? 1 : 0);
        const iy = (input.down ? 1 : 0) - (input.up ? 1 : 0);
        sprinting = input.sprint && p.stamina > 1 && (ix !== 0 || iy !== 0);
        movePlayer(p, ix, iy, dt, sprinting);
        if (sprinting) p.stamina = Math.max(0, p.stamina - PLAYER.sprintDrain * dt);
        else p.stamina = Math.min(PLAYER.staminaMax, p.stamina + PLAYER.staminaRegen * dt);
        // Player actions.
        if (ball.owner === p) {
          if (input.consumeShoot()) {
            const goal = attackGoal('home');
            const aimY = goal.y + (input.mouseY ? (input.mouseY - goal.y) * 0.25 : 0);
            doShoot(p, goal.x, aimY);
          } else if (input.consumePass()) {
            const mate = nearestMate(p);
            if (mate) doPass(p, mate.x, mate.y);
          } else if (input.consumeClick()) {
            doShoot(p, input.mouseX, input.mouseY);
          }
        } else if (input.consumeShoot() || input.consumePass()) {
          // A tackle attempt: a hard nudge at a loose ball nearby.
          if (dist(p.x, p.y, ball.x, ball.y) < 46 && !ball.owner) {
            kickBall(ball, p.x, p.y, attackGoal('home').x, attackGoal('home').y, 320, 40);
            audio.kick(0.5);
          }
        }
      } else {
        const d = aiDecide(p, players, ball, dt);
        sprinting = d.sprint && p.stamina > 1;
        movePlayer(p, d.mx, d.my, dt, sprinting);
        if (sprinting) p.stamina = Math.max(0, p.stamina - PLAYER.sprintDrain * dt);
        else p.stamina = Math.min(PLAYER.staminaMax, p.stamina + PLAYER.staminaRegen * dt);
        if (d.action && ball.owner === p) {
          if (d.action.type === 'shoot') doShoot(p, d.action.tx, d.action.ty);
          else if (d.action.type === 'pass') doPass(p, d.action.tx, d.action.ty);
        }
      }
    }

    // Ball: owned ball dribbles, loose ball rolls and can be trapped.
    if (ball.owner) {
      dribbleBall(ball, ball.owner);
      // A defender can steal: touching the owner from close knocks it loose.
      // A tackle wins the ball outright: the thief becomes the owner at once,
      // or the loose ball would be re-trapped by the old owner in the next frame.
      const thief = players.find((o) => o.team !== ball.owner.team && dist(o.x, o.y, ball.owner.x, ball.owner.y) < 34);
      if (thief && Math.random() < dt * 0.9) {
        ball.owner = thief;
        ball.vx = 0; ball.vy = 0; ball.vz = 0; ball.z = 0;
        audio.kick(0.4);
      }
    } else {
      const scored = stepBall(ball, dt, () => audio.bounce());
      for (const p of players) tryTrap(ball, p);
      if (scored) {
        if (scored === 'home') { m.scoreHome++; m.scorer = ball.lastTouch; }
        else { m.scoreAway++; m.scorer = ball.lastTouch; }
        m.phase = PHASE.GOAL; m.phaseT = 0;
        m.goalFlash = 1; m.crowdExcite = 1;
        m.message = scored === 'home' ? 'GOAL! EMBER FC' : 'GOAL! TIDE FC';
        m.messageT = 2.4;
        audio.goalCheer();
        audio.whistle(false);
        return;
      }
    }
    separatePlayers(players, ball.owner);
  };

  function nearestMate(p) {
    let best = null, bestScore = -Infinity;
    for (const q of players) {
      if (q.team !== p.team || q === p) continue;
      const d = dist(p.x, p.y, q.x, q.y);
      if (d < 50) continue;
      const forward = (q.x - p.x) * (p.team === 'home' ? 1 : -1);
      const score = forward - d * 0.3;
      if (score > bestScore) { bestScore = score; best = q; }
    }
    return best;
  }

  // Expose helpers the renderer and screenshots use.
  m.teamName = (team) => TEAMS[team].name;
  m.scoreLine = () => `${m.scoreHome} - ${m.scoreAway}`;
  m.clockText = () => {
    const s = Math.max(0, Math.ceil(m.clock));
    return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  };
  m.winnerText = () => {
    if (m.scoreHome > m.scoreAway) return 'EMBER FC WINS!';
    if (m.scoreAway > m.scoreHome) return 'TIDE FC WINS!';
    return 'DRAW!';
  };

  return m;
}
