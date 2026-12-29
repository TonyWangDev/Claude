import * as THREE from 'three';
import { GI } from './glsl.js';

/** Shared uniforms: every lit material reads the same irradiance volume and weather. */
export const shared = {
  tGI: { value: null }, uGIMin: { value: new THREE.Vector3() }, uGISize: { value: new THREE.Vector3(1, 1, 1) },
  tVar: { value: null }, uWet: { value: 1 }, uTime: { value: 0 }, uPom: { value: 1 },
};

const PARS = /* glsl */`
uniform sampler2D tAlb,tNrm;uniform float uTile,uBump,uPom,uTime;varying vec3 vWP;varying vec3 vWN;varying vec2 vT;
${GI}
mat3 tfr(vec3 p,vec3 n,vec2 uv){vec3 a=dFdx(p),b=dFdy(p);vec2 c=dFdx(uv),d=dFdy(uv);vec3 e=cross(b,n),f=cross(n,a);vec3 T=e*c.x+f*d.x,B=e*c.y+f*d.y;float m=max(dot(T,T),dot(B,B));float s=m==0.?0.:inversesqrt(m);return mat3(T*s,B*s,n);}
vec4 gGI;vec3 gN;float gR,gM,gPud;
`;
const BODY = /* glsl */`
{
  vec3 bn=normalize(vNormal)*(gl_FrontFacing?1.:-1.);vec3 wn=normalize(vWN);
  #ifdef TRIPLANAR
    vec3 aw=abs(normalize(vTN));vec2 st=(aw.x>aw.y&&aw.x>aw.z?vTP.zy:(aw.y>aw.z?vTP.xz:vTP.xy))/uTile;
  #else
    vec2 st=vT/uTile;
  #endif
  vec2 gx=dFdx(st),gy=dFdy(st);
  #ifdef TRIPLANAR
    if(length(gx)+length(gy)>.5){gx=vec2(.004,0.);gy=vec2(0.,.004);}
  #endif
  mat3 tb=tfr(-vViewPosition,bn,st);
  float dist=length(vViewPosition);
  #ifdef POM
  if(uPom>0.&&dist<22.){
    vec3 vt=normalize(vViewPosition)*tb;float fade=1.-smoothstep(12.,22.,dist);
    float n=mix(26.,9.,clamp(abs(vt.z),0.,1.));vec2 dl=vt.xy/max(abs(vt.z),.22)*(uBump*1.5/uTile)*fade/n;float l=1./n,cd=0.;vec2 s=st;
    float hh=1.-textureGrad(tAlb,s,gx,gy).a,ph=hh;
    for(int i=0;i<26;i++){if(cd>=hh)break;s-=dl;cd+=l;ph=hh;hh=1.-textureGrad(tAlb,s,gx,gy).a;}
    float af=hh-cd,be=ph-cd+l;st=mix(s,s+dl,af/(af-be-1e-5));
  }
  #endif
  vec4 A=textureGrad(tAlb,st,gx,gy),N=textureGrad(tNrm,st,gx,gy);
  vec3 alb=A.rgb*A.rgb;gR=N.z;gM=N.w;vec2 nx=N.xy*2.-1.;
  gGI=giAt(vWP+wn*.55);
  gPud=0.;
  #ifdef WORLD
    vec4 v1=texture2D(tVar,(abs(wn.y)>.5?vWP.xz:vec2(vWP.x+vWP.z,vWP.y))*.037);
    alb*=.62+v1.r*.8;gR=clamp(gR+(v1.g-.5)*.25,.05,1.);
    // damp and dirt creep up from the ground
    float gr=smoothstep(1.1,0.,vWP.y+v1.b*.7-.3)*(1.-abs(wn.y));alb*=1.-gr*.45;
    float outd=smoothstep(.45,.8,gGI.a);
    if(wn.y>.8){gPud=puddle(vWP)*outd*smoothstep(1.5,.6,vWP.y);float damp=max(gPud,texture2D(tVar,vWP.xz*.021).r*.55*outd*uWet);
      gPud*=smoothstep(.95,.45,A.a*.8);alb*=mix(1.,.5,damp);gR=mix(gR,gR*.62,damp);nx*=1.-gPud;gR=mix(gR,.045,gPud);gM*=1.-gPud;}
  #endif
  #ifdef CAMO
    vec3 q=vTP*CAMO;float c1=texture2D(tVar,q.xy*.31+q.z*.17).r,c2=texture2D(tVar,q.zy*.43+q.x*.2+.4).g;
    vec3 cm=mix(uC0,uC1,smoothstep(.485,.5,c1));cm=mix(cm,uC2,smoothstep(.55,.565,c2));alb*=mix(vec3(1.),cm*1.7,uCamo);
  #endif
  diffuseColor.rgb*=alb;
  vec3 tn=vec3(nx,0.);tn.z=sqrt(max(0.,1.-dot(nx,nx)));gN=normalize(tb*tn);
}`;

/**
 * Standard PBR material fed by a baked surface.
 * opts: world (dirt, puddles, macro variation), pom, triplanar (bind-pose projection), camo:{scale,c:[3 colours]}
 */
export function surfaceMaterial(tex, opts = {}, params = {}) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 1, envMapIntensity: 1, ...params });
  m.defines = { STANDARD: '' };
  if (opts.world) m.defines.WORLD = ''; if (opts.pom) m.defines.POM = ''; if (opts.triplanar || opts.camo) m.defines.TRIPLANAR = '';
  if (opts.camo) m.defines.CAMO = opts.camo.scale.toFixed(2);
  const own = { tAlb: { value: tex.alb }, tNrm: { value: tex.nrm }, uTile: { value: opts.tile || tex.tile }, uBump: { value: tex.bump }, uRough: { value: params.roughness ?? 1 } };
  if (opts.camo) { own.uCamo = { value: opts.camo.amount ?? 1 }; opts.camo.c.forEach((c, i) => { own['uC' + i] = { value: new THREE.Color(c) }; }); }
  m.userData.u = own;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, shared, own);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
varying vec3 vWP;varying vec3 vWN;varying vec2 vT;attribute vec2 muv;
#ifdef TRIPLANAR
varying vec3 vTP;varying vec3 vTN;
#endif`).replace('#include <project_vertex>', `#include <project_vertex>
vec4 wpos=vec4(transformed,1.);vec3 wnn=objectNormal;
#ifdef USE_INSTANCING
wpos=instanceMatrix*wpos;wnn=mat3(instanceMatrix)*wnn;
#endif
vWP=(modelMatrix*wpos).xyz;vWN=mat3(modelMatrix)*wnn;vT=muv;
#ifdef TRIPLANAR
vTP=position;vTN=normal;
#endif`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
#ifdef TRIPLANAR
varying vec3 vTP;varying vec3 vTN;
#endif
#ifdef CAMO
uniform vec3 uC0,uC1,uC2;uniform float uCamo;
#endif
uniform float uRough;${PARS}`)
      .replace('#include <map_fragment>', BODY)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(gR*roughness,.04,1.);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=gM*metalness;')
      .replace('#include <normal_fragment_maps>', 'normal=gN;')
      .replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>
#if defined(RE_IndirectDiffuse)
  iblIrradiance=iblIrradiance*gGI.a+gGI.rgb*PI;
#endif
#if defined(RE_IndirectSpecular)
  radiance=radiance*smoothstep(0.,.75,gGI.a)+gGI.rgb*(.55+.45*gGI.a);
#endif`);
  };
  m.customProgramCacheKey = () => JSON.stringify(m.defines);
  return m;
}

/** Sea: animated normals over a physically based dark dielectric. */
export function waterMaterial() {
  const m = new THREE.MeshStandardMaterial({ color: 0x0b1a1c, roughness: 0.08, metalness: 0 });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, shared);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;').replace('#include <project_vertex>', '#include <project_vertex>\nvWP=(modelMatrix*vec4(transformed,1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;uniform sampler2D tVar;uniform float uTime;\nfloat W(vec2 p){return texture2D(tVar,p*.021+uTime*.006).r+texture2D(tVar,p*.063-uTime*.011).g*.5+texture2D(tVar,p.yx*.21+uTime*.02).r*.18;}')
      .replace('#include <normal_fragment_maps>', `vec2 p=vWP.xz;float e=.3;float d=length(vViewPosition);float h0=W(p),hx=W(p+vec2(e,0.)),hz=W(p+vec2(0.,e));
vec3 wn2=normalize(vec3((h0-hx)*2.6,1.+d*.012,(h0-hz)*2.6));normal=normalize((viewMatrix*vec4(wn2,0.)).xyz);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(.07,.3,clamp(length(vViewPosition)/220.,0.,1.));float foam=smoothstep(.98,1.12,W(vWP.xz*1.7))*.5+smoothstep(2.2,0.,abs(vWP.z-33.))*.35*smoothstep(.7,1.,W(vWP.xz*2.+uTime*.2));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.7),foam);roughnessFactor+=foam;');
  };
  return m;
}
