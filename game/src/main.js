// Main: boots the game. Normal play runs the loop with requestAnimationFrame;
// ?shot=cover|build|flight|win stages one deterministic scene, draws it once
// and raises window.__shotReady for the screenshot driver.
import { VIEW } from './config.js';
import { createWorld, play, stepWorld } from './world.js';
import { draw, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { attachInput, makeUi } from './input.js';
import { stageShot } from './shots.js';
import { sfx } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW.width;
canvas.height = VIEW.height;

const params = new URLSearchParams(location.search);
const shotName = params.get('shot');

const ui = makeUi();
let world = createWorld(0);
let screen = SCREEN_TITLE;

attachInput(canvas, world, ui, {
  switchChallenge(index) {
    // Mutate the same world object the input handlers close over.
    Object.assign(world, createWorld(index));
    ui.screen = SCREEN_PLAY;
    screen = SCREEN_PLAY;
  },
});

if (shotName) {
  const staged = stageShot(shotName, world);
  screen = staged.screen;
  ui.screen = screen;
  draw(ctx, world, screen, ui);
  window.__shotReady = true;
} else {
  let last = performance.now();
  let acc = 0;
  let seenEvents = 0;
  const frame = (now) => {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (world.running && !world.won) {
      acc += dt;
      while (acc >= 1 / 60) {
        stepWorld(world);
        acc -= 1 / 60;
      }
    }
    // Sounds for new events (breaks, wins).
    for (; seenEvents < world.events.length; seenEvents++) {
      const ev = world.events[seenEvents];
      if (ev.kind === 'break') sfx.snap();
      if (ev.kind === 'win') sfx.win();
    }
    // The screen is ui.screen (input owns it); the win banner draws over play.
    draw(ctx, world, ui.screen, ui);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
  // Keep the status line honest for screen readers.
  const status = document.getElementById('status');
  if (status) status.textContent = 'Jembatan dan Runtuh: sandbox fisika. Bangun jembatan, menara, atau ketapel dengan toolbar, lalu tekan Jalankan.';
}
