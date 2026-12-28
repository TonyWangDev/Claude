import * as THREE from 'three';
import { NOISE } from './glsl.js';

export const SUN = new THREE.Vector3(-0.62, 0.42, 0.66).normalize();
export const SUN_COLOR = new THREE.Color(1.0, 0.80, 0.58);

export function makeSky() {
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms: { uSun: { value: SUN }, uDisc: { value: 1 } },
    vertexShader: 'varying vec3 vD;void main(){vD=position;vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.);gl_Position=p.xyww;}',
    fragmentShader: `varying vec3 vD;uniform vec3 uSun;uniform float uDisc;${NOISE}
float c3(vec2 p){float a=.5,s=0.;for(int i=0;i<6;i++){s+=a*vn(p,vec2(4096.));p=p*2.03+17.;a*=.5;}return s;}
void main(){vec3 d=normalize(vD);float y=max(d.y,0.),mu=max(dot(d,uSun),0.);
 vec3 col=mix(vec3(.95,.74,.52),vec3(.40,.53,.66),smoothstep(0.,.32,y));col=mix(col,vec3(.12,.22,.38),smoothstep(.18,.95,y));
 col=mix(col,vec3(.50,.52,.54),smoothstep(.25,-.05,y)*(1.-smoothstep(.2,1.,mu))*.75);
 col+=vec3(1.,.62,.30)*(pow(mu,6.)*.34+pow(mu,48.)*.9);
 if(d.y>.005){vec2 p=d.xz/(d.y+.13)*1.35+40.;float n=c3(p+c3(p*2.)*.45),n2=c3(p+uSun.xz*.22+c3(p*2.)*.45);
  float cv=smoothstep(.47,.74,n);float lit=clamp((n-n2)*3.2+.55,0.,1.);
  vec3 cc=mix(vec3(.36,.38,.43),vec3(1.35,1.06,.80),lit);cc+=vec3(1.4,.8,.4)*pow(mu,10.)*(1.-cv*.6);col=mix(col,cc,cv*smoothstep(.0,.16,d.y)*.92);
  col+=uDisc*vec3(1.,.82,.6)*(smoothstep(.99965,.99985,dot(d,uSun))*90.)*(1.-cv*.9);}
 if(d.y<0.)col=mix(col,vec3(.10,.10,.105),smoothstep(0.,-.12,d.y));
 gl_FragColor=vec4(col*1.15,1.);}`,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(400, 32, 20), m); mesh.frustumCulled = false; mesh.renderOrder = 50;
  return mesh;
}
export function skyEnvironment(renderer) {
  const s = new THREE.Scene(), sky = makeSky(); sky.material.uniforms.uDisc.value = 0; s.add(sky);
  const p = new THREE.PMREMGenerator(renderer), t = p.fromScene(s, 0, 0.1, 1000).texture; p.dispose(); return t;
}
