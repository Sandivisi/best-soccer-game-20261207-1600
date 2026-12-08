// Street Strikers — boot and game loop.
// One clear job: wire canvas, input, audio and match together and run frames.

import { VIEW_W, VIEW_H } from './config.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { createMatch, PHASE } from './match.js';
import { render } from './render.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const input = createInput(canvas);
const audio = createAudio();
const match = createMatch(audio);

// Screenshot scenes: ?scene=kickoff|attack|goal|fulltime stages a moment.
const scene = new URLSearchParams(window.location.search).get('scene');
if (scene) {
  match.startMatch();
  match.applyScene(scene);
}

// Exposed for automated play-testing only: state the tester reads.
window.__game = { match, input, audio };

let last = performance.now();
let t = 0;

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  t += dt;

  // Menu / meta keys, handled here so the match never sees them.
  // During play we drain stale presses, or the full-time screen would
  // restart itself on a key pressed minutes earlier.
  if (match.phase === PHASE.MENU) {
    if (input.consumeAny() || input.consumeClick()) {
      audio.unlock();
      match.startMatch();
    }
  } else if (match.phase === PHASE.FULLTIME) {
    if (input.consumeAny()) match.restart();
  } else {
    input.consumeAny();
  }

  match.update(input, dt);
  render(ctx, match, t);
  requestAnimationFrame(frame);
}

// Keyboard shortcuts that are not movement.
window.addEventListener('keydown', (e) => {
  if (e.code === 'KeyP' && !e.repeat) match.pauseToggle();
  if (e.code === 'KeyR' && !e.repeat) match.restart();
  if (e.code === 'KeyM' && !e.repeat) audio.toggleMute();
  if (e.code === 'Enter' && !e.repeat && match.phase === PHASE.MENU) {
    audio.unlock();
    match.startMatch();
  }
});

requestAnimationFrame(frame);
