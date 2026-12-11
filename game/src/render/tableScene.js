// The table as the camera sees it: room, cabinet, rails, the painted and cracking playfield, and
// every piece of hardware standing on it, drawn in the order the lens would meet them. All positions
// come from the same numbers the physics runs on, projected through the same pinhole camera.

import { COLORS, TABLE, BUMPERS, DROP_TARGETS, STANDUPS, RAMPS, ORBITS, TOP_LANES, FLIPPERS, FRAME } from '../config.js';
import { polygon, ring, line, text, glow, steelBall } from './painter.js';

const TAU = Math.PI * 2;

function disc(cam, cx, cy, r, z, n = 22) {
  const pts = [];
  for (let i = 0; i < n; i += 1) {
    const a = (i / n) * TAU;
    pts.push(cam.project(cx + Math.cos(a) * r, cy + Math.sin(a) * r, z));
  }
  return pts;
}

/** Text lying flat on the playfield, sheared and scaled by the camera at that point. */
export function surfaceText(ctx, cam, str, x, y, h, opts = {}) {
  const {
    color = COLORS.art,
    weight = '800',
    font = '"Segoe UI", system-ui, sans-serif',
    align = 'left',
    alpha = 1,
    spacing = 0.12,
  } = opts;
  const F = 100;
  const p0 = cam.project(x, y);
  const px = cam.project(x + 1, y);
  const py = cam.project(x, y + 1);
  const k = h / F;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.transform(
    (px.x - p0.x) * k,
    (px.y - p0.y) * k,
    -(py.x - p0.x) * k,
    -(py.y - p0.y) * k,
    p0.x,
    p0.y,
  );
  ctx.font = `${weight} ${F}px ${font}`;
  if ('letterSpacing' in ctx) ctx.letterSpacing = `${F * spacing}px`;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = color;
  ctx.fillText(str, 0, 0);
  ctx.restore();
}

function drawRoom(ctx) {
  const g = ctx.createLinearGradient(0, 0, 0, FRAME.height);
  g.addColorStop(0, '#04070a');
  g.addColorStop(0.45, '#07131a');
  g.addColorStop(1, '#020506');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, FRAME.width, FRAME.height);

  // A cold lamp over the machine, and a warm one at the floor.
  const lamp = ctx.createRadialGradient(FRAME.width * 0.5, -60, 40, FRAME.width * 0.5, -60, 520);
  lamp.addColorStop(0, 'rgba(80,196,190,0.30)');
  lamp.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = lamp;
  ctx.fillRect(0, 0, FRAME.width, FRAME.height);

  glow(ctx, FRAME.width * 0.5, FRAME.height * 1.04, 520, 'rgba(200,120,40,0.22)', 0.9);

  // Faint workshop grid on the wall behind.
  ctx.save();
  ctx.globalAlpha = 0.06;
  ctx.strokeStyle = '#7fd8d0';
  ctx.lineWidth = 1;
  for (let x = -FRAME.width; x < FRAME.width * 2; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, FRAME.height);
    ctx.stroke();
  }
  for (let y = 0; y < FRAME.height; y += 64) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(FRAME.width, y);
    ctx.stroke();
  }
  ctx.restore();

  const vig = ctx.createRadialGradient(FRAME.width / 2, FRAME.height / 2, FRAME.height * 0.42, FRAME.width / 2, FRAME.height / 2, FRAME.height * 1.05);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(0,0,0,0.85)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, FRAME.width, FRAME.height);
}

/** A raised prism: the four vertical faces between two horizontal loops, plus the top face. */
function prismSide(ctx, cam, loop, z0, z1, fillTop, fillSide, edge = null) {
  const bottom = loop.map((p) => cam.project(p.x, p.y, z0));
  const top = loop.map((p) => cam.project(p.x, p.y, z1));
  polygon(ctx, top, fillTop, edge, 1);
  for (let i = 0; i < loop.length; i += 1) {
    const j = (i + 1) % loop.length;
    polygon(ctx, [bottom[i], bottom[j], top[j], top[i]], fillSide, null);
  }
}

function drawCabinet(ctx, cam) {
  const near = -330;
  const far = 1230;
  const halfX = 560;
  const deck = [
    { x: -halfX, y: near },
    { x: halfX, y: near },
    { x: halfX, y: far },
    { x: -halfX, y: far },
  ].map((p) => cam.project(p.x, p.y, 0));

  // The deck: dark, with a sheen toward the far end where the lamp hits it.
  const bounds = deck.reduce((acc, p) => ({
    minX: Math.min(acc.minX, p.x), maxX: Math.max(acc.maxX, p.x),
    minY: Math.min(acc.minY, p.y), maxY: Math.max(acc.maxY, p.y),
  }), { minX: Infinity, maxX: -Infinity, minY: Infinity, maxY: -Infinity });
  const grad = ctx.createLinearGradient(0, bounds.maxY, 0, bounds.minY);
  grad.addColorStop(0, '#0d1418');
  grad.addColorStop(0.55, '#141d23');
  grad.addColorStop(1, '#1d2a30');
  polygon(ctx, deck, grad);

  // Wide painted band around the playfield: hazard amber on charcoal.
  const bandOuter = [
    { x: -470, y: near + 40 }, { x: 470, y: near + 40 },
    { x: 470, y: 1080 }, { x: -470, y: 1080 },
  ];
  const bandInner = [
    { x: -340, y: 10 }, { x: 340, y: 10 }, { x: 340, y: 872 }, { x: -340, y: 872 },
  ];
  ring(
    ctx,
    bandOuter.map((p) => cam.project(p.x, p.y, 0)),
    bandInner.map((p) => cam.project(p.x, p.y, 0)),
    'rgba(30,42,49,0.95)',
  );

  // Stripes along the outside of the band, drawn in table space so they follow the perspective.
  for (let y = -240; y < 1050; y += 46) {
    for (const side of [-1, 1]) {
      const a = cam.project(side * 492, y, 0);
      const b = cam.project(side * 462, y + 26, 0);
      const c = cam.project(side * 462, y + 40, 0);
      const d = cam.project(side * 492, y + 14, 0);
      polygon(ctx, [a, b, c, d], side < 0 ? 'rgba(201,138,43,0.20)' : 'rgba(201,138,43,0.14)');
    }
  }

  // Cabinet walls: the machine has a body, not just a picture of a table.
  prismSide(
    ctx,
    cam,
    [{ x: -halfX, y: near }, { x: halfX, y: near }, { x: halfX, y: far }, { x: -halfX, y: far }],
    -130,
    0,
    'rgba(20,30,36,0.0)',
    'rgba(8,12,15,0.9)',
  );

  // Side art: tall panels with chevrons and the machine's mark.
  for (const side of [-1, 1]) {
    const a = cam.project(side * 520, 120, 0);
    const b = cam.project(side * 520, 900, 0);
    const c = cam.project(side * 520, 900, 96);
    const d = cam.project(side * 520, 120, 96);
    polygon(ctx, [a, b, c, d], side < 0 ? 'rgba(18,28,34,0.92)' : 'rgba(14,22,27,0.92)');
    // Chevrons climb the panel.
    for (let i = 0; i < 7; i += 1) {
      const y = 200 + i * 96;
      const p1 = cam.project(side * 522, y, 40);
      const p2 = cam.project(side * 522, y + 34, 40);
      const p3 = cam.project(side * 522, y + 34, 66);
      const p4 = cam.project(side * 522, y, 66);
      polygon(ctx, [p1, p2, p3, p4], 'rgba(201,138,43,0.28)');
    }
    // Serial plate.
    const sx = cam.project(side * 522, 140, 78);
    text(ctx, side < 0 ? 'SN 000-347' : 'NO WARRANTY', sx.x, sx.y, {
      size: 9, color: 'rgba(230,180,110,0.75)', align: 'center', spacing: 1.6,
    });
  }

  // The apron at the near end: title plate, ball docket, and a service stamp.
  const apron = [
    cam.project(-470, -330, 0), cam.project(470, -330, 0),
    cam.project(470, -120, 0), cam.project(-470, -120, 0),
  ];
  polygon(ctx, apron, 'rgba(12,19,23,0.96)', 'rgba(120,170,180,0.22)', 1);
  const titleY = cam.project(0, -196, 0);
  text(ctx, 'THE TABLE REMEMBERS', 0, 0, { size: 0, color: 'transparent' });
  // The title is drawn flat on the apron, in the same perspective as everything else.
  surfaceText(ctx, cam, 'THE TABLE REMEMBERS', -300, -222, 34, { color: 'rgba(240,162,58,0.92)', alpha: 0.95 });
  surfaceText(ctx, cam, 'MODEL 347 · SELF-DEGRADING PINBALL', -300, -256, 13, { color: 'rgba(190,220,225,0.5)', weight: '600' });
  return { bounds, titleY };
}

function drawRails(ctx, cam, table) {
  const outline = table.outline;
  const wallH = TABLE.wallHeight;
  // The steel wall around the playfield, seen from above: a band whose inner edge is the outline.
  const outer = outline.map((p) => {
    const cx = 0;
    const cy = 430;
    const dx = p.x - cx;
    const dy = p.y - cy;
    const d = Math.hypot(dx, dy) || 1;
    return { x: p.x + (dx / d) * 16, y: p.y + (dy / d) * 16 };
  });
  const inner = outline;
  const inner0 = inner.map((p) => cam.project(p.x, p.y, 0));
  const innerT = inner.map((p) => cam.project(p.x, p.y, wallH));
  const outerT = outer.map((p) => cam.project(p.x, p.y, wallH));

  // Outer band top (the polished cap).
  ring(ctx, outerT, innerT, '#25333b');
  // Inner face of the wall, down to the surface.
  for (let i = 0; i < inner.length; i += 1) {
    const j = (i + 1) % inner.length;
    polygon(ctx, [inner0[i], inner0[j], innerT[j], innerT[i]], 'rgba(18,30,36,0.95)');
  }
  // Highlight along the inner cap edge.
  ctx.beginPath();
  ctx.moveTo(innerT[0].x, innerT[0].y);
  for (let i = 1; i < innerT.length; i += 1) ctx.lineTo(innerT[i].x, innerT[i].y);
  ctx.closePath();
  ctx.strokeStyle = 'rgba(160,215,220,0.5)';
  ctx.lineWidth = 1.4;
  ctx.stroke();
}

/** The playfield art: paint, stencils, and the damage that eats into it. */
function drawSurface(ctx, cam, game) {
  const table = game.table;
  const outlinePts = table.outline.map((p) => cam.project(p.x, p.y, 0));
  const b = outlinePts.reduce((acc, p) => ({
    minY: Math.min(acc.minY, p.y), maxY: Math.max(acc.maxY, p.y),
  }), { minY: Infinity, maxY: -Infinity });

  const g = ctx.createLinearGradient(0, b.maxY, 0, b.minY);
  g.addColorStop(0, '#0b171d');
  g.addColorStop(0.5, '#0e1e24');
  g.addColorStop(1, '#123039');
  polygon(ctx, outlinePts, g);

  // Painted lanes: a teal wash down each orbit lane.
  for (const side of [-1, 1]) {
    const lane = [
      { x: side * 258, y: 120 }, { x: side * 300, y: 120 },
      { x: side * 300, y: 700 }, { x: side * 258, y: 700 },
    ].map((p) => cam.project(p.x, p.y, 0));
    polygon(ctx, lane, 'rgba(36,110,106,0.35)');
  }

  // The pop bumper zone: a painted ring around the cluster.
  polygon(ctx, disc(cam, 0, 592, 168, 0), 'rgba(20,70,70,0.30)');
  ctx.beginPath();
  const ringPts = disc(cam, 0, 592, 168, 0, 48);
  ctx.moveTo(ringPts[0].x, ringPts[0].y);
  for (const p of ringPts) ctx.lineTo(p.x, p.y);
  ctx.closePath();
  ctx.strokeStyle = 'rgba(69,214,196,0.32)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Target bank paint.
  const bank = [
    { x: -150, y: DROP_TARGETS.y - 26 }, { x: 150, y: DROP_TARGETS.y - 26 },
    { x: 150, y: DROP_TARGETS.y + 26 }, { x: -150, y: DROP_TARGETS.y + 26 },
  ].map((p) => cam.project(p.x, p.y, 0));
  polygon(ctx, bank, 'rgba(90,40,28,0.28)', 'rgba(224,83,58,0.3)', 1.2);

  // Ramp mouths: painted chevrons pointing in.
  for (const def of RAMPS.defs) {
    const dir = def.mouth.x < 0 ? 1 : -1;
    for (let k = 0; k < 3; k += 1) {
      const y = def.mouth.y - 40 - k * 26;
      const pts = [
        { x: def.mouth.x + dir * 30, y },
        { x: def.mouth.x + dir * 58, y: y + 14 },
        { x: def.mouth.x + dir * 30, y: y + 28 },
      ].map((p) => cam.project(p.x, p.y, 0));
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      ctx.lineTo(pts[1].x, pts[1].y);
      ctx.lineTo(pts[2].x, pts[2].y);
      ctx.strokeStyle = 'rgba(240,162,58,0.28)';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }

  // Stencils on the surface.
  surfaceText(ctx, cam, 'RAMP', -206, 612, 22, { color: 'rgba(240,162,58,0.4)', align: 'center' });
  surfaceText(ctx, cam, 'RAMP', 206, 612, 22, { color: 'rgba(240,162,58,0.4)', align: 'center' });
  surfaceText(ctx, cam, 'ORBIT', -278, 470, 15, { color: 'rgba(69,214,196,0.35)', align: 'center' });
  surfaceText(ctx, cam, 'ORBIT', 278, 470, 15, { color: 'rgba(69,214,196,0.35)', align: 'center' });
  surfaceText(ctx, cam, 'POP', 0, 690, 16, { color: 'rgba(69,214,196,0.28)', align: 'center' });
  surfaceText(ctx, cam, 'DROP', 0, 392, 16, { color: 'rgba(224,83,58,0.32)', align: 'center' });
  surfaceText(ctx, cam, 'JACKPOT', 0, 748, 20, { color: 'rgba(240,162,58,0.34)', align: 'center' });
  surfaceText(ctx, cam, 'INSPECTED · NO WARRANTY', 0, 250, 13, { color: 'rgba(180,205,210,0.22)', align: 'center' });
  surfaceText(ctx, cam, 'KEEP THE BALL ALIVE. IT REMEMBERS.', 0, 214, 11, { color: 'rgba(180,205,210,0.16)', align: 'center' });

  // Degradation: the surface visibly scars as the condition falls. Seeded, so it is the same
  // damage every frame, and it grows as more is lost.
  const lost = Math.max(0, 100 - game.damage.condition);
  if (lost > 1) {
    const a = Math.min(0.9, lost / 60);
    let seed = 1337;
    const rnd = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    const cracks = Math.round(6 + lost * 0.6);
    for (let i = 0; i < cracks; i += 1) {
      const x0 = (rnd() - 0.5) * 520;
      const y0 = 80 + rnd() * 660;
      const len = 40 + rnd() * 90;
      const ang = rnd() * TAU;
      const pts = [cam.project(x0, y0, 0)];
      let x = x0;
      let y = y0;
      let a2 = ang;
      for (let k = 0; k < 4; k += 1) {
        a2 += (rnd() - 0.5) * 1.1;
        x += Math.cos(a2) * (len / 4);
        y += Math.sin(a2) * (len / 4);
        pts.push(cam.project(x, y, 0));
      }
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (const p of pts) ctx.lineTo(p.x, p.y);
      ctx.strokeStyle = `rgba(6,10,12,${0.35 + a * 0.4})`;
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }
    // Scorch smudges over the worn zones.
    for (let i = 0; i < 4; i += 1) {
      const p = cam.project((rnd() - 0.5) * 460, 120 + rnd() * 620, 0);
      glow(ctx, p.x, p.y, 30 + rnd() * 40, 'rgba(0,0,0,0.9)', a * 0.55);
    }
    // Grime creeping in from the near end.
    const grime = ctx.createLinearGradient(0, b.maxY, 0, b.maxY - 220);
    grime.addColorStop(0, `rgba(8,6,4,${0.1 + a * 0.4})`);
    grime.addColorStop(1, 'rgba(8,6,4,0)');
    ctx.fillStyle = grime;
    polygon(ctx, outlinePts.slice(0), grime);
  }
}

function laneRails(ctx, cam, table) {
  const h = 46;
  for (const s of table.segments) {
    if (!s.a || s.tag !== 'wall') continue;
    // Only the lane rails and dividers rise: skip the outer wall, which has its own band.
    const isRail = (Math.abs(s.a.x) === 244 && Math.abs(s.b.x) === 244) ||
      (Math.abs(s.a.x) === 90 && Math.abs(s.b.x) === 90) ||
      (s.a.x === 244 && s.b.x === 186);
    if (!isRail) continue;
    const a0 = cam.project(s.a.x, s.a.y, 0);
    const b0 = cam.project(s.b.x, s.b.y, 0);
    const a1 = cam.project(s.a.x, s.a.y, h);
    const b1 = cam.project(s.b.x, s.b.y, h);
    polygon(ctx, [a0, b0, b1, a1], 'rgba(28,42,50,0.96)');
    polygon(ctx, [a0, b0, b1, a1], null, 'rgba(150,190,200,0.35)', 1);
    // Polished cap.
    const cap = 5;
    const a2 = cam.project(s.a.x + cap, s.a.y, h);
    const b2 = cam.project(s.b.x + cap, s.b.y, h);
    const a3 = cam.project(s.a.x - cap, s.a.y, h);
    const b3 = cam.project(s.b.x - cap, s.b.y, h);
    polygon(ctx, [a3, b3, b2, a2], 'rgba(120,150,162,0.85)');
  }
}

function cylinder(ctx, cam, cx, cy, r, h, opts = {}) {
  const { top = '#3a4c56', side = '#16232a', rim = null, n = 20 } = opts;
  const base = disc(cam, cx, cy, r, 0, n);
  const head = disc(cam, cx, cy, r, h, n);
  for (let i = 0; i < base.length; i += 1) {
    const j = (i + 1) % base.length;
    polygon(ctx, [base[i], base[j], head[j], head[i]], side);
  }
  polygon(ctx, head, top, rim, 1);
  return { base, head };
}

function drawBumpers(ctx, cam, game) {
  for (const b of game.bumpers.list) {
    const broken = game.damage.isBroken(b.key);
    const flash = b.flash;
    if (!broken && flash > 0) {
      const p = cam.project(b.x, b.y, BUMPERS.height);
      glow(ctx, p.x, p.y, 74 * cam.project(b.x, b.y, 0).s * 1.4 + 26, 'rgba(240,162,58,0.9)', 0.5 * flash);
    }
    cylinder(ctx, cam, b.x, b.y, BUMPERS.radius, BUMPERS.height * (broken ? 0.6 : 1), {
      top: broken ? '#1d262b' : flash > 0.2 ? '#f0b04a' : '#2f464f',
      side: broken ? '#101a1e' : '#162830',
      rim: broken ? 'rgba(110,90,70,0.5)' : 'rgba(180,220,225,0.45)',
    });
    const cap = cam.project(b.x, b.y, BUMPERS.height * (broken ? 0.6 : 1));
    const r = BUMPERS.radius * cap.s * 0.52;
    ctx.beginPath();
    ctx.arc(cap.x, cap.y, r, 0, TAU);
    ctx.fillStyle = broken ? 'rgba(30,30,30,0.9)' : flash > 0.2 ? '#fff6dd' : '#0c1418';
    ctx.fill();
    if (broken) {
      // A dead bumper wears an X.
      ctx.strokeStyle = 'rgba(224,83,58,0.85)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cap.x - r, cap.y - r);
      ctx.lineTo(cap.x + r, cap.y + r);
      ctx.moveTo(cap.x + r, cap.y - r);
      ctx.lineTo(cap.x - r, cap.y + r);
      ctx.stroke();
    } else {
      text(ctx, String(b.index + 1), cap.x, cap.y + r * 0.55, {
        size: Math.max(8, r * 1.1), color: flash > 0.2 ? '#5a3a10' : 'rgba(240,162,58,0.8)', align: 'center', weight: '800',
      });
    }
  }
}

function drawTargets(ctx, cam, game) {
  const t = game.targets;
  for (const d of t.drops) {
    const h = d.down ? 6 : 26;
    const w = DROP_TARGETS.halfWidth;
    const a = cam.project(d.x - w, d.y, 0);
    const b = cam.project(d.x + w, d.y, 0);
    const c = cam.project(d.x + w, d.y, h);
    const e = cam.project(d.x - w, d.y, h);
    polygon(ctx, [a, b, c, e], d.down ? 'rgba(50,26,20,0.75)' : d.flash > 0.2 ? '#ffd27a' : '#8a2f20', 'rgba(0,0,0,0.5)', 1);
    if (!d.down) {
      const p = cam.project(d.x, d.y, h * 0.55);
      text(ctx, String(d.index + 1), p.x, p.y + 4, {
        size: Math.max(8, 16 * p.s * 0.9), color: 'rgba(255,235,210,0.9)', align: 'center', weight: '800',
      });
    }
  }
  for (const s of t.standups) {
    const h = s.flash > 0.2 ? 34 : 22;
    cylinder(ctx, cam, s.x, s.y, STANDUPS.radius, h, {
      top: s.flash > 0.2 ? '#ffd27a' : '#2c4149',
      side: '#141f24',
      rim: 'rgba(200,230,235,0.4)',
    });
  }
}

function drawSlings(ctx, cam, game) {
  for (const s of game.table.slings) {
    const { x, y, r } = s.seat;
    const h = 16;
    // A post with a rubber ring around it: the ring is what the ball hits.
    cylinder(ctx, cam, x, y, r * 0.62, h + 6, { top: '#20323a', side: '#0e171b', rim: 'rgba(150,190,200,0.35)' });
    const base = cam.project(x, y, h);
    const ringR = r * base.s;
    ctx.beginPath();
    ctx.ellipse(base.x, base.y, ringR, ringR * 0.62, 0, 0, Math.PI * 2);
    ctx.strokeStyle = '#e8902c';
    ctx.lineWidth = Math.max(3, r * base.s * 0.34);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(base.x, base.y, ringR, ringR * 0.62, 0, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255,220,150,0.35)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
}

function drawFlippers(ctx, cam, game) {
  for (const side of [-1, 1]) {
    const pose = game.flippers.pose(side);
    const h = 14;
    const a0 = cam.project(pose.pivot.x, pose.pivot.y, 0);
    const b0 = cam.project(pose.tip.x, pose.tip.y, 0);
    const a1 = cam.project(pose.pivot.x, pose.pivot.y, h);
    const b1 = cam.project(pose.tip.x, pose.tip.y, h);
    const w0 = FLIPPERS.radius * a0.s;
    const w1 = FLIPPERS.radius * b0.s;
    // Body of the flipper: a tapered capsule.
    ctx.beginPath();
    ctx.moveTo(a0.x, a0.y);
    ctx.lineTo(b0.x, b0.y);
    ctx.strokeStyle = '#1a262c';
    ctx.lineWidth = w0 * 2;
    ctx.lineCap = 'round';
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(a1.x, a1.y);
    ctx.lineTo(b1.x, b1.y);
    ctx.strokeStyle = pose.power < 0.9 ? '#5a5a52' : '#8fa4ae';
    ctx.lineWidth = w0 * 1.6;
    ctx.stroke();
    // Rubber along the front edge.
    ctx.beginPath();
    ctx.moveTo(a0.x, a0.y);
    ctx.lineTo(b0.x, b0.y);
    ctx.strokeStyle = pose.glow > 0.1 ? 'rgba(255,220,150,0.95)' : 'rgba(200,215,220,0.55)';
    ctx.lineWidth = Math.max(1.6, w0 * 0.5);
    ctx.stroke();
    ctx.lineCap = 'butt';
    // Pivot cap.
    ctx.beginPath();
    ctx.arc(a1.x, a1.y, Math.max(2.5, w1 * 0.75), 0, TAU);
    ctx.fillStyle = '#c8d6dc';
    ctx.fill();
  }
}

function drawRamps(ctx, cam, game) {
  for (const ramp of game.ramps.ramps) {
    const pts = game.ramps.railPoints(ramp, 30);
    const proj = pts.map((p) => cam.project(p.x, p.y, p.z));
    // Support legs.
    for (let i = 2; i < pts.length - 2; i += 6) {
      const top = proj[i];
      const base = cam.project(pts[i].x, pts[i].y, 0);
      line(ctx, top, base, 'rgba(90,110,120,0.55)', 2);
    }
    // Rail: dark steel underneath, bright steel on top.
    ctx.beginPath();
    ctx.moveTo(proj[0].x, proj[0].y);
    for (const p of proj) ctx.lineTo(p.x, p.y);
    ctx.strokeStyle = 'rgba(14,22,26,0.95)';
    ctx.lineWidth = 7;
    ctx.lineJoin = 'round';
    ctx.stroke();
    ctx.strokeStyle = ramp.flash > 0.1 ? 'rgba(255,225,170,0.95)' : 'rgba(150,180,190,0.9)';
    ctx.lineWidth = 3;
    ctx.stroke();

    // Mouth: a ring on the surface, or a hazard board when the ramp is jammed shut.
    const jammed = game.damage.isBroken(ramp.key);
    const m = cam.project(ramp.mouth.x, ramp.mouth.y, 0);
    const mr = RAMPS.mouthRadius * m.s;
    ctx.beginPath();
    ctx.arc(m.x, m.y, mr, 0, TAU);
    if (jammed) {
      ctx.fillStyle = 'rgba(30,14,10,0.9)';
      ctx.fill();
      ctx.strokeStyle = `rgba(224,83,58,${0.55 + ramp.jamFlash * 0.45})`;
      ctx.lineWidth = 2.4;
      ctx.stroke();
      // Two crossed bars over the mouth.
      ctx.beginPath();
      ctx.moveTo(m.x - mr * 0.7, m.y - mr * 0.7);
      ctx.lineTo(m.x + mr * 0.7, m.y + mr * 0.7);
      ctx.moveTo(m.x + mr * 0.7, m.y - mr * 0.7);
      ctx.lineTo(m.x - mr * 0.7, m.y + mr * 0.7);
      ctx.stroke();
      text(ctx, 'JAMMED', m.x, m.y + mr + 12, { size: 9, color: 'rgba(224,83,58,0.95)', align: 'center', spacing: 1.4 });
    } else {
      ctx.fillStyle = 'rgba(12,26,28,0.85)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(69,214,196,0.7)';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(m.x, m.y, mr * 0.55, 0, TAU);
      ctx.strokeStyle = 'rgba(69,214,196,0.35)';
      ctx.stroke();
    }
  }
}

function drawOrbits(ctx, cam, game) {
  for (const s of game.orbits.switches) {
    const p = cam.project(s.x, s.y, 0);
    const r = 16 * p.s;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, 0, TAU);
    ctx.fillStyle = s.flash > 0.2 ? 'rgba(240,220,160,0.95)' : 'rgba(40,90,90,0.7)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(69,214,196,0.5)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }
  for (const l of game.orbits.lanes) {
    const p = cam.project(l.x, l.y, 0);
    const r = 15 * p.s;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, r, r * 0.75, 0, 0, TAU);
    ctx.fillStyle = l.flash > 0.2 ? '#fff3cf' : l.lit ? 'rgba(240,162,58,0.95)' : 'rgba(40,70,74,0.85)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(240,220,180,0.55)';
    ctx.lineWidth = 1.4;
    ctx.stroke();
  }
}

function drawBall(ctx, cam, game) {
  const ball = game.ball;
  if (!ball) return;
  let z = 0;
  const riding = game.ramps.ramps.find((r) => r.riding);
  if (riding) z = game.ramps.ballOn(riding).z;
  const p = cam.project(ball.x, ball.y, z);
  const shadow = cam.project(ball.x - 6, ball.y - 14, 0);
  const r = ball.r * p.s;
  // Shadow on the playfield, soft and offset by the lamp above.
  ctx.save();
  ctx.globalAlpha = z > 0 ? 0.5 : 0.32;
  const sg = ctx.createRadialGradient(shadow.x, shadow.y, 0, shadow.x, shadow.y, r * 2.6);
  sg.addColorStop(0, 'rgba(0,0,0,0.95)');
  sg.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = sg;
  ctx.beginPath();
  ctx.ellipse(shadow.x, shadow.y, r * 2.6, r * 1.9, 0, 0, TAU);
  ctx.fill();
  ctx.restore();
  steelBall(ctx, p.x, p.y - r * 0.15, r);
}

function drawGlare(ctx) {
  const g = ctx.createLinearGradient(0, 0, FRAME.width * 0.9, FRAME.height);
  g.addColorStop(0, 'rgba(210,245,255,0.10)');
  g.addColorStop(0.32, 'rgba(210,245,255,0.02)');
  g.addColorStop(0.34, 'rgba(210,245,255,0.0)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, FRAME.width, FRAME.height);
}

export function drawTableScene(ctx, cam, game) {
  drawRoom(ctx);
  drawCabinet(ctx, cam);
  drawRails(ctx, cam, game.table);
  drawSurface(ctx, cam, game);
  laneRails(ctx, cam, game.table);
  // Far hardware first: ramps and the top stuff, then the middle, then the near end.
  drawRamps(ctx, cam, game);
  drawOrbits(ctx, cam, game);
  drawTargets(ctx, cam, game);
  drawBumpers(ctx, cam, game);
  drawSlings(ctx, cam, game);
  drawFlippers(ctx, cam, game);
  drawBall(ctx, cam, game);
  drawGlare(ctx);
}
