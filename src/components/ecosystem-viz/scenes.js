import * as THREE from 'three';
import { ColorPalette } from './palettes';
import {
  GLOBE_DOT_FRAGMENT,
  GLOBE_DOT_VERTEX,
  GLOBE_LINE_FRAGMENT,
  GLOBE_LINE_VERTEX,
  RADIAL_DOT_FRAGMENT,
  RADIAL_DOT_VERTEX,
  RADIAL_LINE_FRAGMENT,
  RADIAL_LINE_VERTEX,
  SPLINE_DOT_FRAGMENT,
  SPLINE_DOT_VERTEX,
  SPLINE_LINE_FRAGMENT,
  SPLINE_LINE_VERTEX,
  WAVE_DOT_FRAGMENT,
  WAVE_DOT_VERTEX,
  WAVE_LINE_FRAGMENT,
  WAVE_LINE_VERTEX,
} from './shaders';

const MORPH_DURATION_SEC = 1.25;
const BASE_POINT_SIZE = 9.5;
const RADIAL_ORIGIN = new THREE.Vector3(0, -2.3, -0.4);
const GLOBE_TILT_EULER = new THREE.Euler(
  THREE.MathUtils.degToRad(42),
  THREE.MathUtils.degToRad(22),
  THREE.MathUtils.degToRad(26)
);
const GLOBE_OFFSET = new THREE.Vector3(0, -2.5, -1.35);

function createMidpointCloud(count = 400, radius = 12) {
  const pts = [];
  const offset = 2 / count;
  const increment = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < count; i += 1) {
    const y = i * offset - 1 + offset / 2;
    const r = Math.sqrt(1 - y * y);
    const phi = ((i + 1) % count) * increment;
    const x = Math.cos(phi) * r * radius + THREE.MathUtils.randFloat(-9, 9);
    const yy = y * radius + THREE.MathUtils.randFloat(-9, 9);
    const z = Math.sin(phi) * r * radius - 90;
    pts.push(new THREE.Vector3(x, yy, z));
  }
  return pts;
}

const MIDPOINT_CLOUD = createMidpointCloud();

function createCircleTexture(dpr = 1) {
  const scale = Math.max(2, Math.ceil(dpr));
  const size = scale * 12;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const half = size / 2;
  ctx.clearRect(0, 0, size, size);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(half, half, Math.max(2, half - 4), 0, Math.PI * 2);
  ctx.fill();
  const texture = new THREE.CanvasTexture(canvas);
  texture.needsUpdate = true;
  return texture;
}

class SimpleTween {
  constructor(durationSec, updateFn, completeFn = () => {}) {
    this.durationMs = durationSec * 1000;
    this.updateFn = updateFn;
    this.completeFn = completeFn;
    this.rafId = null;
    this.cancelled = false;
  }

  start() {
    this.cancelled = false;
    const startTime = performance.now();
    const tick = (now) => {
      if (this.cancelled) return;
      const t = this.durationMs <= 0 ? 1 : Math.min(1, (now - startTime) / this.durationMs);
      this.updateFn(t);
      if (t < 1) {
        this.rafId = requestAnimationFrame(tick);
      } else {
        this.rafId = null;
        this.completeFn(1);
      }
    };
    this.rafId = requestAnimationFrame(tick);
  }

  cancel() {
    this.cancelled = true;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }
}

function generateFibonacciSphereDirections(count) {
  const dirs = [];
  const goldenAngle = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < count; i += 1) {
    const y = 1 - (i / Math.max(1, count - 1)) * 2;
    const r = Math.sqrt(Math.max(0, 1 - y * y));
    const theta = goldenAngle * i;
    dirs.push(new THREE.Vector3(Math.cos(theta) * r, y, Math.sin(theta) * r).normalize());
  }
  return dirs;
}

function populateMorphBuffers(geometry, startPoints) {
  const posAttr = geometry.getAttribute('position');
  const startAttr = geometry.getAttribute('positionStart');
  if (!posAttr || !startAttr) return;
  const count = posAttr.count;
  const srcLen = startPoints?.length || 0;
  for (let i = 0; i < count; i += 1) {
    if (srcLen > 0) {
      const p = startPoints[i % srcLen];
      startAttr.setXYZ(i, p.x, p.y, p.z);
    } else {
      startAttr.setXYZ(i, posAttr.getX(i), posAttr.getY(i), posAttr.getZ(i));
    }
  }
  startAttr.needsUpdate = true;
}

function applyPaletteToUniforms(uniformsList, palette) {
  for (const uniforms of uniformsList) {
    if (uniforms.gradientColorTop) uniforms.gradientColorTop.value.copy(palette.colorTop);
    if (uniforms.gradientColorBottom) uniforms.gradientColorBottom.value.copy(palette.colorBottom);
    if (uniforms.gradientColorStop) uniforms.gradientColorStop.value.copy(palette.colorStop);
  }
}

class BaseVizScene {
  constructor(canvas, renderer, camera, circleTexture, initialPalette) {
    this.canvas = canvas;
    this.renderer = renderer;
    this.camera = camera;
    this.circleTexture = circleTexture;
    this.palette = initialPalette;
    this.scene = new THREE.Scene();
    this.paused = true;
    this.initialized = false;
    this.colorTween = null;
    this.uniformTargets = [];
  }

  setColorPalette(targetPalette, animate = true) {
    if (this.colorTween) {
      this.colorTween.cancel();
      this.colorTween = null;
    }
    if (!animate || !this.initialized) {
      this.palette = targetPalette;
      applyPaletteToUniforms(this.uniformTargets, targetPalette);
      return;
    }
    const startPalette = this.palette;
    this.colorTween = new SimpleTween(
      0.5,
      (t) => {
        const lerped = ColorPalette.lerp(startPalette, targetPalette, t);
        this.palette = lerped;
        applyPaletteToUniforms(this.uniformTargets, lerped);
      },
      () => {
        this.palette = targetPalette;
        applyPaletteToUniforms(this.uniformTargets, targetPalette);
        this.colorTween = null;
      }
    );
    this.colorTween.start();
  }

  addListeners() {}
  removeListeners() {}
  resize() {}
  reset() {}
  cancelIntro() {}

  dispose() {
    if (this.colorTween) this.colorTween.cancel();
    this.removeListeners();
    this.scene.traverse((obj) => {
      if (obj.geometry) obj.geometry.dispose();
      if (obj.material) {
        if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
        else obj.material.dispose();
      }
    });
  }
}

// ── Scene 0: Radial Starburst (10+ Startups) ─────────────────────────────────

class RadialBurstScene extends BaseVizScene {
  constructor(...args) {
    super(...args);
    this.mouse = new THREE.Vector2(999, 999);
    this.baseTips = [];
    this.currentTips = [];
    this.velocities = [];
    this.introActive = false;
    this.introStart = 0;

    this.onMouseMove = (e) => {
      const rect = this.canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      this.mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      this.mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    };
    this.onMouseLeave = () => {
      this.mouse.set(999, 999);
    };
  }

  initScene() {
    if (this.initialized) return;
    const totalLines = 960;
    const dirs = generateFibonacciSphereDirections(totalLines);

    const tips = [];
    for (let i = 0; i < totalLines; i += 1) {
      const dir = dirs[i];
      if (dir.y < -0.02) continue;
      const len = THREE.MathUtils.randFloat(2.75, 3.75);
      const tip = RADIAL_ORIGIN.clone().addScaledVector(dir, len);
      if (tip.z > 2.6 || tip.y > 1.72) continue;
      tips.push(tip);
    }

    this.baseTips = tips;
    this.currentTips = tips.map((t) => t.clone());
    this.velocities = tips.map(() => new THREE.Vector3());

    const lineCount = tips.length;
    const linePositions = new Float32Array(lineCount * 2 * 3);
    const lineIds = new Float32Array(lineCount * 2);
    const vertexEnds = new Float32Array(lineCount * 2);

    const dotPositions = new Float32Array(lineCount * 3);
    const dotStarts = new Float32Array(lineCount * 3);
    const dotMids = new Float32Array(lineCount * 3);
    const dotIds = new Float32Array(lineCount);
    const dotDistances = new Float32Array(lineCount);

    for (let i = 0; i < lineCount; i += 1) {
      const tip = tips[i];
      // Extend faint line tip slightly beyond the dot (1.08x) matching Stripe's extracted sunburst
      const rayEnd = RADIAL_ORIGIN.clone().lerp(tip, i % 3 === 0 ? 1.1 : 1.0);
      const li = i * 6;
      linePositions[li] = RADIAL_ORIGIN.x;
      linePositions[li + 1] = RADIAL_ORIGIN.y;
      linePositions[li + 2] = RADIAL_ORIGIN.z;
      linePositions[li + 3] = rayEnd.x;
      linePositions[li + 4] = rayEnd.y;
      linePositions[li + 5] = rayEnd.z;
      lineIds[i * 2] = i;
      lineIds[i * 2 + 1] = i;
      vertexEnds[i * 2] = 0;
      vertexEnds[i * 2 + 1] = 1;

      const di = i * 3;
      dotPositions[di] = tip.x;
      dotPositions[di + 1] = tip.y;
      dotPositions[di + 2] = tip.z;
      dotStarts[di] = tip.x;
      dotStarts[di + 1] = tip.y;
      dotStarts[di + 2] = tip.z;
      const mid = MIDPOINT_CLOUD[i % MIDPOINT_CLOUD.length];
      dotMids[di] = mid.x;
      dotMids[di + 1] = mid.y;
      dotMids[di + 2] = mid.z;
      dotIds[i] = i;
      dotDistances[i] = tip.distanceTo(RADIAL_ORIGIN);
    }

    const lineGeo = new THREE.BufferGeometry();
    lineGeo.setAttribute('position', new THREE.BufferAttribute(linePositions, 3));
    lineGeo.setAttribute('lineId', new THREE.BufferAttribute(lineIds, 1));
    lineGeo.setAttribute('vertexEnd', new THREE.BufferAttribute(vertexEnds, 1));

    this.lineMat = new THREE.ShaderMaterial({
      vertexShader: RADIAL_LINE_VERTEX,
      fragmentShader: RADIAL_LINE_FRAGMENT,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      blending: THREE.NormalBlending,
      uniforms: {
        gradientColorTop: { value: this.palette.colorTop.clone() },
        gradientColorBottom: { value: this.palette.colorBottom.clone() },
        gradientColorStop: { value: this.palette.colorStop.clone() },
        opacity: { value: 1 },
        time: { value: 0 },
        shimmerSpeed: { value: 2 },
        fadeRadius: { value: 3.3 },
        fadeSharpness: { value: 10.5 },
        noiseStrength: { value: 0.14 },
        noiseScale: { value: 4 },
        noiseSpeed: { value: 0.1 },
        origin: { value: RADIAL_ORIGIN.clone() },
        animValue: { value: 1 },
      },
    });

    const dotGeo = new THREE.BufferGeometry();
    dotGeo.setAttribute('position', new THREE.BufferAttribute(dotPositions, 3));
    dotGeo.setAttribute('positionStart', new THREE.BufferAttribute(dotStarts, 3));
    dotGeo.setAttribute('positionMid', new THREE.BufferAttribute(dotMids, 3));
    dotGeo.setAttribute('lineId', new THREE.BufferAttribute(dotIds, 1));
    dotGeo.setAttribute('distanceAttr', new THREE.BufferAttribute(dotDistances, 1));

    this.dotMat = new THREE.ShaderMaterial({
      vertexShader: RADIAL_DOT_VERTEX,
      fragmentShader: RADIAL_DOT_FRAGMENT,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      blending: THREE.NormalBlending,
      uniforms: {
        gradientColorTop: { value: this.palette.colorTop.clone() },
        gradientColorBottom: { value: this.palette.colorBottom.clone() },
        gradientColorStop: { value: this.palette.colorStop.clone() },
        pointTexture: { value: this.circleTexture },
        size: { value: BASE_POINT_SIZE },
        opacity: { value: 0.9 },
        time: { value: 0 },
        shimmerSpeed: { value: 2 },
        noiseStrength: { value: 0.14 },
        noiseScale: { value: 4 },
        noiseSpeed: { value: 0.1 },
        animValue: { value: 1 },
      },
    });

    this.group = new THREE.Group();
    this.linesMesh = new THREE.LineSegments(lineGeo, this.lineMat);
    this.dotsMesh = new THREE.Points(dotGeo, this.dotMat);
    this.group.add(this.linesMesh);
    this.group.add(this.dotsMesh);
    this.scene.add(this.group);

    this.uniformTargets = [this.lineMat.uniforms, this.dotMat.uniforms];
    this.introActive = true;
    this.introStart = performance.now();
    this.initialized = true;
  }

  addListeners() {
    this.canvas.addEventListener('mousemove', this.onMouseMove, { passive: true });
    this.canvas.addEventListener('mouseleave', this.onMouseLeave, { passive: true });
  }

  removeListeners() {
    this.canvas.removeEventListener('mousemove', this.onMouseMove);
    this.canvas.removeEventListener('mouseleave', this.onMouseLeave);
    this.mouse.set(999, 999);
  }

  cancelIntro() {
    this.introActive = false;
    if (this.group) this.group.scale.setScalar(1);
  }

  getPoints() {
    return this.currentTips;
  }

  animateIn(startPoints, onComplete) {
    populateMorphBuffers(this.dotsMesh.geometry, startPoints);
    return new SimpleTween(
      MORPH_DURATION_SEC,
      (t) => {
        this.lineMat.uniforms.animValue.value = t;
        this.dotMat.uniforms.animValue.value = t;
      },
      onComplete
    );
  }

  animateOut(onComplete) {
    return new SimpleTween(
      MORPH_DURATION_SEC,
      (t) => {
        const inv = 1 - t;
        this.lineMat.uniforms.animValue.value = inv;
        this.dotMat.uniforms.animValue.value = inv;
      },
      onComplete
    );
  }

  updateAndRender(elapsedMs, dtMs) {
    if (!this.initialized) return;
    const tSec = elapsedMs * 0.001;
    const dt = Math.min(0.05, Math.max(0.001, dtMs * 0.001));
    this.lineMat.uniforms.time.value = tSec;
    this.dotMat.uniforms.time.value = tSec;

    if (this.introActive) {
      const p = Math.min(1, (performance.now() - this.introStart) / 1200);
      const eased = 1 - Math.pow(1 - p, 3);
      this.group.scale.setScalar(0.7 + 0.3 * eased);
      if (p >= 1) this.introActive = false;
    }

    const linePos = this.linesMesh.geometry.getAttribute('position');
    const dotPos = this.dotsMesh.geometry.getAttribute('position');
    const tmp = new THREE.Vector3();
    const mouseActive = this.mouse.x < 10;
    const frameScale = dt * 60;

    for (let i = 0; i < this.baseTips.length; i += 1) {
      const base = this.baseTips[i];
      const cur = this.currentTips[i];
      const vel = this.velocities[i];

      if (mouseActive) {
        tmp.copy(cur).project(this.camera);
        const dx = tmp.x - this.mouse.x;
        const dy = tmp.y - this.mouse.y;
        const dist = Math.hypot(dx, dy);
        const depthFactor = THREE.MathUtils.clamp((cur.z + 4) / 6, 0, 1);
        const radius = 0.8 * (0.8 + depthFactor * 0.4);
        if (dist < radius && dist > 0.0001) {
          const force = (1 - dist / radius) * 0.07 * frameScale;
          const radialDir = tmp.set(cur.x - RADIAL_ORIGIN.x, cur.y - RADIAL_ORIGIN.y, 0).normalize();
          vel.x += THREE.MathUtils.lerp(dx / dist, radialDir.x, 0.15) * force;
          vel.y += THREE.MathUtils.lerp(dy / dist, radialDir.y, 0.15) * force;
        }
      }

      vel.x += (base.x - cur.x) * 0.05 * frameScale;
      vel.y += (base.y - cur.y) * 0.05 * frameScale;
      vel.z += (base.z - cur.z) * 0.05 * frameScale;
      vel.multiplyScalar(Math.pow(0.9, frameScale));
      cur.add(vel);

      linePos.setXYZ(i * 2 + 1, cur.x, cur.y, cur.z);
      dotPos.setXYZ(i, cur.x, cur.y, cur.z);
    }

    linePos.needsUpdate = true;
    dotPos.needsUpdate = true;
    this.renderer.render(this.scene, this.camera);
  }
}

// ── Scene 1: Rotating Meridian Globe (450+ Investors) ────────────────────────

class GlobeScene extends BaseVizScene {
  constructor(...args) {
    super(...args);
    this.globeRadius = 4;
    this.curveCount = 258;
    this.curvePoints = 32;
    this.raycaster = new THREE.Raycaster();
    this.targetMouse = new THREE.Vector2(0, 0);
    this.currentMouse = new THREE.Vector2(0, 0);
    this.mousePower = 0;
    this.arcs = [];

    this.onMouseMove = (e) => {
      const rect = this.canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      this.targetMouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      this.targetMouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      this.mousePower = Math.min(1, this.mousePower + 0.14);
    };
  }

  initScene() {
    if (this.initialized) return;

    this.globeGroup = new THREE.Group();
    this.globeGroup.position.copy(GLOBE_OFFSET);
    this.globeGroup.rotation.copy(GLOBE_TILT_EULER);
    this.scene.add(this.globeGroup);

    const totalVertices = this.curveCount * (this.curvePoints - 1) * 2;
    const linePositions = new Float32Array(totalVertices * 3);
    const curveProgressArr = new Float32Array(totalVertices);

    const dotPositions = new Float32Array(this.curveCount * 3);
    const dotStarts = new Float32Array(this.curveCount * 3);
    const dotMids = new Float32Array(this.curveCount * 3);
    const dotIds = new Float32Array(this.curveCount);
    const dotScales = new Float32Array(this.curveCount);

    for (let i = 0; i < this.curveCount; i += 1) {
      const isShort = i >= 140 && i <= 216;
      const lon = (i / this.curveCount) * Math.PI * 2 + THREE.MathUtils.randFloat(-0.02, 0.02);
      const latStart = THREE.MathUtils.randFloat(0.06, 0.24);
      const maxProgress = isShort ? 0.38 : 0.52;
      const latEnd = latStart + maxProgress * Math.PI * THREE.MathUtils.randFloat(0.75, 1.35);

      const pts = [];
      for (let s = 0; s < this.curvePoints; s += 1) {
        const u = s / (this.curvePoints - 1);
        const theta = THREE.MathUtils.lerp(latStart, Math.min(Math.PI - 0.08, latEnd), u);
        const x = this.globeRadius * Math.sin(theta) * Math.cos(lon);
        const y = this.globeRadius * Math.cos(theta);
        const z = this.globeRadius * Math.sin(theta) * Math.sin(lon);
        pts.push(new THREE.Vector3(x, y, z));
      }

      const cycleDuration = isShort ? THREE.MathUtils.randFloat(6.2, 8.0) : THREE.MathUtils.randFloat(8.0, 10.5);
      const phaseOffset = THREE.MathUtils.randFloat(0, cycleDuration);
      this.arcs.push({ pts, cycleDuration, phaseOffset, currentTip: pts[pts.length - 1].clone() });

      const tip = pts[pts.length - 1];
      dotPositions[i * 3] = tip.x;
      dotPositions[i * 3 + 1] = tip.y;
      dotPositions[i * 3 + 2] = tip.z;
      dotStarts[i * 3] = tip.x;
      dotStarts[i * 3 + 1] = tip.y;
      dotStarts[i * 3 + 2] = tip.z;
      const mid = MIDPOINT_CLOUD[i % MIDPOINT_CLOUD.length];
      dotMids[i * 3] = mid.x;
      dotMids[i * 3 + 1] = mid.y;
      dotMids[i * 3 + 2] = mid.z;
      dotIds[i] = i;
      dotScales[i] = THREE.MathUtils.randFloat(0.78, 1.05);
    }

    const lineGeo = new THREE.BufferGeometry();
    lineGeo.setAttribute('position', new THREE.BufferAttribute(linePositions, 3));
    lineGeo.setAttribute('curveProgress', new THREE.BufferAttribute(curveProgressArr, 1));

    this.lineMat = new THREE.ShaderMaterial({
      vertexShader: GLOBE_LINE_VERTEX,
      fragmentShader: GLOBE_LINE_FRAGMENT,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: {
        gradientColorTop: { value: this.palette.colorTop.clone() },
        gradientColorBottom: { value: this.palette.colorBottom.clone() },
        gradientColorStop: { value: this.palette.colorStop.clone() },
        customCameraPosition: { value: this.camera.position.clone() },
        sphereRadius: { value: this.globeRadius },
        minOpacity: { value: 0 },
        maxOpacity: { value: 1 },
        animValue: { value: 1 },
        mouseRayOrigin: { value: new THREE.Vector3() },
        mouseRayDirection: { value: new THREE.Vector3(0, 0, -1) },
        mousePower: { value: 0 },
      },
    });

    const dotGeo = new THREE.BufferGeometry();
    dotGeo.setAttribute('position', new THREE.BufferAttribute(dotPositions, 3));
    dotGeo.setAttribute('positionStart', new THREE.BufferAttribute(dotStarts, 3));
    dotGeo.setAttribute('positionMid', new THREE.BufferAttribute(dotMids, 3));
    dotGeo.setAttribute('dotId', new THREE.BufferAttribute(dotIds, 1));
    dotGeo.setAttribute('dotScale', new THREE.BufferAttribute(dotScales, 1));

    this.dotMat = new THREE.ShaderMaterial({
      vertexShader: GLOBE_DOT_VERTEX,
      fragmentShader: GLOBE_DOT_FRAGMENT,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      uniforms: {
        gradientColorTop: { value: this.palette.colorTop.clone() },
        gradientColorBottom: { value: this.palette.colorBottom.clone() },
        gradientColorStop: { value: this.palette.colorStop.clone() },
        customCameraPosition: { value: this.camera.position.clone() },
        sphereRadius: { value: this.globeRadius },
        pointTexture: { value: this.circleTexture },
        size: { value: BASE_POINT_SIZE },
        opacity: { value: 1 },
        animValue: { value: 1 },
        mouseRayOrigin: { value: new THREE.Vector3() },
        mouseRayDirection: { value: new THREE.Vector3(0, 0, -1) },
        mousePower: { value: 0 },
      },
    });

    this.linesMesh = new THREE.LineSegments(lineGeo, this.lineMat);
    this.dotsMesh = new THREE.Points(dotGeo, this.dotMat);
    this.globeGroup.add(this.linesMesh);
    this.globeGroup.add(this.dotsMesh);
    this.uniformTargets = [this.lineMat.uniforms, this.dotMat.uniforms];
    this.updateArcs(0);
    this.initialized = true;
  }

  addListeners() {
    this.canvas.addEventListener('mousemove', this.onMouseMove, { passive: true });
  }

  removeListeners() {
    this.canvas.removeEventListener('mousemove', this.onMouseMove);
    this.mousePower = 0;
  }

  getPoints() {
    this.globeGroup.updateMatrixWorld();
    return this.arcs.map((arc) => arc.currentTip.clone().applyMatrix4(this.globeGroup.matrixWorld));
  }

  animateIn(startPoints, onComplete) {
    populateMorphBuffers(this.dotsMesh.geometry, startPoints);
    return new SimpleTween(
      MORPH_DURATION_SEC,
      (t) => {
        this.lineMat.uniforms.animValue.value = t;
        this.dotMat.uniforms.animValue.value = t;
      },
      onComplete
    );
  }

  animateOut(onComplete) {
    return new SimpleTween(
      MORPH_DURATION_SEC,
      (t) => {
        const inv = 1 - t;
        this.lineMat.uniforms.animValue.value = inv;
        this.dotMat.uniforms.animValue.value = inv;
      },
      onComplete
    );
  }

  updateArcs(tSec) {
    const posAttr = this.linesMesh.geometry.getAttribute('position');
    const progAttr = this.linesMesh.geometry.getAttribute('curveProgress');
    const dotAttr = this.dotsMesh.geometry.getAttribute('position');

    let vIdx = 0;
    const segs = this.curvePoints - 1;
    for (let i = 0; i < this.arcs.length; i += 1) {
      const arc = this.arcs[i];
      const phase = ((tSec + arc.phaseOffset) % arc.cycleDuration) / arc.cycleDuration;
      let startU = 0;
      let endU = 1;
      if (phase < 0.35) {
        endU = Math.max(0.2, phase / 0.35);
      } else if (phase > 0.84) {
        startU = Math.min(0.84, (phase - 0.84) / 0.16);
      }

      const startSeg = Math.floor(startU * segs);
      const endSeg = Math.max(startSeg + 1, Math.min(segs, Math.floor(endU * segs)));

      for (let s = 0; s < segs; s += 1) {
        if (s >= startSeg && s < endSeg) {
          const a = arc.pts[s];
          const b = arc.pts[s + 1];
          posAttr.setXYZ(vIdx, a.x, a.y, a.z);
          posAttr.setXYZ(vIdx + 1, b.x, b.y, b.z);
        } else {
          const tip = arc.pts[endSeg];
          posAttr.setXYZ(vIdx, tip.x, tip.y, tip.z);
          posAttr.setXYZ(vIdx + 1, tip.x, tip.y, tip.z);
        }
        progAttr.setX(vIdx, s / segs);
        progAttr.setX(vIdx + 1, (s + 1) / segs);
        vIdx += 2;
      }

      const tip = arc.pts[endSeg];
      arc.currentTip.copy(tip);
      dotAttr.setXYZ(i, tip.x, tip.y, tip.z);
    }

    posAttr.needsUpdate = true;
    progAttr.needsUpdate = true;
    dotAttr.needsUpdate = true;
  }

  updateAndRender(elapsedMs, dtMs) {
    if (!this.initialized) return;
    const tSec = elapsedMs * 0.001;
    const dt = Math.min(0.05, Math.max(0.001, dtMs * 0.001));

    this.globeGroup.rotation.y += 0.045 * dt;
    this.updateArcs(tSec);

    this.currentMouse.lerp(this.targetMouse, Math.min(1, dt * 8));
    this.raycaster.setFromCamera(this.currentMouse, this.camera);
    this.mousePower = Math.max(0, this.mousePower * (1 - dt * 1.4));

    this.lineMat.uniforms.mouseRayOrigin.value.copy(this.raycaster.ray.origin);
    this.lineMat.uniforms.mouseRayDirection.value.copy(this.raycaster.ray.direction);
    this.lineMat.uniforms.mousePower.value = this.mousePower;
    this.dotMat.uniforms.mouseRayOrigin.value.copy(this.raycaster.ray.origin);
    this.dotMat.uniforms.mouseRayDirection.value.copy(this.raycaster.ray.direction);
    this.dotMat.uniforms.mousePower.value = this.mousePower;

    this.renderer.render(this.scene, this.camera);
  }
}

// ── Scene 2: Sweeping S-Curve Ribbon (1,000+ Govt Schemes) ────────────────────

class UptimeWaveScene extends BaseVizScene {
  constructor(...args) {
    super(...args);
    this.numLines = 600;
    this.raycaster = new THREE.Raycaster();
    this.mouse = new THREE.Vector2(999, 999);
    this.plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
    this.hitPoint = new THREE.Vector3();
    this.baseTops = [];
    this.currentTops = [];
    this.velocities = [];
    this.pulseStart = -999;
    this.lastPulseTrigger = 0;

    this.onMouseMove = (e) => {
      const rect = this.canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      this.mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      this.mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    };
    this.onMouseLeave = () => {
      this.mouse.set(999, 999);
    };
  }

  initScene() {
    if (this.initialized) return;

    // Arc-length-uniform Catmull-Rom S-curve matching Stripe's step_14_shot_1:
    // sweeps from foreground bottom-left -> right turn -> midground left turn -> background right turn -> trail
    const path = new THREE.CatmullRomCurve3(
      [
        new THREE.Vector3(-4.2, -1.12, 0.4),
        new THREE.Vector3(4.1, -0.38, -2.5),
        new THREE.Vector3(-5.2, 0.42, -6.2),
        new THREE.Vector3(3.2, 1.15, -10.2),
        new THREE.Vector3(-2.4, 1.52, -13.8),
      ],
      false,
      'centripetal',
      0.5
    );
    const spacedTops = path.getSpacedPoints(this.numLines - 1);

    const linePositions = new Float32Array(this.numLines * 2 * 3);
    const vertexEnds = new Float32Array(this.numLines * 2);
    const linePercents = new Float32Array(this.numLines * 2);
    const linePulses = new Float32Array(this.numLines * 2);
    const linePulseDisps = new Float32Array(this.numLines * 2);

    const dotPositions = new Float32Array(this.numLines * 3);
    const dotStarts = new Float32Array(this.numLines * 3);
    const dotMids = new Float32Array(this.numLines * 3);
    const dotPercents = new Float32Array(this.numLines);
    const dotDepthOpacities = new Float32Array(this.numLines);
    const dotPulses = new Float32Array(this.numLines);
    const dotPulseDisps = new Float32Array(this.numLines);

    for (let i = 0; i < this.numLines; i += 1) {
      const p = i / (this.numLines - 1);
      const pt = spacedTops[i];
      const topY = pt.y;
      const bottomY = topY - 3.2;

      const top = new THREE.Vector3(pt.x, topY, pt.z);
      this.baseTops.push(top);
      this.currentTops.push(top.clone());
      this.velocities.push(new THREE.Vector3());

      const li = i * 6;
      linePositions[li] = pt.x;
      linePositions[li + 1] = bottomY;
      linePositions[li + 2] = pt.z;
      linePositions[li + 3] = pt.x;
      linePositions[li + 4] = topY;
      linePositions[li + 5] = pt.z;
      vertexEnds[i * 2] = 0;
      vertexEnds[i * 2 + 1] = 1;
      linePercents[i * 2] = p;
      linePercents[i * 2 + 1] = p;

      const di = i * 3;
      dotPositions[di] = pt.x;
      dotPositions[di + 1] = topY;
      dotPositions[di + 2] = pt.z;
      dotStarts[di] = pt.x;
      dotStarts[di + 1] = topY;
      dotStarts[di + 2] = pt.z;
      const mid = MIDPOINT_CLOUD[i % MIDPOINT_CLOUD.length];
      dotMids[di] = mid.x;
      dotMids[di + 1] = mid.y;
      dotMids[di + 2] = mid.z;
      dotPercents[i] = p;
      dotDepthOpacities[i] = THREE.MathUtils.clamp(1 - p * 0.85, 0.14, 1);
    }

    const lineGeo = new THREE.BufferGeometry();
    lineGeo.setAttribute('position', new THREE.BufferAttribute(linePositions, 3));
    lineGeo.setAttribute('vertexEnd', new THREE.BufferAttribute(vertexEnds, 1));
    lineGeo.setAttribute('linePercent', new THREE.BufferAttribute(linePercents, 1));
    lineGeo.setAttribute('pulseIntensity', new THREE.BufferAttribute(linePulses, 1));
    lineGeo.setAttribute('pulseDisplacement', new THREE.BufferAttribute(linePulseDisps, 1));

    this.lineMat = new THREE.ShaderMaterial({
      vertexShader: WAVE_LINE_VERTEX,
      fragmentShader: WAVE_LINE_FRAGMENT,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      uniforms: {
        gradientColorTop: { value: this.palette.colorTop.clone() },
        gradientColorBottom: { value: this.palette.colorBottom.clone() },
        gradientColorStop: { value: this.palette.colorStop.clone() },
        time: { value: 0 },
        animValue: { value: 1 },
        pulseOpacityBoost: { value: 0.5 },
        pulseSaturationBoost: { value: -0.3 },
        pulseLightnessBoost: { value: -0.15 },
        pulseLineYOffset: { value: 0.12 },
      },
    });

    const dotGeo = new THREE.BufferGeometry();
    dotGeo.setAttribute('position', new THREE.BufferAttribute(dotPositions, 3));
    dotGeo.setAttribute('positionStart', new THREE.BufferAttribute(dotStarts, 3));
    dotGeo.setAttribute('positionMid', new THREE.BufferAttribute(dotMids, 3));
    dotGeo.setAttribute('linePercent', new THREE.BufferAttribute(dotPercents, 1));
    dotGeo.setAttribute('depthOpacity', new THREE.BufferAttribute(dotDepthOpacities, 1));
    dotGeo.setAttribute('pulseIntensity', new THREE.BufferAttribute(dotPulses, 1));
    dotGeo.setAttribute('pulseDisplacement', new THREE.BufferAttribute(dotPulseDisps, 1));

    this.dotMat = new THREE.ShaderMaterial({
      vertexShader: WAVE_DOT_VERTEX,
      fragmentShader: WAVE_DOT_FRAGMENT,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      uniforms: {
        gradientColorTop: { value: this.palette.colorTop.clone() },
        gradientColorBottom: { value: this.palette.colorBottom.clone() },
        gradientColorStop: { value: this.palette.colorStop.clone() },
        pointTexture: { value: this.circleTexture },
        size: { value: BASE_POINT_SIZE },
        opacity: { value: 1 },
        time: { value: 0 },
        animValue: { value: 1 },
        pulseLineYOffset: { value: 0.12 },
        pulseSizeBoost: { value: 0.5 },
      },
    });

    this.linesMesh = new THREE.LineSegments(lineGeo, this.lineMat);
    this.dotsMesh = new THREE.Points(dotGeo, this.dotMat);
    this.scene.add(this.linesMesh);
    this.scene.add(this.dotsMesh);
    this.uniformTargets = [this.lineMat.uniforms, this.dotMat.uniforms];
    this.initialized = true;
  }

  addListeners() {
    this.canvas.addEventListener('mousemove', this.onMouseMove, { passive: true });
    this.canvas.addEventListener('mouseleave', this.onMouseLeave, { passive: true });
  }

  removeListeners() {
    this.canvas.removeEventListener('mousemove', this.onMouseMove);
    this.canvas.removeEventListener('mouseleave', this.onMouseLeave);
    this.mouse.set(999, 999);
  }

  getPoints() {
    return this.currentTops;
  }

  animateIn(startPoints, onComplete) {
    populateMorphBuffers(this.dotsMesh.geometry, startPoints);
    return new SimpleTween(
      MORPH_DURATION_SEC,
      (t) => {
        this.lineMat.uniforms.animValue.value = t;
        this.dotMat.uniforms.animValue.value = t;
      },
      onComplete
    );
  }

  animateOut(onComplete) {
    return new SimpleTween(
      MORPH_DURATION_SEC,
      (t) => {
        const inv = 1 - t;
        this.lineMat.uniforms.animValue.value = inv;
        this.dotMat.uniforms.animValue.value = inv;
      },
      onComplete
    );
  }

  updateAndRender(elapsedMs, dtMs) {
    if (!this.initialized) return;
    const tSec = elapsedMs * 0.001;
    const dt = Math.min(0.05, Math.max(0.001, dtMs * 0.001));
    this.lineMat.uniforms.time.value = tSec;
    this.dotMat.uniforms.time.value = tSec;

    if (elapsedMs - this.lastPulseTrigger >= 2800 || this.pulseStart < 0) {
      this.pulseStart = elapsedMs;
      this.lastPulseTrigger = elapsedMs;
    }
    const pulseProgress = ((elapsedMs - this.pulseStart) % 2800) / 1800;

    const linePos = this.linesMesh.geometry.getAttribute('position');
    const linePulseAttr = this.linesMesh.geometry.getAttribute('pulseIntensity');
    const lineDispAttr = this.linesMesh.geometry.getAttribute('pulseDisplacement');
    const dotPos = this.dotsMesh.geometry.getAttribute('position');
    const dotPulseAttr = this.dotsMesh.geometry.getAttribute('pulseIntensity');
    const dotDispAttr = this.dotsMesh.geometry.getAttribute('pulseDisplacement');

    const mouseActive = this.mouse.x < 10;
    if (mouseActive) {
      this.raycaster.setFromCamera(this.mouse, this.camera);
    }

    const frameScale = dt * 50;
    for (let i = 0; i < this.numLines; i += 1) {
      const p = i / (this.numLines - 1);
      const distToPulse = Math.abs(p - pulseProgress);
      const pulse = distToPulse < 0.12 ? Math.cos((distToPulse / 0.12) * Math.PI * 0.5) : 0;

      linePulseAttr.setX(i * 2, pulse);
      linePulseAttr.setX(i * 2 + 1, pulse);
      lineDispAttr.setX(i * 2, pulse);
      lineDispAttr.setX(i * 2 + 1, pulse);
      dotPulseAttr.setX(i, pulse);
      dotDispAttr.setX(i, pulse);

      const base = this.baseTops[i];
      const cur = this.currentTops[i];
      const vel = this.velocities[i];

      if (mouseActive) {
        this.plane.constant = -base.z;
        if (this.raycaster.ray.intersectPlane(this.plane, this.hitPoint)) {
          const dx = cur.x - this.hitPoint.x;
          const dy = cur.y - this.hitPoint.y;
          const dist = Math.hypot(dx, dy);
          if (dist < 2.2 && dist > 0.001) {
            // Smooth downward Gaussian dent matching Stripe's extracted Wave hover state
            const falloff = 1 - dist / 2.2;
            const dentForce = falloff * falloff * 0.24 * frameScale;
            vel.y -= dentForce;
            vel.x += (dx / dist) * dentForce * 0.18;
          }
        }
      }

      vel.x += (base.x - cur.x) * 0.075 * frameScale;
      vel.y += (base.y - cur.y) * 0.075 * frameScale;
      vel.multiplyScalar(Math.pow(0.825, frameScale));
      cur.x += vel.x;
      cur.y += vel.y;

      linePos.setXYZ(i * 2 + 1, cur.x, cur.y, cur.z);
      dotPos.setXYZ(i, cur.x, cur.y, cur.z);
    }

    linePos.needsUpdate = true;
    linePulseAttr.needsUpdate = true;
    lineDispAttr.needsUpdate = true;
    dotPos.needsUpdate = true;
    dotPulseAttr.needsUpdate = true;
    dotDispAttr.needsUpdate = true;

    this.renderer.render(this.scene, this.camera);
  }
}

// ── Scene 3: Graceful S-Wing Butterfly Splines (100+ Mentors) ────────────────

class SubscriptionsSplineScene extends BaseVizScene {
  constructor(...args) {
    super(...args);
    this.splineCount = 98;
    this.segments = 128;
    this.raycaster = new THREE.Raycaster();
    this.targetMouse = new THREE.Vector2(0, 0);
    this.currentMouse = new THREE.Vector2(0, 0);
    this.mousePower = 0;
    this.endpoints = [];

    this.onMouseMove = (e) => {
      const rect = this.canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      this.targetMouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      this.targetMouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      this.mousePower = Math.min(1, this.mousePower + 0.14);
    };
  }

  initScene() {
    if (this.initialized) return;

    this.splineGroup = new THREE.Group();
    this.scene.add(this.splineGroup);

    this.lineMat = new THREE.ShaderMaterial({
      vertexShader: SPLINE_LINE_VERTEX,
      fragmentShader: SPLINE_LINE_FRAGMENT,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      uniforms: {
        gradientColorTop: { value: this.palette.colorTop.clone() },
        gradientColorBottom: { value: this.palette.colorBottom.clone() },
        gradientColorStop: { value: this.palette.colorStop.clone() },
        frame: { value: 0 },
        animValue: { value: 1 },
        lineOpacity: { value: 1 },
        floatSpeed: { value: 0.002 },
        floatAmount: { value: 0.04 },
        heartbeatSpeed: { value: 1.5 },
        mouseRayOrigin: { value: new THREE.Vector3() },
        mouseRayDirection: { value: new THREE.Vector3(0, 0, -1) },
        mousePower: { value: 0 },
      },
    });

    const dotPositions = [];
    const dotStarts = [];
    const dotMids = [];
    const dotCycles = [];

    // Asymmetric butterfly wings matching Stripe's extracted image 4:
    // left wing rises higher (+1.78), right wing sits lower (+1.18), centered pinch
    const pinchY = -0.34;
    const zPos = 0.165;
    for (let i = 0; i < this.splineCount; i += 1) {
      const t = i / (this.splineCount - 1);
      const rightT = (i % 33) / 32;
      const archCurve = Math.sin(t * Math.PI) * 0.12;
      const leftX = -3.35 - archCurve + THREE.MathUtils.randFloat(-0.03, 0.03);
      const leftY = THREE.MathUtils.lerp(-1.55, 1.78, t);

      const rightArch = Math.sin(rightT * Math.PI) * 0.12;
      const rightX = 3.35 + rightArch + THREE.MathUtils.randFloat(-0.03, 0.03);
      const rightY = THREE.MathUtils.lerp(-1.68, 1.18, 1 - rightT);

      const zJitter = THREE.MathUtils.randFloat(-0.18, 0.18);
      const midPinchY = pinchY + THREE.MathUtils.randFloat(-0.008, 0.008);

      const p0 = new THREE.Vector3(leftX, leftY, zPos + zJitter);
      const p1 = new THREE.Vector3(leftX * 0.62, THREE.MathUtils.lerp(midPinchY, leftY, 0.9), zPos + zJitter * 0.5);
      const p2 = new THREE.Vector3(leftX * 0.24, THREE.MathUtils.lerp(midPinchY, leftY, 0.18), zPos);
      const p3 = new THREE.Vector3(0, midPinchY, zPos);
      const p4 = new THREE.Vector3(rightX * 0.24, THREE.MathUtils.lerp(midPinchY, rightY, 0.18), zPos);
      const p5 = new THREE.Vector3(rightX * 0.62, THREE.MathUtils.lerp(midPinchY, rightY, 0.9), zPos - zJitter * 0.5);
      const p6 = new THREE.Vector3(rightX, rightY, zPos - zJitter);

      const curve = new THREE.CatmullRomCurve3([p0, p1, p2, p3, p4, p5, p6], false, 'centripetal', 0.4);
      const sampled = curve.getPoints(this.segments);
      const posArr = new Float32Array(sampled.length * 3);
      const percentArr = new Float32Array(sampled.length);
      const cycleArr = new Float32Array(sampled.length);
      const cycleVal = Math.random();

      for (let s = 0; s < sampled.length; s += 1) {
        posArr[s * 3] = sampled[s].x;
        posArr[s * 3 + 1] = sampled[s].y;
        posArr[s * 3 + 2] = sampled[s].z;
        percentArr[s] = s / (sampled.length - 1);
        cycleArr[s] = cycleVal;
      }

      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
      geo.setAttribute('percent', new THREE.BufferAttribute(percentArr, 1));
      geo.setAttribute('cycle', new THREE.BufferAttribute(cycleArr, 1));
      this.splineGroup.add(new THREE.Line(geo, this.lineMat));

      const startPt = sampled[0];
      const endPt = sampled[sampled.length - 1];
      this.endpoints.push(startPt, endPt);
      for (const ep of [startPt, endPt]) {
        const idx = dotCycles.length;
        const mid = MIDPOINT_CLOUD[idx % MIDPOINT_CLOUD.length];
        dotPositions.push(ep.x, ep.y, ep.z);
        dotStarts.push(ep.x, ep.y, ep.z);
        dotMids.push(mid.x, mid.y, mid.z);
        dotCycles.push(cycleVal);
      }
    }

    const dotGeo = new THREE.BufferGeometry();
    dotGeo.setAttribute('position', new THREE.Float32BufferAttribute(dotPositions, 3));
    dotGeo.setAttribute('positionStart', new THREE.Float32BufferAttribute(dotStarts, 3));
    dotGeo.setAttribute('positionMid', new THREE.Float32BufferAttribute(dotMids, 3));
    dotGeo.setAttribute('cycle', new THREE.Float32BufferAttribute(dotCycles, 1));

    this.dotMat = new THREE.ShaderMaterial({
      vertexShader: SPLINE_DOT_VERTEX,
      fragmentShader: SPLINE_DOT_FRAGMENT,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      uniforms: {
        gradientColorTop: { value: this.palette.colorTop.clone() },
        gradientColorBottom: { value: this.palette.colorBottom.clone() },
        gradientColorStop: { value: this.palette.colorStop.clone() },
        circleTexture: { value: this.circleTexture },
        frame: { value: 0 },
        pointSize: { value: BASE_POINT_SIZE },
        opacity: { value: 1 },
        animValue: { value: 1 },
        floatSpeed: { value: 0.002 },
        floatAmount: { value: 0.04 },
        heartbeatSpeed: { value: 1.5 },
        mouseRayOrigin: { value: new THREE.Vector3() },
        mouseRayDirection: { value: new THREE.Vector3(0, 0, -1) },
        mousePower: { value: 0 },
      },
    });

    this.dotsMesh = new THREE.Points(dotGeo, this.dotMat);
    this.splineGroup.add(this.dotsMesh);
    this.uniformTargets = [this.lineMat.uniforms, this.dotMat.uniforms];
    this.initialized = true;
  }

  addListeners() {
    this.canvas.addEventListener('mousemove', this.onMouseMove, { passive: true });
  }

  removeListeners() {
    this.canvas.removeEventListener('mousemove', this.onMouseMove);
    this.mousePower = 0;
  }

  getPoints() {
    this.splineGroup.updateMatrixWorld();
    return this.endpoints.map((ep) => ep.clone().applyMatrix4(this.splineGroup.matrixWorld));
  }

  animateIn(startPoints, onComplete) {
    populateMorphBuffers(this.dotsMesh.geometry, startPoints);
    return new SimpleTween(
      MORPH_DURATION_SEC,
      (t) => {
        this.lineMat.uniforms.animValue.value = t;
        this.dotMat.uniforms.animValue.value = t;
      },
      onComplete
    );
  }

  animateOut(onComplete) {
    return new SimpleTween(
      MORPH_DURATION_SEC,
      (t) => {
        const inv = 1 - t;
        this.lineMat.uniforms.animValue.value = inv;
        this.dotMat.uniforms.animValue.value = inv;
      },
      onComplete
    );
  }

  updateAndRender(elapsedMs, dtMs) {
    if (!this.initialized) return;
    const dt = Math.min(0.05, Math.max(0.001, dtMs * 0.001));
    const frameVal = elapsedMs * 0.06;

    this.currentMouse.lerp(this.targetMouse, Math.min(1, dt * 8));
    this.raycaster.setFromCamera(this.currentMouse, this.camera);
    this.mousePower = Math.max(0, this.mousePower * (1 - dt * 1.4));

    this.lineMat.uniforms.frame.value = frameVal;
    this.lineMat.uniforms.mouseRayOrigin.value.copy(this.raycaster.ray.origin);
    this.lineMat.uniforms.mouseRayDirection.value.copy(this.raycaster.ray.direction);
    this.lineMat.uniforms.mousePower.value = this.mousePower;

    this.dotMat.uniforms.frame.value = frameVal;
    this.dotMat.uniforms.mouseRayOrigin.value.copy(this.raycaster.ray.origin);
    this.dotMat.uniforms.mouseRayDirection.value.copy(this.raycaster.ray.direction);
    this.dotMat.uniforms.mousePower.value = this.mousePower;

    this.renderer.render(this.scene, this.camera);
  }
}

// ── Main Controller ──────────────────────────────────────────────────────────

export class EcosystemVizController {
  constructor(canvas, initialPalette) {
    this.canvas = canvas;
    this.activeIndex = 0;
    this.currentColorPalette = initialPalette;
    this.paused = true;
    this.initialized = false;
    this.isTransitioning = false;
    this.pauseOnTransitionComplete = false;
    this.animationIn = null;
    this.animationOut = null;
    this.preWarmId = null;
    this.rafId = null;
    this.resumeTime = null;
    this.lastRenderTime = null;
    this.runTime = 0;

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
      failIfMajorPerformanceCaveat: false,
    });
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.autoClear = false;
    this.renderer.autoClearColor = false;
    this.renderer.autoClearDepth = false;

    this.camera = new THREE.PerspectiveCamera(45, 1, 0.1, 1000);
    this.camera.position.set(0, 0, 5);

    const circleTexture = createCircleTexture(this.renderer.getPixelRatio());
    this.circleTexture = circleTexture;

    this.animations = [
      new RadialBurstScene(canvas, this.renderer, this.camera, circleTexture, initialPalette),
      new GlobeScene(canvas, this.renderer, this.camera, circleTexture, initialPalette),
      new UptimeWaveScene(canvas, this.renderer, this.camera, circleTexture, initialPalette),
      new SubscriptionsSplineScene(canvas, this.renderer, this.camera, circleTexture, initialPalette),
    ];
    this.animationsInitialized = this.animations.map(() => false);
  }

  initAnimationAtIndex(index) {
    if (this.animationsInitialized[index]) return;
    const anim = this.animations[index];
    anim.initScene();
    anim.setColorPalette(this.currentColorPalette, false);
    this.animationsInitialized[index] = true;
  }

  initScene() {
    if (this.initialized) return;
    this.resize();
    this.initAnimationAtIndex(this.activeIndex);
    this.animations[this.activeIndex].paused = false;
    this.animations[this.activeIndex].addListeners();
    this.initialized = true;
    this.startLoop();
    this.preWarmRemainingAnimations();
  }

  preWarmRemainingAnimations() {
    const remaining = this.animations
      .map((_, i) => i)
      .filter((i) => !this.animationsInitialized[i]);
    const ric = window.requestIdleCallback || ((cb) => setTimeout(cb, 80));
    const step = () => {
      this.preWarmId = null;
      if (!this.initialized) return;
      const next = remaining.shift();
      if (next !== undefined) {
        this.initAnimationAtIndex(next);
        if (remaining.length > 0) this.preWarmId = ric(step);
      }
    };
    if (remaining.length > 0) this.preWarmId = ric(step);
  }

  startLoop() {
    if (this.rafId !== null) return;
    const loop = (now) => {
      this.rafId = requestAnimationFrame(loop);
      if (!this.initialized || this.paused) {
        this.lastRenderTime = null;
        this.resumeTime = null;
        return;
      }
      if (this.resumeTime === null) this.resumeTime = now;
      if (this.lastRenderTime === null) this.lastRenderTime = now;
      const elapsed = now - this.resumeTime + this.runTime;
      const dt = now - this.lastRenderTime;
      this.lastRenderTime = now;
      this.runTime = elapsed;
      this.resumeTime = now;

      this.renderer.clearColor();
      this.renderer.clearDepth();
      for (const anim of this.animations) {
        if (!anim.paused) anim.updateAndRender(elapsed, dt);
      }
    };
    this.rafId = requestAnimationFrame(loop);
  }

  setPaused(nextPaused) {
    this.paused = nextPaused;
    if (!nextPaused) {
      this.resumeTime = null;
      this.lastRenderTime = null;
    }
  }

  renderActive() {
    if (!this.initialized) return;
    this.renderer.clearColor();
    this.renderer.clearDepth();
    const active = this.animations[this.activeIndex];
    if (active) active.updateAndRender(this.runTime, 16);
  }

  cancelTransitions() {
    if (this.animationIn) {
      this.animationIn.cancel();
      this.animationIn = null;
    }
    if (this.animationOut) {
      this.animationOut.cancel();
      this.animationOut = null;
    }
  }

  setAnimationIndex(nextIndex, animate = true) {
    if (nextIndex === this.activeIndex || nextIndex < 0 || nextIndex >= this.animations.length) return;
    const prevIndex = this.activeIndex;
    this.activeIndex = nextIndex;
    this.cancelTransitions();
    this.isTransitioning = animate;
    this.initAnimationAtIndex(nextIndex);

    const outgoing = this.animations[prevIndex];
    const incoming = this.animations[nextIndex];
    outgoing.removeListeners();
    incoming.addListeners();

    const startPoints = outgoing.getPoints();
    const tweenIn = incoming.animateIn(startPoints, () => {
      this.isTransitioning = false;
      if (this.pauseOnTransitionComplete) this.paused = true;
    });
    const tweenOut = outgoing.animateOut(() => {
      outgoing.paused = true;
      outgoing.reset();
    });

    if (!animate) {
      tweenIn.updateFn(1);
      tweenIn.completeFn(1);
      tweenOut.updateFn(1);
      tweenOut.completeFn(1);
      this.animations.forEach((a, idx) => {
        a.paused = idx !== this.activeIndex;
      });
      this.renderActive();
      return;
    }

    tweenIn.updateFn(0);
    tweenOut.updateFn(0);
    outgoing.paused = false;
    incoming.paused = false;
    tweenIn.start();
    tweenOut.start();
    this.animationIn = tweenIn;
    this.animationOut = tweenOut;
  }

  setColorPalette(palette, animate = true) {
    this.currentColorPalette = palette;
    this.animations.forEach((anim, idx) => {
      if (this.animationsInitialized[idx]) {
        anim.setColorPalette(palette, animate);
      }
    });
    if (this.paused && this.initialized) {
      this.renderActive();
    }
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    this.renderer.setSize(rect.width, rect.height, false);
    this.camera.aspect = rect.width / rect.height;
    this.camera.updateProjectionMatrix();
    if (this.paused && this.initialized) {
      this.renderActive();
    }
  }

  dispose() {
    if (this.preWarmId !== null) {
      const cic = window.cancelIdleCallback || clearTimeout;
      cic(this.preWarmId);
      this.preWarmId = null;
    }
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.cancelTransitions();
    this.animations.forEach((anim, idx) => {
      if (this.animationsInitialized[idx]) anim.dispose();
    });
    this.circleTexture.dispose();
    this.renderer.dispose();
  }
}
