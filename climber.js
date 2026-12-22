/* A detailed mountaineer: tapered limbs, quilted jacket, double boots with crampons, gloved hands, face, helmet, ice axe. */
(function () {
  const { Mountain, THREE, TAU } = window.MT;
  const P = Mountain.prototype, V2 = THREE.Vector2;

  function std(color, rough, metal, extra) { return new THREE.MeshStandardMaterial(Object.assign({ color, roughness: rough == null ? 0.8 : rough, metalness: metal || 0 }, extra || {})); }
  // tapered capsule with an optional mid-belly (calf, forearm, biceps)
  function limb(r0, r1, len, bulge, seg) {
    const pts = [], n = 10;
    for (let k = 0; k <= 6; k++) { const a = (Math.PI / 2) * (k / 6); pts.push(new V2(Math.max(0.0001, r0 * Math.sin(a)), len / 2 + r0 * Math.cos(a))); }
    for (let i = 1; i < n; i++) { const t = i / n; pts.push(new V2((r0 + (r1 - r0) * t) * (1 + (bulge || 0) * Math.sin(Math.PI * t)), len / 2 - t * len)); }
    for (let k = 0; k <= 6; k++) { const a = (Math.PI / 2) * (k / 6); pts.push(new V2(Math.max(0.0001, r1 * Math.cos(a)), -len / 2 - r1 * Math.sin(a))); }
    return new THREE.LatheGeometry(pts, seg || 18);
  }
  function profile(list, seg) { return new THREE.LatheGeometry(list.map(([r, y]) => new V2(Math.max(0.0001, r), y)), seg || 22); }
  function bands(color, line, w, h, n) {
    const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
    g.fillStyle = color; g.fillRect(0, 0, w, h); const sp = h / n;
    for (let i = 0; i < n; i++) { const gr = g.createLinearGradient(0, i * sp, 0, (i + 1) * sp); gr.addColorStop(0, line); gr.addColorStop(0.5, color); gr.addColorStop(1, line); g.fillStyle = gr; g.fillRect(0, i * sp, w, sp); }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
  }
  function weave(color, line, size) {
    const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d'); g.fillStyle = color; g.fillRect(0, 0, size, size);
    g.strokeStyle = line; g.lineWidth = 1; for (let i = 0; i < size; i += 4) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, size); g.moveTo(0, i); g.lineTo(size, i); g.stroke(); }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(4, 4); return t;
  }
  const put = (geo, mat, parent, x, y, z, sx, sy, sz) => { const m = new THREE.Mesh(geo, mat); m.position.set(x || 0, y || 0, z || 0); if (sx) m.scale.set(sx, sy == null ? sx : sy, sz == null ? sx : sz); parent.add(m); return m; };

  P.buildClimber = function () {
    const quilt = bands('#e4501f', '#b93a12', 16, 128, 6); quilt.repeat.set(1, 3);
    const hoodTex = bands('#c63c14', '#9c2e0e', 16, 128, 6); hoodTex.repeat.set(1, 2);
    const packTex = weave('#1b5d78', '#164b61', 64);
    const jacket = std('#ffffff', 0.55, 0, { map: quilt }), hood = std('#ffffff', 0.6, 0, { map: hoodTex });
    const pants = std('#1b2433', 0.85), pad = std('#121821', 0.8);
    const skin = std('#d9a67b', 0.6), beard = std('#3a2a1c', 0.95), hair = std('#2f2318', 0.95);
    const glove = std('#1d2128', 0.8), cuff = std('#f2b134', 0.7);
    const bootM = std('#27303d', 0.6), toeM = std('#d9541c', 0.6), sole = std('#0c0d10', 0.9), lace = std('#e6e6e6', 0.8), gaiter = std('#3a4658', 0.8);
    const steel = std('#b6bec8', 0.28, 0.9), black = std('#14181e', 0.8), webbing = std('#f2b134', 0.75), red = std('#cf3030', 0.7);
    const helmM = std('#f2f2ec', 0.28), vent = std('#1b2a3a', 0.6), buffM = std('#8ad1e8', 0.9);
    const packM = std('#ffffff', 0.85, 0, { map: packTex }), packDark = std('#133f52', 0.85), roll = std('#f2b134', 0.8);

    const g = new THREE.Group(), hips = new THREE.Group(); hips.position.y = 0.98; g.add(hips);
    put(new THREE.SphereGeometry(0.19, 20, 14), pants, hips, 0, 0, 0, 1.12, 0.72, 0.82);

    /* ---- legs ---- */
    const mkLeg = (sd) => {
      const th = new THREE.Group(); th.position.set(sd * 0.105, -0.03, 0); hips.add(th);
      put(limb(0.098, 0.074, 0.4, 0.06), pants, th, 0, -0.2, 0);
      const lp = new THREE.Mesh(new THREE.TorusGeometry(0.098, 0.016, 8, 22), webbing); lp.rotation.x = Math.PI / 2; lp.position.y = -0.1; th.add(lp);   // harness leg loop
      const kn = new THREE.Group(); kn.position.y = -0.42; th.add(kn);
      put(new THREE.SphereGeometry(0.075, 14, 10), pad, kn, 0, 0.0, 0.035, 1, 1, 0.8);
      put(limb(0.072, 0.052, 0.4, 0.12), pants, kn, 0, -0.2, 0);
      put(limb(0.07, 0.078, 0.2, 0.0), gaiter, kn, 0, -0.34, 0.0);
      const ft = new THREE.Group(); ft.position.y = -0.43; kn.add(ft);
      put(new THREE.CylinderGeometry(0.068, 0.078, 0.1, 14), bootM, ft, 0, 0.02, -0.005);
      put(new THREE.SphereGeometry(0.075, 16, 12), toeM, ft, 0, -0.045, 0.1, 0.95, 0.75, 1.65);
      put(new THREE.SphereGeometry(0.068, 14, 10), bootM, ft, 0, -0.04, -0.03, 1, 0.8, 1.2);
      put(new THREE.BoxGeometry(0.15, 0.03, 0.4), sole, ft, 0, -0.1, 0.07);
      for (let i = 0; i < 4; i++) put(new THREE.BoxGeometry(0.075, 0.008, 0.012), lace, ft, 0, -0.005 + i * 0.012, 0.07 + i * 0.022).rotation.x = -0.4;
      // crampons: frame rails and points, with two front points
      put(new THREE.BoxGeometry(0.012, 0.012, 0.34), steel, ft, -0.062, -0.122, 0.07); put(new THREE.BoxGeometry(0.012, 0.012, 0.34), steel, ft, 0.062, -0.122, 0.07);
      [-0.07, 0.015, 0.1, 0.17].forEach((z) => [-1, 1].forEach((s2) => put(new THREE.ConeGeometry(0.012, 0.045, 5).rotateX(Math.PI), steel, ft, s2 * 0.062, -0.145, z)));
      [-0.02, 0.02].forEach((x) => { const fp = put(new THREE.ConeGeometry(0.011, 0.07, 5), steel, ft, x, -0.115, 0.275); fp.rotation.x = Math.PI / 2 + 0.2; });
      return { th, kn, ft };
    };
    this.legL = mkLeg(-1); this.legR = mkLeg(1);

    /* ---- torso ---- */
    const torso = new THREE.Group(); torso.position.y = 0.08; hips.add(torso); this.torso = torso;
    const chest = put(profile([[0.001, 0.0], [0.17, 0.02], [0.19, 0.16], [0.215, 0.36], [0.215, 0.5], [0.165, 0.6], [0.09, 0.655], [0.001, 0.665]], 26), jacket, torso, 0, 0, 0, 1, 1, 0.74); this.chest = chest;
    put(new THREE.BoxGeometry(0.012, 0.52, 0.01), black, torso, 0, 0.35, 0.162);                                  // zipper
    put(new THREE.BoxGeometry(0.07, 0.055, 0.012), black, torso, 0.1, 0.46, 0.158);                                // chest pocket
    put(new THREE.BoxGeometry(0.05, 0.03, 0.01), cuff, torso, -0.1, 0.46, 0.16);                                   // logo patch
    const col = put(new THREE.TorusGeometry(0.09, 0.034, 10, 22), jacket, torso, 0, 0.63, 0); col.rotation.x = Math.PI / 2;
    const buff = put(new THREE.TorusGeometry(0.082, 0.032, 10, 22), buffM, torso, 0, 0.665, 0.01); buff.rotation.x = Math.PI / 2;
    put(new THREE.SphereGeometry(0.1, 14, 10), hood, torso, 0, 0.6, -0.1, 1.3, 0.8, 0.9);                          // hood lying on the back
    const belt = put(new THREE.TorusGeometry(0.19, 0.022, 8, 26), webbing, torso, 0, 0.03, 0, 1.0, 1, 0.8); belt.rotation.x = Math.PI / 2;
    put(new THREE.BoxGeometry(0.06, 0.05, 0.02), steel, torso, 0, 0.03, 0.16);
    [-0.15, 0.15].forEach((x, i) => { const cb = put(new THREE.TorusGeometry(0.025, 0.006, 6, 14), steel, torso, x, 0.0, 0.13); cb.rotation.y = 0.5 * (i ? -1 : 1); put(new THREE.CylinderGeometry(0.008, 0.008, 0.09, 6), steel, torso, x * 0.9, -0.01, 0.145); });
    const rope = put(new THREE.TorusGeometry(0.1, 0.022, 8, 20), red, torso, 0.26, 0.26, -0.18, 1, 1.2, 1); rope.rotation.y = Math.PI / 2;

    /* ---- backpack ---- */
    const bag = put(profile([[0.001, 0.0], [0.17, 0.02], [0.195, 0.14], [0.2, 0.36], [0.17, 0.52], [0.001, 0.54]], 22), packM, torso, 0, 0.05, -0.27, 1.05, 1.0, 0.82);
    put(new THREE.BoxGeometry(0.34, 0.1, 0.26), packDark, torso, 0, 0.62, -0.27);                                   // lid
    put(new THREE.BoxGeometry(0.34, 0.14, 0.2), packDark, torso, 0, 0.04, -0.27);                                   // base
    [-0.21, 0.21].forEach((x) => put(limb(0.05, 0.045, 0.24, 0.0), packDark, torso, x, 0.2, -0.26));                  // side pockets
    [0.18, 0.34, 0.5].forEach((y) => put(new THREE.BoxGeometry(0.44, 0.022, 0.012), webbing, torso, 0, y, -0.395));   // compression straps
    const mat = put(new THREE.CylinderGeometry(0.075, 0.075, 0.4, 14), roll, torso, 0, -0.07, -0.27); mat.rotation.z = Math.PI / 2;
    [-1, 1].forEach((sd) => { const st = put(new THREE.BoxGeometry(0.055, 0.5, 0.025), black, torso, sd * 0.125, 0.4, 0.15, 1, 1, 1); st.rotation.x = -0.1; put(new THREE.BoxGeometry(0.04, 0.03, 0.02), steel, torso, sd * 0.125, 0.3, 0.165); });
    [-1, 1].forEach((sd) => { const hw = put(new THREE.BoxGeometry(0.09, 0.07, 0.03), black, torso, sd * 0.2, 0.03, 0.02); hw.rotation.y = sd * 0.5; });   // hip belt wings

    /* ---- head ---- */
    put(limb(0.05, 0.055, 0.07, 0), skin, torso, 0, 0.7, 0.0);
    const head = new THREE.Group(); head.position.set(0, 0.8, 0.012); torso.add(head); this.head = head;
    put(new THREE.SphereGeometry(0.098, 22, 16), skin, head, 0, 0.0, 0, 0.93, 1.1, 1.0);
    put(new THREE.SphereGeometry(0.075, 18, 12), skin, head, 0, -0.065, 0.03, 0.95, 0.85, 1.0);                      // jaw
    put(new THREE.ConeGeometry(0.016, 0.045, 8), skin, head, 0, -0.01, 0.105).rotation.x = Math.PI / 2 + 0.25;       // nose
    [-1, 1].forEach((sd) => {
      put(new THREE.SphereGeometry(0.02, 8, 6), skin, head, sd * 0.093, -0.015, 0, 0.5, 1, 0.8);                      // ears
      put(new THREE.SphereGeometry(0.013, 10, 8), std('#f2f2f2', 0.3), head, sd * 0.035, 0.015, 0.088, 1, 1, 0.6);      // eyes
      put(new THREE.SphereGeometry(0.007, 8, 6), std('#2a1a10', 0.2), head, sd * 0.035, 0.015, 0.096);
      const br = put(new THREE.BoxGeometry(0.04, 0.008, 0.01), beard, head, sd * 0.035, 0.04, 0.09); br.rotation.z = sd * -0.12;
    });
    put(new THREE.SphereGeometry(0.083, 18, 12, 0, TAU, Math.PI * 0.42, Math.PI * 0.36), beard, head, 0, -0.045, 0.03, 0.98, 1.0, 1.04);   // short beard
    put(new THREE.BoxGeometry(0.05, 0.012, 0.012), beard, head, 0, -0.035, 0.1);                                      // moustache
    put(new THREE.SphereGeometry(0.1, 16, 10, Math.PI, Math.PI, Math.PI * 0.45, Math.PI * 0.4), hair, head, 0, 0.0, -0.012, 1, 1.1, 1.0);   // hair at the back
    put(new THREE.SphereGeometry(0.119, 24, 14, 0, TAU, 0, Math.PI * 0.46), helmM, head, 0, 0.028, -0.004, 1.0, 1.0, 1.06);
    const brim = put(new THREE.TorusGeometry(0.114, 0.008, 6, 26), helmM, head, 0, 0.04, 0, 1, 1.05, 1); brim.rotation.x = Math.PI / 2;
    [-1, 1].forEach((sd) => put(new THREE.BoxGeometry(0.014, 0.018, 0.05), vent, head, sd * 0.045, 0.125, 0.0));
    put(new THREE.BoxGeometry(0.014, 0.014, 0.12), vent, head, 0, 0.14, 0.0);
    const stripe = put(new THREE.TorusGeometry(0.12, 0.007, 6, 26, Math.PI), red, head, 0, 0.03, 0); stripe.rotation.y = Math.PI / 2;
    [-1, 1].forEach((sd) => { const cs = put(new THREE.BoxGeometry(0.006, 0.09, 0.006), black, head, sd * 0.088, -0.04, 0.02); cs.rotation.z = sd * 0.1; });   // chin straps
    put(new THREE.BoxGeometry(0.05, 0.016, 0.012), black, head, 0, -0.092, 0.075);
    put(new THREE.BoxGeometry(0.044, 0.03, 0.026), black, head, 0, 0.085, 0.118);                                    // headlamp
    put(new THREE.SphereGeometry(0.008, 8, 6), std('#fff6c8', 0.2, 0, { emissive: new THREE.Color('#ffe9a0'), emissiveIntensity: 0.5 }), head, 0, 0.085, 0.132);
    const gb = put(new THREE.TorusGeometry(0.121, 0.012, 6, 26), black, head, 0, 0.06, 0, 1, 1.02, 1); gb.rotation.x = Math.PI / 2;           // goggle strap
    put(new THREE.SphereGeometry(0.052, 16, 10), std('#6fb8e8', 0.08, 0.85), head, 0, 0.1, 0.108, 1.55, 0.78, 0.45).rotation.x = -0.5;          // goggles pushed up

    /* ---- arms ---- */
    const mkArm = (sd, gripping) => {
      const sh = new THREE.Group(); sh.position.set(sd * 0.265, 0.54, 0); torso.add(sh);
      put(new THREE.SphereGeometry(0.085, 14, 10), jacket, sh, 0, 0, 0);
      put(limb(0.075, 0.06, 0.26, 0.06), jacket, sh, 0, -0.16, 0);
      const el = new THREE.Group(); el.position.y = -0.31; sh.add(el);
      put(new THREE.SphereGeometry(0.06, 12, 8), jacket, el, 0, 0, 0);
      put(limb(0.058, 0.044, 0.25, 0.1), jacket, el, 0, -0.14, 0);
      put(limb(0.05, 0.05, 0.07, 0), cuff, el, 0, -0.285, 0);                                                      // glove cuff
      const hand = new THREE.Group(); hand.position.y = -0.34; el.add(hand);
      put(new THREE.BoxGeometry(0.09, 0.075, 0.045), glove, hand, 0, 0.0, 0.0);
      const thumb = put(limb(0.016, 0.014, 0.05, 0), glove, hand, sd * -0.05, 0.005, 0.02); thumb.rotation.z = sd * 0.9;
      for (let i = 0; i < 4; i++) {
        const f = put(limb(0.0145, 0.012, 0.055, 0), glove, hand, -0.033 + i * 0.022, -0.065, gripping ? 0.03 : 0.012);
        f.rotation.x = gripping ? -1.2 : -0.35;
      }
      return { sh, el, hand };
    };
    this.armL = mkArm(-1, false); this.armR = mkArm(1, true);

    /* ---- ice axe ---- */
    const axe = new THREE.Group(); axe.position.set(0, -0.07, 0.04); this.armR.hand.add(axe); this.axe = axe;
    put(new THREE.CylinderGeometry(0.013, 0.013, 0.92, 10), steel, axe, 0, 0.14, 0);
    put(new THREE.CylinderGeometry(0.019, 0.019, 0.3, 10), black, axe, 0, 0.0, 0);                                    // grip
    const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0.6, 0), new THREE.Vector3(-0.07, 0.65, 0), new THREE.Vector3(-0.15, 0.64, 0), new THREE.Vector3(-0.22, 0.58, 0)]);
    put(new THREE.TubeGeometry(curve, 14, 0.014, 6, false), steel, axe, 0, 0, 0);
    put(new THREE.ConeGeometry(0.014, 0.05, 6), steel, axe, -0.245, 0.565, 0).rotation.z = 0.9;
    const adze = put(new THREE.BoxGeometry(0.1, 0.012, 0.05), steel, axe, 0.06, 0.62, 0); adze.rotation.z = -0.12;
    put(new THREE.BoxGeometry(0.03, 0.05, 0.03), black, axe, 0.0, 0.6, 0);
    put(new THREE.ConeGeometry(0.014, 0.12, 8).rotateX(Math.PI), steel, axe, 0, -0.36, 0);
    const leash = put(new THREE.TorusGeometry(0.035, 0.005, 6, 14), red, axe, 0, 0.05, 0); leash.rotation.x = Math.PI / 2;

    // soft contact shadow
    const sh = new THREE.Mesh(new THREE.CircleGeometry(0.6, 22).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#000', transparent: true, opacity: 0.38, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5 }));
    sh.position.y = 0.04; g.add(sh);
    g.scale.setScalar(2.0);
    this.climber = new THREE.Group(); this.climber.add(g);
    this.group.add(this.climber);
    this.body = g; this.baseScale = 2.0; this.hips = hips; this.facing = 0;
  };

  P.animateClimber = function (dt) {
    const ph = this.phase, s = Math.sin(ph), c = Math.cos(ph), L = this.legL, R = this.legR;
    if (this.walking) {
      L.th.rotation.x = s * 0.55; R.th.rotation.x = -s * 0.55;
      const bl = Math.max(0, -c) * 0.95 + 0.14, br = Math.max(0, c) * 0.95 + 0.14;
      L.kn.rotation.x = bl; R.kn.rotation.x = br;
      L.ft.rotation.x = -L.th.rotation.x * 0.45 - bl * 0.45; R.ft.rotation.x = -R.th.rotation.x * 0.45 - br * 0.45;
      this.hips.rotation.y = s * 0.1; this.hips.rotation.z = c * 0.035; this.torso.rotation.y = -s * 0.13; this.torso.rotation.x = 0.17;
      this.hips.position.y = 0.98 + Math.abs(c) * 0.03;
      this.armL.sh.rotation.x = -s * 0.5; this.armL.el.rotation.x = -0.55;
      this.armR.sh.rotation.x = s * 0.3 - 0.5; this.armR.el.rotation.x = -0.85; this.axe.rotation.x = 0.1 - s * 0.12;
      this.head.rotation.y = s * 0.1; this.head.rotation.x = -0.14;
      this.chest.scale.y = 1;
    } else {
      const k = Math.min(1, dt * 6);
      [L.th, R.th, L.kn, R.kn, L.ft, R.ft, this.hips, this.armL.sh].forEach((j) => { j.rotation.x += (0 - j.rotation.x) * k; });
      this.hips.rotation.y += (0 - this.hips.rotation.y) * k; this.hips.rotation.z += (0 - this.hips.rotation.z) * k;
      L.th.rotation.x = -0.04; R.th.rotation.x = 0.06;
      this.armL.el.rotation.x = -0.3; this.armR.sh.rotation.x = -0.35; this.armR.el.rotation.x = -0.6; this.axe.rotation.x = 0.05;
      this.torso.rotation.x = 0.05 + Math.sin(ph) * 0.012; this.torso.rotation.y = Math.sin(ph * 0.4) * 0.04;
      this.hips.position.y = 0.98; this.head.rotation.x = 0.02; this.head.rotation.y = Math.sin(ph * 0.35) * 0.5;
      this.chest.scale.set(1 + Math.sin(ph) * 0.01, 1, 1 + Math.sin(ph) * 0.012);
    }
    // stooping to crawl through the tent door
    const k = this.crouch || 0;
    if (k > 0) {
      this.torso.rotation.x += k * 0.95; this.hips.position.y -= k * 0.32;
      [L, R].forEach((l) => { l.th.rotation.x -= k * 0.55; l.kn.rotation.x += k * 1.0; l.ft.rotation.x -= k * 0.1; });
      this.head.rotation.x -= k * 0.6; this.armL.sh.rotation.x -= k * 0.7; this.armR.sh.rotation.x -= k * 0.5; this.armL.el.rotation.x -= k * 0.2;
    }
  };
})();
