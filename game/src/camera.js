// A real pinhole camera for a table that lies in the plane z=0. It sits above and behind the
// drain, looking up the playfield, so the near end is wide at the bottom of the frame and the far
// end narrows toward the top. It also reports a scale per point, so a ball drawn there has the
// right size at every depth. Everything is fitted to the frame, plus an optional zoom.

import { FRAME, DEG } from './config.js';

function cross(a, b) {
  return {
    x: a.y * b.z - a.z * b.y,
    y: a.z * b.x - a.x * b.z,
    z: a.x * b.y - a.y * b.x,
  };
}

function unit(v) {
  const l = Math.hypot(v.x, v.y, v.z) || 1;
  return { x: v.x / l, y: v.y / l, z: v.z / l };
}

const DEFAULT_EYE = { x: 0, y: -340, z: 780 };
const DEFAULT_TARGET = { x: 0, y: 430, z: 0 };

/** The box the camera frames: the playfield and its apron. The cabinet is deliberately larger than
 * this box, so its body bleeds off both sides of the frame instead of sitting in dead space. */
export const FIT_BOX = { x0: -330, x1: 330, y0: -10, y1: 780 };

/**
 * Build the camera. `zoom` and `focus` are applied on top of the fit, in frame pixels; the shots
 * use them to lean in on damage without changing the projection itself.
 */
export function createCamera({ eye = DEFAULT_EYE, target = DEFAULT_TARGET, fov = 44, box = FIT_BOX, zoom = 1, focus = null, shift = { x: 0, y: 0 }, frame = FRAME } = {}) {
  const forward = unit({ x: target.x - eye.x, y: target.y - eye.y, z: target.z - eye.z });
  const worldUp = { x: 0, y: 0, z: 1 };
  const right = unit(cross(forward, worldUp));
  const up = unit(cross(right, forward));

  function raw(x, y, z) {
    const dx = x - eye.x;
    const dy = y - eye.y;
    const dz = z - eye.z;
    const cz = dx * forward.x + dy * forward.y + dz * forward.z;
    const safe = Math.max(cz, 1);
    const cx = dx * right.x + dy * right.y + dz * right.z;
    const cy = dx * up.x + dy * up.y + dz * up.z;
    return { x: cx / safe, y: -cy / safe, s: 1 / safe };
  }

  // Fit: project the framing box's corners with a focal of 1, then choose the focal and offset.
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const x of [box.x0, box.x1]) {
    for (const y of [box.y0, box.y1]) {
      for (const z of [0, 260]) {
        const p = raw(x, y, z);
        minX = Math.min(minX, p.x);
        maxX = Math.max(maxX, p.x);
        minY = Math.min(minY, p.y);
        maxY = Math.max(maxY, p.y);
      }
    }
  }
  const focal = Math.min(frame.width / (maxX - minX), frame.height / (maxY - minY));
  // The frame can be nudged in pixels, so the panel on the cover keeps a clear column.
  const ox = frame.width / 2 - ((minX + maxX) / 2) * focal + shift.x;
  const oy = frame.height / 2 - ((minY + maxY) / 2) * focal + shift.y;

  const fx = focus ? focus.x : frame.width / 2;
  const fy = focus ? focus.y : frame.height / 2;

  const camera = {
    eye,
    forward,
    right,
    up,
    focal,
    zoom,
    /** Project a world point (z is height above the playfield). */
    project(x, y, z = 0) {
      const p = raw(x, y, z);
      const px = ox + p.x * focal;
      const py = oy + p.y * focal;
      return {
        x: fx + (px - fx) * zoom,
        y: fy + (py - fy) * zoom,
        s: p.s * focal * zoom,
        depth: p.s,
      };
    },
    /** Convenience for a {x, y} point at a height. */
    at(p, z = 0) {
      return camera.project(p.x, p.y, z);
    },
    /** Screen-space zoom applied after projection, for shapes already in pixels. */
    framePoint(p) {
      return { x: fx + (p.x - fx) * zoom, y: fy + (p.y - fy) * zoom };
    },
    toFrame(p) {
      return camera.at(p, 0);
    },
  };
  return camera;
}

/** Screen position of the table's four corners, handy for the cabinet art's silhouette. */
export function tableQuad(camera, halfWidth = 300, y0 = 0, y1 = 880) {
  return [
    camera.project(-halfWidth, y0),
    camera.project(halfWidth, y0),
    camera.project(halfWidth, y1),
    camera.project(-halfWidth, y1),
  ];
}

/** How many pixels tall the playfield is, for scaling overlays. */
export function tableHeightPixels(camera, y0 = 0, y1 = 880) {
  const near = camera.project(0, y0);
  const far = camera.project(0, y1);
  return Math.abs(far.y - near.y);
}

/** A yawed mini-camera for the little 3D plate at the top of the rules card. */
export function createInsector({ width, height, yaw = -0.5, pitch = 0.62 } = {}) {
  const cosY = Math.cos(yaw);
  const sinY = Math.sin(yaw);
  const cosP = Math.cos(pitch);
  const sinP = Math.sin(pitch);
  const scale = Math.min(width / 940, height / 760);
  return {
    project(x, y, z = 0) {
      const xr = x * cosY - y * sinY;
      const yr = x * sinY + y * cosY;
      const sy = yr * cosP - z * sinP;
      return {
        x: width / 2 + xr * scale,
        y: height / 2 + sy * scale,
        s: scale,
      };
    },
  };
}

export { DEG };
