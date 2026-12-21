/* Realistic props: footpath, camps, signs, climber. Everything except the mountain itself is lit and shaded. */
(function () {
  const { Mountain, THREE, TAU } = window.MT;
  const P = Mountain.prototype;
  const S = (c, r, m) => new THREE.MeshStandardMaterial({ color: c, roughness: r == null ? 0.8 : r, metalness: m || 0 });

  function capsuleGeo(r, len, seg) {
    const pts = [], half = len / 2;
    for (let i = 0; i <= 8; i++) { const a = -Math.PI / 2 + (i / 8) * (Math.PI / 2); pts.push(new THREE.Vector2(Math.max(0.0001, Math.cos(a) * r), -half + Math.sin(a) * r)); }
    for (let i = 0; i <= 8; i++) { const a = (i / 8) * (Math.PI / 2); pts.push(new THREE.Vector2(Math.max(0.0001, Math.cos(a) * r), half + Math.sin(a) * r)); }
    return new THREE.LatheGeometry(pts, seg || 12);
  }
  const put = (geo, mat, parent, x, y, z, sx, sy, sz) => {
    const m = new THREE.Mesh(geo, mat); m.position.set(x || 0, y || 0, z || 0);
    if (sx) m.scale.set(sx, sy == null ? sx : sy, sz == null ? sx : sz); parent.add(m); return m;
  };
  function glowTexture() {
    const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
    const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,190,90,0.95)'); r.addColorStop(0.4, 'rgba(255,140,40,0.35)'); r.addColorStop(1, 'rgba(255,120,20,0)');
    g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c);
  }

  /* ---------- footpath, cairns ---------- */
  P.buildPath = function () {
    this.M = 700;
    const pts = []; for (let i = 0; i <= this.M; i++) pts.push(this.P(i / this.M, 0.2));
    this.samples = pts;
    const mkRibbon = (w, lift, mat) => {
      const pos = new Float32Array((this.M + 1) * 2 * 3), idx = [];
      for (let i = 0; i <= this.M; i++) {
        const a = pts[Math.max(0, i - 1)], b = pts[Math.min(this.M, i + 1)], tx = b.x - a.x, tz = b.z - a.z, l = Math.hypot(tx, tz) || 1;
        const sx = (-tz / l) * w, sz = (tx / l) * w, p = pts[i];
        pos.set([p.x + sx, p.y + lift, p.z + sz, p.x - sx, p.y + lift, p.z - sz], i * 6);
        if (i < this.M) { const k = i * 2; idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); }
      }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
      const m = new THREE.Mesh(g, mat); m.frustumCulled = false; this.group.add(m); return m;
    };
    const dirt = S('#7b5e3d', 1); dirt.side = THREE.DoubleSide; dirt.polygonOffset = true; dirt.polygonOffsetFactor = -2; dirt.polygonOffsetUnits = -2;
    mkRibbon(0.55, 0.1, dirt);
    const worn = S('#f0a23a', 0.9); worn.emissive = new THREE.Color('#7a4308'); worn.side = THREE.DoubleSide; worn.polygonOffset = true; worn.polygonOffsetFactor = -3; worn.polygonOffsetUnits = -3;
    this.trail = mkRibbon(0.5, 0.14, worn); this.trail.geometry.setDrawRange(0, 0);
    this.stones = [];   // collected here, instanced after camps are placed
    for (let i = 5; i < this.M; i += 9) {
      const q = pts[i], n = pts[Math.min(this.M, i + 1)], tx = n.x - q.x, tz = n.z - q.z, l = Math.hypot(tx, tz) || 1, side = (i % 2 ? 1 : -1) * 1.1;
      const bx = q.x + (-tz / l) * side, bz = q.z + (tx / l) * side, by = this.height(bx, bz);
      this.stones.push([bx, by + 0.12, bz, 0.34, 0.2, 0.3], [bx + 0.05, by + 0.36, bz, 0.24, 0.16, 0.22], [bx, by + 0.55, bz + 0.03, 0.15, 0.12, 0.14]);
    }
    this.baseLabel = this.P(0, 0.2); this.summitPos = this.P(1, 0.2);
  };

  /* ---------- camps ---------- */
  P.buildCamps = function () {
    this.camps = []; this.hitMeshes = []; this.selIdx = -1;
    const dome = new THREE.SphereGeometry(1, 22, 12, 0, TAU, 0, Math.PI / 2);
    const door = new THREE.SphereGeometry(1.004, 12, 8, Math.PI / 2 - 0.5, 1.0, 0.62, Math.PI / 2 - 0.62);
    const arc = new THREE.TorusGeometry(1, 0.025, 6, 28, Math.PI);
    const poleGeo = new THREE.CylinderGeometry(0.035, 0.05, 3.9, 8); poleGeo.translate(0, 1.95, 0);
    const finial = new THREE.SphereGeometry(0.11, 10, 8);
    const hit = new THREE.SphereGeometry(2.8, 8, 6);
    const discGeo = new THREE.CircleGeometry(2.8, 30); discGeo.rotateX(-Math.PI / 2);
    const burstGeo = new THREE.RingGeometry(2.0, 2.4, 28); burstGeo.rotateX(-Math.PI / 2);
    const flameGeo = new THREE.ConeGeometry(0.26, 0.85, 8); flameGeo.translate(0, 0.42, 0);
    const logGeo = new THREE.CylinderGeometry(0.07, 0.07, 0.8, 7);
    const gTex = glowTexture();
    const wood = S('#6f4c2c', 0.95), steel = S('#c8ced6', 0.35, 0.8), darkDoor = new THREE.MeshStandardMaterial({ color: '#0e141d', roughness: 1, side: THREE.DoubleSide });
    this.assets = { wood };

    this.items.forEach((it) => {
      const grp = new THREE.Group(), p = this.P(it.t, 0);
      const h0 = this.height(p.x, p.z), hx = (this.height(p.x + 2, p.z) - this.height(p.x - 2, p.z)) / 4, hz = (this.height(p.x, p.z + 2) - this.height(p.x, p.z - 2)) / 4;
      p.y = h0 + 0.25; grp.position.copy(p);
      const up = new THREE.Vector3(0, 1, 0), nrm = new THREE.Vector3(-hx, 1, -hz).normalize(), ang = Math.acos(nrm.y);
      if (ang > 0.7) nrm.lerp(up, 1 - 0.7 / ang).normalize();            // camps sit on a tilted terrace, never floating
      grp.quaternion.setFromUnitVectors(up, nrm);
      const station = it.idx % 10 === 0 || it.idx === it.n - 1, color = new THREE.Color(it.color);
      put(discGeo, new THREE.MeshStandardMaterial({ color: '#2f3640', roughness: 1, transparent: true, opacity: 0.88, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), grp, 0, 0.06, 0);

      // expedition dome tent
      const tentG = new THREE.Group(); tentG.position.set(-0.3, 0.06, -0.2); tentG.rotation.y = 0.35; grp.add(tentG);
      const tentMat = new THREE.MeshStandardMaterial({ color: color.clone(), roughness: 0.85, side: THREE.DoubleSide, emissive: new THREE.Color('#ffb347'), emissiveIntensity: 0 });
      put(dome, tentMat, tentG, 0, 0, 0, 1.8, 1.25, 1.4);
      put(door, darkDoor, tentG, 0, 0, 0, 1.8, 1.25, 1.4);
      put(arc, steel, tentG, 0, 0, 0, 1.8, 1.25, 1.4);
      const arc2 = put(arc, steel, tentG, 0, 0, 0, 1.4, 1.25, 1.8); arc2.rotation.y = Math.PI / 2;
      const gl = []; [[1, 1], [-1, 1], [1, -1], [-1, -1]].forEach(([a, b]) => gl.push(0, 1.0, 0, a * 3.0, 0.05, b * 2.4));
      const guy = new THREE.BufferGeometry(); guy.setAttribute('position', new THREE.Float32BufferAttribute(gl, 3));
      tentG.add(new THREE.LineSegments(guy, new THREE.LineBasicMaterial({ color: '#cfd6de', transparent: true, opacity: 0.6 })));

      // flagpole and cloth flag
      const pole = put(poleGeo, steel, grp, 2.3, 0, 0.4);
      const fg = new THREE.PlaneGeometry(1.5, 0.95, 8, 2); fg.translate(0.75, 0, 0);
      if (it.shape === 'pennant') { const fp = fg.attributes.position; for (let i = 0; i < fp.count; i++) { const x = fp.getX(i), y = fp.getY(i); fp.setY(i, y * (1 - x / 1.5) * 0.9); } }
      const flag = put(fg, new THREE.MeshStandardMaterial({ color: color.clone(), roughness: 0.9, side: THREE.DoubleSide, emissive: color.clone(), emissiveIntensity: 0.08 }), grp, 2.34, 1.2, 0.4);
      const fbase = Float32Array.from(fg.attributes.position.array);
      const gold = put(finial, S('#ffd166', 0.25, 0.9), grp, 2.3, 3.95, 0.4); gold.material.emissive = new THREE.Color('#aa7a10'); gold.visible = false;

      // campfire for the book being read
      const fire = new THREE.Group(); fire.position.set(1.1, 0.06, 2.0); fire.visible = false; grp.add(fire);
      [0, 1.05, 2.1].forEach((a) => { const l = put(logGeo, S('#4a321c', 1), fire, 0, 0.1, 0); l.rotation.set(Math.PI / 2 - 0.25, a, 0); });
      const flame = put(flameGeo, new THREE.MeshBasicMaterial({ color: '#ff8a1f', transparent: true, opacity: 0.92 }), fire, 0, 0.12, 0);
      const core = put(flameGeo, new THREE.MeshBasicMaterial({ color: '#ffe08a' }), fire, 0, 0.1, 0, 0.55, 0.6, 0.55);
      const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: gTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); glow.scale.set(4, 4, 1); glow.position.y = 0.7; fire.add(glow);

      // station cabin on every tenth camp and the summit
      if (station) {
        const cab = new THREE.Group(); cab.position.set(-4.4, 0.06, 0.8); cab.rotation.y = 0.5; grp.add(cab);
        put(new THREE.BoxGeometry(3.4, 1.9, 2.6), S('#7a5535', 0.95), cab, 0, 0.95, 0);
        const roof = put(new THREE.ConeGeometry(2.7, 1.3, 4), new THREE.MeshStandardMaterial({ color: color.clone(), roughness: 0.7 }), cab, 0, 2.55, 0); roof.rotation.y = Math.PI / 4;
        put(new THREE.BoxGeometry(0.7, 1.3, 0.08), S('#3a2614', 1), cab, -0.7, 0.65, 1.32);
        const win = put(new THREE.PlaneGeometry(0.7, 0.5), new THREE.MeshBasicMaterial({ color: '#ffc866' }), cab, 0.8, 1.15, 1.31);
        put(new THREE.BoxGeometry(0.4, 1.2, 0.4), S('#6d737c', 1), cab, 1.0, 2.7, -0.5);
        win.userData.station = true;
      }

      const ring = put(burstGeo, new THREE.MeshBasicMaterial({ color: '#ffd166', transparent: true, opacity: 0.9, side: THREE.DoubleSide }), grp, 0, 0.15, 0); ring.visible = false;
      const h = put(hit, new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }), grp, 0.6, 1.4, 0); h.userData.camp = it.idx;
      this.group.add(grp); this.hitMeshes.push(h);

      // loose rocks around the platform
      for (let k = 0; k < 6; k++) { const a = (k / 6) * TAU + it.idx, r = 3.3 + ((it.idx * 7 + k * 13) % 10) / 10; const rx = p.x + Math.cos(a) * r, rz = p.z + Math.sin(a) * r; this.stones.push([rx, this.height(rx, rz) + 0.1, rz, 0.25 + ((k * 5 + it.idx) % 4) * 0.08, 0.18, 0.25]); }

      this.camps.push({ it, grp, tentMat, tentBase: color.clone(), flag, fbase, gold, fire, flame, core, glow, ring, sign: null, station, flagY: 1.2, flagTarget: 1.2, glowI: 0, burst: 0, pos: p });
    });

    // one instanced mesh for every stone and cairn
    const stone = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ color: '#808792', roughness: 1, flatShading: true }), this.stones.length);
    const o = new THREE.Object3D(), col = new THREE.Color();
    this.stones.forEach((s, i) => { o.position.set(s[0], s[1], s[2]); o.scale.set(s[3], s[4], s[5]); o.rotation.set(i, i * 1.7, i * 0.6); o.updateMatrix(); stone.setMatrixAt(i, o.matrix); col.setHSL(0.6, 0.08, 0.42 + ((i * 37) % 20) / 100); stone.setColorAt(i, col); });
    this.group.add(stone);
    const sum = window.MT.textSprite('SUMMIT', '#ffb84d', 2.6); sum.position.copy(this.summitPos).add(new THREE.Vector3(0, 10, 0)); this.group.add(sum);
    const bas = window.MT.textSprite('BASE CAMP', '#ffb84d', 2.6); bas.position.copy(this.baseLabel).add(new THREE.Vector3(0, 7, 0)); this.group.add(bas);
  };

  P.styleCamp = function (c, s, instant) {
    c.gold.visible = s === 'done'; c.fire.visible = s === 'reading';
    c.flagTarget = s === 'done' ? 3.45 : s === 'reading' ? 2.5 : 1.35;
    c.flag.material.transparent = s === 'todo'; c.flag.material.opacity = s === 'todo' ? 0.7 : 1;
    c.glowT = s === 'done' ? 0.6 : s === 'reading' ? 0.3 : 0;
    c.tentMat.color.copy(c.tentBase).multiplyScalar(s === 'todo' ? 0.65 : 1);
    if (instant) { c.flagY = c.flagTarget; c.glowI = c.glowT; c.tentMat.emissiveIntensity = c.glowT; }
  };

  P.animateCamp = function (c, dt, time) {
    c.flagY += (c.flagTarget - c.flagY) * Math.min(1, dt * 3); c.flag.position.y = c.flagY;
    const a = c.flag.geometry.attributes.position, b = c.fbase, ph = time * 4 + c.it.idx;
    for (let i = 0; i < a.count; i++) { const x = b[i * 3]; a.array[i * 3 + 2] = Math.sin(ph + x * 4) * 0.1 * (x / 1.5) + Math.sin(ph * 1.7 + x * 7) * 0.03 * (x / 1.5); }
    a.needsUpdate = true;
    c.glowI += ((c.glowT || 0) - c.glowI) * Math.min(1, dt * 2.5); c.tentMat.emissiveIntensity = c.glowI;
    if (c.fire.visible) {
      const f = 1 + 0.25 * Math.sin(time * 17 + c.it.idx) + 0.12 * Math.sin(time * 29 + c.it.idx * 3);
      c.flame.scale.set(1 + 0.08 * Math.sin(time * 13), f, 1 + 0.08 * Math.cos(time * 11)); c.core.scale.set(0.55, 0.6 * f, 0.55);
      c.glow.material.opacity = 0.75 + 0.2 * Math.sin(time * 15 + c.it.idx);
    }
    if (c.burst > 0) {
      c.burst -= dt; const k = 1 - c.burst / 1.4; c.ring.visible = true; c.ring.scale.set(1 + k * 5, 1, 1 + k * 5); c.ring.material.opacity = Math.max(0, 1 - k);
      if (c.burst <= 0) { c.ring.visible = false; c.ring.scale.set(1, 1, 1); }
    }
  };

  /* ---------- wooden signpost with a painted plate, built only when the camera is close ---------- */
  P.signFor = function (c) {
    if (c.sign) return c.sign;
    const cv = document.createElement('canvas'); cv.width = 512; cv.height = 176; const g = cv.getContext('2d');
    g.fillStyle = '#eadcb8'; g.fillRect(0, 0, 512, 176); g.fillStyle = c.it.color; g.fillRect(0, 0, 18, 176);
    g.strokeStyle = 'rgba(60,40,15,0.35)'; g.lineWidth = 4; g.strokeRect(2, 2, 508, 172);
    g.fillStyle = '#2b1d0a'; g.textBaseline = 'middle'; g.font = '700 46px "Barlow Condensed", sans-serif';
    let t = c.it.title; while (g.measureText(t).width > 456 && t.length > 4) t = t.slice(0, -2); if (t !== c.it.title) t = t.trim() + '…';
    g.fillText(t, 36, 46);
    g.fillStyle = '#5a431c'; g.font = '500 28px "IBM Plex Mono", monospace'; g.fillText('Nº ' + (c.it.idx + 1) + ' · ' + c.it.elev.toLocaleString() + ' m', 36, 98);
    let sub = c.it.sub; if (sub.length > 32) sub = sub.slice(0, 31) + '…'; g.font = '500 24px "IBM Plex Mono", monospace'; g.fillText(sub, 36, 142);
    const tex = new THREE.CanvasTexture(cv); tex.anisotropy = 4;
    const sg = new THREE.Group(); sg.position.set(1.0, 0, 3.1);
    put(new THREE.CylinderGeometry(0.07, 0.09, 3.2, 7), this.assets.wood, sg, 0, 1.6, 0);
    put(new THREE.BoxGeometry(4.2, 1.5, 0.12), this.assets.wood, sg, 0, 3.3, 0);
    put(new THREE.PlaneGeometry(4.0, 1.37), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9 }), sg, 0, 3.3, 0.07);
    const back = put(new THREE.PlaneGeometry(4.0, 1.37), new THREE.MeshStandardMaterial({ color: '#8a6a43', roughness: 1 }), sg, 0, 3.3, -0.07); back.rotation.y = Math.PI;
    c.grp.add(sg); c.sign = sg; return sg;
  };
  P.updateSigns = function (camPos) {
    this.camps.forEach((c) => {
      const cl = this.climber.position, standing = Math.hypot(cl.x - c.pos.x, cl.z - c.pos.z) < 5;
      const near = !standing && (camPos.distanceTo(c.pos) < 36 || c.it.idx === this.selIdx);
      if (near) { const s = this.signFor(c); s.visible = true; s.rotation.y = Math.atan2(camPos.x - c.pos.x - s.position.x, camPos.z - c.pos.z - s.position.z); }
      else if (c.sign) c.sign.visible = false;
    });
  };
  P.setTrail = function (t) { this.trail.geometry.setDrawRange(0, Math.max(0, Math.round(t * this.M)) * 6); };
})();
