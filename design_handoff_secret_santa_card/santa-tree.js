// <santa-tree> — the Claude-made 3D Christmas tree, embedded as a clickable picker.
// Fires `santa-pick` on document ({detail:{index,color}}) once, then locks.
(function () {
  if (customElements.get('santa-tree')) return;
  const THREE_URL = 'https://esm.sh/three@0.184.0';

  class SantaTree extends HTMLElement {
    connectedCallback() {
      if (this._init) return; this._init = true;
      this.style.display = 'block'; this.style.position = 'relative'; this.style.width = '100%'; this.style.height = '100%';
      this.style.touchAction = 'pan-y';
      import(THREE_URL).then(T => this._build(T)).catch(e => { console.error('santa-tree: three.js failed to load', e); });
    }
    disconnectedCallback() { if (this._renderer) this._renderer.setAnimationLoop(null); if (this._ro) this._ro.disconnect(); this._init = false; }

    _build(THREE) {
      const V = THREE.Vector3;
      let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
      const rr = (a, b) => a + (b - a) * rnd();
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
      };
      const model = new THREE.Group();
      const TOP = 2.08, BASE_Y = 0.5;
      const R = y => 0.64 * Math.pow(Math.max(0, (TOP - y) / (TOP - BASE_Y)), 0.95);
      const UP = new V(0, 1, 0);

      // ---- foliage ----
      const buckets = { dark: [], mid: [], light: [] };
      const e1 = new V(), e2 = new V(), arb = new V();
      const needle = (arr, p, d, len, w) => {
        const tip = [p.x + d.x * len, p.y + d.y * len, p.z + d.z * len];
        arb.set(Math.abs(d.y) < 0.9 ? 0 : 1, Math.abs(d.y) < 0.9 ? 1 : 0, 0);
        e1.crossVectors(d, arb).normalize(); e2.crossVectors(d, e1);
        const b = [];
        for (let k = 0; k < 3; k++) { const a = k * 2.0944, c = Math.cos(a) * w, s = Math.sin(a) * w;
          b.push([p.x + e1.x * c + e2.x * s, p.y + e1.y * c + e2.y * s, p.z + e1.z * c + e2.z * s]); }
        arr.push(...b[0], ...b[1], ...tip, ...b[1], ...b[2], ...tip, ...b[2], ...b[0], ...tip);
      };
      const brush = (a, b, len, tipLight) => {
        const dir = new V().subVectors(b, a), L = dir.length(); dir.divideScalar(L);
        const u = new V().crossVectors(dir, Math.abs(dir.y) > 0.9 ? new V(1, 0, 0) : UP).normalize();
        const v = new V().crossVectors(dir, u);
        const shade = rnd() < 0.5 ? buckets.dark : buckets.mid;
        const steps = Math.max(2, Math.ceil(L / 0.024));
        const p = new V(), r = new V(), nd = new V();
        for (let s = 0; s <= steps; s++) { const t = s / steps; p.copy(a).addScaledVector(dir, L * t);
          const arr = tipLight && t > 0.72 ? buckets.light : shade, nl = len * (1 - 0.45 * t);
          for (let k = 0; k < 5; k++) { const th = (k / 5) * Math.PI * 2 + s * 0.7 + rnd() * 0.5;
            r.copy(u).multiplyScalar(Math.cos(th)).addScaledVector(v, Math.sin(th));
            nd.copy(r).addScaledVector(dir, 0.6).addScaledVector(UP, 0.2).normalize();
            needle(arr, p, nd, nl * rr(0.8, 1.15), 0.0035); } }
      };
      const woodGeos = [];
      const twig = (a, b, r) => { const d = new V().subVectors(b, a), L = d.length();
        const g = new THREE.CylinderGeometry(r * 0.5, r, L, 5, 1, true); g.translate(0, L / 2, 0);
        g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, d.normalize())); g.translate(a.x, a.y, a.z); woodGeos.push(g.toNonIndexed()); };
      let tierOffset = 0;
      for (let y = BASE_Y; y < TOP - 0.06; y += 0.12) {
        const rad = R(y), n = Math.max(3, Math.round(4 + 9 * rad / 0.64)); tierOffset += 0.9;
        for (let j = 0; j < n; j++) {
          const phi = tierOffset + (j / n) * Math.PI * 2 + rr(-0.25, 0.25);
          const out = new V(Math.cos(phi), 0, Math.sin(phi)), side = new V(-out.z, 0, out.x);
          const yy = y + rr(-0.04, 0.04), L = rad * rr(0.92, 1.08) + 0.04;
          const pt = (f, dy) => new V(out.x * (0.02 + L * f), yy + dy, out.z * (0.02 + L * f));
          const pts = [pt(0, 0), pt(0.4, -L * 0.13), pt(0.75, -L * 0.2), pt(1, -L * 0.15)];
          for (let i = 0; i < 3; i++) { brush(pts[i], pts[i + 1], 0.075, i === 2); twig(pts[i], pts[i + 1], 0.012 * (1 - i * 0.25)); }
          for (const t of [0.3, 0.5, 0.68, 0.85]) { if (L * (1 - t) < 0.05) continue;
            const seg = t < 0.4 ? 0 : t < 0.75 ? 1 : 2;
            const base = new V().lerpVectors(pts[seg], pts[seg + 1], (t - [0, 0.4, 0.75][seg]) / [0.4, 0.35, 0.25][seg]);
            for (const sg of [-1, 1]) { const tl = L * 0.4 * (1 - t * 0.6) * rr(0.8, 1.1);
              const d = new V().addScaledVector(out, 0.55).addScaledVector(side, sg * 0.85).normalize();
              const end = base.clone().addScaledVector(d, tl); end.y += rr(-0.04, 0.02); brush(base, end, 0.065, true); } }
        }
      }
      brush(new V(0, TOP - 0.25, 0), new V(0, TOP + 0.1, 0), 0.055, true);
      for (const [k, m] of [['dark', M.needleDark], ['mid', M.needleMid], ['light', M.needleLight]]) {
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(buckets[k], 3)); g.computeVertexNormals();
        model.add(new THREE.Mesh(g, m)); }
      { let total = 0; woodGeos.forEach(g => total += g.attributes.position.count);
        const pos = new Float32Array(total * 3), nor = new Float32Array(total * 3); let o = 0;
        woodGeos.forEach(g => { pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3); o += g.attributes.position.count; });
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
        model.add(new THREE.Mesh(g, M.bark)); }
      { const core = new THREE.Mesh(new THREE.ConeGeometry(0.4, TOP - BASE_Y - 0.05, 24, 1, true), M.core); core.position.y = BASE_Y - 0.08 + (TOP - BASE_Y - 0.05) / 2; model.add(core);
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.05, 1.7, 16), M.bark); trunk.position.y = 0.85; model.add(trunk);
        const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.17, 0.1, 40), M.stand); stand.position.y = 0.05; model.add(stand);
        const rim = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.008, 8, 48), M.cap); rim.rotation.x = Math.PI / 2; rim.position.y = 0.1; model.add(rim); }

      // ---- string lights ----
      const bulbGeo = new THREE.SphereGeometry(0.008, 12, 8), bulbPos = [];
      for (let i = 0; i < 44; i++) { const t = i / 43, y = BASE_Y + 0.02 + t * (TOP - BASE_Y - 0.22);
        const phi = t * 5 * Math.PI * 2 + rr(-0.15, 0.15), rad = R(y) * 0.9 + 0.01;
        const b = new THREE.Mesh(bulbGeo, M.bulb); b.position.set(Math.cos(phi) * rad, y - R(y) * 0.1 + rr(-0.02, 0.02), Math.sin(phi) * rad);
        model.add(b); bulbPos.push(b.position.clone()); }

      // ---- camera direction / front ----
      const dir = new V(0.57, 0.12, 0.82).normalize();
      const FRONT = Math.atan2(dir.z, dir.x);

      // ---- star ----
      const starGroup = new THREE.Group(), starBulbs = [];
      { const pts = (ro, ri) => { const a = []; for (let k = 0; k < 10; k++) { const r = k % 2 ? ri : ro, ang = Math.PI / 2 + k * Math.PI / 5; a.push(new THREE.Vector2(Math.cos(ang) * r, Math.sin(ang) * r)); } return a; };
        const shape = new THREE.Shape(pts(0.15, 0.062)); shape.holes.push(new THREE.Path(pts(0.122, 0.044)));
        const g = new THREE.ExtrudeGeometry(shape, { depth: 0.01, bevelEnabled: true, bevelThickness: 0.003, bevelSize: 0.003, bevelSegments: 2 }); g.translate(0, 0, -0.005);
        starGroup.add(new THREE.Mesh(g, M.star)); const mid = pts(0.136, 0.053);
        for (let k = 0; k < 10; k++) { const a = mid[k], b = mid[(k + 1) % 10];
          for (const f of [0, 0.5]) { const bm = new THREE.Mesh(bulbGeo, M.bulb); bm.position.set(a.x + (b.x - a.x) * f, a.y + (b.y - a.y) * f, 0.01); starGroup.add(bm); starBulbs.push(bm); } }
        const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.006, 0.12, 8), M.cap); rod.position.y = -0.09; starGroup.add(rod);
        starGroup.position.y = TOP + 0.15; starGroup.rotation.y = Math.PI / 2 - FRONT; }
      model.add(starGroup);

      // ---- gifts ----
      const loopGeo = new THREE.TorusGeometry(0.032, 0.009, 10, 28);
      const gift = (w, h, d, paper, ribbon, x, y, z, ry) => { const g = new THREE.Group();
        const box = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), paper); box.position.y = h / 2; g.add(box);
        const b1 = new THREE.Mesh(new THREE.BoxGeometry(w + 0.004, h + 0.004, 0.028), ribbon); b1.position.y = h / 2; g.add(b1);
        const b2 = new THREE.Mesh(new THREE.BoxGeometry(0.028, h + 0.005, d + 0.005), ribbon); b2.position.y = h / 2; g.add(b2);
        const s = Math.min(w, d) / 0.22;
        for (const sg of [-1, 1]) { const l = new THREE.Mesh(loopGeo, ribbon); l.scale.set(s, s, 0.6 * s); l.position.set(sg * 0.028 * s, h + 0.022 * s, 0); l.rotation.set(0, sg * 0.5, sg * -0.5); g.add(l); }
        const knot = new THREE.Mesh(new THREE.SphereGeometry(0.012 * s, 16, 12), ribbon); knot.position.y = h + 0.006; g.add(knot);
        g.position.set(x, y, z); g.rotation.y = ry; model.add(g); };
      gift(0.36, 0.2, 0.26, M.paperRed, M.ribbonGold, 0.36, 0, 0.42, 0.35); gift(0.22, 0.22, 0.22, M.paperGold, M.ribbonRed, -0.38, 0, 0.36, -0.45);
      gift(0.13, 0.11, 0.13, M.paperRed, M.ribbonGold, -0.38, 0.222, 0.36, -0.1); gift(0.17, 0.13, 0.21, M.paperGold, M.ribbonRed, 0.02, 0, 0.62, 0.9);
      gift(0.2, 0.3, 0.2, M.paperRed, M.ribbonGold, -0.52, 0, -0.2, 0.2); gift(0.4, 0.11, 0.3, M.paperGold, M.ribbonRed, 0.52, 0, -0.28, -0.6);
      gift(0.16, 0.16, 0.16, M.paperRed, M.ribbonGold, 0.58, 0, 0.1, 0.25); gift(0.3, 0.22, 0.26, M.paperRed, M.ribbonGold, -0.3, 0, -0.46, 0.5);
      gift(0.14, 0.12, 0.14, M.paperGold, M.ribbonRed, -0.3, 0.222, -0.46, 0.9); gift(0.26, 0.18, 0.22, M.paperGold, M.ribbonRed, 0.12, 0, -0.56, -0.3);
      gift(0.34, 0.1, 0.24, M.paperRed, M.ribbonGold, -0.06, 0, -0.84, 0.15); gift(0.18, 0.26, 0.18, M.paperRed, M.ribbonGold, 0.38, 0, -0.62, 0.7);

      // ---- clickable ornaments (front-facing) ----
      const sphereGeo = new THREE.SphereGeometry(1, 40, 28);
      const capGeo = new THREE.CylinderGeometry(0.011, 0.012, 0.014, 20), hookGeo = new THREE.TorusGeometry(0.006, 0.0015, 8, 20);
      const rows = [[1.80, [0]], [1.52, [-0.78, 0.78]], [1.22, [-1.0, 0, 1.0]], [0.90, [-1.15, -0.38, 0.38, 1.15]]];
      const baubles = []; let idx = 0;
      for (const [y, offs] of rows) for (const o of offs) {
        const isRed = idx % 2 === 0, phi = FRONT + o, rad = R(y) * 0.92 + 0.03;
        const size = (0.05 + 0.022 * (R(y) / 0.64)) * 1.3, k = size / 0.04;
        const pivot = new THREE.Group(); pivot.position.set(Math.cos(phi) * rad, y - R(y) * 0.12, Math.sin(phi) * rad);
        const hook = new THREE.Mesh(hookGeo, M.cap); hook.scale.setScalar(k); hook.position.y = -0.006 * k; pivot.add(hook);
        const cap = new THREE.Mesh(capGeo, M.cap); cap.scale.setScalar(k); cap.position.y = -0.017 * k; pivot.add(cap);
        const ball = new THREE.Mesh(sphereGeo, isRed ? M.red : M.gold); ball.scale.setScalar(size); ball.position.y = -0.022 * k - size + 0.004; pivot.add(ball);
        const info = { pivot, ball, cap, hook, isRed, index: idx, size, hover: 0, t0: -10 };
        ball.userData.b = info; model.add(pivot); baubles.push(info); idx++;
      }

      // ---- renderer / scene ----
      const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1.12; renderer.setClearColor(0, 0);
      const cv = renderer.domElement; cv.style.cssText = 'display:block;width:100%;height:100%;outline:none';
      this.appendChild(cv); this._renderer = renderer;
      const scene = new THREE.Scene();
      scene.add(new THREE.HemisphereLight(0xc9cbe0, 0x2a2422, 0.7));
      const key = new THREE.DirectionalLight(0xfff0dc, 2.6); key.position.set(4, 7, 5); scene.add(key);
      const fill = new THREE.DirectionalLight(0xa9b6ff, 0.8); fill.position.set(-5, 3, -4); scene.add(fill);
      for (const y of [0.75, 1.25, 1.7]) { const pl = new THREE.PointLight(0xffb45a, 0.6, 1.4, 2); pl.position.set(0, y, 0); scene.add(pl); }
      { const env = new THREE.Scene();
        env.add(new THREE.Mesh(new THREE.BoxGeometry(20, 20, 20), new THREE.MeshBasicMaterial({ color: 0x3a3438, side: THREE.BackSide })));
        const panel = (c, x, y, z, w, h) => { const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide })); p.position.set(x, y, z); p.lookAt(0, 0, 0); env.add(p); };
        panel(0xffffff, 5, 6, 5, 6, 3); panel(0xffd9a8, -6, 2, 3, 3, 5); panel(0x8090c0, 0, 3, -7, 8, 3); panel(0xffb060, 0, -6, 0, 4, 4); panel(0xfff4e0, 0, 1, 8, 6, 4);
        scene.environment = new THREE.PMREMGenerator(renderer).fromScene(env, 0.04).texture; scene.environmentIntensity = 0.85; }
      scene.add(model);

      // ---- glow sprites ----
      const glowTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
        const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,240,210,1)'); g.addColorStop(0.18, 'rgba(255,200,120,0.7)'); g.addColorStop(1, 'rgba(255,160,60,0)');
        x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
      const mkGlow = (pos, size, op) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: op }));
        s.position.copy(pos); s.scale.setScalar(size); scene.add(s); return s; };
      const bulbGlows = bulbPos.map(p => ({ s: mkGlow(p, 0.075, 0.8), ph: rnd() * 6.28, sp: rr(1.5, 3.5) }));
      starGroup.updateMatrixWorld(true);
      starBulbs.forEach(b => mkGlow(b.getWorldPosition(new V()), 0.06, 0.9));
      const halo = mkGlow(starGroup.position.clone(), 0.45, 0.2);

      // ---- camera ----
      const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 50);
      const target = new V(0, 1.1, 0);
      const fit = () => { const w = this.clientWidth || 1, h = this.clientHeight || 1; renderer.setSize(w, h, false);
        camera.aspect = w / h; const dist = Math.max(1.45 / Math.tan(14 * Math.PI / 180), (0.9 / camera.aspect) / Math.tan(14 * Math.PI / 180)) * 1.1;
        this._dist = dist; camera.updateProjectionMatrix(); };
      fit(); this._ro = new ResizeObserver(fit); this._ro.observe(this);

      // ---- interaction ----
      const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), picks = baubles.map(b => b.ball);
      const hit = e => { const r = cv.getBoundingClientRect(); ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
        ray.setFromCamera(ndc, camera); const h = ray.intersectObjects(picks, false)[0]; return h ? h.object.userData.b : null; };
      let down = null, hovered = null, picked = null, pickT = 0;
      const halves = [], sparks = [];
      cv.addEventListener('pointerdown', e => { down = { x: e.clientX, y: e.clientY }; });
      cv.addEventListener('pointermove', e => {
        if (picked) return; const b = hit(e); if (b !== hovered) { hovered = b; cv.style.cursor = b ? 'pointer' : 'default'; } });
      cv.addEventListener('pointerleave', () => { hovered = null; });
      window.addEventListener('pointerup', e => {
        const d = down; down = null; if (!d || picked) return;
        if (Math.hypot(e.clientX - d.x, e.clientY - d.y) > 6) return;
        const b = hit(e); if (b) this._pick(b);
      });
      const hemiTop = new THREE.SphereGeometry(1, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2);
      const hemiBot = new THREE.SphereGeometry(1, 32, 16, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2);
      this._pick = b => {
        picked = b; pickT = performance.now() / 1000; cv.style.cursor = 'default';
        baubles.forEach(o => { if (o !== b) o.ball.material = o.isRed ? M.redDim : M.goldDim; });
        b.ball.visible = false; b.cap.visible = false;
        const wp = b.ball.getWorldPosition(new V());
        for (const [geo, sgn] of [[hemiTop, 1], [hemiBot, -1]]) {
          const mat = (b.isRed ? M.red : M.gold).clone(); mat.transparent = true; mat.side = THREE.DoubleSide;
          const m = new THREE.Mesh(geo, mat); m.scale.setScalar(b.size); m.position.copy(wp); scene.add(m);
          halves.push({ m, sgn, base: wp.clone(), axis: new V(Math.cos(FRONT + Math.PI / 2), 0, Math.sin(FRONT + Math.PI / 2)) });
        }
        for (let i = 0; i < 22; i++) { const s = mkGlow(wp, rr(0.03, 0.06), 1);
          const a = rnd() * Math.PI * 2, el = rr(-0.6, 1.1), sp = rr(0.5, 1.1);
          sparks.push({ s, v: new V(Math.cos(a) * Math.cos(el) * sp, Math.sin(el) * sp + 0.3, Math.sin(a) * Math.cos(el) * sp) }); }
        this._flash = mkGlow(wp, b.size * 2, 1);
        document.dispatchEvent(new CustomEvent('santa-pick', { detail: { index: b.index, color: b.isRed ? 'red' : 'gold' } }));
      };

      // ---- loop ----
      let last = performance.now() / 1000;
      renderer.setAnimationLoop(() => {
        const t = performance.now() / 1000, dt = Math.min(0.05, t - last); last = t;
        camera.position.copy(target).addScaledVector(dir, this._dist); camera.lookAt(target);
        for (const b of baubles) {
          b.hover += ((b === hovered && !picked ? 1 : 0) - b.hover) * 0.2;
          const sw = Math.exp(-(t - b.t0) * 1.4) * Math.sin((t - b.t0) * 8) * 0.35;
          if (b === hovered && !picked && t - b.t0 > 1.5) b.t0 = t;
          b.pivot.rotation.z = t - b.t0 < 4 ? sw : 0;
          b.ball.scale.setScalar(b.size * (1 + 0.1 * b.hover));
        }
        if (picked) { const e = t - pickT;
          for (const h of halves) { const k = Math.min(1, e / 0.7), ease = 1 - Math.pow(1 - k, 3);
            h.m.position.copy(h.base).addScaledVector(UP, h.sgn * ease * 0.09);
            h.m.position.addScaledVector(h.axis, h.sgn * ease * 0.03);
            h.m.rotation.set(0, 0, 0); h.m.rotateOnWorldAxis(h.axis, h.sgn * ease * 0.9);
            h.m.material.opacity = Math.max(0, 1 - Math.max(0, e - 0.35) / 0.5); }
          for (const s of sparks) { s.v.y -= 1.6 * dt; s.s.position.addScaledVector(s.v, dt); s.s.material.opacity = Math.max(0, 1 - e / 1.1); }
          if (this._flash) { this._flash.scale.setScalar(picked.size * (2 + e * 9)); this._flash.material.opacity = Math.max(0, 0.9 - e * 1.4); }
        }
        for (const g of bulbGlows) g.s.material.opacity = 0.5 + 0.4 * Math.sin(t * g.sp + g.ph);
        halo.material.opacity = 0.17 + 0.05 * Math.sin(t * 1.3);
        renderer.render(scene, camera);
      });
      this.dispatchEvent(new CustomEvent('ready'));
      this.setAttribute('data-ready', '');
    }
  }
  customElements.define('santa-tree', SantaTree);
})();
