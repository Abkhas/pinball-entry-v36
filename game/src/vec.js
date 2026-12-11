// Small vector and collision helpers. Points are {x, y}; the table plane is z=0 and the camera
// lifts everything by height when it draws. Nothing here knows about pinball.

export function vec(x = 0, y = 0) {
  return { x, y };
}

export function add(a, b) {
  return { x: a.x + b.x, y: a.y + b.y };
}

export function sub(a, b) {
  return { x: a.x - b.x, y: a.y - b.y };
}

export function scale(a, k) {
  return { x: a.x * k, y: a.y * k };
}

export function dot(a, b) {
  return a.x * b.x + a.y * b.y;
}

export function len(a) {
  return Math.hypot(a.x, a.y);
}

export function norm(a) {
  const l = Math.hypot(a.x, a.y) || 1;
  return { x: a.x / l, y: a.y / l };
}

export function perp(a) {
  return { x: -a.y, y: a.x };
}

export function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

/** The closest point to p on segment ab, and how far along it sits (0..1). */
export function closestOnSegment(p, a, b) {
  const abx = b.x - a.x;
  const aby = b.y - a.y;
  const l2 = abx * abx + aby * aby || 1;
  const t = clamp(((p.x - a.x) * abx + (p.y - a.y) * aby) / l2, 0, 1);
  return { x: a.x + abx * t, y: a.y + aby * t, t };
}

/** Push a circle back out of a segment and return the normal it was pushed along, or null. */
export function resolveCircleSegment(pos, vel, a, b, radius, restitution, friction) {
  const c = closestOnSegment(pos, a, b);
  let nx = pos.x - c.x;
  let ny = pos.y - c.y;
  let d = Math.hypot(nx, ny);
  if (d >= radius) return null;
  if (d < 1e-6) {
    // Dead centre: use the segment's normal so the ball cannot stay stuck inside it.
    const n = norm(perp(sub(b, a)));
    nx = n.x;
    ny = n.y;
    d = 0;
  }
  const n = { x: nx / (d || 1), y: ny / (d || 1) };
  pos.x = c.x + n.x * radius;
  pos.y = c.y + n.y * radius;
  const vn = vel.x * n.x + vel.y * n.y;
  if (vn < 0) {
    const bounce = -(1 + restitution) * vn;
    vel.x += n.x * bounce;
    vel.y += n.y * bounce;
    if (friction) {
      // Scrub a little of the tangential speed: walls are not ice.
      const tx = -n.y;
      const ty = n.x;
      const vt = vel.x * tx + vel.y * ty;
      vel.x -= tx * vt * friction;
      vel.y -= ty * vt * friction;
    }
  }
  return n;
}

/** Bounce a circle off a point (a post, a bumper, a lane divider). */
export function resolveCirclePoint(pos, vel, c, radius, restitution) {
  let nx = pos.x - c.x;
  let ny = pos.y - c.y;
  let d = Math.hypot(nx, ny);
  if (d >= radius) return null;
  if (d < 1e-6) {
    nx = 0;
    ny = 1;
    d = 0;
  }
  const n = { x: nx / (d || 1), y: ny / (d || 1) };
  pos.x = c.x + n.x * radius;
  pos.y = c.y + n.y * radius;
  const vn = vel.x * n.x + vel.y * n.y;
  if (vn < 0) {
    const bounce = -(1 + restitution) * vn;
    vel.x += n.x * bounce;
    vel.y += n.y * bounce;
  }
  return n;
}

export function inCircle(p, c, radius) {
  return (p.x - c.x) ** 2 + (p.y - c.y) ** 2 <= radius * radius;
}

/** Shortest distance from p to segment ab. */
export function distanceToSegment(p, a, b) {
  const c = closestOnSegment(p, a, b);
  return Math.hypot(p.x - c.x, p.y - c.y);
}
