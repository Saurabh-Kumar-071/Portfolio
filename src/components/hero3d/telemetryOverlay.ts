import * as THREE from "three";
import { mulberry32, smoothstep } from "./stage";

const ATLAS_CHARS = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ .+-/:";
const ATLAS_COLS = 8;
const ATLAS_ROWS = 6;
const CELL_PX = 64;

interface MarkerState {
  x: number;
  y: number;
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  elapsed: number;
  duration: number;
  wait: number;
  phase: number;
}

export interface TelemetryOverlay {
  scene: THREE.Scene;
  root: THREE.Group;
  update: (params: {
    dt: number;
    sceneTime: number;
    heroPos: THREE.Vector3;
    heroQuat: THREE.Quaternion;
    heroScale: number;
    camera: THREE.Camera;
    impactPulse: number;
    reduced: boolean;
  }) => void;
  dispose: () => void;
}

function buildGlyphAtlas(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = ATLAS_COLS * CELL_PX;
  canvas.height = ATLAS_ROWS * CELL_PX;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "#f2f3f5";
    ctx.font = "500 44px 'JetBrains Mono', ui-monospace, monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    for (let i = 0; i < ATLAS_CHARS.length; i++) {
      const col = i % ATLAS_COLS;
      const row = Math.floor(i / ATLAS_COLS);
      ctx.fillText(
        ATLAS_CHARS[i],
        col * CELL_PX + CELL_PX * 0.5,
        row * CELL_PX + CELL_PX * 0.52
      );
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  return tex;
}

function pushSegment(
  out: Float32Array,
  idx: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number
): number {
  out[idx] = x1;
  out[idx + 1] = y1;
  out[idx + 2] = 0;
  out[idx + 3] = x2;
  out[idx + 4] = y2;
  out[idx + 5] = 0;
  return idx + 6;
}

function formatSigned(v: number): string {
  const clamped = Math.abs(v) < 0.005 ? 0 : v;
  const sign = clamped >= 0 ? "+" : "-";
  return `${sign}${Math.abs(clamped).toFixed(2)}`;
}

function formatDeg(deg: number): string {
  const sign = deg >= 0 ? "+" : "-";
  return `${sign}${Math.abs(deg).toFixed(1).padStart(4, "0")}`;
}

/**
 * Vector telemetry overlay drawn in a sharp second pass after rebuilding depth,
 * so foreground packets occlude the HUD lines while blur/bloom never soften them.
 */
export function createTelemetryOverlay(): TelemetryOverlay {
  const scene = new THREE.Scene();
  const root = new THREE.Group();
  const panel = new THREE.Group();
  root.add(panel);
  scene.add(root);

  const halfSize = 2.08;
  const planeOffset = 0.92;
  let facingSign = 1;
  const coreRadius = 1.48;
  const markerCount = 7;

  const atlas = buildGlyphAtlas();
  const charIndex = new Map<string, number>();
  for (let i = 0; i < ATLAS_CHARS.length; i++) charIndex.set(ATLAS_CHARS[i], i);

  // --- Static dashed perimeter frame ---
  const frameSegs = new Float32Array(1200 * 6);
  let fIdx = 0;
  const dash = halfSize / 58;
  const periodH = dash * 3;
  const periodV = dash * 3.8;
  for (let x = -halfSize; x < halfSize; x += periodH) {
    const x2 = Math.min(x + dash, halfSize);
    fIdx = pushSegment(frameSegs, fIdx, x, halfSize, x2, halfSize);
    fIdx = pushSegment(frameSegs, fIdx, x, -halfSize, x2, -halfSize);
  }
  for (let y = -halfSize; y < halfSize; y += periodV) {
    const y2 = Math.min(y + dash, halfSize);
    fIdx = pushSegment(frameSegs, fIdx, -halfSize, y, -halfSize, y2);
    fIdx = pushSegment(frameSegs, fIdx, halfSize, y, halfSize, y2);
  }
  const frameGeo = new THREE.BufferGeometry();
  frameGeo.setAttribute(
    "position",
    new THREE.BufferAttribute(frameSegs.slice(0, fIdx), 3)
  );
  const frameMat = new THREE.LineBasicMaterial({
    color: 0xf2f3f5,
    transparent: true,
    opacity: 0.24,
    depthTest: true,
    depthWrite: false,
    toneMapped: false,
  });
  panel.add(new THREE.LineSegments(frameGeo, frameMat));

  // --- Solid corner brackets + millimeter ruler ticks ---
  const rulerSegs = new Float32Array(300 * 6);
  let rIdx = 0;
  const tickCount = 100;
  for (let i = 0; i <= tickCount; i++) {
    const t = i / tickCount;
    const x = -halfSize + t * halfSize * 2;
    const len = i % 10 === 0 ? 0.055 * halfSize : i % 5 === 0 ? 0.033 * halfSize : 0.015 * halfSize;
    rIdx = pushSegment(rulerSegs, rIdx, x, halfSize, x, halfSize + len);
    rIdx = pushSegment(rulerSegs, rIdx, x, -halfSize, x, -halfSize - len);
  }
  const brk = 0.095 * halfSize;
  const corners: [number, number][] = [
    [-1, 1],
    [1, 1],
    [-1, -1],
    [1, -1],
  ];
  for (const [sx, sy] of corners) {
    const cx = sx * halfSize;
    const cy = sy * halfSize;
    rIdx = pushSegment(rulerSegs, rIdx, cx, cy, cx - sx * brk, cy);
    rIdx = pushSegment(rulerSegs, rIdx, cx, cy, cx, cy - sy * brk);
  }
  const rulerGeo = new THREE.BufferGeometry();
  rulerGeo.setAttribute(
    "position",
    new THREE.BufferAttribute(rulerSegs.slice(0, rIdx), 3)
  );
  const rulerMat = new THREE.LineBasicMaterial({
    color: 0xf2f3f5,
    transparent: true,
    opacity: 0.68,
    depthTest: true,
    depthWrite: false,
    toneMapped: false,
  });
  panel.add(new THREE.LineSegments(rulerGeo, rulerMat));

  // --- Vermilion accent corner pips (signature detail) ---
  const accentSegs = new Float32Array(8 * 6);
  let aIdx = 0;
  const ab = 0.055 * halfSize;
  aIdx = pushSegment(accentSegs, aIdx, -halfSize, halfSize, -halfSize + ab, halfSize);
  aIdx = pushSegment(accentSegs, aIdx, -halfSize, halfSize, -halfSize, halfSize - ab);
  aIdx = pushSegment(accentSegs, aIdx, halfSize, -halfSize, halfSize - ab, -halfSize);
  aIdx = pushSegment(accentSegs, aIdx, halfSize, -halfSize, halfSize, -halfSize + ab);
  const accentGeo = new THREE.BufferGeometry();
  accentGeo.setAttribute("position", new THREE.BufferAttribute(accentSegs.slice(0, aIdx), 3));
  const accentMat = new THREE.LineBasicMaterial({
    color: 0xe8533f,
    transparent: true,
    opacity: 0.9,
    depthTest: true,
    depthWrite: false,
    toneMapped: false,
  });
  panel.add(new THREE.LineSegments(accentGeo, accentMat));

  // --- Dynamic sector tracking markers ---
  const rng = mulberry32(513);
  const markers: MarkerState[] = Array.from({ length: markerCount }, (_, i) => {
    const angle = (i * Math.PI * 2) / markerCount + 0.14;
    const rad = coreRadius * 0.72;
    const x = Math.cos(angle) * rad;
    const y = Math.sin(angle) * rad;
    return {
      x,
      y,
      fromX: x,
      fromY: y,
      toX: x,
      toY: y,
      elapsed: 0,
      duration: 1.8 + rng() * 1.4,
      wait: 1.5 + rng() * 2.5,
      phase: rng() * Math.PI * 2,
    };
  });

  const markerPositions = new Float32Array(markerCount * 8 * 6);
  const markerGeo = new THREE.BufferGeometry();
  markerGeo.setAttribute("position", new THREE.BufferAttribute(markerPositions, 3));
  const markerMat = new THREE.LineBasicMaterial({
    color: 0xf2f3f5,
    transparent: true,
    opacity: 0.92,
    depthTest: true,
    depthWrite: false,
    toneMapped: false,
  });
  panel.add(new THREE.LineSegments(markerGeo, markerMat));

  // --- Dynamic links between nearest tracking markers ---
  const linkPositions = new Float32Array(markerCount * 2 * 6);
  const linkGeo = new THREE.BufferGeometry();
  linkGeo.setAttribute("position", new THREE.BufferAttribute(linkPositions, 3));
  const linkMat = new THREE.LineBasicMaterial({
    color: 0xf2f3f5,
    transparent: true,
    opacity: 0.34,
    depthTest: true,
    depthWrite: false,
    toneMapped: false,
  });
  panel.add(new THREE.LineSegments(linkGeo, linkMat));

  // --- Horizontal dual scan chord ---
  const scanPositions = new Float32Array(2 * 6);
  const scanGeo = new THREE.BufferGeometry();
  scanGeo.setAttribute("position", new THREE.BufferAttribute(scanPositions, 3));
  const scanMat = new THREE.LineBasicMaterial({
    color: 0xe8533f,
    transparent: true,
    opacity: 0.34,
    depthTest: true,
    depthWrite: false,
    toneMapped: false,
  });
  panel.add(new THREE.LineSegments(scanGeo, scanMat));

  // --- Textured glyph quads for captions & marker coordinates ---
  const MAX_GLYPHS = 260;
  const glyphPositions = new Float32Array(MAX_GLYPHS * 6 * 3);
  const glyphUVs = new Float32Array(MAX_GLYPHS * 6 * 2);
  const glyphGeo = new THREE.BufferGeometry();
  glyphGeo.setAttribute("position", new THREE.BufferAttribute(glyphPositions, 3));
  glyphGeo.setAttribute("uv", new THREE.BufferAttribute(glyphUVs, 2));
  const glyphMat = new THREE.MeshBasicMaterial({
    map: atlas,
    transparent: true,
    opacity: 0.94,
    depthTest: true,
    depthWrite: false,
    toneMapped: false,
    side: THREE.DoubleSide,
  });
  const glyphMesh = new THREE.Mesh(glyphGeo, glyphMat);
  glyphMesh.frustumCulled = false;
  panel.add(glyphMesh);

  // Subtle translucent backing rectangles behind coordinate labels
  const MAX_BACKINGS = 16;
  const backingPositions = new Float32Array(MAX_BACKINGS * 6 * 3);
  const backingGeo = new THREE.BufferGeometry();
  backingGeo.setAttribute("position", new THREE.BufferAttribute(backingPositions, 3));
  const backingMat = new THREE.MeshBasicMaterial({
    color: 0xf2f3f5,
    transparent: true,
    opacity: 0.14,
    depthTest: true,
    depthWrite: false,
    toneMapped: false,
    side: THREE.DoubleSide,
  });
  const backingMesh = new THREE.Mesh(backingGeo, backingMat);
  backingMesh.frustumCulled = false;
  panel.add(backingMesh);

  let glyphCursor = 0;
  let backingCursor = 0;

  function writeBacking(x: number, y: number, w: number, h: number) {
    if (backingCursor >= MAX_BACKINGS) return;
    const i = backingCursor * 18;
    const x0 = x - 0.018;
    const x1 = x + w + 0.018;
    const y0 = y - h * 0.5;
    const y1 = y + h * 0.5;
    backingPositions[i] = x0; backingPositions[i + 1] = y0; backingPositions[i + 2] = -0.002;
    backingPositions[i + 3] = x1; backingPositions[i + 4] = y0; backingPositions[i + 5] = -0.002;
    backingPositions[i + 6] = x1; backingPositions[i + 7] = y1; backingPositions[i + 8] = -0.002;
    backingPositions[i + 9] = x0; backingPositions[i + 10] = y0; backingPositions[i + 11] = -0.002;
    backingPositions[i + 12] = x1; backingPositions[i + 13] = y1; backingPositions[i + 14] = -0.002;
    backingPositions[i + 15] = x0; backingPositions[i + 16] = y1; backingPositions[i + 17] = -0.002;
    backingCursor++;
  }

  function writeText(
    text: string,
    startX: number,
    centerY: number,
    glyphH: number,
    withBacking = false,
    rightAlign = false
  ) {
    const upper = text.toUpperCase();
    const adv = glyphH * 0.6;
    const totalW = upper.length * adv;
    let x = rightAlign ? startX - totalW : startX;
    if (withBacking) writeBacking(x, centerY, totalW, glyphH * 1.15);

    const y0 = centerY - glyphH * 0.5;
    const y1 = centerY + glyphH * 0.5;
    for (let c = 0; c < upper.length; c++) {
      if (glyphCursor >= MAX_GLYPHS) break;
      const ch = upper[c];
      const idx = charIndex.get(ch) ?? charIndex.get(" ") ?? 0;
      const col = idx % ATLAS_COLS;
      const row = Math.floor(idx / ATLAS_COLS);
      const u0 = col / ATLAS_COLS;
      const u1 = (col + 1) / ATLAS_COLS;
      const vTop = 1 - row / ATLAS_ROWS;
      const vBot = 1 - (row + 1) / ATLAS_ROWS;

      const x0 = x;
      const x1 = x + adv;
      const pi = glyphCursor * 18;
      const ui = glyphCursor * 12;

      glyphPositions[pi] = x0; glyphPositions[pi + 1] = y0; glyphPositions[pi + 2] = 0;
      glyphPositions[pi + 3] = x1; glyphPositions[pi + 4] = y0; glyphPositions[pi + 5] = 0;
      glyphPositions[pi + 6] = x1; glyphPositions[pi + 7] = y1; glyphPositions[pi + 8] = 0;
      glyphPositions[pi + 9] = x0; glyphPositions[pi + 10] = y0; glyphPositions[pi + 11] = 0;
      glyphPositions[pi + 12] = x1; glyphPositions[pi + 13] = y1; glyphPositions[pi + 14] = 0;
      glyphPositions[pi + 15] = x0; glyphPositions[pi + 16] = y1; glyphPositions[pi + 17] = 0;

      glyphUVs[ui] = u0; glyphUVs[ui + 1] = vBot;
      glyphUVs[ui + 2] = u1; glyphUVs[ui + 3] = vBot;
      glyphUVs[ui + 4] = u1; glyphUVs[ui + 5] = vTop;
      glyphUVs[ui + 6] = u0; glyphUVs[ui + 7] = vBot;
      glyphUVs[ui + 8] = u1; glyphUVs[ui + 9] = vTop;
      glyphUVs[ui + 10] = u0; glyphUVs[ui + 11] = vTop;

      x += adv;
      glyphCursor++;
    }
  }

  const invQuat = new THREE.Quaternion();
  const localCam = new THREE.Vector3();
  const euler = new THREE.Euler(0, 0, 0, "YXZ");
  const edgeSet = new Set<string>();

  function update({
    dt,
    sceneTime,
    heroPos,
    heroQuat,
    heroScale,
    camera,
    impactPulse,
    reduced,
  }: Parameters<TelemetryOverlay["update"]>[0]) {
    root.position.copy(heroPos);
    root.quaternion.copy(heroQuat);
    root.scale.setScalar(heroScale);

    // Keep panel on the camera-facing side of the core with hysteresis
    invQuat.copy(heroQuat).invert();
    localCam.copy(camera.position).sub(heroPos).applyQuaternion(invQuat);
    if (localCam.z > 0.3) facingSign = 1;
    else if (localCam.z < -0.3) facingSign = -1;
    panel.position.z = facingSign * planeOffset;
    panel.rotation.y = facingSign < 0 ? Math.PI : 0;

    const alphaBoost = Math.min(1, 0.96 + impactPulse * 0.12);
    frameMat.opacity = 0.3 * alphaBoost;
    rulerMat.opacity = 0.78 * alphaBoost;
    markerMat.opacity = 0.95 * alphaBoost;
    linkMat.opacity = 0.36 * alphaBoost;
    accentMat.opacity = 0.95;
    glyphMat.opacity = 0.98 * alphaBoost;
    backingMat.opacity = 0.16 * alphaBoost;

    // Update marker targets
    const analysisStep = reduced ? 0 : dt;
    for (let i = 0; i < markerCount; i++) {
      const m = markers[i];
      if (analysisStep > 0) {
        if (m.wait > 0) {
          m.wait -= analysisStep;
          if (m.wait <= 0) {
            const sector = (Math.PI * 2) / markerCount;
            const angle = i * sector + (rng() - 0.5) * sector * 0.72;
            const rad = coreRadius * (0.46 + rng() * 0.42);
            m.fromX = m.x;
            m.fromY = m.y;
            m.toX = Math.cos(angle) * rad;
            m.toY = Math.sin(angle) * rad;
            m.elapsed = 0;
            m.duration = 1.6 + rng() * 1.4;
          }
        } else {
          m.elapsed += analysisStep;
          const u = smoothstep(0, 1, m.elapsed / m.duration);
          m.x = m.fromX + (m.toX - m.fromX) * u;
          m.y = m.fromY + (m.toY - m.fromY) * u;
          if (m.elapsed >= m.duration) {
            m.wait = 1.6 + rng() * 2.2;
          }
        }
      }
    }

    // Write marker corner brackets
    let mi = 0;
    const ms = 0.072;
    const ma = ms * 0.54;
    for (let i = 0; i < markerCount; i++) {
      const { x, y } = markers[i];
      mi = pushSegment(markerPositions, mi, x - ms, y + ms, x - ms + ma, y + ms);
      mi = pushSegment(markerPositions, mi, x - ms, y + ms, x - ms, y + ms - ma);
      mi = pushSegment(markerPositions, mi, x + ms, y + ms, x + ms - ma, y + ms);
      mi = pushSegment(markerPositions, mi, x + ms, y + ms, x + ms, y + ms - ma);
      mi = pushSegment(markerPositions, mi, x - ms, y - ms, x - ms + ma, y - ms);
      mi = pushSegment(markerPositions, mi, x - ms, y - ms, x - ms, y - ms + ma);
      mi = pushSegment(markerPositions, mi, x + ms, y - ms, x + ms - ma, y - ms);
      mi = pushSegment(markerPositions, mi, x + ms, y - ms, x + ms, y - ms + ma);
    }
    (markerGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true;

    // Nearest-2 marker links (deduped)
    edgeSet.clear();
    let li = 0;
    for (let i = 0; i < markerCount; i++) {
      const dists: { j: number; d: number }[] = [];
      for (let j = 0; j < markerCount; j++) {
        if (i === j) continue;
        const dx = markers[i].x - markers[j].x;
        const dy = markers[i].y - markers[j].y;
        dists.push({ j, d: dx * dx + dy * dy });
      }
      dists.sort((a, b) => a.d - b.d);
      for (let k = 0; k < 2; k++) {
        const j = dists[k].j;
        const key = i < j ? `${i}-${j}` : `${j}-${i}`;
        if (edgeSet.has(key)) continue;
        edgeSet.add(key);
        if (li + 6 <= linkPositions.length) {
          li = pushSegment(
            linkPositions,
            li,
            markers[i].x,
            markers[i].y,
            markers[j].x,
            markers[j].y
          );
        }
      }
    }
    linkGeo.setDrawRange(0, li / 3);
    (linkGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true;

    // Horizontal scan chord (static center when reduced motion)
    const scanY = reduced ? 0.12 : Math.sin(sceneTime * 0.65) * coreRadius * 0.92;
    const halfChord = Math.sqrt(Math.max(0.05, coreRadius * coreRadius - scanY * scanY));
    let si = 0;
    si = pushSegment(scanPositions, si, -halfChord, scanY, halfChord, scanY);
    si = pushSegment(scanPositions, si, -halfChord * 0.96, scanY + 0.018, halfChord * 0.96, scanY + 0.018);
    (scanGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true;

    // Rebuild text quads (honest geometry coordinates & frame counter only)
    glyphCursor = 0;
    backingCursor = 0;
    const placedY: number[] = [];
    for (let i = 0; i < markerCount; i++) {
      const m = markers[i];
      const lx = Math.min(halfSize - 0.88, m.x + 0.11);
      let ly = m.y + 0.1;
      for (const py of placedY) {
        if (Math.abs(ly - py) < 0.14) ly = py + 0.16;
      }
      ly = Math.max(-halfSize + 0.18, Math.min(halfSize - 0.18, ly));
      placedY.push(ly);
      const label = `${String(i + 1).padStart(2, "0")} ${formatSigned(m.x / coreRadius)} ${formatSigned(m.y / coreRadius)}`;
      writeText(label, lx, ly, 0.088, true, false);
    }

    euler.setFromQuaternion(heroQuat, "YXZ");
    const yawDeg = (euler.y * 180) / Math.PI;
    const frames = String(Math.floor(sceneTime * 24)).padStart(6, "0");

    writeText(
      `NODE 01 / EPOLL LOOP  ORBIT ${formatDeg(yawDeg)}`,
      -halfSize,
      halfSize + 0.24,
      0.086
    );
    writeText(`${frames} FRAMES  07 NODES`, -halfSize, -halfSize - 0.24, 0.082);
    writeText(
      impactPulse > 0.14 ? "DEFLECT / ACTIVE" : "STREAM / ACTIVE",
      halfSize,
      -halfSize - 0.24,
      0.078,
      false,
      true
    );

    glyphGeo.setDrawRange(0, glyphCursor * 6);
    backingGeo.setDrawRange(0, backingCursor * 6);
    (glyphGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    (glyphGeo.attributes.uv as THREE.BufferAttribute).needsUpdate = true;
    (backingGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
  }

  function dispose() {
    frameGeo.dispose();
    frameMat.dispose();
    rulerGeo.dispose();
    rulerMat.dispose();
    accentGeo.dispose();
    accentMat.dispose();
    markerGeo.dispose();
    markerMat.dispose();
    linkGeo.dispose();
    linkMat.dispose();
    scanGeo.dispose();
    scanMat.dispose();
    glyphGeo.dispose();
    glyphMat.dispose();
    backingGeo.dispose();
    backingMat.dispose();
    atlas.dispose();
  }

  return { scene, root, update, dispose };
}
