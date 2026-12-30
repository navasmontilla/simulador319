/* Cadena de imagen: HDR con suavizado, oclusión ambiental por profundidad, halo de luces altas y revelado final. */
(function (root) {
'use strict';
const T = THREE, VS = 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}';
class Post {
  constructor(R, low) {
    this.R = R; this.low = low; this.fx = 2; this.cam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.q = new T.Mesh(new T.PlaneGeometry(2, 2)); this.q.frustumCulled = false; this.sc = new T.Scene(); this.sc.add(this.q);
    const H = { type: T.HalfFloatType, depthBuffer: false }; this.main = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, samples: low ? 2 : 4, depthTexture: new T.DepthTexture(4, 4, T.UnsignedIntType) }); this.ao = new T.WebGLRenderTarget(4, 4, { depthBuffer: false }); this.ao2 = this.ao.clone(); this.b = [0, 1, 2, 3].map(() => new T.WebGLRenderTarget(4, 4, H));
    const sm = (u, fs) => new T.ShaderMaterial({ uniforms: u, vertexShader: VS, fragmentShader: fs, depthTest: false, depthWrite: false });
    const DZ = 'uniform float n,f;float lin(float d){return n*f/(f-d*(f-n));}';
    this.mAO = sm({ d: { value: null }, n: { value: .02 }, f: { value: 20 }, p: { value: new T.Vector2() }, px: { value: new T.Vector2() } }, `varying vec2 v;uniform highp sampler2D d;uniform vec2 p,px;${DZ}
      vec3 P(vec2 u){float z=lin(texture2D(d,u).x);return vec3((u*2.-1.)*p*z,-z);}
      void main(){float d0=texture2D(d,v).x;if(d0>=.99999){gl_FragColor=vec4(1.);return;}vec3 c=P(v),r=P(v+vec2(px.x,0.))-c,l=c-P(v-vec2(px.x,0.)),t=P(v+vec2(0.,px.y))-c,b=c-P(v-vec2(0.,px.y));vec3 N=normalize(cross(abs(r.z)<abs(l.z)?r:l,abs(t.z)<abs(b.z)?t:b));
      float a=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.2832,s=0.,z=-c.z;const int K=${low ? 9 : 16};
      for(int i=0;i<K;i++){float k=(float(i)+.5)/float(K),R=mix(.012,.17,k*k),h=a+float(i)*2.39996;vec2 o=vec2(cos(h),sin(h))*R/(p*z)*.5;o=clamp(o,-.18,.18);vec3 w=P(v+o)-c;float q=dot(w,w);s+=max(0.,dot(w,N)-.0015-z*.0012)/(q+.0004)*sqrt(q)*smoothstep(.09,.0,q);}
      gl_FragColor=vec4(vec3(clamp(1.-s/float(K)*1.75,0.,1.)),1.);}`);
    this.mBl = sm({ t: { value: null }, d: { value: null }, n: { value: .02 }, f: { value: 20 }, s: { value: new T.Vector2() } }, `varying vec2 v;uniform highp sampler2D t,d;uniform vec2 s;${DZ}void main(){float z=lin(texture2D(d,v).x),a=0.,w=0.;for(int i=-3;i<=3;i++){vec2 u=v+s*float(i);float k=exp(-float(i*i)*.12)*max(0.,1.-abs(lin(texture2D(d,u).x)-z)*28./max(z,.3));a+=texture2D(t,u).x*k;w+=k;}gl_FragColor=vec4(vec3(a/max(w,1e-4)),1.);}`);
    this.mHi = sm({ t: { value: null }, s: { value: new T.Vector2() } }, 'varying vec2 v;uniform highp sampler2D t;uniform vec2 s;void main(){vec3 c=vec3(0.);for(int i=0;i<4;i++)for(int j=0;j<4;j++)c+=min(texture2D(t,v+(vec2(float(i),float(j))-1.5)*s).rgb,vec3(8.));c/=16.;float l=max(c.r,max(c.g,c.b));gl_FragColor=vec4(c*smoothstep(.85,2.2,l),1.);}');
    this.mGa = sm({ t: { value: null }, s: { value: new T.Vector2() } }, 'varying vec2 v;uniform highp sampler2D t;uniform vec2 s;void main(){vec3 c=texture2D(t,v).rgb*.227;c+=(texture2D(t,v+s*1.385).rgb+texture2D(t,v-s*1.385).rgb)*.316;c+=(texture2D(t,v+s*3.231).rgb+texture2D(t,v-s*3.231).rgb)*.0703;gl_FragColor=vec4(c,1.);}');
    this.mEnd = sm({ t: { value: null }, a: { value: null }, b1: { value: null }, b2: { value: null }, e: { value: 1 }, k: { value: 0 }, bl: { value: .3 }, ao: { value: 1 }, px: { value: new T.Vector2() } }, `varying vec2 v;uniform highp sampler2D t,a,b1,b2;uniform float e,k,bl,ao;uniform vec2 px;
      vec3 aces(vec3 c){c*=e/.6;c=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777)*c;c=(c*(c+.0245786)-.000090537)/(c*(.983729*c+.4329510)+.238081);return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*c,0.,1.);}
      float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
      void main(){vec3 c=texture2D(t,v).rgb;{vec3 A=texture2D(t,v+vec2(px.x,0.)).rgb,B=texture2D(t,v-vec2(px.x,0.)).rgb,C=texture2D(t,v+vec2(0.,px.y)).rgb,D=texture2D(t,v-vec2(0.,px.y)).rgb;vec3 lo=min(c,min(min(A,B),min(C,D))),hi=max(c,max(max(A,B),max(C,D)));c=clamp(c+(c*4.-A-B-C-D)*.16,lo*.8,hi*1.15);}float o=mix(1.,texture2D(a,v).x,ao),l=dot(c,vec3(.3,.6,.1));c*=mix(pow(o,1.35),1.,smoothstep(.6,2.,l));c+=(texture2D(b1,v).rgb*.55+texture2D(b2,v).rgb*.6)*bl;vec2 q=v-.5;c*=1.-dot(q,q)*.55;c=aces(c);c=mix(vec3(dot(c,vec3(.2126,.7152,.0722))),c,1.04);c=mix(c*12.92,1.055*pow(max(c,vec3(1e-5)),vec3(1./2.4))-.055,step(.0031308,c));c+=(h(gl_FragCoord.xy+k)-.5)*.016;gl_FragColor=vec4(c,1.);}`);
  }
  size(w, h) { this.w = w; this.h = h; this.main.setSize(w, h); const k = this.low ? .5 : .75; this.ao.setSize(w * k | 0, h * k | 0); this.ao2.setSize(w * k | 0, h * k | 0); this.b[0].setSize(w >> 2, h >> 2); this.b[1].setSize(w >> 2, h >> 2); this.b[2].setSize(w >> 4, h >> 4); this.b[3].setSize(w >> 4, h >> 4); }
  pass(m, to) { this.q.material = m; this.R.setRenderTarget(to); this.R.render(this.sc, this.cam); }
  begin() { this.R.setRenderTarget(this.main); }
  end(cam, exp, bloom) {
    const D = this.main.depthTexture, u = this.mAO.uniforms, ty = Math.tan(cam.fov * Math.PI / 360); if (this.fx > 1) { u.d.value = D; u.p.value.set(ty * cam.aspect, ty); u.px.value.set(1 / this.ao.width, 1 / this.ao.height); u.n.value = this.mBl.uniforms.n.value = cam.near; u.f.value = this.mBl.uniforms.f.value = cam.far; this.pass(this.mAO, this.ao);
    const b = this.mBl.uniforms; b.d.value = D; b.t.value = this.ao.texture; b.s.value.set(1 / this.ao.width, 0); this.pass(this.mBl, this.ao2); b.t.value = this.ao2.texture; b.s.value.set(0, 1 / this.ao.height); this.pass(this.mBl, this.ao); }
    const [p, q, r, s] = this.b, g = this.mGa.uniforms, blur = (src, a, c) => { g.t.value = src.texture; g.s.value.set(1 / a.width, 0); this.pass(this.mGa, a); g.t.value = a.texture; g.s.value.set(0, 1 / a.height); this.pass(this.mGa, c); };
    if (this.fx > 0) { this.mHi.uniforms.t.value = this.main.texture; this.mHi.uniforms.s.value.set(1.4 / this.w, 1.4 / this.h); this.pass(this.mHi, p); blur(p, q, p); blur(p, q, p); blur(p, s, r); blur(r, s, r); }
    const e = this.mEnd.uniforms; e.t.value = this.main.texture; e.a.value = this.ao.texture; e.b1.value = p.texture; e.b2.value = r.texture; e.e.value = exp; e.bl.value = this.fx > 0 ? bloom : 0; e.ao.value = this.fx > 1 ? 1 : 0; e.px.value.set(1 / this.w, 1 / this.h); e.k.value = (e.k.value + 7.13) % 91; this.pass(this.mEnd, null);
  }
}
root.Post319 = Post;
})(self);
