// The instrument panel: score, the table's condition and what it is worth, the rival's number, the
// service slip you can buy from mid-ball, the bill between balls, and the two cards that explain the
// machine (the cover and the rules). Every number printed here is read from the live game.

import { COLORS, FONT, MONO, REPAIRS, RIVAL, BALLS, COUPON, DAMAGE } from '../config.js';
import { panel, text, mono, gauge, glow, stamp, hatch, roundRectPath, line, polygon } from './painter.js';

const W = 1024;
const H = 640;

export function money(n) {
  return Math.round(n).toLocaleString('en-US');
}

export function pct(n) {
  return `${n.toFixed(1)}%`;
}

export function multText(m) {
  return `×${m.toFixed(1)}`;
}

function condColor(condition) {
  if (condition >= 75) return COLORS.teal;
  if (condition >= 45) return COLORS.amber;
  return COLORS.red;
}

function drawScore(ctx, game) {
  const x = 18;
  const y = 16;
  panel(ctx, x, y, 286, 92, { rivets: 4 });
  text(ctx, 'SCORE', x + 16, y + 24, { size: 10, color: COLORS.muted, spacing: 3.2 });
  mono(ctx, money(game.score), x + 16, y + 62, {
    size: 30, color: COLORS.ink, shadow: 12, shadowColor: 'rgba(80,220,210,0.35)',
  });
  text(ctx, `BALL ${game.state.ballNumber} OF ${BALLS}`, x + 270, y + 24, {
    size: 10, color: COLORS.amber, align: 'right', spacing: 1.8,
  });
  const jackpot = game.scorer.state.jackpotArmed;
  text(ctx, jackpot ? 'JACKPOT ARMED' : `${game.scorer.state.shots} SHOTS`, x + 270, y + 62, {
    size: 10, color: jackpot ? COLORS.amber : COLORS.muted, align: 'right', spacing: 1.6,
  });
  if (game.damage.state.coupon) {
    text(ctx, 'COUPON 25% OFF', x + 16, y + 82, { size: 9, color: COLORS.teal, spacing: 1.4 });
  } else if (game.scorer.state.jackpots > 0) {
    text(ctx, `${game.scorer.state.jackpots} JACKPOT`, x + 16, y + 82, { size: 9, color: COLORS.amber, spacing: 1.4 });
  }
}

function drawCondition(ctx, game) {
  const w = 286;
  const x = W - 18 - w;
  const y = 16;
  const c = game.damage.condition;
  const m = game.damage.mult();
  const color = condColor(c);
  panel(ctx, x, y, w, 92, { rivets: 4, glow: c < 45 ? 'rgba(224,83,58,0.55)' : null });
  text(ctx, 'TABLE CONDITION', x + 16, y + 24, { size: 10, color: COLORS.muted, spacing: 2.6 });
  mono(ctx, `${Math.round(c)}%`, x + 16, y + 64, { size: 30, color, shadow: 14, shadowColor: color });
  text(ctx, 'WORTH', x + 196, y + 26, { size: 9, color: COLORS.muted, align: 'right', spacing: 1.6 });
  mono(ctx, multText(m), x + 270, y + 64, { size: 26, color: COLORS.amber, align: 'right' });
  gauge(ctx, x + 16, y + 74, 178, 6, c / 100, color, { ticks: 10 });
  text(ctx, `${game.damage.deadParts().length} DEAD`, x + 270, y + 84, {
    size: 9, color: game.damage.deadParts().length ? COLORS.red : COLORS.muted, align: 'right', spacing: 1.4,
  });
}

function drawRival(ctx, game) {
  const y = H - 92;
  const w = 342;
  panel(ctx, 18, y, w, 40, { radius: 8, cut: 0, rivets: 0 });
  text(ctx, 'TO BEAT', 30, y + 16, { size: 9, color: COLORS.muted, spacing: 2.4 });
  text(ctx, `${RIVAL.name}`, 30, y + 31, { size: 12, color: COLORS.ink, weight: '700', spacing: 1.2 });
  mono(ctx, `${money(RIVAL.score)}`, 18 + w - 12, y + 22, { size: 15, color: COLORS.amber, align: 'right' });
  text(ctx, `RANK ${RIVAL.rank} OF ${RIVAL.field}`, 18 + w - 12, y + 35, { size: 8.5, color: COLORS.muted, align: 'right', spacing: 1.2 });
}

function drawHints(ctx, game) {
  // The report prints its own keys on its own card; the strip would be a second, contradicting copy.
  if (game.state.phase === 'ballEnd') return;
  const y = H - 30;
  const hints = game.state.phase === 'launch'
    ? 'SPACE: PLUNGE   ·   ARROWS / A-D: FLIPPERS   ·   X: NUDGE'
    : game.state.phase === 'ballEnd'
      ? '1 2 3: PAY FOR A REPAIR   ·   ENTER: BALL ' + Math.min(BALLS, game.state.ballNumber + 1)
      : 'ARROWS / A-D: FLIPPERS   ·   S: SERVICE   ·   X: NUDGE (COSTS 1.5%)';
  text(ctx, hints, W - 22, y, { size: 10.5, color: 'rgba(170,200,210,0.75)', align: 'right', spacing: 1.4 });
}

function drawMessage(ctx, game) {
  if (!game.state.message) return;
  const y = H - 48;
  const t = game.state.message;
  ctx.save();
  ctx.font = `700 13px ${FONT}`;
  if ('letterSpacing' in ctx) ctx.letterSpacing = '1.6px';
  const w = ctx.measureText(t).width + 34;
  roundRectPath(ctx, W / 2 - w / 2, y - 20, w, 28, 6);
  ctx.fillStyle = 'rgba(24,15,7,0.85)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(240,162,58,0.45)';
  ctx.stroke();
  ctx.restore();
  text(ctx, t, W / 2, y, { size: 13, color: COLORS.amber, align: 'center', spacing: 1.6 });
}

function drawPopups(ctx, game) {
  const popups = game.scorer.state.popups;
  for (let i = 0; i < popups.length; i += 1) {
    const p = popups[i];
    const alpha = Math.min(1, p.life * 1.4);
    const color = p.kind === 'spend' ? COLORS.red : p.kind === 'jackpot' ? COLORS.amber : COLORS.teal;
    text(ctx, p.text, W / 2, H * 0.44 - i * 20 + (1 - p.life) * 26, {
      size: p.kind === 'jackpot' ? 22 : 15, color, align: 'center', alpha, weight: '800', spacing: 1.2,
    });
  }
}

/** The live service slip, docked to the right so the table stays visible behind it. */
function drawServiceDock(ctx, game) {
  const menu = game.state.menu;
  if (!menu || menu.context !== 'live') return;
  const x = W - 18 - 300;
  const y = 122;
  const w = 300;
  const rowH = 74;
  const h = 44 + rowH * menu.rows.length + 28;
  panel(ctx, x, y, w, h, { glow: 'rgba(240,162,58,0.35)', rivets: 5 });
  text(ctx, 'SERVICE · LIVE', x + 16, y + 24, { size: 10, color: COLORS.amber, spacing: 2.6 });
  text(ctx, game.damage.state.coupon ? 'COUPON -25%' : 'FULL PRICE', x + w - 16, y + 24, {
    size: 9, color: game.damage.state.coupon ? COLORS.teal : COLORS.muted, align: 'right', spacing: 1.4,
  });
  menu.rows.forEach((row, i) => {
    const ry = y + 40 + i * rowH;
    const affordable = row.price === 0 || game.score >= row.price;
    ctx.beginPath();
    roundRectPath(ctx, x + 10, ry, w - 20, rowH - 8, 6);
    ctx.fillStyle = row.safe ? 'rgba(69,214,196,0.10)' : affordable ? 'rgba(240,162,58,0.10)' : 'rgba(224,83,58,0.08)';
    ctx.fill();
    ctx.strokeStyle = row.safe ? 'rgba(69,214,196,0.45)' : affordable ? 'rgba(240,162,58,0.5)' : 'rgba(224,83,58,0.35)';
    ctx.lineWidth = 1;
    ctx.stroke();

    mono(ctx, String(i + 1), x + 24, ry + 24, { size: 16, color: row.safe ? COLORS.teal : COLORS.amber });
    text(ctx, row.label, x + 44, ry + 22, { size: 13, color: COLORS.ink, weight: '700', spacing: 0.8 });
    const after = Math.min(100, game.damage.condition + row.condition);
    const payoff = row.action === 'ride'
      ? 'KEEP EVERY POINT'
      : `+${row.condition}% → ${Math.round(after)}% (${multText(DAMAGE.multiplier(after))})`;
    text(ctx, payoff, x + 44, ry + 42, { size: 10.5, color: COLORS.teal });
    const priceText = row.price ? `-${money(row.price)}` : 'FREE';
    mono(ctx, priceText, x + w - 20, ry + 24, {
      size: 13, color: affordable ? (row.safe ? COLORS.teal : COLORS.red) : COLORS.red, align: 'right',
    });
    if (row.safe) text(ctx, 'SAFE FOR GOOD', x + w - 20, ry + 42, { size: 9, color: COLORS.teal, align: 'right', spacing: 1.4 });
    else if (!affordable) text(ctx, 'CANNOT AFFORD', x + w - 20, ry + 42, { size: 9, color: COLORS.red, align: 'right', spacing: 1.2 });
    else if (row.part) text(ctx, row.part, x + w - 20, ry + 42, { size: 9, color: COLORS.muted, align: 'right', spacing: 1.2 });
  });
  text(ctx, 'S: CLOSE · THE BALL IS STILL LIVE', x + w / 2, y + h - 10, {
    size: 9, color: 'rgba(224,83,58,0.9)', align: 'center', spacing: 1.4,
  });
}

/** The bill between balls. This is the screen the whole design exists for. */
function drawReport(ctx, game) {
  const report = game.state.report;
  if (!report) return;
  const menu = game.state.menu;
  const x = 54;
  const y = 74;
  const w = W - 108;
  const h = 470;

  ctx.fillStyle = 'rgba(18,11,5,0.86)';
  ctx.fillRect(0, 0, W, H);
  panel(ctx, x, y, w, h, { glow: 'rgba(240,162,58,0.22)', rivets: 7, fill: 'rgba(26,17,8,0.95)' });

  text(ctx, `BALL ${report.ballNumber} DAMAGE REPORT`, x + 28, y + 38, {
    size: 11, color: COLORS.amber, spacing: 3.4,
  });
  mono(ctx, `BALL ${report.ballNumber} COST`, x + 28, y + 84, { size: 34, color: COLORS.ink, shadow: 16, shadowColor: 'rgba(224,83,58,0.35)' });

  // What the ball cost, line by line.
  let ly = y + 118;
  const shown = report.lines.slice(0, 7);
  for (const row of shown) {
    ctx.beginPath();
    ctx.moveTo(x + 28, ly + 8);
    ctx.lineTo(x + 470, ly + 8);
    ctx.strokeStyle = 'rgba(140,180,190,0.14)';
    ctx.lineWidth = 1;
    ctx.stroke();
    text(ctx, row.label, x + 28, ly, { size: 12.5, color: 'rgba(215,232,238,0.92)', spacing: 0.9 });
    mono(ctx, row.value, x + 470, ly, { size: 13, color: COLORS.red, align: 'right' });
    ly += 27;
  }
  if (!shown.length) {
    text(ctx, 'NOTHING HIT HARD ENOUGH TO COST ANYTHING.', x + 28, ly, { size: 12, color: COLORS.muted });
  }

  // The total and what it does to the next ball.
  const ty = Math.max(ly + 18, y + 300);
  ctx.beginPath();
  ctx.moveTo(x + 28, ty - 12);
  ctx.lineTo(x + 470, ty - 12);
  ctx.strokeStyle = 'rgba(224,83,58,0.5)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  text(ctx, `-${report.lost.toFixed(1)}% TABLE`, x + 28, ty + 18, { size: 24, color: COLORS.red, weight: '800', spacing: 0.6 });
  if (report.patch > 0) {
    text(ctx, `+${report.patch.toFixed(1)}% PATCHED BACK`, x + 28, ty + 42, { size: 12, color: COLORS.teal });
  }
  text(ctx, `TABLE ${Math.round(report.table)}%  ·  NEXT BALL CEILING ${multText(report.ceiling)}`, x + 28, ty + 70, {
    size: 14, color: COLORS.amber, weight: '700', spacing: 1.2,
  });
  text(ctx, 'THE PRICE OF THIS BALL IS WHAT THE NEXT ONE CAN BE WORTH.', x + 28, ty + 90, {
    size: 9.5, color: COLORS.muted, spacing: 1.2,
  });

  // Right column: the three ways to answer the bill.
  const rx = x + 500;
  text(ctx, 'PAY NOW, OR CARRY IT', rx, y + 38, { size: 11, color: COLORS.teal, spacing: 2.6 });
  text(ctx, `SCORE AVAILABLE ${money(game.score)}`, rx, y + 60, { size: 10, color: COLORS.muted, spacing: 1.4 });

  const rows = menu ? menu.rows : [];
  let ry = y + 80;
  rows.forEach((row, i) => {
    const rh = 92;
    const affordable = row.price === 0 || game.score >= row.price;
    ctx.beginPath();
    roundRectPath(ctx, rx, ry, w - 500 - 28, rh - 10, 8);
    ctx.fillStyle = row.safe ? 'rgba(69,214,196,0.09)' : affordable ? 'rgba(240,162,58,0.09)' : 'rgba(224,83,58,0.07)';
    ctx.fill();
    ctx.strokeStyle = row.safe ? 'rgba(69,214,196,0.45)' : affordable ? 'rgba(240,162,58,0.45)' : 'rgba(224,83,58,0.3)';
    ctx.stroke();

    mono(ctx, String(i + 1), rx + 18, ry + 30, { size: 20, color: row.safe ? COLORS.teal : COLORS.amber });
    text(ctx, row.label, rx + 44, ry + 28, { size: 15, color: COLORS.ink, weight: '800', spacing: 1 });
    const after = Math.min(100, game.damage.condition + row.condition);
    const payoff = row.action === 'ride'
      ? 'KEEPS YOUR SCORE. THE TABLE STAYS AS IT IS.'
      : `+${row.condition}% NOW → ${Math.round(after)}% (${multText(DAMAGE.multiplier(after))}) ON BALL ${Math.min(BALLS, report.ballNumber + 1)}`;
    text(ctx, payoff, rx + 44, ry + 48, { size: 11, color: COLORS.teal });
    const loss = row.action === 'ride'
      ? `COST: BALL ${Math.min(BALLS, report.ballNumber + 1)} IS CAPPED AT ${multText(report.ceiling)}`
      : `COST: ${money(row.price)} SCORE, THE WALLET ITSELF`;
    text(ctx, loss, rx + 44, ry + 66, { size: 10.5, color: 'rgba(224,170,150,0.92)' });
    mono(ctx, row.price ? `-${money(row.price)}` : 'FREE', rx + w - 500 - 44, ry + 30, {
      size: 14, color: row.price ? COLORS.red : COLORS.teal, align: 'right',
    });
    if (row.safe) text(ctx, 'SAFE FOR GOOD', rx + w - 500 - 44, ry + 50, { size: 9, color: COLORS.teal, align: 'right', spacing: 1.4 });
    else if (row.restores === 'flipper') text(ctx, 'FLIP POWER BACK', rx + w - 500 - 44, ry + 50, { size: 9, color: COLORS.muted, align: 'right', spacing: 1.1 });
    else if (row.restores === 'ramp') text(ctx, 'RAMP REOPENS', rx + w - 500 - 44, ry + 50, { size: 9, color: COLORS.muted, align: 'right', spacing: 1.1 });
    else if (row.restores === 'bumper') text(ctx, 'BUMPER REBUILT', rx + w - 500 - 44, ry + 50, { size: 9, color: COLORS.muted, align: 'right', spacing: 1.1 });
    ry += rh;
  });

  const last = report.ballNumber >= BALLS;
  text(ctx, last ? '3 BALLS SPENT. ENTER: NEW GAME' : `1 2 3 TO PAY  ·  ENTER: BALL ${report.ballNumber + 1}`, x + w - 28, y + h - 20, {
    size: 11, color: COLORS.amber, align: 'right', spacing: 1.8,
  });
}

/** The screen between balls, when the machine is out of balls. */
function drawGameOver(ctx, game) {
  ctx.fillStyle = 'rgba(18,11,5,0.72)';
  ctx.fillRect(0, 0, W, H);
  const x = 212;
  const y = 150;
  panel(ctx, x, y, 600, 320, { glow: 'rgba(224,83,58,0.35)', rivets: 6 });
  text(ctx, 'THE MACHINE HAS YOUR NUMBER', W / 2, y + 54, { size: 12, color: COLORS.muted, align: 'center', spacing: 4 });
  mono(ctx, money(game.score), W / 2, y + 122, { size: 54, color: COLORS.ink, align: 'center', shadow: 24, shadowColor: 'rgba(80,220,210,0.5)' });
  text(ctx, `TABLE LEFT AT ${Math.round(game.condition)}% (${multText(game.mult)})`, W / 2, y + 164, {
    size: 14, color: condColor(game.condition), align: 'center', spacing: 1.6,
  });
  const beat = game.score >= RIVAL.score;
  text(ctx, beat ? `BEATS ${RIVAL.name}` : `${money(RIVAL.score - game.score)} SHORT OF ${RIVAL.name}`, W / 2, y + 196, {
    size: 15, color: beat ? COLORS.teal : COLORS.amber, align: 'center', weight: '800', spacing: 1.4,
  });
  text(ctx, `${game.damage.state.repairs} REPAIRS BOUGHT · ${money(game.damage.state.spent)} SPENT ON THE TABLE`, W / 2, y + 228, {
    size: 11, color: COLORS.muted, align: 'center', spacing: 1.2,
  });
  text(ctx, 'PRESS ENTER TO PLAY AGAIN', W / 2, y + 288, { size: 13, color: COLORS.amber, align: 'center', spacing: 2.6 });
}

/** The attract screen: the machine before a coin. */
function drawAttract(ctx, game) {
  ctx.fillStyle = 'rgba(18,11,5,0.55)';
  ctx.fillRect(0, 0, W, H);
  const x = 132;
  const y = 156;
  panel(ctx, x, y, 760, 300, { glow: 'rgba(240,162,58,0.3)', rivets: 6 });
  text(ctx, 'MODEL 347 · SELF-DEGRADING PINBALL', W / 2, y + 46, { size: 11, color: COLORS.muted, align: 'center', spacing: 4.4 });
  text(ctx, 'THE TABLE', W / 2, y + 104, { size: 46, color: COLORS.ink, align: 'center', weight: '800', spacing: 8 });
  text(ctx, 'REMEMBERS', W / 2, y + 152, { size: 46, color: COLORS.amber, align: 'center', weight: '800', spacing: 8 });
  text(ctx, 'EVERY HIT WEARS IT DOWN. EVERY DRAIN TAKES 7%. NOTHING HEALS FOR FREE.', W / 2, y + 190, {
    size: 12, color: 'rgba(210,230,236,0.85)', align: 'center', spacing: 1.4,
  });
  text(ctx, 'BUY REPAIRS OUT OF THE SCORE YOU ARE TRYING TO KEEP.', W / 2, y + 212, {
    size: 12, color: 'rgba(210,230,236,0.6)', align: 'center', spacing: 1.2,
  });
  const pulse = 0.6 + Math.sin(game.state.time * 3) * 0.4;
  text(ctx, 'PRESS ENTER', W / 2, y + 268, { size: 16, color: COLORS.teal, align: 'center', spacing: 5, alpha: 0.55 + pulse * 0.45 });
}

/** The cover: the lit machine owns the middle of the frame, with one rule across the top and the
 * three priced answers along the bottom edge, where a caption belongs. */
export function drawCover(ctx, game) {
  const cond = game.condition;
  const afterDrain = Math.max(DAMAGE.floor, cond - DAMAGE.drain);
  const nextBall = Math.min(BALLS, game.state.ballNumber + 1);

  // Top banner: kicker, the one rule with its number, the live consequence, then the question.
  // Held to 120px and translucent, so the far end of the machine shows through it and the frame is
  // read as a table first and a caption second.
  const bannerH = 120;
  const g = ctx.createLinearGradient(0, 0, 0, bannerH);
  g.addColorStop(0, 'rgba(72,47,25,0.94)');
  g.addColorStop(0.55, 'rgba(68,44,23,0.88)');
  g.addColorStop(1, 'rgba(62,40,20,0.76)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, bannerH);
  ctx.beginPath();
  ctx.moveTo(0, bannerH - 0.5);
  ctx.lineTo(W, bannerH - 0.5);
  ctx.strokeStyle = 'rgba(255,196,106,0.55)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  text(ctx, 'THE TABLE REMEMBERS · MODEL 347 · SELF-DEGRADING PINBALL', 28, 21, {
    size: 11.5, color: COLORS.amber, spacing: 3.2, shadow: 10, shadowColor: 'rgba(16,8,2,0.95)',
  });
  // The rival sits in the corner as one line: name, then the number to beat, right-aligned.
  const measure = (str, size, weight, font) => {
    ctx.save();
    ctx.font = `${weight} ${size}px ${font}`;
    const w = ctx.measureText(str).width;
    ctx.restore();
    return w;
  };
  const scoreW = measure(money(RIVAL.score), 15, '700', MONO);
  const nameW = measure(RIVAL.name, 12, '800', FONT) + RIVAL.name.length * 1.2;
  mono(ctx, money(RIVAL.score), W - 28, 22, {
    size: 15, color: COLORS.amber, align: 'right', shadow: 10, shadowColor: 'rgba(16,8,2,0.95)',
  });
  text(ctx, RIVAL.name, W - 28 - scoreW - 14, 21, {
    size: 12, color: COLORS.ink, weight: '800', align: 'right', spacing: 1.2, shadow: 10, shadowColor: 'rgba(16,8,2,0.95)',
  });
  text(ctx, 'TO BEAT', W - 28 - scoreW - 24 - nameW, 21, {
    size: 10.5, color: COLORS.muted, align: 'right', spacing: 2.4, shadow: 10, shadowColor: 'rgba(16,8,2,0.95)',
  });

  // Rule and number in one line, consequence and loss in the next: one thought per line.
  text(ctx, 'EVERY HIT WEARS THE TABLE DOWN. EVERY DRAIN TAKES 7%.', 28, 53, {
    size: 24, color: COLORS.ink, weight: '800', spacing: 0.3, shadow: 16, shadowColor: 'rgba(16,8,2,0.95)',
  });
  text(ctx, `BALL ${game.state.ballNumber} AT ${Math.round(cond)}% ${multText(game.mult)}  ·  DRAIN AND BALL ${nextBall} PLAYS AT ${Math.round(afterDrain)}% ${multText(DAMAGE.multiplier(afterDrain))}`, 28, 80, {
    size: 21, color: COLORS.amber, weight: '800', spacing: 0.2, shadow: 16, shadowColor: 'rgba(36,14,0,0.95)',
  });
  ctx.beginPath();
  ctx.moveTo(28, 93);
  ctx.lineTo(W - 28, 93);
  ctx.strokeStyle = 'rgba(255,196,106,0.26)';
  ctx.lineWidth = 1;
  ctx.stroke();
  text(ctx, 'WHAT DO YOU DO WITH THE BALL YOU HAVE LEFT?', 28, 109, {
    size: 11, color: 'rgba(255,238,208,0.94)', weight: '800', spacing: 2.2, shadow: 8, shadowColor: 'rgba(16,8,2,0.95)',
  });
  text(ctx, 'KEYS 1 – 3  ·  LIVE FROM THE PANEL', W - 28, 109, {
    size: 10.5, color: 'rgba(238,214,180,0.9)', weight: '700', align: 'right', spacing: 2, shadow: 8, shadowColor: 'rgba(16,8,2,0.95)',
  });

  // The decision: three priced answers along the bottom edge, side by side.
  const patch = REPAIRS.find((r) => r.key === 'patch');
  const flipper = REPAIRS.find((r) => r.key === 'flipper');
  const gain = (base, add) => Math.min(100, base + add);
  const options = [
    {
      n: '1',
      label: 'PATCH THE TABLE',
      price: patch.price,
      payoff: `+${patch.condition}% → ${Math.round(gain(cond, patch.condition))}% (${multText(DAMAGE.multiplier(gain(cond, patch.condition)))})`,
      loss: `${money(patch.price)} SCORE, PAID NOW`,
    },
    {
      n: '2',
      label: 'REPLACE A FLIPPER',
      price: flipper.price,
      payoff: `+${flipper.condition}% → ${Math.round(gain(cond, flipper.condition))}% · FULL FLIP POWER`,
      loss: `${money(flipper.price)} SCORE · WEARS BACK`,
    },
    {
      n: '3',
      label: 'RIDE IT OUT',
      price: 0,
      payoff: 'KEEP EVERY POINT · SAFE FOR GOOD',
      loss: `BALL ${nextBall} CAPPED AT ${multText(DAMAGE.multiplier(afterDrain))}`,
      safe: true,
    },
  ];

  // Sits below the drain line (screen 506), so no part of the playfield is behind it.
  const gap = 14;
  const cx0 = 24;
  const cw = (W - cx0 * 2 - gap * 2) / 3;
  const cy = 512;
  const ch = 78;
  options.forEach((o, i) => {
    const x = cx0 + i * (cw + gap);
    ctx.beginPath();
    roundRectPath(ctx, x, cy, cw, ch, 9);
    ctx.fillStyle = o.safe ? 'rgba(34,52,45,0.92)' : 'rgba(74,49,27,0.93)';
    ctx.fill();
    ctx.strokeStyle = o.safe ? 'rgba(69,214,196,0.6)' : 'rgba(255,196,106,0.45)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.fillStyle = o.safe ? COLORS.teal : COLORS.amber;
    ctx.fillRect(x, cy, 3, ch);

    mono(ctx, o.n, x + 14, cy + 23, { size: 18, color: o.safe ? COLORS.teal : COLORS.amber });
    text(ctx, o.label, x + 33, cy + 21, { size: 15.5, color: COLORS.ink, weight: '800', spacing: 0.8, shadow: 6, shadowColor: 'rgba(16,8,2,0.9)' });
    mono(ctx, o.price ? `-${money(o.price)}` : 'FREE', x + cw - 12, cy + 21, {
      size: 14.5, color: o.safe ? COLORS.teal : COLORS.red, align: 'right',
    });
    text(ctx, `PAYOFF  ${o.payoff}`, x + 14, cy + 44, {
      size: 11.5, color: COLORS.teal, weight: '700', spacing: 0.2,
    });
    text(ctx, `LOSS    ${o.loss}`, x + 14, cy + 62, {
      size: 11.5, color: 'rgba(250,182,158,1)', weight: '700', spacing: 0.2,
    });
  });

  // Footer strip: the slogan, the serial, the rank, and the machine's spec.
  const fy = H - 42;
  ctx.fillStyle = 'rgba(70,45,23,0.92)';
  ctx.fillRect(0, fy, W, 42);
  ctx.beginPath();
  ctx.moveTo(0, fy + 0.5);
  ctx.lineTo(W, fy + 0.5);
  ctx.strokeStyle = 'rgba(255,196,106,0.45)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  text(ctx, 'THE WALLET IS THE SCORE.', 28, fy + 15, {
    size: 12.5, color: COLORS.amber, weight: '800', spacing: 1.2,
  });
  text(ctx, `SN 000-347  ·  RANK ${RIVAL.rank} OF ${RIVAL.field}  ·  BALL ${game.state.ballNumber} OF ${BALLS}`, W - 28, fy + 15, {
    size: 10, color: COLORS.muted, align: 'right', spacing: 1.4,
  });
  mono(ctx, '480 Hz LOGIC · 960 Hz PHYSICS · 2 FLIPPERS · 3 POP BUMPERS · 2 WIRE RAMPS · 2 ORBITS · 12 TARGETS · 3 BALLS', W / 2, fy + 32, {
    size: 10.5, color: 'rgba(255,236,206,0.86)', align: 'center', weight: '700',
  });
}

/** The rules card: three verbs, their prices, and the one law the table obeys. */
export function drawRules(ctx, game) {
  ctx.fillStyle = 'rgba(18,11,5,0.55)';
  ctx.fillRect(0, 0, W, H);
  const x = 42;
  const y = 42;
  const w = W - 84;
  const h = H - 84;
  panel(ctx, x, y, w, h, { glow: 'rgba(69,214,196,0.2)', rivets: 8, fill: 'rgba(26,17,8,0.95)' });

  text(ctx, 'HOW THE MACHINE WORKS', x + 30, y + 34, { size: 11, color: COLORS.teal, spacing: 4 });
  text(ctx, 'THE TABLE REMEMBERS', x + 30, y + 76, { size: 30, color: COLORS.ink, weight: '800', spacing: 1.4 });
  text(ctx, 'THREE VERBS. THREE PRICES. NO FREE LUNCH.', x + w - 30, y + 34, {
    size: 11, color: COLORS.muted, align: 'right', spacing: 2.6,
  });
  mono(ctx, `TABLE ${Math.round(game.condition)}% ${multText(game.mult)}`, x + w - 30, y + 76, {
    size: 22, color: condColor(game.condition), align: 'right',
  });

  const cols = [
    {
      n: '01',
      title: 'DEGRADE',
      color: COLORS.red,
      body: [
        'EVERY HIT WEARS A PART AND TAKES CONDITION.',
        'A DRAIN TAKES 7% ON ITS OWN.',
      ],
      rows: [
        ['FLIPPER SHOT', '-0.8%'],
        ['BUMPER HIT', '-0.4%'],
        ['RAMP SHOT', '-1.2%'],
        ['A DRAIN', '-7.0%'],
      ],
      note: 'WEAR IS PER PART. AT 100 A PART BREAKS.',
    },
    {
      n: '02',
      title: 'REPAIR',
      color: COLORS.amber,
      body: [
        'REPAIRS ARE PAID FOR IN SCORE, NOT CASH.',
        'THE SCORE YOU SPEND IS THE SCORE YOU LOSE.',
      ],
      rows: [
        ['REPLACE FLIPPER', '120,000  +6%'],
        ['REBUILD BUMPER', '60,000  +4%'],
        ['UNJAM RAMP', '85,000  +5%'],
        ['PATCH TABLE', '150,000  +12%'],
      ],
      note: 'ONLY A PART REPAIR BRINGS A DEAD PART BACK.',
    },
    {
      n: '03',
      title: 'RIDE IT OUT',
      color: COLORS.teal,
      body: [
        'SPEND NOTHING AND KEEP EVERY POINT.',
        'PLAY EVERY BALL AT THE CEILING YOU EARNED.',
      ],
      rows: [
        ['COST NOW', '0'],
        ['COST LATER', '×1.8 INSTEAD OF ×2.0'],
        ['SAFE', 'ALWAYS AVAILABLE'],
        ['RISK', 'THE DAMAGE STAYS'],
      ],
      note: 'SAFE FOR GOOD: IT CANNOT BE TAKEN FROM YOU.',
    },
  ];

  const colW = (w - 60 - 2 * 18) / 3;
  cols.forEach((c, i) => {
    const cx = x + 30 + i * (colW + 18);
    const cy = y + 104;
    const ch = 340;
    ctx.beginPath();
    roundRectPath(ctx, cx, cy, colW, ch, 10);
    ctx.fillStyle = 'rgba(34,22,11,0.85)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(140,180,190,0.18)';
    ctx.stroke();
    ctx.fillStyle = c.color;
    ctx.fillRect(cx, cy, 3, ch);

    text(ctx, c.n, cx + 18, cy + 34, { size: 10, color: c.color, spacing: 3 });
    text(ctx, c.title, cx + 18, cy + 68, { size: 23, color: COLORS.ink, weight: '800', spacing: 2 });
    let by = cy + 96;
    for (const b of c.body) {
      text(ctx, b, cx + 18, by, { size: 10.5, color: 'rgba(200,220,226,0.8)', spacing: 0.6 });
      by += 17;
    }
    by += 8;
    for (const [k, v] of c.rows) {
      ctx.beginPath();
      ctx.moveTo(cx + 18, by + 5);
      ctx.lineTo(cx + colW - 18, by + 5);
      ctx.strokeStyle = 'rgba(140,180,190,0.12)';
      ctx.stroke();
      text(ctx, k, cx + 18, by - 2, { size: 10.5, color: 'rgba(210,228,234,0.9)', spacing: 1 });
      mono(ctx, v, cx + colW - 18, by - 2, { size: 11, color: c.color, align: 'right' });
      by += 27;
    }
    text(ctx, c.note, cx + 18, cy + ch - 18, { size: 9.5, color: 'rgba(180,205,210,0.6)', spacing: 0.8 });
  });

  // The one law.
  const ly = y + h - 92;
  ctx.beginPath();
  roundRectPath(ctx, x + 30, ly, w - 60, 62, 8);
  ctx.fillStyle = 'rgba(240,162,58,0.10)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(240,162,58,0.5)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  text(ctx, 'THE LAW OF THE TABLE', x + 48, ly + 20, { size: 9.5, color: COLORS.amber, spacing: 3.2 });
  mono(ctx, 'MULTIPLIER: ONE STEP PER 5% OF CONDITION  ·  100% = ×2.0  ·  92% = ×1.8  ·  63% = ×1.2', x + w - 48, ly + 20, {
    size: 10, color: COLORS.teal, align: 'right',
  });
  text(ctx, 'DAMAGE PERSISTS BETWEEN BALLS: NOTHING HEALS FOR FREE, AND EVERY POINT ON THE NEXT BALL IS WORTH WHAT THE TABLE IS WORTH.', x + 48, ly + 42, {
    size: 12, color: COLORS.ink, weight: '700', spacing: 0.5,
  });
  text(ctx, 'ENTER: PLAY', x + w - 30, y + h - 12, { size: 10, color: COLORS.amber, align: 'right', spacing: 2 });
}

export function drawHud(ctx, game, opts = {}) {
  if (opts.shot === 'cover') {
    drawCover(ctx, game);
    return;
  }
  if (opts.shot === 'rules') {
    drawRules(ctx, game);
    return;
  }
  if (game.state.phase === 'attract') {
    drawScore(ctx, game);
    drawCondition(ctx, game);
    drawAttract(ctx, game);
    return;
  }
  if (game.state.phase === 'gameOver') {
    drawScore(ctx, game);
    drawGameOver(ctx, game);
    return;
  }

  drawScore(ctx, game);
  drawCondition(ctx, game);
  drawRival(ctx, game);
  drawHints(ctx, game);
  drawMessage(ctx, game);
  drawPopups(ctx, game);
  if (game.state.phase === 'ballEnd') drawReport(ctx, game);
  else drawServiceDock(ctx, game);
}

export { REPAIRS, COUPON };
