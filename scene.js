/* Scene: topographic 3D mountains, camps, climber. Exposes window.MT */
(function () {
  const THREE = window.THREE;
  const TAU = Math.PI * 2;

  const FAM = {
    L: { c: '#ffd166', n: 'Light & adventure' },
    F: { c: '#5eead4', n: 'Sci-fi, fantasy, dystopia' },
    G: { c: '#ff7aa2', n: 'Gothic & romance' },
    C: { c: '#a78bfa', n: 'Classic & historical' },
    M: { c: '#fb923c', n: 'Modern & literary' },
    S: { c: '#bef264', n: 'Satire & comedy' },
    T: { c: '#e5e7eb', n: 'Thought & non-fiction' }
  };
  function famOf(g) {
    if (/Gothic|Romance/.test(g)) return 'G';
    if (/Satire|Comic/.test(g)) return 'S';
    if (/Kids|Adventure|Coming/.test(g)) return 'L';
    if (/Sci-Fi|Fantasy|Dystopian/.test(g)) return 'F';
    if (/Philosoph|Non-Fiction|Essays|Criticism|Theory|Mathematics|Mahabharata/.test(g)) return 'T';
    if (/Literary|Modernist|Magical|Postcolonial|Crime|Thriller/.test(g)) return 'M';
    return 'C';
  }
  const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

  function buildItems(kind) {
    let items;
    {
      items = window.BOOKS_RAW.map((r) => {
        const f = famOf(r[2]);
        return {
          title: r[0], sub: r[1], genre: r[2], score: r[3], why: r[4], fam: f,
          color: FAM[f].c, famName: FAM[f].n, shape: 'flag',
          def: /Catch-22|Phantom Freighter/.test(r[0]) ? 'reading' : 'todo'
        };
      });
      items.sort((a, b) => a.score - b.score || a.title.localeCompare(b.title));
    }
    const n = items.length;
    items.forEach((it, i) => {
      it.idx = i; it.n = n; it.t = i / (n - 1);
      it.elev = Math.round(200 + it.t * 4800);
      it.key = kind + ':' + slug(it.title);
    });
    return items;
  }

  /* ---------- noise ---------- */
  function makeNoise(seed) {
    let s = seed >>> 0;
    const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
    const v = new Float32Array(256); for (let i = 0; i < 256; i++) v[i] = rnd();
    const p = new Uint8Array(512); const a = [...Array(256).keys()];
    for (let i = 255; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    for (let i = 0; i < 512; i++) p[i] = a[i & 255];
    const sm = (t) => t * t * (3 - 2 * t);
    function n2(x, y) {
      const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
      const X = xi & 255, Y = yi & 255;
      const a0 = v[p[p[X] + Y]], b0 = v[p[p[X + 1] + Y]], c0 = v[p[p[X] + Y + 1]], d0 = v[p[p[X + 1] + Y + 1]];
      const u = sm(xf), w = sm(yf);
      return a0 + (b0 - a0) * u + (c0 - a0) * w + (a0 - b0 - c0 + d0) * u * w;
    }
    return (x, y) => n2(x, y) * 0.5 + n2(x * 2.1, y * 2.1) * 0.25 + n2(x * 4.3, y * 4.3) * 0.125 + n2(x * 8.7, y * 8.7) * 0.0625;
  }

  /* ---------- text sprite ---------- */
  function textSprite(text, color, size) {
    const c = document.createElement('canvas'); c.width = 256; c.height = 64;
    const g = c.getContext('2d'); g.font = '600 30px "IBM Plex Mono", monospace';
    g.fillStyle = color; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 128, 32);
    const tex = new THREE.CanvasTexture(c);
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, opacity: 0.85 }));
    sp.scale.set(size * 4, size, 1); sp.renderOrder = 5; return sp;
  }

  /* ---------- Mountain ---------- */
  const CAMP_SCALE = 1.8, LANE = 2.4, TRAIL_TO_CAMP = 1.6 * CAMP_SCALE, TENT_Z = -1.2 * CAMP_SCALE;
  const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

  class Mountain {
    constructor(kind, cfg) {
      this.kind = kind; this.cfg = cfg;
      this.items = buildItems(kind);
      this.status = {};
      this.group = new THREE.Group();
      this.R = cfg.R; this.H = cfg.H; this.u = cfg.R / 60;
      this.noise = makeNoise(cfg.seed);
      this.buildRouteTable();
      this.buildTerrain();
      this.buildAnnotations();
      this.buildPath();
      this.buildCamps();
      this.buildClimber();
      this.buildNext();
      this.flags = [];
      this.climbT = 0; this.targetT = 0; this.walking = false; this.moving = false; this.phase = 0;
      this.mode = 'inside'; this.tentU = 1; this.crouch = 0; this.curCamp = 0; this.inited = false; this.facing = 0;
    }

    /* ----- route: constant arc-length spiral, so camps are evenly spaced all the way up ----- */
    buildRouteTable() {
      const R = this.R, C = this.cfg, K = 2400, r0 = 0.9 * R, r1 = 0.12 * R, dr = r1 - r0, total = C.turns * TAU;
      const thetaFor = (L) => { let th = 0; for (let i = 0; i < K; i++) { const u = (i + 0.5) / K, r = r0 + dr * u; th += Math.sqrt(Math.max(0, L * L - dr * dr)) / r / K; } return th; };
      let L = Math.abs(dr) * 1.5;
      for (let it = 0; it < 12; it++) L *= total / thetaFor(L);
      this.pathLen = L;
      const tab = new Float32Array((K + 1) * 2); let th = C.a0;
      for (let i = 0; i <= K; i++) {
        const u = i / K, r = r0 + dr * u; tab[i * 2] = Math.cos(th) * r; tab[i * 2 + 1] = Math.sin(th) * r;
        th += Math.sqrt(Math.max(0, L * L - dr * dr)) / r / K;
      }
      this.rt = tab; this.rK = K;
    }
    pathXZ(t) {
      const K = this.rK, f = Math.max(0, Math.min(1, t)) * K, i = Math.min(K - 1, Math.floor(f)), k = f - i, a = this.rt;
      return [a[i * 2] + (a[i * 2 + 2] - a[i * 2]) * k, a[i * 2 + 1] + (a[i * 2 + 3] - a[i * 2 + 1]) * k];
    }
    // unit vector pointing downhill-outward from the trail (the side the tents face), and the trail direction
    frame(t) {
      const a = this.pathXZ(Math.max(0, t - 0.002)), b = this.pathXZ(Math.min(1, t + 0.002)); let dx = b[0] - a[0], dz = b[1] - a[1]; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
      return { dx, dz, sx: dz, sz: -dx };
    }

    /* ----- terrain: eroded heightfield with flat benches for the trail and terraces for the camps ----- */
    rawHeight(x, z) {
      const R = 60, H = this.H, C = this.cfg, nz = this.noise, k = 60 / this.R;
      x *= k; z *= k;
      const wx = x + (nz(x * 0.028 + 11, z * 0.028 + 5) - 0.5) * 22, wz = z + (nz(x * 0.028 + 3, z * 0.028 + 17) - 0.5) * 22;
      const d = Math.hypot(wx, wz) / R;
      if (d >= 1.04) return 0;
      const ang = Math.atan2(wz, wx);
      const ridge = 1 + C.ridge * Math.sin(ang * C.lobes + C.phase) * (1 - d) + 0.08 * Math.sin(ang * (C.lobes * 2 + 1) + C.phase * 2) * (1 - d);
      const base = Math.max(0, 1 - d * ridge);
      let h = H * Math.pow(base, 1.12);
      h += H * 0.09 * Math.exp(-Math.pow(d * 6.5, 2));
      const sh = Math.min(1, base * 2.4);
      h += (nz(x * 0.045 + 40, z * 0.045 + 40) - 0.5) * H * 0.18 * sh;
      const rg = 1 - Math.abs(2 * nz(x * 0.07 + 80, z * 0.07 + 80) - 1);
      h += rg * rg * H * 0.085 * sh * (0.4 + base);
      const rg2 = 1 - Math.abs(2 * nz(x * 0.16 + 5, z * 0.16 + 9) - 1);
      h += rg2 * rg2 * H * 0.03 * sh * (0.3 + base);                                   // finer crags
      const gl = Math.abs(Math.sin(ang * C.lobes * 1.5 + nz(x * 0.05, z * 0.05) * 3.2));
      h -= (1 - gl) * (1 - gl) * H * 0.055 * sh * (1 - base * 0.4);
      h += (nz(x * 0.32 + 120, z * 0.32 + 60) - 0.5) * H * 0.018 * sh;                  // rock grain
      return Math.max(0, h);
    }
    height(x, z) {
      const hf = this.hf, N = this.N, S = this.S, dx = this.dx;
      let fx = (x + S) / dx, fz = (z + S) / dx;
      if (fx < 0 || fz < 0 || fx >= N - 1 || fz >= N - 1) return 0;
      const i = Math.floor(fx), j = Math.floor(fz); fx -= i; fz -= j;
      const a = hf[j * N + i], b = hf[j * N + i + 1], c = hf[(j + 1) * N + i], d = hf[(j + 1) * N + i + 1];
      return a + (b - a) * fx + (c - a) * fz + (a - b - c + d) * fx * fz;
    }

    buildTerrain() {
      const N = 290, S = this.R * 1.12, dx = (2 * S) / (N - 1), R = this.R, H = this.H;
      this.N = N; this.S = S; this.dx = dx;
      const hf = new Float32Array(N * N);
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) hf[j * N + i] = this.rawHeight(-S + i * dx, -S + j * dx);
      this.hf = hf;

      // thermal erosion: crags shed scree down to a stable angle, which softens the noise into real talus slopes
      const talus = Math.tan(0.7) * dx, tmp = new Float32Array(N * N);
      for (let it = 0; it < 24; it++) {
        tmp.set(hf);
        for (let j = 1; j < N - 1; j++) for (let i = 1; i < N - 1; i++) {
          const k = j * N + i, h = hf[k]; let moved = 0;
          const nb = [k - 1, k + 1, k - N, k + N];
          for (let q = 0; q < 4; q++) { const df = h - hf[nb[q]]; if (df > talus) { const m = 0.22 * (df - talus); tmp[nb[q]] += m; moved += m; } }
          tmp[k] -= moved;
        }
        hf.set(tmp);
      }

      // benches: the trail is cut into the slope, every camp gets a nearly flat terrace
      const raw = Float32Array.from(hf), best = new Float32Array(N * N), target = new Float32Array(N * N);
      const sample = (x, z) => { const t0 = this.height; this.hf = raw; const v = Mountain.prototype.height.call(this, x, z); this.hf = hf; return v; };
      const stamp = (cx, cz, h, rFlat, rBlend) => {
        const i0 = Math.max(0, Math.floor((cx - rBlend + S) / dx)), i1 = Math.min(N - 1, Math.ceil((cx + rBlend + S) / dx));
        const j0 = Math.max(0, Math.floor((cz - rBlend + S) / dx)), j1 = Math.min(N - 1, Math.ceil((cz + rBlend + S) / dx));
        for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
          const d = Math.hypot(-S + i * dx - cx, -S + j * dx - cz); if (d >= rBlend) continue;
          const w = d <= rFlat ? 1 : smooth(0, 1, (rBlend - d) / (rBlend - rFlat)), k = j * N + i;
          if (w > best[k]) { best[k] = w; target[k] = h; }
        }
      };
      const nTrail = Math.ceil(this.pathLen / (dx * 0.8)), prof = new Float32Array(nTrail + 1);
      for (let q = 0; q <= nTrail; q++) { const [px, pz] = this.pathXZ(q / nTrail); prof[q] = sample(px, pz); }
      // a walkable grade: smooth the trail's height profile so it rides over gullies and spurs instead of following every crag
      const hw = 22, pr2 = new Float32Array(nTrail + 1);
      for (let pass = 0; pass < 4; pass++) {
        for (let q = 0; q <= nTrail; q++) { let sum = 0, n = 0; for (let o = -hw; o <= hw; o++) { const qq = Math.max(0, Math.min(nTrail, q + o)); sum += prof[qq]; n++; } pr2[q] = sum / n; }
        prof.set(pr2);
      }
      const profAt = (t) => { const f = Math.max(0, Math.min(1, t)) * nTrail, i = Math.min(nTrail - 1, Math.floor(f)); return prof[i] + (prof[i + 1] - prof[i]) * (f - i); };
      for (let q = 0; q <= nTrail; q++) { const [px, pz] = this.pathXZ(q / nTrail); stamp(px, pz, prof[q], 1.5, 6.5); }
      this.items.forEach((it) => {
        const [px, pz] = this.pathXZ(it.t), f = this.frame(it.t), station = it.idx % 10 === 0 || it.idx === it.n - 1;
        const cx = px - f.sx * TRAIL_TO_CAMP, cz = pz - f.sz * TRAIL_TO_CAMP, h = profAt(it.t);
        it.terrace = { x: cx, z: cz, h };
        stamp(cx, cz, h, station ? 10 : 4.8, station ? 15 : 9.5);
      });
      for (let k = 0; k < N * N; k++) if (best[k] > 0) hf[k] += (target[k] - hf[k]) * best[k];
      for (let it = 0; it < 4; it++) {                                                     // knock the creases out of the blend zones
        tmp.set(hf);
        for (let j = 1; j < N - 1; j++) for (let i = 1; i < N - 1; i++) { const k = j * N + i; if (best[k] > 0 && best[k] < 1) hf[k] = (tmp[k] * 2 + tmp[k - 1] + tmp[k + 1] + tmp[k - N] + tmp[k + N]) / 6; }
      }

      /* mesh, lit, with rock / forest / meadow / snow colouring */
      const pos = new Float32Array(N * N * 3), col = new Float32Array(N * N * 3);
      const lo = new THREE.Color(this.cfg.low), hi = new THREE.Color(this.cfg.high), tmp2 = new THREE.Color();
      const snowC = new THREE.Color('#e8f4ff'), forest = new THREE.Color('#0f5560'), rock = new THREE.Color('#36587f');
      const light = new THREE.Vector3(-0.55, 0.62, -0.55).normalize();
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
        const k = j * N + i, x = -S + i * dx, z = -S + j * dx, h = hf[k];
        pos[k * 3] = x; pos[k * 3 + 1] = h; pos[k * 3 + 2] = z;
        const hl = hf[j * N + Math.max(0, i - 1)], hr = hf[j * N + Math.min(N - 1, i + 1)], hu = hf[Math.max(0, j - 1) * N + i], hd = hf[Math.min(N - 1, j + 1) * N + i];
        const gx = (hl - hr) / (2 * dx), gz = (hu - hd) / (2 * dx), len = Math.hypot(gx, 1, gz);
        const lam = Math.max(0, (gx * light.x + light.y + gz * light.z) / len), slope = Math.min(1, Math.hypot(gx, gz) / 1.6), f = h / H;
        tmp2.copy(lo).lerp(hi, Math.min(1, f));
        if (f < 0.24) tmp2.lerp(forest, 0.5 * (1 - f / 0.24));
        tmp2.lerp(rock, slope * 0.35);
        tmp2.lerp(snowC, Math.max(0, Math.min(1, (f - 0.62) / 0.2)) * (1 - slope * 0.7) * 0.85);
        tmp2.multiplyScalar(0.55 + 0.75 * lam);
        col[k * 3] = tmp2.r; col[k * 3 + 1] = tmp2.g; col[k * 3 + 2] = tmp2.b;
      }
      const idx = new Uint32Array((N - 1) * (N - 1) * 6); let q = 0;
      for (let j = 0; j < N - 1; j++) for (let i = 0; i < N - 1; i++) { const a = j * N + i, b = a + 1, cc = a + N, d = cc + 1; idx[q++] = a; idx[q++] = cc; idx[q++] = b; idx[q++] = b; idx[q++] = cc; idx[q++] = d; }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.setIndex(new THREE.BufferAttribute(idx, 1));
      const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }));
      this.group.add(mesh); this.mesh = mesh;

      // surrounding ground so the foothills run out to the horizon
      const ground = new THREE.Mesh(new THREE.CircleGeometry(R * 12, 64).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#0b2e52' }));
      ground.position.y = -0.06; this.group.add(ground); this.ground = ground;

      // contour lines by marching squares
      const step = H / 56, minor = [], major = [], labelAt = {};
      const at = (i, j) => hf[j * N + i], lift = 0.14;
      for (let lv = 1; lv * step < H; lv++) {
        const L = lv * step, out = lv % 4 === 0 ? major : minor;
        for (let j = 0; j < N - 1; j++) for (let i = 0; i < N - 1; i++) {
          const a = at(i, j), b = at(i + 1, j), cq = at(i + 1, j + 1), d = at(i, j + 1);
          if ((a > L) === (b > L) && (b > L) === (cq > L) && (cq > L) === (d > L)) continue;
          const m = (a > L ? 1 : 0) | (b > L ? 2 : 0) | (cq > L ? 4 : 0) | (d > L ? 8 : 0);
          const x0 = -S + i * dx, z0 = -S + j * dx;
          const E = [
            () => [x0 + dx * ((L - a) / (b - a)), z0],
            () => [x0 + dx, z0 + dx * ((L - b) / (cq - b))],
            () => [x0 + dx * ((L - d) / (cq - d)), z0 + dx],
            () => [x0, z0 + dx * ((L - a) / (d - a))]
          ];
          const T = { 1: [[3, 0]], 2: [[0, 1]], 3: [[3, 1]], 4: [[1, 2]], 5: [[3, 0], [1, 2]], 6: [[0, 2]], 7: [[3, 2]],
            8: [[2, 3]], 9: [[0, 2]], 10: [[0, 1], [2, 3]], 11: [[1, 2]], 12: [[1, 3]], 13: [[0, 1]], 14: [[3, 0]] };
          for (const [e1, e2] of T[m]) {
            const p = E[e1](), r = E[e2]();
            out.push(p[0], L + lift, p[1], r[0], L + lift, r[1]);
            if (lv % 4 === 0) { const mx = (p[0] + r[0]) / 2, mz = (p[1] + r[1]) / 2, da = Math.abs(Math.atan2(mz, mx) - 1.15); const cur = labelAt[lv]; if (!cur || da < cur.da) labelAt[lv] = { da, x: mx, z: mz, L }; }
          }
        }
      }
      const mk = (arr, color, op) => {
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(arr, 3));
        const l = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color, transparent: true, opacity: op }));
        this.group.add(l); return l;
      };
      Object.values(labelAt).forEach((p) => { const sp = textSprite(Math.round(200 + (4800 * p.L) / H).toLocaleString(), '#ffffff', 1.7 * this.u); sp.position.set(p.x, p.L + 0.8 * this.u, p.z); sp.material.opacity = 0.9; this.group.add(sp); });
      this.minor = mk(minor, this.cfg.line, 0.5);
      this.major = mk(major, this.cfg.lineHi, 0.95);
    }

    buildAnnotations() {
      const R = this.R, col = this.cfg.line, u = this.u;
      const grid = new THREE.GridHelper(R * 2.6, 26, col, col);
      grid.material.transparent = true; grid.material.opacity = 0.2; grid.position.y = -0.02; this.group.add(grid);
      const pts = [];
      for (let a = 0; a < 360; a += 3) {
        const r1 = R * 1.18, r2 = a % 15 === 0 ? R * 1.24 : R * 1.21, t = (a * Math.PI) / 180;
        pts.push(Math.cos(t) * r1, 0.05, Math.sin(t) * r1, Math.cos(t) * r2, 0.05, Math.sin(t) * r2);
      }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
      this.group.add(new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: col, transparent: true, opacity: 0.55 })));
      const ring = [];
      for (let a = 0; a <= 360; a += 4) { const t = (a * Math.PI) / 180; ring.push(new THREE.Vector3(Math.cos(t) * R * 1.18, 0.05, Math.sin(t) * R * 1.18)); }
      this.group.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(ring), new THREE.LineBasicMaterial({ color: col, transparent: true, opacity: 0.55 })));
      [['N', 0, -1], ['E', 1, 0], ['S', 0, 1], ['W', -1, 0]].forEach(([t, x, z]) => {
        const s = textSprite(t, '#cfe9ff', 3 * u); s.position.set(x * R * 1.36, 1, z * R * 1.36); this.group.add(s);
      });
      const sx = R * 1.02, sz = R * 0.62;
      const v = [sx, 0, sz, sx, this.H, sz];
      for (let k = 0; k <= 5; k++) { const y = (this.H * k) / 5; v.push(sx, y, sz, sx + 1.6 * u, y, sz); }
      const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
      this.group.add(new THREE.LineSegments(sg, new THREE.LineBasicMaterial({ color: '#cfe9ff', transparent: true, opacity: 0.7 })));
      for (let k = 0; k <= 5; k++) {
        const s = textSprite(Math.round(200 + (4800 * k) / 5).toLocaleString() + ' m', '#cfe9ff', 2.2 * u);
        s.position.set(sx + 6.5 * u, (this.H * k) / 5, sz); this.group.add(s);
      }
    }

    P(t, lift) {
      const [x, z] = this.pathXZ(Math.max(0, Math.min(1, t)));
      return new THREE.Vector3(x, this.height(x, z) + (lift || 0.25), z);
    }

    buildNext() {
      const m = new THREE.Mesh(new THREE.ConeGeometry(0.7, 1.5, 4), new THREE.MeshBasicMaterial({ color: '#ffb84d' }));
      m.rotation.x = Math.PI; m.scale.setScalar(1.7); m.visible = false; this.nextMarker = m; this.group.add(m);
      this.nextN = 160;
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.nextN * 3), 3));
      this.nextLine = new THREE.Line(g, new THREE.LineDashedMaterial({ color: '#ffb84d', dashSize: 1.2, gapSize: 0.9 }));
      this.nextLine.frustumCulled = false; this.nextLine.visible = false; this.group.add(this.nextLine);
      this.nextIdx = -1;
    }

    /* ----- state ----- */
    setStatus(map, instant) { this.status = map; this.recompute(!!instant); }
    st(it) { const s = this.status[it.key]; return s ? s.st : it.def; }
    recompute(instant) {
      let top = -1, lowRead = -1;
      this.items.forEach((it) => {
        const s = this.st(it);
        if (s === 'done') top = Math.max(top, it.idx);
        if (s === 'reading' && lowRead < 0) lowRead = it.idx;
      });
      const at = top >= 0 ? top : Math.max(0, lowRead);
      this.atIdx = at;
      this.targetT = this.items[at].t;
      let nx = -1;
      for (let i = at + 1; i < this.items.length; i++) if (this.st(this.items[i]) === 'todo') { nx = i; break; }
      if (nx < 0) for (let i = 0; i < at; i++) if (this.st(this.items[i]) === 'todo') { nx = i; break; }
      this.nextIdx = nx;
      this.camps.forEach((c) => this.styleCamp(c, this.st(c.it), instant));
      if (instant) {
        if (!this.inited) { this.inited = true; this.climbT = this.targetT; this.curCamp = at; this.mode = 'entering'; this.tentU = 0; }   // first view: he walks into his tent
        else if (this.curCamp !== at) { this.climbT = this.targetT; this.curCamp = at; this.mode = 'inside'; this.tentU = 1; }
        this.placeClimber(0);
      }
      this.nextMarker.visible = this.nextLine.visible = nx >= 0;
    }
    celebrate(idx) { const c = this.camps[idx]; if (c) c.burst = 1.4; }
    counts() {
      let d = 0, r = 0; this.items.forEach((it) => { const s = this.st(it); if (s === 'done') d++; else if (s === 'reading') r++; });
      return { done: d, reading: r, total: this.items.length };
    }

    /* ----- climber: leaves the tent, walks the lane beside the trail, crawls into the next tent ----- */
    stepClimber(dt) {
      const L = this.pathLen, DUR = 3.0, diff = this.targetT - this.climbT, far = Math.abs(diff) > 0.00015;
      if (this.mode === 'inside' && far) { this.mode = 'exiting'; this.tentU = 1; }
      else if (this.mode === 'entering' && far) this.mode = 'exiting';
      else if (this.mode === 'exiting' && !far) this.mode = 'entering';
      if (this.mode === 'exiting') { this.tentU -= dt / DUR; if (this.tentU <= 0) { this.tentU = 0; this.mode = far ? 'walking' : 'entering'; } }
      else if (this.mode === 'entering') { this.tentU += dt / DUR; if (this.tentU >= 1) { this.tentU = 1; this.mode = 'inside'; } }
      else if (this.mode === 'walking') {
        if (!far) { this.climbT = this.targetT; this.mode = 'entering'; this.tentU = 0; this.curCamp = this.atIdx; }
        else {
          const speed = Math.max(5, Math.min(34, 5 + Math.abs(diff) * L * 0.2));            // world units per second
          this.dir = Math.sign(diff); this.climbT += Math.sign(diff) * Math.min(Math.abs(diff), (speed * dt) / L);
          this.phase += dt * (6 + speed * 0.55);
        }
      }
      if (this.mode === 'exiting' || this.mode === 'entering') this.phase += dt * 6.5;
      const inTent = this.mode === 'exiting' || this.mode === 'entering' || this.mode === 'inside';
      this.walking = this.mode === 'walking' || this.mode === 'exiting' || this.mode === 'entering';
      this.moving = this.mode !== 'inside';
      if (this.mode === 'inside') this.phase += dt * 1.6;
      const u = this.tentU;
      this.crouch = inTent ? smooth(0.36, 0.62, u) : 0;
      const hide = inTent && u > 0.77;
      this.climber.visible = !hide;
      const cp = Math.round(this.climbT * (this.items.length - 1));
      this.camps.forEach((c, i) => { c.occupied = inTent && i === cp && u > 0.55; });
      this.body.scale.setScalar(this.baseScale * (1 - 0.14 * smooth(0.5, 0.77, u) * (inTent ? 1 : 0)));
    }

    placeClimber(dt) {
      const t = this.climbT, f = this.frame(t), [px, pz] = this.pathXZ(t);
      let x = px + f.sx * LANE, z = pz + f.sz * LANE, want;
      if (this.mode === 'walking') want = Math.atan2(f.dx * (this.dir || 1), f.dz * (this.dir || 1));
      else {
        const e = this.tentU * this.tentU * (3 - 2 * this.tentU);
        const ix = px - f.sx * (TRAIL_TO_CAMP - TENT_Z - 0.4), iz = pz - f.sz * (TRAIL_TO_CAMP - TENT_Z - 0.4);
        x += (ix - x) * e; z += (iz - z) * e;
        want = this.mode === 'exiting' ? Math.atan2(f.sx, f.sz) : Math.atan2(-f.sx, -f.sz);
        if (this.mode === 'inside') want = Math.atan2(-f.sx, -f.sz);
      }
      if (dt === 0) this.facing = want;
      else { let df = want - this.facing; while (df > Math.PI) df -= TAU; while (df < -Math.PI) df += TAU; this.facing += df * Math.min(1, dt * 7); }
      this.climber.position.set(x, this.height(x, z) + 0.05, z);
      this.climber.rotation.y = this.facing;
      this.setTrail(t);
    }

    update(dt, time, camPos) {
      this.stepClimber(dt);
      this.placeClimber(dt);
      this.animateClimber(dt);
      this.lodT = (this.lodT || 0) - dt;
      if (this.lodT <= 0 && camPos) {
        this.lodT = 0.25;
        this.camps.forEach((c) => {
          const d = c.pos.distanceTo(camPos), nr = c.near ? d < 230 : d < 190;
          if (nr !== c.near) { c.near = nr; c.fine.forEach((o) => { o.visible = nr; }); }
        });
      }
      let best = null;
      this.camps.forEach((c) => { this.animateCamp(c, dt, time); if (c.occ > 0.01 && (!best || c.occ > best.occ)) best = c; });
      if (this.lamp) { if (best) { this.lamp.position.set(best.pos.x, best.pos.y + 2.2, best.pos.z); this.lamp.intensity = best.occ * 2.4; } else this.lamp.intensity = 0; }
      const nk = this.nextIdx + '|' + this.climbT.toFixed(4);
      if (this.nextIdx >= 0) {
        const c = this.camps[this.nextIdx];
        this.nextMarker.position.set(c.pos.x, c.pos.y + 8 * this.u * 0.6 + Math.sin(time * 3) * 0.7, c.pos.z); this.nextMarker.rotation.y = time * 1.5;
        if (nk !== this._nk) { this._nk = nk;
        const t0 = this.climbT, t1 = c.it.t, arr = this.nextLine.geometry.attributes.position.array, n = this.nextN;
        for (let i = 0; i < n; i++) { const p = this.P(t0 + (t1 - t0) * (i / (n - 1)), 0.7); arr[i * 3] = p.x; arr[i * 3 + 1] = p.y; arr[i * 3 + 2] = p.z; }
        this.nextLine.geometry.attributes.position.needsUpdate = true; this.nextLine.computeLineDistances();
        const ld = this.nextLine.geometry.attributes.lineDistance; if (ld) ld.needsUpdate = true; }
      }
      if (camPos) this.updateSigns(camPos);
      const g = this.lineGlow || 0;
      this.major.material.opacity = 0.85 + 0.1 * Math.sin(time * 1.2) + 0.05 * g; this.minor.material.opacity = 0.5 + 0.25 * g;
    }
  }

  window.MT = { Mountain, FAM, THREE, TAU, textSprite, CAMP_SCALE, LANE, TRAIL_TO_CAMP, TENT_Z, smooth };
})();
