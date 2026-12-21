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
  class Mountain {
    constructor(kind, cfg) {
      this.kind = kind; this.cfg = cfg;
      this.items = buildItems(kind);
      this.status = {};
      this.group = new THREE.Group();
      this.R = 60; this.H = cfg.H;
      this.noise = makeNoise(cfg.seed);
      this.buildTerrain();
      this.buildAnnotations();
      this.buildPath();
      this.buildCamps();
      this.buildClimber();
      this.buildNext();
      this.flags = [];
      this.climbT = 0; this.targetT = 0; this.walking = false; this.phase = 0;
    }

    height(x, z) {
      const R = this.R, H = this.H, C = this.cfg, nz = this.noise;
      // domain warp so ridges wander instead of radiating in straight lines
      const wx = x + (nz(x * 0.028 + 11, z * 0.028 + 5) - 0.5) * 22, wz = z + (nz(x * 0.028 + 3, z * 0.028 + 17) - 0.5) * 22;
      const d = Math.hypot(wx, wz) / R;
      if (d >= 1.04) return 0;
      const ang = Math.atan2(wz, wx);
      const ridge = 1 + C.ridge * Math.sin(ang * C.lobes + C.phase) * (1 - d) + 0.08 * Math.sin(ang * (C.lobes * 2 + 1) + C.phase * 2) * (1 - d);
      const base = Math.max(0, 1 - d * ridge);
      let h = H * Math.pow(base, 1.12);
      h += H * 0.14 * Math.exp(-Math.pow(d * 6.5, 2));                       // summit horn
      const sh = Math.min(1, base * 2.4);
      h += (nz(x * 0.045 + 40, z * 0.045 + 40) - 0.5) * H * 0.22 * sh;       // rolling relief
      const rg = 1 - Math.abs(2 * nz(x * 0.07 + 80, z * 0.07 + 80) - 1);     // ridged noise: crags and arêtes
      h += rg * rg * H * 0.11 * sh * (0.4 + base);
      const gl = Math.abs(Math.sin(ang * C.lobes * 1.5 + nz(x * 0.05, z * 0.05) * 3.2)); // gullies between spurs
      h -= (1 - gl) * (1 - gl) * H * 0.07 * sh * (1 - base * 0.4);
      return Math.max(0, h);
    }

    buildTerrain() {
      const N = 190, S = this.R * 1.12, dx = (2 * S) / (N - 1);
      const hf = new Float32Array(N * N);
      const pos = new Float32Array(N * N * 3), col = new Float32Array(N * N * 3);
      const lo = new THREE.Color(this.cfg.low), hi = new THREE.Color(this.cfg.high), tmp = new THREE.Color();
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
        const x = -S + i * dx, z = -S + j * dx, h = this.height(x, z), k = j * N + i;
        hf[k] = h; pos[k * 3] = x; pos[k * 3 + 1] = h; pos[k * 3 + 2] = z;
      }
      const snowC = new THREE.Color('#e8f4ff'), forest = new THREE.Color('#0f5560'), rock = new THREE.Color('#36587f');
      const light = new THREE.Vector3(-0.55, 0.62, -0.55).normalize();
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
        const k = j * N + i, h = hf[k];
        const hl = hf[j * N + Math.max(0, i - 1)], hr = hf[j * N + Math.min(N - 1, i + 1)], hu = hf[Math.max(0, j - 1) * N + i], hd = hf[Math.min(N - 1, j + 1) * N + i];
        const nx = (hl - hr) / (2 * dx), nzv = (hu - hd) / (2 * dx), len = Math.hypot(nx, 1, nzv);
        const lam = Math.max(0, (nx * light.x + light.y + nzv * light.z) / len), slope = Math.min(1, Math.hypot(nx, nzv) / 1.6);
        const f = h / this.H;
        tmp.copy(lo).lerp(hi, Math.min(1, f));
        if (f < 0.24) tmp.lerp(forest, 0.5 * (1 - f / 0.24));                       // treeline band
        tmp.lerp(rock, slope * 0.35);
        const snowAmt = Math.max(0, Math.min(1, (f - 0.62) / 0.2)) * (1 - slope * 0.7);   // snowfield, steep faces stay bare
        tmp.lerp(snowC, snowAmt * 0.85);
        const sh = 0.55 + 0.75 * lam; tmp.multiplyScalar(sh);
        col[k * 3] = tmp.r; col[k * 3 + 1] = tmp.g; col[k * 3 + 2] = tmp.b;
      }
      const idx = [];
      for (let j = 0; j < N - 1; j++) for (let i = 0; i < N - 1; i++) {
        const a = j * N + i, b = a + 1, c = a + N, d = c + 1; idx.push(a, c, b, b, c, d);
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
      geo.setIndex(idx);
      const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({
        vertexColors: true, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1
      }));
      this.group.add(mesh); this.mesh = mesh;

      // contour lines by marching squares
      const step = this.H / 56, minor = [], major = [], labelAt = {};
      const at = (i, j) => hf[j * N + i];
      for (let lv = 1; lv * step < this.H; lv++) {
        const L = lv * step, out = lv % 4 === 0 ? major : minor;
        for (let j = 0; j < N - 1; j++) for (let i = 0; i < N - 1; i++) {
          const a = at(i, j), b = at(i + 1, j), c = at(i + 1, j + 1), d = at(i, j + 1);
          const m = (a > L ? 1 : 0) | (b > L ? 2 : 0) | (c > L ? 4 : 0) | (d > L ? 8 : 0);
          if (m === 0 || m === 15) continue;
          const x0 = -S + i * dx, z0 = -S + j * dx;
          const E = [
            () => [x0 + dx * ((L - a) / (b - a)), z0],
            () => [x0 + dx, z0 + dx * ((L - b) / (c - b))],
            () => [x0 + dx * ((L - d) / (c - d)), z0 + dx],
            () => [x0, z0 + dx * ((L - a) / (d - a))]
          ];
          const T = { 1: [[3, 0]], 2: [[0, 1]], 3: [[3, 1]], 4: [[1, 2]], 5: [[3, 0], [1, 2]], 6: [[0, 2]], 7: [[3, 2]],
            8: [[2, 3]], 9: [[0, 2]], 10: [[0, 1], [2, 3]], 11: [[1, 2]], 12: [[1, 3]], 13: [[0, 1]], 14: [[3, 0]] };
          for (const [e1, e2] of T[m]) {
            const p = E[e1](), q = E[e2]();
            out.push(p[0], L + 0.06, p[1], q[0], L + 0.06, q[1]);
            if (lv % 4 === 0) { const mx = (p[0] + q[0]) / 2, mz = (p[1] + q[1]) / 2, da = Math.abs(Math.atan2(mz, mx) - 1.15) + Math.abs(Math.hypot(mx, mz) - 0) * 0; const cur = labelAt[lv]; if (!cur || da < cur.da) labelAt[lv] = { da, x: mx, z: mz, L }; }
          }
        }
      }
      const mk = (arr, color, op) => {
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(arr, 3));
        const l = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color, transparent: true, opacity: op }));
        this.group.add(l); return l;
      };
      Object.values(labelAt).forEach((p) => { const sp = textSprite(Math.round(200 + (4800 * p.L) / this.H).toLocaleString(), '#ffffff', 1.7); sp.position.set(p.x, p.L + 0.8, p.z); sp.material.opacity = 0.85; this.group.add(sp); });
      this.minor = mk(minor, this.cfg.line, 0.5);
      this.major = mk(major, this.cfg.lineHi, 0.95);
    }

    buildAnnotations() {
      const R = this.R, col = this.cfg.line;
      // ground grid
      const grid = new THREE.GridHelper(R * 2.6, 26, col, col);
      grid.material.transparent = true; grid.material.opacity = 0.16; grid.position.y = -0.05; this.group.add(grid);
      // compass ring with ticks
      const pts = [];
      for (let a = 0; a < 360; a += 3) {
        const r1 = R * 1.18, r2 = a % 15 === 0 ? R * 1.24 : R * 1.21, t = (a * Math.PI) / 180;
        pts.push(Math.cos(t) * r1, 0, Math.sin(t) * r1, Math.cos(t) * r2, 0, Math.sin(t) * r2);
      }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
      this.group.add(new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: col, transparent: true, opacity: 0.5 })));
      const ring = [];
      for (let a = 0; a <= 360; a += 4) { const t = (a * Math.PI) / 180; ring.push(new THREE.Vector3(Math.cos(t) * R * 1.18, 0, Math.sin(t) * R * 1.18)); }
      this.group.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(ring), new THREE.LineBasicMaterial({ color: col, transparent: true, opacity: 0.5 })));
      [['N', 0, -1], ['E', 1, 0], ['S', 0, 1], ['W', -1, 0]].forEach(([t, x, z]) => {
        const s = textSprite(t, '#cfe9ff', 3); s.position.set(x * R * 1.36, 1, z * R * 1.36); this.group.add(s);
      });
      // elevation scale
      const sx = R * 1.02, sz = R * 0.62;
      const v = [sx, 0, sz, sx, this.H, sz];
      for (let k = 0; k <= 5; k++) { const y = (this.H * k) / 5; v.push(sx, y, sz, sx + 1.6, y, sz); }
      const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
      this.group.add(new THREE.LineSegments(sg, new THREE.LineBasicMaterial({ color: '#cfe9ff', transparent: true, opacity: 0.7 })));
      for (let k = 0; k <= 5; k++) {
        const s = textSprite(Math.round(200 + (4800 * k) / 5).toLocaleString() + ' m', '#cfe9ff', 2.2);
        s.position.set(sx + 6.5, (this.H * k) / 5, sz); this.group.add(s);
      }
    }

    // spiral route from base (t=0) to summit (t=1)
    pathXZ(t) {
      const r = this.R * (0.9 - 0.86 * t), a = this.cfg.a0 + this.cfg.turns * TAU * t;
      return [Math.cos(a) * r, Math.sin(a) * r];
    }
    P(t, lift) {
      const [x, z] = this.pathXZ(Math.max(0, Math.min(1, t)));
      return new THREE.Vector3(x, this.height(x, z) + (lift || 0.25), z);
    }

    buildNext() {
      const m = new THREE.Mesh(new THREE.ConeGeometry(0.7, 1.5, 4), new THREE.MeshBasicMaterial({ color: '#ffb84d' }));
      m.rotation.x = Math.PI; m.visible = false; this.nextMarker = m; this.group.add(m);
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(90 * 3), 3));
      this.nextLine = new THREE.Line(g, new THREE.LineDashedMaterial({ color: '#ffb84d', dashSize: 0.7, gapSize: 0.5 }));
      this.nextLine.frustumCulled = false; this.nextLine.visible = false; this.group.add(this.nextLine);
      this.nextIdx = -1;
    }

    /* ----- state ----- */
    setStatus(map) { this.status = map; this.recompute(true); }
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
      // next recommended: nearest to-climb camp above, else the lowest remaining below
      let nx = -1;
      for (let i = at + 1; i < this.items.length; i++) if (this.st(this.items[i]) === 'todo') { nx = i; break; }
      if (nx < 0) for (let i = 0; i < at; i++) if (this.st(this.items[i]) === 'todo') { nx = i; break; }
      this.nextIdx = nx;
      this.camps.forEach((c) => this.styleCamp(c, this.st(c.it), instant));
      if (instant) { this.climbT = this.targetT; this.placeClimber(0); }
      this.nextMarker.visible = this.nextLine.visible = nx >= 0;
    }
    celebrate(idx) { const c = this.camps[idx]; if (c) c.burst = 1.4; }
    counts() {
      let d = 0, r = 0; this.items.forEach((it) => { const s = this.st(it); if (s === 'done') d++; else if (s === 'reading') r++; });
      return { done: d, reading: r, total: this.items.length };
    }

    placeClimber(dt) {
      const t = this.climbT, p = this.P(t, 0.0);
      const q = this.P(t + 0.004, 0.0), d = q.clone().sub(p);
      if (dt > 0 && this.walking) { const want = Math.atan2(d.x * Math.sign(this.dir || 1), d.z * Math.sign(this.dir || 1)); let df = want - this.facing; while (df > Math.PI) df -= TAU; while (df < -Math.PI) df += TAU; this.facing += df * Math.min(1, dt * 8); }
      else if (dt === 0) this.facing = Math.atan2(d.x, d.z);
      // stand beside the path so the trail reads clearly
      const side = new THREE.Vector3(-d.z, 0, d.x).normalize().multiplyScalar(-3.3);
      this.climber.position.copy(p).add(side); this.climber.position.y = Math.max(p.y, this.height(this.climber.position.x, this.climber.position.z)) + 0.05;
      this.climber.rotation.y = this.facing;
      this.setTrail(t);
    }

    update(dt, time, camPos) {
      // walk
      const diff = this.targetT - this.climbT;
      if (Math.abs(diff) > 0.0004) {
        this.walking = true; this.dir = Math.sign(diff);
        const sp = Math.max(0.03, Math.min(0.16, Math.abs(diff) * 0.9 + 0.03));
        this.climbT += Math.sign(diff) * Math.min(Math.abs(diff), sp * dt);
        this.phase += dt * 9;
      } else { this.walking = false; this.climbT = this.targetT; this.phase += dt * 1.6; }
      this.placeClimber(dt);
      this.animateClimber(dt);
      this.camps.forEach((c) => this.animateCamp(c, dt, time));
      // next marker + dashed route to it
      if (this.nextIdx >= 0) {
        const c = this.camps[this.nextIdx];
        this.nextMarker.position.set(c.pos.x, c.pos.y + 5.4 + Math.sin(time * 3) * 0.5, c.pos.z); this.nextMarker.rotation.y = time * 1.5;
        const t0 = this.climbT, t1 = c.it.t, arr = this.nextLine.geometry.attributes.position.array;
        for (let i = 0; i < 90; i++) { const p = this.P(t0 + (t1 - t0) * (i / 89), 0.55); arr[i * 3] = p.x; arr[i * 3 + 1] = p.y; arr[i * 3 + 2] = p.z; }
        this.nextLine.geometry.attributes.position.needsUpdate = true; this.nextLine.computeLineDistances();
        this.nextLine.material.dashSize = 0.7;
        const ld = this.nextLine.geometry.attributes.lineDistance; if (ld) ld.needsUpdate = true;
      }
      if (camPos) this.updateSigns(camPos);
      this.major.material.opacity = 0.85 + 0.1 * Math.sin(time * 1.2);
    }
  }

  window.MT = { Mountain, FAM, THREE, TAU, textSprite };
})();
