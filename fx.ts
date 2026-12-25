import * as THREE from "three";
import type { MapDef } from "./maps";

/* ------------------------------------------------------------------ */
/* debris + tracers                                                    */
/* ------------------------------------------------------------------ */
interface Tracer {
  mesh: THREE.Mesh;
  life: number;
  max: number;
}

export class FX {
  scene: THREE.Scene;
  N = 420;
  debris: THREE.InstancedMesh;
  pos: Float32Array;
  vel: Float32Array;
  life: Float32Array;
  maxLife: Float32Array;
  size: Float32Array;
  grav: Float32Array;
  rot: Float32Array;
  next = 0;
  tracers: Tracer[] = [];
  private dummy = new THREE.Object3D();
  private col = new THREE.Color();

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    const N = this.N;
    this.pos = new Float32Array(N * 3);
    this.vel = new Float32Array(N * 3);
    this.life = new Float32Array(N);
    this.maxLife = new Float32Array(N).fill(1);
    this.size = new Float32Array(N);
    this.grav = new Float32Array(N);
    this.rot = new Float32Array(N);
    this.debris = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial({ color: 0xffffff }), N);
    this.debris.frustumCulled = false;
    this.debris.castShadow = false;
    for (let i = 0; i < N; i++) {
      this.dummy.scale.setScalar(0);
      this.dummy.updateMatrix();
      this.debris.setMatrixAt(i, this.dummy.matrix);
      this.debris.setColorAt(i, this.col.set("#ffffff"));
    }
    scene.add(this.debris);

    for (let i = 0; i < 20; i++) {
      const m = new THREE.Mesh(
        new THREE.BoxGeometry(1, 1, 1),
        new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })
      );
      m.visible = false;
      m.frustumCulled = false;
      scene.add(m);
      this.tracers.push({ mesh: m, life: 0, max: 0.1 });
    }
  }

  burst(x: number, y: number, z: number, colors: string[], count: number, speed: number, size: number, life: number, nx = 0, ny = 1, nz = 0, spread = 1, gravity = 16) {
    for (let k = 0; k < count; k++) {
      const i = this.next;
      this.next = (this.next + 1) % this.N;
      const a = Math.random() * Math.PI * 2;
      const u = Math.random() * 2 - 1;
      const r = Math.sqrt(1 - u * u);
      let vx = Math.cos(a) * r * spread + nx * 0.9;
      let vy = u * spread + ny * 0.9 + 0.35;
      let vz = Math.sin(a) * r * spread + nz * 0.9;
      const sp = speed * (0.4 + Math.random() * 0.8);
      vx *= sp;
      vy *= sp;
      vz *= sp;
      this.pos[i * 3] = x;
      this.pos[i * 3 + 1] = y;
      this.pos[i * 3 + 2] = z;
      this.vel[i * 3] = vx;
      this.vel[i * 3 + 1] = vy;
      this.vel[i * 3 + 2] = vz;
      const l = life * (0.6 + Math.random() * 0.6);
      this.life[i] = l;
      this.maxLife[i] = l;
      this.size[i] = size * (0.5 + Math.random() * 0.8);
      this.grav[i] = gravity;
      this.rot[i] = Math.random() * 6;
      this.debris.setColorAt(i, this.col.set(colors[Math.floor(Math.random() * colors.length)]));
    }
    if (this.debris.instanceColor) this.debris.instanceColor.needsUpdate = true;
  }

  tracer(ax: number, ay: number, az: number, bx: number, by: number, bz: number, color: string, width = 0.04, life = 0.12) {
    let t = this.tracers.find((q) => q.life <= 0);
    if (!t) t = this.tracers[0];
    const len = Math.hypot(bx - ax, by - ay, bz - az);
    if (len < 0.05) return;
    const m = t.mesh;
    m.visible = true;
    m.position.set((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2);
    m.lookAt(bx, by, bz);
    m.scale.set(width, width, len);
    (m.material as THREE.MeshBasicMaterial).color.set(color);
    (m.material as THREE.MeshBasicMaterial).opacity = 0.9;
    t.life = life;
    t.max = life;
  }

  update(dt: number) {
    const d = this.dummy;
    for (let i = 0; i < this.N; i++) {
      if (this.life[i] <= 0) continue;
      this.life[i] -= dt;
      const i3 = i * 3;
      this.vel[i3 + 1] -= this.grav[i] * dt;
      this.pos[i3] += this.vel[i3] * dt;
      this.pos[i3 + 1] += this.vel[i3 + 1] * dt;
      this.pos[i3 + 2] += this.vel[i3 + 2] * dt;
      if (this.pos[i3 + 1] < 0.03) {
        this.pos[i3 + 1] = 0.03;
        this.vel[i3 + 1] *= -0.35;
        this.vel[i3] *= 0.6;
        this.vel[i3 + 2] *= 0.6;
      }
      const k = Math.max(0, this.life[i] / this.maxLife[i]);
      d.position.set(this.pos[i3], this.pos[i3 + 1], this.pos[i3 + 2]);
      d.rotation.set(this.rot[i] + this.life[i] * 5, this.rot[i] * 0.7, 0);
      d.scale.setScalar(this.life[i] > 0 ? this.size[i] * Math.min(1, k * 2.5) : 0);
      d.updateMatrix();
      this.debris.setMatrixAt(i, d.matrix);
    }
    this.debris.instanceMatrix.needsUpdate = true;
    for (const t of this.tracers) {
      if (t.life > 0) {
        t.life -= dt;
        const k = Math.max(0, t.life / t.max);
        (t.mesh.material as THREE.MeshBasicMaterial).opacity = k * 0.9;
        t.mesh.scale.x = t.mesh.scale.y = Math.max(0.005, t.mesh.scale.x * (0.9 + 0.1 * k));
        if (t.life <= 0) t.mesh.visible = false;
      }
    }
  }

  dispose() {
    this.debris.geometry.dispose();
    (this.debris.material as THREE.Material).dispose();
    this.debris.dispose();
    this.tracers.forEach((t) => {
      t.mesh.geometry.dispose();
      (t.mesh.material as THREE.Material).dispose();
    });
  }
}

/* ------------------------------------------------------------------ */
/* weather particles                                                   */
/* ------------------------------------------------------------------ */
function dotTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 32;
  const x = c.getContext("2d")!;
  const g = x.createRadialGradient(16, 16, 0, 16, 16, 16);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.5, "rgba(255,255,255,0.7)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  x.fillStyle = g;
  x.fillRect(0, 0, 32, 32);
  return new THREE.CanvasTexture(c);
}

export class Weather {
  points: THREE.Points | null = null;
  arr: Float32Array = new Float32Array(0);
  seed: Float32Array = new Float32Array(0);
  def: MapDef["weather"];
  tex: THREE.CanvasTexture | null = null;
  W = 46;
  H = 24;
  t = 0;

  constructor(scene: THREE.Scene, def: MapDef["weather"], density = 1) {
    this.def = def;
    if (def.kind === "none") return;
    const n = Math.floor(def.count * density);
    this.arr = new Float32Array(n * 3);
    this.seed = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      this.arr[i * 3] = (Math.random() - 0.5) * this.W;
      this.arr[i * 3 + 1] = Math.random() * this.H - 6;
      this.arr[i * 3 + 2] = (Math.random() - 0.5) * this.W;
      this.seed[i] = Math.random();
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(this.arr, 3));
    this.tex = dotTexture();
    const additive = def.kind === "sparks";
    this.points = new THREE.Points(
      geo,
      new THREE.PointsMaterial({
        size: def.size * (def.kind === "snow" ? 3.2 : 3.5),
        map: this.tex,
        color: def.color,
        transparent: true,
        opacity: def.kind === "dust" ? 0.5 : 0.9,
        depthWrite: false,
        blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
        sizeAttenuation: true,
      })
    );
    this.points.frustumCulled = false;
    scene.add(this.points);
  }

  update(dt: number, cam: THREE.Vector3) {
    if (!this.points) return;
    this.t += dt;
    const a = this.arr;
    const n = a.length / 3;
    const { kind, speed, wind } = this.def;
    const hw = this.W / 2;
    for (let i = 0; i < n; i++) {
      const s = this.seed[i];
      const i3 = i * 3;
      if (kind === "snow") {
        a[i3 + 1] -= (speed * (0.6 + s * 0.8)) * dt;
        a[i3] += (wind * (0.5 + s) + Math.sin(this.t * 0.8 + s * 20) * 0.4) * dt;
        a[i3 + 2] += Math.cos(this.t * 0.6 + s * 17) * 0.3 * dt;
      } else if (kind === "dust") {
        a[i3] += wind * (0.5 + s) * dt;
        a[i3 + 1] += Math.sin(this.t + s * 30) * 0.2 * dt;
        a[i3 + 2] += Math.sin(this.t * 0.5 + s * 12) * 0.5 * dt;
      } else if (kind === "sparks") {
        a[i3 + 1] += speed * (0.4 + s) * dt;
        a[i3] += Math.sin(this.t * 0.7 + s * 40) * 0.6 * dt;
        a[i3 + 2] += Math.cos(this.t * 0.5 + s * 33) * 0.6 * dt;
      } else {
        a[i3] += Math.sin(this.t * 0.4 + s * 50) * speed * dt * 2;
        a[i3 + 1] += Math.cos(this.t * 0.3 + s * 40) * speed * dt * 1.5;
        a[i3 + 2] += Math.sin(this.t * 0.35 + s * 60) * speed * dt * 2;
      }
      if (a[i3] > hw) a[i3] -= this.W;
      else if (a[i3] < -hw) a[i3] += this.W;
      if (a[i3 + 2] > hw) a[i3 + 2] -= this.W;
      else if (a[i3 + 2] < -hw) a[i3 + 2] += this.W;
      if (a[i3 + 1] < -7) a[i3 + 1] += this.H;
      else if (a[i3 + 1] > this.H - 7) a[i3 + 1] -= this.H;
    }
    (this.points.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    this.points.position.copy(cam);
  }

  dispose() {
    if (!this.points) return;
    this.points.geometry.dispose();
    (this.points.material as THREE.Material).dispose();
    this.tex?.dispose();
    this.points.removeFromParent();
  }
}

/* ------------------------------------------------------------------ */
/* sky dome, sun, stars, clouds                                        */
/* ------------------------------------------------------------------ */

/** soft billowing puff used by the cloud layer */
function puffTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const x = c.getContext("2d")!;
  const rnd = mulberry32(4711);
  x.clearRect(0, 0, 128, 128);
  for (let i = 0; i < 26; i++) {
    const r = 14 + rnd() * 30;
    const cx = 64 + (rnd() - 0.5) * 52;
    const cy = 46 + (rnd() - 0.5) * 30;
    const g = x.createRadialGradient(cx, cy, 0, cx, cy, r);
    g.addColorStop(0, "rgba(255,255,255,0.55)");
    g.addColorStop(0.55, "rgba(255,255,255,0.24)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    x.fillStyle = g;
    x.fillRect(0, 0, 128, 128);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class Sky {
  group = new THREE.Group();
  clouds = new THREE.Group();
  cloudList: { m: THREE.Group; speed: number; base: number }[] = [];
  disposables: { dispose: () => void }[] = [];
  t = 0;

  constructor(scene: THREE.Scene, def: MapDef) {
    const sunDirV = new THREE.Vector3(...def.sun.dir).normalize();
    const mat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        top: { value: new THREE.Color(def.sky[0]) },
        mid: { value: new THREE.Color(def.sky[1]) },
        bot: { value: new THREE.Color(def.sky[2]) },
        hazeCol: { value: new THREE.Color(def.sunDisc || def.sky[2]) },
        sunCol: { value: new THREE.Color(def.sunDisc || def.sun.color) },
        sunDir: { value: sunDirV.clone() },
      },
      vertexShader: `varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: `uniform vec3 top; uniform vec3 mid; uniform vec3 bot; uniform vec3 hazeCol; uniform vec3 sunCol; uniform vec3 sunDir; varying vec3 vP;
        void main(){
          vec3 dir = normalize(vP);
          float h = dir.y;
          vec3 c = h > 0.0 ? mix(mid, top, pow(clamp(h, 0.0, 1.0), 0.5)) : mix(mid, bot, pow(clamp(-h, 0.0, 1.0), 0.45));
          // soft bloom around the sun plus a wide atmospheric scatter
          float sd = max(dot(dir, normalize(sunDir)), 0.0);
          c += sunCol * (pow(sd, 42.0) * 0.85 + pow(sd, 5.0) * 0.13);
          // horizon haze band: separates the map from the sky and adds depth
          float band = 1.0 - smoothstep(0.0, 0.3, abs(h));
          c = mix(c, hazeCol, band * 0.15);
          // gentle vertical gradient noise keeps large skies from banding
          c += (fract(sin(dot(dir.xz, vec2(12.99, 78.23))) * 43758.5) - 0.5) * 0.006;
          gl_FragColor = vec4(c, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    const geo = new THREE.SphereGeometry(600, 28, 18);
    const dome = new THREE.Mesh(geo, mat);
    dome.renderOrder = -10;
    dome.frustumCulled = false;
    this.group.add(dome);
    this.disposables.push(geo, mat);

    if (def.sunDisc) {
      const c = document.createElement("canvas");
      c.width = c.height = 128;
      const x = c.getContext("2d")!;
      const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
      g.addColorStop(0, "rgba(255,255,255,1)");
      g.addColorStop(0.12, "rgba(255,255,255,1)");
      g.addColorStop(0.16, "rgba(255,240,200,0.55)");
      g.addColorStop(0.5, "rgba(255,220,160,0.14)");
      g.addColorStop(1, "rgba(255,220,160,0)");
      x.fillStyle = g;
      x.fillRect(0, 0, 128, 128);
      const tex = new THREE.CanvasTexture(c);
      const sm = new THREE.SpriteMaterial({ map: tex, color: def.sunDisc, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, transparent: true });
      const sun = new THREE.Sprite(sm);
      const d = new THREE.Vector3(...def.sun.dir).normalize().multiplyScalar(520);
      sun.position.copy(d);
      sun.scale.setScalar(200);
      this.group.add(sun);
      this.disposables.push(tex, sm);
    }

    if (def.stars) {
      const n = 900;
      const p = new Float32Array(n * 3);
      const col = new Float32Array(n * 3);
      const cc = new THREE.Color();
      for (let i = 0; i < n; i++) {
        const u = Math.random() * 2 - 1;
        const a = Math.random() * Math.PI * 2;
        const r = Math.sqrt(1 - u * u);
        const y = Math.abs(u) * 0.95 + 0.05;
        p[i * 3] = Math.cos(a) * r * 560;
        p[i * 3 + 1] = y * 560;
        p[i * 3 + 2] = Math.sin(a) * r * 560;
        cc.set(["#ffffff", "#9ff3ff", "#ffb6f5", "#fff3a8"][i % 4]);
        col[i * 3] = cc.r;
        col[i * 3 + 1] = cc.g;
        col[i * 3 + 2] = cc.b;
      }
      const sg = new THREE.BufferGeometry();
      sg.setAttribute("position", new THREE.BufferAttribute(p, 3));
      sg.setAttribute("color", new THREE.BufferAttribute(col, 3));
      const sm = new THREE.PointsMaterial({ size: 2.2, sizeAttenuation: false, vertexColors: true, fog: false, transparent: true, depthWrite: false });
      this.group.add(new THREE.Points(sg, sm));
      this.disposables.push(sg, sm);
    }
    scene.add(this.group);

    if (def.clouds) {
      // soft layered sprites read far better than hard boxes, and cost one draw
      // call per material rather than one per cube
      const tex = puffTexture();
      const tint = new THREE.Color("#ffffff").lerp(new THREE.Color(def.sky[1]), def.id === "city" ? 0.42 : def.id === "desert" ? 0.3 : 0.12);
      const cm = new THREE.SpriteMaterial({
        map: tex, color: tint, transparent: true, opacity: 0.62, depthWrite: false,
        fog: false, blending: THREE.NormalBlending,
      });
      const cmLit = cm.clone();
      cmLit.color = tint.clone().lerp(new THREE.Color(def.sunDisc || "#ffd9a0"), 0.35);
      cmLit.opacity = 0.5;
      this.disposables.push(tex, cm, cmLit);
      const baseY = def.id === "island" ? 190 : 120;
      for (let i = 0; i < 18; i++) {
        const g = new THREE.Group();
        const parts = 3 + Math.floor(Math.random() * 4);
        const spread = 26 + Math.random() * 34;
        for (let k = 0; k < parts; k++) {
          const sp = new THREE.Sprite(Math.random() < 0.5 ? cm : cmLit);
          const sc = 34 + Math.random() * 58;
          sp.scale.set(sc, sc * (0.42 + Math.random() * 0.2), 1);
          sp.position.set((Math.random() - 0.5) * spread, (Math.random() - 0.5) * 12, (Math.random() - 0.5) * spread * 0.7);
          g.add(sp);
        }
        const base = Math.random() * 760 - 380;
        g.position.set(base, baseY + Math.random() * 60, Math.random() * 760 - 380);
        this.clouds.add(g);
        this.cloudList.push({ m: g, speed: 1.4 + Math.random() * 2.6, base });
      }
      scene.add(this.clouds);
    }
  }

  update(dt: number, cam: THREE.Vector3) {
    this.t += dt;
    this.group.position.copy(cam);this.clouds.visible=this.group.visible;
    if (this.cloudList.length) {
      this.clouds.position.set(cam.x, 0, cam.z);
      for (const c of this.cloudList) {
        c.m.position.x += c.speed * dt;
        if (c.m.position.x > 350) c.m.position.x -= 700;
      }
    }
  }

  dispose() {
    this.disposables.forEach((d) => d.dispose());
    this.group.removeFromParent();
    this.clouds.removeFromParent();
  }
}
