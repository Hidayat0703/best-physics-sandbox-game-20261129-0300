// World: the game state. One world per challenge: its ground, its parts, its
// goal, its budget and its score. The world steps the physics, watches the
// win condition, runs the quake, and keeps the particles and event log the
// renderer and the sound engine read.
import { CHALLENGES, GROUND_Y, SOLVER_ITERATIONS, STEP, VIEW } from './config.js';
import { makeRng } from './random.js';
import { makePoint, resetIds, stepPhysics } from './physics.js';
import { addBall, addCart, resetPartIds } from './parts.js';

export const MODE_BUILD = 'build';
export const MODE_RUN = 'run';

/** Fresh world for challenge `index` (0 bridge, 1 tower, 2 launch). */
export function createWorld(index) {
  resetIds();
  resetPartIds();
  const challenge = CHALLENGES[index];
  const world = {
    challengeIndex: index,
    challenge,
    rng: makeRng(20261129 + index * 7919),
    points: [],
    links: [],
    parts: [],
    circles: [], // points with a real radius (balls, wheels) for collision
    mode: MODE_BUILD,
    spent: 0,
    time: 0,
    running: false,
    won: false,
    winTime: 0,
    stars: 0,
    quake: 0, // seconds of quake remaining
    quakeDone: false,
    breaks: 0,
    particles: [],
    events: [], // {kind, x, y, t} — 'break' | 'win' | 'thud'
    log: [],
    dragAnchor: null, // pinned point the player holds while dragging
    cart: null,
    ball: null,
  };
  buildGround(world);
  seedChallenge(world);
  return world;
}

/** Ground segments for the challenge: flat, with a chasm for the bridge. */
export function buildGround(world) {
  const c = world.challenge;
  world.ground = [];
  if (c.chasm) {
    world.ground.push({ x0: 0, y0: GROUND_Y, x1: c.chasm.x0, y1: GROUND_Y });
    world.ground.push({ x0: c.chasm.x1, y0: GROUND_Y, x1: VIEW.width, y1: GROUND_Y });
    // Chasm floor, far below, so dropped parts rest instead of falling forever.
    world.ground.push({ x0: c.chasm.x0, y0: 700, x1: c.chasm.x1, y1: 700 });
  } else {
    world.ground.push({ x0: 0, y0: GROUND_Y, x1: VIEW.width, y1: GROUND_Y });
  }
  // Invisible side walls keep parts on screen.
  world.walls = [
    { x0: 0, y0: 0, x1: 0, y1: VIEW.height },
    { x0: VIEW.width, y0: 0, x1: VIEW.width, y1: VIEW.height },
  ];
}

/** The starter pieces each challenge opens with (free, uncharged). */
function seedChallenge(world) {
  const c = world.challenge;
  if (c.id === 'bridge') {
    world.cart = addCart(world, c.cartStart.x, c.cartStart.y);
    world.spent = 0; // the cart is the challenge's own: free
    world.circles.push(...cartCircles(world.cart));
  } else if (c.id === 'launch') {
    world.ball = addBall(world, c.ballStart.x, c.ballStart.y, 16);
    world.spent = 0; // the ball is the challenge's own: free
    world.circles.push(world.ball.points[0]);
  }
  // Tower starts empty: the player builds everything.
}

function cartCircles(cart) {
  return cart.wheels.map((w) => w.points[0]);
}

/** Rebuild the circles list from the parts (balls + wheels + cart wheels). */
export function rebuildCircles(world) {
  world.circles = [];
  for (const part of world.parts) {
    if (part.kind === 'ball') world.circles.push(part.points[0]);
    if (part.kind === 'wheel') world.circles.push(part.points[0]);
    if (part.kind === 'cart') world.circles.push(...cartCircles(part));
  }
}

/** Start the simulation (Play). */
export function play(world) {
  if (world.won) return;
  world.mode = MODE_RUN;
  world.running = true;
  world.time = 0;
  world.quake = 0;
  world.quakeDone = false;
  world.log.push('play');
}

/** Stop the simulation and rebuild the challenge from scratch. */
export function resetWorld(world) {
  const index = world.challengeIndex;
  const fresh = createWorld(index);
  // Copy the fresh state over this object so every reference stays valid.
  for (const key of Object.keys(fresh)) world[key] = fresh[key];
  world.log.push('reset');
}

/** Pause the simulation but keep the built structure (Build mode). */
export function pauseToBuild(world) {
  world.mode = MODE_BUILD;
  world.running = false;
  world.log.push('build');
}

/** How much material is left to spend. */
export function budgetLeft(world) {
  return world.challenge.budget - world.spent;
}

/** Stars for a win at the current spend: 3/2/1 by the challenge's star lines. */
export function starsFor(world) {
  const [three, two] = world.challenge.stars;
  if (world.spent <= three) return 3;
  if (world.spent <= two) return 2;
  return 1;
}

function burst(world, x, y, count, color) {
  for (let i = 0; i < count; i++) {
    const a = world.rng() * Math.PI * 2;
    const speed = 60 + world.rng() * 220;
    world.particles.push({
      x, y,
      vx: Math.cos(a) * speed, vy: Math.sin(a) * speed - 60,
      life: 0.5 + world.rng() * 0.5, age: 0, color, size: 2 + world.rng() * 4,
    });
  }
}

/** One simulation step: physics, motor, quake, win check, particles. */
export function stepWorld(world) {
  if (!world.running || world.won) return;
  world.time += STEP;
  const c = world.challenge;

  // Tower quake: starts 1.5s after Play, shakes the ground for quakeSeconds.
  let quakeX = 0;
  if (c.id === 'tower') {
    if (world.time > 1.5 && !world.quakeDone) {
      world.quake += STEP;
      const phase = world.time * 9;
      quakeX = Math.sin(phase) * 2600 * Math.min(1, world.quake);
      if (world.quake >= c.quakeSeconds) {
        world.quakeDone = true;
        checkTowerWin(world);
      }
    }
  }

  // Cart motor: push the wheels forward while running, up to cruising speed.
  if (world.cart && world.cart.motor) {
    for (const w of world.cart.wheels) {
      const p = w.points[0];
      if (!p.pinned && (p.x - p.px) < 2.2) p.px -= 0.55; // verlet push: adds rightward velocity
    }
  }

  const broke = stepPhysics(
    world.points, world.links,
    [...world.ground, ...world.walls],
    world.circles, SOLVER_ITERATIONS, quakeX,
  );
  for (const link of broke) {
    world.breaks++;
    const mx = (link.a.x + link.b.x) / 2;
    const my = (link.a.y + link.b.y) / 2;
    burst(world, mx, my, 10, '#a9713a');
    world.events.push({ kind: 'break', x: mx, y: my, t: world.time });
  }

  // Particles age.
  for (const pt of world.particles) {
    pt.age += STEP;
    pt.x += pt.vx * STEP;
    pt.y += pt.vy * STEP;
    pt.vy += 500 * STEP;
  }
  world.particles = world.particles.filter((pt) => pt.age < pt.life);

  checkWin(world);
}

function checkWin(world) {
  const c = world.challenge;
  if (c.id === 'bridge' && world.cart) {
    const cx = cartCentreX(world.cart);
    if (cx > c.goalX) return win(world);
  }
  if (c.id === 'launch' && world.ball) {
    const p = world.ball.points[0];
    const r = c.goalRing;
    if (Math.hypot(p.x - r.x, p.y - r.y) < r.r) return win(world);
  }
  // Tower wins when the quake ends (checked in stepWorld).
}

function checkTowerWin(world) {
  // Win if any part still stands above the target line after the quake.
  for (const p of world.points) {
    if (p.y < world.challenge.targetY && p.y > 60) return win(world);
  }
  world.log.push('tower-fell');
}

function cartCentreX(cart) {
  let x = 0;
  for (const p of cart.points) x += p.x;
  return x / cart.points.length;
}

function win(world) {
  world.won = true;
  world.winTime = world.time;
  world.stars = starsFor(world);
  world.running = false;
  const cx = VIEW.width / 2;
  burst(world, cx, 300, 60, '#f7b801');
  burst(world, cx - 120, 340, 40, '#2a9d8f');
  burst(world, cx + 120, 340, 40, '#ef476f');
  world.events.push({ kind: 'win', x: cx, y: 300, t: world.time });
  world.log.push(`win stars=${world.stars} time=${world.winTime.toFixed(1)}`);
}

/** Pin a point so the player can drag a part around while building. */
export function grabPoint(world, p) {
  p.pinned = true;
  world.dragAnchor = p;
}

export function releasePoint(world) {
  if (world.dragAnchor) world.dragAnchor.pinned = false;
  world.dragAnchor = null;
}

/** Snapshot numbers the HUD and the shots use. */
export function worldStats(world) {
  return {
    parts: world.parts.length,
    beams: world.links.filter((l) => l.type === 'beam' && !l.broken).length,
    broken: world.links.filter((l) => l.broken).length,
    spent: world.spent,
    budget: world.challenge.budget,
    time: world.time,
    breaks: world.breaks,
  };
}

// Keep the point factory import used (points are made in parts.js, but the
// world owns the ground anchors for ropes tied to the sky in shots).
export { makePoint };
