/* Emresan Un — scroll ile ilerleyen 3D "buğdaydan una" hikâyesi (three.js r147)
   Sahnedeki her şey scroll ilerlemesinin (p: 0..1) saf fonksiyonudur; geri kaydırınca da doğru oynar. */
(function () {
  const T = window.THREE;
  const sec = document.getElementById('story');
  const cv = document.getElementById('storyCv');
  if (!T || !sec || !cv) { document.documentElement.classList.add('no3d'); return; }
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const small = Math.min(innerWidth, innerHeight) < 700;
  const rnd = (() => { let s = 7; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
  const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
  const sm = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

  let r;
  try {
    r = new T.WebGLRenderer({ canvas: cv, antialias: !small, powerPreference: 'high-performance' });
  } catch (e) { document.documentElement.classList.add('no3d'); return; }
  r.setPixelRatio(Math.min(devicePixelRatio, small ? 1.5 : 2));
  r.outputEncoding = T.sRGBEncoding;
  r.toneMapping = T.ACESFilmicToneMapping;
  r.toneMappingExposure = 1.05;
  r.shadowMap.enabled = !small;
  r.shadowMap.type = T.PCFSoftShadowMap;

  const sc = new T.Scene();
  const cam = new T.PerspectiveCamera(42, 1, 0.03, 120);

  /* ---------- gökyüzü (renk geçişli küre) ---------- */
  const skyU = { top: { value: new T.Color() }, hor: { value: new T.Color() }, sun: { value: new T.Color() } };
  const sky = new T.Mesh(new T.SphereGeometry(80, 32, 16), new T.ShaderMaterial({
    side: T.BackSide, depthWrite: false, uniforms: skyU,
    vertexShader: 'varying vec3 vP;void main(){vP=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'uniform vec3 top,hor,sun;varying vec3 vP;void main(){float h=clamp(vP.y*1.6,0.,1.);vec3 c=mix(hor,top,pow(h,.7));float s=pow(max(dot(vP,normalize(vec3(-.25,.12,-1.))),0.),40.);gl_FragColor=vec4(c+sun*s,1.);}'
  }));
  sc.add(sky);
  sc.fog = new T.Fog(0xe8a25a, 8, 34);

  /* ---------- ışıklar ---------- */
  const hemi = new T.HemisphereLight(0xffd59a, 0x3a2614, 0.75); sc.add(hemi);
  const sunL = new T.DirectionalLight(0xffb56b, 2.4);
  sunL.position.set(-4, 3.2, -12); sc.add(sunL);
  sunL.castShadow = !small;
  sunL.shadow.mapSize.set(1024, 1024);
  Object.assign(sunL.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 1, far: 30 });
  sunL.shadow.bias = -0.0008;
  const key = new T.DirectionalLight(0xfff2de, 0.0); key.position.set(2, 5, 4); sc.add(key);

  /* ---------- zemin ---------- */
  const ground = new T.Mesh(new T.PlaneGeometry(120, 120), new T.MeshStandardMaterial({ color: 0x8a6431, roughness: 1 }));
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; sc.add(ground);

  /* ---------- buğday malzemeleri ---------- */
  const stemMat = new T.MeshStandardMaterial({ color: 0xd8a64e, roughness: 0.75 });
  const earMat = new T.MeshStandardMaterial({ color: 0xcf9a3e, roughness: 0.6 });
  const grainMat = new T.MeshStandardMaterial({ color: 0xc8893a, roughness: 0.45 });

  // tek tane: hafif basık elipsoit
  const grainGeo = new T.SphereGeometry(0.011, 10, 8); grainGeo.scale(1, 1.75, 0.85);
  // tarla başağı: sivri uçlu torna gövdesi
  const earPts = []; for (let i = 0; i <= 12; i++) { const t = i / 12; earPts.push(new T.Vector2(0.017 * Math.sin(Math.PI * Math.pow(t, 0.8)) * (1 - 0.25 * t), t * 0.13)); }
  const earGeo = new T.LatheGeometry(earPts, 8);
  const stemGeo = new T.CylinderGeometry(0.0035, 0.005, 1, 5, 1, true); stemGeo.translate(0, 0.5, 0);

  /* ---------- tarla (instanced) ---------- */
  const STONE = new T.Vector3(0, 0, -2);
  const N = small ? 1400 : 3200;
  const stems = new T.InstancedMesh(stemGeo, stemMat, N);
  const ears = new T.InstancedMesh(earGeo, earMat, N);
  stems.castShadow = ears.castShadow = !small;
  const field = [];
  for (let i = 0; i < N; i++) {
    let x, z;
    do { const d = Math.pow(rnd(), 1.7); x = (rnd() - 0.5) * (6 + 16 * d); z = 5 - d * 27; }
    while (Math.hypot(x - STONE.x, z - STONE.z) < 1.9 || (Math.abs(x) < 0.7 && z > -0.6) );
    field.push({ x, z, h: 0.85 + rnd() * 0.45, ph: rnd() * 6.28, lean: (rnd() - 0.5) * 0.2, yaw: rnd() * 6.28 });
  }
  sc.add(stems, ears);
  const UP = new T.Vector3(), M = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Euler(), S = new T.Vector3(), P = new T.Vector3();
  const tipOf = (f, t) => {
    const w = reduce ? 0 : 0.09 * Math.sin(t * 1.3 + f.x * 0.5 + f.z * 0.35 + f.ph * 0.3);
    E.set(f.lean + w, f.yaw, w * 0.6);
    return E;
  };
  function updField(t, fade) {
    for (let i = 0; i < N; i++) {
      const f = field[i];
      const dc = Math.hypot(f.x - cam.position.x, f.z - cam.position.z);
      const fd = fade * sm(0.55, 1.15, dc + (cam.position.y > 1.9 ? 1 : 0));
      tipOf(f, t); Q.setFromEuler(E);
      S.set(1, f.h * fd, 1); P.set(f.x, 0, f.z);
      M.compose(P, Q, S); stems.setMatrixAt(i, M);
      // başak, sapın ucunda
      const up = UP.set(0, f.h * fd, 0).applyQuaternion(Q);
      P.set(f.x + up.x, up.y, f.z + up.z); S.set(fd, fd, fd);
      M.compose(P, Q, S); ears.setMatrixAt(i, M);
    }
    stems.instanceMatrix.needsUpdate = ears.instanceMatrix.needsUpdate = true;
  }

  /* ---------- kahraman başak (yakın çekim) ---------- */
  const HERO = new T.Group(); HERO.position.set(0, 0, 0.6); sc.add(HERO);
  const heroStem = new T.Mesh(new T.CylinderGeometry(0.004, 0.006, 1.5, 8, 1, true), stemMat);
  heroStem.position.y = 0.75; HERO.add(heroStem);
  const heroGrains = [];
  const EAR_BASE = 1.5;
  for (let i = 0; i < 30; i++) {
    const row = i % 2, k = Math.floor(i / 2);
    const g = new T.Mesh(grainGeo, grainMat); g.castShadow = true;
    const y = EAR_BASE + 0.012 + k * 0.0125;
    const a = row ? 0.9 : -0.9, rr = 0.012 * (1 - k / 22);
    g.position.set(Math.sin(a) * rr, y, Math.cos(a) * rr * 0.6);
    g.rotation.set(0.35 * Math.cos(a), 0, -0.45 * Math.sin(a));
    g.scale.setScalar(1 - k / 30);
    HERO.add(g);
    const awn = new T.Mesh(new T.CylinderGeometry(0.0004, 0.0007, 0.11, 3), earMat);
    awn.position.set(g.position.x * 1.6, y + 0.055, g.position.z * 1.6);
    awn.rotation.z = -Math.sin(a) * 0.25; awn.rotation.x = Math.cos(a) * 0.15;
    HERO.add(awn);
    heroGrains.push({ m: g, awn, home: g.position.clone(), homeR: g.rotation.clone(), when: 0.36 + (29 - i) / 29 * 0.1 + rnd() * 0.01 });
  }
  HERO.rotation.z = 0.06;

  /* ---------- taş değirmen ---------- */
  function stoneTex() {
    const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d');
    x.fillStyle = '#9b958a'; x.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 9000; i++) { const v = 120 + Math.random() * 70 | 0; x.fillStyle = `rgba(${v},${v - 4},${v - 12},.35)`; x.fillRect(Math.random() * 512, Math.random() * 512, 2, 2); }
    // klasik değirmen taşı oluk deseni: 8 bölüm, bölüm başına paralel oluklar
    x.translate(256, 256); x.strokeStyle = 'rgba(40,36,30,.55)'; x.lineWidth = 3;
    for (let s = 0; s < 8; s++) {
      x.save(); x.rotate(s * Math.PI / 4);
      for (let j = 0; j < 7; j++) { x.beginPath(); x.moveTo(30 + j * 4, -10 + j * 14); x.lineTo(250, -60 + j * 14); x.stroke(); }
      x.restore();
    }
    x.fillStyle = '#3a342c'; x.beginPath(); x.arc(0, 0, 30, 0, 7); x.fill();
    const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; return t;
  }
  const sTex = stoneTex();
  const stoneMat = new T.MeshStandardMaterial({ color: 0xffffff, map: sTex, roughness: 0.92, bumpMap: sTex, bumpScale: 0.02 });
  const sideMat = new T.MeshStandardMaterial({ color: 0x8d877c, roughness: 0.95 });
  const woodMat = new T.MeshStandardMaterial({ color: 0x6b4428, roughness: 0.8 });
  const MILL = new T.Group(); MILL.position.copy(STONE); sc.add(MILL);
  const base = new T.Mesh(new T.CylinderGeometry(1.12, 1.18, 0.32, 40), woodMat); base.position.y = 0.16; base.castShadow = base.receiveShadow = true; MILL.add(base);
  const lower = new T.Mesh(new T.CylinderGeometry(0.92, 0.92, 0.22, 48), [sideMat, stoneMat, sideMat]); lower.position.y = 0.43; lower.castShadow = lower.receiveShadow = true; MILL.add(lower);
  // üst taş: ortası delik halka
  const ringPts = [new T.Vector2(0.11, 0), new T.Vector2(0.9, 0), new T.Vector2(0.9, 0.2), new T.Vector2(0.11, 0.2)];
  const upper = new T.Mesh(new T.LatheGeometry(ringPts, 48), sideMat); upper.position.y = 0.545; upper.castShadow = true; MILL.add(upper);
  const upperTop = new T.Mesh(new T.RingGeometry(0.11, 0.9, 48, 1), stoneMat); upperTop.rotation.x = -Math.PI / 2; upperTop.position.y = 0.2; upper.add(upperTop);
  // un oluğu (önde, kameraya bakan)
  const spout = new T.Mesh(new T.BoxGeometry(0.22, 0.05, 0.42), woodMat);
  spout.position.set(0, 0.36, 1.25); spout.rotation.x = 0.42; spout.castShadow = true; MILL.add(spout);
  const SPOUT = new T.Vector3(0, 0.27, 1.44).add(STONE);
  const HOPPER = new T.Vector3(0, 0.78, 0).add(STONE);

  /* ---------- tarladan değirmene akan taneler (instanced) ---------- */
  const G = small ? 160 : 320;
  const flow = new T.InstancedMesh(grainGeo, grainMat, G);
  const flows = [];
  for (let i = 0; i < G; i++) {
    const f = field[(rnd() * N) | 0];
    const a = rnd() * 6.28, rad = 2.5 + rnd() * 3.5;
    const start = new T.Vector3(STONE.x + Math.cos(a) * rad, 0.9 + rnd() * 0.4, STONE.z + Math.sin(a) * rad * 0.8);
    const ctrl = start.clone().lerp(HOPPER, 0.5); ctrl.y += 0.9 + rnd() * 0.6;
    flows.push({ c: new T.QuadraticBezierCurve3(start, ctrl, HOPPER.clone().add(new T.Vector3((rnd() - .5) * .08, 0, (rnd() - .5) * .08))), t0: 0.37 + rnd() * 0.2, rot: rnd() * 6 });
  }
  sc.add(flow);
  function updFlow(p) {
    for (let i = 0; i < G; i++) {
      const f = flows[i], t = (p - f.t0) / 0.09;
      if (t <= 0 || t >= 1) { M.makeScale(0, 0, 0); }
      else { f.c.getPoint(t * t * (3 - 2 * t), P); E.set(f.rot + t * 8, f.rot * 2, t * 5); Q.setFromEuler(E); M.compose(P, Q, S.set(1, 1, 1)); }
      flow.setMatrixAt(i, M);
    }
    flow.instanceMatrix.needsUpdate = true;
  }

  /* ---------- un parçacıkları (GPU'da, p'nin fonksiyonu) ---------- */
  function dotTex() {
    const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
    const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.45, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new T.CanvasTexture(c);
  }
  const dot = dotTex();
  const HEAP = new T.Vector3(0, 0, -0.25), HR = 0.62, HH = 0.42;
  function flourPoints(n, kind) {
    const A = new Float32Array(n * 3), B = new Float32Array(n * 3), Tm = new Float32Array(n), R = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      R[i] = rnd();
      if (kind === 'stream') {
        A.set([SPOUT.x + (rnd() - .5) * .14, SPOUT.y, SPOUT.z + (rnd() - .5) * .06], i * 3);
        const rr = HR * Math.sqrt(rnd()), aa = rnd() * 6.28;
        B.set([HEAP.x + Math.cos(aa) * rr, HH * Math.pow(1 - rr / HR, 1.25) + 0.01, HEAP.z + Math.sin(aa) * rr], i * 3);
        Tm[i] = 0.56 + rnd() * 0.32;
      } else { // ince toz bulutu: yığından yükselir, sonra ekranı kaplar
        const aa = rnd() * 6.28, rr = rnd() * 0.9;
        A.set([HEAP.x + Math.cos(aa) * rr * 0.5, 0.05 + rnd() * .2, HEAP.z + Math.sin(aa) * rr * 0.5], i * 3);
        B.set([HEAP.x + Math.cos(aa) * (0.6 + rr * 1.6), 0.5 + rnd() * 1.3, HEAP.z + Math.sin(aa) * (0.6 + rr * 1.6) + 0.5], i * 3);
        Tm[i] = 0.66 + rnd() * 0.3;
      }
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(A, 3));
    g.setAttribute('aB', new T.BufferAttribute(B, 3));
    g.setAttribute('aT', new T.BufferAttribute(Tm, 1));
    g.setAttribute('aR', new T.BufferAttribute(R, 1));
    const m = new T.ShaderMaterial({
      transparent: true, depthWrite: false,
      uniforms: { uP: { value: 0 }, uPix: { value: r.getPixelRatio() * innerHeight * 0.5 }, uTex: { value: dot }, uSize: { value: kind === 'stream' ? 0.016 : 0.07 }, uDur: { value: kind === 'stream' ? 0.045 : 0.12 }, uA: { value: kind === 'stream' ? 0.95 : 0.22 }, uDust: { value: kind === 'stream' ? 0 : 1 } },
      vertexShader: `attribute vec3 aB;attribute float aT,aR;uniform float uP,uPix,uSize,uDur,uDust;varying float vA;
        void main(){float t=clamp((uP-aT)/uDur,0.,1.);float on=step(aT,uP);
        vec3 p=position;
        if(uDust<.5){p.xz=mix(position.xz,aB.xz,t);p.y=mix(position.y,aB.y,t*t);}
        else{p=mix(position,aB,1.-pow(1.-t,2.));}
        vec4 mv=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;
        gl_PointSize=on*uSize*(.6+aR*.9)*uPix/-mv.z;
        vA=on*(uDust>.5?(1.-t*.5):1.);}`,
      fragmentShader: `uniform sampler2D uTex;uniform float uA;varying float vA;void main(){vec4 c=texture2D(uTex,gl_PointCoord);gl_FragColor=vec4(vec3(1.,.99,.96),c.a*uA*vA);}`
    });
    const pts = new T.Points(g, m); pts.frustumCulled = false; sc.add(pts); return m;
  }
  const streamM = flourPoints(small ? 6000 : 14000, 'stream');
  const dustM = flourPoints(small ? 700 : 1600, 'dust');

  // büyüyen un yığını
  const heapGeo = new T.ConeGeometry(HR, HH, 48, 8, true);
  { const pa = heapGeo.attributes.position; for (let i = 0; i < pa.count; i++) { const y = pa.getY(i), k = (y + HH / 2) / HH; const n = 1 + 0.06 * Math.sin(pa.getX(i) * 23) * Math.cos(pa.getZ(i) * 19) * (1 - k); pa.setX(i, pa.getX(i) * n); pa.setZ(i, pa.getZ(i) * n); pa.setY(i, Math.pow(k, 1.25) * HH - HH / 2); } heapGeo.computeVertexNormals(); }
  heapGeo.translate(0, HH / 2, 0);
  const heap = new T.Mesh(heapGeo, new T.MeshStandardMaterial({ color: 0xfbf7ee, roughness: 1 }));
  heap.position.copy(HEAP); heap.receiveShadow = heap.castShadow = true; sc.add(heap);

  /* ---------- kamera yolu ---------- */
  const K = [
    [0.00, [0, 1.05, 7.5], [0, 1.0, -8]],
    [0.16, [0.25, 1.45, 2.7], [0, 1.6, 0.6]],
    [0.30, [0.2, 1.66, 1.42], [0, 1.64, 0.6]],
    [0.46, [2.1, 2.6, 1.9], [0, 0.9, -1.3]],
    [0.62, [1.55, 1.35, 1.25], [0, 0.55, -1.2]],
    [0.80, [0.55, 0.95, 1.25], [0, 0.22, -0.3]],
    [1.00, [0.0, 0.62, 0.55], [0, 0.12, -0.3]],
  ];
  const cp = new T.CatmullRomCurve3(K.map(k => new T.Vector3(...k[1])), false, 'centripetal');
  const ct = new T.CatmullRomCurve3(K.map(k => new T.Vector3(...k[2])), false, 'centripetal');
  const camAt = p => { // keyframe p'lerini eğri parametresine eşle
    let i = 0; while (i < K.length - 2 && p > K[i + 1][0]) i++;
    const a = K[i][0], b = K[i + 1][0], l = sm(0, 1, (p - a) / (b - a));
    return (i + l) / (K.length - 1);
  };

  /* ---------- renk durumları ---------- */
  const C = (h) => new T.Color(h);
  const dusk = { top: C(0x3b2a7a), hor: C(0xf2a65a), sun: C(0xffd9a0), fog: C(0xe8a25a), hemiS: C(0xffd59a), hemiG: C(0x3a2614), sun2: C(0xffb56b) };
  const flourC = { top: C(0xf7f3ea), hor: C(0xfbf8f1), sun: C(0x000000), fog: C(0xfbf8f1), hemiS: C(0xffffff), hemiG: C(0xd9d2c2), sun2: C(0xfff4e6) };
  const lc = (a, b, t) => a.clone().lerp(b, t);

  /* ---------- yazılar ---------- */
  const caps = [...document.querySelectorAll('#story .cap')];
  const dots = [...document.querySelectorAll('#story .steps i')];
  const white = document.getElementById('storyWhite');

  /* ---------- scroll ---------- */
  let pT = 0, p = 0;
  const readScroll = () => {
    const b = sec.getBoundingClientRect(), span = sec.offsetHeight - innerHeight;
    pT = clamp(-b.top / Math.max(1, span));
  };
  addEventListener('scroll', readScroll, { passive: true });
  const fit = () => {
    const w = cv.clientWidth, h = cv.clientHeight; if (!w || !h) return;
    r.setSize(w, h, false); cam.aspect = w / h;
    cam.fov = w / h < 0.8 ? 58 : 42; cam.updateProjectionMatrix();
    streamM.uniforms.uPix.value = dustM.uniforms.uPix.value = r.getPixelRatio() * h * 0.5;
  };
  new ResizeObserver(fit).observe(cv); fit(); readScroll();

  let vis = true, last = performance.now();
  new IntersectionObserver(es => { vis = es[0].isIntersecting; }).observe(sec);
  const look = new T.Vector3();
  function frame(now) {
    requestAnimationFrame(frame);
    if (!vis) return;
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    p += (pT - p) * (1 - Math.exp(-dt * 7));
    const t = now / 1000;

    // renkler: son bölümde una (beyaza) geçiş
    const w = sm(0.8, 0.97, p);
    skyU.top.value.copy(lc(dusk.top, flourC.top, w)); skyU.hor.value.copy(lc(dusk.hor, flourC.hor, w)); skyU.sun.value.copy(lc(dusk.sun, flourC.sun, w));
    sc.fog.color.copy(lc(dusk.fog, flourC.fog, w)); sc.fog.near = 8 - 6 * w; sc.fog.far = 34 - 28 * w;
    hemi.color.copy(lc(dusk.hemiS, flourC.hemiS, w)); hemi.groundColor.copy(lc(dusk.hemiG, flourC.hemiG, w));
    sunL.color.copy(lc(dusk.sun2, flourC.sun2, w)); sunL.intensity = 2.4 - 1.2 * w;
    key.intensity = sm(0.5, 0.75, p) * 0.9;
    ground.material.color.copy(lc(C(0x8a6431), C(0xe9e2d2), w));

    // tarla: son bölümde alçalır
    updField(t, 1 - sm(0.7, 0.86, p) * 0.98);
    stems.visible = ears.visible = p < 0.9;
    // kahraman başak: taneler sırayla kopup taşa uçar
    for (const g of heroGrains) {
      const k = clamp((p - g.when) / 0.09);
      if (k <= 0) { g.m.position.copy(g.home); g.m.rotation.copy(g.homeR); g.m.visible = true; }
      else if (k >= 1) g.m.visible = false;
      else {
        g.m.visible = true;
        const from = g.home.clone().add(HERO.position), ctl = from.clone().lerp(HOPPER, .5); ctl.y += 0.7;
        const c = new T.QuadraticBezierCurve3(from, ctl, HOPPER); c.getPoint(k * k * (3 - 2 * k), P);
        g.m.position.copy(P.sub(HERO.position)); g.m.rotation.set(k * 9, k * 4, 0);
      }
      g.awn.visible = p < g.when + 0.02;
    }
    HERO.rotation.z = 0.06 + (reduce ? 0 : Math.sin(t * 1.1) * 0.025);
    HERO.visible = p < 0.7;
    updFlow(p);
    // değirmen: taneler gelince döner
    const spin = sm(0.42, 0.55, p) * (1 - sm(0.9, 1, p));
    upper.rotation.y = p * 26 + (reduce ? 0 : t * 1.6 * spin);
    const rise = sm(0.27, 0.4, p);
    MILL.position.y = STONE.y - 1.25 * (1 - rise); MILL.visible = rise > 0.001 && p < 0.995;
    // un akışı ve yığın
    streamM.uniforms.uP.value = dustM.uniforms.uP.value = p;
    const hs = sm(0.6, 0.92, p);
    heap.scale.set(0.35 + 0.65 * hs, Math.max(0.001, hs), 0.35 + 0.65 * hs); heap.visible = hs > 0.002;

    // kamera
    const u = camAt(p);
    cp.getPoint(u, cam.position); ct.getPoint(u, look);
    if (!reduce) { cam.position.x += Math.sin(t * 0.4) * 0.03 * (1 - w); cam.position.y += Math.sin(t * 0.55) * 0.015 * (1 - w); }
    cam.lookAt(look);

    // yazılar ve ilerleme noktaları
    caps.forEach(c => {
      const a = +c.dataset.a, b = +c.dataset.b;
      const o = sm(a - 0.04, a + 0.02, p) * (1 - sm(b - 0.02, b + 0.04, p));
      const dy = ((1 - o) * 18).toFixed(1);
      c.style.opacity = o.toFixed(3); c.style.transform = c.classList.contains('end') ? `translate(-50%, calc(-50% + ${dy}px))` : `translateY(${dy}px)`;
      c.style.visibility = o < 0.01 ? 'hidden' : 'visible';
    });
    dots.forEach((d, i) => d.classList.toggle('on', p >= i / dots.length - 0.02));
    sec.classList.toggle('light', w > 0.5);
    white.style.opacity = sm(0.93, 1, p).toFixed(3);
    r.render(sc, cam);
  }
  requestAnimationFrame(frame);
  window.__story = { set: v => { pT = p = v; } };   // test için
})();
