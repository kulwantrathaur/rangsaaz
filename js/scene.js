import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { getFabric, COLOURS } from './patterns.js';

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const seg = (p, a, b) => clamp((p - a) / (b - a));
const easeIO = t => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const easeOut = t => 1 - Math.pow(1 - t, 3);
const easeOutBack = t => { const c1 = 1.4, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); };
const lerp = (a, b, t) => a + (b - a) * t;

// ---- bed dimensions ----
const TOP = 1.17;          // top of fitted sheet
const Q_TOP = TOP + 0.06;
const Q_HEAD = -0.7;       // where the quilt starts (towards headboard)
const Q_FOOT = 2.2;        // foot edge of quilt (beyond frame)
const Q_HALF = 1.62;       // half width of quilt on top
const Q_R = 0.12;          // edge roll radius
const Q_DROP = 0.55;

export function createBedScene(canvas, labelEls = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance', logarithmicDepthBuffer: false });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(renderer), 0.04).texture;

  const camera = new THREE.PerspectiveCamera(30, 1, 1, 80); // tighter near/far = more depth precision
  const maxAniso = renderer.capabilities.getMaxAnisotropy();

  // ---- lights ----
  const hemi = new THREE.HemisphereLight(0xfff3e3, 0x8a6650, 0.9);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffe4c4, 2.4);
  sun.position.set(4, 9, 6);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, near: 1, far: 30 });
  sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.035; sun.shadow.radius = 6;
  scene.add(sun);
  const rim = new THREE.DirectionalLight(0xc9d6ff, 0.7);
  rim.position.set(-6, 4, -4);
  scene.add(rim);

  // ---- textures ----
  const texCache = new Map();
  function textures(style, colour) {
    const key = style + '|' + colour;
    if (texCache.has(key)) return texCache.get(key);
    const f = getFabric(style, colour);
    const mk = (cv, rx = 1, ry = 1) => {
      const t = new THREE.CanvasTexture(cv);
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = Math.min(8, maxAniso);
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.repeat.set(rx, ry);
      return t;
    };
    const sheetT = mk(f.sheet, 2, 2.6);
    const panelT = sheetT.clone(); // shares the image source: one GPU upload for both
    panelT.repeat.set(0.55, 0.55);
    const set = { sheet: sheetT, pillow: mk(f.pillow), quilt: mk(f.quilt), panel: panelT };
    texCache.set(key, set);
    return set;
  }

  // ---- "dye spread" material: new print spreads like ink through the cloth ----
  function dyeMat(tex, params = {}) {
    const m = new THREE.MeshPhysicalMaterial({
      map: tex, roughness: 0.86, metalness: 0,
      sheen: 0.22, sheenRoughness: 0.7, sheenColor: new THREE.Color(0xfff1e0),
      envMapIntensity: 0.45, emissive: new THREE.Color(0xffffff), emissiveIntensity: 0, ...params,
    });
    m.userData.u = {
      uMap2: { value: tex }, uProg: { value: 0 },
      uOrigin: { value: new THREE.Vector2(0.5, 0.5) },
      uRepeat: { value: tex.repeat.clone() },
    };
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, m.userData.u);
      sh.fragmentShader = 'uniform sampler2D uMap2;\nuniform float uProg;\nuniform vec2 uOrigin;\nuniform vec2 uRepeat;\n' +
        sh.fragmentShader.replace('#include <map_fragment>', `
        #ifdef USE_MAP
          vec4 c1 = texture2D( map, vMapUv );
          vec4 c2 = texture2D( uMap2, vMapUv );
          vec2 luv = vMapUv / uRepeat;
          vec2 cellp = floor(vMapUv * 24.0);
          float n = fract(sin(dot(cellp, vec2(12.9898, 78.233))) * 43758.5453);
          float n2 = sin(luv.x * 23.0 + luv.y * 17.0) * 0.5 + 0.5;
          float d = distance(luv, uOrigin) + n * 0.06 + n2 * 0.08;
          float edge = uProg * 1.9 - 0.15;
          float reach = 1.0 - smoothstep(edge - 0.12, edge, d);
          float rim = smoothstep(edge - 0.12, edge - 0.06, d) * reach;
          vec4 sampledDiffuseColor = mix(c1, c2, reach);
          sampledDiffuseColor.rgb *= 1.0 - rim * 0.35;
          diffuseColor *= sampledDiffuseColor;
        #endif`);
    };
    m.customProgramCacheKey = () => 'dye-v1';
    return m;
  }

  // ---- geometry ----
  const root = new THREE.Group();
  scene.add(root);
  const shadowFloor = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.ShadowMaterial({ opacity: 0.16 }));
  shadowFloor.rotation.x = -Math.PI / 2;
  shadowFloor.receiveShadow = true;
  scene.add(shadowFloor);

  const wood = new THREE.MeshStandardMaterial({ color: 0x5b3420, roughness: 0.55, metalness: 0.05, envMapIntensity: 0.6 });
  const woodLight = new THREE.MeshStandardMaterial({ color: 0x8a5531, roughness: 0.5, envMapIntensity: 0.6 });
  const brass = new THREE.MeshStandardMaterial({ color: 0xc89b4b, roughness: 0.3, metalness: 0.9, envMapIntensity: 1 });
  const white = new THREE.MeshPhysicalMaterial({ color: 0xf4efe6, roughness: 0.9, sheen: 0.5, sheenColor: new THREE.Color(0xffffff), envMapIntensity: 0.4 });

  const cast = (o) => { o.traverse(c => { if (c.isMesh) { c.castShadow = true; c.receiveShadow = true; } }); return o; };

  // Frame + jharokha headboard
  const frame = new THREE.Group();
  const base = new THREE.Mesh(new RoundedBoxGeometry(3.36, 0.42, 4.3, 3, 0.05), wood);
  base.position.set(0, 0.44, 0);
  frame.add(base);
  const trim = new THREE.Mesh(new RoundedBoxGeometry(3.42, 0.06, 4.36, 2, 0.02), woodLight);
  trim.position.set(0, 0.66, 0); frame.add(trim);
  for (const x of [-1.55, 1.55]) for (const z of [-2.02, 2.02]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.06, 0.24, 16), wood);
    leg.position.set(x, 0.12, z); frame.add(leg);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.05, 16, 12), brass);
    cap.position.set(x, 0.02, z); frame.add(cap);
  }
  function archShape(W, H, shoulder, k = 1) {
    const s = new THREE.Shape();
    s.moveTo(-W, 0); s.lineTo(-W, shoulder);
    // cusped (multi-foil) jharokha arch
    s.bezierCurveTo(-W, shoulder + 0.35 * k, -W * 0.72, shoulder + 0.42 * k, -W * 0.55, shoulder + 0.5 * k);
    s.bezierCurveTo(-W * 0.5, shoulder + 0.66 * k, -W * 0.3, shoulder + 0.7 * k, -W * 0.22, shoulder + 0.74 * k);
    s.bezierCurveTo(-W * 0.12, shoulder + 0.9 * k, -0.04, H - 0.12 * k, 0, H);
    s.bezierCurveTo(0.04, H - 0.12 * k, W * 0.12, shoulder + 0.9 * k, W * 0.22, shoulder + 0.74 * k);
    s.bezierCurveTo(W * 0.3, shoulder + 0.7 * k, W * 0.5, shoulder + 0.66 * k, W * 0.55, shoulder + 0.5 * k);
    s.bezierCurveTo(W * 0.72, shoulder + 0.42 * k, W, shoulder + 0.35 * k, W, shoulder);
    s.lineTo(W, 0); s.closePath();
    return s;
  }
  const hbGeo = new THREE.ExtrudeGeometry(archShape(1.75, 3.05, 1.95), { depth: 0.14, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 3, curveSegments: 32 });
  const headboard = new THREE.Mesh(hbGeo, wood);
  headboard.position.set(0, 0.12, -2.24);
  frame.add(headboard);
  const panelGeo = new THREE.ExtrudeGeometry(archShape(1.45, 2.72, 1.8, 0.85), { depth: 0.03, bevelEnabled: false, curveSegments: 32 });
  const panelMat = dyeMat(textures('gulab', 'gulabi').panel, { sheen: 0, roughness: 0.7 });
  const panel = new THREE.Mesh(panelGeo, panelMat);
  panel.position.set(0, 0.28, -2.09);
  frame.add(panel);
  const finial = new THREE.Mesh(new THREE.SphereGeometry(0.09, 20, 14), brass);
  finial.position.set(0, 3.2, -2.17); frame.add(finial);
  const finialTip = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.16, 16), brass);
  finialTip.position.set(0, 3.33, -2.17); frame.add(finialTip);
  for (const x of [-1.78, 1.78]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 2.2, 20), woodLight);
    post.position.set(x, 1.1, -2.17); frame.add(post);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.1, 20, 14), brass);
    knob.position.set(x, 2.25, -2.17); frame.add(knob);
  }
  root.add(cast(frame));

  // Mattress (yours, not included)
  const mattress = new THREE.Mesh(new RoundedBoxGeometry(3.08, 0.42, 3.98, 4, 0.08), white);
  mattress.position.set(0, 0.93, 0.02); // top 1.14 sits inside the sheet (top 1.17): no coplanar faces
  root.add(cast(mattress));

  // Fitted sheet
  const sheetMat = dyeMat(textures('gulab', 'gulabi').sheet);
  const sheet = new THREE.Mesh(new RoundedBoxGeometry(3.15, 0.42, 4.05, 4, 0.09), sheetMat);
  sheet.position.set(0, TOP - 0.21, 0.02);
  root.add(cast(sheet));
  // elastic hem line
  const hem = new THREE.Mesh(new THREE.BoxGeometry(3.16, 0.025, 4.06), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1 }));
  hem.position.set(0, -0.2, 0); sheet.add(hem);

  // Pillows: inner + printed cover
  function pillowGeo(w, h, d) {
    const g = new THREE.BoxGeometry(w, h, d, 36, 4, 28);
    const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
      const nx = x / (w / 2), nz = z / (d / 2);
      const f = Math.pow(Math.max(0, (1 - nx * nx) * (1 - nz * nz)), 0.5);
      pos.setY(i, y * (0.1 + 0.9 * f));
      pos.setX(i, x * (1 - 0.05 * (1 - nz * nz) * Math.abs(nx)));
      pos.setZ(i, z * (1 - 0.05 * (1 - nx * nx) * Math.abs(nz)));
    }
    g.computeVertexNormals();
    return g;
  }
  const pGeoIn = pillowGeo(1.3, 0.34, 0.82);
  const pGeoCover = pillowGeo(1.36, 0.38, 0.86);
  const pillowMat = dyeMat(textures('gulab', 'gulabi').pillow);
  const pillows = [];
  for (const side of [-1, 1]) {
    const g = new THREE.Group();
    g.position.set(side * 0.74, TOP + 0.14, -1.5);
    g.rotation.set(-0.22, side * -0.06, side * 0.03);
    const inner = new THREE.Mesh(pGeoIn, white);
    const cover = new THREE.Mesh(pGeoCover, pillowMat);
    g.add(inner); g.add(cover);
    cast(g);
    root.add(g);
    pillows.push({ g, inner, cover, side, base: g.position.clone() });
  }

  // Quilt (razai): plane that drapes over the bed
  const flatW = 2 * (Q_HALF - Q_R + Q_R * Math.PI / 2 + Q_DROP);
  const flatLenTop = (Q_FOOT - Q_R) - Q_HEAD;
  const flatL = flatLenTop + Q_R * Math.PI / 2 + Q_DROP;
  const qGeo = new THREE.PlaneGeometry(flatW, flatL, 140, 140);
  const qPos = qGeo.attributes.position;
  const U = new Float32Array(qPos.count), V = new Float32Array(qPos.count);
  for (let i = 0; i < qPos.count; i++) { U[i] = qPos.getX(i); V[i] = flatL / 2 - qPos.getY(i); }
  const flatArr = new Float32Array(qPos.count * 3), drapeArr = new Float32Array(qPos.count * 3);
  function bend(s, flat, r) {
    if (s <= flat) return [s, 0];
    const a = (s - flat) / r;
    if (a <= Math.PI / 2) return [flat + r * Math.sin(a), -r * (1 - Math.cos(a))];
    return [flat + r, -r - (s - flat - r * Math.PI / 2)];
  }
  for (let i = 0; i < qPos.count; i++) {
    const u = U[i], v = V[i];
    flatArr[i * 3] = u; flatArr[i * 3 + 1] = Q_TOP + Math.sin(u * 2.1 + v * 1.3) * 0.02; flatArr[i * 3 + 2] = Q_HEAD + v;
    const [bx, yx] = bend(Math.abs(u), Q_HALF - Q_R, Q_R);
    const [bz, yz] = bend(v, flatLenTop, Q_R);
    let x = Math.sign(u) * bx, z = Q_HEAD + bz;
    let y = Math.max(yx + yz, -(Q_R + Q_DROP) - 0.08);
    const hx = clamp((-yx - Q_R) * 3), hz = clamp((-yz - Q_R) * 3);
    x += Math.sign(u) * 0.035 * Math.sin(v * 9.0) * hx;
    z += 0.035 * Math.sin(u * 9.0) * hz;
    // soft lumps on top
    y += (1 - Math.max(hx, hz)) * (Math.sin(u * 3.1 + v * 1.7) * 0.018 + Math.sin(v * 5.3) * 0.01);
    // head-end turned-down softness
    y += Math.exp(-v * 5) * 0.06;
    drapeArr[i * 3] = x; drapeArr[i * 3 + 1] = Q_TOP + y; drapeArr[i * 3 + 2] = z;
  }
  const quiltMat = dyeMat(textures('gulab', 'gulabi').quilt, { side: THREE.DoubleSide });
  const quilt = new THREE.Mesh(qGeo, quiltMat);
  quilt.castShadow = true; quilt.receiveShadow = true;
  const quiltWrap = new THREE.Group(); quiltWrap.add(quilt);
  root.add(quiltWrap);
  let lastDrape = -1;
  function setDrape(t) {
    if (Math.abs(t - lastDrape) < 0.0005) return;
    lastDrape = t;
    const arr = qPos.array;
    for (let i = 0; i < arr.length; i++) arr[i] = flatArr[i] + (drapeArr[i] - flatArr[i]) * t;
    // flutter while falling
    if (t > 0.02 && t < 0.98) {
      const w = Math.sin(t * Math.PI) * 0.12;
      for (let i = 0; i < qPos.count; i++) arr[i * 3 + 1] += Math.sin(U[i] * 2.4 + t * 9) * Math.cos(V[i] * 1.8) * w;
    }
    qPos.needsUpdate = true;
    qGeo.computeVertexNormals();
  }
  setDrape(1);

  // ---- night: diyas + fireflies ----
  const glowCv = document.createElement('canvas'); glowCv.width = glowCv.height = 128;
  { const g = glowCv.getContext('2d'); const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,220,160,.55)'); gr.addColorStop(1, 'rgba(255,180,90,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128); }
  const glowTex = new THREE.CanvasTexture(glowCv); glowTex.colorSpace = THREE.SRGBColorSpace;
  const clay = new THREE.MeshStandardMaterial({ color: 0xa4532d, roughness: 0.85, side: THREE.DoubleSide });
  const oilMat = new THREE.MeshStandardMaterial({ color: 0x5a300c, roughness: 0.25 });
  const diyas = [];
  function makeDiya(x, z, ry) {
    const g = new THREE.Group();
    const bowl = new THREE.Mesh(new THREE.SphereGeometry(0.2, 28, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), clay);
    bowl.scale.set(1, 0.6, 1.25); bowl.position.y = 0.12; g.add(bowl);
    const oil = new THREE.Mesh(new THREE.CircleGeometry(0.17, 24), oilMat);
    oil.rotation.x = -Math.PI / 2; oil.scale.set(1, 1.25, 1); oil.position.y = 0.1; g.add(oil);
    const spout = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.16, 16, 1, true), clay);
    spout.rotation.x = Math.PI / 2; spout.position.set(0, 0.11, 0.28); g.add(spout);
    const flame = new THREE.Mesh(new THREE.SphereGeometry(0.04, 14, 10), new THREE.MeshBasicMaterial({ color: 0xffd27a, transparent: true, opacity: 0 }));
    flame.position.set(0, 0.2, 0.3); g.add(flame);
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xffa64d, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0 }));
    glow.position.copy(flame.position); glow.scale.setScalar(1.3); g.add(glow);
    const light = new THREE.PointLight(0xffa552, 0, 9, 1.6);
    light.position.set(0, 0.5, 0.3); g.add(light);
    g.position.set(x, 0, z); g.rotation.y = ry;
    bowl.castShadow = true;
    frame.add(g);
    diyas.push({ g, flame, glow, light, seed: Math.random() * 10 });
  }
  makeDiya(2.3, 1.7, 0.6);
  makeDiya(-2.25, -1.2, -0.9);
  const FF = 46;
  const ffPos = new Float32Array(FF * 3);
  const ffSeed = Array.from({ length: FF }, () => ({ x: (Math.random() - 0.5) * 9, y: 0.4 + Math.random() * 4, z: (Math.random() - 0.5) * 7, a: 0.2 + Math.random() * 0.5, b: 0.3 + Math.random() * 0.6, p: Math.random() * 6 }));
  const ffGeo = new THREE.BufferGeometry(); ffGeo.setAttribute('position', new THREE.BufferAttribute(ffPos, 3));
  const ffMat = new THREE.PointsMaterial({ size: 0.22, map: glowTex, color: 0xffd98a, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
  const fireflies = new THREE.Points(ffGeo, ffMat);
  fireflies.frustumCulled = false;
  scene.add(fireflies);
  const daySun = new THREE.Color(0xffe4c4), nightSun = new THREE.Color(0x7d93e0);
  const dayHemi = new THREE.Color(0xfff3e3), nightHemi = new THREE.Color(0x6a78b8);

  // ---- labels (layer explode) ----
  const anchors = {
    quilt: { obj: quiltWrap, p: new THREE.Vector3(-1.9, Q_TOP, 1.9) },
    cover: { obj: pillows[1].cover, p: new THREE.Vector3(0.68, 0.05, 0) },
    pillow: { obj: pillows[0].inner, p: new THREE.Vector3(-0.66, 0.0, 0) },
    sheet: { obj: sheet, p: new THREE.Vector3(1.58, 0.1, 1.3) },
    mattress: { obj: mattress, p: new THREE.Vector3(1.55, 0, 1.6) },
  };
  const tmpV = new THREE.Vector3();

  // ---- state ----
  const state = {
    intro: 0, introStart: -1,
    heroP: 0, layersP: 0, sHero: 0, sLayers: 0,
    mouseX: 0, mouseY: 0, sMouseX: 0, sMouseY: 0,
    drag: 0, dragVel: 0,
    w: 1, h: 1, running: true,
    look: { style: 'gulab', colour: 'gulabi' },
    night: 0, nightTarget: 0, hl: null, hover: null, lift: 0, liftTarget: 0,
  };
  const tweens = [];
  const tween = (dur, fn, done) => tweens.push({ t0: performance.now(), dur, fn, done });

  // ---- layers: each can wear its own print ----
  const LAYERS = {
    sheet: [{ mat: sheetMat, key: 'sheet' }, { mat: panelMat, key: 'panel' }],
    pillow: [{ mat: pillowMat, key: 'pillow' }],
    quilt: [{ mat: quiltMat, key: 'quilt' }],
  };
  sheet.userData.layer = 'sheet'; quilt.userData.layer = 'quilt';
  pillows.forEach(pl => { pl.cover.userData.layer = 'pillow'; });
  const pickables = [sheet, quilt, ...pillows.map(pl => pl.cover)];

  function dyeTo(mat, tex, delay, origin) {
    const u = mat.userData.u;
    if (mat.userData.active) mat.userData.active.cancel();
    mat.map = u.uMap2.value; // finalise any running transition
    u.uMap2.value = tex;
    u.uRepeat.value.copy(tex.repeat);
    u.uOrigin.value.set(origin ? origin[0] : 0.5, origin ? origin[1] : 0.35);
    u.uProg.value = 0;
    const t = { cancelled: false, cancel() { this.cancelled = true; } };
    mat.userData.active = t;
    setTimeout(() => {
      if (t.cancelled) return;
      tween(1500, k => { if (!t.cancelled) u.uProg.value = easeIO(k); }, () => {
        if (t.cancelled) return;
        mat.map = tex; u.uProg.value = 0; mat.userData.active = null;
      });
    }, delay);
  }
  function tintPetals(colour) {
    void colour;
  }
  // A look that is not on the GPU yet is uploaded one texture per frame, then the dye starts:
  // a few frames' delay instead of one long freeze.
  const tokens = {};
  function whenReady(slot, style, colour, fn) {
    const p = ensure(style, colour);
    const tk = tokens[slot] = (tokens[slot] || 0) + 1;
    if (!p) { fn(); return; }
    p.then(() => { if (tokens[slot] === tk) fn(); });
  }
  function setLayerLook(layer, style, colour, origin) {
    whenReady(layer, style, colour, () => {
      const set = textures(style, colour);
      LAYERS[layer].forEach(({ mat, key }, i) => dyeTo(mat, set[key], i * 90, origin));
      if (layer === 'sheet') tintPetals(colour);
    });
  }
  function setLook(style, colour, origin) {
    state.look = { style, colour };
    ['sheet', 'pillow', 'quilt'].forEach(l => { tokens[l] = (tokens[l] || 0) + 1; }); // supersede layer changes
    whenReady('all', style, colour, () => {
      const set = textures(style, colour);
      let d = 0;
      for (const layer of ['sheet', 'pillow', 'quilt']) {
        LAYERS[layer].forEach(({ mat, key }) => { dyeTo(mat, set[key], d, origin); d += 90; });
      }
      tintPetals(colour);
    });
  }
  // Warm-up: returns small jobs (each well under a frame budget where possible) that
  // build the canvases and push them to the GPU before they are ever shown.
  const uploaded = new Set();
  function preloadJobs(style, colour) {
    const key = style + '|' + colour;
    if (uploaded.has(key)) return [];
    uploaded.add(key);
    return [
      () => textures(style, colour),
      () => renderer.initTexture(textures(style, colour).sheet),
      () => renderer.initTexture(textures(style, colour).pillow),
      () => renderer.initTexture(textures(style, colour).quilt),
    ];
  }
  function preload(style, colour) { preloadJobs(style, colour).forEach(j => j()); }
  const perFrame = [];
  const inflight = new Map();
  function ensure(style, colour) {
    const key = style + '|' + colour;
    if (inflight.has(key)) return inflight.get(key);
    if (uploaded.has(key)) return null;
    const list = preloadJobs(style, colour);
    const p = new Promise(res => { perFrame.push(...list, () => { inflight.delete(key); res(); }); });
    inflight.set(key, p);
    return p;
  }
  // Compile every shader up front (night extras, pillow inners) so nothing compiles mid-scroll.
  function compileAll() {
    const hidden = [];
    scene.traverse(o => { if (!o.visible) { hidden.push(o); o.visible = true; } });
    const saved = diyas.map(d => d.flame.material.opacity);
    renderer.compile(scene, camera);
    renderer.shadowMap.needsUpdate = true;
    hidden.forEach(o => { o.visible = false; });
    diyas.forEach((d, i) => { d.flame.material.opacity = saved[i]; });
  }

  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  function pick(x, y) {
    ndc.set((x / state.w) * 2 - 1, -(y / state.h) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
    const hit = raycaster.intersectObjects(pickables, false)[0];
    if (!hit) return null;
    return { layer: hit.object.userData.layer, origin: hit.uv ? [hit.uv.x, hit.uv.y] : null };
  }

  function resize() {
    state.w = window.innerWidth; state.h = window.innerHeight;
    renderer.setSize(state.w, state.h, false);
    camera.aspect = state.w / state.h;
    camera.updateProjectionMatrix();
    Object.values(labelEls).forEach(e => { e._w = 0; });
  }
  resize();
  window.addEventListener('resize', resize);

  window.addEventListener('pointermove', e => {
    state.mouseX = (e.clientX / state.w) * 2 - 1;
    state.mouseY = (e.clientY / state.h) * 2 - 1;
  });

  function startIntro() { state.introStart = performance.now(); }
  uploaded.add('gulab|gulabi');
  function setScroll(heroP, layersP) { state.heroP = heroP; state.layersP = layersP; }
  function addDrag(dx) { state.dragVel += dx * 0.0002; }

  const envMats = [];
  scene.traverse(o => { if (o.material && o.material.envMapIntensity !== undefined && !envMats.includes(o.material)) { o.material.userData.env0 = o.material.envMapIntensity; envMats.push(o.material); } });
  const clock = new THREE.Clock();
  const target = new THREE.Vector3();
  const centerV = new THREE.Vector3();
  const onFrame = [];
  let readyRes; const ready = new Promise(r => { readyRes = r; });
  const slots = { hero: null, layers: null, follow: false };
  let slotSide = 'hero', fadeFrom = 0;
  function slotRect(el) {
    if (!el) return { x: 0, y: 0, w: state.w, h: state.h };
    const r = el.getBoundingClientRect();
    return { x: r.left, y: r.top, w: Math.max(40, r.width), h: Math.max(40, r.height) };
  }

  function frameLoop() {
    requestAnimationFrame(frameLoop);
    const dt = Math.min(clock.getDelta(), 0.05);
    const t = clock.elapsedTime;
    const now = performance.now();
    if (perFrame.length) perFrame.shift()();
    for (let i = tweens.length - 1; i >= 0; i--) {
      const tw = tweens[i];
      const k = clamp((now - tw.t0) / tw.dur);
      tw.fn(k);
      if (k >= 1) { tweens.splice(i, 1); tw.done && tw.done(); }
    }
    if (!state.running && !readyRes) return; // the first frame always draws, so the loader can leave

    if (state.introStart > 0) state.intro = clamp((now - state.introStart) / 3000);
    const I = state.intro;
    const sm = 1 - Math.pow(0.0015, dt);
    state.sHero += (state.heroP - state.sHero) * sm;
    state.sLayers += (state.layersP - state.sLayers) * sm;
    state.sMouseX += (state.mouseX - state.sMouseX) * sm * 0.6;
    state.sMouseY += (state.mouseY - state.sMouseY) * sm * 0.6;
    state.drag += state.dragVel; state.dragVel *= Math.pow(0.04, dt);
    const H = state.sHero, L = state.sLayers;

    // ---- framing: fit the bed into a DOM "slot" so it never sits behind text ----
    const explode = easeIO(L);
    const rH = slotRect(slots.hero), rL = slotRect(slots.layers);
    let b;
    if (slots.follow) {
      // stacked layouts: the bed scrolls with its section like a photograph, then fades into the next
      const heroBottom = rH.y + rH.h;
      const want = heroBottom < state.h * 0.06 ? 'layers' : heroBottom > state.h * 0.12 ? 'hero' : slotSide;
      if (want !== slotSide) { slotSide = want; fadeFrom = now; }
      b = slotSide === 'layers' ? 1 : 0;
      canvas.style.opacity = easeOut(clamp((now - fadeFrom) / 700)).toFixed(3);
    } else {
      b = easeIO(clamp(H * 1.1));
      if (canvas.style.opacity !== '') canvas.style.opacity = '';
    }
    const rect = {
      x: lerp(rH.x, rL.x, b), y: lerp(rH.y, rL.y, b),
      w: lerp(rH.w, rL.w, b), h: lerp(rH.h, rL.h, b),
    };
    const tanV = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const tanHalf = Math.max(0.02, Math.min(tanV * rect.h / state.h, tanV * camera.aspect * rect.w / state.w));
    const radius = lerp(2.85, 3.55, explode);
    const camDist = radius / tanHalf * lerp(1.1, 1, easeOut(I));
    target.set(0, lerp(1.45, 2.5, explode), 0);
    const elev = lerp(0.36, 0.2, explode) + state.sMouseY * 0.03;
    camera.position.set(target.x, target.y + camDist * Math.sin(elev), camDist * Math.cos(elev));
    camera.lookAt(target);
    camera.setViewOffset(state.w, state.h, state.w / 2 - (rect.x + rect.w / 2), state.h / 2 - (rect.y + rect.h / 2), state.w, state.h);

    const osc = Math.sin(t * 0.22) * 0.34 * (1 - H);
    root.rotation.y = lerp(-0.62, -0.5, H) + osc + state.drag + state.sMouseX * 0.14 * (1 - H) + lerp(0.9, 0, easeOut(I));

    // ---- intro + explode per part ----
    const fI = easeOutBack(seg(I, 0, 0.3));
    frame.position.y = lerp(-0.8, 0, fI);
    frame.scale.setScalar(lerp(0.85, 1, fI));
    const mI = easeOut(seg(I, 0.12, 0.38));
    const mLift = easeIO(seg(L, 0.72, 0.92));
    mattress.position.y = 0.93 + lerp(4, 0, mI) + mLift * 0.55;
    mattress.visible = mI > 0.001;

    const sI = easeOut(seg(I, 0.24, 0.52));
    const sLift = easeIO(seg(L, 0.55, 0.78));
    sheet.position.y = TOP - 0.21 + lerp(4.5, 0, sI) + sLift * 1.6;
    sheet.visible = sI > 0.001;

    const pI = easeOutBack(seg(I, 0.4, 0.66));
    const pLift = easeIO(seg(L, 0.22, 0.46));
    const cSlide = easeIO(seg(L, 0.42, 0.62));
    pillows.forEach((pl, k) => {
      pl.g.position.y = pl.base.y + lerp(4.5, 0, pI) + pLift * 2.5 + Math.sin(t * 1.3 + k) * 0.02 * pLift;
      pl.g.rotation.x = lerp(-0.22, -0.05, pLift);
      pl.inner.visible = cSlide > 0.002; // hidden while covered: avoids rim z-fighting
      pl.cover.position.x = pl.side * cSlide * 1.25;
      pl.cover.position.y = cSlide * 0.35;
      pl.g.visible = pI > 0.001;
    });

    const qI = easeOut(seg(I, 0.5, 0.78));
    const qD = easeIO(seg(I, 0.62, 1));
    const qLift = easeIO(seg(L, 0.03, 0.28));
    quiltWrap.position.y = lerp(3.2, 0, qI) + qLift * 3.6;
    quiltWrap.visible = qI > 0.001;
    quiltWrap.rotation.z = Math.sin(t * 0.8) * 0.01 * qLift;
    setDrape(qD * (1 - qLift));

    // night
    state.night += (state.nightTarget - state.night) * (1 - Math.pow(0.12, dt));
    const N = state.night;
    hemi.intensity = lerp(0.9, 0.2, N); hemi.color.copy(dayHemi).lerp(nightHemi, N);
    sun.intensity = lerp(2.4, 0.5, N); sun.color.copy(daySun).lerp(nightSun, N);
    rim.intensity = lerp(0.7, 1.3, N);
    renderer.toneMappingExposure = lerp(1.0, 1.15, N);
    for (const m of envMats) m.envMapIntensity = m.userData.env0 * lerp(1, 0.3, N);
    for (const d of diyas) {
      const fl = 1 + Math.sin(t * 13 + d.seed) * 0.07 + Math.sin(t * 7.3 + d.seed) * 0.06 + (Math.random() - 0.5) * 0.06;
      d.light.intensity = N * 7 * fl;
      d.flame.material.opacity = Math.min(1, N * 1.5);
      d.flame.scale.set(1, 2.2 + Math.sin(t * 11 + d.seed) * 0.3, 1);
      d.glow.material.opacity = N * 0.85 * fl;
    }
    ffMat.opacity = N * (0.75 + 0.25 * Math.sin(t * 2.3)) * (1 - L * 0.6);
    fireflies.visible = N > 0.01;
    if (fireflies.visible) {
      for (let i = 0; i < FF; i++) {
        const f = ffSeed[i];
        ffPos[i * 3] = f.x + Math.sin(t * f.a + f.p) * 0.7;
        ffPos[i * 3 + 1] = f.y + Math.sin(t * f.b + f.p * 2) * 0.35;
        ffPos[i * 3 + 2] = f.z + Math.cos(t * f.a * 0.8 + f.p) * 0.7;
      }
      ffGeo.attributes.position.needsUpdate = true;
    }
    // layer highlight (mix & match)
    for (const layer in LAYERS) {
      const on = state.hl === layer ? 1 : state.hover === layer ? 0.55 : 0;
      for (const { mat } of LAYERS[layer]) {
        mat.userData.hl = (mat.userData.hl || 0) + (on - (mat.userData.hl || 0)) * 0.12;
        mat.emissiveIntensity = mat.userData.hl * (0.09 + 0.05 * Math.sin(t * 4.5)) * (1 - N * 0.5);
      }
    }

    renderer.render(scene, camera);
    if (readyRes) { readyRes(); readyRes = null; }

    // project bed centre for CSS (ghost word / mandala follow the bed)
    centerV.set(0, 1.4, 0); root.localToWorld(centerV); centerV.project(camera);
    const cx = (centerV.x * 0.5 + 0.5) * state.w, cy = (-centerV.y * 0.5 + 0.5) * state.h;

    // labels
    const vis = {
      quilt: seg(L, 0.18, 0.28) * (1 - seg(L, 0.97, 1)),
      cover: seg(L, 0.52, 0.62),
      pillow: seg(L, 0.56, 0.66),
      sheet: seg(L, 0.7, 0.8),
      mattress: seg(L, 0.86, 0.94),
    };
    for (const k in anchors) {
      const el = labelEls[k]; if (!el) continue;
      const a = anchors[k];
      tmpV.copy(a.p); a.obj.localToWorld(tmpV); tmpV.project(camera);
      let x = (tmpV.x * 0.5 + 0.5) * state.w; const y = (-tmpV.y * 0.5 + 0.5) * state.h;
      if (!el._w) el._w = el.querySelector('span').offsetWidth + 24;
      x = el.classList.contains('left') ? Math.max(el._w, x) : Math.min(state.w - el._w, x);
      el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
      el.style.opacity = vis[k].toFixed(3);
      el.classList.toggle('on', vis[k] > 0.5);
    }
    onFrame.forEach(fn => fn({ cx, cy, intro: I, hero: H, layers: L }));
  }
  // Compile every shader (including night-only ones) before the first frame, in parallel where the
  // browser supports it, so nothing compiles mid-animation.
  const forced = [];
  scene.traverse(o => { if (!o.visible) { forced.push(o); o.visible = true; } });
  const warm = renderer.compileAsync ? renderer.compileAsync(scene, camera) : Promise.resolve(renderer.compile(scene, camera));
  warm.catch(() => {}).then(() => {
    // one hidden frame with every part visible also compiles the shadow-pass shaders
    fireflies.visible = true;
    renderer.render(scene, camera);
    forced.forEach(o => { o.visible = false; });
    requestAnimationFrame(frameLoop);
  });

  return {
    setLook, setLayerLook, preload, preloadJobs, compileAll, startIntro, ready,
    warm: (style, colour) => { ensure(style, colour); }, setScroll, addDrag, pick,
    setHighlight: l => { state.hl = l; },
    setHover: l => { state.hover = l; },
    setSlots: (h, l, follow) => { slots.hero = h; slots.layers = l; slots.follow = !!follow; },
    setNight: on => { state.nightTarget = on ? 1 : 0; },
    onFrame: fn => onFrame.push(fn),
    setRunning: v => { state.running = v; },
    get look() { return state.look; },
  };
}
