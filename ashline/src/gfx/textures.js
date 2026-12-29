import * as THREE from 'three';
import { NOISE } from './glsl.js';

// Every surface is synthesised on the GPU at load: a 16-bit height field first, then albedo+height
// and normal+roughness+metalness from it. No image files anywhere.
// Each entry: tile = metres per repeat, bump = height range in metres, code = S(uv) body that sets
// h (0..1), a (linear albedo), r (roughness), m (metalness).
const SURF = {
  concrete: { tile: 3.2, bump: 0.022, code: `
    float big=fbm(u*4.,vec2(4)),fine=fbm(u*48.,vec2(48));vec2 j=abs(fract(u*vec2(1.,2.)+.0)-.5);
    float joint=smoothstep(.494,.5,max(j.x*1.,j.y*1.));joint=max(smoothstep(.4955,.499,j.x),smoothstep(.491,.498,j.y));
    float cr=ridge(u*5.+fbm(u*9.,vec2(9))*.7,vec2(5));cr=smoothstep(.835,.9,cr)*smoothstep(.45,.62,vn(u*3.+4.,vec2(3)));
    vec3 c=cell(u*26.,vec2(26));float pits=smoothstep(.2,.05,c.x)*step(.72,c.z);
    vec2 q=fract(u*vec2(2.,4.)+vec2(.5,.5))-.5;float tie=smoothstep(.045,.036,length(q*vec2(1.,.5)*1.));
    h=.72+big*.16+fine*.1-joint*.5-cr*.45-pits*.28-tie*.35;
    a=mix(vec3(.30,.29,.27),vec3(.47,.45,.42),big*.9+fine*.35);a*=1.-joint*.5-cr*.55-pits*.3-tie*.4;
    float st=fbm(vec2(u.x*18.,u.y*1.5),vec2(18,2));a*=mix(1.,.72,smoothstep(.5,.75,st));
    r=.86-big*.14+pits*.1;` },
  plaster: { tile: 3.0, bump: 0.014, code: `
    float big=fbm(u*3.,vec2(3)),fine=fbm(u*70.,vec2(70)),w=fbm(u*7.+2.,vec2(7));
    float e=big*.62+w*.38;float chip=smoothstep(.60,.612,e);float lip=smoothstep(.57,.6,e)*(1.-chip);
    h=mix(.82+fine*.12+lip*.08,.38+fbm(u*30.,vec2(30))*.3,chip);
    vec3 paint=vec3(.62,.61,.57)*(.86+fine*.22);float dr=smoothstep(.48,.8,fbm(vec2(u.x*22.,u.y*1.2),vec2(22,2)));
    paint=mix(paint,vec3(.34,.27,.19),dr*.42);a=mix(paint,vec3(.33,.30,.27)*(.7+fine*.6),chip);r=mix(.62+fine*.2,.95,chip);` },
  block: { tile: 2.4, bump: 0.016, code: `
    vec2 g=u*vec2(6.,12.);float row=floor(g.y);g.x+=mod(row,2.)*.5;vec2 id=mod(vec2(floor(g.x),row),vec2(6,12)),f=fract(g);
    vec2 d=min(f,1.-f)/vec2(6.,12.)*2.4;float ed=min(d.x,d.y)+ (fbm(u*40.,vec2(40))-.5)*.006;float br=smoothstep(.004,.013,ed);
    float k=h21(id+1.),fine=fbm(u*60.,vec2(60));vec3 c=cell(u*60.,vec2(60));
    h=mix(.25+fine*.15,.72+k*.12+fine*.16-smoothstep(.25,.05,c.x)*.12,br);
    a=mix(vec3(.36,.34,.31),mix(vec3(.40,.385,.36),vec3(.54,.52,.48),k)*(.72+fine*.55),br);a*=mix(1.,.72,smoothstep(.5,.8,fbm(u*3.+5.,vec2(3))));r=.9;` },
  asphalt: { tile: 4.0, bump: 0.02, code: `
    vec3 c=cell(u*110.,vec2(110)),c2=cell(u*47.,vec2(47));float big=fbm(u*4.,vec2(4)),fine=fbm(u*90.,vec2(90));
    float st=smoothstep(.55,.15,c.x),st2=smoothstep(.42,.1,c2.x)*step(.6,c2.z);
    float cr=ridge(u*4.+fbm(u*11.,vec2(11))*.5,vec2(4));cr=smoothstep(.85,.9,cr)*smoothstep(.42,.6,vn(u*3.,vec2(3)));
    h=.5+st*.18+st2*.2+big*.22-cr*.5;a=mix(vec3(.055,.056,.06),vec3(.16,.155,.15),st*c.z*.8+st2*.5);
    a=mix(a,vec3(.21,.19,.165),smoothstep(.45,.75,big)*.55);a*=1.-cr*.6;r=.88-st*.1;` },
  sand: { tile: 4.0, bump: 0.05, code: `
    float w=fbm(u*6.,vec2(6));float rp=sin((u.y*22.+w*3.4)*6.2832)*.5+.5;float fine=fbm(u*120.,vec2(120));vec3 c=cell(u*34.,vec2(34));
    float peb=smoothstep(.34,.08,c.x)*step(.8,c.z);h=.32+rp*.16*smoothstep(.3,.6,w)+w*.3+fine*.06+peb*.24;
    a=mix(vec3(.045,.045,.05),vec3(.12,.115,.11),w*.9+fine*.4);a=mix(a,vec3(.24,.23,.22)*(.5+c.z*.7),peb);a=mix(a,vec3(.5,.49,.47),smoothstep(.62,.8,fbm(u*9.+3.,vec2(9)))*.5);r=.93-peb*.25;` },
  corrugated: { tile: 2.0, bump: 0.05, code: `
    float x=fract(u.x*14.);float wv=.5-.5*cos(x*6.2832);float big=fbm(u*4.,vec2(4)),fine=fbm(u*50.,vec2(50));float seam=smoothstep(.006,.0,abs(fract(u.y+.02)-.5));
    float ru=smoothstep(.54,.68,fbm(u*vec2(9.,3.),vec2(9,3))*.75+fine*.3);
    vec2 s=vec2(fract(u.x*7.)-.5,fract(u.y*2.)-.5);float bolt=smoothstep(.055,.03,length(s*vec2(1.,3.5)));
    h=wv*.85+.05+fine*.03-seam*.2+bolt*.12;a=mix(vec3(.50,.51,.50)*(.8+big*.35),mix(vec3(.24,.095,.035),vec3(.36,.17,.07),fine),ru);a*=mix(.7,1.,wv);
    r=mix(.42+fine*.2,.92,ru);m=mix(.75,.05,ru);` },
  paint: { tile: 2.4, bump: 0.006, code: `
    float big=fbm(u*3.,vec2(3)),fine=fbm(u*64.,vec2(64)),w=fbm(u*13.,vec2(13));float e=big*.45+w*.4+fine*.15;float ru=smoothstep(.575,.6,e),lip=smoothstep(.55,.575,e)*(1.-ru);
    float scr=smoothstep(.78,.9,vn(vec2(u.x*5.+u.y*3.,u.y*240.),vec2(5,240)))*smoothstep(.45,.7,vn(u*5.,vec2(5)));
    h=mix(.7+fine*.05+lip*.15,.4+fine*.35,ru)-scr*.06;a=mix(vec3(.60)*(.9+fine*.15),mix(vec3(.20,.075,.03),vec3(.36,.16,.06),fine),ru);a=mix(a,vec3(.42,.40,.38),scr*.6);
    float dr=smoothstep(.5,.8,fbm(vec2(u.x*26.,u.y*1.),vec2(26,1)));a=mix(a,vec3(.27,.14,.07),dr*.3);r=mix(.42+fine*.16,.93,ru);m=scr*.4*(1.-ru);` },
  steel: { tile: 1.6, bump: 0.006, code: `
    vec2 g=u*vec2(10.,10.);vec2 id=floor(g);vec2 f=fract(g)-.5;float o=mod(id.x+id.y,2.);vec2 q=o>.5?f:f.yx;q=vec2(q.x+q.y,q.x-q.y)*.7071;
    float dia=smoothstep(.09,.05,abs(q.y)+max(0.,abs(q.x)-.26));float fine=fbm(u*40.,vec2(40)),big=fbm(u*4.,vec2(4));
    h=.4+dia*.5+fine*.06;float ru=smoothstep(.56,.7,big*.8+fine*.25);a=mix(vec3(.36,.36,.355)*(.7+fine*.4),vec3(.26,.12,.055),ru*.8);r=mix(.42+fine*.25-dia*.12,.9,ru);m=mix(.85,.1,ru);` },
  wood: { tile: 2.0, bump: 0.012, code: `
    float b=floor(u.x*8.),x=fract(u.x*8.);float k=h11(b+3.);float gr=fbm(vec2(u.x*90.,u.y*5.+k*5.),vec2(90,5));float kn=vn(vec2(u.x*16.,u.y*5.),vec2(16,5));
    float ring=.5+.5*sin((gr*3.+kn*4.+u.x*30.)*6.2832);float gap=smoothstep(.02,.05,min(x,1.-x));float en=smoothstep(.004,.009,abs(fract(u.y+k)-.5));
    h=(.55+gr*.3+ring*.06+k*.1)*gap*en;a=mix(vec3(.17,.105,.055),vec3(.36,.25,.15),gr*.8+ring*.15+k*.25-.1);a=mix(a,vec3(.33,.31,.28),smoothstep(.4,.8,fbm(u*4.,vec2(4)))*.55);a*=mix(.25,1.,gap*en);r=.82;` },
  tile: { tile: 2.4, bump: 0.006, code: `
    vec2 g=u*8.,id=floor(g),f=fract(g);vec2 d=min(f,1.-f);float ed=min(d.x,d.y);float t=smoothstep(.018,.04,ed);float k=h21(mod(id,8.)+2.),fine=fbm(u*50.,vec2(50)),big=fbm(u*4.,vec2(4));
    float broke=step(.93,k);h=mix(.25,.7+k*.08-broke*.25*fine,t);a=mix(vec3(.16,.15,.14),mix(vec3(.50,.52,.50),vec3(.60,.61,.58),k)*(.8+fine*.2),t);a=mix(a,vec3(.22,.19,.16),smoothstep(.42,.72,big)*.6);r=mix(.9,.24+fine*.25+smoothstep(.4,.7,big)*.35,t);` },
  salt: { tile: 3.0, bump: 0.09, code: `
    vec3 c=cell(u*9.,vec2(9)),c2=cell(u*30.,vec2(30));float n=fbm(u*5.,vec2(5)),f=fbm(u*60.,vec2(60));h=n*.5+(1.-c.x)*.3+(1.-c2.x)*.14+f*.1;
    a=mix(vec3(.62,.60,.57),vec3(.86,.86,.85),clamp(h*1.1,0.,1.))*(.86+f*.2);a=mix(a,vec3(.44,.38,.31),smoothstep(.55,.75,fbm(u*4.+7.,vec2(4)))*.5);r=.62+f*.25;` },
  // worn by people and weapons
  fabric: { tile: 0.5, bump: 0.0012, code: `
    vec2 g=u*110.;float wv=.5+.5*sin(g.x*6.2832)*sin(g.y*6.2832);float fo=fbm(u*5.,vec2(5));h=.4+wv*.35+fo*.25;a=vec3(.62)*(.68+wv*.24+fo*.28);r=.94;` },
  gunmetal: { tile: 0.3, bump: 0.0005, code: `
    float f=fbm(u*60.,vec2(60)),b=fbm(u*5.,vec2(5));float scr=smoothstep(.86,.97,vn(vec2(u.x*220.,u.y*8.+u.x*4.),vec2(220,8)))*step(.5,vn(u*7.,vec2(7)));
    h=.5+f*.25-scr*.25;a=mix(vec3(.6),vec3(.72),b)+scr*.18;r=.40+f*.2+b*.12-scr*.1;m=.82;` },
  polymer: { tile: 0.2, bump: 0.0007, code: `
    vec3 c=cell(u*60.,vec2(60));float f=fbm(u*20.,vec2(20));h=.5+smoothstep(.55,.1,c.x)*.4;a=vec3(.6)*(.85+f*.25);r=.66+f*.16;` },
  rubber: { tile: 0.25, bump: 0.002, code: `
    vec2 g=u*vec2(16.,16.);vec2 f=abs(fract(g)-.5);float d=smoothstep(.5,.36,max(f.x,f.y));h=d;a=vec3(.42)*(.6+d*.4)*(.85+fbm(u*30.,vec2(30))*.3);r=.86;` },
};
export const SURFACES = SURF;

const VS = `varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`;
const wrap = (code) => `precision highp float;varying vec2 vUv;${NOISE}
void S(vec2 u,out float h,out vec3 a,out float r,out float m){h=.5;a=vec3(.5);r=.8;m=0.;${code}}`;

export function bakeTextures(renderer, size, aniso) {
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), scene = new THREE.Scene(), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  quad.frustumCulled = false; scene.add(quad);
  const hrt = new THREE.WebGLRenderTarget(size, size, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, depthBuffer: false, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping });
  const mk = () => { const t = new THREE.WebGLRenderTarget(size, size, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping }); t.texture.anisotropy = aniso; return t; };
  const draw = (fs, uniforms, target) => { const m = new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: fs, uniforms, depthTest: false, depthWrite: false }); quad.material = m; renderer.setRenderTarget(target); renderer.render(scene, cam); m.dispose(); };
  const out = {};
  for (const k in SURF) {
    const s = SURF[k], A = mk(), N = mk();
    draw(`${wrap(s.code)}void main(){float h,r,m;vec3 a;S(vUv,h,a,r,m);gl_FragColor=vec4(clamp(h,0.,1.),0.,0.,1.);}`, {}, hrt);
    const u = { tH: { value: hrt.texture }, px: { value: 1 / size }, amp: { value: (s.bump * size) / s.tile } };
    // albedo darkens in cavities (height below its blurred surroundings)
    draw(`uniform sampler2D tH;uniform float px;${wrap(s.code)}void main(){float h,r,m;vec3 a;S(vUv,h,a,r,m);h=clamp(h,0.,1.);float b=0.;
      for(int i=0;i<12;i++){float t=float(i)*2.4,q=px*(3.+float(i)*2.);b+=texture2D(tH,vUv+vec2(cos(t),sin(t))*q).r;}b/=12.;
      a*=clamp(1.-(b-h)*1.5,.35,1.12);gl_FragColor=vec4(sqrt(clamp(a,0.,1.)),h);}`, u, A);
    draw(`uniform sampler2D tH;uniform float px,amp;${wrap(s.code)}float H(float x,float y){return texture2D(tH,vUv+vec2(x,y)*px).r;}
      void main(){float h,r,m;vec3 a;S(vUv,h,a,r,m);
      float dx=(H(1.,0.)-H(-1.,0.))*2.+H(1.,1.)-H(-1.,1.)+H(1.,-1.)-H(-1.,-1.),dy=(H(0.,1.)-H(0.,-1.))*2.+H(1.,1.)-H(1.,-1.)+H(-1.,1.)-H(-1.,-1.);
      vec3 n=normalize(vec3(-vec2(dx,dy)*amp*.125,1.));gl_FragColor=vec4(n.xy*.5+.5,clamp(r,.04,1.),clamp(m,0.,1.));}`, u, N);
    out[k] = { alb: A.texture, nrm: N.texture, tile: s.tile, bump: s.bump };
  }
  // general-purpose tileable noise: r,g = low-frequency fbm, b = ridged, a = white
  const V = mk();
  draw(`precision highp float;varying vec2 vUv;${NOISE}void main(){gl_FragColor=vec4(fbm(vUv*6.,vec2(6)),fbm(vUv*9.+3.,vec2(9)),ridge(vUv*6.,vec2(6)),h21(floor(vUv*${size}.)));}`, {}, V);
  out.var = V.texture;
  hrt.dispose(); renderer.setRenderTarget(null);
  return out;
}
