import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { BokehPass } from "three/examples/jsm/postprocessing/BokehPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import {
  clamp,
  createAdaptiveDpr,
  mulberry32,
  smoothstep,
} from "./stage";
import { createTelemetryOverlay } from "./telemetryOverlay";

export interface SystemsSceneHandle {
  setProgress: (rawProgress: number) => void;
  setPointer: (nx: number, ny: number) => void;
  setPaused: (paused: boolean) => void;
  resize: () => void;
  dispose: () => void;
}

interface PacketState {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  rz: number;
  wx: number;
  wy: number;
  wz: number;
  scale: number;
  phase: number;
  lanePhase: number;
  pace: number;
  tint: number;
  outerX: number;
  outerY: number;
  innerX: number;
  innerY: number;
  freq: number;
  peripheral: boolean;
  hit: boolean;
  passed: boolean;
  cooldown: number;
  aimX: number;
  aimY: number;
}

interface SmallChipState {
  x: number;
  y: number;
  z: number;
  scale: number;
  phase: number;
  pace: number;
}

const GradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uChromatic: { value: 0.00045 },
    uSaturation: { value: 1.04 },
    uVignette: { value: 0.36 },
    uGrain: { value: 0.02 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform float uChromatic;
    uniform float uSaturation;
    uniform float uVignette;
    uniform float uGrain;
    varying vec2 vUv;

    float hash(vec2 p) {
      return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
    }

    void main() {
      vec2 d = vUv - 0.5;
      float r = texture2D(tDiffuse, vUv + d * uChromatic).r;
      vec4 base = texture2D(tDiffuse, vUv);
      float b = texture2D(tDiffuse, vUv - d * uChromatic).b;
      vec3 col = vec3(r, base.g, b);

      float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
      col = mix(vec3(luma), col, uSaturation);

      float v = smoothstep(0.18, 0.76, length(d * vec2(1.06, 1.0)));
      col *= (1.0 - uVignette * v);

      float n = hash(vUv * 920.0 + fract(uTime) * 41.3);
      col += (n - 0.5) * uGrain * 0.28;

      gl_FragColor = vec4(col, 1.0);
    }
  `,
};

function createStudioBackground(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 1536;
  canvas.height = 864;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.fillStyle = "#0c0e12";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const drawGlow = (
      x: number,
      y: number,
      radius: number,
      rgbaInner: string,
      rgbaMid: string
    ) => {
      const g = ctx.createRadialGradient(x, y, 0, x, y, radius);
      g.addColorStop(0, rgbaInner);
      g.addColorStop(0.45, rgbaMid);
      g.addColorStop(1, "rgba(12,14,18,0)");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    };

    // Subtle cool ice-slate rim studio wash (upper right)
    drawGlow(1340, 40, 1120, "rgba(116,158,178,0.14)", "rgba(62,88,104,0.05)");
    // Crisp key highlight wash
    drawGlow(1480, 160, 620, "rgba(190,214,226,0.1)", "rgba(120,150,168,0.03)");
    // Subtle restrained vermilion bounce (lower center-left, away from headline)
    drawGlow(460, 790, 740, "rgba(216,78,58,0.14)", "rgba(112,38,30,0.04)");
    // Deep matte shadow pocket left side for crisp HTML headline contrast
    drawGlow(260, 440, 680, "rgba(8,9,12,0.72)", "rgba(8,9,12,0.28)");
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createBrushedMetalTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const rng = mulberry32(91);
    ctx.fillStyle = "#808080";
    ctx.fillRect(0, 0, size, size);

    // Fine horizontal lathe streaks
    for (let y = 0; y < size; y++) {
      const shade = Math.floor(110 + rng() * 34);
      ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
      ctx.fillRect(0, y, size, 1);
    }

    // Subtle tonal blotches for machined anisotropy feel
    for (let i = 0; i < 650; i++) {
      const x = rng() * size;
      const y = rng() * size;
      const w = 12 + rng() * 88;
      const a = 0.03 + rng() * 0.06;
      const light = rng() > 0.5 ? 255 : 0;
      ctx.fillStyle = `rgba(${light},${light},${light},${a})`;
      ctx.fillRect(x, y, w, 1 + Math.floor(rng() * 2));
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 2);
  tex.needsUpdate = true;
  return tex;
}

function createPacketRoughnessTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    // Matte ceramic rim
    ctx.fillStyle = "#989898";
    ctx.fillRect(0, 0, size, size);
    // Glossy recessed face center
    ctx.fillStyle = "#2d2d2d";
    ctx.fillRect(28, 28, size - 56, size - 56);
    // Fine etched inner square groove
    ctx.strokeStyle = "#d0d0d0";
    ctx.lineWidth = 4;
    ctx.strokeRect(42, 42, size - 84, size - 84);
    // Corner alignment ticks
    ctx.fillStyle = "#ededed";
    ctx.fillRect(16, 16, 12, 3);
    ctx.fillRect(16, 16, 3, 12);
    ctx.fillRect(size - 28, size - 19, 12, 3);
    ctx.fillRect(size - 19, size - 28, 3, 12);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function buildStudioEnvironment(renderer: THREE.WebGLRenderer): THREE.Texture {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x0f1319);

  const cardGeo = new THREE.PlaneGeometry(1, 1);
  const makeCard = (
    color: number,
    intensity: number,
    pos: [number, number, number],
    scale: [number, number]
  ) => {
    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(color).multiplyScalar(intensity),
      side: THREE.DoubleSide,
    });
    const m = new THREE.Mesh(cardGeo, mat);
    m.position.set(pos[0], pos[1], pos[2]);
    m.scale.set(scale[0], scale[1], 1);
    m.lookAt(0, 0, 0);
    envScene.add(m);
  };

  makeCard(0xdff0f8, 3.4, [7, 9, 4], [10, 5.5]);
  makeCard(0xe8533f, 2.0, [-7, -3, 3.2], [7, 7]);
  makeCard(0xa8d4e6, 2.8, [5.2, 4.5, -8], [5.5, 9]);
  makeCard(0x526071, 1.1, [-4, 6, -6], [8, 4]);

  const target = pmrem.fromScene(envScene, 0.035);
  cardGeo.dispose();
  envScene.traverse((obj) => {
    if (obj instanceof THREE.Mesh && obj.material instanceof THREE.Material) {
      obj.material.dispose();
    }
  });
  pmrem.dispose();
  return target.texture;
}

function buildSystemsCore(metalTex: THREE.CanvasTexture): {
  group: THREE.Group;
  innerRotor: THREE.Group;
  dispose: () => void;
} {
  const group = new THREE.Group();
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  // Shared anodized dark-titanium PBR material
  const titaniumMat = new THREE.MeshPhysicalMaterial({
    color: 0x1d222a,
    metalness: 0.88,
    roughness: 0.34,
    roughnessMap: metalTex,
    bumpMap: metalTex,
    bumpScale: 0.012,
    clearcoat: 0.24,
    clearcoatRoughness: 0.28,
    envMapIntensity: 1.15,
  });
  const satinSteelMat = new THREE.MeshPhysicalMaterial({
    color: 0x86909e,
    metalness: 0.96,
    roughness: 0.22,
    roughnessMap: metalTex,
    envMapIntensity: 1.35,
  });
  const ceramicAccentMat = new THREE.MeshPhysicalMaterial({
    color: 0xd94834,
    emissive: 0xe8533f,
    emissiveIntensity: 0.55,
    metalness: 0.08,
    roughness: 0.26,
    clearcoat: 0.65,
    clearcoatRoughness: 0.14,
  });
  const smokedGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0x090b0f,
    metalness: 0.08,
    roughness: 0.07,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    transparent: true,
    opacity: 0.72,
    envMapIntensity: 1.85,
  });
  const corePinMat = new THREE.MeshStandardMaterial({
    color: 0xf4d2ca,
    emissive: 0xe8533f,
    emissiveIntensity: 1.45,
    roughness: 0.18,
    metalness: 0.1,
  });
  materials.push(titaniumMat, satinSteelMat, ceramicAccentMat, smokedGlassMat, corePinMat);

  // Outer chamfered machined housing turned via LatheGeometry (axis Y -> rotated to Z)
  const profile: THREE.Vector2[] = [
    new THREE.Vector2(0.74, -0.34),
    new THREE.Vector2(0.92, -0.36),
    new THREE.Vector2(0.96, -0.3),
    new THREE.Vector2(1.16, -0.3),
    new THREE.Vector2(1.24, -0.4),
    new THREE.Vector2(1.42, -0.4),
    new THREE.Vector2(1.48, -0.32),
    new THREE.Vector2(1.48, -0.14),
    new THREE.Vector2(1.38, -0.11),
    new THREE.Vector2(1.38, 0.11),
    new THREE.Vector2(1.48, 0.14),
    new THREE.Vector2(1.48, 0.32),
    new THREE.Vector2(1.42, 0.4),
    new THREE.Vector2(1.24, 0.4),
    new THREE.Vector2(1.16, 0.3),
    new THREE.Vector2(0.96, 0.3),
    new THREE.Vector2(0.92, 0.36),
    new THREE.Vector2(0.74, 0.34),
    new THREE.Vector2(0.72, 0.16),
    new THREE.Vector2(0.72, -0.16),
    new THREE.Vector2(0.74, -0.34),
  ];
  const housingGeo = new THREE.LatheGeometry(profile, 128);
  housingGeo.rotateX(Math.PI / 2);
  geometries.push(housingGeo);
  group.add(new THREE.Mesh(housingGeo, titaniumMat));

  // Brushed steel center equator collar band (catches crisp rim highlight)
  const collarGeo = new THREE.TorusGeometry(1.415, 0.036, 20, 128);
  geometries.push(collarGeo);
  group.add(new THREE.Mesh(collarGeo, satinSteelMat));

  // 24 radial cooling fins seated cleanly inside the equator channel
  const finCount = 24;
  const finGeo = new RoundedBoxGeometry(0.11, 0.16, 0.54, 2, 0.018);
  geometries.push(finGeo);
  const finInst = new THREE.InstancedMesh(finGeo, satinSteelMat, finCount);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < finCount; i++) {
    const a = (i / finCount) * Math.PI * 2;
    dummy.position.set(Math.cos(a) * 1.44, Math.sin(a) * 1.44, 0);
    dummy.rotation.set(0, 0, a + Math.PI / 2);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    finInst.setMatrixAt(i, dummy.matrix);
  }
  finInst.instanceMatrix.needsUpdate = true;
  group.add(finInst);

  // Dual recessed retention steel rings (front & back)
  const bezelGeo = new THREE.TorusGeometry(1.06, 0.024, 16, 96);
  geometries.push(bezelGeo);
  const bezelFront = new THREE.Mesh(bezelGeo, satinSteelMat);
  bezelFront.position.z = 0.31;
  const bezelBack = new THREE.Mesh(bezelGeo, satinSteelMat);
  bezelBack.position.z = -0.31;
  group.add(bezelFront, bezelBack);

  // Vermilion ceramic status inlay rings (front & back — restrained signature edge)
  const inlayGeo = new THREE.TorusGeometry(0.84, 0.017, 14, 128);
  geometries.push(inlayGeo);
  const inlayFront = new THREE.Mesh(inlayGeo, ceramicAccentMat);
  inlayFront.position.z = 0.345;
  const inlayBack = new THREE.Mesh(inlayGeo, ceramicAccentMat);
  inlayBack.position.z = -0.345;
  group.add(inlayFront, inlayBack);

  // 16 precision fastener pins (8 front, 8 back)
  const boltGeo = new THREE.CylinderGeometry(0.036, 0.036, 0.05, 6);
  boltGeo.rotateX(Math.PI / 2);
  geometries.push(boltGeo);
  const bolts = new THREE.InstancedMesh(boltGeo, satinSteelMat, 16);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const bx = Math.cos(a) * 1.32;
    const by = Math.sin(a) * 1.32;
    dummy.position.set(bx, by, 0.395);
    dummy.rotation.set(0, 0, a);
    dummy.updateMatrix();
    bolts.setMatrixAt(i, dummy.matrix);
    dummy.position.set(bx, by, -0.395);
    dummy.updateMatrix();
    bolts.setMatrixAt(i + 8, dummy.matrix);
  }
  bolts.instanceMatrix.needsUpdate = true;
  group.add(bolts);

  // Inner suspended precision rotor assembly (slow subtle rotation)
  const innerRotor = new THREE.Group();
  const stator1Geo = new THREE.TorusGeometry(0.56, 0.028, 16, 72);
  const stator2Geo = new THREE.TorusGeometry(0.38, 0.02, 14, 64);
  const coreGeo = new THREE.OctahedronGeometry(0.16, 1);
  const spokeGeo = new THREE.BoxGeometry(1.12, 0.032, 0.048);
  geometries.push(stator1Geo, stator2Geo, coreGeo, spokeGeo);

  const stator1 = new THREE.Mesh(stator1Geo, satinSteelMat);
  stator1.rotation.x = 0.28;
  const stator2 = new THREE.Mesh(stator2Geo, titaniumMat);
  stator2.rotation.y = 0.55;
  const corePin = new THREE.Mesh(coreGeo, corePinMat);
  const spokeA = new THREE.Mesh(spokeGeo, satinSteelMat);
  const spokeB = new THREE.Mesh(spokeGeo, satinSteelMat);
  spokeB.rotation.z = Math.PI / 2;
  innerRotor.add(stator1, stator2, corePin, spokeA, spokeB);
  group.add(innerRotor);

  // Smoked-glass domed optic lenses enclosing the core front & back
  const glassGeo = new THREE.SphereGeometry(0.75, 48, 24, 0, Math.PI * 2, 0, Math.PI * 0.44);
  geometries.push(glassGeo);
  const lensFront = new THREE.Mesh(glassGeo, smokedGlassMat);
  lensFront.rotation.x = Math.PI / 2;
  lensFront.scale.set(1, 0.36, 1);
  lensFront.position.z = 0.09;
  const lensBack = new THREE.Mesh(glassGeo, smokedGlassMat);
  lensBack.rotation.x = -Math.PI / 2;
  lensBack.scale.set(1, 0.36, 1);
  lensBack.position.z = -0.09;
  group.add(lensFront, lensBack);

  return {
    group,
    innerRotor,
    dispose() {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
    },
  };
}

export async function createSystemsScene(
  canvas: HTMLCanvasElement,
  onReady: () => void,
  onContextLost: () => void
): Promise<SystemsSceneHandle | null> {
  const media = window.matchMedia("(prefers-reduced-motion: reduce)");
  const isCompact = () => window.innerWidth <= 767;

  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: false,
      powerPreference: "high-performance",
      alpha: false,
    });
  } catch {
    return null;
  }

  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.06;
  renderer.setClearColor(0x0c0e12, 1);

  const dprCtrl = createAdaptiveDpr(isCompact() ? 1.35 : 1.75);

  const scene = new THREE.Scene();
  const bgTexture = createStudioBackground();
  scene.background = bgTexture;
  scene.fog = new THREE.FogExp2(0x161920, 0.02);

  const envTexture = buildStudioEnvironment(renderer);
  scene.environment = envTexture;

  const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 90);
  camera.zoom = 1.04;
  camera.position.set(0, 0, 16);

  // Studio lights
  const keyLight = new THREE.DirectionalLight(0xe4f1f8, 2.85);
  keyLight.position.set(6, 7, 5);
  const fillLight = new THREE.DirectionalLight(0xe8533f, 1.35);
  fillLight.position.set(-7, -2, 4);
  const rimLight = new THREE.DirectionalLight(0xb2dce8, 4.4);
  rimLight.position.set(5, 5, -8);
  const hemi = new THREE.HemisphereLight(0xb6d3e2, 0x26100d, 0.26);
  scene.add(keyLight, fillLight, rimLight, hemi);

  // Hero machined systems core
  const metalTex = createBrushedMetalTexture();
  const packetRoughTex = createPacketRoughnessTexture();
  const heroCore = buildSystemsCore(metalTex);
  const heroAnchor = new THREE.Vector3(0, 0, 1.8);
  const heroRestPos = heroAnchor.clone();
  const heroPos = heroAnchor.clone();
  const heroVel = new THREE.Vector3();
  const heroRestEuler = new THREE.Euler(-0.34, 0.48, 0.46);
  const heroRestQuat = new THREE.Quaternion().setFromEuler(heroRestEuler);
  const heroQuat = heroRestQuat.clone();
  const heroAngVel = new THREE.Vector3();
  const heroScale = 1.18;

  heroCore.group.position.copy(heroPos);
  heroCore.group.quaternion.copy(heroQuat);
  heroCore.group.scale.setScalar(heroScale);
  scene.add(heroCore.group);

  // Instanced beveled ceramic/glass data packets
  const packetCount = 60;
  const packetGeo = new RoundedBoxGeometry(0.46, 0.15, 0.46, 3, 0.036);
  const packetMat = new THREE.MeshPhysicalMaterial({
    color: 0xd0d6de,
    metalness: 0.42,
    roughness: 0.48,
    roughnessMap: packetRoughTex,
    clearcoat: 0.72,
    clearcoatRoughness: 0.12,
    envMapIntensity: 1.25,
  });
  const packetsMesh = new THREE.InstancedMesh(packetGeo, packetMat, packetCount);
  packetsMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

  // Seed packets (with 12 intentionally staged foreground/midground compositions)
  const stagedPackets: [number, number, number, number, number][] = [
    [-1.4, 1.02, 0.65, -0.35, -0.45],
    [-1.9, 1.08, -0.2, 0.5, 0.45],
    [-7.2, 1.16, 0.4, 0.75, -0.4],
    [-1.6, 0.96, 1.0, -0.2, 0.2],
    [6.8, 1.15, 0.4, 1.1, -0.4],
    [4.4, 1.04, 0.6, 0.3, 0.1],
    [-12, 0.88, 1.3, -0.5, 0.6],
    [-11, 0.96, 0.7, 0.4, 0.6],
    [-17, 1.02, 0.8, -0.5, 0.3],
    [-23, 0.72, -0.8, 0.5, 1.0],
    [-3.1, 0.68, 0.65, -0.4, 0.3],
    [-6.6, 0.8, -0.5, 0.6, -0.2],
  ];

  const rng = mulberry32(821);
  const packetStates: PacketState[] = [];
  const tempColor = new THREE.Color();
  const baseDark = new THREE.Color(0x1e242e);
  const baseMid = new THREE.Color(0x3a4452);
  const baseVermilion = new THREE.Color(0xbe4735);

  for (let i = 0; i < packetCount; i++) {
    const laneRng = mulberry32(i * 607 + 1049);
    const sx = i % 4 < 2 ? 1 : -1;
    const sy = i % 2 === 0 ? 1 : -1;
    const outerX = sx * (0.44 + laneRng() * 0.42);
    const outerY = sy * (0.42 + laneRng() * 0.4);
    const innerX = (laneRng() - 0.5) * 1.02;
    const innerY = (laneRng() - 0.5) * 0.92;
    const lanePhase = laneRng() * Math.PI * 2;
    const freq = 0.7 + laneRng() * 0.6;
    const peripheral = (((7 * i) % 10) + 0.5) / 10 < 0.62;

    const st = stagedPackets[i];
    const z = st ? st[0] : -9 - rng() * 30;
    const scale = st ? st[1] : 0.45 + rng() * 0.66;
    const rx = st ? st[2] : rng() * Math.PI;
    const ry = st ? st[3] : (rng() - 0.5) * 2.4;
    const rz = st ? st[4] : rng() * Math.PI * 2;
    const phase = rng() * Math.PI * 2;
    const pace = 0.68 + rng() * 0.6;
    const tint = rng();

    // Tonal distribution: mostly dark graphite/slate ceramic, ~14% muted vermilion nodes
    if (i % 7 === 3) {
      tempColor.copy(baseVermilion).multiplyScalar(0.8 + tint * 0.25);
    } else {
      tempColor.copy(baseDark).lerp(baseMid, tint);
    }
    packetsMesh.setColorAt(i, tempColor);

    packetStates.push({
      x: outerX * 11,
      y: outerY * 7,
      z,
      vx: 0,
      vy: 0,
      vz: 2.0 * pace,
      rx,
      ry,
      rz,
      wx: (rng() - 0.5) * 0.7,
      wy: (rng() - 0.5) * 0.7,
      wz: (rng() - 0.5) * 0.7,
      scale: scale * (1 + (tint - 0.5) * 0.34),
      phase,
      lanePhase,
      pace,
      tint,
      outerX,
      outerY,
      innerX,
      innerY,
      freq,
      peripheral,
      hit: false,
      passed: false,
      cooldown: 0,
      aimX: 0.9 * Math.cos(1.7 * phase),
      aimY: 0.7 * Math.sin(1.7 * phase),
    });
  }
  if (packetsMesh.instanceColor) packetsMesh.instanceColor.needsUpdate = true;
  scene.add(packetsMesh);

  // Small relay chips (InstancedMesh)
  const smallCount = 90;
  const chipGeo = new RoundedBoxGeometry(0.14, 0.045, 0.14, 1, 0.01);
  const chipMat = new THREE.MeshPhysicalMaterial({
    color: 0x3b434f,
    metalness: 0.72,
    roughness: 0.36,
    envMapIntensity: 1.0,
  });
  const chipsMesh = new THREE.InstancedMesh(chipGeo, chipMat, smallCount);
  chipsMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const chipStates: SmallChipState[] = Array.from({ length: smallCount }, () => ({
    x: (rng() - 0.5) * 24,
    y: (rng() - 0.5) * 15,
    z: -36 + rng() * 48,
    scale: 0.65 + rng() * 0.9,
    phase: rng() * Math.PI * 2,
    pace: 0.7 + rng() * 0.85,
  }));
  scene.add(chipsMesh);

  // Fine additive dust motes with depth-of-field soft sizing
  const dustCount = 900;
  const dustRng = mulberry32(221);
  const dustBasePos = new Float32Array(dustCount * 3);
  const dustDrawnPos = new Float32Array(dustCount * 3);
  const dustMeta = new Float32Array(dustCount * 3); // phase, scale, pace
  for (let i = 0; i < dustCount; i++) {
    const i3 = i * 3;
    dustBasePos[i3] = (dustRng() - 0.5) * 30;
    dustBasePos[i3 + 1] = (dustRng() - 0.5) * 20;
    dustBasePos[i3 + 2] = -56 + dustRng() * 68;
    dustDrawnPos[i3] = dustBasePos[i3];
    dustDrawnPos[i3 + 1] = dustBasePos[i3 + 1];
    dustDrawnPos[i3 + 2] = dustBasePos[i3 + 2];
    dustMeta[i3] = dustRng() * Math.PI * 2;
    dustMeta[i3 + 1] = 0.4 + dustRng() * 1.25;
    dustMeta[i3 + 2] = 0.5 + dustRng() * 1.0;
  }
  const dustGeo = new THREE.BufferGeometry();
  const dustPosAttr = new THREE.BufferAttribute(dustDrawnPos, 3);
  dustGeo.setAttribute("position", dustPosAttr);
  dustGeo.setAttribute("aMeta", new THREE.BufferAttribute(dustMeta, 3));
  const dustMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uFocus: { value: 13.2 },
      uAperture: { value: 0.002 },
      uHeight: { value: 900 },
    },
    vertexShader: /* glsl */ `
      attribute vec3 aMeta;
      uniform float uFocus;
      uniform float uAperture;
      uniform float uHeight;
      varying float vAlpha;
      varying float vDefocus;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        float d = max(-mv.z, 1.0);
        float vis = smoothstep(-56.0, -32.0, position.z) * (1.0 - smoothstep(10.0, 16.0, position.z));
        float defocus = min(abs(d - uFocus) * uAperture * 90.0, 4.5);
        float size = 0.032 * aMeta.y * uHeight / d * (1.0 + defocus);
        gl_PointSize = clamp(size, 1.0, 42.0);
        vAlpha = 0.46 * exp(-0.019 * d) * vis / (1.0 + 0.35 * defocus);
        vDefocus = defocus;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      varying float vAlpha;
      varying float vDefocus;
      void main() {
        vec2 c = gl_PointCoord - 0.5;
        float r = length(c) * 2.0;
        if (r > 1.0) discard;
        float disc = smoothstep(1.0, 0.25, r);
        vec3 col = vec3(0.72, 0.82, 0.88) * (1.05 + 0.4 * disc);
        gl_FragColor = vec4(col, disc * vAlpha);
      }
    `,
  });
  const dustPoints = new THREE.Points(dustGeo, dustMat);
  scene.add(dustPoints);

  // Sharp second-pass telemetry overlay
  const telemetry = createTelemetryOverlay();

  // Post-processing pipeline
  const composer = new EffectComposer(renderer);
  const renderPass = new RenderPass(scene, camera);
  composer.addPass(renderPass);

  const bokehPass = new BokehPass(scene, camera, {
    focus: 13.2,
    aperture: 0.0018,
    maxblur: 0.011,
  });
  // Hide background texture and dust during BokehPass depth capture
  const origBokehRender = bokehPass.render.bind(bokehPass);
  bokehPass.render = (r, writeBuf, readBuf, delta, maskActive) => {
    const prevBg = scene.background;
    const prevDust = dustPoints.visible;
    scene.background = null;
    dustPoints.visible = false;
    origBokehRender(r, writeBuf, readBuf, delta, maskActive);
    scene.background = prevBg;
    dustPoints.visible = prevDust;
  };
  composer.addPass(bokehPass);

  const bloomPass = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.16, 0.54, 0.92);
  composer.addPass(bloomPass);

  const gradePass = new ShaderPass(GradeShader);
  composer.addPass(gradePass);

  const outputPass = new OutputPass();
  composer.addPass(outputPass);

  // State & math scratch objects (zero allocations in frame loop)
  const dummy = new THREE.Object3D();
  const tmpEuler = new THREE.Euler();
  const errQuat = new THREE.Quaternion();
  const invQuat = new THREE.Quaternion();
  const errAxis = new THREE.Vector3();
  const deltaQuat = new THREE.Quaternion();
  const lookTarget = new THREE.Vector3(0, 0, 1.8);

  let width = 1;
  let height = 1;
  let rawProgress = 0;
  let smoothProgress = 0;
  let pointerTX = 0;
  let pointerTY = 0;
  let pointerX = 0;
  let pointerY = 0;
  let paused = false;
  let disposed = false;
  let lost = false;
  let raf = 0;
  let lastNow = 0;
  let sceneTime = 0;
  let impactPulse = 0;
  let needsReducedDraw = true;
  const recycleRng = mulberry32(1938);

  function getLanePosition(p: PacketState, t: number, halfW: number, halfH: number) {
    const tau = t * p.freq;
    const useOuter = p.peripheral || p.hit || p.passed;
    const bx = useOuter ? p.outerX : p.innerX;
    const by = useOuter ? p.outerY : p.innerY;
    const lx = bx * 0.96 + 0.085 * Math.sin(0.24 * tau + p.lanePhase) + 0.03 * Math.sin(0.51 * tau + 2 * p.lanePhase);
    const ly = by * 0.96 + 0.08 * Math.cos(0.21 * tau + p.lanePhase) + 0.025 * Math.sin(0.43 * tau + 3 * p.lanePhase);
    const peel = smoothstep(2, 12, p.z) * 0.42 * p.scale * 1.4;
    const ox = lx * halfW + Math.sign(p.outerX || 1) * peel;
    const oy = ly * halfH + Math.sign(p.outerY || 1) * peel * 0.72;
    return { ox, oy };
  }

  function stepSimulation(dt: number, t: number) {
    const fovRad = THREE.MathUtils.degToRad(camera.fov) / 2;
    const tanHalf = Math.tan(fovRad);
    const aspect = Math.max(0.5, width / Math.max(height, 1));
    const coreWorldRadius = 1.48 * heroScale * 0.94;

    // Step hero core damped spring tether
    const k = 1.8 * 1.8;
    const d = 2 * 0.85 * 1.8;
    heroVel.x += ((heroRestPos.x - heroPos.x) * k - heroVel.x * d) * dt;
    heroVel.y += ((heroRestPos.y - heroPos.y) * k - heroVel.y * d) * dt;
    heroVel.z += ((heroRestPos.z - heroPos.z) * k - heroVel.z * d) * dt;
    heroPos.addScaledVector(heroVel, dt);

    invQuat.copy(heroQuat).invert();
    errQuat.copy(heroRestQuat).multiply(invQuat);
    if (errQuat.w < 0) {
      errQuat.x = -errQuat.x;
      errQuat.y = -errQuat.y;
      errQuat.z = -errQuat.z;
      errQuat.w = -errQuat.w;
    }
    const sinHalf = Math.sqrt(Math.max(0, 1 - errQuat.w * errQuat.w));
    const angle = 2 * Math.atan2(sinHalf, errQuat.w);
    if (sinHalf > 0.0005 && angle > 0.00015) {
      errAxis.set(errQuat.x / sinHalf, errQuat.y / sinHalf, errQuat.z / sinHalf);
      heroAngVel.x += (errAxis.x * angle * k - heroAngVel.x * d) * dt;
      heroAngVel.y += (errAxis.y * angle * k - heroAngVel.y * d) * dt;
      heroAngVel.z += (errAxis.z * angle * k - heroAngVel.z * d) * dt;
    } else {
      heroAngVel.multiplyScalar(Math.max(0, 1 - d * dt));
    }

    const angMag = heroAngVel.length();
    if (angMag > 0.0001) {
      errAxis.copy(heroAngVel).divideScalar(angMag);
      deltaQuat.setFromAxisAngle(errAxis, angMag * dt);
      heroQuat.premultiply(deltaQuat).normalize();
    }

    impactPulse *= Math.exp(-3.6 * dt);

    // Subtle idle rotation for inner suspended stator rings
    heroCore.innerRotor.rotation.z += dt * 0.24;
    heroCore.innerRotor.rotation.y += dt * 0.14;

    // Step primary stream packets
    for (let i = 0; i < packetCount; i++) {
      const p = packetStates[i];
      if (p.cooldown > 0) p.cooldown -= dt;
      const dist = Math.max(1.5, 16 - p.z);
      const halfH = (dist * tanHalf) / camera.zoom;
      const halfW = halfH * aspect;
      const { ox, oy } = getLanePosition(p, t, halfW, halfH);

      const speed = 2.05 * p.pace;
      const blend = 1 - Math.exp(-1.15 * dt);
      p.vx += ((ox - p.x) * 1.1 - p.vx) * blend;
      p.vy += ((oy - p.y) * 1.1 - p.vy) * blend;
      p.vz += (speed - p.vz) * blend;

      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.rx += p.wx * dt;
      p.ry += p.wy * dt;
      p.rz += p.wz * dt;

      if (p.z > 3.2) p.passed = true;

      // Soft contact deflection against hero systems core
      const dx = p.x - heroPos.x;
      const dy = p.y - heroPos.y;
      const dz = p.z - heroPos.z;
      const dSq = dx * dx + dy * dy + dz * dz;
      const minDist = coreWorldRadius + 0.28 * p.scale;
      if (dSq < minDist * minDist && dSq > 0.0001) {
        const dLen = Math.sqrt(dSq);
        const nx = dx / dLen;
        const ny = dy / dLen;
        const nz = dz / dLen;
        const push = minDist - dLen;
        p.x += nx * push;
        p.y += ny * push;
        p.z += nz * push;
        p.vx += nx * 1.65;
        p.vy += ny * 1.65;
        if (p.cooldown <= 0) {
          p.hit = true;
          p.cooldown = 0.6;
          heroVel.x -= nx * 0.22 * p.scale;
          heroVel.y -= ny * 0.22 * p.scale;
          heroVel.z -= nz * 0.14 * p.scale;
          heroAngVel.x += ny * 0.32 * p.scale;
          heroAngVel.y -= nx * 0.32 * p.scale;
          impactPulse = Math.min(1, Math.max(impactPulse, 0.72));
        }
      }

      if (p.z > 20 + p.scale) {
        p.z = -56 - recycleRng() * 6;
        p.hit = false;
        p.passed = false;
        const rLane = getLanePosition(p, t, halfW * 1.4, halfH * 1.4);
        p.x = rLane.ox;
        p.y = rLane.oy;
        p.vx = 0;
        p.vy = 0;
        p.rx = recycleRng() * Math.PI;
        p.ry = recycleRng() * Math.PI;
        p.rz = recycleRng() * Math.PI * 2;
      }
    }

    // Step small relay chips
    for (let i = 0; i < smallCount; i++) {
      const c = chipStates[i];
      c.z += dt * 3.1 * c.pace;
      c.x += Math.sin(t * 0.4 + c.phase) * dt * 0.25;
      c.y += Math.cos(t * 0.34 + c.phase) * dt * 0.18;
      if (c.z > 16) {
        c.z = -54 - recycleRng() * 6;
        c.x = (recycleRng() - 0.5) * 24;
        c.y = (recycleRng() - 0.5) * 15;
      }
    }

    // Step dust motes
    for (let i = 0; i < dustCount; i++) {
      const i3 = i * 3;
      const phase = dustMeta[i3];
      const pace = dustMeta[i3 + 2];
      dustBasePos[i3 + 2] += dt * 2.8 * pace;
      dustBasePos[i3] -= dt * 0.08;
      dustBasePos[i3 + 1] -= dt * 0.06;
      if (dustBasePos[i3 + 2] > 18) {
        dustBasePos[i3 + 2] = -56 - dustRng() * 5;
        dustBasePos[i3] = (dustRng() - 0.5) * 30;
        dustBasePos[i3 + 1] = (dustRng() - 0.5) * 20;
      }
      dustDrawnPos[i3] = dustBasePos[i3] + 0.55 * Math.sin(0.24 * t + phase);
      dustDrawnPos[i3 + 1] = dustBasePos[i3 + 1] + 0.34 * Math.cos(0.32 * t + phase);
      dustDrawnPos[i3 + 2] = dustBasePos[i3 + 2];
    }
    dustPosAttr.needsUpdate = true;
  }

  function syncMatrices() {
    heroCore.group.position.copy(heroPos);
    heroCore.group.quaternion.copy(heroQuat);

    for (let i = 0; i < packetCount; i++) {
      const p = packetStates[i];
      const grow = smoothstep(-56, -34, p.z);
      dummy.position.set(p.x, p.y, p.z);
      tmpEuler.set(p.rx, p.ry, p.rz);
      dummy.quaternion.setFromEuler(tmpEuler);
      dummy.scale.setScalar(Math.max(0.001, p.scale * grow));
      dummy.updateMatrix();
      packetsMesh.setMatrixAt(i, dummy.matrix);
    }
    packetsMesh.instanceMatrix.needsUpdate = true;

    for (let i = 0; i < smallCount; i++) {
      const c = chipStates[i];
      const grow = smoothstep(-56, -34, c.z);
      dummy.position.set(c.x, c.y, c.z);
      tmpEuler.set(c.phase + sceneTime * 0.35, c.phase * 0.7, c.phase);
      dummy.quaternion.setFromEuler(tmpEuler);
      dummy.scale.setScalar(Math.max(0.001, c.scale * grow));
      dummy.updateMatrix();
      chipsMesh.setMatrixAt(i, dummy.matrix);
    }
    chipsMesh.instanceMatrix.needsUpdate = true;
  }

  function resize() {
    if (disposed || lost) return;
    const w = canvas.clientWidth || window.innerWidth;
    const h = canvas.clientHeight || window.innerHeight;
    if (!w || !h) return;
    width = w;
    height = h;
    const dpr = dprCtrl.ratio;
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    composer.setPixelRatio(dpr);
    composer.setSize(w, h);
    bloomPass.setSize(w, h);
    camera.aspect = w / h;

    const compact = isCompact();
    if (compact) {
      camera.zoom = 0.94 * Math.min(1, camera.aspect / 0.72);
      // Positive Y offset shifts rendered viewport down so core floats cleanly in upper sky half
      camera.setViewOffset(w, h, 0, h * 0.2, w, h);
    } else {
      camera.zoom = 1.04;
      // Gently bias core rightward at rest so left headline stays clear
      const offsetShift = (1 - smoothstep(0.08, 0.36, smoothProgress)) * w * 0.068;
      camera.setViewOffset(w, h, -offsetShift, 0, w, h);
    }
    camera.updateProjectionMatrix();
    dustMat.uniforms.uHeight.value = h * dpr;
    needsReducedDraw = true;
  }

  function renderFrame(dt: number, reduced: boolean) {
    if (disposed || lost) return;

    const follow = reduced ? 1 : 1 - Math.exp(-10.5 * dt);
    smoothProgress += (rawProgress - smoothProgress) * follow;
    if (Math.abs(rawProgress - smoothProgress) < 0.0001) smoothProgress = rawProgress;

    const centering = smoothstep(0.12, 0.38, smoothProgress);
    const retreat = 2.8 * smoothstep(0.38, 0.72, smoothProgress);

    // Smooth camera view-offset gliding from slightly right to dead center on scroll
    if (!isCompact()) {
      const offsetShift = (1 - centering) * width * 0.068;
      camera.setViewOffset(width, height, -offsetShift, 0, width, height);
      camera.updateProjectionMatrix();
    }

    const pFollow = reduced ? 1 : 1 - Math.exp(-dt / 1.25);
    pointerX += ((reduced ? 0 : pointerTX) - pointerX) * pFollow;
    pointerY += ((reduced ? 0 : pointerTY) - pointerY) * pFollow;

    const pxScale = isCompact() ? 0 : 1 - centering;
    camera.position.set(
      pointerX * 3.1 * pxScale,
      -pointerY * 1.9 * pxScale,
      16 + retreat
    );
    camera.lookAt(lookTarget);

    // Update focus plane
    const focusDist = 13.2 + retreat;
    const bokehUniforms = bokehPass.uniforms as Record<string, { value: number }>;
    if (bokehUniforms.focus) bokehUniforms.focus.value = focusDist;
    dustMat.uniforms.uFocus.value = focusDist;
    gradePass.uniforms.uTime.value = sceneTime;

    if (!reduced) {
      stepSimulation(dt, sceneTime);
    }
    syncMatrices();

    telemetry.update({
      dt: reduced ? 0 : dt,
      sceneTime,
      heroPos,
      heroQuat,
      heroScale,
      camera,
      impactPulse,
      reduced,
    });

    // Main post-processed pass
    composer.render();

    // Rebuild depth on screen buffer only, then composite sharp telemetry HUD lines
    const gl = renderer.getContext();
    const prevAutoClear = renderer.autoClear;
    const prevBg = scene.background;
    const prevDust = dustPoints.visible;
    renderer.setRenderTarget(null);
    renderer.autoClear = false;
    renderer.clearDepth();
    gl.colorMask(false, false, false, false);
    scene.background = null;
    dustPoints.visible = false;
    renderer.render(scene, camera);
    gl.colorMask(true, true, true, true);
    scene.background = prevBg;
    dustPoints.visible = prevDust;
    renderer.render(telemetry.scene, camera);
    renderer.autoClear = prevAutoClear;
  }

  function loop(now: number) {
    raf = 0;
    if (disposed || lost || paused || document.hidden) return;
    const ms = lastNow ? now - lastNow : 16;
    lastNow = now;
    const reduced = media.matches;

    if (reduced) {
      if (needsReducedDraw) {
        needsReducedDraw = false;
        renderFrame(0, true);
      }
    } else {
      const dt = Math.min(ms / 1000, 0.05);
      sceneTime += dt;
      renderFrame(dt, false);
      if (dprCtrl.observeFrame(ms)) resize();
    }

    raf = requestAnimationFrame(loop);
  }

  const wake = () => {
    if (!raf && !disposed && !lost && !paused && !document.hidden) {
      lastNow = 0;
      dprCtrl.reset();
      raf = requestAnimationFrame(loop);
    }
  };

  const handleLost = (e: Event) => {
    e.preventDefault();
    lost = true;
    cancelAnimationFrame(raf);
    onContextLost();
  };
  canvas.addEventListener("webglcontextlost", handleLost);
  document.addEventListener("visibilitychange", wake);
  const handleReduced = () => {
    needsReducedDraw = true;
    wake();
  };
  media.addEventListener("change", handleReduced);

  // Initial pose placement & pre-warm
  resize();
  syncMatrices();
  try {
    await renderer.compileAsync?.(scene, camera);
  } catch {
    /* falls back to first-draw compile */
  }
  if (disposed || lost) return null;

  renderFrame(0.016, media.matches);
  onReady();
  wake();

  return {
    setProgress(p: number) {
      rawProgress = clamp(p, 0, 1);
      if (media.matches) {
        needsReducedDraw = true;
        wake();
      }
    },
    setPointer(nx: number, ny: number) {
      pointerTX = clamp(nx, -1, 1);
      pointerTY = clamp(ny, -1, 1);
    },
    setPaused(next: boolean) {
      paused = next;
      if (paused) {
        cancelAnimationFrame(raf);
        raf = 0;
      } else {
        wake();
      }
    },
    resize,
    dispose() {
      disposed = true;
      cancelAnimationFrame(raf);
      canvas.removeEventListener("webglcontextlost", handleLost);
      document.removeEventListener("visibilitychange", wake);
      media.removeEventListener("change", handleReduced);
      heroCore.dispose();
      telemetry.dispose();
      packetGeo.dispose();
      packetMat.dispose();
      chipGeo.dispose();
      chipMat.dispose();
      dustGeo.dispose();
      dustMat.dispose();
      metalTex.dispose();
      packetRoughTex.dispose();
      bgTexture.dispose();
      envTexture.dispose();
      composer.dispose();
      renderer.dispose();
    },
  };
}
