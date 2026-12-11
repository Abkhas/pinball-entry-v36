// The fixed shape of the table: the outer wall, the elliptical top arc, the lane rails, the posts
// and the slingshot faces. Nothing here moves. It hands the physics engine a flat list of segments
// and posts, and hands the painter the same numbers so the art lines up with the collisions.

import { TABLE, SLINGSHOTS } from './config.js';

const W = TABLE.halfWidth;

function seg(a, b, tag, extra = {}) {
  return { a, b, tag, ...extra };
}

/** Sample the elliptical arc from the left wall, over the top, down to the right wall. */
function arcSegments(count = 26) {
  const out = [];
  const cx = 0;
  const cy = 700;
  const rx = W;
  const ry = 140;
  let prev = null;
  for (let i = 0; i <= count; i += 1) {
    const t = Math.PI - (i / count) * Math.PI;
    const p = { x: cx + rx * Math.cos(t), y: cy + ry * Math.sin(t) };
    if (prev) out.push(seg(prev, p, 'wall'));
    prev = p;
  }
  return { segments: out, points: out.map((s) => s.a).concat([out[out.length - 1].b]) };
}

export function createTable() {
  const arc = arcSegments();

  const walls = [
    // The side walls rise from the drain line to where the arc begins.
    seg({ x: -W, y: TABLE.drainLine }, { x: -W, y: 700 }, 'wall'),
    seg({ x: W, y: TABLE.drainLine }, { x: W, y: 700 }, 'wall'),
    ...arc.segments,
    // Top lane dividers, from the arc down to a post at their foot.
    seg({ x: -90, y: 776 }, { x: -90, y: 838 }, 'wall'),
    seg({ x: 90, y: 776 }, { x: 90, y: 838 }, 'wall'),
    // Left return lane: open at the bottom, so a ball that falls in spills onto the playfield.
    seg({ x: -244, y: 470 }, { x: -244, y: 736 }, 'wall'),
    // Right launch lane: the plunger's lane, closed at the top by a deflector that crosses the
    // lane and throws the launched ball left across the top of the playfield.
    seg({ x: 244, y: 30 }, { x: 244, y: 560 }, 'wall'),
    seg({ x: 300, y: 570 }, { x: 192, y: 678 }, 'wall'),
  ];

  const slings = SLINGSHOTS.seats.map((seat, index) => ({ index, seat }));

  // Post at the top of each lane rail, and at the foot of each top-lane divider.
  const posts = [
    { x: -90, y: 776, r: 9, tag: 'divider' },
    { x: 90, y: 776, r: 9, tag: 'divider' },
    // The rubbers are round: a circle can bounce a ball any way it likes but never trap it.
    ...slings.map((s) => ({ x: s.seat.x, y: s.seat.y, r: s.seat.r, tag: 'sling', sling: s.index })),
    { x: -244, y: 736, r: 9, tag: 'rail' },
    { x: 244, y: 618, r: 9, tag: 'rail' },
    // Two guide posts inboard of the outlanes, where a sling's rubber meets the lane rail.
    { x: -208, y: 296, r: 8, tag: 'guide' },
    { x: 208, y: 296, r: 8, tag: 'guide' },
  ];

  return {
    width: W,
    arc,
    walls,
    posts,
    slings,
    /** Everything the ball can bounce off. */
    segments: walls,
    drainY: TABLE.drainLine,
    launch: { x: TABLE.launchX, y: TABLE.launchY },
    /** The painted outline, in table coordinates, for the surface art. */
    outline: [
      { x: -W, y: 26 },
      { x: -W, y: 700 },
      ...arc.points.slice(1, -1),
      { x: W, y: 700 },
      { x: W, y: 26 },
    ],
  };
}
