// Drawing helpers with no idea what a pinball table is: polygons, machined panels, stencilled text,
// gauges, glows, screw heads, and a steel ball. The scene and the HUD are built out of these.

import { COLORS, FONT, MONO } from '../config.js';

export function polygon(ctx, points, fill, stroke = null, width = 1) {
  if (!points.length) return;
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  for (let i = 1; i < points.length; i += 1) ctx.lineTo(points[i].x, points[i].y);
  ctx.closePath();
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = width;
    ctx.stroke();
  }
}

/** A filled ring between two closed point loops, using the even-odd rule. */
export function ring(ctx, outer, inner, fill) {
  ctx.beginPath();
  drawLoop(ctx, outer);
  drawLoop(ctx, inner);
  ctx.fillStyle = fill;
  ctx.fill('evenodd');
}

function drawLoop(ctx, points) {
  if (!points.length) return;
  ctx.moveTo(points[0].x, points[0].y);
  for (let i = 1; i < points.length; i += 1) ctx.lineTo(points[i].x, points[i].y);
  ctx.closePath();
}

export function line(ctx, a, b, stroke, width = 1, dash = null) {
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.strokeStyle = stroke;
  ctx.lineWidth = width;
  if (dash) ctx.setLineDash(dash);
  ctx.stroke();
  if (dash) ctx.setLineDash([]);
}

export function roundRectPath(ctx, x, y, w, h, r = 8, cut = 0) {
  ctx.beginPath();
  ctx.moveTo(x + cut, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + cut);
  ctx.closePath();
}

/**
 * A machined plate: dark fill, a bright top edge, a chamfered corner, and optional rivets.
 * Panels are the machine's only furniture, so they are worth doing properly.
 */
export function panel(ctx, x, y, w, h, opts = {}) {
  const {
    fill = COLORS.panel,
    edge = COLORS.panelEdge,
    radius = 10,
    cut = 14,
    glow = null,
    rivets = 0,
    alpha = 1,
  } = opts;
  ctx.save();
  ctx.globalAlpha = alpha;
  if (glow) {
    ctx.shadowColor = glow;
    ctx.shadowBlur = 26;
  }
  roundRectPath(ctx, x, y, w, h, radius, cut);
  const grad = ctx.createLinearGradient(x, y, x, y + h);
  grad.addColorStop(0, fill);
  grad.addColorStop(1, 'rgba(22,13,6,0.95)');
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = edge;
  ctx.lineWidth = 1;
  ctx.stroke();
  // Bright top edge, as if lit from above.
  ctx.beginPath();
  ctx.moveTo(x + cut, y + 0.5);
  ctx.lineTo(x + w - radius, y + 0.5);
  ctx.strokeStyle = 'rgba(255,226,176,0.3)';
  ctx.stroke();
  if (rivets) {
    const step = (w - 24) / Math.max(1, rivets - 1);
    for (let i = 0; i < rivets; i += 1) screw(ctx, x + 12 + i * step, y + h - 9, 2);
  }
  ctx.restore();
}

export function screw(ctx, x, y, r = 2.4) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(150,175,185,0.5)';
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(x - r * 0.7, y - r * 0.3);
  ctx.lineTo(x + r * 0.7, y + r * 0.3);
  ctx.strokeStyle = 'rgba(10,16,20,0.7)';
  ctx.lineWidth = 0.9;
  ctx.stroke();
}

export function text(ctx, str, x, y, opts = {}) {
  const {
    size = 14,
    font = FONT,
    weight = '600',
    color = COLORS.ink,
    align = 'left',
    baseline = 'alphabetic',
    alpha = 1,
    spacing = 0,
    shadow = 0,
    shadowColor = 'rgba(0,0,0,0.75)',
  } = opts;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.font = `${weight} ${size}px ${font}`;
  ctx.textAlign = align;
  ctx.textBaseline = baseline;
  if ('letterSpacing' in ctx) ctx.letterSpacing = `${spacing}px`;
  if (shadow) {
    ctx.shadowColor = shadowColor;
    ctx.shadowBlur = shadow;
    ctx.shadowOffsetY = 1;
  }
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
  ctx.restore();
  return ctx.measureText(str).width;
}

export function mono(ctx, str, x, y, opts = {}) {
  return text(ctx, str, x, y, { font: MONO, weight: '700', ...opts });
}

/** A horizontal gauge with tick marks; `t` is 0..1. */
export function gauge(ctx, x, y, w, h, t, color, opts = {}) {
  const { track = 'rgba(120,170,180,0.16)', ticks = 10, label = null } = opts;
  ctx.save();
  roundRectPath(ctx, x, y, w, h, h / 2);
  ctx.fillStyle = track;
  ctx.fill();
  const inner = Math.max(0, Math.min(1, t));
  if (inner > 0.001) {
    roundRectPath(ctx, x, y, Math.max(h, w * inner), h, h / 2);
    const g = ctx.createLinearGradient(x, y, x + w, y);
    g.addColorStop(0, color);
    g.addColorStop(1, color);
    ctx.fillStyle = g;
    ctx.shadowColor = color;
    ctx.shadowBlur = 12;
    ctx.fill();
    ctx.shadowBlur = 0;
  }
  if (ticks) {
    for (let i = 0; i <= ticks; i += 1) {
      const tx = x + (w * i) / ticks;
      ctx.beginPath();
      ctx.moveTo(tx, y + h + 2);
      ctx.lineTo(tx, y + h + (i % 5 === 0 ? 7 : 4));
      ctx.strokeStyle = 'rgba(150,190,200,0.35)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  }
  if (label) text(ctx, label, x + w, y - 6, { size: 9, color: COLORS.muted, align: 'right', spacing: 1.4 });
  ctx.restore();
}

export function glow(ctx, x, y, r, color, alpha = 0.5) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** The ball: a sphere with a hard highlight and a dark rim, scaled by the camera's depth. */
export function steelBall(ctx, x, y, r) {
  const g = ctx.createRadialGradient(x - r * 0.38, y - r * 0.45, r * 0.1, x, y, r * 1.05);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.22, '#dfeaf2');
  g.addColorStop(0.55, '#8fa3b1');
  g.addColorStop(0.85, '#3d4d58');
  g.addColorStop(1, '#1a242c');
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = g;
  ctx.fill();
  // Rim light along the lower right, as if lit by the cabinet's own lamps.
  ctx.beginPath();
  ctx.arc(x, y, r * 0.92, 0.15, 1.5);
  ctx.strokeStyle = 'rgba(120,200,210,0.5)';
  ctx.lineWidth = Math.max(0.8, r * 0.12);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x - r * 0.34, y - r * 0.4, r * 0.17, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.fill();
}

/** A rubber stamp, slightly askew, for dockets and verdicts. */
export function stamp(ctx, str, x, y, opts = {}) {
  const { size = 20, color = COLORS.red, angle = -0.09, alpha = 0.85, box = true } = opts;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.globalAlpha = alpha;
  ctx.font = `800 ${size}px ${FONT}`;
  if ('letterSpacing' in ctx) ctx.letterSpacing = `${Math.round(size * 0.14)}px`;
  const w = ctx.measureText(str).width + size * 0.9;
  const h = size * 1.9;
  if (box) {
    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(2, size * 0.1);
    roundRectPath(ctx, -w / 2, -h / 2, w, h, size * 0.16);
    ctx.stroke();
    ctx.strokeRect(-w / 2 + size * 0.12, -h / 2 + size * 0.12, w - size * 0.24, h - size * 0.24);
  }
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(str, 0, size * 0.06);
  ctx.restore();
}

export function hatch(ctx, x, y, w, h, color, gap = 8, angle = -0.6) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.5;
  const span = w + h;
  for (let i = -h; i < span; i += gap) {
    ctx.beginPath();
    ctx.moveTo(x + i, y + h);
    ctx.lineTo(x + i + h * Math.tan(angle), y);
    ctx.stroke();
  }
  ctx.restore();
}
