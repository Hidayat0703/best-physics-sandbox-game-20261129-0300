// Parts: the things a player builds with. Each part is a small group of
// verlet points and links with one kind, one cost and one way to draw it.
// A part is what the delete tool removes and what the budget charges for.
import { COST } from './config.js';
import { makeLink, makePoint } from './physics.js';

let nextPartId = 1;

/** Register a part on the world: points, links, kind, label. */
function register(world, kind, points, links, extra = {}) {
  const part = { id: nextPartId++, kind, points, links, ...extra };
  world.parts.push(part);
  for (const p of points) if (!world.points.includes(p)) world.points.push(p);
  for (const l of links) if (!world.links.includes(l)) world.links.push(l);
  world.spent += COST[kind] ?? 0;
  return part;
}

export function resetPartIds() {
  nextPartId = 1;
}

/** A beam between two points (existing points when given, else new ones). */
export function addBeam(world, x0, y0, x1, y1, aPoint = null, bPoint = null) {
  const a = aPoint ?? makePoint(x0, y0, 5);
  const b = bPoint ?? makePoint(x1, y1, 5);
  return register(world, 'beam', [a, b], [makeLink(a, b, 'beam')]);
}

/** A spring between two points: soft, stretchy, never snaps. */
export function addSpring(world, x0, y0, x1, y1, aPoint = null, bPoint = null) {
  const a = aPoint ?? makePoint(x0, y0, 5);
  const b = bPoint ?? makePoint(x1, y1, 5);
  return register(world, 'spring', [a, b], [makeLink(a, b, 'spring')]);
}

/** A rope between two points: pulls only when taut, snaps when over-strained. */
export function addRope(world, x0, y0, x1, y1, aPoint = null, bPoint = null) {
  const a = aPoint ?? makePoint(x0, y0, 5);
  const b = bPoint ?? makePoint(x1, y1, 5);
  return register(world, 'rope', [a, b], [makeLink(a, b, 'rope')]);
}

/** A free ball: one heavy point that rolls and bounces. */
export function addBall(world, x, y, radius = 16) {
  const p = makePoint(x, y, radius);
  return register(world, 'ball', [p], [], { radius });
}

/** A wheel: a rolling circle with a hub point so it can be attached. */
export function addWheel(world, x, y, radius = 18) {
  const p = makePoint(x, y, radius);
  const hub = makePoint(x, y, 4);
  // Hub rides the wheel centre; the strut keeps them together without
  // fighting the solver (rest length 0, never snaps).
  return register(world, 'wheel', [p, hub], [makeLink(p, hub, 'strut')], { radius, hub });
}

/**
 * A wooden crate: four corner points with edge struts and both diagonals,
 * so it holds its square shape while still flexing under load.
 */
export function addBlock(world, x, y, size = 44) {
  const h = size / 2;
  const tl = makePoint(x - h, y - h, 5);
  const tr = makePoint(x + h, y - h, 5);
  const br = makePoint(x + h, y + h, 5);
  const bl = makePoint(x - h, y + h, 5);
  const links = [
    makeLink(tl, tr, 'strut'), makeLink(tr, br, 'strut'),
    makeLink(br, bl, 'strut'), makeLink(bl, tl, 'strut'),
    makeLink(tl, br, 'strut'), makeLink(tr, bl, 'strut'),
  ];
  return register(world, 'block', [tl, tr, br, bl], links, { size, corners: [tl, tr, br, bl] });
}

/**
 * A cart: a crate chassis riding on two wheels, with a motor. While the
 * simulation runs, the motor pushes the wheels forward (bridge challenge:
 * drive the cart across your bridge to the flag).
 */
export function addCart(world, x, y) {
  const chassis = addBlock(world, x, y - 26, 52);
  // The chassis is a block part; re-tag its points as the cart body and
  // charge the cart price instead of the block price.
  world.spent -= COST.block;
  chassis.kind = 'cart';
  const wheelL = addWheel(world, x - 22, y + 8, 17);
  const wheelR = addWheel(world, x + 22, y + 8, 17);
  world.spent -= COST.wheel * 2;
  const corners = chassis.corners;
  const links = [
    makeLink(corners[2], wheelL.hub, 'strut'),
    makeLink(corners[3], wheelL.hub, 'strut'),
    makeLink(corners[1], wheelR.hub, 'strut'),
    makeLink(corners[2], wheelR.hub, 'strut'),
  ];
  for (const l of links) world.links.push(l);
  chassis.links.push(...links);
  chassis.points.push(wheelL.points[0], wheelL.points[1], wheelR.points[0], wheelR.points[1]);
  chassis.wheels = [wheelL, wheelR];
  chassis.motor = true;
  // One assembly: the wheels never collide with their own chassis struts.
  for (const p of chassis.points) p.assembly = chassis.id;
  world.spent += COST.cart;
  // Remove the two wheel parts from the parts list: they belong to the cart now.
  world.parts = world.parts.filter((p) => p !== wheelL && p !== wheelR);
  return chassis;
}

/** Remove a part and every point/link that belongs only to it. */
export function removePart(world, part) {
  const pointSet = new Set(part.points);
  world.parts = world.parts.filter((p) => p !== part);
  world.points = world.points.filter((p) => !pointSet.has(p));
  world.links = world.links.filter((l) => !pointSet.has(l.a) && !pointSet.has(l.b));
  world.spent -= COST[part.kind] ?? 0;
  if (world.spent < 0) world.spent = 0;
}

/** The part whose body is nearest to (x, y) within `within` pixels, or null. */
export function partAt(world, x, y, within = 22) {
  let best = null;
  let bestD = within;
  for (const part of world.parts) {
    for (const p of part.points) {
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < bestD) { bestD = d; best = part; }
    }
    for (const l of part.links) {
      if (l.broken) continue;
      const d = distToSegment(x, y, l.a.x, l.a.y, l.b.x, l.b.y);
      if (d < bestD) { bestD = d; best = part; }
    }
  }
  return best;
}

function distToSegment(px, py, x0, y0, x1, y1) {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const len2 = dx * dx + dy * dy;
  if (len2 === 0) return Math.hypot(px - x0, py - y0);
  let t = ((px - x0) * dx + (py - y0) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (x0 + dx * t), py - (y0 + dy * t));
}

/** The nearest free point to (x, y) within `within` pixels, or null. */
export function pointNear(world, x, y, within) {
  let best = null;
  let bestD = within;
  for (const p of world.points) {
    const d = Math.hypot(p.x - x, p.y - y);
    if (d < bestD) { bestD = d; best = p; }
  }
  return best;
}
