// Physics: verlet point-mass simulation. Points carry their previous position
// (so velocity is implicit), constraints hold them at rest length, and the
// solver relaxes everything a few times per step. Beams snap when strained
// past their break point; springs stretch softly; ropes only pull, never push.
import { BEAM_BREAK_STRAIN, DAMPING, GRAVITY, ROPE_BREAK_STRAIN, SPRING_STIFFNESS, STEP } from './config.js';

let nextPointId = 1;
let nextLinkId = 1;

/** A verlet point. `pinned` points never move (anchors, ground bolts). */
export function makePoint(x, y, radius = 4, pinned = false) {
  return { id: nextPointId++, x, y, px: x, py: y, radius, pinned, grounded: false };
}

/**
 * A link between two points.
 * type: 'beam' (rigid, snaps), 'spring' (soft, never snaps),
 *       'rope' (pulls only when stretched, snaps when over-strained),
 *       'strut' (rigid, never snaps — used inside blocks and carts).
 */
export function makeLink(a, b, type = 'beam') {
  const rest = Math.hypot(b.x - a.x, b.y - a.y);
  return { id: nextLinkId++, a, b, type, rest, broken: false, strain: 0 };
}

export function resetIds() {
  nextPointId = 1;
  nextLinkId = 1;
}

/** Integrate every free point one step: gravity + verlet + damping. */
export function integrate(points, quakeX = 0) {
  const dt2 = STEP * STEP;
  for (const p of points) {
    if (p.pinned) continue;
    const vx = (p.x - p.px) * DAMPING;
    const vy = (p.y - p.py) * DAMPING;
    p.px = p.x;
    p.py = p.y;
    p.x += vx + quakeX * dt2;
    p.y += vy + GRAVITY * dt2;
    p.grounded = false;
  }
}

/** Relax one link toward its rest length; returns true when a beam/rope snapped. */
export function solveLink(link) {
  if (link.broken) return false;
  const { a, b } = link;
  let dx = b.x - a.x;
  let dy = b.y - a.y;
  let dist = Math.hypot(dx, dy);
  if (dist === 0) return false;
  const strain = dist / link.rest;
  link.strain = strain;
  if (link.type === 'beam' && strain > BEAM_BREAK_STRAIN) { link.broken = true; return true; }
  if (link.type === 'rope' && strain > ROPE_BREAK_STRAIN) { link.broken = true; return true; }
  if (link.type === 'rope' && dist < link.rest) return false; // slack rope: no push
  const stiffness = link.type === 'spring' ? SPRING_STIFFNESS : 1;
  const diff = ((dist - link.rest) / dist) * stiffness;
  const ax = dx * diff;
  const ay = dy * diff;
  const wa = a.pinned ? 0 : 1;
  const wb = b.pinned ? 0 : 1;
  const sum = wa + wb;
  if (sum === 0) return false;
  a.x += (ax * wa) / sum;
  a.y += (ay * wa) / sum;
  b.x -= (ax * wb) / sum;
  b.y -= (ay * wb) / sum;
  return false;
}

/**
 * Keep a point above a ground segment (x0,y0)-(x1,y1): project onto the
 * segment, push out along the normal, kill the into-ground velocity.
 */
export function collideGroundSegment(p, x0, y0, x1, y1) {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const len2 = dx * dx + dy * dy;
  if (len2 === 0) return;
  let t = ((p.x - x0) * dx + (p.y - y0) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  const cx = x0 + dx * t;
  const cy = y0 + dy * t;
  const nx = p.x - cx;
  const ny = p.y - cy;
  const d = Math.hypot(nx, ny);
  const r = p.radius;
  if (d >= r || d === 0) return;
  const push = (r - d) / d;
  p.x += nx * push;
  p.y += ny * push;
  // Friction: damp the slide along the ground a touch (applied once per
  // solver iteration, so keep the factor near 1).
  const vx = p.x - p.px;
  p.px = p.x - vx * 0.995;
  p.grounded = true;
}

/** Push two circles (points with radius) apart so they never overlap. */
export function collideCircles(p, q) {
  const dx = q.x - p.x;
  const dy = q.y - p.y;
  const min = p.radius + q.radius;
  const d2 = dx * dx + dy * dy;
  if (d2 === 0 || d2 >= min * min) return;
  const d = Math.sqrt(d2);
  const push = ((min - d) / d) * 0.5;
  if (!p.pinned) { p.x -= dx * push; p.y -= dy * push; }
  if (!q.pinned) { q.x += dx * push; q.y += dy * push; }
}

/** Push a circle (ball/wheel) out of a link's thick segment so parts can roll on beams. */
export function collideCircleSegment(circle, link) {
  if (link.broken) return;
  if (link.a === circle || link.b === circle) return;
  // Parts of one assembly (a cart's wheels vs its own chassis) never collide.
  if (circle.assembly !== undefined && (link.a.assembly === circle.assembly || link.b.assembly === circle.assembly)) return;
  const half = link.type === 'beam' || link.type === 'strut' ? 5 : 2;
  const { a, b } = link;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len2 = dx * dx + dy * dy;
  if (len2 === 0) return;
  let t = ((circle.x - a.x) * dx + (circle.y - a.y) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  const cx = a.x + dx * t;
  const cy = a.y + dy * t;
  const nx = circle.x - cx;
  const ny = circle.y - cy;
  const min = circle.radius + half;
  const d = Math.hypot(nx, ny);
  if (d >= min || d === 0) return;
  const push = (min - d) / d;
  if (!circle.pinned) {
    circle.x += nx * push;
    circle.y += ny * push;
    // A touch of rolling friction along the beam (near 1: it runs every iteration).
    const vx = circle.x - circle.px;
    circle.px = circle.x - vx * 0.995;
  }
}

/** One full simulation step over points, links, ground segments and circles. */
export function stepPhysics(points, links, groundSegments, circles, iterations, quakeX = 0) {
  integrate(points, quakeX);
  const broke = [];
  for (let i = 0; i < iterations; i++) {
    for (const link of links) {
      if (solveLink(link)) broke.push(link);
    }
    for (const p of points) {
      for (const seg of groundSegments) collideGroundSegment(p, seg.x0, seg.y0, seg.x1, seg.y1);
    }
    for (let a = 0; a < circles.length; a++) {
      for (let b = a + 1; b < circles.length; b++) collideCircles(circles[a], circles[b]);
    }
    for (const circle of circles) {
      for (const link of links) collideCircleSegment(circle, link);
    }
  }
  return broke;
}
