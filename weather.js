/* Sky, light and weather that follow the clock. Add ?hour=18.5 to the address to preview another time of day. */
(function () {
  const THREE = window.THREE;
  const col = (h) => new THREE.Color(h);

  // One row per keyframe. Everything between two rows is blended, so the day flows without jumps.
  // top / mid / hor: sky colours; fog; hemi: sky and ground light; sun: colour and strength; cloud: cover 0-1; snow: 0-1; mist: 0-1
  const KEYS = [
    { h: 0,    top: '#050b1c', mid: '#0b1a35', hor: '#18284a', fog: '#111d38', hs: '#5b73b3', hg: '#1a2030', hi: 0.62, sc: '#9db4ff', si: 0.41,  cloud: 0.35, snow: 0.35, mist: 0.10, cc: '#34435f' },
    { h: 4.5,  top: '#0a1530', mid: '#1d3560', hor: '#4a5f86', fog: '#3a4c70', hs: '#6a82bf', hg: '#242a38', hi: 0.47,  sc: '#a7bbff', si: 0.33,  cloud: 0.25, snow: 0.10, mist: 0.45, cc: '#4a5a7c' },
    { h: 5.6,  top: '#1d3a6b', mid: '#6a7fa8', hor: '#f0a37a', fog: '#b98f8c', hs: '#9fb4e0', hg: '#4a3f45', hi: 0.55,  sc: '#ffb27a', si: 0.61, cloud: 0.2,  snow: 0,    mist: 0.65, cc: '#f3b79a' },
    { h: 6.8,  top: '#3b78c4', mid: '#8fb8e0', hor: '#ffd6a8', fog: '#cdc6bb', hs: '#bcd2f0', hg: '#5a5a4c', hi: 0.66, sc: '#ffd7a8', si: 0.86, cloud: 0.15, snow: 0,    mist: 0.35, cc: '#ffe6cf' },
    { h: 9,    top: '#2f78d0', mid: '#78b4ec', hor: '#cfe4f4', fog: '#bad0e4', hs: '#cfe2ff', hg: '#5f6552', hi: 0.78,  sc: '#fff1d8', si: 1.07,  cloud: 0.15, snow: 0,    mist: 0.05, cc: '#ffffff' },
    { h: 12.5, top: '#1f6fd4', mid: '#6fb0f0', hor: '#c4def6', fog: '#bcd6ee', hs: '#d6e6ff', hg: '#64695a', hi: 0.82, sc: '#ffffff', si: 1.19, cloud: 0.3,  snow: 0,    mist: 0,    cc: '#ffffff' },
    { h: 15.5, top: '#2a6fc4', mid: '#7aaee0', hor: '#cddbe8', fog: '#b4c4d6', hs: '#c8d8f0', hg: '#5a5e52', hi: 0.74, sc: '#fff0d2', si: 0.94, cloud: 0.62, snow: 0.25, mist: 0.1,  cc: '#e8edf4' },
    { h: 17.4, top: '#3463a8', mid: '#b08a9c', hor: '#ffb070', fog: '#c4a090', hs: '#c4b4d0', hg: '#4c4448', hi: 0.62,  sc: '#ffb070', si: 0.82,  cloud: 0.45, snow: 0,    mist: 0.1,  cc: '#ffc9a0' },
    { h: 18.5, top: '#26396f', mid: '#8a5a86', hor: '#ff8a50', fog: '#8a6a7a', hs: '#9a8cc0', hg: '#3a3440', hi: 0.51, sc: '#ff8a4a', si: 0.49,  cloud: 0.35, snow: 0,    mist: 0.15, cc: '#ff9c78' },
    { h: 19.6, top: '#0f1c46', mid: '#2f3f78', hor: '#a05a6a', fog: '#3f4a72', hs: '#6a78b8', hg: '#262a3a', hi: 0.39,  sc: '#8a90c8', si: 0.29, cloud: 0.3,  snow: 0,    mist: 0.2,  cc: '#6a6d96' },
    { h: 21,   top: '#070f26', mid: '#101d3e', hor: '#22345a', fog: '#16264a', hs: '#5b73b3', hg: '#1a2030', hi: 0.62, sc: '#9db4ff', si: 0.41,  cloud: 0.4,  snow: 0.2,  mist: 0.15, cc: '#34435f' },
    { h: 24,   top: '#050b1c', mid: '#0b1a35', hor: '#18284a', fog: '#111d38', hs: '#5b73b3', hg: '#1a2030', hi: 0.62, sc: '#9db4ff', si: 0.41,  cloud: 0.35, snow: 0.35, mist: 0.10, cc: '#34435f' }
  ];
  KEYS.forEach((k) => { ['top', 'mid', 'hor', 'fog', 'hs', 'hg', 'sc', 'cc'].forEach((f) => { k[f] = col(k[f]); }); });

  const SKY_VS = 'varying vec3 vDir; void main(){ vDir = normalize(position); vec4 p = modelViewMatrix * vec4(position,1.0); gl_Position = projectionMatrix * p; }';
  const SKY_FS = [
    'uniform vec3 top; uniform vec3 mid; uniform vec3 hor; uniform vec3 fogc; uniform vec3 sunDir; uniform vec3 sunCol; uniform float sunGlow; uniform vec3 moonDir; uniform float moonAmt;',
    'varying vec3 vDir;',
    'void main(){',
    '  vec3 d = normalize(vDir); float h = d.y;',
    '  vec3 c = mix(hor, mid, smoothstep(0.0, 0.28, h)); c = mix(c, top, smoothstep(0.22, 0.85, h));',
    '  c = mix(c, fogc, 1.0 - smoothstep(-0.12, 0.0, h));',
    '  float s = max(dot(d, sunDir), 0.0);',
    '  c += sunCol * (pow(s, 6.0) * 0.35 + pow(s, 40.0) * 0.55) * sunGlow * (1.0 - smoothstep(0.35, 0.9, h) * 0.6);',
    '  c = mix(c, sunCol * 1.6, smoothstep(0.99955, 0.99985, s) * sunGlow);',
    '  float m = max(dot(d, moonDir), 0.0);',
    '  c += vec3(0.55, 0.62, 0.8) * pow(m, 60.0) * 0.25 * moonAmt;',
    '  c = mix(c, vec3(0.93, 0.95, 1.0), smoothstep(0.99965, 0.9998, m) * moonAmt);',
    '  gl_FragColor = vec4(c, 1.0);',
    '}'
  ].join('\n');

  function cloudTexture() {
    const cv = document.createElement('canvas'); cv.width = cv.height = 128; const g = cv.getContext('2d');
    [[64, 74, 46], [38, 68, 30], [92, 70, 32], [64, 52, 28], [50, 84, 24], [80, 84, 24]].forEach(([x, y, r]) => {
      const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(255,255,255,0.6)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    });
    return new THREE.CanvasTexture(cv);
  }

  function WX(scene, camera, R) {
    this.scene = scene; this.camera = camera; this.R = R;
    this.hemi = new THREE.HemisphereLight('#cfe2ff', '#2b303a', 0.95); scene.add(this.hemi);
    this.sun = new THREE.DirectionalLight('#fff0d6', 1.2); scene.add(this.sun); scene.add(this.sun.target);
    scene.fog = new THREE.Fog('#bcd6ee', R * 3, R * 9);

    this.skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { top: { value: new THREE.Color() }, mid: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, fogc: { value: new THREE.Color() },
        sunDir: { value: new THREE.Vector3(0, 1, 0) }, sunCol: { value: new THREE.Color() }, sunGlow: { value: 1 }, moonDir: { value: new THREE.Vector3(0, -1, 0) }, moonAmt: { value: 0 } },
      vertexShader: SKY_VS, fragmentShader: SKY_FS
    });
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(2400, 40, 20), this.skyMat); this.dome.renderOrder = -10; this.dome.frustumCulled = false; scene.add(this.dome);

    const sp = new Float32Array(1100 * 3);
    for (let i = 0; i < 1100; i++) {
      const u = Math.random() * 2 - 1, a = Math.random() * Math.PI * 2, r = Math.sqrt(1 - u * u);
      sp[i * 3] = Math.cos(a) * r * 2200; sp[i * 3 + 1] = Math.abs(u) * 2200 * 0.98 + 40; sp[i * 3 + 2] = Math.sin(a) * r * 2200;
    }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
    this.stars = new THREE.Points(sg, new THREE.PointsMaterial({ color: '#ffffff', size: 1.9, sizeAttenuation: false, transparent: true, opacity: 0, depthWrite: false, fog: false }));
    this.stars.renderOrder = -9; this.stars.frustumCulled = false; scene.add(this.stars);

    const tex = cloudTexture(); this.clouds = [];
    for (let i = 0; i < 18; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, opacity: 0, depthWrite: false, fog: false }));
      const a = (i / 18) * Math.PI * 2 + (i % 3) * 0.3, r = R * (1.5 + (i % 5) * 0.55);
      s.userData = { a, r, y: R * (0.55 + (i % 4) * 0.2), v: 0.004 + (i % 3) * 0.0015, rank: (i + 0.5) / 18 };
      s.scale.set(R * 2.4, R * 1.5, 1); scene.add(s); this.clouds.push(s);
    }

    this.SN = 1400; const np = new Float32Array(this.SN * 3), ext = R * 2.4;
    for (let i = 0; i < this.SN; i++) { np[i * 3] = (Math.random() - 0.5) * ext; np[i * 3 + 1] = Math.random() * R * 1.4; np[i * 3 + 2] = (Math.random() - 0.5) * ext; }
    this.snowGeo = new THREE.BufferGeometry(); this.snowGeo.setAttribute('position', new THREE.BufferAttribute(np, 3)); this.ext = ext;
    this.snow = new THREE.Points(this.snowGeo, new THREE.PointsMaterial({ color: '#ffffff', size: R * 0.011, transparent: true, opacity: 0, depthWrite: false }));
    this.snow.frustumCulled = false; scene.add(this.snow);

    const q = new URLSearchParams(location.search).get('hour');
    this.fixed = q !== null && q !== '' && !isNaN(parseFloat(q)) ? parseFloat(q) : null;
    this.label = ''; this.state = {};
    this.tmp = { a: new THREE.Color(), b: new THREE.Color() };
    this.setHour = (h) => { this.fixed = h; };
  }

  WX.prototype.hour = function () {
    if (this.fixed !== null) return ((this.fixed % 24) + 24) % 24;
    const d = new Date(); return d.getHours() + d.getMinutes() / 60 + d.getSeconds() / 3600;
  };

  WX.prototype.sample = function (h) {
    let i = 0; while (i < KEYS.length - 2 && h >= KEYS[i + 1].h) i++;
    const a = KEYS[i], b = KEYS[i + 1], k = Math.max(0, Math.min(1, (h - a.h) / (b.h - a.h))), e = k * k * (3 - 2 * k), out = {};
    ['top', 'mid', 'hor', 'fog', 'hs', 'hg', 'sc', 'cc'].forEach((f) => { out[f] = new THREE.Color().lerpColors(a[f], b[f], e); });
    ['hi', 'si', 'cloud', 'snow', 'mist'].forEach((f) => { out[f] = a[f] + (b[f] - a[f]) * e; });
    return out;
  };

  WX.prototype.update = function (dt, clock) {
    const h = this.hour(), s = this.sample(h), R = this.R, cam = this.camera;
    // sun and moon on their arcs: sunrise at 6, sunset at 18
    const dirAt = (hr, maxEl) => { const az = Math.PI * ((hr - 6) / 12), e = maxEl * Math.sin(az), ce = Math.cos(e); return new THREE.Vector3(ce * Math.cos(az), Math.sin(e), ce * Math.sin(az) * 0.85 + 0.15).normalize(); };
    const sunDir = dirAt(h, 1.08), moonDir = dirAt((h + 12) % 24, 0.9);
    const night = 1 - Math.max(0, Math.min(1, (sunDir.y + 0.12) / 0.3));
    const moonUp = Math.max(0, Math.min(1, (moonDir.y + 0.05) / 0.2));
    const u = this.skyMat.uniforms;
    u.top.value.copy(s.top); u.mid.value.copy(s.mid); u.hor.value.copy(s.hor); u.fogc.value.copy(s.fog);
    u.sunDir.value.copy(sunDir); u.sunCol.value.copy(s.sc); u.sunGlow.value = Math.max(0, Math.min(1, (sunDir.y + 0.08) / 0.2)) * (1 - s.cloud * 0.45);
    u.moonDir.value.copy(moonDir); u.moonAmt.value = night * moonUp;
    this.dome.position.copy(cam.position); this.stars.position.copy(cam.position);
    this.stars.material.opacity = Math.max(0, night - 0.1) * (1 - s.cloud * 0.6);

    // lights: sun by day, moon by night
    const key = night > 0.5 ? moonDir : sunDir;
    this.sun.position.set(key.x * R * 3, Math.max(0.12, key.y) * R * 3, key.z * R * 3); this.sun.target.position.set(0, 0, 0);
    this.sun.color.copy(s.sc); this.sun.intensity = s.si * (1 - s.cloud * 0.35) * (night > 0.5 ? 0.55 : 1);
    this.hemi.color.copy(s.hs); this.hemi.groundColor.copy(s.hg); this.hemi.intensity = s.hi;

    // mist thickens fog at dawn
    const fog = this.scene.fog; fog.color.copy(s.fog);
    fog.near = R * (3 - 1.9 * s.mist); fog.far = R * (9 - 5.5 * s.mist) - s.snow * R * 1.2;

    // clouds
    const cover = s.cloud;
    this.clouds.forEach((c) => {
      const d = c.userData; d.a += d.v * dt; c.position.set(Math.cos(d.a) * d.r, d.y, Math.sin(d.a) * d.r);
      const on = Math.max(0, Math.min(1, (cover * 1.25 - d.rank * 0.9) * 2.2));
      c.material.opacity = on * (0.34 + cover * 0.4); c.material.color.copy(s.cc);
    });

    // snow
    const sn = s.snow; this.snow.material.opacity = Math.min(0.85, sn * 1.8);
    const pa = this.snowGeo.attributes.position.array, top = R * 1.4, ext = this.ext;
    if (sn > 0.02) {
      for (let i = 0; i < this.SN; i++) {
        pa[i * 3 + 1] -= dt * R * (0.05 + (i % 5) * 0.012) * (0.6 + sn); pa[i * 3] += Math.sin(clock * 0.8 + i) * dt * R * 0.012;
        if (pa[i * 3 + 1] < 0) { pa[i * 3 + 1] = top; }
      }
      this.snowGeo.attributes.position.needsUpdate = true;
    }

    this.lineGlow = night * 0.9 + (1 - night) * s.mist * 0.2;
    this.night = night;
    // label for the header
    const hh = Math.floor(h), mm = Math.floor((h - hh) * 60);
    let phase;
    if (night > 0.7) phase = 'Night'; else if (h < 9.5 && sunDir.y < 0.3) phase = h < 7.5 ? 'Dawn' : 'Early morning';
    else if (h < 11.5) phase = 'Morning'; else if (h < 14.5) phase = 'Midday'; else if (h < 16.8) phase = 'Afternoon';
    else if (h < 18.2) phase = 'Golden hour'; else if (h < 19.8) phase = 'Sunset'; else phase = 'Dusk';
    let cond = sn > 0.2 ? 'snow flurries' : cover > 0.55 ? 'overcast' : cover > 0.28 ? 'scattered cloud' : 'clear';
    if (s.mist > 0.4) cond = 'mist, ' + cond;
    this.label = (hh < 10 ? '0' : '') + hh + ':' + (mm < 10 ? '0' : '') + mm + ' · ' + phase + ' · ' + cond;
  };

  window.WX = WX;
})();
