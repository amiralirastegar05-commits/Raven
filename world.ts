/* Collision world: axis-aligned boxes, character movement, ray casting. */

export interface AABB {
  minX: number;
  minY: number;
  minZ: number;
  maxX: number;
  maxY: number;
  maxZ: number;
}

export interface V3 {
  x: number;
  y: number;
  z: number;
}

export interface Mover {
  pos: V3;
  vel: V3;
  onGround: boolean;
  radius: number;
  height: number;
}

export interface RayHit {
  t: number;
  nx: number;
  ny: number;
  nz: number;
}

export const GRAVITY = 26;
export const STEP_HEIGHT = 0.6;
const EPS = 0.01;

/** Ray / AABB slab test. Returns entry distance or -1 */
export function rayAABB(
  ox: number, oy: number, oz: number,
  dx: number, dy: number, dz: number,
  b: AABB, maxT: number,
  out?: RayHit
): number {
  const ix = 1 / (dx === 0 ? 1e-9 : dx);
  const iy = 1 / (dy === 0 ? 1e-9 : dy);
  const iz = 1 / (dz === 0 ? 1e-9 : dz);
  let t1 = (b.minX - ox) * ix;
  let t2 = (b.maxX - ox) * ix;
  let tmin = Math.min(t1, t2);
  let tmax = Math.max(t1, t2);
  let axis = 0;
  let sign = t1 < t2 ? -1 : 1;
  t1 = (b.minY - oy) * iy;
  t2 = (b.maxY - oy) * iy;
  const ymin = Math.min(t1, t2);
  if (ymin > tmin) {
    tmin = ymin;
    axis = 1;
    sign = t1 < t2 ? -1 : 1;
  }
  tmax = Math.min(tmax, Math.max(t1, t2));
  t1 = (b.minZ - oz) * iz;
  t2 = (b.maxZ - oz) * iz;
  const zmin = Math.min(t1, t2);
  if (zmin > tmin) {
    tmin = zmin;
    axis = 2;
    sign = t1 < t2 ? -1 : 1;
  }
  tmax = Math.min(tmax, Math.max(t1, t2));
  if (tmax < 0 || tmin > tmax || tmin > maxT) return -1;
  const t = tmin < 0 ? 0 : tmin;
  if (out) {
    out.t = t;
    out.nx = axis === 0 ? sign : 0;
    out.ny = axis === 1 ? sign : 0;
    out.nz = axis === 2 ? sign : 0;
  }
  return t;
}

export class World {
  solids: AABB[] = [];
  bounds = { x0: -30, x1: 30, z0: -30, z1: 30 };
  private _hit: RayHit = { t: 0, nx: 0, ny: 1, nz: 0 };

  constructor(solids: AABB[], bounds: { x0: number; x1: number; z0: number; z1: number }) {
    this.solids = solids;
    this.bounds = bounds;
  }

  /** Is the capsule-ish AABB free of solids? */
  isFree(x: number, y: number, z: number, r = 0.32, h = 1.85, margin = 0): boolean {
    for (const b of this.solids) {
      if (
        x + r + margin > b.minX && x - r - margin < b.maxX &&
        z + r + margin > b.minZ && z - r - margin < b.maxZ &&
        y + h > b.minY + 0.001 && y < b.maxY - 0.001
      )
        return false;
    }
    return true;
  }

  move(e: Mover, dt: number) {
    const r = e.radius;
    const h = e.height;
    const p = e.pos;
    const v = e.vel;
    const solids = this.solids;

    // ---- X ----
    let dx = v.x * dt;
    p.x += dx;
    for (let i = 0; i < solids.length; i++) {
      const b = solids[i];
      if (p.y + h <= b.minY + EPS || p.y >= b.maxY - EPS) continue;
      if (p.x + r <= b.minX || p.x - r >= b.maxX || p.z + r <= b.minZ || p.z - r >= b.maxZ) continue;
      if (e.onGround && b.maxY - p.y <= STEP_HEIGHT && this.isFree(p.x, b.maxY + 0.002, p.z, r * 0.98, h)) {
        p.y = b.maxY;
        continue;
      }
      if (dx > 0 || (dx === 0 && p.x < (b.minX + b.maxX) / 2)) p.x = b.minX - r - 0.001;
      else p.x = b.maxX + r + 0.001;
      v.x = 0;
      dx = 0;
    }

    // ---- Z ----
    let dz = v.z * dt;
    p.z += dz;
    for (let i = 0; i < solids.length; i++) {
      const b = solids[i];
      if (p.y + h <= b.minY + EPS || p.y >= b.maxY - EPS) continue;
      if (p.x + r <= b.minX || p.x - r >= b.maxX || p.z + r <= b.minZ || p.z - r >= b.maxZ) continue;
      if (e.onGround && b.maxY - p.y <= STEP_HEIGHT && this.isFree(p.x, b.maxY + 0.002, p.z, r * 0.98, h)) {
        p.y = b.maxY;
        continue;
      }
      if (dz > 0 || (dz === 0 && p.z < (b.minZ + b.maxZ) / 2)) p.z = b.minZ - r - 0.001;
      else p.z = b.maxZ + r + 0.001;
      v.z = 0;
      dz = 0;
    }

    // ---- Y ----
    const prevY = p.y;
    v.y -= GRAVITY * dt;
    if (v.y < -45) v.y = -45;
    p.y += v.y * dt;
    e.onGround = false;
    const rr = r * 0.92;
    for (let i = 0; i < solids.length; i++) {
      const b = solids[i];
      if (p.x + rr <= b.minX || p.x - rr >= b.maxX || p.z + rr <= b.minZ || p.z - rr >= b.maxZ) continue;
      if (p.y >= b.maxY || p.y + h <= b.minY) continue;
      if (v.y <= 0 && prevY >= b.maxY - 0.03) {
        p.y = b.maxY;
        v.y = 0;
        e.onGround = true;
      } else if (v.y > 0 && prevY + h <= b.minY + 0.03) {
        p.y = b.minY - h - 0.001;
        v.y = 0;
      }
    }
  }

  /** Nearest solid hit along ray, or null */
  raycast(ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, maxT: number): RayHit | null {
    let best = maxT;
    let found = false;
    const out = this._hit;
    const tmp: RayHit = { t: 0, nx: 0, ny: 0, nz: 0 };
    for (let i = 0; i < this.solids.length; i++) {
      const t = rayAABB(ox, oy, oz, dx, dy, dz, this.solids[i], best, tmp);
      if (t >= 0 && t < best) {
        best = t;
        out.t = t;
        out.nx = tmp.nx;
        out.ny = tmp.ny;
        out.nz = tmp.nz;
        found = true;
      }
    }
    return found ? out : null;
  }

  /** Line of sight between two points */
  hasLOS(ax: number, ay: number, az: number, bx: number, by: number, bz: number): boolean {
    const dx = bx - ax, dy = by - ay, dz = bz - az;
    const len = Math.hypot(dx, dy, dz);
    if (len < 0.01) return true;
    const ndx = dx / len, ndy = dy / len, ndz = dz / len;
    for (let i = 0; i < this.solids.length; i++) {
      const t = rayAABB(ax, ay, az, ndx, ndy, ndz, this.solids[i], len - 0.05);
      if (t >= 0 && t < len - 0.05) return false;
    }
    return true;
  }

  /** Lowest standable surface at (x,z) where a body of given size fits. Returns NaN if none. */
  standY(x: number, z: number, r = 0.4, maxY = 8): number {
    const tops: number[] = [0];
    for (const b of this.solids) {
      if (x > b.minX - 0.01 && x < b.maxX + 0.01 && z > b.minZ - 0.01 && z < b.maxZ + 0.01 && b.maxY >= 0 && b.maxY < maxY) tops.push(b.maxY);
    }
    tops.sort((a, b) => a - b);
    for (const y of tops) {
      // must actually have support (some solid top at y) or be y==0 floor
      if (this.isFree(x, y + 0.01, z, r, 1.85)) return y;
    }
    return NaN;
  }
}
