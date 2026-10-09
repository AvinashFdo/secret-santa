// Procedural 3D Christmas tree with 10 clickable baubles.
// Port of design_handoff_secret_santa_card/santa-tree.js (three.js r184 → npm three).
//
// This module only renders and reports clicks. It holds no game rules: the
// host decides whether a click counts and then calls `crack(index)`.
import * as THREE from "three";

export type OrnamentColor = "red" | "gold";

export interface Ornament {
  index: number;
  color: OrnamentColor;
}

/** The 10 baubles in pick order (rows 1 / 2 / 3 / 4, top to bottom), alternating red/gold. */
export const ORNAMENTS: readonly Ornament[] = Array.from({ length: 10 }, (_, index) => ({
  index,
  color: index % 2 === 0 ? "red" : "gold",
}));

export interface SantaTreeSceneOptions {
  onOrnamentClick: (ornament: Ornament) => void;
  /** Skips the hover swing, sparks and flash. */
  reducedMotion?: boolean;
}

export interface SantaTreeScene {
  /** When false, baubles don't react to hover or clicks. */
  setInteractive(interactive: boolean): void;
  /** Cracks a bauble open and dims the rest. Only the first call has an effect.
   *  `animate: false` jumps straight to the end state (e.g. restoring after reload). */
  crack(index: number, opts?: { animate?: boolean }): void;
  dispose(): void;
}

interface Bauble {
  pivot: THREE.Group;
  ball: THREE.Mesh;
  cap: THREE.Mesh;
  hit: THREE.Mesh;
  isRed: boolean;
  index: number;
  size: number;
  hover: number;
  t0: number;
}

// Smallest on-screen tap radius (CSS px) for a bauble; invisible proxy spheres
// are enlarged to at least this on small screens.
const MIN_TAP_RADIUS_PX = 14;
const HALF_FOV = (14 * Math.PI) / 180;

export function createSantaTreeScene(
  host: HTMLElement,
  { onOrnamentClick, reducedMotion = false }: SantaTreeSceneOptions,
): SantaTreeScene {
  const V = THREE.Vector3;
  let seed = 7;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  const rr = (a: number, b: number) => a + (b - a) * rnd();
  const M = {
    needleDark: new THREE.MeshStandardMaterial({ color: 0x0f2a1b, roughness: 0.8, side: THREE.DoubleSide }),
    needleMid: new THREE.MeshStandardMaterial({ color: 0x1a3d27, roughness: 0.75, side: THREE.DoubleSide }),
    needleLight: new THREE.MeshStandardMaterial({ color: 0x2f5a35, roughness: 0.7, side: THREE.DoubleSide }),
    core: new THREE.MeshStandardMaterial({ color: 0x0a1c12, roughness: 1 }),
    bark: new THREE.MeshStandardMaterial({ color: 0x4a3222, roughness: 0.95 }),
    stand: new THREE.MeshStandardMaterial({ color: 0x1c1a19, roughness: 0.5, metalness: 0.4 }),
    red: new THREE.MeshPhysicalMaterial({ color: 0xd0141f, roughness: 0.16, metalness: 0.4, clearcoat: 1, clearcoatRoughness: 0.06 }),
    gold: new THREE.MeshPhysicalMaterial({ color: 0xffd36a, roughness: 0.2, metalness: 0.6, clearcoat: 0.7, clearcoatRoughness: 0.08 }),
    redDim: new THREE.MeshStandardMaterial({ color: 0x5a2a2c, roughness: 0.6, metalness: 0.2 }),
    goldDim: new THREE.MeshStandardMaterial({ color: 0x6b5d3e, roughness: 0.6, metalness: 0.3 }),
    cap: new THREE.MeshStandardMaterial({ color: 0xe0c890, roughness: 0.3, metalness: 0.8 }),
    bulb: new THREE.MeshStandardMaterial({ color: 0xffe2a8, emissive: 0xffc46b, emissiveIntensity: 2.5, roughness: 0.4 }),
    star: new THREE.MeshStandardMaterial({ color: 0xe8c27a, roughness: 0.28, metalness: 0.85, emissive: 0x3a2508, emissiveIntensity: 0.6 }),
    paperRed: new THREE.MeshStandardMaterial({ color: 0xb5182a, roughness: 0.55, metalness: 0.05 }),
    paperGold: new THREE.MeshStandardMaterial({ color: 0xc99a3e, roughness: 0.4, metalness: 0.45 }),
    ribbonGold: new THREE.MeshStandardMaterial({ color: 0xe6b858, roughness: 0.3, metalness: 0.6 }),
    ribbonRed: new THREE.MeshStandardMaterial({ color: 0x9e0f1d, roughness: 0.35, metalness: 0.2 }),
    hit: new THREE.MeshBasicMaterial({ visible: false }),
  };
  const model = new THREE.Group();
  const TOP = 2.08, BASE_Y = 0.5;
  const R = (y: number) => 0.64 * Math.pow(Math.max(0, (TOP - y) / (TOP - BASE_Y)), 0.95);
  const UP = new V(0, 1, 0);

  // ---- foliage ----
  const buckets: Record<"dark" | "mid" | "light", number[]> = { dark: [], mid: [], light: [] };
  const e1 = new V(), e2 = new V(), arb = new V();
  const needle = (arr: number[], p: THREE.Vector3, d: THREE.Vector3, len: number, w: number) => {
    const tip = [p.x + d.x * len, p.y + d.y * len, p.z + d.z * len];
    arb.set(Math.abs(d.y) < 0.9 ? 0 : 1, Math.abs(d.y) < 0.9 ? 1 : 0, 0);
    e1.crossVectors(d, arb).normalize();
    e2.crossVectors(d, e1);
    const b: number[][] = [];
    for (let k = 0; k < 3; k++) {
      const a = k * 2.0944, c = Math.cos(a) * w, s = Math.sin(a) * w;
      b.push([p.x + e1.x * c + e2.x * s, p.y + e1.y * c + e2.y * s, p.z + e1.z * c + e2.z * s]);
    }
    arr.push(...b[0], ...b[1], ...tip, ...b[1], ...b[2], ...tip, ...b[2], ...b[0], ...tip);
  };
  const brush = (a: THREE.Vector3, b: THREE.Vector3, len: number, tipLight: boolean) => {
    const dir = new V().subVectors(b, a), L = dir.length();
    dir.divideScalar(L);
    const u = new V().crossVectors(dir, Math.abs(dir.y) > 0.9 ? new V(1, 0, 0) : UP).normalize();
    const v = new V().crossVectors(dir, u);
    const shade = rnd() < 0.5 ? buckets.dark : buckets.mid;
    const steps = Math.max(2, Math.ceil(L / 0.024));
    const p = new V(), r = new V(), nd = new V();
    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      p.copy(a).addScaledVector(dir, L * t);
      const arr = tipLight && t > 0.72 ? buckets.light : shade, nl = len * (1 - 0.45 * t);
      for (let k = 0; k < 5; k++) {
        const th = (k / 5) * Math.PI * 2 + s * 0.7 + rnd() * 0.5;
        r.copy(u).multiplyScalar(Math.cos(th)).addScaledVector(v, Math.sin(th));
        nd.copy(r).addScaledVector(dir, 0.6).addScaledVector(UP, 0.2).normalize();
        needle(arr, p, nd, nl * rr(0.8, 1.15), 0.0035);
      }
    }
  };
  const woodGeos: THREE.BufferGeometry[] = [];
  const twig = (a: THREE.Vector3, b: THREE.Vector3, r: number) => {
    const d = new V().subVectors(b, a), L = d.length();
    const g = new THREE.CylinderGeometry(r * 0.5, r, L, 5, 1, true);
    g.translate(0, L / 2, 0);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, d.normalize()));
    g.translate(a.x, a.y, a.z);
    woodGeos.push(g.toNonIndexed());
    g.dispose();
  };
  let tierOffset = 0;
  for (let y = BASE_Y; y < TOP - 0.06; y += 0.12) {
    const rad = R(y), n = Math.max(3, Math.round(4 + (9 * rad) / 0.64));
    tierOffset += 0.9;
    for (let j = 0; j < n; j++) {
      const phi = tierOffset + (j / n) * Math.PI * 2 + rr(-0.25, 0.25);
      const out = new V(Math.cos(phi), 0, Math.sin(phi)), side = new V(-out.z, 0, out.x);
      const yy = y + rr(-0.04, 0.04), L = rad * rr(0.92, 1.08) + 0.04;
      const pt = (f: number, dy: number) => new V(out.x * (0.02 + L * f), yy + dy, out.z * (0.02 + L * f));
      const pts = [pt(0, 0), pt(0.4, -L * 0.13), pt(0.75, -L * 0.2), pt(1, -L * 0.15)];
      for (let i = 0; i < 3; i++) {
        brush(pts[i], pts[i + 1], 0.075, i === 2);
        twig(pts[i], pts[i + 1], 0.012 * (1 - i * 0.25));
      }
      for (const t of [0.3, 0.5, 0.68, 0.85]) {
        if (L * (1 - t) < 0.05) continue;
        const seg = t < 0.4 ? 0 : t < 0.75 ? 1 : 2;
        const base = new V().lerpVectors(pts[seg], pts[seg + 1], (t - [0, 0.4, 0.75][seg]) / [0.4, 0.35, 0.25][seg]);
        for (const sg of [-1, 1]) {
          const tl = L * 0.4 * (1 - t * 0.6) * rr(0.8, 1.1);
          const d = new V().addScaledVector(out, 0.55).addScaledVector(side, sg * 0.85).normalize();
          const end = base.clone().addScaledVector(d, tl);
          end.y += rr(-0.04, 0.02);
          brush(base, end, 0.065, true);
        }
      }
    }
  }
  brush(new V(0, TOP - 0.25, 0), new V(0, TOP + 0.1, 0), 0.055, true);
  for (const [k, m] of [["dark", M.needleDark], ["mid", M.needleMid], ["light", M.needleLight]] as const) {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(buckets[k], 3));
    g.computeVertexNormals();
    model.add(new THREE.Mesh(g, m));
  }
  {
    let total = 0;
    woodGeos.forEach((g) => (total += g.attributes.position.count));
    const pos = new Float32Array(total * 3), nor = new Float32Array(total * 3);
    let o = 0;
    woodGeos.forEach((g) => {
      pos.set(g.attributes.position.array, o * 3);
      nor.set(g.attributes.normal.array, o * 3);
      o += g.attributes.position.count;
      g.dispose();
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
    model.add(new THREE.Mesh(g, M.bark));
  }
  {
    const core = new THREE.Mesh(new THREE.ConeGeometry(0.4, TOP - BASE_Y - 0.05, 24, 1, true), M.core);
    core.position.y = BASE_Y - 0.08 + (TOP - BASE_Y - 0.05) / 2;
    model.add(core);
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.05, 1.7, 16), M.bark);
    trunk.position.y = 0.85;
    model.add(trunk);
    const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.17, 0.1, 40), M.stand);
    stand.position.y = 0.05;
    model.add(stand);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.008, 8, 48), M.cap);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.1;
    model.add(rim);
  }

  // ---- string lights ----
  const bulbGeo = new THREE.SphereGeometry(0.008, 12, 8), bulbPos: THREE.Vector3[] = [];
  for (let i = 0; i < 44; i++) {
    const t = i / 43, y = BASE_Y + 0.02 + t * (TOP - BASE_Y - 0.22);
    const phi = t * 5 * Math.PI * 2 + rr(-0.15, 0.15), rad = R(y) * 0.9 + 0.01;
    const b = new THREE.Mesh(bulbGeo, M.bulb);
    b.position.set(Math.cos(phi) * rad, y - R(y) * 0.1 + rr(-0.02, 0.02), Math.sin(phi) * rad);
    model.add(b);
    bulbPos.push(b.position.clone());
  }

  // ---- camera direction / front ----
  const dir = new V(0.57, 0.12, 0.82).normalize();
  const FRONT = Math.atan2(dir.z, dir.x);

  // ---- star ----
  const starGroup = new THREE.Group(), starBulbs: THREE.Mesh[] = [];
  {
    const pts = (ro: number, ri: number) => {
      const a: THREE.Vector2[] = [];
      for (let k = 0; k < 10; k++) {
        const r = k % 2 ? ri : ro, ang = Math.PI / 2 + (k * Math.PI) / 5;
        a.push(new THREE.Vector2(Math.cos(ang) * r, Math.sin(ang) * r));
      }
      return a;
    };
    const shape = new THREE.Shape(pts(0.15, 0.062));
    shape.holes.push(new THREE.Path(pts(0.122, 0.044)));
    const g = new THREE.ExtrudeGeometry(shape, { depth: 0.01, bevelEnabled: true, bevelThickness: 0.003, bevelSize: 0.003, bevelSegments: 2 });
    g.translate(0, 0, -0.005);
    starGroup.add(new THREE.Mesh(g, M.star));
    const mid = pts(0.136, 0.053);
    for (let k = 0; k < 10; k++) {
      const a = mid[k], b = mid[(k + 1) % 10];
      for (const f of [0, 0.5]) {
        const bm = new THREE.Mesh(bulbGeo, M.bulb);
        bm.position.set(a.x + (b.x - a.x) * f, a.y + (b.y - a.y) * f, 0.01);
        starGroup.add(bm);
        starBulbs.push(bm);
      }
    }
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.006, 0.12, 8), M.cap);
    rod.position.y = -0.09;
    starGroup.add(rod);
    starGroup.position.y = TOP + 0.15;
    starGroup.rotation.y = Math.PI / 2 - FRONT;
  }
  model.add(starGroup);

  // ---- gifts ----
  const loopGeo = new THREE.TorusGeometry(0.032, 0.009, 10, 28);
  const gift = (
    w: number, h: number, d: number, paper: THREE.Material, ribbon: THREE.Material,
    x: number, y: number, z: number, ry: number,
  ) => {
    const g = new THREE.Group();
    const box = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), paper);
    box.position.y = h / 2;
    g.add(box);
    const b1 = new THREE.Mesh(new THREE.BoxGeometry(w + 0.004, h + 0.004, 0.028), ribbon);
    b1.position.y = h / 2;
    g.add(b1);
    const b2 = new THREE.Mesh(new THREE.BoxGeometry(0.028, h + 0.005, d + 0.005), ribbon);
    b2.position.y = h / 2;
    g.add(b2);
    const s = Math.min(w, d) / 0.22;
    for (const sg of [-1, 1]) {
      const l = new THREE.Mesh(loopGeo, ribbon);
      l.scale.set(s, s, 0.6 * s);
      l.position.set(sg * 0.028 * s, h + 0.022 * s, 0);
      l.rotation.set(0, sg * 0.5, sg * -0.5);
      g.add(l);
    }
    const knot = new THREE.Mesh(new THREE.SphereGeometry(0.012 * s, 16, 12), ribbon);
    knot.position.y = h + 0.006;
    g.add(knot);
    g.position.set(x, y, z);
    g.rotation.y = ry;
    model.add(g);
  };
  gift(0.36, 0.2, 0.26, M.paperRed, M.ribbonGold, 0.36, 0, 0.42, 0.35);
  gift(0.22, 0.22, 0.22, M.paperGold, M.ribbonRed, -0.38, 0, 0.36, -0.45);
  gift(0.13, 0.11, 0.13, M.paperRed, M.ribbonGold, -0.38, 0.222, 0.36, -0.1);
  gift(0.17, 0.13, 0.21, M.paperGold, M.ribbonRed, 0.02, 0, 0.62, 0.9);
  gift(0.2, 0.3, 0.2, M.paperRed, M.ribbonGold, -0.52, 0, -0.2, 0.2);
  gift(0.4, 0.11, 0.3, M.paperGold, M.ribbonRed, 0.52, 0, -0.28, -0.6);
  gift(0.16, 0.16, 0.16, M.paperRed, M.ribbonGold, 0.58, 0, 0.1, 0.25);
  gift(0.3, 0.22, 0.26, M.paperRed, M.ribbonGold, -0.3, 0, -0.46, 0.5);
  gift(0.14, 0.12, 0.14, M.paperGold, M.ribbonRed, -0.3, 0.222, -0.46, 0.9);
  gift(0.26, 0.18, 0.22, M.paperGold, M.ribbonRed, 0.12, 0, -0.56, -0.3);
  gift(0.34, 0.1, 0.24, M.paperRed, M.ribbonGold, -0.06, 0, -0.84, 0.15);
  gift(0.18, 0.26, 0.18, M.paperRed, M.ribbonGold, 0.38, 0, -0.62, 0.7);

  // ---- clickable ornaments (front-facing) ----
  const sphereGeo = new THREE.SphereGeometry(1, 40, 28);
  const hitGeo = new THREE.SphereGeometry(1, 12, 8);
  const capGeo = new THREE.CylinderGeometry(0.011, 0.012, 0.014, 20), hookGeo = new THREE.TorusGeometry(0.006, 0.0015, 8, 20);
  const rows: [number, number[]][] = [[1.8, [0]], [1.52, [-0.78, 0.78]], [1.22, [-1.0, 0, 1.0]], [0.9, [-1.15, -0.38, 0.38, 1.15]]];
  const baubles: Bauble[] = [];
  let idx = 0;
  for (const [y, offs] of rows)
    for (const o of offs) {
      const isRed = idx % 2 === 0, phi = FRONT + o, rad = R(y) * 0.92 + 0.03;
      const size = (0.05 + 0.022 * (R(y) / 0.64)) * 1.3, k = size / 0.04;
      const pivot = new THREE.Group();
      pivot.position.set(Math.cos(phi) * rad, y - R(y) * 0.12, Math.sin(phi) * rad);
      const hook = new THREE.Mesh(hookGeo, M.cap);
      hook.scale.setScalar(k);
      hook.position.y = -0.006 * k;
      pivot.add(hook);
      const cap = new THREE.Mesh(capGeo, M.cap);
      cap.scale.setScalar(k);
      cap.position.y = -0.017 * k;
      pivot.add(cap);
      const ball = new THREE.Mesh(sphereGeo, isRed ? M.red : M.gold);
      ball.scale.setScalar(size);
      ball.position.y = -0.022 * k - size + 0.004;
      pivot.add(ball);
      // Invisible, possibly enlarged proxy that receives the raycasts, so small
      // phones still get a usable tap target. Sized in `fit()`.
      const hit = new THREE.Mesh(hitGeo, M.hit);
      hit.position.copy(ball.position);
      hit.scale.setScalar(size);
      pivot.add(hit);
      const info: Bauble = { pivot, ball, cap, hit, isRed, index: idx, size, hover: 0, t0: -10 };
      hit.userData.b = info;
      model.add(pivot);
      baubles.push(info);
      idx++;
    }

  // ---- renderer / scene ----
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.12;
  renderer.setClearColor(0, 0);
  const cv = renderer.domElement;
  cv.style.cssText = "display:block;width:100%;height:100%;outline:none;touch-action:pan-y";
  host.appendChild(cv);
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xc9cbe0, 0x2a2422, 0.7));
  const key = new THREE.DirectionalLight(0xfff0dc, 2.6);
  key.position.set(4, 7, 5);
  scene.add(key);
  const fill = new THREE.DirectionalLight(0xa9b6ff, 0.8);
  fill.position.set(-5, 3, -4);
  scene.add(fill);
  for (const y of [0.75, 1.25, 1.7]) {
    const pl = new THREE.PointLight(0xffb45a, 0.6, 1.4, 2);
    pl.position.set(0, y, 0);
    scene.add(pl);
  }
  const pmrem = new THREE.PMREMGenerator(renderer);
  {
    const env = new THREE.Scene();
    env.add(new THREE.Mesh(new THREE.BoxGeometry(20, 20, 20), new THREE.MeshBasicMaterial({ color: 0x3a3438, side: THREE.BackSide })));
    const panel = (c: number, x: number, y: number, z: number, w: number, h: number) => {
      const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide }));
      p.position.set(x, y, z);
      p.lookAt(0, 0, 0);
      env.add(p);
    };
    panel(0xffffff, 5, 6, 5, 6, 3);
    panel(0xffd9a8, -6, 2, 3, 3, 5);
    panel(0x8090c0, 0, 3, -7, 8, 3);
    panel(0xffb060, 0, -6, 0, 4, 4);
    panel(0xfff4e0, 0, 1, 8, 6, 4);
    scene.environment = pmrem.fromScene(env, 0.04).texture;
    scene.environmentIntensity = 0.85;
    disposeTree(env);
  }
  scene.add(model);

  // ---- glow sprites ----
  const glowTex = (() => {
    const c = document.createElement("canvas");
    c.width = c.height = 64;
    const x = c.getContext("2d")!;
    const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, "rgba(255,240,210,1)");
    g.addColorStop(0.18, "rgba(255,200,120,0.7)");
    g.addColorStop(1, "rgba(255,160,60,0)");
    x.fillStyle = g;
    x.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(c);
  })();
  const mkGlow = (pos: THREE.Vector3, size: number, op: number) => {
    const s = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: glowTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: op }),
    );
    s.position.copy(pos);
    s.scale.setScalar(size);
    scene.add(s);
    return s;
  };
  const bulbGlows = bulbPos.map((p) => ({ s: mkGlow(p, 0.075, 0.8), ph: rnd() * 6.28, sp: rr(1.5, 3.5) }));
  starGroup.updateMatrixWorld(true);
  starBulbs.forEach((b) => mkGlow(b.getWorldPosition(new V()), 0.06, 0.9));
  const halo = mkGlow(starGroup.position.clone(), 0.45, 0.2);

  // ---- camera ----
  const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 50);
  const target = new V(0, 1.1, 0);
  let dist = 1;
  const fit = () => {
    const w = host.clientWidth || 1, h = host.clientHeight || 1;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    dist = Math.max(1.45 / Math.tan(HALF_FOV), 0.9 / camera.aspect / Math.tan(HALF_FOV)) * 1.1;
    camera.updateProjectionMatrix();
    const pxPerUnit = h / (2 * dist * Math.tan(HALF_FOV));
    const minR = Math.min(0.15, MIN_TAP_RADIUS_PX / pxPerUnit);
    for (const b of baubles) b.hit.scale.setScalar(Math.max(b.size * 1.1, minR));
  };
  fit();
  const ro = new ResizeObserver(fit);
  ro.observe(host);

  // ---- interaction ----
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), hitTargets = baubles.map((b) => b.hit);
  const hitTest = (e: PointerEvent): Bauble | null => {
    const r = cv.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const h = ray.intersectObjects(hitTargets, false)[0];
    return h ? (h.object.userData.b as Bauble) : null;
  };
  let interactive = true;
  let down: { x: number; y: number } | null = null, hovered: Bauble | null = null;
  let picked: Bauble | null = null, pickT = 0;
  const halves: { m: THREE.Mesh<THREE.BufferGeometry, THREE.MeshPhysicalMaterial>; sgn: number; base: THREE.Vector3; axis: THREE.Vector3 }[] = [];
  const sparks: { s: THREE.Sprite; v: THREE.Vector3 }[] = [];
  let flash: THREE.Sprite | null = null;
  const live = () => interactive && !picked;
  const setHovered = (b: Bauble | null) => {
    if (b === hovered) return;
    hovered = b;
    cv.style.cursor = b ? "pointer" : "default";
  };

  const onPointerDown = (e: PointerEvent) => { down = { x: e.clientX, y: e.clientY }; };
  const onPointerMove = (e: PointerEvent) => { if (live()) setHovered(hitTest(e)); };
  const onPointerLeave = () => setHovered(null);
  const onPointerUp = (e: PointerEvent) => {
    const d = down;
    down = null;
    if (!d || !live()) return;
    if (Math.hypot(e.clientX - d.x, e.clientY - d.y) > 6) return;
    const b = hitTest(e);
    if (b) onOrnamentClick(ORNAMENTS[b.index]);
  };
  cv.addEventListener("pointerdown", onPointerDown);
  cv.addEventListener("pointermove", onPointerMove);
  cv.addEventListener("pointerleave", onPointerLeave);
  window.addEventListener("pointerup", onPointerUp);

  const hemiTop = new THREE.SphereGeometry(1, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2);
  const hemiBot = new THREE.SphereGeometry(1, 32, 16, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2);
  const crack: SantaTreeScene["crack"] = (index, { animate = true } = {}) => {
    const b = baubles[index];
    if (!b || picked) return;
    picked = b;
    pickT = performance.now() / 1000;
    setHovered(null);
    baubles.forEach((o) => { if (o !== b) o.ball.material = o.isRed ? M.redDim : M.goldDim; });
    b.ball.visible = false;
    b.cap.visible = false;
    if (!animate) return;
    b.pivot.updateMatrixWorld(true);
    const wp = b.ball.getWorldPosition(new V());
    for (const [geo, sgn] of [[hemiTop, 1], [hemiBot, -1]] as const) {
      const mat = (b.isRed ? M.red : M.gold).clone();
      mat.transparent = true;
      mat.side = THREE.DoubleSide;
      const m = new THREE.Mesh(geo, mat);
      m.scale.setScalar(b.size);
      m.position.copy(wp);
      scene.add(m);
      halves.push({ m, sgn, base: wp.clone(), axis: new V(Math.cos(FRONT + Math.PI / 2), 0, Math.sin(FRONT + Math.PI / 2)) });
    }
    if (reducedMotion) return;
    for (let i = 0; i < 22; i++) {
      const s = mkGlow(wp, rr(0.03, 0.06), 1);
      const a = rnd() * Math.PI * 2, el = rr(-0.6, 1.1), sp = rr(0.5, 1.1);
      sparks.push({ s, v: new V(Math.cos(a) * Math.cos(el) * sp, Math.sin(el) * sp + 0.3, Math.sin(a) * Math.cos(el) * sp) });
    }
    flash = mkGlow(wp, b.size * 2, 1);
  };

  // ---- loop ----
  let last = performance.now() / 1000;
  const frame = () => {
    const t = performance.now() / 1000, dt = Math.min(0.05, t - last);
    last = t;
    camera.position.copy(target).addScaledVector(dir, dist);
    camera.lookAt(target);
    for (const b of baubles) {
      const active = b === hovered && live();
      b.hover += ((active ? 1 : 0) - b.hover) * 0.2;
      if (!reducedMotion) {
        const sw = Math.exp(-(t - b.t0) * 1.4) * Math.sin((t - b.t0) * 8) * 0.35;
        if (active && t - b.t0 > 1.5) b.t0 = t;
        b.pivot.rotation.z = t - b.t0 < 4 ? sw : 0;
      }
      b.ball.scale.setScalar(b.size * (1 + 0.1 * b.hover));
    }
    if (picked) {
      const e = t - pickT;
      for (const h of halves) {
        const k = Math.min(1, e / 0.7), ease = 1 - Math.pow(1 - k, 3);
        h.m.position.copy(h.base).addScaledVector(UP, h.sgn * ease * 0.09);
        h.m.position.addScaledVector(h.axis, h.sgn * ease * 0.03);
        h.m.rotation.set(0, 0, 0);
        h.m.rotateOnWorldAxis(h.axis, h.sgn * ease * 0.9);
        h.m.material.opacity = Math.max(0, 1 - Math.max(0, e - 0.35) / 0.5);
      }
      for (const s of sparks) {
        s.v.y -= 1.6 * dt;
        s.s.position.addScaledVector(s.v, dt);
        s.s.material.opacity = Math.max(0, 1 - e / 1.1);
      }
      if (flash) {
        flash.scale.setScalar(picked.size * (2 + e * 9));
        flash.material.opacity = Math.max(0, 0.9 - e * 1.4);
      }
    }
    for (const g of bulbGlows) g.s.material.opacity = 0.5 + 0.4 * Math.sin(t * g.sp + g.ph);
    halo.material.opacity = 0.17 + 0.05 * Math.sin(t * 1.3);
    renderer.render(scene, camera);
  };

  // Pause the render loop while the canvas is off-screen.
  const io = new IntersectionObserver(([entry]) => {
    renderer.setAnimationLoop(entry.isIntersecting ? frame : null);
  });
  io.observe(host);
  renderer.setAnimationLoop(frame);

  return {
    setInteractive(v) {
      interactive = v;
      if (!v) setHovered(null);
    },
    crack,
    dispose() {
      renderer.setAnimationLoop(null);
      io.disconnect();
      ro.disconnect();
      cv.removeEventListener("pointerdown", onPointerDown);
      cv.removeEventListener("pointermove", onPointerMove);
      cv.removeEventListener("pointerleave", onPointerLeave);
      window.removeEventListener("pointerup", onPointerUp);
      disposeTree(scene);
      Object.values(M).forEach((m) => m.dispose());
      [sphereGeo, hitGeo, capGeo, hookGeo, bulbGeo, loopGeo, hemiTop, hemiBot].forEach((g) => g.dispose());
      glowTex.dispose();
      scene.environment?.dispose();
      pmrem.dispose();
      renderer.dispose();
      cv.remove();
    },
  };
}

function disposeTree(root: THREE.Object3D) {
  root.traverse((o) => {
    if (o instanceof THREE.Mesh || o instanceof THREE.Sprite) {
      if (!(o instanceof THREE.Sprite)) o.geometry.dispose();
      const mats: THREE.Material[] = Array.isArray(o.material) ? o.material : [o.material];
      mats.forEach((m) => m.dispose());
    }
  });
}
