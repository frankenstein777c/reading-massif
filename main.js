/* Renderer, camera, picking, labels. Exposes window.APP */
(function () {
  const { THREE, Mountain } = window.MT;
  const canvas = document.getElementById('c');
  const wrap = document.getElementById('stage');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  const scene = new THREE.Scene();
  // realistic dusk sky behind the blueprint mountain
  const sky = document.createElement('canvas'); sky.width = 4; sky.height = 256; const sg = sky.getContext('2d');
  const grad = sg.createLinearGradient(0, 0, 0, 256); grad.addColorStop(0, '#07162b'); grad.addColorStop(0.5, '#173a5e'); grad.addColorStop(0.82, '#46709a'); grad.addColorStop(1, '#a9bfd0');
  sg.fillStyle = grad; sg.fillRect(0, 0, 4, 256);
  scene.background = new THREE.CanvasTexture(sky);
  scene.fog = new THREE.Fog('#3d6288', 260, 560);
  const camera = new THREE.PerspectiveCamera(46, 1, 0.5, 900);
  scene.add(new THREE.HemisphereLight('#cfe2ff', '#2b303a', 0.95));
  const sun = new THREE.DirectionalLight('#fff0d6', 1.15); sun.position.set(60, 90, 40); scene.add(sun);

  const controls = new THREE.OrbitControls(camera, canvas);
  controls.enableDamping = true; controls.dampingFactor = 0.08;
  controls.maxPolarAngle = Math.PI * 0.49; controls.minDistance = 10; controls.maxDistance = 260;
  controls.autoRotateSpeed = 0.5;

  const mountains = {
    books: new Mountain('books', { H: 46, seed: 7, ridge: 0.16, lobes: 5, phase: 0.6, a0: -1.2, turns: 3.2, low: '#0b2e52', high: '#1d5b92', line: '#5cc8ff', lineHi: '#c8ecff' })
  };
  Object.values(mountains).forEach((m) => { m.group.visible = false; scene.add(m.group); });

  // selection ring
  const selRing = new THREE.Mesh(new THREE.RingGeometry(2.3, 2.6, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.95, side: THREE.DoubleSide }));
  selRing.visible = false; scene.add(selRing);

  // snow
  const SN = 520, sp = new Float32Array(SN * 3);
  for (let i = 0; i < SN; i++) { sp[i * 3] = (Math.random() - 0.5) * 170; sp[i * 3 + 1] = Math.random() * 80; sp[i * 3 + 2] = (Math.random() - 0.5) * 170; }
  const snowGeo = new THREE.BufferGeometry(); snowGeo.setAttribute('position', new THREE.BufferAttribute(sp, 3));
  const snow = new THREE.Points(snowGeo, new THREE.PointsMaterial({ color: '#ffffff', size: 0.45, transparent: true, opacity: 0.75, depthWrite: false }));
  snow.frustumCulled = false; scene.add(snow);

  // drifting cloud banks
  const cc = document.createElement('canvas'); cc.width = cc.height = 128; const cg = cc.getContext('2d');
  [[64, 70, 46], [40, 62, 30], [92, 64, 32], [64, 50, 28]].forEach(([x, y, r]) => { const g = cg.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, 'rgba(255,255,255,0.55)'); g.addColorStop(1, 'rgba(255,255,255,0)'); cg.fillStyle = g; cg.fillRect(0, 0, 128, 128); });
  const cloudTex = new THREE.CanvasTexture(cc), clouds = [];
  for (let i = 0; i < 9; i++) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: cloudTex, transparent: true, opacity: 0.28 + (i % 3) * 0.06, depthWrite: false, fog: false }));
    const a = (i / 9) * Math.PI * 2, r = 80 + (i % 4) * 14; sp.userData = { a, r, y: 18 + (i % 5) * 7, v: 0.012 + (i % 3) * 0.004 };
    sp.scale.set(70, 70, 1); scene.add(sp); clouds.push(sp);
  }

  const APP = { mountains, active: null, selected: -1, follow: false, listeners: [] };
  const emit = () => APP.listeners.forEach((f) => f());
  APP.onChange = (f) => APP.listeners.push(f);

  /* ---------- camera tween ---------- */
  let tw = null, idle = 0;
  function flyTo(target, dist, instant) {
    const dir = camera.position.clone().sub(controls.target).normalize(); dir.y = Math.max(dir.y, 0.35); dir.normalize();
    const toP = target.clone().add(dir.multiplyScalar(dist));
    if (instant) { camera.position.copy(toP); controls.target.copy(target); controls.update(); return; }
    tw = { t: 0, dur: 1.2, fp: camera.position.clone(), ft: controls.target.clone(), tp: toP, tt: target.clone() };
  }
  controls.addEventListener('start', () => { tw = null; idle = 0; controls.autoRotate = false; });
  APP.flyToCamp = (idx) => { const c = APP.active.camps[idx]; flyTo(c.pos.clone().add(new THREE.Vector3(0, 3, 0)), 34); };
  APP.flyToClimber = () => flyTo(APP.active.climber.position.clone().add(new THREE.Vector3(0, 2.2, 0)), 20);
  APP.reset = () => { flyTo(new THREE.Vector3(0, APP.active.H * 0.35, 0), 150); };
  APP.setSpin = (on) => { APP.spin = on; if (!on) controls.autoRotate = false; };
  APP.spin = true;

  APP.setActive = (kind, instant) => {
    Object.entries(mountains).forEach(([k, m]) => { m.group.visible = k === kind; });
    APP.active = mountains[kind]; APP.selected = -1; selRing.visible = false;
    camera.position.set(110, 80, 110); controls.target.set(0, APP.active.H * 0.35, 0); controls.update();
    flyTo(new THREE.Vector3(0, APP.active.H * 0.35, 0), instant ? 150 : 150, true);
    emit();
  };
  APP.select = (idx, fly) => {
    APP.selected = idx;
    if (idx >= 0) { const c = APP.active.camps[idx]; selRing.position.copy(c.pos).add(new THREE.Vector3(0, 0.2, 0)); selRing.visible = true; if (fly) APP.flyToCamp(idx); }
    else selRing.visible = false;
    emit();
  };

  /* ---------- picking ---------- */
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(); let down = null;
  canvas.addEventListener('pointerdown', (e) => { down = [e.clientX, e.clientY]; });
  canvas.addEventListener('pointerup', (e) => {
    if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 6) return;
    const r = canvas.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const hits = ray.intersectObjects(APP.active.hitMeshes, false);
    if (hits.length) APP.select(hits[0].object.userData.camp, false); else APP.select(-1);
  });

  /* ---------- floating labels ---------- */
  const labelsEl = document.getElementById('labels'), pool = {};
  function tag(key, text, cls, world) {
    let el = pool[key];
    if (!el) { el = document.createElement('div'); el.className = 'tag ' + cls; labelsEl.appendChild(el); pool[key] = el; }
    if (el._t !== text) { el.textContent = text; el._t = text; }
    el._used = true; el._w = world;
  }
  const v3 = new THREE.Vector3();
  function placeTags() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    Object.keys(pool).forEach((k) => {
      const el = pool[k];
      if (!el._used) { el.style.display = 'none'; return; }
      v3.copy(el._w).project(camera);
      if (v3.z > 1 || Math.abs(v3.x) > 1.1 || Math.abs(v3.y) > 1.1) { el.style.display = 'none'; el._used = false; return; }
      el.style.display = 'block';
      el.style.transform = 'translate(-50%,-100%) translate(' + ((v3.x * 0.5 + 0.5) * w).toFixed(1) + 'px,' + ((-v3.y * 0.5 + 0.5) * h).toFixed(1) + 'px)';
      el._used = false;
    });
  }
  function updateTags() {
    const m = APP.active; if (!m) return;
    Object.values(pool).forEach((e) => { e._used = false; });
    tag('you', 'YOU · ' + m.items[m.atIdx].elev.toLocaleString() + ' m', 'you', m.climber.position.clone().add(new THREE.Vector3(0, 7.2, 0)));
    if (m.nextIdx >= 0) { const c = m.camps[m.nextIdx]; tag('next', 'NEXT · ' + c.it.title, 'next', c.pos.clone().add(new THREE.Vector3(0, 8, 0))); }
    m.camps.forEach((c) => { if (m.st(c.it) === 'reading') tag('r' + c.it.idx, 'READING · ' + c.it.title, 'read', c.pos.clone().add(new THREE.Vector3(0, 5.4, 0))); });
    m.selIdx = APP.selected;
    if (APP.selected >= 0 && !(m.camps[APP.selected].plate && m.camps[APP.selected].plate.visible)) { const c = m.camps[APP.selected]; tag('sel', c.it.title, 'sel', c.pos.clone().add(new THREE.Vector3(0, 6.2, 0))); }
    // hide labels that belong to a hidden state
    Object.keys(pool).forEach((k) => { if (k !== 'you' && k !== 'next' && k !== 'sel' && !/^r\d+$/.test(k)) return; });
  }

  /* ---------- loop ---------- */
  let last = performance.now(), clock = 0;
  function resize() {
    const w = wrap.clientWidth, h = wrap.clientHeight;
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
  }
  window.addEventListener('resize', resize); resize();

  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now; clock += dt;
    const m = APP.active;
    if (m) {
      m.update(dt, clock, camera.position);
      if (tw) {
        tw.t += dt / tw.dur; const k = Math.min(1, tw.t), e = k * k * (3 - 2 * k);
        camera.position.lerpVectors(tw.fp, tw.tp, e); controls.target.lerpVectors(tw.ft, tw.tt, e);
        if (k >= 1) tw = null;
      } else if (APP.follow && m.walking) {
        const before = controls.target.clone();
        controls.target.lerp(m.climber.position.clone().add(new THREE.Vector3(0, 3, 0)), Math.min(1, dt * 3));
        camera.position.add(controls.target.clone().sub(before));
      }
      idle += dt; if (idle > 6 && APP.spin && !tw) controls.autoRotate = true;
      if (APP.selected >= 0) { selRing.rotation.y += dt; const s = 1 + 0.08 * Math.sin(clock * 4); selRing.scale.set(s, 1, s); }
      updateTags();
    }
    controls.update();
    const pa = snowGeo.attributes.position.array;
    for (let i = 0; i < SN; i++) { pa[i * 3 + 1] -= dt * (2.5 + (i % 5) * 0.6); pa[i * 3] += Math.sin(clock + i) * dt * 0.8; if (pa[i * 3 + 1] < 0) pa[i * 3 + 1] = 80; }
    snowGeo.attributes.position.needsUpdate = true;
    clouds.forEach((c) => { const u = c.userData; u.a += u.v * dt; c.position.set(Math.cos(u.a) * u.r, u.y, Math.sin(u.a) * u.r); });
    renderer.render(scene, camera);
    placeTags();
    requestAnimationFrame(frame);
  }
  APP.start = () => requestAnimationFrame(frame);
  APP.camera = camera; APP.controls = controls; APP.renderer = renderer; APP.scene = scene;
  window.APP = APP;
})();
