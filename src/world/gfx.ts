// Renderer, camera lens and cinematic post: ink lines, coloured haze, sun shafts, depth of field, bloom, grade.
import * as THREE from 'three';

export const W = 1080, H = 1920;
export type V3 = [number, number, number];
export const v3 = (a: V3 | number[]) => new THREE.Vector3(a[0], a[1], a[2]);
export const col = (c: string) => new THREE.Color(c);

export type Look = {
  sunDir: V3; sunCol: string; sunI: number; sky: string; ground: string; ambI: number; // light
  zenith: string; horizon: string; glow: string; cloud: number; cloudCol: string; cloudDark: string; stars: number; moon: number; // sky
  haze: string; hazeSun: string; hazeD: number; hazeH: number; // air (density, height falloff)
  shafts: number; bloom: number; ink: number; exposure: number; sat: number; contrast: number; vignette: number; warm: string; cool: string; env: number;
};
export const LOOKS: Record<string, Look> = {
  // low golden sun, plum shadows (the reference look)
  gold: {sunDir: [-0.72, 0.5, -0.3], sunCol: '#ffc27a', sunI: 7.5, sky: '#8f9cf0', ground: '#8a5a5e', ambI: 0.95, zenith: '#3f78c4', horizon: '#ffd9a0', glow: '#ffb45e', cloud: 0.42, cloudCol: '#fff3e0', cloudDark: '#c7a0b4', stars: 0, moon: 0, haze: '#b7a6b8', hazeSun: '#ffcf94', hazeD: 0.012, hazeH: 0.1, shafts: 0.6, bloom: 0.42, ink: 0.85, exposure: 1.02, sat: 1.22, contrast: 1.1, vignette: 0.42, warm: '#ffe6c2', cool: '#5a3f9a', env: 0.35},
  morning: {sunDir: [0.66, 0.62, 0.2], sunCol: '#ffe0a8', sunI: 7, sky: '#9cc4f0', ground: '#8a6a5e', ambI: 1.35, zenith: '#2f7fd0', horizon: '#d8ecf4', glow: '#fff0c4', cloud: 0.55, cloudCol: '#ffffff', cloudDark: '#a9b6dc', stars: 0, moon: 0, haze: '#a8c4e0', hazeSun: '#ffe9bf', hazeD: 0.009, hazeH: 0.09, shafts: 0.38, bloom: 0.34, ink: 0.85, exposure: 1.0, sat: 1.24, contrast: 1.08, vignette: 0.34, warm: '#fff0d4', cool: '#4a4fa8', env: 0.4},
  sunset: {sunDir: [0.55, 0.2, -0.8], sunCol: '#ff9a52', sunI: 7.5, sky: '#9a86d8', ground: '#a0586a', ambI: 1.35, zenith: '#4a4a9c', horizon: '#ff9f6a', glow: '#ffcf70', cloud: 0.62, cloudCol: '#ffb98a', cloudDark: '#7a559a', stars: 0, moon: 0, haze: '#b888b0', hazeSun: '#ffa766', hazeD: 0.014, hazeH: 0.1, shafts: 0.5, bloom: 0.55, ink: 0.85, exposure: 1.04, sat: 1.24, contrast: 1.1, vignette: 0.42, warm: '#ffdcb8', cool: '#4d3596', env: 0.4},
  dusk: {sunDir: [-0.5, 0.36, 0.5], sunCol: '#8f8cf0', sunI: 1.5, sky: '#7a7ad8', ground: '#6a4a70', ambI: 1.15, zenith: '#23265c', horizon: '#e88a6e', glow: '#ffb36a', cloud: 0.6, cloudCol: '#d88a90', cloudDark: '#4a3f7c', stars: 0.25, moon: 0, haze: '#6a5a96', hazeSun: '#e8906a', hazeD: 0.013, hazeH: 0.1, shafts: 0, bloom: 0.75, ink: 0.85, exposure: 1.1, sat: 1.2, contrast: 1.08, vignette: 0.5, warm: '#ffe0bc', cool: '#3a3590', env: 0.25},
  moon: {sunDir: [0.45, 0.62, -0.55], sunCol: '#a9c4ff', sunI: 2.5, sky: '#5f78c8', ground: '#33305c', ambI: 0.85, zenith: '#0e1538', horizon: '#3a4a86', glow: '#9fb8f0', cloud: 0.5, cloudCol: '#8fa2d8', cloudDark: '#1d2550', stars: 1, moon: 1, haze: '#36457e', hazeSun: '#8fa8e0', hazeD: 0.014, hazeH: 0.1, shafts: 0.32, bloom: 0.8, ink: 0.85, exposure: 1.18, sat: 1.15, contrast: 1.08, vignette: 0.55, warm: '#e8ecff', cool: '#2a2f86', env: 0.2},
  storm: {sunDir: [0.3, 0.75, 0.35], sunCol: '#9fb4ea', sunI: 1.7, sky: '#6a7cba', ground: '#38365a', ambI: 0.95, zenith: '#1b2140', horizon: '#4f5f8c', glow: '#7f94c4', cloud: 1, cloudCol: '#7a86b0', cloudDark: '#1a1f3c', stars: 0, moon: 0, haze: '#48568a', hazeSun: '#6f82ba', hazeD: 0.04, hazeH: 0.09, shafts: 0, bloom: 0.6, ink: 0.85, exposure: 1.12, sat: 1.08, contrast: 1.1, vignette: 0.55, warm: '#dfe6ff', cool: '#2c3280', env: 0.2},
  indoor: {sunDir: [0.75, 0.55, 0.35], sunCol: '#ffcf8c', sunI: 4.6, sky: '#a890d0', ground: '#8a5a48', ambI: 1.0, zenith: '#6aa0dc', horizon: '#ffe4bc', glow: '#ffe4a8', cloud: 0.4, cloudCol: '#ffffff', cloudDark: '#b0a8d0', stars: 0, moon: 0, haze: '#a07aa0', hazeSun: '#ffca8a', hazeD: 0.02, hazeH: 0.05, shafts: 0, bloom: 0.6, ink: 0.85, exposure: 1.05, sat: 1.2, contrast: 1.1, vignette: 0.45, warm: '#ffe6c4', cool: '#4a3596', env: 0.3},
};

const QV = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }';
const pass = (frag: string, uniforms: Record<string, any>) => new THREE.ShaderMaterial({vertexShader: QV, fragmentShader: `precision highp float; varying vec2 vUv;\n${frag}`, uniforms: Object.fromEntries(Object.entries(uniforms).map(([k, v]) => [k, {value: v}])), depthTest: false, depthWrite: false, toneMapped: false});

export class Gfx {
  r: THREE.WebGLRenderer; cam = new THREE.PerspectiveCamera(38, W / H, 0.12, 400);
  main: THREE.WebGLRenderTarget; a: THREE.WebGLRenderTarget; q1: THREE.WebGLRenderTarget; q2: THREE.WebGLRenderTarget; s1: THREE.WebGLRenderTarget; s2: THREE.WebGLRenderTarget; d1: THREE.WebGLRenderTarget;
  quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); qs = new THREE.Scene(); qc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  air; shaft; bright; blur; dof; fin; w: number; h: number;
  constructor(canvas: HTMLCanvasElement, scale = 1) {
    this.w = Math.round(W * scale); this.h = Math.round(H * scale);
    const r = (this.r = new THREE.WebGLRenderer({canvas, antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance'}));
    r.setPixelRatio(1); r.setSize(this.w, this.h, false);
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.toneMapping = THREE.NoToneMapping; r.outputColorSpace = THREE.LinearSRGBColorSpace; r.info.autoReset = false;
    const rt = (w: number, h: number, o = {}) => new THREE.WebGLRenderTarget(Math.max(1, Math.round(w)), Math.max(1, Math.round(h)), {type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, ...o});
    this.main = rt(this.w, this.h, {depthBuffer: true, samples: 4, depthTexture: new THREE.DepthTexture(this.w, this.h, THREE.UnsignedIntType)});
    this.a = rt(this.w, this.h); this.d1 = rt(this.w / 2, this.h / 2); this.q1 = rt(this.w / 4, this.h / 4); this.q2 = rt(this.w / 4, this.h / 4); this.s1 = rt(this.w / 4, this.h / 4); this.s2 = rt(this.w / 4, this.h / 4);
    this.qs.add(this.quad); this.quad.frustumCulled = false;
    const D = 'uniform sampler2D tD; uniform vec2 uNF; float lin(vec2 u){ float z=texture2D(tD,u).x; return uNF.x*uNF.y/(uNF.y-z*(uNF.y-uNF.x)); }\n';
    const nf = new THREE.Vector2(this.cam.near, this.cam.far), px = new THREE.Vector2(1 / this.w, 1 / this.h);
    // haze + contour ink, needs world position
    this.air = pass(`${D} uniform sampler2D tC; uniform vec2 px; uniform mat4 uIP,uIV; uniform vec3 uCam,uSun,uHaze,uHazeS; uniform float uDen,uHt,uInk;
      void main(){ vec3 c=texture2D(tC,vUv).rgb; float d=lin(vUv);
        vec2 o=px*1.35; float a=lin(vUv+vec2(o.x,0.)),b=lin(vUv-vec2(o.x,0.)),e=lin(vUv+vec2(0.,o.y)),f=lin(vUv-vec2(0.,o.y));
        float lap=max(0.,max(max(a,b),max(e,f))-d)/d; float crv=abs(a+b+e+f-4.*d)/d;
        float k=smoothstep(.035,.11,lap)*.95+smoothstep(.012,.05,crv)*.35; k*=smoothstep(26.,5.,d)*uInk;
        c=mix(c,vec3(.055,.028,.05),clamp(k,0.,.92));
        vec4 v=uIP*vec4(vUv*2.-1.,.5,1.); vec3 rd=normalize((uIV*vec4(normalize(v.xyz/v.w),0.)).xyz); vec3 fw=normalize((uIV*vec4(0.,0.,-1.,0.)).xyz); float t=d/max(.05,dot(rd,fw)); float sky=step(390.,d);
        vec3 p=uCam+rd*t; float hy=max(0.,(uCam.y+p.y)*.5); float dn=1.-exp(-t*uDen*exp(-hy*uHt)); dn=mix(dn,dn*.35,sky);
        float s=pow(max(0.,dot(rd,uSun)),5.); c=mix(c,mix(uHaze,uHazeS,clamp(s*1.1,0.,1.)),clamp(dn,0.,.93));
        gl_FragColor=vec4(c,1.); }`, {tC: null, tD: null, uNF: nf, px, uIP: new THREE.Matrix4(), uIV: new THREE.Matrix4(), uCam: new THREE.Vector3(), uSun: new THREE.Vector3(), uHaze: col('#fff'), uHazeS: col('#fff'), uDen: 0, uHt: 0, uInk: 1});
    this.shaft = pass(`${D} uniform sampler2D tC; uniform vec2 uS; uniform float uOn,uT; uniform vec3 uCol; float n(vec2 p){return fract(sin(dot(p,vec2(12.98,78.23)))*43758.5);}
      void main(){ vec2 d=(uS-vUv)/36.; vec2 u=vUv+d*n(vUv*913.)*.9; float a=0.,w=1.; for(int i=0;i<36;i++){ u+=d; vec2 q=clamp(u,0.,1.); float s=smoothstep(60.,130.,lin(q)); float r=length((u-uS)*vec2(.5625,1.)); a+=s*w*exp(-r*2.4)*step(abs(u.x-.5),.8)*step(abs(u.y-.5),.8); w*=.968; } gl_FragColor=vec4(uCol*a/36.*uOn*2.4*mix(.22,1.,smoothstep(4.,16.,lin(vUv))),1.); }`, {tC: null, tD: null, uNF: nf, uS: new THREE.Vector2(), uOn: 0, uT: 0, uCol: col('#fff')});
    this.bright = pass('uniform sampler2D tC; void main(){ vec3 c=texture2D(tC,vUv).rgb; float l=max(c.r,max(c.g,c.b)); gl_FragColor=vec4(min(c*smoothstep(1.45,3.4,l),vec3(7.)),1.); }', {tC: null});
    this.blur = pass('uniform sampler2D tC; uniform vec2 d; void main(){ vec3 c=vec3(0.); float s=0.; for(int i=-8;i<=8;i++){ float f=float(i),w=exp(-f*f/26.); c+=texture2D(tC,vUv+d*f).rgb*w; s+=w; } gl_FragColor=vec4(c/s,1.); }', {tC: null, d: new THREE.Vector2()});
    this.dof = pass(`${D} uniform sampler2D tC; uniform vec2 px; uniform float uF,uA,uN; float coc(float z){ return min(clamp((z-uF-uN)/z*uA,0.,1.),.35+uA*.45)+clamp((uF-uN-z)/z*uA*.9,0.,1.); }
      void main(){ float z=lin(vUv),r0=coc(z); vec3 c=texture2D(tC,vUv).rgb; float w=1.,far=r0; for(int i=0;i<34;i++){ float f=float(i)+.5,R=sqrt(f/34.),a=f*2.39996; vec2 u=vUv+vec2(cos(a),sin(a))*R*px*13.; float zz=lin(u),r=coc(zz); float k=(zz<z?r:min(r,r0+.02))>=R*.86?1.:0.; vec3 s=texture2D(tC,u).rgb; k*=1.+min(3.,dot(s,vec3(.33)))*.5; c+=s*k; w+=k; far=max(far,k>0.?r:0.); } gl_FragColor=vec4(c/w,clamp(max(r0,far*.9)*1.7,0.,1.)); }`, {tC: null, tD: null, uNF: nf, px, uF: 5, uA: 1, uN: 0.8});
    this.fin = pass(`uniform sampler2D tC,tF,tB,tS; uniform float uE,uSat,uCon,uVig,uBl,uT,uFlash,uFade; uniform vec3 uW,uCl,uFl; float h(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1))+uT)*43758.5);}
      vec3 tm(vec3 x){ return clamp((x*(2.35*x+.06))/(x*(2.2*x+.62)+.13),0.,1.); }
      void main(){ vec4 f=texture2D(tF,vUv); vec3 c=mix(texture2D(tC,vUv).rgb,f.rgb,f.a); c+=texture2D(tB,vUv).rgb*uBl+texture2D(tS,vUv).rgb; c*=uE; c+=uFl*uFlash*.3+c*uFlash*1.6;
        c=tm(c); float l=dot(c,vec3(.3,.58,.12)); c=mix(vec3(l),c,uSat); c=mix(c,c*uW,smoothstep(.35,.95,l)*.75); c=mix(c,max(c,uCl*.14*(.4+l)),smoothstep(.3,.0,l)*.5); c=(c-.5)*uCon+.5;
        vec2 q=vUv-.5; c*=1.-uVig*smoothstep(.16,.62,dot(q,q)*1.35); c=mix(c,vec3(.03,.015,.05),uFade); c=pow(max(c,0.),vec3(1./2.2)); c+=(h(floor(vUv*vec2(1080.,1920.)*.7))-.5)*.022; gl_FragColor=vec4(c,1.); }`,
      {tC: null, tF: null, tB: null, tS: null, uE: 1, uSat: 1, uCon: 1, uVig: 0, uBl: 0, uT: 0, uFlash: 0, uFade: 0, uW: col('#fff'), uCl: col('#fff'), uFl: col('#fff')});
  }
  private go(m: THREE.ShaderMaterial, to: THREE.WebGLRenderTarget | null, u: Record<string, any> = {}) { for (const k in u) m.uniforms[k].value = u[k]; this.quad.material = m; this.r.setRenderTarget(to); this.r.render(this.qs, this.qc); }
  render(scene: THREE.Scene, L: Look, o: {t: number; focus: number; aperture: number; near?: number; flash?: number; flashCol?: string; fade?: number}) {
    const {r, cam, main, a} = this; const C = (c: string) => col(c);
    cam.updateMatrixWorld(); r.info.reset();
    r.setRenderTarget(main); r.setClearColor('#000', 1); r.clear(); r.render(scene, cam);
    const sun = v3(L.sunDir).normalize(), dt = main.depthTexture;
    this.go(this.air, a, {tC: main.texture, tD: dt, uIP: cam.projectionMatrixInverse, uIV: cam.matrixWorld, uCam: cam.position, uSun: sun, uHaze: C(L.haze), uHazeS: C(L.hazeSun), uDen: L.hazeD, uHt: L.hazeH, uInk: L.ink});
    const sp = cam.position.clone().addScaledVector(sun, 100).project(cam), fw = new THREE.Vector3(0, 0, -1).applyQuaternion(cam.quaternion);
    const vis = Math.max(0, Math.min(1, (fw.dot(sun) + 0.15) * 1.6)) * (fw.dot(sun) > 0.02 ? 1 : 0);
    const edge = Math.max(0, 1 - Math.max(0, Math.max(Math.abs(sp.x) - 1, Math.abs(sp.y) - 1)) / 1.6);
    const on = L.shafts * vis * edge;
    this.go(this.shaft, this.s1, {tC: a.texture, tD: dt, uS: new THREE.Vector2(sp.x * 0.5 + 0.5, sp.y * 0.5 + 0.5), uOn: on, uCol: C(L.sunCol)});
    this.go(this.blur, this.s2, {tC: this.s1.texture, d: new THREE.Vector2(1.6 / this.w, 1.6 / this.h)});
    this.go(this.bright, this.q1, {tC: a.texture});
    for (const k of [1, 2.6]) { this.go(this.blur, this.q2, {tC: this.q1.texture, d: new THREE.Vector2((4 * k) / this.w, 0)}); this.go(this.blur, this.q1, {tC: this.q2.texture, d: new THREE.Vector2(0, (4 * k) / this.h)}); }
    this.go(this.dof, this.d1, {tC: a.texture, tD: dt, uF: o.focus, uA: o.aperture, uN: o.near ?? 0.7});
    this.go(this.fin, null, {tC: a.texture, tF: this.d1.texture, tB: this.q1.texture, tS: this.s2.texture, uE: L.exposure, uSat: L.sat, uCon: L.contrast, uVig: L.vignette, uBl: L.bloom, uT: (o.t * 30) % 97, uW: C(L.warm), uCl: C(L.cool), uFlash: o.flash ?? 0, uFl: C(o.flashCol ?? '#ffffff'), uFade: o.fade ?? 0});
  }
}

/** painted sky dome: gradient, sun glow, drifting lit clouds, stars, moon */
export const makeSky = (L: Look) => {
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, toneMapped: false,
    uniforms: {uT: {value: 0}, uS: {value: v3(L.sunDir).normalize()}, z: {value: col(L.zenith)}, h: {value: col(L.horizon)}, g: {value: col(L.glow)}, cc: {value: col(L.cloudCol)}, cd: {value: col(L.cloudDark)}, cv: {value: L.cloud}, st: {value: L.stars}, mo: {value: L.moon}, fl: {value: 0}},
    vertexShader: 'varying vec3 d; void main(){ d=normalize(position); vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.); gl_Position=p.xyww; }',
    fragmentShader: `precision highp float; varying vec3 d; uniform float uT,cv,st,mo,fl; uniform vec3 uS,z,h,g,cc,cd;
      float hs(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
      float ns(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+vec2(1,1)),f.x),f.y); }
      float fb(vec2 p){ float a=.5,s=0.; for(int i=0;i<5;i++){ s+=a*ns(p); p=mat2(1.6,1.2,-1.2,1.6)*p; a*=.5; } return s; }
      void main(){ vec3 r=normalize(d); float y=max(r.y,0.); float s=max(0.,dot(r,uS)); vec3 c=mix(h,z,pow(smoothstep(0.,.75,y),.62)); c+=g*(pow(s,6.)*.35+pow(s,60.)*.55)*(1.-mo*.6);
        if(st>0.){ vec2 q=vec2(atan(r.x,r.z)*46.,asin(clamp(r.y,-1.,1.))*62.); vec2 i=floor(q); float k=hs(i); vec2 f=fract(q)-.5-(vec2(hs(i+3.),hs(i+7.))-.5)*.6; c+=vec3(1.,.96,.88)*step(.86,k)*smoothstep(.11,.0,length(f))*(.6+.4*sin(uT*3.+k*60.))*st*1.6*smoothstep(.02,.2,y); }
        if(mo>0.){ float m=smoothstep(.9988,.99905,s); float cr=ns(r.xy*90.)*.5+ns(r.xy*40.)*.5; c=mix(c,vec3(1.75,1.78,1.65)*(1.-.35*smoothstep(.45,.7,cr)),m*mo); c+=vec3(.35,.45,.75)*pow(s,240.)*mo; } else { c+=vec3(1.6,1.4,1.)*smoothstep(.9991,.9996,s)*2.; }
        vec2 u=r.xz/(y+.14)*1.15+vec2(uT*.012,uT*.004); float n=fb(u*1.05+fb(u*.7)*.7),n2=fb(u*1.05+uS.xz*.22+fb(u*.7)*.7); float cov=smoothstep(1.-cv*.72,1.06-cv*.5,n+.18)*smoothstep(.015,.16,y); float lit=clamp(.62+(n-n2)*3.4,0.,1.); vec3 cl=mix(cd,cc,lit)+g*pow(s,10.)*.45; c=mix(c,cl,cov*.94);
        c+=vec3(.6,.66,1.)*fl*(.4+n); gl_FragColor=vec4(c,1.); }`,
  });
  const s = new THREE.Mesh(new THREE.SphereGeometry(100, 40, 24), m);
  s.frustumCulled = false; s.renderOrder = -10;
  return s;
};
