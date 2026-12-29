import * as THREE from 'three';
import { GI } from './glsl.js';
import { shared } from './materials.js';
import { SUN, SUN_COLOR } from './sky.js';

// Frame: world (MSAA HDR) -> half-res AO + sun shafts -> composite (AO, wet-surface SSR, fog) with the
// weapon drawn on top at its own field of view -> 13-tap bloom pyramid -> camera motion blur, filmic grade.
const VS = 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,1.,1.);}';
const DEPTH = `uniform highp sampler2D tDepth;uniform mat4 uIP,uIV,uP;
float dz(vec2 u){return texture2D(tDepth,u).r;}
vec3 vp(vec2 u,float d){vec4 p=uIP*vec4(vec3(u,d)*2.-1.,1.);return p.xyz/p.w;}`;
const full = (fs, uniforms, defines = {}) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: fs, uniforms, defines, depthTest: false, depthWrite: false });

export class Post {
  constructor(renderer, scene, camera, gunCam, q) {
    Object.assign(this, { renderer, scene, camera, gunCam, q });
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.quad.frustumCulled = false; this.qs = new THREE.Scene(); this.qs.add(this.quad); this.qc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.fx = { exposure: 1, damage: 0, flash: 0, ads: 0, fade: 0, thermal: 0, blur: 0, stun: 0 };
    this.prevVP = new THREE.Matrix4(); this.build();
  }
  build() {
    const q = this.q, U = (v) => ({ value: v }), S = shared;
    for (const t of this.rts || []) t.dispose();
    const size = this.renderer.getDrawingBufferSize(new THREE.Vector2()), w = Math.max(2, size.x), h = Math.max(2, size.y), hf = { type: THREE.HalfFloatType };
    const rt = (a, b, o = {}) => { const t = new THREE.WebGLRenderTarget(Math.max(1, a | 0), Math.max(1, b | 0), { ...hf, depthBuffer: false, ...o }); this.rts.push(t); return t; };
    this.rts = [];
    this.world = rt(w, h, { depthBuffer: true, samples: q.samples }); this.world.depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType);
    this.main = rt(w, h, { depthBuffer: true, samples: q.samples });
    this.ao = q.ao ? [rt(w / 2, h / 2), rt(w / 2, h / 2)] : null;
    this.pyr = []; for (let i = 0, a = w / 2, b = h / 2; i < q.bloom && a > 8 && b > 8; i++, a /= 2, b /= 2) this.pyr.push(rt(a, b));
    const cam = this.cu = { tDepth: U(this.world.depthTexture), uIP: U(this.camera.projectionMatrixInverse), uP: U(this.camera.projectionMatrix), uIV: U(this.camera.matrixWorld), uV: U(this.camera.matrixWorldInverse) };
    const res = U(new THREE.Vector2(w, h));

    if (this.ao) {
      this.mAO = full(`${DEPTH}varying vec2 vUv;uniform vec2 uRes;uniform float uTime;
#ifdef SHAFTS
uniform highp sampler2DShadow tSh;uniform mat4 uSh;
#endif
float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
void main(){float d=dz(vUv);float n=ign(gl_FragCoord.xy);vec3 P=vp(vUv,min(d,.99999));float ao=1.,sh=0.;
 if(d<1.){vec2 px=1./uRes;
  vec3 r=vp(vUv+vec2(px.x,0.),dz(vUv+vec2(px.x,0.)))-P,l=P-vp(vUv-vec2(px.x,0.),dz(vUv-vec2(px.x,0.))),t=vp(vUv+vec2(0.,px.y),dz(vUv+vec2(0.,px.y)))-P,b=P-vp(vUv-vec2(0.,px.y),dz(vUv-vec2(0.,px.y)));
  vec3 N=normalize(cross(abs(r.z)<abs(l.z)?r:l,abs(t.z)<abs(b.z)?t:b));
  float R=1.1,sr=R*uP[1][1]*.5/max(-P.z,.1);sr=min(sr,.22);float s=0.;
  for(int i=0;i<TAPS;i++){float k=(float(i)+n)/float(TAPS);float a=(float(i)*2.4+n*6.2832);vec2 o=vec2(cos(a),sin(a))*k*k*sr;o.x*=uRes.y/uRes.x;vec2 u=vUv+o;vec3 v=vp(u,dz(u))-P;float vv=dot(v,v),f=max(0.,1.-vv/(R*R));s+=f*f*max(0.,dot(v,N)-.02-.004*-P.z)/(sqrt(vv)*(sqrt(vv)+.06)+.002);}
  ao=max(0.,1.-s*3./float(TAPS));ao=mix(ao,1.,smoothstep(45.,70.,-P.z));}
#ifdef SHAFTS
  vec3 W=(uIV*vec4(P,1.)).xyz,C=uIV[3].xyz,D=W-C;float L=length(D);D/=L;L=min(L,42.);float st=L/float(STEPS);
  for(int i=0;i<STEPS;i++){vec3 p=C+D*st*(float(i)+n);vec4 q=uSh*vec4(p,1.);vec3 c=q.xyz/q.w;c.z-=.001;sh+=(all(greaterThan(c.xy,vec2(0.)))&&all(lessThan(c.xy,vec2(1.)))?texture(tSh,c):1.)*exp(-max(p.y,0.)*.13)*st;}
#endif
 gl_FragColor=vec4(ao,sh,-P.z,1.);}`, { ...cam, uRes: res, uTime: S.uTime, tSh: U(null), uSh: U(null) }, { TAPS: q.aoTaps, ...(q.shafts ? { SHAFTS: '', STEPS: q.shafts } : {}) });
      this.mBlur = full(`varying vec2 vUv;uniform sampler2D tA;uniform vec2 uPx;void main(){vec4 c=texture2D(tA,vUv);vec2 s=vec2(0.);float w=0.;
 for(int y=-2;y<=2;y++)for(int x=-2;x<=2;x++){vec4 t=texture2D(tA,vUv+vec2(x,y)*uPx);float k=max(0.,1.-abs(t.b-c.b)/(c.b*.04+.05))+1e-4;s+=t.rg*k;w+=k;}gl_FragColor=vec4(s/w,c.b,1.);}`, { tA: U(this.ao[0].texture), uPx: U(new THREE.Vector2(2 / w, 2 / h)) });
    }
    this.mComp = full(`${DEPTH}${GI}varying vec2 vUv;uniform sampler2D tCol,tAO;uniform mat4 uV;uniform vec3 uSun,uSunC;uniform float uTime,uShaft;
void main(){float d=dz(vUv);vec3 col=texture2D(tCol,vUv).rgb;vec3 P=vp(vUv,min(d,.999999));vec3 W=(uIV*vec4(P,1.)).xyz,C=uIV[3].xyz,D=normalize(W-C);float L=length(W-C);float sh=0.;
#ifdef AO
 vec4 ao=texture2D(tAO,vUv);sh=ao.g;if(d<1.){float l=dot(col,vec3(.3,.6,.1));col*=mix(ao.r,1.,clamp(l*.35,0.,.55));}
#endif
#ifdef SSR
 if(d<1.&&L<50.&&W.y<.5&&W.y>-.2){vec3 nw=normalize(cross(dFdx(W),dFdy(W)));if(nw.y<0.)nw=-nw;
  if(nw.y>.85){float pu=puddle(W)*smoothstep(.45,.8,giAt(W+vec3(0.,.55,0.)).a);
   if(pu>.05){vec2 rp=(texture2D(tVar,W.xz*.5+uTime*.03).rg-.5)*.03;vec3 n=normalize(vec3(rp.x,1.,rp.y)),R=reflect(D,n);vec3 rv=(uV*vec4(R,0.)).xyz;
    float t=.15,st=.22,hit=0.;vec2 hu=vUv;float j=fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))));t+=j*st;
    for(int i=0;i<SSR;i++){vec3 q=P+rv*t;if(q.z>-.1)break;vec4 c=uP*vec4(q,1.);vec2 u=c.xy/c.w*.5+.5;if(u.x<0.||u.x>1.||u.y<0.||u.y>1.)break;float zz=vp(u,dz(u)).z;float df=zz-q.z;if(df>0.&&df<st*2.5+.25){
      float a=t-st,b=t;for(int k=0;k<5;k++){float m=(a+b)*.5;vec3 g=P+rv*m;vec4 e=uP*vec4(g,1.);vec2 v=e.xy/e.w*.5+.5;if(vp(v,dz(v)).z>g.z){b=m;hu=v;}else a=m;}hit=1.;break;}st*=1.14;t+=st;}
    float F=.03+.97*pow(1.-max(dot(-D,n),0.),5.);vec2 ed=smoothstep(vec2(0.),vec2(.12),hu)*smoothstep(vec2(0.),vec2(.12),1.-hu);
    if(hit>0.)col=mix(col,texture2D(tCol,hu).rgb,clamp(F*1.7+.08,0.,.95)*pu*ed.x*ed.y);}}}
#endif
 float mu=max(dot(D,uSun),0.);vec3 fc=mix(vec3(.40,.44,.49),vec3(1.0,.70,.44),pow(mu,3.)*.75+.1);
 if(d<1.){float b=.055,k=D.y*b;if(abs(k)<1e-4)k=1e-4;float fog=.0085*exp(-C.y*b)*(1.-exp(-clamp(L*k,-20.,20.)))/k;fog=1.-exp(-max(fog,0.));fog*=.35+.65*clamp(giAt(C).a,0.,1.);col=mix(col,fc*.8,clamp(fog,0.,.92));}
 col+=uSunC*sh*uShaft*(.18+pow(mu,5.)*1.1);
 gl_FragColor=vec4(col,0.);}`, { ...cam, ...S, tCol: U(this.world.texture), tAO: U(this.ao ? this.ao[1].texture : null), uSun: U(SUN), uSunC: U(SUN_COLOR), uShaft: U(0.012) }, { ...(q.ao ? { AO: '' } : {}), ...(q.ssr ? { SSR: q.ssr } : {}) });
    // composite is drawn as the first object of the weapon pass so both share one MSAA resolve
    if (this.back) this.scene.remove(this.back);
    this.back = new THREE.Mesh(this.quad.geometry, this.mComp); this.back.frustumCulled = false; this.back.renderOrder = -1000; this.back.layers.set(1); this.scene.add(this.back);

    const T = `varying vec2 vUv;uniform sampler2D tA;uniform vec2 uPx;`;
    this.mDown = full(`${T}uniform float uFirst;vec3 s(float x,float y){return min(texture2D(tA,vUv+vec2(x,y)*uPx).rgb,vec3(60.));}
vec3 k(vec3 c){return c/(1.+dot(c,vec3(.2126,.7152,.0722))*uFirst);}
void main(){vec3 a=s(-2.,2.),b=s(0.,2.),c=s(2.,2.),d=s(-2.,0.),e=s(0.,0.),f=s(2.,0.),g=s(-2.,-2.),h=s(0.,-2.),i=s(2.,-2.),j=s(-1.,1.),l=s(1.,1.),m=s(-1.,-1.),n=s(1.,-1.);
 vec3 o=k((j+l+m+n)*.25)*.5+k((a+b+d+e)*.25)*.125+k((b+c+e+f)*.25)*.125+k((d+e+g+h)*.25)*.125+k((e+f+h+i)*.25)*.125;
 if(uFirst>0.){float l2=max(o.r,max(o.g,o.b));o*=smoothstep(.55,2.2,l2)*.96+.04;}gl_FragColor=vec4(o,1.);}`, { tA: U(null), uPx: U(new THREE.Vector2()), uFirst: U(0) });
    this.mUp = full(`${T}void main(){vec3 c=texture2D(tA,vUv).rgb*4.;vec4 o=vec4(1.,-1.,0.,0.);c+=(texture2D(tA,vUv+o.xz*uPx).rgb+texture2D(tA,vUv+o.yz*uPx).rgb+texture2D(tA,vUv+o.zx*uPx).rgb+texture2D(tA,vUv+o.zy*uPx).rgb)*2.;
 c+=texture2D(tA,vUv+o.xx*uPx).rgb+texture2D(tA,vUv+o.xy*uPx).rgb+texture2D(tA,vUv+o.yx*uPx).rgb+texture2D(tA,vUv+o.yy*uPx).rgb;gl_FragColor=vec4(c/16.*.82,1.);}`, { tA: U(null), uPx: U(new THREE.Vector2()) });
    this.mUp.blending = THREE.AdditiveBlending; this.mUp.transparent = true;

    this.mFinal = full(`${DEPTH}varying vec2 vUv;uniform sampler2D tCol,tBloom;uniform mat4 uPrev;uniform vec2 uRes;uniform float uTime,exposure,damage,flash,ads,fade,thermal,blur,stun;
float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec3 film(vec3 x){x*=.72;return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
void main(){vec2 u=vUv,c=u-.5;float r2=dot(c,c);
 if(stun>0.)u+=vec2(sin(u.y*9.+uTime*5.),cos(u.x*8.+uTime*4.))*.006*stun;
 vec4 m=texture2D(tCol,u);vec3 col=m.rgb;float gun=m.a,mb=0.;
#ifdef MBLUR
 if(gun<.5){float d=dz(u);vec4 w=uIV*vec4(vp(u,min(d,.9999)),1.);vec4 p=uPrev*w;vec2 v=(u-(p.xy/p.w*.5+.5))*blur;float l=length(v);v*=min(1.,.035/max(l,1e-5));
  if(l>.0012){mb=min(1.,l*300.);float n=h(gl_FragCoord.xy+fract(uTime)*60.)-.5,s=1.;for(int i=0;i<MBLUR;i++){vec2 q=u+v*((float(i)+n)/float(MBLUR)-.5);vec4 t=texture2D(tCol,q);float k=1.-t.a;col+=t.rgb*k;s+=k;}col/=s;}}
#endif
#ifdef SHARP
 vec2 px=1./uRes;vec3 nb=(texture2D(tCol,u+vec2(px.x,0.)).rgb+texture2D(tCol,u-vec2(px.x,0.)).rgb+texture2D(tCol,u+vec2(0.,px.y)).rgb+texture2D(tCol,u-vec2(0.,px.y)).rgb)*.25;
 vec3 hi=max(col,nb)*1.25+.02,lo=min(col,nb)*.8;col=mix(clamp(col+(col-nb)*.35,lo,hi),col,mb);
 float ab=r2*.0035*(1.+damage*3.+stun*6.);col.r=max(0.,col.r+(texture2D(tCol,u-c*ab*2.).r-m.r)*.7*(1.-mb));col.b=max(0.,col.b+(texture2D(tCol,u+c*ab*2.).b-m.b)*.7*(1.-mb));
#endif
 if(ads>0.){float k=smoothstep(.10,.34,r2)*ads;if(k>.01){vec3 s=vec3(0.);for(int i=0;i<8;i++){float a=float(i)*2.4;s+=texture2D(tCol,u+vec2(cos(a),sin(a)*1.7)*.0045*sqrt(float(i)+.5)*k).rgb;}col=mix(col,s/8.,k);}}
 col+=texture2D(tBloom,u).rgb*.085;col*=exposure;
 if(thermal>0.){float l=dot(col,vec3(.3,.6,.1));l=l/(l+.5);col=mix(col,vec3(l*1.1)*vec3(.92,1.,.96),thermal);}
 col=film(col);float l=dot(col,vec3(.2126,.7152,.0722));
 col=mix(col,col*vec3(.90,1.,1.07),(1.-smoothstep(0.,.5,l))*.5);col=mix(col,col*vec3(1.045,1.,.94),smoothstep(.45,1.,l)*.6);col=mix(vec3(l),col,.93-damage*.6);col=mix(col,smoothstep(0.,1.,col),.18);
 col*=1.-smoothstep(.14,.75,r2)*(.42+ads*.22);
 col=mix(col,col*vec3(.75,.12,.09),damage*smoothstep(.06,.42,r2)*.95);
 col=pow(max(col,0.),vec3(1./2.2));col+=(h(gl_FragCoord.xy+fract(uTime)*311.)-.5)*.022;
 col=mix(col,vec3(1.),flash);col*=1.-fade;gl_FragColor=vec4(col,1.);}`, { ...cam, tCol: U(this.main.texture), tBloom: U(this.pyr[0]?.texture || null), uPrev: U(this.prevVP), uRes: res, uTime: S.uTime, exposure: U(1), damage: U(0), flash: U(0), ads: U(0), fade: U(0), thermal: U(0), blur: U(0), stun: U(0) }, { ...(q.mblur ? { MBLUR: q.mblur } : {}), ...(q.sharp ? { SHARP: '' } : {}) });
  }
  pass(mat, target) { this.quad.material = mat; this.renderer.setRenderTarget(target); this.renderer.render(this.qs, this.qc); }
  render(sun, showGun = true) {
    const R = this.renderer, F = this.mFinal.uniforms;
    R.shadowMap.needsUpdate = this.shadowTick; R.autoClear = true;
    R.setRenderTarget(this.world); R.render(this.scene, this.camera);
    R.shadowMap.needsUpdate = false; R.autoClear = false;
    if (this.ao) {
      if (this.q.shafts && sun.shadow.map) { this.mAO.uniforms.tSh.value = sun.shadow.map.depthTexture; this.mAO.uniforms.uSh.value = sun.shadow.matrix; }
      this.pass(this.mAO, this.ao[0]); this.pass(this.mBlur, this.ao[1]);
    }
    // weapon camera sees layer 1 only (the composite quad and the weapon)
    this.gunCam.layers.set(1); if (!showGun) this.gunCam.far = 0.021; else this.gunCam.far = 8;
    this.gunCam.updateProjectionMatrix();
    R.autoClear = true; R.setRenderTarget(this.main); R.render(this.scene, this.gunCam); R.autoClear = false;
    let src = this.main; const P = this.pyr, D = this.mDown.uniforms, Up = this.mUp.uniforms;
    P.forEach((t, i) => { D.tA.value = src.texture; D.uPx.value.set(1 / src.width, 1 / src.height); D.uFirst.value = i ? 0 : 1; this.pass(this.mDown, t); src = t; });
    for (let i = P.length - 1; i > 0; i--) { Up.tA.value = P[i].texture; Up.uPx.value.set(1 / P[i].width, 1 / P[i].height); this.pass(this.mUp, P[i - 1]); }
    for (const k in this.fx) F[k].value = this.fx[k];
    this.pass(this.mFinal, null);
    this.prevVP.multiplyMatrices(this.camera.projectionMatrix, this.camera.matrixWorldInverse);
  }
}
