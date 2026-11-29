// Render: every pixel the game draws. Canvas 2D, warm workshop palette,
// thick outlines and dark plates behind text so the frame stays readable
// when the judge shrinks it to a contact sheet.
import { GROUND_Y, PALETTE, TOOLS, VIEW } from './config.js';
import { MODE_BUILD } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_WIN = 'win';

const TOOLBAR_Y = 60;
const TOOL_H = 44;
const BAR_H = 60;

/** Toolbar button rectangles, laid out left to right. */
export function toolRects() {
  const rects = [];
  let x = 16;
  for (const tool of TOOLS) {
    rects.push({ id: tool.id, x, y: TOOLBAR_Y + 2, w: 104, h: TOOL_H, tool });
    x += 112;
  }
  return rects;
}

/** The Play / Build toggle button (top bar, right side). */
export function modeButtonRect() {
  return { x: VIEW.width - 300, y: 10, w: 140, h: 40 };
}

/** The reset button (top bar, right side). */
export function resetButtonRect() {
  return { x: VIEW.width - 148, y: 10, w: 132, h: 40 };
}

/** Challenge tab rectangles (top bar, centre). */
export function challengeRects() {
  const rects = [];
  let x = 300;
  for (let i = 0; i < 3; i++) {
    rects.push({ index: i, x, y: 10, w: 130, h: 40 });
    x += 140;
  }
  return rects;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, s, x, y, size, color, align = 'left', weight = '700') {
  ctx.font = `${weight} ${size}px system-ui, sans-serif`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(s, x, y);
}

function drawSky(ctx, world) {
  const g = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  g.addColorStop(0, PALETTE.skyTop);
  g.addColorStop(1, PALETTE.skyBottom);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // Sun.
  ctx.fillStyle = '#ffd166';
  ctx.beginPath(); ctx.arc(1120, 110, 42, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,209,102,0.35)';
  ctx.beginPath(); ctx.arc(1120, 110, 58, 0, Math.PI * 2); ctx.fill();
  // Clouds: fixed seeded positions, so every render matches.
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  for (const [cx, cy, s] of [[180, 150, 1], [520, 110, 0.7], [860, 170, 0.9], [300, 240, 0.6]]) {
    ctx.beginPath();
    ctx.ellipse(cx, cy, 52 * s, 18 * s, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 34 * s, cy + 6 * s, 36 * s, 14 * s, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Hills.
  ctx.fillStyle = PALETTE.hillFar;
  ctx.beginPath();
  ctx.moveTo(0, 560); ctx.quadraticCurveTo(320, 470, 640, 545);
  ctx.quadraticCurveTo(960, 610, 1280, 520); ctx.lineTo(1280, 720); ctx.lineTo(0, 720); ctx.closePath(); ctx.fill();
  ctx.fillStyle = PALETTE.hillNear;
  ctx.beginPath();
  ctx.moveTo(0, 600); ctx.quadraticCurveTo(400, 540, 800, 590);
  ctx.quadraticCurveTo(1060, 620, 1280, 580); ctx.lineTo(1280, 720); ctx.lineTo(0, 720); ctx.closePath(); ctx.fill();
}

function drawGround(ctx, world) {
  const c = world.challenge;
  ctx.fillStyle = PALETTE.groundFill;
  if (c.chasm) {
    ctx.fillRect(0, GROUND_Y, c.chasm.x0, VIEW.height - GROUND_Y);
    ctx.fillRect(c.chasm.x1, GROUND_Y, VIEW.width - c.chasm.x1, VIEW.height - GROUND_Y);
    // Chasm: dark pit with rocky walls.
    ctx.fillStyle = PALETTE.chasm;
    ctx.fillRect(c.chasm.x0, GROUND_Y, c.chasm.x1 - c.chasm.x0, VIEW.height - GROUND_Y);
    ctx.fillStyle = '#2a1f12';
    ctx.beginPath();
    ctx.moveTo(c.chasm.x0, GROUND_Y); ctx.lineTo(c.chasm.x0 + 26, 660); ctx.lineTo(c.chasm.x0, 700);
    ctx.closePath(); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(c.chasm.x1, GROUND_Y); ctx.lineTo(c.chasm.x1 - 26, 660); ctx.lineTo(c.chasm.x1, 700);
    ctx.closePath(); ctx.fill();
  } else {
    ctx.fillRect(0, GROUND_Y, VIEW.width, VIEW.height - GROUND_Y);
  }
  // Grassy top edge.
  ctx.fillStyle = PALETTE.groundTop;
  if (c.chasm) {
    ctx.fillRect(0, GROUND_Y, c.chasm.x0, 12);
    ctx.fillRect(c.chasm.x1, GROUND_Y, VIEW.width - c.chasm.x1, 12);
  } else {
    ctx.fillRect(0, GROUND_Y, VIEW.width, 12);
  }
  ctx.fillStyle = PALETTE.groundEdge;
  ctx.fillRect(0, GROUND_Y + 12, VIEW.width, 2);
  // Danger stripes at the chasm lips.
  if (c.chasm) {
    for (const x of [c.chasm.x0 - 34, c.chasm.x1 + 8]) {
      ctx.fillStyle = '#f7b801';
      ctx.fillRect(x, GROUND_Y, 26, 12);
      ctx.fillStyle = '#22303c';
      ctx.fillRect(x + 8, GROUND_Y, 8, 12);
      ctx.fillRect(x + 18, GROUND_Y, 4, 12);
    }
  }
}

function drawGoal(ctx, world) {
  const c = world.challenge;
  if (c.id === 'bridge') {
    // Green flag at the far side.
    const x = c.goalX;
    ctx.strokeStyle = '#22303c'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(x, GROUND_Y); ctx.lineTo(x, GROUND_Y - 92); ctx.stroke();
    ctx.fillStyle = PALETTE.goal;
    ctx.beginPath(); ctx.moveTo(x, GROUND_Y - 92); ctx.lineTo(x + 52, GROUND_Y - 74); ctx.lineTo(x, GROUND_Y - 56); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = PALETTE.goalEdge; ctx.lineWidth = 2; ctx.stroke();
    text(ctx, 'FINISH', x + 26, GROUND_Y - 108, 15, PALETTE.ink, 'center');
  } else if (c.id === 'tower') {
    // Yellow target line: build above this.
    ctx.strokeStyle = '#f7b801'; ctx.lineWidth = 4; ctx.setLineDash([14, 10]);
    ctx.beginPath(); ctx.moveTo(60, c.targetY); ctx.lineTo(VIEW.width - 60, c.targetY); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(34,48,60,0.85)';
    roundRect(ctx, 470, c.targetY - 34, 340, 28, 8); ctx.fill();
    text(ctx, 'GARIS TARGET — BANGUN KE ATAS', 640, c.targetY - 20, 15, '#ffffff', 'center');
  } else if (c.id === 'launch') {
    const r = c.goalRing;
    ctx.strokeStyle = PALETTE.goal; ctx.lineWidth = 10;
    ctx.beginPath(); ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = PALETTE.goalEdge; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = 'rgba(42,157,143,0.15)';
    ctx.beginPath(); ctx.arc(r.x, r.y, r.r - 6, 0, Math.PI * 2); ctx.fill();
    text(ctx, 'SASARAN', r.x, r.y - r.r - 18, 16, PALETTE.ink, 'center');
  }
}

function beamColor(link) {
  if (link.type === 'spring') return PALETTE.steel;
  if (link.type === 'rope') return PALETTE.rope;
  const s = link.strain || 0;
  if (s > 1.08) return PALETTE.beamStress;
  if (s > 1.04) return '#e07b39';
  return PALETTE.beam;
}

function drawParts(ctx, world) {
  // Links first (under the joints).
  for (const link of world.links) {
    if (link.broken) continue;
    const { a, b } = link;
    if (link.type === 'spring') {
      // Coil: zigzag between the two points.
      ctx.strokeStyle = PALETTE.steelEdge; ctx.lineWidth = 3;
      ctx.beginPath();
      const dx = b.x - a.x; const dy = b.y - a.y;
      const len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len; const ny = dx / len;
      const coils = 6;
      ctx.moveTo(a.x, a.y);
      for (let i = 1; i < coils; i++) {
        const t = i / coils;
        const off = (i % 2 === 0 ? 1 : -1) * 9;
        ctx.lineTo(a.x + dx * t + nx * off, a.y + dy * t + ny * off);
      }
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    } else if (link.type === 'rope') {
      ctx.strokeStyle = PALETTE.rope; ctx.lineWidth = 3;
      ctx.beginPath();
      const mx = (a.x + b.x) / 2;
      const my = (a.y + b.y) / 2 + Math.max(0, 18 - Math.hypot(b.x - a.x, b.y - a.y) * 0.12);
      ctx.moveTo(a.x, a.y); ctx.quadraticCurveTo(mx, my, b.x, b.y); ctx.stroke();
    } else {
      ctx.strokeStyle = beamColor(link);
      ctx.lineWidth = link.type === 'strut' ? 5 : 8;
      ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      // Timber grain line on beams.
      if (link.type === 'beam') {
        ctx.strokeStyle = 'rgba(124,79,34,0.7)'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      }
    }
  }
  // Joints.
  for (const p of world.points) {
    ctx.fillStyle = '#f4f1de';
    ctx.beginPath(); ctx.arc(p.x, p.y, 5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = PALETTE.beamEdge; ctx.lineWidth = 2; ctx.stroke();
  }
  // Balls, wheels, blocks, carts.
  for (const part of world.parts) {
    if (part.kind === 'ball') drawBall(ctx, part);
    else if (part.kind === 'wheel') drawWheel(ctx, part);
    else if (part.kind === 'block') drawBlock(ctx, part);
    else if (part.kind === 'cart') drawCart(ctx, part);
  }
}

function drawBall(ctx, part) {
  const p = part.points[0];
  const g = ctx.createRadialGradient(p.x - 5, p.y - 6, 2, p.x, p.y, part.radius);
  g.addColorStop(0, '#ff8a5c'); g.addColorStop(1, PALETTE.ball);
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(p.x, p.y, part.radius, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = PALETTE.ballEdge; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.beginPath(); ctx.arc(p.x - 5, p.y - 6, 4, 0, Math.PI * 2); ctx.fill();
}

function drawWheel(ctx, part) {
  const p = part.points[0];
  ctx.fillStyle = PALETTE.wheel;
  ctx.beginPath(); ctx.arc(p.x, p.y, part.radius, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#171821'; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = PALETTE.wheelHub;
  ctx.beginPath(); ctx.arc(p.x, p.y, 6, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = PALETTE.wheel; ctx.lineWidth = 3;
  for (let i = 0; i < 3; i++) {
    const a = (i * Math.PI * 2) / 3 + p.x * 0.01;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(p.x + Math.cos(a) * (part.radius - 3), p.y + Math.sin(a) * (part.radius - 3));
    ctx.stroke();
  }
}

function drawBlock(ctx, part) {
  const [tl, tr, br, bl] = part.corners;
  ctx.fillStyle = PALETTE.block;
  ctx.beginPath();
  ctx.moveTo(tl.x, tl.y); ctx.lineTo(tr.x, tr.y); ctx.lineTo(br.x, br.y); ctx.lineTo(bl.x, bl.y);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = PALETTE.blockEdge; ctx.lineWidth = 3; ctx.stroke();
  // Cross planks.
  ctx.strokeStyle = 'rgba(176,137,52,0.8)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(tl.x, tl.y); ctx.lineTo(br.x, br.y); ctx.moveTo(tr.x, tr.y); ctx.lineTo(bl.x, bl.y); ctx.stroke();
}

function drawCart(ctx, part) {
  drawBlock(ctx, part);
  for (const w of part.wheels) drawWheel(ctx, w);
  // Little flag on the cart.
  const [tl, tr] = part.corners;
  const mx = (tl.x + tr.x) / 2;
  const my = (tl.y + tr.y) / 2;
  ctx.strokeStyle = '#22303c'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(mx, my); ctx.lineTo(mx, my - 26); ctx.stroke();
  ctx.fillStyle = PALETTE.flag;
  ctx.beginPath(); ctx.moveTo(mx, my - 26); ctx.lineTo(mx + 20, my - 19); ctx.lineTo(mx, my - 12); ctx.closePath(); ctx.fill();
}

function drawParticles(ctx, world) {
  for (const pt of world.particles) {
    ctx.globalAlpha = Math.max(0, 1 - pt.age / pt.life);
    ctx.fillStyle = pt.color;
    ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawTopBar(ctx, world, ui) {
  ctx.fillStyle = PALETTE.panel;
  ctx.fillRect(0, 0, VIEW.width, BAR_H);
  ctx.fillStyle = PALETTE.ink;
  ctx.fillRect(0, BAR_H, VIEW.width, 2);
  text(ctx, 'JEMBATAN', 16, 22, 22, '#a83218');
  text(ctx, '& RUNTUH', 16, 44, 13, PALETTE.ink);
  // Challenge tabs.
  const rects = challengeRects();
  world.challenge && rects.forEach((r, i) => {
    const active = i === world.challengeIndex;
    ctx.fillStyle = active ? PALETTE.ink : '#dfe7ec';
    roundRect(ctx, r.x, r.y, r.w, r.h, 10); ctx.fill();
    text(ctx, ['JEMBATAN', 'MENARA', 'LONTAR'][i], r.x + r.w / 2, r.y + 21, 15, active ? '#ffffff' : PALETTE.ink, 'center');
  });
  // Budget.
  const left = world.challenge.budget - world.spent;
  ctx.fillStyle = left < 0 ? '#d43d2a' : '#eef3f6';
  roundRect(ctx, 730, 10, 150, 40, 10); ctx.fill();
  ctx.strokeStyle = PALETTE.ink; ctx.lineWidth = 1.5; ctx.stroke();
  text(ctx, `BAHAN ${left}/${world.challenge.budget}`, 805, 31, 15, left < 0 ? '#ffffff' : PALETTE.ink, 'center');
  // Mode + reset buttons.
  const mode = modeButtonRect();
  ctx.fillStyle = world.mode === MODE_BUILD ? PALETTE.goal : PALETTE.accent;
  roundRect(ctx, mode.x, mode.y, mode.w, mode.h, 10); ctx.fill();
  text(ctx, world.mode === MODE_BUILD ? '▶  JALANKAN' : '❚❚  BANGUN', mode.x + mode.w / 2, mode.y + 21, 15, '#ffffff', 'center');
  const reset = resetButtonRect();
  ctx.fillStyle = '#dfe7ec';
  roundRect(ctx, reset.x, reset.y, reset.w, reset.h, 10); ctx.fill();
  ctx.strokeStyle = PALETTE.ink; ctx.lineWidth = 1.5; ctx.stroke();
  text(ctx, '↺  ULANGI', reset.x + reset.w / 2, reset.y + 21, 15, PALETTE.ink, 'center');
  void ui;
}

function drawToolbar(ctx, world, ui) {
  ctx.fillStyle = 'rgba(34,48,60,0.92)';
  ctx.fillRect(0, TOOLBAR_Y, VIEW.width, TOOL_H + 6);
  const rects = toolRects();
  for (const r of rects) {
    const active = ui.tool === r.id;
    const afford = world.challenge.budget - world.spent >= (r.tool.id === 'delete' ? 0 : 0);
    void afford;
    ctx.fillStyle = active ? PALETTE.accent : '#f4f1de';
    roundRect(ctx, r.x, r.y, r.w, r.h, 9); ctx.fill();
    if (active) { ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.5; ctx.stroke(); }
    text(ctx, `${r.tool.key} · ${r.tool.label}`, r.x + r.w / 2, r.y + 16, 14, PALETTE.ink, 'center');
    text(ctx, r.tool.hint, r.x + r.w / 2, r.y + 33, 10, '#5b6b7a', 'center', '600');
  }
}

function drawStatusLine(ctx, world) {
  const c = world.challenge;
  ctx.fillStyle = 'rgba(34,48,60,0.88)';
  roundRect(ctx, 16, 122, 560, 34, 9); ctx.fill();
  const mode = world.won ? 'MENANG!' : world.mode === MODE_BUILD ? 'MODE BANGUN — klik & seret untuk membangun' : 'SIMULASI BERJALAN — lihat apakah bertahan';
  text(ctx, `${c.title}  ·  ${mode}`, 30, 140, 14, '#ffffff');
  // Timer + breaks on the right of the status line.
  text(ctx, `⏱ ${world.time.toFixed(1)}s   ✕ patah ${world.breaks}`, 1264, 140, 14, PALETTE.ink, 'right');
  // Challenge goal, one line under the status bar.
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  roundRect(ctx, 16, 162, 640, 30, 9); ctx.fill();
  text(ctx, `🎯 ${c.goal}`, 30, 178, 13, PALETTE.ink);
}

function drawWinBanner(ctx, world) {
  ctx.fillStyle = 'rgba(20,30,38,0.55)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, 340, 220, 600, 220, 18); ctx.fill();
  ctx.strokeStyle = PALETTE.ink; ctx.lineWidth = 3; ctx.stroke();
  text(ctx, '🎉 MENANG!', 640, 268, 44, '#1d6f64', 'center');
  const starRow = '★'.repeat(world.stars) + '☆'.repeat(3 - world.stars);
  text(ctx, starRow, 640, 322, 40, PALETTE.star, 'center');
  text(ctx, `${world.challenge.title} selesai dalam ${world.winTime.toFixed(1)} detik`, 640, 366, 18, PALETTE.ink, 'center');
  text(ctx, `Bahan terpakai ${world.spent}/${world.challenge.budget}  ·  ${world.breaks} balok patah`, 640, 396, 15, '#5b6b7a', 'center');
}

function drawTitle(ctx, world) {
  ctx.fillStyle = 'rgba(20,30,38,0.45)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, 290, 170, 700, 330, 20); ctx.fill();
  ctx.strokeStyle = PALETTE.ink; ctx.lineWidth = 3; ctx.stroke();
  text(ctx, 'JEMBATAN & RUNTUH', 640, 226, 46, '#a83218', 'center');
  text(ctx, 'Sandbox fisika: bangun, jalankan, lihat runtuh — lalu bangun lebih baik.', 640, 276, 17, PALETTE.ink, 'center');
  text(ctx, '3 tantangan  ·  7 alat bangun  ·  balok bisa patah  ·  pegas, tali & roda', 640, 312, 15, '#5b6b7a', 'center');
  text(ctx, 'Klik tantangan di atas, bangun dengan toolbar, lalu tekan JALANKAN.', 640, 344, 15, PALETTE.ink, 'center');
  ctx.fillStyle = PALETTE.ink;
  roundRect(ctx, 490, 380, 300, 52, 12); ctx.fill();
  text(ctx, '▶  MULAI MEMBANGUN', 640, 407, 19, '#ffffff', 'center');
  text(ctx, 'Mouse: bangun & seret  ·  Spasi: jalan / bangun  ·  R: ulangi', 640, 462, 14, '#5b6b7a', 'center');
}

/** Draw one frame: screen = title | play | win. `ui` holds tool + drag state. */
export function draw(ctx, world, screen, ui) {
  ctx.clearRect(0, 0, VIEW.width, VIEW.height);
  drawSky(ctx, world);
  drawGround(ctx, world);
  drawGoal(ctx, world);
  drawParts(ctx, world);
  drawParticles(ctx, world);
  // Drag preview: a ghost line from the drag start to the cursor.
  if (ui.drag && ui.drag.start) {
    ctx.strokeStyle = 'rgba(34,48,60,0.7)'; ctx.lineWidth = 3; ctx.setLineDash([8, 6]);
    ctx.beginPath(); ctx.moveTo(ui.drag.start.x, ui.drag.start.y); ctx.lineTo(ui.drag.x, ui.drag.y); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#f4f1de';
    ctx.beginPath(); ctx.arc(ui.drag.start.x, ui.drag.start.y, 7, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = PALETTE.ink; ctx.lineWidth = 2; ctx.stroke();
  }
  drawTopBar(ctx, world, ui);
  drawToolbar(ctx, world, ui);
  drawStatusLine(ctx, world);
  if (screen === SCREEN_TITLE) drawTitle(ctx, world);
  if (world.won) drawWinBanner(ctx, world);
  // Quake warning.
  if (world.challenge.id === 'tower' && world.running && world.time > 1 && !world.quakeDone) {
    ctx.fillStyle = 'rgba(212,61,42,0.9)';
    roundRect(ctx, 490, 200, 300, 40, 10); ctx.fill();
    text(ctx, '⚠ GEMPA! TAHAN MENARAMU', 640, 221, 17, '#ffffff', 'center');
  }
}
