// Shots: the deterministic screenshot scenes behind ?shot=cover|build|flight|win.
// Each one plays the real rules forward from a fresh world for a fixed
// number of steps, with scripted builds at fixed coordinates, so the same
// seed always gives the same frame. No Math.random anywhere here.
import { GROUND_Y, STEP } from './config.js';
import { makeLink, makePoint } from './physics.js';
import { addBall, addBeam, addBlock, addRope, addSpring } from './parts.js';
import { createWorld, play, rebuildCircles, stepWorld } from './world.js';
import { SCREEN_PLAY, SCREEN_WIN } from './render.js';

/**
 * A truss bridge across the chasm: the deck is flush with the ground (y=620)
 * so the cart rolls straight on, and the truss hangs BELOW the deck (bottom
 * chord at y=676, above the chasm floor) — nothing stands on the road to
 * block the wheels. `linkType` 'beam' snaps under strain; 'strut' never snaps.
 * Returns the deck points and the diagonal links.
 */
export function buildTruss(world, linkType = 'beam') {
  const deckXs = [500, 543, 586, 629, 672, 715, 758, 800];
  const botXs = [543, 586, 629, 672, 715, 758];
  const deck = [];
  const bottom = [];
  // Pinned anchors bolted to the cliff lips.
  const anchorL = makePoint(500, GROUND_Y, 5, true);
  const anchorR = makePoint(800, GROUND_Y, 5, true);
  world.points.push(anchorL, anchorR);
  for (const x of deckXs) {
    const p = (x === 500) ? anchorL : (x === 800) ? anchorR : makePoint(x, GROUND_Y, 5);
    deck.push(p);
    if (p !== anchorL && p !== anchorR) world.points.push(p);
  }
  for (const x of botXs) {
    const p = makePoint(x, 676, 5);
    bottom.push(p);
    world.points.push(p);
  }
  const diagonals = [];
  const link = (a, b) => {
    const l = makeLink(a, b, linkType);
    world.links.push(l);
    return l;
  };
  for (let i = 0; i < deck.length - 1; i++) link(deck[i], deck[i + 1]);
  for (let i = 0; i < bottom.length - 1; i++) link(bottom[i], bottom[i + 1]);
  for (let i = 0; i < bottom.length; i++) link(bottom[i], deck[i + 1]);
  for (let i = 0; i < bottom.length; i++) {
    const d = link(bottom[i], deck[i + (i % 2 === 0 ? 2 : 0)]);
    diagonals.push(d);
  }
  return { deck, bottom, diagonals };
}

/**
 * A lean truss for the win scene: 11 links (44 material) — an efficient
 * bridge a skilled player would build, so the 3-star win is honest.
 */
export function buildLeanTruss(world) {
  const deckXs = [500, 575, 650, 725, 800];
  const deck = [];
  const anchorL = makePoint(500, GROUND_Y, 5, true);
  const anchorR = makePoint(800, GROUND_Y, 5, true);
  world.points.push(anchorL, anchorR);
  for (const x of deckXs) {
    const p = (x === 500) ? anchorL : (x === 800) ? anchorR : makePoint(x, GROUND_Y, 5);
    deck.push(p);
    if (p !== anchorL && p !== anchorR) world.points.push(p);
  }
  const bL = makePoint(575, 676, 5);
  const bR = makePoint(725, 676, 5);
  world.points.push(bL, bR);
  const link = (a, b) => {
    const l = makeLink(a, b, 'strut');
    world.links.push(l);
    return l;
  };
  for (let i = 0; i < deck.length - 1; i++) link(deck[i], deck[i + 1]);
  link(bL, bR);
  link(bL, deck[1]); link(bR, deck[3]);
  link(bL, deck[2]); link(bR, deck[2]);
  link(bL, deck[0]); link(bR, deck[4]);
  return 11;
}

/** Run the world `steps` times (or until it wins). */
function runSteps(world, steps) {
  for (let i = 0; i < steps && !world.won; i++) stepWorld(world);
}

/**
 * Stage the named scene on a fresh world and return the screen to draw.
 * cover: bridge truss, two diagonals pre-snapped, cart mid-gap on a sagging bridge.
 * build: tower half-built in build mode, toolbar front and centre.
 * flight: launch, ball arcing toward the ring past a taut catapult spring.
 * win: bridge with an unbreakable truss, cart across the flag, stars up.
 */
export function stageShot(name, world) {
  if (name === 'build') return stageBuild(world);
  if (name === 'flight') return stageFlight(world);
  if (name === 'win') return stageWin(world);
  return stageCover(world);
}

function stageCover(world) {
  const w = createWorld(0);
  Object.assign(world, w);
  const { diagonals } = buildTruss(world, 'beam');
  // Two diagonals near mid-gap are already snapped: the bridge sags as the
  // cart crosses — structure mid-collapse, cart in motion.
  diagonals[2].broken = true;
  diagonals[3].broken = true;
  world.spent = 96; // the truss: 24 beams x 4 material, honestly charged
  rebuildCircles(world);
  play(world);
  runSteps(world, 120); // 2.0s: cart mid-gap on the sagging deck
  return { screen: SCREEN_PLAY };
}

function stageBuild(world) {
  const w = createWorld(1);
  Object.assign(world, w);
  // A tower half-built: four crates stacked, braced with beams, a mast with
  // a ball on top, guy ropes out to ground anchors — the toolbar above it,
  // the target line behind.
  addBlock(world, 640, 598, 44);
  addBlock(world, 640, 554, 44);
  addBlock(world, 640, 510, 44);
  addBlock(world, 640, 466, 44);
  const a = makePoint(640, 444, 5);
  world.points.push(a);
  addBeam(world, 596, 576, 684, 532);
  addBeam(world, 684, 576, 596, 532);
  addBeam(world, 618, 444, 662, 444);
  addBeam(world, 640, 444, 640, 380, a, makePoint(640, 380, 5));
  addBall(world, 640, 364, 14);
  const anchorL = makePoint(520, GROUND_Y, 5, true);
  const anchorR = makePoint(760, GROUND_Y, 5, true);
  world.points.push(anchorL, anchorR);
  addRope(world, 640, 488, 520, GROUND_Y, a, anchorL);
  addRope(world, 640, 488, 760, GROUND_Y, a, anchorR);
  rebuildCircles(world);
  return { screen: SCREEN_PLAY };
}

function stageFlight(world) {
  const w = createWorld(2);
  Object.assign(world, w);
  // Catapult dressing: a mast beam on pinned anchors with a taut spring
  // from its top to a pinned ground anchor — a readable launch rig, clear
  // of the ball's flight path. The ball gets a real initial velocity.
  const mastBase = makePoint(120, GROUND_Y, 5, true);
  const mastTop = makePoint(120, 470, 5, true);
  const springEnd = makePoint(180, 550, 5, true);
  world.points.push(mastBase, mastTop, springEnd);
  addBeam(world, 120, GROUND_Y, 120, 470, mastBase, mastTop);
  addSpring(world, 120, 470, 180, 550, mastTop, springEnd);
  addBlock(world, 130, 598, 44);
  addBlock(world, 300, 598, 44);
  const ball = world.ball.points[0];
  ball.px = ball.x - (650 * STEP); // vx = +650 px/s
  ball.py = ball.y - (-1181 * STEP); // vy = -1181 px/s (up)
  rebuildCircles(world);
  play(world);
  runSteps(world, 70); // 1.17s: ball arcing down toward the ring
  return { screen: SCREEN_PLAY };
}

function stageWin(world) {
  const w = createWorld(0);
  Object.assign(world, w);
  buildLeanTruss(world); // unbreakable struts: the cart is guaranteed across
  world.spent = 44; // the lean truss: 11 links x 4 material, honestly charged
  rebuildCircles(world);
  play(world);
  runSteps(world, 1500); // until the cart passes the flag (win) or the cap
  return { screen: world.won ? SCREEN_WIN : SCREEN_PLAY };
}
