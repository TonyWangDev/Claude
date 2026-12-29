// Shared GLSL snippets.
export const NOISE = /* glsl */`
float h11(float p){p=fract(p*.1031);p*=p+33.33;p*=p+p;return fract(p);}
float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec2 h22(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
// periodic value noise, fbm, ridged fbm and cellular noise: p in cells, per = period in cells
float vn(vec2 p,vec2 per){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);
  float a=h21(mod(i,per)),b=h21(mod(i+vec2(1,0),per)),c=h21(mod(i+vec2(0,1),per)),d=h21(mod(i+1.,per));return mix(mix(a,b,f.x),mix(c,d,f.x),f.y);}
float fbm(vec2 p,vec2 per){float a=.5,s=0.;for(int i=0;i<6;i++){s+=a*vn(p,per);p=p*2.+per*3.;per*=2.;a*=.5;}return s;}
float ridge(vec2 p,vec2 per){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*(1.-abs(2.*vn(p,per)-1.));p=p*2.+per*3.;per*=2.;a*=.5;}return s;}
vec3 cell(vec2 p,vec2 per){vec2 i=floor(p),f=fract(p);float a=9.,b=9.,id=0.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y),q=mod(i+g,per);vec2 o=h22(q+7.);float d=length(g+o-f);if(d<a){b=a;a=d;id=h21(q+3.);}else if(d<b)b=d;}return vec3(a,b,id);}
`;

// Baked irradiance volume + puddle mask, used by materials and by the post stack.
export const GI = /* glsl */`
uniform highp sampler3D tGI; uniform vec3 uGIMin, uGISize; uniform sampler2D tVar; uniform float uWet;
vec4 giAt(vec3 wp){return texture(tGI,(wp-uGIMin)/uGISize);}
float puddle(vec3 wp){vec2 p=wp.xz;float a=texture(tVar,p*.021).r*.62+texture(tVar,p*.083+.37).g*.38;return smoothstep(.565,.63,a)*uWet;}
`;
