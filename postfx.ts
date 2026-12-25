import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";

/**
 * Cinematic post stack: bloom for every neon / muzzle flash, then a single
 * cheap grade pass (vignette, film grain, chromatic edges, contrast + lift).
 *
 * Everything is created lazily and can be switched off at runtime, because the
 * adaptive governor in the engine turns it down the moment frames get expensive.
 */
const GradeShader = {
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null },
    uTime: { value: 0 },
    uVignette: { value: 0.3 },
    uGrain: { value: 0.032 },
    uAberration: { value: 0.0016 },
    uContrast: { value: 1.04 },
    uSaturation: { value: 1.05 },
    uLift: { value: new THREE.Vector3(0.006, 0.012, 0.026) },
    uHurt: { value: 0 },
    uFlash: { value: 0 },
    uTint: { value: new THREE.Color("#7fd8ff") },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }`,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uTime, uVignette, uGrain, uAberration, uContrast, uSaturation, uHurt, uFlash;
    uniform vec3 uLift, uTint;
    varying vec2 vUv;

    void main() {
      vec2 uv = vUv;
      vec2 c = uv - 0.5;
      float r2 = dot(c, c);

      // chromatic aberration grows towards the edges of the lens
      vec2 off = c * uAberration * (1.0 + r2 * 3.0);
      vec3 col;
      col.r = texture2D(tDiffuse, uv + off).r;
      col.g = texture2D(tDiffuse, uv).g;
      col.b = texture2D(tDiffuse, uv - off).b;

      // contrast + saturation around a filmic mid grey
      col = (col - 0.5) * uContrast + 0.5;
      float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
      col = mix(vec3(luma), col, uSaturation);

      // tinted lift keeps the blacks from turning flat grey
      col += uLift;

      // vignette: soft lens falloff
      float vig = smoothstep(0.95, 0.18, r2 * (1.0 + uVignette * 2.2));
      col *= mix(1.0, vig, clamp(uVignette * 1.6, 0.0, 1.0));

      // film grain, animated so it never looks like a still
      float grain = fract(sin(dot(uv * uTime, vec2(12.9898, 78.233))) * 43758.5453);
      col += (grain - 0.5) * uGrain;

      // damage / reward tinting driven by the engine
      col = mix(col, col * vec3(1.0, 0.42, 0.42) + vec3(0.16, 0.0, 0.0), uHurt * 0.85);
      col = mix(col, col + uTint * 0.5, uFlash);

      gl_FragColor = vec4(col, 1.0);
    }`,
};

export class PostFX {
  composer: EffectComposer;
  bloom: UnrealBloomPass;
  grade: ShaderPass;
  private time = 0;
  enabled = true;
  bloomOn = true;

  constructor(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera, size: { w: number; h: number }, bloomStrength = 0.72) {
    this.composer = new EffectComposer(renderer);
    this.composer.addPass(new RenderPass(scene, camera));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(size.w, size.h), bloomStrength, 0.45, 0.9);
    this.composer.addPass(this.bloom);
    this.grade = new ShaderPass(GradeShader);
    this.composer.addPass(this.grade);
    this.composer.addPass(new OutputPass());
    this.composer.setSize(size.w, size.h);
  }

  setPixelRatio(r: number) {
    this.composer.setPixelRatio(r);
  }

  setSize(w: number, h: number) {
    this.composer.setSize(w, h);
    this.bloom.resolution.set(w, h);
  }

  setBloom(on: boolean) {
    if (this.bloomOn === on) return;
    this.bloomOn = on;
    this.bloom.enabled = on;
  }

  setBloomStrength(v: number) {
    this.bloom.strength = v;
  }

  /** 0..1 red damage wash, 0..1 reward/pickup flash */
  feedback(hurt: number, flash: number, tint?: THREE.Color) {
    const u = this.grade.uniforms;
    u.uHurt.value = hurt;
    u.uFlash.value = flash;
    if (tint) (u.uTint.value as THREE.Color).copy(tint);
  }

  render(dt: number) {
    this.time += dt;
    this.grade.uniforms.uTime.value = this.time % 128;
    if (this.enabled) this.composer.render(dt);
  }

  dispose() {
    this.composer.dispose();
  }
}
