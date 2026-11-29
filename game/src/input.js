// Input: mouse + keyboard. The toolbar is hit-tested first; a drag on the
// canvas builds with the active tool; in run mode the player can grab and
// drag any free point. All coordinates are converted to game space (the
// canvas is scaled to fit the window).
import { BEAM_MAX_LEN, BEAM_MIN_LEN, COST, GRID, SNAP_RADIUS, TOOLS, VIEW } from './config.js';
import { budgetLeft, grabPoint, play, pauseToBuild, releasePoint, resetWorld } from './world.js';
import { addBall, addBeam, addBlock, addCart, addRope, addSpring, addWheel, partAt, pointNear, removePart } from './parts.js';
import { challengeRects, modeButtonRect, resetButtonRect, toolRects } from './render.js';
import { ensureAudio, sfx } from './audio.js';

export function makeUi() {
  return {
    tool: 'beam',
    screen: 'title',
    drag: null, // {start:{x,y}, x, y, aPoint}
    hover: null,
    message: '',
  };
}

function toGame(canvas, clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((clientX - rect.left) / rect.width) * VIEW.width,
    y: ((clientY - rect.top) / rect.height) * VIEW.height,
  };
}

function snap(x, y) {
  return { x: Math.round(x / GRID) * GRID, y: Math.round(y / GRID) * GRID };
}

function inRect(p, r) {
  return p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;
}

function canAfford(world, kind) {
  return budgetLeft(world) >= (COST[kind] ?? 0);
}

function placeClickPart(world, ui, p) {
  const kind = ui.tool;
  if (!canAfford(world, kind)) { ui.message = 'Bahan habis! Hapus bagian atau ulangi.'; return; }
  const s = snap(p.x, p.y);
  if (kind === 'ball') { addBall(world, s.x, s.y, 16); }
  else if (kind === 'wheel') { addWheel(world, s.x, s.y, 18); }
  else if (kind === 'block') { addBlock(world, s.x, s.y, 44); }
  else if (kind === 'cart') { addCart(world, s.x, s.y); }
  sfx.place();
}

function finishDragPart(world, ui, end) {
  const start = ui.drag.start;
  const aPoint = ui.drag.aPoint;
  const kind = ui.tool;
  const len = Math.hypot(end.x - start.x, end.y - start.y);
  if (len < BEAM_MIN_LEN) { ui.message = 'Terlalu pendek — seret lebih jauh.'; return; }
  if (len > BEAM_MAX_LEN) { ui.message = 'Terlalu panjang — maks 170px.'; return; }
  if (!canAfford(world, kind)) { ui.message = 'Bahan habis! Hapus bagian atau ulangi.'; return; }
  const bPoint = pointNear(world, end.x, end.y, SNAP_RADIUS);
  const s = snap(end.x, end.y);
  if (kind === 'beam') addBeam(world, start.x, start.y, bPoint ? bPoint.x : s.x, bPoint ? bPoint.y : s.y, aPoint, bPoint);
  else if (kind === 'spring') addSpring(world, start.x, start.y, bPoint ? bPoint.x : s.x, bPoint ? bPoint.y : s.y, aPoint, bPoint);
  else if (kind === 'rope') addRope(world, start.x, start.y, bPoint ? bPoint.x : s.x, bPoint ? bPoint.y : s.y, aPoint, bPoint);
  sfx.place();
}

/** Wire mouse + keyboard to a canvas. `hooks` lets main.js react to changes. */
export function attachInput(canvas, world, ui, hooks) {
  const onPointerDown = (e) => {
    ensureAudio();
    const p = toGame(canvas, e.clientX, e.clientY);
    // Top bar: challenge tabs, mode, reset.
    for (const r of challengeRects()) {
      if (inRect(p, r)) { hooks.switchChallenge(r.index); sfx.click(); return; }
    }
    if (inRect(p, modeButtonRect())) {
      if (world.mode === 'build') { play(world); ui.screen = 'play'; }
      else { pauseToBuild(world); ui.screen = 'play'; }
      sfx.click();
      return;
    }
    if (inRect(p, resetButtonRect())) { resetWorld(world); ui.screen = 'play'; sfx.click(); return; }
    // Toolbar.
    for (const r of toolRects()) {
      if (inRect(p, r)) { ui.tool = r.id; ui.message = ''; sfx.click(); return; }
    }
    // Title screen: any click starts.
    if (ui.screen === 'title') { ui.screen = 'play'; sfx.click(); return; }
    if (p.y < 116) return; // above the play area: ignore
    if (world.won) return;
    if (world.mode === 'run') {
      // Grab a point and drag it around while the sim runs.
      const pt = pointNear(world, p.x, p.y, 26);
      if (pt) { grabPoint(world, pt); ui.drag = { start: { x: pt.x, y: pt.y }, x: p.x, y: p.y, grab: true }; }
      return;
    }
    // Build mode.
    if (ui.tool === 'delete') {
      const part = partAt(world, p.x, p.y, 24);
      if (part === world.cart || part === world.ball) { ui.message = 'Itu bagian tantangan — tidak bisa dihapus.'; return; }
      if (part) { removePart(world, part); sfx.click(); }
      return;
    }
    if (ui.tool === 'ball' || ui.tool === 'wheel' || ui.tool === 'block' || ui.tool === 'cart') {
      placeClickPart(world, ui, p);
      return;
    }
    // Beam / spring / rope: drag from a snapped start point.
    const aPoint = pointNear(world, p.x, p.y, SNAP_RADIUS);
    const s = snap(p.x, p.y);
    ui.drag = { start: aPoint ? { x: aPoint.x, y: aPoint.y } : s, x: p.x, y: p.y, aPoint };
  };

  const onPointerMove = (e) => {
    const p = toGame(canvas, e.clientX, e.clientY);
    ui.hover = p;
    if (!ui.drag) return;
    ui.drag.x = p.x;
    ui.drag.y = p.y;
    if (ui.drag.grab && world.dragAnchor) {
      world.dragAnchor.x = p.x;
      world.dragAnchor.y = p.y;
      world.dragAnchor.px = p.x;
      world.dragAnchor.py = p.y;
    }
  };

  const onPointerUp = (e) => {
    if (!ui.drag) return;
    const p = toGame(canvas, e.clientX, e.clientY);
    if (ui.drag.grab) { releasePoint(world); ui.drag = null; return; }
    finishDragPart(world, ui, p);
    ui.drag = null;
  };

  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerup', onPointerUp);
  canvas.addEventListener('pointercancel', () => { releasePoint(world); ui.drag = null; });

  window.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    ensureAudio();
    const tool = TOOLS.find((t) => t.key === e.key);
    if (tool) { ui.tool = tool.id; ui.message = ''; return; }
    if (e.key === ' ') { e.preventDefault(); if (world.mode === 'build') play(world); else pauseToBuild(world); ui.screen = 'play'; }
    if (e.key === 'r' || e.key === 'R') { resetWorld(world); ui.screen = 'play'; }
    if (e.key === 'c' || e.key === 'C') { hooks.switchChallenge((world.challengeIndex + 1) % 3); }
    if (e.key === 'Escape') { ui.tool = 'beam'; releasePoint(world); ui.drag = null; }
  });
}
