// Everything a set is built from. All motion is a pure function of time, so any frame can be rendered alone.
import * as THREE from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {HDRLoader} from 'three/examples/jsm/loaders/HDRLoader.js';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {Gfx, Look, LOOKS, V3, col, makeSky, v3} from './gfx';
import {drawFigure, Figure, Pose} from '../paint/figure';
import {C2, INK, brush, curve, ink, rand, smooth, volume} from '../paint/brush';
import {drawPaper, drawPhoto} from '../paint/props2d';

export const U = 0.0078; // metres per painter unit: a 223u figure is about 1.75 m tall
export const sm = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const hash = (x: number, y: number) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
export const noise = (x: number, y: number) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return lerp(lerp(hash(i, j), hash(i + 1, j), u), lerp(hash(i, j + 1), hash(i + 1, j + 1), u), v); };
export const fbm = (x: number, y: number) => noise(x, y) * 0.55 + noise(x * 2.1 + 5, y * 2.1) * 0.29 + noise(x * 4.3, y * 4.3 + 9) * 0.16;

// ---------- loading (cached across scenes) ----------
let base = '/public/';
export const setBase = (b: string) => (base = b);
const texC = new Map<string, Promise<THREE.Texture>>(), modC = new Map<string, Promise<Part[]>>();
const tl = new THREE.TextureLoader(), gl = new GLTFLoader();
type Part = {geo: THREE.BufferGeometry; mat: THREE.MeshStandardMaterial; id: string};
export const loadTex = (file: string, srgb = false, rep = true) => {
  const k = file + srgb;
  if (!texC.has(k)) texC.set(k, tl.loadAsync(base + 'assets/' + file).then((t) => { if (srgb) t.colorSpace = THREE.SRGBColorSpace; if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t; }));
  return texC.get(k)!;
};
/** models whose leaves need a cut-out mask */
const CUTOUT = new Set(['anthurium_botany_01', 'calathea_orbifolia_01', 'fern_02', 'nettle_plant', 'shrub_02', 'shrub_03', 'shrub_04', 'shrub_sorrel_01', 'weed_plant_02', 'mantel_clock_01']);
const loadModel = (id: string): Promise<Part[]> => {
  if (!modC.has(id)) modC.set(id, (async () => {
    const [g, alpha] = await Promise.all([gl.loadAsync(`${base}assets/models/${id}/${id}.gltf`), CUTOUT.has(id) ? tl.loadAsync(`${base}assets/models/${id}/alpha.jpg`) : null]);
    g.scene.updateMatrixWorld(true);
    const out: Part[] = [];
    g.scene.traverse((o: any) => { if (!o.isMesh) return; const geo = o.geometry.clone().applyMatrix4(o.matrixWorld); const mat = o.material as THREE.MeshStandardMaterial; if (alpha && mat.alphaTest > 0) { alpha.flipY = false; mat.alphaMap = alpha; mat.alphaTest = 0.4; } for (const m of [mat.map, mat.normalMap, mat.roughnessMap]) if (m) m.anisotropy = 4; out.push({geo, mat, id: o.parent && o.parent !== g.scene && o.parent.parent ? o.parent.uuid : o.uuid}); });
    return out;
  })());
  return modC.get(id)!;
};
const hdrC = new Map<string, Promise<THREE.Texture>>();
const loadEnv = (g: Gfx, id: string) => { if (!hdrC.has(id)) hdrC.set(id, new HDRLoader().loadAsync(`${base}assets/hdri/${id}.hdr`).then((t) => { t.mapping = THREE.EquirectangularReflectionMapping; const p = new THREE.PMREMGenerator(g.r); const e = p.fromEquirectangular(t).texture; t.dispose(); return e; })); return hdrC.get(id)!; };
const ENV: Record<string, string> = {gold: 'qwantani_late_afternoon_puresky', morning: 'kloofendal_48d_partly_cloudy_puresky', sunset: 'qwantani_sunset_puresky', dusk: 'qwantani_sunset_puresky', moon: 'qwantani_moonrise_puresky', storm: 'qwantani_moonrise_puresky', indoor: 'qwantani_late_afternoon_puresky'};

// ---------- painted textures ----------
export const paint = (w: number, h: number, f: (x: C2) => void) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d')!); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };

export type Pl = {x: number; z: number; y?: number; s?: number; r?: number; tilt?: number};
export type Upd = (t: number) => void;

export class World {
  scene = new THREE.Scene(); look: Look; sky: THREE.Mesh; sun = new THREE.DirectionalLight(); fill = new THREE.DirectionalLight(); fillI = 0.32; hemi = new THREE.HemisphereLight();
  upd: Upd[] = []; wind = {value: 0}; gust = {value: 1}; jobs: Promise<any>[] = []; own: {dispose(): void}[] = [];
  height: (x: number, z: number) => number = () => 0;
  focus = 5; aperture = 1; near = 0.8; soft = false; flash = 0; flashCol = '#ffffff'; fade = 0;
  constructor(public g: Gfx, public name: keyof typeof LOOKS | string, over: Partial<Look> = {}, public range = 11, public centre: V3 = [0, 0, 0]) {
    const L = (this.look = {...LOOKS[name], ...over});
    this.sky = makeSky(L); this.scene.add(this.sky);
    this.hemi.color = col(L.sky); this.hemi.groundColor = col(L.ground); this.hemi.intensity = L.ambI * 1.5; this.scene.add(this.hemi);
    const s = this.sun; s.color = col(L.sunCol); s.intensity = L.sunI; s.castShadow = true; s.shadow.mapSize.set(2048, 2048); s.shadow.bias = -0.0006; s.shadow.normalBias = 0.03; s.shadow.radius = 2.2;
    this.aim(centre, range); this.scene.add(s, s.target);
    this.fill.color = col(L.sunCol).lerp(col(L.sky), 0.45); this.scene.add(this.fill, this.fill.target);
    this.jobs.push(loadEnv(g, ENV[name] ?? ENV.gold).then((e) => { this.scene.environment = e; this.scene.environmentIntensity = L.env; }));
  }
  aim(c: V3, range = this.range) { const s = this.sun, d = v3(this.look.sunDir).normalize(); s.target.position.set(c[0], c[1], c[2]); s.position.copy(s.target.position).addScaledVector(d, 45); const k = s.shadow.camera; k.left = -range; k.right = range; k.top = range; k.bottom = -range; k.near = 5; k.far = 95; k.updateProjectionMatrix(); }
  add<T extends THREE.Object3D>(o: T, p?: V3, r?: V3, s?: number): T { if (p) o.position.set(...p); if (r) o.rotation.set(...r); if (s) o.scale.setScalar(s); this.scene.add(o); return o; }
  on(f: Upd) { this.upd.push(f); }
  async ready() { while (this.jobs.length) { const j = this.jobs; this.jobs = []; await Promise.all(j); } }

  /** wind: bends vertices by height, different phase per plant */
  sway(m: THREE.Material, amt = 0.06, inst = true) {
    const w = this.wind, gs = this.gust;
    m.onBeforeCompile = (s) => { s.uniforms.uW = w; s.uniforms.uG = gs; s.vertexShader = 'uniform float uW,uG;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\n { float ph=${inst ? '0.\n#ifdef USE_INSTANCING\n +instanceMatrix[3].x*1.3+instanceMatrix[3].z*1.7\n#endif\n' : '0.'}; float hh=max(0.,position.y); float b=(sin(uW*1.7+ph)+.5*sin(uW*3.9+ph*2.+position.x*2.))*${amt.toFixed(3)}*uG*hh*min(hh,1.6); transformed.x+=b; transformed.z+=b*.6; transformed.y-=abs(b)*.25; }`); };
    m.customProgramCacheKey = () => `sway${amt}${inst}`;
    return m;
  }
  std(o: any) { const m = new THREE.MeshStandardMaterial({roughness: 0.9, ...o}); this.own.push(m); return m; }
  mesh(geo: THREE.BufferGeometry, mat: THREE.Material, p?: V3, r?: V3, cast = true) { const m = new THREE.Mesh(geo, mat); m.castShadow = cast; m.receiveShadow = true; this.own.push(geo); this.add(m, p, r); return m; }

  /** PBR surface from a scanned texture, with richer colour */
  surface(id: string, rep: [number, number] = [1, 1], o: {tint?: string; bump?: number; rough?: number; side?: THREE.Side; vc?: boolean} = {}) {
    const m = this.std({color: o.tint ?? '#ffffff', roughness: o.rough ?? 1, side: o.side ?? THREE.FrontSide, vertexColors: !!o.vc});
    this.jobs.push(Promise.all([loadTex(`tex/${id}_diff.jpg`, true), loadTex(`tex/${id}_nor.jpg`), loadTex(`tex/${id}_rough.jpg`)]).then(([d, n, r]) => {
      const c = (t: THREE.Texture) => { const q = t.clone(); q.repeat.set(...rep); q.needsUpdate = true; this.own.push(q); return q; };
      m.map = c(d); m.normalMap = c(n); m.roughnessMap = c(r); m.normalScale.setScalar(o.bump ?? 1.3); m.needsUpdate = true;
    }));
    return m;
  }
  ground(id: string, h: (x: number, z: number) => number, o: {size?: number; seg?: number; rep?: number; tint?: string; paint?: (x: number, z: number) => [number, number, number]; rough?: number; z?: number} = {}) {
    this.height = h;
    const S = o.size ?? 60, n = o.seg ?? 180, geo = new THREE.PlaneGeometry(S, S, n, n); geo.rotateX(-Math.PI / 2); geo.translate(0, 0, o.z ?? -12);
    const p = geo.attributes.position, c = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); p.setY(i, h(x, z)); const k = 0.72 + fbm(x * 0.35, z * 0.35) * 0.56; const q = o.paint ? o.paint(x, z) : [1, 1, 1]; c.set([k * q[0], k * q[1], k * q[2]], i * 3); }
    geo.setAttribute('color', new THREE.BufferAttribute(c, 3)); geo.computeVertexNormals();
    const m = this.mesh(geo, this.surface(id, [S / (o.rep ?? 3), S / (o.rep ?? 3)], {tint: o.tint, vc: true, rough: o.rough, bump: 1.8})); m.castShadow = false;
    return m;
  }
  /** scatter a scanned model; picks a random variant per spot when the file holds several */
  scatter(id: string, at: Pl[], o: {sway?: number; tint?: string; variants?: boolean; cast?: boolean; size?: number; sink?: number; emissive?: string} = {}) {
    this.jobs.push(loadModel(id).then((parts) => {
      const ids = [...new Set(parts.map((p) => p.id))]; const V = ids.length > 1 && (o.variants || id === 'pachira_aquatica_01') ? ids.map((q) => parts.filter((p) => p.id === q)) : [parts];
      const mats = new Map<THREE.Material, THREE.Material>();
      const mk = (src: THREE.MeshStandardMaterial) => { if (!mats.has(src)) { const m = src.clone(); if (o.tint) m.color.multiply(col(o.tint)); m.roughness = Math.max(0.55, m.roughness); if (src.alphaMap) { m.side = THREE.DoubleSide; m.alphaToCoverage = true; } if (o.sway) this.sway(m, o.sway); this.own.push(m); mats.set(src, m); } return mats.get(src)!; };
      V.forEach((set, vi) => {
        const pts = at.filter((_, i) => i % V.length === vi); if (!pts.length) return;
        const bb = new THREE.Box3(); set.forEach((p) => { p.geo.computeBoundingBox(); bb.union(p.geo.boundingBox!); });
        const c = bb.getCenter(new THREE.Vector3()), hgt = bb.max.y - bb.min.y, k = o.size ? o.size / Math.max(hgt, 1e-3) : 1;
        set.forEach((p) => {
          const im = new THREE.InstancedMesh(p.geo, mk(p.mat), pts.length), M = new THREE.Matrix4(), q = new THREE.Quaternion();
          pts.forEach((a, i) => { const s = (a.s ?? 1) * k; q.setFromEuler(new THREE.Euler(a.tilt ?? 0, a.r ?? 0, 0)); const off = new THREE.Vector3(-c.x, -bb.min.y - (o.sink ?? 0) / k, -c.z).multiplyScalar(s).applyQuaternion(q); M.compose(new THREE.Vector3(a.x, (a.y ?? this.height(a.x, a.z)), a.z).add(off), q, new THREE.Vector3(s, s, s)); im.setMatrixAt(i, M); });
          im.castShadow = o.cast ?? true; im.receiveShadow = true; im.frustumCulled = false;
          if (p.mat.alphaMap) im.customDepthMaterial = new THREE.MeshDepthMaterial({depthPacking: THREE.RGBADepthPacking, alphaMap: p.mat.alphaMap, alphaTest: 0.4});
          this.scene.add(im); this.own.push(im);
        });
      });
    }));
  }
  /** one scanned prop as a movable object */
  prop(id: string, p: V3, o: {size?: number; r?: V3; tint?: string; sink?: number; hide?: number[]} = {}) {
    const g = new THREE.Group(); this.add(g, p, o.r);
    this.jobs.push(loadModel(id).then((parts) => { const bb = new THREE.Box3(); parts.forEach((q) => { q.geo.computeBoundingBox(); bb.union(q.geo.boundingBox!); }); const c = bb.getCenter(new THREE.Vector3()), h = bb.max.y - bb.min.y, k = o.size ? o.size / h : 1; const inner = new THREE.Group(); inner.scale.setScalar(k); parts.forEach((q, i) => { if (o.hide?.includes(i)) return; const m = q.mat.clone(); if (o.tint) m.color.multiply(col(o.tint)); this.own.push(m); const e = new THREE.Mesh(q.geo, m); e.position.set(-c.x, -bb.min.y, -c.z); e.castShadow = e.receiveShadow = true; inner.add(e); }); g.add(inner); }));
    return g;
  }

  // ---------- plants made here ----------
  palmGeo(seed: number, h: number) {
    const r = rand(seed), lean = (r() - 0.5) * 1.8, ln2 = (r() - 0.5) * 1.2, pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 9; i++) { const k = i / 9; pts.push(new THREE.Vector3(lean * k * k * h * 0.2, h * k, ln2 * k * k * h * 0.16)); }
    const c = new THREE.CatmullRomCurve3(pts), tr = new THREE.TubeGeometry(c, 26, 0.17, 10, false), P = tr.attributes.position;
    for (let i = 0; i < P.count; i++) { const ring = Math.floor(i / 11) / 26, o = c.getPointAt(ring), w = lerp(1.35, 0.72, Math.min(1, ring * 1.2)) + (ring < 0.06 ? 0.5 * (1 - ring / 0.06) : 0) + (Math.floor(ring * 26) % 2 ? 0.09 : 0); P.setXYZ(i, o.x + (P.getX(i) - o.x) * w, o.y + (P.getY(i) - o.y), o.z + (P.getZ(i) - o.z) * w); }
    tr.computeVertexNormals();
    const top = pts[9], pos: number[] = [], nor: number[] = [], cl: number[] = [], C = new THREE.Color();
    const n = 13 + Math.floor(r() * 4);
    for (let f = 0; f < n; f++) {
      const a = (f / n) * Math.PI * 2 + r() * 0.4, up = f % 3 === 0 ? 0.95 : f % 3 === 1 ? 0.45 : 0.05, L = h * (0.4 + r() * 0.1), dx = Math.cos(a), dz = Math.sin(a), old = up < 0.1 && r() > 0.45;
      const at = (k: number) => new THREE.Vector3(top.x + dx * L * k * (1 - 0.12 * k), top.y + up * L * k * 0.62 - L * 0.72 * k * k, top.z + dz * L * k * (1 - 0.12 * k));
      const seg = 22;
      for (let i = 1; i <= seg; i++) { const k = i / seg, p = at(k), q = at(Math.min(1, k + 0.03)), d = q.clone().sub(p).normalize(); if (d.lengthSq() < 0.1) d.set(dx, -1, dz).normalize(); const side = new THREE.Vector3(-dz, 0, dx), ll = L * 0.3 * Math.sin(Math.PI * Math.min(1, k * 0.86 + 0.13)) * (0.85 + r() * 0.3), wd = 0.075 * h * 0.24;
        for (const s of [-1, 1]) { const tip = p.clone().addScaledVector(side, s * ll).addScaledVector(d, ll * 0.55); tip.y -= ll * (0.38 + 0.35 * k); const b = p.clone().addScaledVector(d, wd); const nn = new THREE.Vector3(s * -dz * 0.35, 0.93, s * dx * 0.35).normalize(); pos.push(p.x, p.y, p.z, b.x, b.y, b.z, tip.x, tip.y, tip.z); C.set(old ? '#b98a4a' : ['#6f9a38', '#8aad42', '#5a8438', '#a3b54a'][Math.floor(r() * 4)]); for (let j = 0; j < 3; j++) { nor.push(nn.x, nn.y, nn.z); const e = j === 2 ? 1.18 : 0.82; cl.push(C.r * e, C.g * e, C.b * e); } } }
    }
    const lf = new THREE.BufferGeometry(); lf.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); lf.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); lf.setAttribute('color', new THREE.Float32BufferAttribute(cl, 3));
    return {tr, lf, top};
  }
  palms(at: Pl[], h = 6, o: {coconuts?: boolean} = {}) {
    const bark = this.surface('palm_tree_bark', [2, h * 0.9], {tint: '#d8b894', bump: 2});
    const leaf = this.sway(this.std({vertexColors: true, side: THREE.DoubleSide, roughness: 0.62}), 0.004, false) as THREE.MeshStandardMaterial; leaf.emissive = col('#51641c'); leaf.emissiveIntensity = 0.28;
    const nut = this.std({color: '#7a5a2c', roughness: 0.6}), ng = new THREE.SphereGeometry(0.15, 12, 10); this.own.push(ng);
    at.forEach((p, i) => { const {tr, lf, top} = this.palmGeo(i * 17 + 3 + Math.round(p.x * 7), h * (p.s ?? 1)); const g = new THREE.Group(); [new THREE.Mesh(tr, bark), new THREE.Mesh(lf, leaf)].forEach((m) => { m.castShadow = m.receiveShadow = true; g.add(m); }); this.own.push(tr, lf); if (o.coconuts !== false) for (let k = 0; k < 5; k++) { const m = new THREE.Mesh(ng, nut); m.position.set(top.x + Math.cos(k * 1.3) * 0.24, top.y - 0.22 - (k % 2) * 0.12, top.z + Math.sin(k * 1.3) * 0.24); m.castShadow = true; g.add(m); } this.add(g, [p.x, (p.y ?? this.height(p.x, p.z)) - 0.1, p.z], [0, p.r ?? i * 2.1, 0]); });
  }
  leafTex(kind: 'banana' | 'broad' | 'clump') {
    return paint(kind === 'clump' ? 512 : 256, 512, (x) => {
      if (kind === 'clump') { const r = rand(12); for (let i = 0; i < 74; i++) { const a = r() * 7, d = Math.sqrt(r()) * 190, X = 256 + Math.cos(a) * d, y = 256 + Math.sin(a) * d * 0.92, L = 44 + r() * 38, c = ['#5f8a35', '#7ba03f', '#4d7434', '#98ad48', '#b7a94a'][Math.floor(r() * 5)]; x.save(); x.translate(X, y); x.rotate(r() * 7); const p = () => { x.beginPath(); x.moveTo(0, 0); x.quadraticCurveTo(L * 0.5, -L * 0.34, L, 0); x.quadraticCurveTo(L * 0.5, L * 0.34, 0, 0); x.closePath(); }; volume(x, p, {x: 0, y: -L * 0.2, w: L, h: L * 0.4}, c, {dark: 0.45, sheen: 0.4}); ink(x, p, 2.6); brush(x, [[3, 0], [L * 0.86, 0]], 0.6, 1.4, 0.4, 'rgba(230,240,160,0.6)'); x.restore(); } return; }
      const ban = kind === 'banana', p = () => { x.beginPath(); x.moveTo(128, 508); if (ban) { x.bezierCurveTo(28, 430, 22, 130, 128, 6); x.bezierCurveTo(234, 130, 228, 430, 128, 508); } else { x.bezierCurveTo(-30, 440, 10, 150, 128, 6); x.bezierCurveTo(246, 150, 286, 440, 128, 508); } x.closePath(); };
      volume(x, p, {x: 24, y: 6, w: 208, h: 500}, ban ? '#7fa83e' : '#4f8a45', {dark: 0.4, sheen: 0.6}); x.save(); p(); x.clip();
      for (let i = 0; i < 30; i++) [-1, 1].forEach((s) => brush(x, curve([[128, 490 - i * 16], [128 + s * 60, 455 - i * 16], [128 + s * 118, 400 - i * 16]]), 1, i % 4 ? 1.6 : 3.4, 0.6, i % 4 ? 'rgba(30,60,30,0.35)' : 'rgba(226,240,150,0.5)'));
      if (ban) { x.globalCompositeOperation = 'destination-out'; [[1, 160], [-1, 230], [1, 330], [-1, 380], [-1, 120]].forEach(([s, y]) => { x.beginPath(); x.moveTo(128 + s * 30, y + 26); x.lineTo(128 + s * 130, y - 26); x.lineTo(128 + s * 130, y - 8); x.fill(); }); x.globalCompositeOperation = 'source-over'; } x.restore();
      brush(x, [[128, 508], [128, 250], [128, 20]], 9, 6, 2, '#d5e08a'); ink(x, p, 6);
    });
  }
  /** broad tropical leaves (banana / elephant ear): curved painted blades on real stalks */
  bigLeaves(at: Pl[], kind: 'banana' | 'broad', len = 1.8, n = 7) {
    const tx = this.leafTex(kind); this.own.push(tx);
    const mat = this.sway(this.std({map: tx, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.5, alphaToCoverage: true}), 0.018) as THREE.MeshStandardMaterial; mat.emissiveMap = tx; mat.emissive = col('#8a9a4a'); mat.emissiveIntensity = 0.22;
    const gs: THREE.BufferGeometry[] = [];
    for (let i = 0; i < n; i++) { const r = rand(i + 5), a = (i / n) * Math.PI * 2 + r() * 0.5, L = len * (0.75 + r() * 0.4), up = kind === 'banana' ? 1.25 - r() * 0.45 : 0.95 - r() * 0.3, q = new THREE.PlaneGeometry(L * (kind === 'banana' ? 0.36 : 0.62), L, 4, 9); const P = q.attributes.position; const st = kind === 'banana' ? len * 0.45 : len * 0.42;
      for (let j = 0; j < P.count; j++) { const u = P.getX(j), k = P.getY(j) / L + 0.5, an = up - k * (kind === 'banana' ? 1.7 : 1.35), w = Math.abs(u); let yy = 0, xx = 0; const N = 8; for (let e = 0; e < N; e++) { const b = up - ((e + 0.5) / N) * k * (kind === 'banana' ? 1.7 : 1.35); xx += (Math.cos(b) * L * k) / N; yy += (Math.sin(b) * L * k) / N; } P.setXYZ(j, xx + 0.05 + st * 0.18 - Math.sin(an) * w * 0.35, st + yy + Math.cos(an) * w * 0.45, u); }
      q.computeVertexNormals(); q.rotateY(a); gs.push(q); }
    const geo = mergeGeometries(gs)!; gs.forEach((q) => q.dispose()); this.inst(geo, mat, at, tx);
    const sg = mergeGeometries([...Array(n)].map((_, i) => { const r = rand(i + 5), a = (i / n) * Math.PI * 2 + r() * 0.5; const c = new THREE.CylinderGeometry(0.018 * len, 0.03 * len, len * 0.5, 6); c.translate(0, len * 0.24, 0); c.rotateZ(-0.2); c.rotateY(a); return c; }))!;
    this.inst(sg, this.sway(this.std({color: '#8fa04a', roughness: 0.7}), 0.018), at);
  }
  inst(geo: THREE.BufferGeometry, mat: THREE.Material, at: Pl[], alpha?: THREE.Texture, cast = true) {
    const im = new THREE.InstancedMesh(geo, mat, at.length), M = new THREE.Matrix4(), q = new THREE.Quaternion();
    at.forEach((a, i) => { const s = a.s ?? 1; q.setFromEuler(new THREE.Euler(a.tilt ?? 0, a.r ?? i * 1.9, 0)); M.compose(new THREE.Vector3(a.x, a.y ?? this.height(a.x, a.z), a.z), q, new THREE.Vector3(s, s, s)); im.setMatrixAt(i, M); });
    im.castShadow = cast; im.receiveShadow = true; im.frustumCulled = false; if (alpha) im.customDepthMaterial = new THREE.MeshDepthMaterial({depthPacking: THREE.RGBADepthPacking, map: alpha, alphaTest: 0.5});
    this.scene.add(im); this.own.push(geo, im); return im;
  }
  /** old jungle trees: buttressed trunk, scanned bark, vines, layered leaf crowns */
  trees(at: Pl[], h = 9, o: {crown?: boolean; vines?: boolean} = {}) {
    const bark = this.surface('japanese_camphor_bark', [3, 7], {tint: '#c9a68c', bump: 2.4}), ct = this.leafTex('clump'); this.own.push(ct);
    const lm = this.std({map: ct, alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.75, alphaToCoverage: true}); lm.emissiveMap = ct; lm.emissive = col('#9aa04a'); lm.emissiveIntensity = 0.2;
    const crown: Pl[] = [], vine = this.std({color: '#6a5a34', roughness: 1});
    at.forEach((p, i) => {
      const r = rand(i * 31 + 7 + Math.round(p.x * 13)), H = h * (p.s ?? 1), R = 0.3 * (p.s ?? 1) * (0.85 + r() * 0.5), geo = new THREE.CylinderGeometry(R * 0.62, R, H, 26, 26, true), P = geo.attributes.position, lx = (r() - 0.5) * 0.13, lz = (r() - 0.5) * 0.1, ph = r() * 6;
      for (let j = 0; j < P.count; j++) { const y = P.getY(j) / H + 0.5, a = Math.atan2(P.getZ(j), P.getX(j)), fl = Math.pow(1 - y, 9), k = 1 + fl * (1.9 + 1.7 * Math.max(0, Math.sin(a * 4 + ph))) + (fbm(a * 2.2 + ph, y * 13) - 0.5) * 0.3; P.setXYZ(j, P.getX(j) * k + lx * y * y * H + Math.sin(y * 5 + ph) * 0.09, y * H, P.getZ(j) * k + lz * y * y * H); }
      geo.computeVertexNormals(); const y0 = (p.y ?? this.height(p.x, p.z)) - 0.15; this.mesh(geo, bark, [p.x, y0, p.z]);
      if (o.crown !== false) for (let k = 0; k < 22; k++) { const a = r() * 7, d = Math.sqrt(r()) * H * 0.3, e = r(); crown.push({x: p.x + lx * H + Math.cos(a) * d, z: p.z + lz * H + Math.sin(a) * d, y: y0 + H * (0.8 + e * 0.32) - d * 0.22, s: H * (0.17 + r() * 0.1), r: r() * 7, tilt: (r() - 0.5) * 1.5}); }
      if (o.vines !== false && r() > 0.35) for (let k = 0; k < 2; k++) { const a = r() * 7, x0 = Math.cos(a) * (R + 0.35), z0 = Math.sin(a) * (R + 0.35), c = new THREE.CatmullRomCurve3([new THREE.Vector3(x0 * 0.6, H * 0.86, z0 * 0.6), new THREE.Vector3(x0 * 1.5, H * 0.45, z0 * 1.4), new THREE.Vector3(x0 * 1.7, H * (0.12 + r() * 0.2), z0 * 1.7)]); this.mesh(new THREE.TubeGeometry(c, 14, 0.022, 5), vine, [p.x, y0, p.z]); }
    });
    if (crown.length) { this.inst(new THREE.PlaneGeometry(1, 1), lm, crown.filter((_, i) => i % 4 !== 0), ct, false); this.inst(new THREE.PlaneGeometry(1, 1), lm, crown.filter((_, i) => i % 4 === 0), ct); }
  }
  /** leafy clumps for hillsides and hedges */
  clumps(at: Pl[], tint = '#ffffff') { const ct = this.leafTex('clump'); this.own.push(ct); const m = this.std({map: ct, alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.8, color: tint}); m.emissiveMap = ct; m.emissive = col('#8a9040'); m.emissiveIntensity = 0.15; const a = new THREE.PlaneGeometry(1, 1), b = a.clone().rotateY(1.57), g = mergeGeometries([a, b])!; const n = g.attributes.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 0.8, 0.6); this.inst(g, m, at, ct); }
  /** far tree line: painted silhouettes stacked in the haze */
  treeline(z: number, w: number, h: number, c1: string, seed = 1, y = 0) {
    const t = paint(2048, 512, (x) => { const r = rand(seed); const g = x.createLinearGradient(0, 80, 0, 512); g.addColorStop(0, c1); g.addColorStop(1, '#7d6a62'); x.fillStyle = g; for (let i = 0; i < 150; i++) { const X = r() * 2048, H = 130 + r() * 230, R = 24 + r() * 44; for (const q of [-2048, 0, 2048]) { x.beginPath(); for (let k = 0; k < 46; k++) { const a = k * 2.4, d = Math.sqrt(k / 46) * R * 1.25, X1 = X + q + Math.cos(a) * d * 1.25, y1 = 512 - H + Math.sin(a) * d * 0.8, e = 5 + hash(k, i) * 9; x.moveTo(X1 + e, y1); x.ellipse(X1, y1, e * 1.5, e * 0.7, hash(i, k) * 3, 0, 7); } x.rect(X + q - R * 1.1, 512 - H, R * 2.2, H); x.fill(); } } x.fillRect(0, 380, 2048, 132); });
    t.wrapS = THREE.RepeatWrapping; t.repeat.x = w / (h * 4); const m = this.std({map: t, alphaTest: 0.35, side: THREE.DoubleSide, emissiveMap: t, emissive: col('#ffffff'), emissiveIntensity: 0.22}); this.own.push(t);
    const q = this.mesh(new THREE.PlaneGeometry(w, h), m, [0, y + h / 2 - 0.4, z], undefined, false); q.receiveShadow = false; return q;
  }
  /** fallen leaves on the ground */
  litter(n: number, area: [number, number, number, number], seed = 2, cols = ['#c9853a', '#a65f2e', '#d9b04a', '#8a7a3a']) {
    const r = rand(seed), t = paint(128, 128, (x) => { const p = () => { x.beginPath(); x.moveTo(6, 64); x.quadraticCurveTo(64, 14, 122, 64); x.quadraticCurveTo(64, 114, 6, 64); x.closePath(); }; volume(x, p, {x: 6, y: 30, w: 116, h: 68}, '#f2e6d0', {dark: 0.5}); ink(x, p, 6); brush(x, [[8, 64], [116, 64]], 3, 4, 1, 'rgba(70,40,30,0.7)'); }); this.own.push(t);
    const at: Pl[] = [...Array(n)].map(() => { const x = lerp(area[0], area[1], r()), z = lerp(area[2], area[3], r()); return {x, z, y: this.height(x, z) + 0.012 + r() * 0.012, s: 0.09 + r() * 0.13, r: r() * 7}; });
    const g = new THREE.PlaneGeometry(1, 1, 2, 1); g.rotateX(-Math.PI / 2); const im = this.inst(g, this.std({map: t, alphaTest: 0.5, side: THREE.DoubleSide}), at, undefined, false); const c = new THREE.Color(); at.forEach((_, i) => im.setColorAt(i, c.set(cols[Math.floor(r() * cols.length)]))); return im;
  }
  /** grass tufts, painted blades with a sunlit tip */
  grass(at: Pl[], h = 0.4, c1 = '#7f9a3c', c2 = '#d8c860') {
    const t = paint(256, 256, (x) => { const r = rand(8); for (let i = 0; i < 30; i++) { const X = 40 + r() * 176, L = 110 + r() * 130, b = (r() - 0.5) * 120; const g = x.createLinearGradient(0, 256, 0, 256 - L); g.addColorStop(0, '#3d4a2c'); g.addColorStop(0.5, c1); g.addColorStop(1, c2); brush(x, curve([[X, 258], [X + b * 0.2, 256 - L * 0.6], [X + b, 256 - L]]), 11, 9, 1.4, INK); brush(x, curve([[X, 258], [X + b * 0.2, 256 - L * 0.6], [X + b, 256 - L]]), 7.6, 6, 0.6, g as any); } }); this.own.push(t);
    const a = new THREE.PlaneGeometry(1, 1), b = a.clone().rotateY(1.05), c = a.clone().rotateY(2.1), g = mergeGeometries([a, b, c])!; g.translate(0, 0.48, 0); const n = g.attributes.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 1, 0.2);
    this.inst(g, this.sway(this.std({map: t, alphaTest: 0.4, side: THREE.DoubleSide, alphaToCoverage: true}), 0.16), at.map((p) => ({...p, s: (p.s ?? 1) * h})), t, false);
  }

  // ---------- light sources, air and weather ----------
  lamp(p: V3, c = '#ffb45e', I = 9, dist = 7, flick = 0.12, glow = 0.8) {
    const l = new THREE.PointLight(col(c), I, dist, 1.7); this.add(l, p); const s = this.glow(p, c, glow); const seed = p[0] * 7 + p[2] * 3; const o = {on: 1}; this.on((t) => { const k = (1 - flick * (0.5 + 0.5 * Math.sin(t * 11 + seed) * Math.sin(t * 17.3 + seed * 2)) - flick * 0.5 * noise(t * 9, seed)) * o.on; l.intensity = I * k; (s.material as THREE.SpriteMaterial).opacity = 0.75 * k; }); return Object.assign(o, {l, s});
  }
  private gt?: THREE.Texture;
  glow(p: V3, c: string, size: number, op = 0.75) { this.gt ??= paint(128, 128, (x) => { const g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.18, 'rgba(255,255,255,.55)'); g.addColorStop(0.5, 'rgba(255,255,255,.14)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); }); const m = new THREE.SpriteMaterial({map: this.gt, color: col(c).multiplyScalar(1.7), transparent: true, opacity: op, depthWrite: false, blending: THREE.AdditiveBlending}); const s = new THREE.Sprite(m); s.scale.setScalar(size * 2); this.own.push(m); this.add(s, p); return s; }
  /** many small sprites whose state is computed from time */
  sprites(n: number, tex: THREE.Texture, f: (i: number, t: number, o: {p: THREE.Vector3; s: number; a: number; c: THREE.Color; r: number}) => void, o: {add?: boolean} = {}) {
    const g = new THREE.InstancedBufferGeometry(), b = new THREE.PlaneGeometry(1, 1); g.index = b.index; g.setAttribute('position', b.attributes.position); g.setAttribute('uv', b.attributes.uv); const P = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4), C = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4), R = new THREE.InstancedBufferAttribute(new Float32Array(n), 1); g.setAttribute('iP', P); g.setAttribute('iC', C); g.setAttribute('iR', R); g.instanceCount = n;
    const m = new THREE.ShaderMaterial({uniforms: {m: {value: tex}}, transparent: true, depthWrite: false, ...(o.add ? {blending: THREE.AdditiveBlending} : this.soft ? {blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor} : {}), vertexShader: 'attribute vec4 iP,iC; attribute float iR; varying vec2 u; varying vec4 c; void main(){ u=uv; c=iC; float s=sin(iR),k=cos(iR); vec2 q=mat2(k,s,-s,k)*position.xy*iP.w; vec4 v=modelViewMatrix*vec4(iP.xyz,1.); v.xy+=q; gl_Position=projectionMatrix*v; }', fragmentShader: 'uniform sampler2D m; varying vec2 u; varying vec4 c; void main(){ vec4 t=texture2D(m,u); gl_FragColor=vec4(c.rgb*t.rgb,t.a*c.a); if(gl_FragColor.a<.004) discard; }'});
    const e = new THREE.Mesh(g, m); e.frustumCulled = false; e.renderOrder = 5; this.scene.add(e); this.own.push(g, m); const s = {p: new THREE.Vector3(), s: 1, a: 1, c: new THREE.Color(), r: 0};
    this.on((t) => { for (let i = 0; i < n; i++) { s.a = 1; s.r = 0; s.s = 0; f(i, t, s); P.setXYZW(i, s.p.x, s.p.y, s.p.z, s.s); C.setXYZW(i, s.c.r, s.c.g, s.c.b, s.a); R.setX(i, s.r); } P.needsUpdate = C.needsUpdate = R.needsUpdate = true; }); return e;
  }
  private dt?: THREE.Texture; private pt?: THREE.Texture;
  dotTex() { return (this.dt ??= paint(64, 64, (x) => { const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, '#fff'); g.addColorStop(0.35, 'rgba(255,255,255,.85)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); })); }
  puffTex() { return (this.pt ??= paint(256, 256, (x) => { const r = rand(4); for (let i = 0; i < 26; i++) { const a = r() * 7, d = r() * 66, X = 128 + Math.cos(a) * d, y = 128 + Math.sin(a) * d, R = 26 + r() * 34, g = x.createRadialGradient(X - R * 0.3, y - R * 0.3, 0, X, y, R); g.addColorStop(0, 'rgba(255,255,255,.55)'); g.addColorStop(0.7, 'rgba(225,215,235,.32)'); g.addColorStop(1, 'rgba(210,200,230,0)'); x.fillStyle = g; x.fillRect(0, 0, 256, 256); } })); }
  motes(n: number, b: [V3, V3], c = '#ffe2a8', size = 0.022) { const r = rand(77), k = [...Array(n)].map(() => [r(), r(), r(), r() * 6]); const cc = col(c).multiplyScalar(1.6); this.sprites(n, this.dotTex(), (i, t, o) => { const q = k[i], w = (a: number, v: number) => (((a + v) % 1) + 1) % 1; o.p.set(lerp(b[0][0], b[1][0], w(q[0], t * 0.008 + Math.sin(t * 0.5 + q[3]) * 0.012)), lerp(b[0][1], b[1][1], w(q[1], t * 0.01 * (i % 2 ? 1 : -1))), lerp(b[0][2], b[1][2], q[2])); o.s = size * (0.6 + q[3] * 0.16); o.a = 0.35 + 0.45 * Math.sin(t * 1.5 + q[3] * 3); o.c.copy(cc); }, {add: true}); }
  fireflies(n: number, b: [V3, V3]) { const r = rand(31), k = [...Array(n)].map(() => [r(), r(), r(), r() * 6]); this.sprites(n, this.dotTex(), (i, t, o) => { const q = k[i]; o.p.set(lerp(b[0][0], b[1][0], q[0]) + Math.sin(t * 0.6 + q[3]) * 0.5, lerp(b[0][1], b[1][1], q[1]) + Math.sin(t * 0.9 + q[3] * 2) * 0.25, lerp(b[0][2], b[1][2], q[2])); o.s = 0.1; o.a = Math.max(0, Math.sin(t * 1.9 + q[3] * 4)); o.c.setRGB(2.4, 2.5, 0.7); }, {add: true}); }
  /** drifting leaves in the air */
  leafFall(n: number, b: [V3, V3], cs = ['#d99a3a', '#a9b04a', '#c4622d'], sp = 0.55) { const r = rand(15), k = [...Array(n)].map(() => [r(), r(), r(), r() * 6]), C = cs.map((c) => col(c)), t0 = paint(96, 96, (x) => { const p = () => { x.beginPath(); x.moveTo(5, 48); x.quadraticCurveTo(48, 12, 91, 48); x.quadraticCurveTo(48, 84, 5, 48); x.closePath(); }; volume(x, p, {x: 5, y: 24, w: 86, h: 48}, '#fff3df', {dark: 0.4}); ink(x, p, 6); }); this.own.push(t0); this.sprites(n, t0, (i, t, o) => { const q = k[i], H = b[1][1] - b[0][1], y = b[1][1] - ((q[1] * H + t * sp * (0.7 + q[0] * 0.6)) % H); o.p.set(lerp(b[0][0], b[1][0], q[0]) + Math.sin(t * 1.4 + q[3]) * 0.45, y, lerp(b[0][2], b[1][2], q[2])); o.s = 0.1 + q[2] * 0.07; o.r = Math.sin(t * 2.3 + q[3]) * 1.6; o.c.copy(C[i % 3]); }); }
  puff(p: V3, t0: number, o: {n?: number; r?: number; c?: string; life?: number; up?: number; flat?: boolean} = {}) { const n = o.n ?? 14, r = rand(Math.round(t0 * 100)), k = [...Array(n)].map(() => [r(), r(), r()]), c = col(o.c ?? '#d9b48a'), life = o.life ?? 0.9; this.sprites(n, this.puffTex(), (i, t, s) => { const q = k[i], e = (t - t0) / (life * (0.7 + q[2] * 0.5)); if (e <= 0 || e >= 1) return; const d = (1 - Math.pow(1 - e, 3)) * (o.r ?? 0.7) * (0.4 + q[1] * 0.8), a = (i / n) * 6.283; s.p.set(p[0] + Math.cos(a) * d, p[1] + 0.08 + d * (o.flat ? 0.12 : 0.4) * q[2] + e * (o.up ?? 0.25), p[2] + Math.sin(a) * d * 0.7); s.s = (0.25 + e * 0.55) * (o.r ?? 0.7); s.a = (1 - e) * 0.75; s.r = q[0] * 6 + e; s.c.copy(c); }); }
  /** ground burst: flash, fireball, black smoke, flung earth */
  blast(p: V3, t0: number, S = 1) {
    const r = rand(Math.round((t0 + 3) * 977)), n = 26, k = [...Array(n)].map(() => [r(), r(), r(), r()]); const l = this.lamp([p[0], p[1] + 0.7 * S, p[2] + 0.4], '#ffa040', 60 * S, 11 * S, 0, 1.5 * S); this.on(() => 0); let now = 0; this.upd.unshift((t) => (now = t)); Object.defineProperty(l, 'on', {get: () => { const e = now - t0; return e < 0 ? 0 : Math.exp(-e * 8); }});
    this.sprites(n, this.puffTex(), (i, t, s) => { const q = k[i], e = (t - t0) / (0.95 + q[2] * 0.7); if (e <= 0 || e >= 1) return; const u = 1 - Math.pow(1 - e, 4), a = q[0] * 6.283; s.p.set(p[0] + Math.cos(a) * u * 0.75 * S * q[1], p[1] + 0.15 * S + u * (0.5 + q[3] * 1.7) * S, p[2] + Math.sin(a) * u * 0.5 * S); s.s = (0.45 + u * 1.15) * S * (0.6 + q[2] * 0.5); s.r = q[3] * 6 + e * 1.4; s.a = Math.min(1, (1 - e) * 1.5) * 0.92; const h = Math.max(0, 1 - e * 3.4); s.c.setRGB(0.16 + h * 5.5, 0.12 + h * h * 2.7, 0.16 + h * h * h * 0.9); });
    this.sprites(46, this.dotTex(), (i, t, s) => { const e = t - t0; if (e < 0 || e > 1.5) return; const a = hash(i, 1) * 6.283, v = (2.2 + hash(i, 2) * 4) * S, y = p[1] + v * e * (0.9 + hash(i, 3)) - 5.5 * e * e; if (y < p[1] - 0.1) return; s.p.set(p[0] + Math.cos(a) * v * 0.42 * e, y, p[2] + Math.sin(a) * v * 0.3 * e + 0.1); s.s = (0.04 + hash(i, 4) * 0.12) * S; const hot = i % 4 === 0; s.c.setRGB(hot ? 5 : 0.13, hot ? 1.9 : 0.08, hot ? 0.3 : 0.09); });
  }
  smoke(p: V3, o: {n?: number; h?: number; w?: number; c?: string; a?: number; sp?: number; drift?: number} = {}) { const n = o.n ?? 26, c = col(o.c ?? '#6a5a72'); this.sprites(n, this.puffTex(), (i, t, s) => { const e = ((i / n + t * (o.sp ?? 0.11)) % 1), w = hash(i, 3); s.p.set(p[0] + (o.drift ?? 0.9) * e * e * (o.h ?? 5) * 0.4 + Math.sin(i * 2.4 + e * 4) * (o.w ?? 0.4) * (0.3 + e), p[1] + e * (o.h ?? 5), p[2] + Math.cos(i * 1.7) * 0.25); s.s = (0.4 + e * 2.1) * (o.w ?? 0.4) * 2.2; s.a = (o.a ?? 0.5) * Math.sin(Math.min(1, e * 4) * 1.57) * (1 - e); s.r = w * 6 + t * 0.2 * (w - 0.5); s.c.copy(c); }); }
  sparks(p: V3, o: {t0?: number; n?: number; v?: number; life?: number; loop?: boolean; spread?: number} = {}) { const n = o.n ?? 30, r = rand(9 + n), k = [...Array(n)].map(() => [r(), r(), r()]); this.sprites(n, this.dotTex(), (i, t, s) => { const q = k[i], L = (o.life ?? 1) * (0.5 + q[2] * 0.7); let e = o.loop ? ((t / L + q[0]) % 1) * L : t - (o.t0 ?? 0); if (e < 0 || e > L) return; const a = q[1] * 6.28, v = (o.v ?? 2.4) * (0.4 + q[2]), sp = o.spread ?? 0.5; s.p.set(p[0] + Math.cos(a) * v * sp * e * (0.4 + q[0]) + Math.sin(t * 5 + i) * 0.04, p[1] + v * e - (o.loop ? 0.15 : 2.6) * e * e, p[2] + Math.sin(a) * v * sp * e * 0.6); s.s = 0.05 * (1 - e / L) + 0.012; s.a = 1; s.c.setRGB(6, 2.6 * (1 - (e / L) * 0.6), 0.5); }, {add: true}); }
  /** camp fire: logs, stacked flame tongues, embers, light */
  fire(p: V3, size = 1) {
    const bark = this.surface('japanese_camphor_bark', [1, 1], {tint: '#7a5a48'}), g = new THREE.CylinderGeometry(0.055 * size, 0.07 * size, 0.75 * size, 9); for (let i = 0; i < 5; i++) { const m = this.mesh(g, bark, [p[0] + Math.cos(i * 1.257) * 0.16 * size, p[1] + 0.13 * size, p[2] + Math.sin(i * 1.257) * 0.16 * size]); m.rotation.set(Math.sin(i * 1.257) * -0.95, 0, Math.cos(i * 1.257) * 0.95); }
    for (let i = 0; i < 9; i++) this.prop('stone_01', [p[0] + Math.cos(i * 0.698) * 0.47 * size, p[1] - 0.02, p[2] + Math.sin(i * 0.698) * 0.47 * size], {size: 0.13 * size, r: [0, i, 0], tint: '#b8a8c0'});
    const ft = paint(128, 256, (x) => { const f = (s: number, c: string) => { x.save(); x.translate(64, 250); x.scale(s, s); x.beginPath(); x.moveTo(0, 0); x.bezierCurveTo(-74, -30, -44, -120, -8, -240); x.bezierCurveTo(4, -170, 66, -110, 46, -44); x.quadraticCurveTo(34, -4, 0, 0); x.fillStyle = c; x.fill(); x.restore(); }; f(1, '#ff6a1c'); f(0.76, '#ffa62e'); f(0.48, '#ffe36a'); f(0.24, '#fffbe2'); }); this.own.push(ft);
    const o = {on: 1}; this.sprites(9, ft, (i, t, s) => { const k = 0.6 + 0.4 * Math.abs(Math.sin(t * (6 + i * 0.7) + i * 2)), h = (0.95 - Math.abs(i - 4) * 0.13) * k * size * o.on; s.p.set(p[0] + (i - 4) * 0.055 * size + Math.sin(t * 7 + i) * 0.02, p[1] + 0.12 * size + h * 0.42, p[2] + 0.02 * (i % 3)); s.s = h; s.a = 0.95; s.r = Math.sin(t * 5 + i * 1.7) * 0.16; s.c.setRGB(2.1, 1.55, 1.1); });
    this.sparks([p[0], p[1] + 0.3, p[2]], {loop: true, n: 26, v: 1.15 * size, life: 1.7, spread: 0.3}); this.smoke([p[0], p[1] + 0.8 * size, p[2]], {n: 14, h: 3, w: 0.22 * size, a: 0.22, c: '#8a7a90'}); const l = this.lamp([p[0], p[1] + 0.55 * size, p[2] + 0.12], '#ff9340', 13 * size, 8, 0.3, 0.9); Object.defineProperty(l, 'on', {get: () => o.on}); return o;
  }
  rain(b: [V3, V3], n = 900, on: (t: number) => number = () => 1) {
    const r = rand(55), k = [...Array(n)].map(() => [r(), r(), r(), 0.8 + r() * 0.5]), P = new Float32Array(n * 6), g = new THREE.BufferGeometry(), A = new THREE.BufferAttribute(P, 3); g.setAttribute('position', A); const m = new THREE.LineBasicMaterial({color: col('#cfdcff'), transparent: true, opacity: 0.4, depthWrite: false}), L = new THREE.LineSegments(g, m); L.frustumCulled = false; this.scene.add(L); this.own.push(g, m); const H = b[1][1] - b[0][1];
    this.on((t) => { const a = on(t); m.opacity = 0.42 * a; for (let i = 0; i < n; i++) { const q = k[i], y = b[1][1] - ((q[1] * H + t * 11 * q[3]) % H), x = lerp(b[0][0], b[1][0], q[0]) + (y - b[0][1]) * 0.12, z = lerp(b[0][2], b[1][2], q[2]); P.set([x, y, z, x + 0.05, y + 0.42, z], i * 6); } A.needsUpdate = true; });
    const rt = paint(64, 64, (x) => { x.strokeStyle = '#fff'; x.lineWidth = 5; x.beginPath(); x.ellipse(32, 32, 26, 11, 0, 0, 7); x.stroke(); }); this.own.push(rt); this.sprites(90, rt, (i, t, s) => { const e = (t * 1.9 + hash(i, 1)) % 1, c = Math.floor(t * 1.9 + hash(i, 1)), x = lerp(b[0][0], b[1][0], hash(i, c)), z = lerp(b[0][2], b[1][2], hash(c, i + 9)); s.p.set(x, this.height(x, z) + 0.03, z); s.s = 0.05 + e * 0.22; s.a = (1 - e) * 0.65 * on(t); s.c.set('#cfdcff'); });
  }
  /** open sea with rolling swell, sun glitter and foam near the shore */
  sea(y: number, o: {size?: number; shore?: number; deep?: string; shallow?: string; amp?: number; z?: number} = {}) {
    const L = this.look, S = o.size ?? 160, geo = new THREE.PlaneGeometry(S, S, 200, 200); geo.rotateX(-Math.PI / 2); geo.translate(0, 0, o.z ?? -S / 2 + 10); const w = this.wind;
    const m = new THREE.ShaderMaterial({uniforms: {uT: w, uS: {value: v3(L.sunDir).normalize()}, sc: {value: col(L.sunCol)}, d: {value: col(o.deep ?? '#1d5a94')}, sh: {value: col(o.shallow ?? '#4fc0b8')}, hz: {value: col(L.horizon)}, am: {value: o.amp ?? 0.16}, shz: {value: o.shore ?? 999}},
      vertexShader: `uniform float uT,am; varying vec3 w; varying float hh; float wv(vec2 p){ return sin(p.x*.55+uT*1.1)*.5+sin(p.y*.8-uT*1.35+p.x*.3)*.55+sin((p.x+p.y)*1.5+uT*2.)*.2; } void main(){ vec3 p=position; hh=wv(p.xz); p.y+=hh*am; w=(modelMatrix*vec4(p,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`,
      fragmentShader: `precision highp float; uniform float uT,shz; uniform vec3 uS,sc,d,sh,hz; varying vec3 w; varying float hh; float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5); } float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
        float f2(vec2 p){ float s=0.,a=.5; for(int i=0;i<4;i++){ s+=a*n(p); p=mat2(1.28,.96,-.96,1.28)*p*1.15+3.7; a*=.52; } return s*1.06; }
        void main(){ vec3 V=normalize(cameraPosition-w); float D=length(cameraPosition-w); vec2 p=w.xz; float e=.09; vec2 q=mat2(.83,.56,-.56,.83)*p*1.05+vec2(uT*.35,uT*.5); float a=f2(q*.8); float ft=1./(1.+D*.035); vec2 gd=vec2(0.); for(int i=0;i<9;i++){ float k=float(i),an=k*2.4+.6,fq=1.1*pow(1.42,k); vec2 dr=vec2(cos(an),sin(an)); gd+=dr*cos(dot(p,dr)*fq+uT*(1.1+k*.42)+k*1.7+a*2.)*(.17-.008*k)*smoothstep(60./fq,8./fq,D*.35); } vec3 N=normalize(vec3(gd.x*ft,1.,gd.y*ft)); float fr=pow(1.-max(0.,dot(N,V)),4.); float near=smoothstep(9.,0.,shz-w.z); vec3 cl=mix(d,sh,clamp(near*.9+hh*.14+.1,0.,1.)); cl*=.72+.4*a; cl=mix(cl,hz,fr*.62); vec3 R=reflect(-V,N); float gl=pow(max(0.,dot(R,uS)),90.); cl+=sc*(gl*2.6+pow(max(0.,dot(R,uS)),12.)*.28);
          float fo=smoothstep(.62,.74,f2(p*vec2(.9,1.6)+vec2(uT*.2,-uT*.3)))*smoothstep(.15,.9,hh)*.6*ft; float ed=shz-w.z+sin(w.x*.8+uT*.8)*.35+a*.8; fo+=smoothstep(.55,.0,abs(ed-.35-.3*sin(uT*.9)))*.9+smoothstep(.3,.0,abs(ed-1.9-.5*sin(uT*.7+1.)))*.6*step(.42,a); cl=mix(cl,vec3(1.02,.98,1.),clamp(fo,0.,1.)); gl_FragColor=vec4(cl,1.); }`});
    const e = new THREE.Mesh(geo, m); e.position.y = y; e.frustumCulled = false; this.scene.add(e); this.own.push(geo, m); return e;
  }
  /** nipa hut on stilts: bamboo walls, reed roof, lit window */
  hut(p: V3, r = 0, s = 1) {
    const g = new THREE.Group(); this.add(g, p, [0, r, 0], s); const wall = this.surface('bamboo_wall_02', [2, 1.2], {tint: '#d8b890'}), roof = this.surface('reed_roof_03', [2.4, 1.6], {tint: '#d9a868', bump: 2.4, side: THREE.DoubleSide}), wood = this.surface('weathered_planks', [1, 0.6], {tint: '#a88468'});
    const M = (geo: THREE.BufferGeometry, m: THREE.Material, q: V3, ro: V3 = [0, 0, 0]) => { const e = new THREE.Mesh(geo, m); e.position.set(...q); e.rotation.set(...ro); e.castShadow = e.receiveShadow = true; g.add(e); this.own.push(geo); return e; };
    M(new THREE.BoxGeometry(3, 1.55, 2.3), wall, [0, 1.5, 0]); M(new THREE.BoxGeometry(3.7, 0.12, 3.3), wood, [0, 0.7, 0.25]); [-1.6, -0.55, 0.55, 1.6].forEach((x) => [-0.9, 1.6].forEach((z) => M(new THREE.CylinderGeometry(0.075, 0.09, 1.6, 8), wood, [x, 0, z]))); [-1.6, 1.6].forEach((x) => M(new THREE.CylinderGeometry(0.05, 0.06, 1.6, 8), wood, [x, 1.5, 1.7]));
    [1, -1].forEach((k) => M(new THREE.BoxGeometry(4.3, 0.16, 2.35, 1, 1, 1), roof, [0, 2.86, k * 0.98], [k * 0.72, 0, 0])); for (let i = 0; i < 4; i++) M(new THREE.BoxGeometry(0.55, 0.07, 0.26), wood, [-0.75, 0.14 + i * 0.15, 2.45 - i * 0.18]);
    const win = this.std({color: '#ffcf7a', emissive: col('#ffae4a'), emissiveIntensity: 3}); M(new THREE.PlaneGeometry(0.62, 0.6), win, [0.72, 1.62, 1.156]); const door = this.std({color: '#2c1c2c', emissive: col('#ff9a3c'), emissiveIntensity: 0.35}); M(new THREE.PlaneGeometry(0.74, 1.24), door, [-0.72, 1.38, 1.156]); [[0.72, 1.62, 0.04, 0.62], [0.72, 1.62, 0.66, 0.045], [0.38, 1.62, 0.06, 0.66], [1.06, 1.62, 0.06, 0.66], [0.72, 1.95, 0.76, 0.06], [0.72, 1.3, 0.76, 0.06]].forEach(([x, y, w, h]) => M(new THREE.BoxGeometry(w, h, 0.05), wood, [x, y, 1.18]));
    const l = new THREE.PointLight(col('#ffa04a'), 7, 6, 1.8); l.position.set(0.7, 1.5, 2.1); g.add(l); const st = {on: 1}; this.on(() => { win.emissiveIntensity = 3 * st.on; door.emissiveIntensity = 0.35 * st.on; win.color.set(st.on > 0.5 ? '#ffcf7a' : '#2c2440'); l.intensity = 7 * st.on; }); return Object.assign(st, {g});
  }
  /** loose sheet of paper as real bent geometry */
  sheet(a: {k: string; n?: number}, w: number, h: number) { const t = a.k === 'photo' ? paint(512, 612, (x) => { x.translate(256, 306); x.scale(8, 8); drawPhoto(x, 60, 72); }) : paint(512, Math.round((512 * h) / w), (x) => { x.translate(256, (256 * h) / w); const s = 7.2; x.scale(s, s); drawPaper(x, {bend: 0.01, ...a}, 68, (68 * h) / w, 2.6); }); this.own.push(t); const m = this.std({map: t, side: THREE.DoubleSide, alphaTest: 0.5, emissiveMap: t, emissive: col('#fff'), emissiveIntensity: 0.2}); const g = new THREE.PlaneGeometry(w, h, 6, 6), P = g.attributes.position; for (let i = 0; i < P.count; i++) P.setZ(i, Math.sin((P.getX(i) / w + 0.5) * 3.1) * w * 0.14); g.computeVertexNormals(); const e = new THREE.Mesh(g, m); e.castShadow = true; this.own.push(g); this.scene.add(e); return e; }

  actor(f: Figure, res = 3.4, size = 1) { const a = new Actor(this, f, res, size); return a; }
  tick(t: number) { const c = this.g.cam.position; this.fill.position.set(c.x - Math.sign(-this.look.sunDir[0]) * -1.5, c.y + 2.5, c.z); this.fill.target.position.set(c.x, c.y, c.z).add(new THREE.Vector3(0, 0, -6).applyQuaternion(this.g.cam.quaternion)); this.fill.intensity = this.look.sunI * this.fillI; this.wind.value = t; ((this.sky.material as THREE.ShaderMaterial).uniforms.uT.value = t); (this.sky.material as THREE.ShaderMaterial).uniforms.fl.value = this.flash; this.upd.forEach((f) => f(t)); }
  dispose() { this.own.forEach((o) => o.dispose()); this.sun.shadow.map?.dispose(); (this.sky.material as THREE.Material).dispose(); }
}

/** a painted character standing in the 3D set: catches light, casts and receives shadow */
export class Actor {
  c: HTMLCanvasElement; n: HTMLCanvasElement; x: C2; nx: C2; map: THREE.CanvasTexture; nor: THREE.CanvasTexture; card: THREE.Mesh; caster: THREE.Mesh; blob: THREE.Mesh; g = new THREE.Group(); mat: THREE.MeshLambertMaterial;
  static AW = 330; static AH = 336; static FOOT = 22;
  y0 = 0; blobK = 1;
  constructor(public w: World, public f: Figure, public res: number, public size: number) {
    const mk = () => { const c = document.createElement('canvas'); c.width = Math.round(Actor.AW * res); c.height = Math.round(Actor.AH * res); return c; };
    this.c = mk(); this.n = mk(); this.x = this.c.getContext('2d')!; this.nx = this.n.getContext('2d')!;
    const T = (c: HTMLCanvasElement) => { const t = new THREE.CanvasTexture(c); t.anisotropy = 4; t.minFilter = THREE.LinearMipmapLinearFilter; return t; }; this.map = T(this.c); this.map.colorSpace = THREE.SRGBColorSpace; this.nor = T(this.n);
    const geo = new THREE.PlaneGeometry(Actor.AW * U * size, Actor.AH * U * size); geo.translate(0, (Actor.AH / 2 - Actor.FOOT) * U * size, 0);
    const m = (this.mat = new THREE.MeshLambertMaterial({map: this.map, normalMap: this.nor, alphaTest: 0.12, transparent: true, emissiveMap: this.map, emissive: col('#ffffff'), emissiveIntensity: 0.24, side: THREE.DoubleSide})); m.normalScale.set(0.95, 0.95); m.color.set('#d6d2d6');
    const dir = {value: v3(w.look.sunDir).normalize()}; // skip our own shadow caster, keep trees/roofs
    m.onBeforeCompile = (s) => { s.uniforms.uTo = dir; s.vertexShader = 'uniform vec3 uTo;\n' + s.vertexShader.replace('#include <shadowmap_vertex>', THREE.ShaderChunk.shadowmap_vertex.replace(/shadowWorldPosition = worldPosition \+ vec4\( shadowWorldNormal \* directionalLightShadow/g, 'shadowWorldPosition = worldPosition + vec4( uTo * 0.95, 0 ) + vec4( 0.0 * shadowWorldNormal * directionalLightShadow')); };
    this.card = new THREE.Mesh(geo, m); this.card.receiveShadow = true;
    this.caster = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({colorWrite: false, depthWrite: false})); this.caster.castShadow = true; this.caster.customDepthMaterial = new THREE.MeshDepthMaterial({depthPacking: THREE.RGBADepthPacking, map: this.map, alphaTest: 0.4, side: THREE.DoubleSide});
    this.blob = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({map: w.dotTex(), color: '#1c0a30', transparent: true, opacity: 0.62, depthWrite: false})); this.blob.rotation.x = -Math.PI / 2; this.blob.renderOrder = 2;
    this.g.add(this.card, this.caster); w.scene.add(this.g, this.blob); w.own.push(geo, m, this.map, this.nor, this.blob.material as THREE.Material);
  }
  /** place and pose. p = world position of the feet; rz rolls the card (falling, lying) */
  set(p: V3, pose: Partial<Pose>, t: number, o: {rz?: number; yaw?: number; visible?: boolean; blob?: number; tilt?: number; ground?: number} = {}) {
    const vis = o.visible ?? true; this.g.visible = this.blob.visible = vis; if (!vis) return;
    const {x, nx, res} = this, W = this.c.width, H = this.c.height; const sd = this.w.look.sunDir[0] > 0 ? -1 : 1;
    for (const k of [x, nx]) { k.setTransform(1, 0, 0, 1, 0, 0); k.clearRect(0, 0, W, H); k.setTransform(res, 0, 0, res, W / 2, (Actor.AH - Actor.FOOT) * res); }
    drawFigure(x, nx, this.f, {side: sd, ...pose}, t); nx.setTransform(1, 0, 0, 1, 0, 0); nx.globalCompositeOperation = 'destination-over'; nx.fillStyle = 'rgb(128,128,255)'; nx.fillRect(0, 0, W, H); nx.globalCompositeOperation = 'source-over'; this.map.needsUpdate = this.nor.needsUpdate = true;
    const cam = this.w.g.cam.position; this.g.position.set(...p); const yaw = Math.atan2(cam.x - p[0], cam.z - p[2]) * 0.92 + (o.yaw ?? 0);
    this.card.rotation.set(o.tilt ?? 0, yaw, o.rz ?? 0, 'YXZ'); const s = this.w.sun.position.clone().sub(this.w.sun.target.position); this.caster.rotation.set(0, Math.atan2(s.x, s.z), (o.rz ?? 0) * (Math.cos(yaw - Math.atan2(s.x, s.z)) >= 0 ? 1 : -1), 'YXZ');
    const gy = o.ground ?? this.w.height(p[0], p[2]), hgt = Math.max(0, p[1] - gy); this.blob.position.set(p[0], gy + 0.03, p[2] + 0.02); this.blob.scale.set(1.35 * this.size / (1 + hgt * 1.5), 0.62 * this.size / (1 + hgt * 1.5), 1); (this.blob.material as THREE.MeshBasicMaterial).opacity = (o.blob ?? 0.62) / (1 + hgt * 2);
  }
}
export {INK, rand, smooth, v3};
export type {V3};
