/*! FrogGlass: a glass box of strange frogs. Self-contained module.
 *  FrogGlass.create(container, {storageKey, storage, onClose, tank}) -> handle
 *  No globals besides window.FrogGlass, no listeners outside its own element, its own save key. */
(function(global){'use strict';
// ---------------------------------------------------------------- core: math, noise, mesh builder
const PI=Math.PI,TAU=Math.PI*2;
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],add=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]];
const mul=(a,s)=>[a[0]*s,a[1]*s,a[2]*s],dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const len=a=>Math.hypot(a[0],a[1],a[2]);
const norm=a=>{const l=Math.hypot(a[0],a[1],a[2])||1;return [a[0]/l,a[1]/l,a[2]/l];};
const mix=(a,b,t)=>a+(b-a)*t,clamp=(v,a,b)=>v<a?a:v>b?b:v,smooth=t=>(t=clamp(t,0,1),t*t*(3-2*t));
const ss=(a,b,x)=>smooth((x-a)/(b-a));
const lerp3=(a,b,t)=>[mix(a[0],b[0],t),mix(a[1],b[1],t),mix(a[2],b[2],t)];
const madd=(a,b,s)=>[a[0]+b[0]*s,a[1]+b[1]*s,a[2]+b[2]*s];
const angWrap=a=>{while(a>PI)a-=TAU;while(a<-PI)a+=TAU;return a;};
function rngFrom(seed){let s=seed>>>0||1;const f=()=>{s=(s+0x6D2B79F5)>>>0;let t=s;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return ((t^t>>>14)>>>0)/4294967296;};
f.range=(a,b)=>a+(b-a)*f();f.pick=arr=>arr[Math.floor(f()*arr.length)%arr.length];return f;}
// value noise for JS-side shapes
function hash3(x,y,z){let h=Math.imul(x|0,374761393)^Math.imul(y|0,668265263)^Math.imul(z|0,2147483647);h=Math.imul(h^(h>>>13),1274126177);return ((h^(h>>>16))>>>0)/4294967296;}
function vnoise(x,y,z){const ix=Math.floor(x),iy=Math.floor(y),iz=Math.floor(z),fx=x-ix,fy=y-iy,fz=z-iz;
const u=fx*fx*(3-2*fx),v=fy*fy*(3-2*fy),w=fz*fz*(3-2*fz);
const L=(a,b,t)=>a+(b-a)*t;
return L(L(L(hash3(ix,iy,iz),hash3(ix+1,iy,iz),u),L(hash3(ix,iy+1,iz),hash3(ix+1,iy+1,iz),u),v),
L(L(hash3(ix,iy,iz+1),hash3(ix+1,iy,iz+1),u),L(hash3(ix,iy+1,iz+1),hash3(ix+1,iy+1,iz+1),u),v),w);}
const fbm3=(x,y,z)=>.55*vnoise(x,y,z)+.3*vnoise(x*2.1+5,y*2.1,z*2.1)+.15*vnoise(x*4.3,y*4.3+3,z*4.3);

// A growable mesh builder on typed arrays. Vertex: pos3 nrm3 col3 aux4 (aux.w = material).
function Builder(cap=4096){
const B={n:0,ni:0,P:new Float32Array(cap*3),N:new Float32Array(cap*3),C:new Float32Array(cap*3),A:new Float32Array(cap*4),I:new Uint32Array(cap*6),
reset(){B.n=0;B.ni=0;return B;},
grow(nv,ni){
if(B.n+nv>B.P.length/3){const c=Math.max((B.n+nv)*2,B.P.length/3*2);for(const [k,s] of [['P',3],['N',3],['C',3],['A',4]]){const a=new Float32Array(c*s);a.set(B[k]);B[k]=a;}}
if(B.ni+ni>B.I.length){const a=new Uint32Array(Math.max((B.ni+ni)*2,B.I.length*2));a.set(B.I);B.I=a;}},
v(p,c,a,n){if(B.n>=B.P.length/3)B.grow(1,0);const i=B.n++,i3=i*3,i4=i*4;
B.P[i3]=p[0];B.P[i3+1]=p[1];B.P[i3+2]=p[2];
if(n){B.N[i3]=n[0];B.N[i3+1]=n[1];B.N[i3+2]=n[2];}else{B.N[i3]=0;B.N[i3+1]=0;B.N[i3+2]=0;}
B.C[i3]=c[0];B.C[i3+1]=c[1];B.C[i3+2]=c[2];B.A[i4]=a[0];B.A[i4+1]=a[1];B.A[i4+2]=a[2];B.A[i4+3]=a[3];return i;},
tri(a,b,c){if(B.ni+3>B.I.length)B.grow(0,3);B.I[B.ni++]=a;B.I[B.ni++]=b;B.I[B.ni++]=c;},
quad(a,b,c,d){B.tri(a,b,c);B.tri(a,c,d);},
count(){return B.n;},
// smooth, area-weighted normals for vertices [from, n)
normals(from=0,fromI=0){const P=B.P,N=B.N,I=B.I;
for(let k=from*3;k<B.n*3;k++)N[k]=0;
for(let k=fromI;k<B.ni;k+=3){const a=I[k]*3,b=I[k+1]*3,c=I[k+2]*3;if(a<from*3)continue;
const ux=P[b]-P[a],uy=P[b+1]-P[a+1],uz=P[b+2]-P[a+2],vx=P[c]-P[a],vy=P[c+1]-P[a+1],vz=P[c+2]-P[a+2];
const nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx;
N[a]+=nx;N[a+1]+=ny;N[a+2]+=nz;N[b]+=nx;N[b+1]+=ny;N[b+2]+=nz;N[c]+=nx;N[c+1]+=ny;N[c+2]+=nz;}
for(let k=from*3;k<B.n*3;k+=3){const l=Math.hypot(N[k],N[k+1],N[k+2])||1;N[k]/=l;N[k+1]/=l;N[k+2]/=l;}},
mark(){return [B.n,B.ni];}
};return B;}
// grid helper: f(i,j)->{p,c,a[,n]}; closes in i when wrapU
function grid(B,nu,nv,f,wrapU){
const base=B.count(),cols=wrapU?nu:nu+1;B.grow(cols*(nv+1),nu*nv*6);
for(let j=0;j<=nv;j++)for(let i=0;i<cols;i++){const r=f(i,j);B.v(r.p,r.c,r.a,r.n);}
for(let j=0;j<nv;j++)for(let i=0;i<nu;i++){const i1=wrapU?(i+1)%nu:i+1;
const a=base+j*cols+i,b=base+j*cols+i1,c=base+(j+1)*cols+i1,d=base+(j+1)*cols+i;B.quad(a,b,c,d);}
return base;}
function sphere(B,c,r,col,mat,nu=10,nv=6,sq=[1,1,1],aux=null,basis=null){
return grid(B,nu,nv,(i,j)=>{const th=i/nu*TAU,ph=j/nv*PI;
const d=[Math.sin(ph)*Math.cos(th)*sq[0],Math.cos(ph)*sq[1],Math.sin(ph)*Math.sin(th)*sq[2]];
const w=basis?add(add(mul(basis[0],d[0]),mul(basis[1],d[1])),mul(basis[2],d[2])):d;
return {p:add(c,mul(w,r)),c:col,a:aux?[...aux(d,i,j),mat]:[d[0],d[1],d[2],mat]};},true);}
// tube along a polyline with per-point radius; frames by parallel transport
function tube(B,pts,rad,sides,col,mat,auxFn,up0){
const n=pts.length;let prevN=null;const rings=[];
for(let k=0;k<n;k++){const t=norm(sub(pts[Math.min(n-1,k+1)],pts[Math.max(0,k-1)]));
let nn=prevN?norm(sub(prevN,mul(t,dot(prevN,t)))):norm(up0?sub(up0,mul(t,dot(up0,t))):(Math.abs(t[1])<.9?cross(t,[0,1,0]):cross(t,[1,0,0])));
prevN=nn;rings.push({t,nn,bn:cross(t,nn)});}
const cc=typeof col==='function'?col:()=>col;
return grid(B,sides,n-1,(i,j)=>{const R=rings[j],a=i/sides*TAU,r=Array.isArray(rad)?rad[j]:rad(j/(n-1),a);
return {p:add(pts[j],add(mul(R.nn,Math.cos(a)*r),mul(R.bn,Math.sin(a)*r))),c:cc(j/(n-1),a),a:auxFn?[...auxFn(j/(n-1),a),mat]:[j/(n-1),a,0,mat]};},true);}
// catmull-rom resample of a polyline
function spline(pts,per){const out=[];for(let k=0;k<pts.length-1;k++){const p0=pts[Math.max(0,k-1)],p1=pts[k],p2=pts[k+1],p3=pts[Math.min(pts.length-1,k+2)];
for(let s=0;s<per;s++){const t=s/per,t2=t*t,t3=t2*t;out.push([0,1,2].map(i=>.5*((2*p1[i])+(-p0[i]+p2[i])*t+(2*p0[i]-5*p1[i]+4*p2[i]-p3[i])*t2+(-p0[i]+3*p1[i]-3*p2[i]+p3[i])*t3)));}}
out.push(pts[pts.length-1]);return out;}
// A leaf: u along the midrib 0..1, v across -1..1. Shape kinds: lance, heart, strap, round
function leafPoint(L,u,v){
const bd=L.bend||0,a=L.pitch-bd*.45,b=L.droop+bd*.9,s=L.len;
const h=Math.abs(b)<1e-4?s*u*Math.cos(a):s*(Math.sin(a)-Math.sin(a-b*u))/b;
const y=Math.abs(b)<1e-4?s*u*Math.sin(a):s*(Math.cos(a-b*u)-Math.cos(a))/b;
const w=leafWidth(L,u);
const sx=Math.cos(L.yaw),sz=-Math.sin(L.yaw),fx=Math.sin(L.yaw),fz=Math.cos(L.yaw);
const lat=v*w*.5,tw=(L.twist||0)*u*lat;
return [L.o[0]+fx*h+sx*lat, L.o[1]+y+L.cup*w*v*v*.5*(1-u*.4)+tw, L.o[2]+fz*h+sz*lat];
}
function leafWidth(L,u){
switch(L.shape){
case 'strap':return L.wid*Math.pow(u,.22)*Math.sqrt(Math.max(0,1-Math.pow(u,5)));
case 'heart':return L.wid*(Math.sin(PI*Math.pow(u,.62))*1.02+.35*Math.max(0,1-u*5))*(1-.25*u*u);
case 'round':return L.wid*Math.sqrt(Math.max(0,1-Math.pow(2*u-1,2)))*1.0+L.wid*.04;
default:return L.wid*Math.pow(u,.55)*Math.pow(1-u,.85)*1.95;}}
function leafFrame(L,u,v){
u=clamp(u,.01,.985);v=clamp(v,-.96,.96);const e=.002;
const p=leafPoint(L,u,v),tu=sub(leafPoint(L,u+e,v),leafPoint(L,u-e,v)),tv=sub(leafPoint(L,u,v+e),leafPoint(L,u,v-e));
let n=norm(cross(tu,tv));if(n[1]<0)n=mul(n,-1);
return {p,n,t:norm(tu),b:norm(tv)};}
// column-major 4x4
function m4Persp(fovy,asp,near,far){const f=1/Math.tan(fovy/2),nf=1/(near-far);return new Float32Array([f/asp,0,0,0,0,f,0,0,0,0,(far+near)*nf,-1,0,0,2*far*near*nf,0]);}
function m4Look(e,c,up){const z=norm(sub(e,c)),x=norm(cross(up,z)),y=cross(z,x);
return new Float32Array([x[0],y[0],z[0],0,x[1],y[1],z[1],0,x[2],y[2],z[2],0,-dot(x,e),-dot(y,e),-dot(z,e),1]);}
function m4MulV(m,v){return [m[0]*v[0]+m[4]*v[1]+m[8]*v[2]+m[12]*v[3],m[1]*v[0]+m[5]*v[1]+m[9]*v[2]+m[13]*v[3],m[2]*v[0]+m[6]*v[1]+m[10]*v[2]+m[14]*v[3],m[3]*v[0]+m[7]*v[1]+m[11]*v[2]+m[15]*v[3]];}
function m4Mul(a,b){const o=new Float32Array(16);for(let c=0;c<4;c++)for(let r=0;r<4;r++){let s=0;for(let k=0;k<4;k++)s+=a[k*4+r]*b[c*4+k];o[c*4+r]=s;}return o;}

// ---------------------------------------------------------------- shader
const VS=`attribute vec3 aPos;attribute vec3 aNrm;attribute vec3 aCol;attribute vec4 aAux;
uniform mat4 uProj,uView;varying vec3 vP,vN,vC;varying vec4 vA;
void main(){vP=aPos;vN=aNrm;vC=aCol;vA=aAux;gl_Position=uProj*uView*vec4(aPos,1.);}`;
const FS=`precision highp float;
varying vec3 vP,vN,vC;varying vec4 vA;
uniform vec3 uCam,uAmb,uKeyC,uLdir;uniform float uTorch,uTime,uDay,uHum,uMist,uAlpha,uHaze,uNear;
uniform vec4 uTank;uniform vec4 uDrop[4];uniform vec4 uFrog[4];
float h3(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
  return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){return .55*n3(p)+.3*n3(p*2.1)+.15*n3(p*4.3);}
// cellular-ish bumps: distance to jittered cell centres
float cell(vec3 p){vec3 i=floor(p),f=fract(p);float d=9.;
  for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)for(int z=-1;z<=1;z++){vec3 o=vec3(float(x),float(y),float(z));vec3 c=o+vec3(h3(i+o),h3(i+o+7.1),h3(i+o+13.3))-f;d=min(d,dot(c,c));}
  return sqrt(d);}
float cell2(vec2 p){vec2 i=floor(p),f=fract(p);float d=9.;
  for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++){vec2 o=vec2(float(x),float(y));vec2 c=o+vec2(h3(vec3(i+o,1.)),h3(vec3(i+o,5.)))-f;d=min(d,dot(c,c));}
  return sqrt(d);}
// frog skins. q: body coordinates (~mm of a 30 mm frog). dorsal 1 on the back, 0 on the belly.
// region: 0 body, 1 limb, 2 web, 3 toe pad, 4 lip/jaw line
vec3 skin(float sp,vec3 q,float dorsal,float region,out float spec,out float bump){
  float belly=1.-smoothstep(.25,.45,dorsal),m1=n3(q*.42+1.7),m2=n3(q*1.25+5.3),m3=n3(q*2.3+9.1),tone=n3(q*.2+2.);
  vec3 c;spec=.6;bump=.03;
  if(sp<.5){ // glass frog: lime, tiny yellow dots, pale see-through belly
    c=mix(vec3(.30,.62,.16),vec3(.45,.76,.22),tone);
    c=mix(c,vec3(.98,.96,.55),smoothstep(.83,.86,m3)*(1.-belly));
    c=mix(c,vec3(.82,.92,.80),belly);
    if(region>1.5&&region<2.5)c=vec3(.52,.74,.45);if(region>2.5)c=vec3(.62,.80,.42);
    spec=1.4;bump=.015;
  }else if(sp<1.5){ // mossy frog: moss green and rust brown, black pits, pale tubercle tips
    float t=cell(q*.55),tub=1.-smoothstep(.15,.55,t),f1=n3(q*1.9+4.),f2=n3(q*3.7+1.);
    c=mix(vec3(.17,.26,.10),vec3(.26,.20,.12),smoothstep(.35,.70,m2*.7+f1*.3));
    c=mix(c,vec3(.34,.44,.18),smoothstep(.55,.85,f2)*.6);
    c=mix(c,vec3(.04,.04,.03),smoothstep(.72,.80,f1+.15*m3)*(1.-tub)*.6);
    c=mix(c,vec3(.48,.52,.36),tub*smoothstep(.65,.95,m3)*.45);
    c*=.8+.35*tub;
    c=mix(c,mix(vec3(.10,.09,.08),vec3(.75,.75,.70),smoothstep(.6,.65,m2)),belly*.85);
    spec=.35;bump=.32;
  }else if(sp<2.5){ // desert rain frog: sandy tan, brown mottling, granular, pale belly
    c=mix(vec3(.66,.56,.42),vec3(.80,.70,.56),tone);
    c=mix(c,vec3(.45,.33,.22),smoothstep(.60,.70,m2)*.55);c=mix(c,vec3(.90,.86,.78),smoothstep(.75,.8,m3)*.5);
    c=mix(c,vec3(.88,.84,.76),belly);
    spec=.25;bump=.12;
  }else if(sp<3.5){ // flying frog: green back, yellow flanks, black webs streaked yellow
    c=mix(vec3(.10,.40,.12),vec3(.22,.54,.16),tone);
    c=mix(c,vec3(.98,.82,.18),smoothstep(.55,.25,dorsal));
    c=mix(c,vec3(.85,.92,.7),smoothstep(.88,.9,m3)*(1.-belly)*.3);
    if(region>1.5&&region<2.5){c=mix(vec3(.02,.02,.04),vec3(.08,.06,.14),m1);c=mix(c,vec3(.9,.75,.15),smoothstep(.93,.98,sin(q.x*2.2+q.z*1.4+m2*3.)*.5+.5)*.7);}
    if(region>2.5)c=vec3(.42,.62,.30);
    spec=.75;bump=.02;
  }else if(sp<4.5){ // red-eyed tree frog: leaf green, violet-blue flanks barred cream, orange toes
    c=mix(vec3(.15,.52,.11),vec3(.26,.62,.16),tone);
    float flank=smoothstep(.62,.40,dorsal)*(1.-smoothstep(.12,.0,dorsal));
    vec3 blue=mix(vec3(.16,.22,.70),vec3(.30,.20,.62),m1);
    blue=mix(blue,vec3(.98,.90,.55),smoothstep(.75,.95,sin(q.z*.95+m2*1.5)*.5+.5));
    c=mix(c,blue,flank);c=mix(c,vec3(.98,.92,.82),belly);
    if(region>.5&&region<1.5)c=mix(c,vec3(.95,.45,.08),smoothstep(.4,.2,dorsal));
    if(region>2.5)c=vec3(1.,.48,.08);
    spec=1.2;bump=.015;
  }else if(sp<5.5){ // horned frog: dead-leaf browns, dark V, ridge lines
    c=mix(vec3(.30,.20,.11),vec3(.44,.31,.17),tone);
    float v=smoothstep(.1,.0,abs(abs(q.x)*.7-(q.z-12.)*.35+2.)-.8);
    c=mix(c,vec3(.16,.10,.06),v*.6*(1.-belly));
    c=mix(c,vec3(.20,.13,.08),smoothstep(.55,.75,m2)*.35);
    c=mix(c,vec3(.52,.40,.24),smoothstep(.7,.9,m3)*.3*(1.-belly));
    c=mix(c,c*.62,smoothstep(.82,.62,dorsal)*smoothstep(.45,.6,dorsal)); // darker flanks
    c=mix(c,vec3(.62,.48,.30),smoothstep(.025,.0,abs(dorsal-.90))*.55*(.6+.4*m1)); // pale ridge lines
    c=mix(c,vec3(.24,.18,.13),belly);
    spec=.2;bump=.1;
  }else if(sp<6.5){ // waxy monkey frog: grey-green waxy, white racing stripe, white belly
    c=mix(vec3(.42,.56,.36),vec3(.52,.62,.44),tone);
    c=mix(c,vec3(.96,.96,.92),smoothstep(.40,.34,dorsal)*smoothstep(.20,.26,dorsal));
    c=mix(c,vec3(.94,.92,.88),belly);
    spec=.5;bump=.01;
  }else if(sp<7.5){ // tomato frog
    c=mix(vec3(.80,.16,.04),vec3(.97,.40,.07),tone*.8+.2*m2);c=mix(c,vec3(.98,.72,.32),belly);spec=.9;bump=.05;
  }else if(sp<8.5){ // pac-man frog: grass green, olive-brown patches edged in black, pale belly
    float m=n3(q*.32+3.3)+.12*m3,bl=smoothstep(.58,.62,m),ring=smoothstep(.54,.58,m)-bl;
    c=mix(vec3(.26,.40,.10),vec3(.38,.50,.14),tone);c=mix(c,vec3(.30,.24,.10),bl*.85);c=mix(c,vec3(.04,.04,.02),ring*.7);
    c=mix(c,vec3(.62,.50,.16),smoothstep(.75,.9,m2)*.3*(1.-belly));
    c=mix(c,vec3(.78,.74,.58),belly);spec=.6;bump=.08;
  }else if(sp>9.5){ // Surinam toad: silt brown-grey, dark blotches, a honeycomb of egg pits on the back
    c=mix(vec3(.22,.19,.14),vec3(.32,.28,.20),tone);
    c=mix(c,vec3(.17,.14,.10),smoothstep(.55,.72,m1)*.6);
    c=mix(c,vec3(.48,.42,.32),smoothstep(.7,.85,m3)*.35);
    if(region<.5){float hc=cell(q*.5+vec3(0.,0.,3.)),band=smoothstep(.8,.95,dorsal)*smoothstep(-9.,-4.,q.z)*smoothstep(5.,2.,q.z);
      float pit=1.-smoothstep(.2,.28,hc),rim=smoothstep(.22,.29,hc)*(1.-smoothstep(.3,.4,hc));
      c=mix(c,vec3(.09,.07,.05),pit*band*.85);c=mix(c,vec3(.52,.46,.36),rim*band*.5);}
    c=mix(c,vec3(.55,.50,.42),belly);
    if(region>2.5)c=vec3(.62,.55,.45);
    spec=.35;bump=.09;
  }else{ // strawberry dart
    c=mix(vec3(.72,.04,.03),vec3(.92,.13,.05),tone);c=mix(c,vec3(.02),smoothstep(.74,.78,m2)*(1.-belly*.6));
    if(region>.5&&region<1.5)c=mix(vec3(.05,.15,.52),vec3(.02,.06,.28),m1);spec=1.3;
  }
  if(region>3.5)c*=sp>7.5&&sp<8.5?.45:.8;
  c=mix(vec3(dot(c,vec3(.3,.59,.11))),c,.86);
  return c;
}
void main(){
  float mat=vA.w;
  vec3 N=normalize(vN);if(!gl_FrontFacing)N=-N;
  vec3 V=normalize(uCam-vP);float dist=length(uCam-vP);
  vec3 L=uLdir;
  vec3 base=vC;float spec=.06,pw=24.,alpha=1.,wrapL=0.,trans=0.,emit=0.,lens=0.,unlit=0.;vec3 addC=vec3(0.);float addA=0.;
  float shadow=1.;
  if(mat<1.5||(mat>5.5&&mat<9.5)||(mat>11.5&&mat<13.5)||mat>19.5){
    for(int k=0;k<4;k++){vec4 f=uFrog[k];if(f.w>0.){float d=length(vP-f.xyz)/f.w;shadow*=1.-.42*(1.-smoothstep(.55,1.5,d));}}}
  if(mat>.5&&mat<1.5){ // leaf: net venation, dark tissue, light through the blade
    float au=vA.x,av=abs(vA.y),kind=vA.z;
    float mid=smoothstep(.04,.0,av)*(1.-.45*au);
    float sv=fract((au-.40*pow(av,.8))*(kind>1.5?6.:9.)+.2),sd=min(sv,1.-sv);
    float sec=smoothstep(.06,.0,sd)*smoothstep(.02,.14,av)*(1.-smoothstep(.8,.97,av))*(.55+.45*(1.-av));
    if(kind>2.5&&kind<3.5){sec=smoothstep(.85,1.,sin(av*40.))*.4;} // strap: parallel veins
    float tn=n3(vec3(au*70.,av*26.,3.1+kind)),ter=smoothstep(.05,.0,abs(tn-.5))*(1.-smoothstep(.85,1.,av));
    float areole=smoothstep(.0,.45,sd)*(.75+.25*smoothstep(.0,.08,abs(tn-.5)));
    float vein=max(mid,max(sec,ter*.45));
    vec3 tissue=vC*vec3(.62,.72,.56)*(.62+.5*areole)*(.82+.36*n3(vec3(au*8.,av*4.,1.3+kind)));
    vec3 veinC=vC*vec3(1.25,1.3,.8)+vec3(.07,.10,.0);
    base=mix(tissue,veinC,vein*.8);base=mix(base,veinC*.9,smoothstep(.93,1.,av)*.45);
    if(kind>3.5){base=mix(base,base*vec3(1.3,.5,.6),smoothstep(.5,.9,n3(vec3(au*20.,av*7.,9.)))*.6);} // calathea-like
    float wl=max(uMist,uHum*.6);
    spec=(.25+.55*wl)*(.35+.65*areole)*(1.-.5*vein);pw=110.+120.*wl;trans=.75;wrapL=.25;
    float lf=pow(1.-max(dot(N,V),0.),3.);addC+=(uAmb*.5+vec3(.04,.08,.05))*lf*(.08+.14*wl);
    addC+=vec3(.10,.24,.03)*(.4+.6*vein)*max(0.,dot(-N,L))*.5*uDay;
    emit=pow(max(dot(N,normalize(L+V)),0.),900.)*.35*wl;
  }else if(mat>1.5&&mat<2.5||mat>17.5&&mat<18.5){ // frog skin; 18 = see-through belly
    float sp=vC.z,dorsal=vC.x,region=vC.y,bump;
    vec3 q=vA.xyz;
    base=skin(sp,q,dorsal,region,spec,bump);
    vec3 g=vec3(n3(q*2.6),n3(q*2.6+5.),n3(q*2.6+9.))-.5;
    if(sp>.5&&sp<1.5){float t=cell(q*.55);g+=normalize(fract(q*.55)-.5+1e-4)*(1.-smoothstep(.1,.5,t))*.9;}
    if(sp>1.5&&sp<2.5)g+=(vec3(n3(q*6.),n3(q*6.+3.),n3(q*6.+6.))-.5)*1.5;
    // fine granular skin and a living, uneven colour: kills the plastic look
    float gr=n3(q*11.),gr2=n3(q*23.+7.);
    g+=(vec3(gr,n3(q*11.+4.),n3(q*11.+8.))-.5)*.9+(vec3(gr2,n3(q*23.+2.),n3(q*23.+5.))-.5)*.5;
    N=normalize(N+g*(bump+.035));
    if(region<1.5||region>3.5){base*=.86+.26*n3(q*3.3+1.)-.10*smoothstep(.55,.85,gr2)*(1.-smoothstep(.3,.5,1.-dorsal));
      base=mix(base,base*vec3(1.05,1.,.9)+vec3(.03,.025,.0),smoothstep(.45,.2,dorsal)*.5);}
    float wetP=smoothstep(.35,.75,n3(q*5.+3.));
    pw=140.+120.*spec;spec*=(.25+1.1*wetP)*(.5+.6*max(uMist,uHum*.7));wrapL=.45;trans=.18;
    addC+=base*uAmb*.12*pow(1.-max(dot(N,V),0.),2.);
    if(mat>17.5){ // glass frog belly: see the organs through the skin
      float nv=abs(dot(N,V));alpha=mix(.94,.30,1.-smoothstep(.30,.55,dorsal))*mix(1.,.8,nv);
      base=mix(base,vec3(.70,.86,.70),.3);spec=1.6;pw=200.;}
  }else if(mat>2.5&&mat<3.5){ // eye: iris colour in vC, vA.xyz = eye-local direction (z out), pupil kind in fract
    vec3 d=normalize(vA.xyz);float r=length(d.xy),kind=floor(length(vA.xyz)-.5);
    vec3 iris=vC;float ang=atan(d.y,d.x);
    float ret=smoothstep(.55,.62,n3(vec3(d.xy*28.,1.)))*.4;
    iris=mix(iris,iris*.25,ret);
    iris*=.75+.5*n3(vec3(ang*6.,r*20.,2.));
    float open=mix(1.25,.75,uDay);
    vec2 ps=kind<.5?vec2(1.,2.1):kind<1.5?vec2(2.6,1.):vec2(1.5,1.5);
    float pup=smoothstep(.40*open,.36*open,length(d.xy*ps))*step(.3,d.z);
    base=mix(iris,vec3(.006),pup);
    base=mix(base,iris*.3,smoothstep(.75,.95,r));
    spec=3.;pw=900.;wrapL=.3;
    emit=pow(max(dot(N,normalize(L+V)),0.),600.)*2.+pow(max(dot(N,normalize(vec3(.4,.8,.3)+V)),0.),120.)*.25;addC+=uAmb*.06*pow(1.-max(dot(N,V),0.),2.);
  }else if(mat>3.5&&mat<4.5){ // water: mirrors the canopy, dark over the deep
    float dep=vA.x;N=normalize(vN);if(N.y<0.)N=-N;
    for(int k=0;k<4;k++){vec4 q=uDrop[k];if(q.w>0.){vec2 dd=vP.xz-q.xy;float r=length(dd)+1e-5,a=q.z,f=r-a*.085;
      float env=exp(-f*f/((.003+a*.012)*(.003+a*.012)))*exp(-a*1.4)*q.w;
      N=normalize(N+vec3(dd.x/r,0.,dd.y/r)*sin(f*1100.)*env*.6);}}
    N=normalize(N+vec3(n3(vec3(vP.xz*160.,uTime*.5))-.5,0.,n3(vec3(vP.zx*160.,uTime*.43+4.))-.5)*.035);
    float nv=max(dot(N,V),0.),fw=.14+.86*pow(1.-nv,3.),dk=smoothstep(.0,.04,dep);
    vec3 R=reflect(-V,N);float sky=smoothstep(.1,.9,R.y),can=n3(vec3(R.xz/(abs(R.y)+.3)*7.,1.7))*.8+.3*n3(vec3(R.xz/(abs(R.y)+.3)*19.,4.1));
    vec3 env=mix(vec3(.01,.02,.014),mix(uAmb*.22,vec3(.012,.03,.016),smoothstep(.40,.58,can))+uKeyC*.9*smoothstep(.86,.97,dot(R,L)),sky);
    base=mix(vec3(.16,.14,.08),vec3(.10,.08,.04),dk)*(1.-fw);
    addC=env*fw*1.1;
    emit=pow(max(dot(N,normalize(V+L)),0.),260.)*1.6;
    spec=.4;pw=200.;alpha=mix(.10,.42,dk)+.55*fw;
  }else if(mat>4.5&&mat<5.5){ // glass: edges catch light, fog toward the lid, beads and runs when humid
    float f=pow(1.-abs(dot(N,V)),4.);
    base=uAmb*.4;alpha=.03+.5*f;spec=1.2;pw=120.;
    vec2 g=abs(N.y)>.6?vP.xz:(abs(N.z)>abs(N.x)?vP.xy:vP.zy);
    float top=uTank.z,hum=clamp(uHum*.9+uMist*.6,0.,1.4),hi=smoothstep(.15*top,top,vP.y);
    if(abs(N.y)<.6){
      addA+=.10*hum*hi*hi;addC+=vec3(.70,.76,.74)*.10*hum*hi*hi*(.3+.7*uDay);
      vec2 tile=g*vec2(150.,128.);tile.x+=.35*sin(tile.y*.7);
      vec2 key=floor(tile);float n=h3(vec3(key,3.)),j=h3(vec3(key,9.));
      float keep=step(n,.10+.5*hum*(.3+.7*hi));
      vec2 d=(fract(tile)-vec2(.25+.5*j,.25+.5*h3(vec3(key,5.))))/(.10+.22*j*j);d.y*=.88;
      float bead=(1.-smoothstep(.5,1.,dot(d,d)))*keep;
      float lane=floor(g.x*55.),b=h3(vec3(lane,1.,7.)),s2=h3(vec3(lane,2.,3.));
      float on=step(1.-.55*clamp(uMist*1.5+.25*uHum,0.,1.),b);
      float ph=fract(uTime*(.03+.05*b)+b*37.);
      float head=top*(.97-1.2*(ph*.27+ph*ph*.73)),hh=vP.y-head;
      float edge=(fract(g.x*55.)-.5-.3*(s2-.5))/55.+.0016*sin(vP.y*(90.+60.*b)+b*91.)+.0007*sin(vP.y*300.+s2*14.);
      float w=(.0011+.0008*b)*(1.-.55*smoothstep(.002,.05,hh));
      float wake=smoothstep(-.002,.003,hh)*(1.-smoothstep(.006,.03+.03*s2,hh));
      vec2 hb=vec2(edge/.0024,hh/.0028);float bulb=1.-smoothstep(.3,1.,dot(hb,hb));
      float run=clamp((1.-smoothstep(w*.3,w,abs(edge)))*wake+bulb,0.,1.)*on;
      bead*=1.-run;
      vec2 gl2=d-vec2(-.3,-.35);
      float hl=bead*(1.-smoothstep(.0,.12,dot(gl2,gl2)))+on*(bulb*.85+.06*wake);
      float near=1.-smoothstep(.25,.9,dist);
      float wet=max(bead,run*(.35+.65*bulb))*near;hl*=near;
      hl*=.35+.65*step(.7,j);addA+=wet*.18+hl*.18;addC+=wet*(uAmb*.2+vec3(.04,.08,.06))*.22+vec3(.9,.95,.9)*hl*.45*(.2+.8*uDay);
    }
  }else if(mat>5.5&&mat<6.5){ // moss: clumps of tiny leaves, damp
    float t=fbm(vP*420.),cl=fbm(vP*90.+vA.xyz*3.);
    base=mix(vec3(dot(vC,vec3(.3,.59,.11))),vC,.8)*(.30+.75*t)*(.45+.85*smoothstep(.3,.7,cl));
    N=normalize(N+(vec3(n3(vP*900.),n3(vP*900.+3.),n3(vP*900.+7.))-.5)*1.1);
    spec=.05+.5*max(uHum,uMist)*t;pw=40.;wrapL=.5;trans=.2;
    float tip=smoothstep(.72,.9,n3(vP*1500.));base+=vec3(.10,.16,.04)*tip*.6;
  }else if(mat>6.5&&mat<7.5){ // mouth, tongue
    base=vec3(.85,.40,.42);spec=1.;pw=40.;
  }else if(mat>7.5&&mat<8.5){ // stone: grains, mineral streaks, wet darkening
    float g=fbm(vA.xyz*30.),gr=n3(vA.xyz*160.);
    base=vC*(.65+.5*g)*(.85+.3*gr);base=mix(base,base*vec3(.7,.75,.8),smoothstep(.6,.7,n3(vA.xyz*8.+2.))*.5);
    N=normalize(N+(vec3(n3(vA.xyz*90.),n3(vA.xyz*90.+3.),n3(vA.xyz*90.+6.))-.5)*.5);
    float wet=max(uHum*.6,uMist);base*=1.-.25*wet;spec=.08+.6*wet;pw=50.;
    float mo=smoothstep(.55,.68,fbm(vA.xyz*14.+1.7))*smoothstep(-.2,.6,N.y);
    base=mix(base,vec3(.10,.20,.05)*(.5+.9*fbm(vP*500.)),mo);wrapL=.2*mo;
  }else if(mat>8.5&&mat<9.5){ // bark, cork, branches: vA.x along, vA.y around
    float r=fbm(vec3(vA.x*30.,vA.y*4.,vA.z*30.));
    float crack=smoothstep(.42,.36,fbm(vec3(vA.x*14.,vA.y*6.,vA.z*14.)+3.));
    base=mix(vC,vC*.35,crack)*(.75+.5*r);
    N=normalize(N+(vec3(n3(vP*500.),n3(vP*500.+4.),n3(vP*500.+8.))-.5)*1.);
    float mo=smoothstep(.52,.62,fbm(vP*60.+1.7))*smoothstep(-.3,.5,N.y);
    base=mix(base,vec3(.10,.20,.05)*(.6+.8*fbm(vP*500.)),mo);
    float wet=max(uHum*.5,uMist);spec=.04+.3*wet;pw=36.;base*=1.-.18*wet;wrapL=.3*mo;
  }else if(mat>9.5&&mat<10.5){ // fly body
    base=vC;spec=.6;pw=50.;
  }else if(mat>10.5&&mat<11.5){ // wing
    base=vec3(.75,.78,.8);alpha=.30;spec=1.;pw=60.;
  }else if(mat>11.5&&mat<12.5){ // sand: grains that glitter a little, ripples
    float gr=n3(vP*2600.),gr2=n3(vP*700.+2.);
    base=vC*(.82+.3*gr2)*(.92+.16*gr);
    N=normalize(N+(vec3(n3(vP*1800.),n3(vP*1800.+5.),n3(vP*1800.+9.))-.5)*.7);
    float wet=uMist*.5+uHum*.15;base*=1.-.3*wet;spec=.04+.2*wet;pw=30.;
    emit=step(.985,h3(floor(vP*4000.)))*pow(max(dot(N,normalize(L+V)),0.),8.)*.6*uDay;
  }else if(mat>12.5&&mat<13.5){ // soil and leaf litter: vA.x moss amount, vA.y litter flag
    float t=fbm(vP*300.);base=vC*(.7+.6*t);
    float wet=max(uHum*.6,uMist);base*=1.-.22*wet;spec=.04+(.35*wet)*smoothstep(.75,.2,t);pw=30.+30.*wet;
    float mo=smoothstep(.15,.5,vA.x);
    if(mo>0.){float f=fbm(vP*700.),cl=fbm(vP*110.+2.3);base=mix(base,mix(vec3(dot(vC,vec3(.3,.59,.11))),vC,.75)*(.22+.55*f)*(.45+.9*smoothstep(.3,.7,cl)),mo);
      N=normalize(N+(vec3(n3(vP*900.),n3(vP*900.+3.),n3(vP*900.+7.))-.5)*.8*mo);wrapL=.4*mo;}
    if(vA.y>.5){float vein=smoothstep(.06,.0,abs(vA.z))*.3;base=mix(base,base*1.5,vein);spec=.05+.25*wet;}
  }else if(mat>13.5&&mat<14.5){ // wood stand
    float gr=sin(vP.x*90.+fbm(vP*vec3(4.,40.,40.))*9.)*.5+.5;
    base=vC*(.7+.35*gr);spec=.35;pw=60.;
  }else if(mat>15.5&&mat<16.5){ // a drop of water: a little lens
    float nv=max(dot(N,V),0.),fr=pow(1.-nv,1.6),dn=smoothstep(.2,-.8,N.y);
    base=mix(vec3(.42,.66,.34)*(.4+.6*uDay),vec3(.008,.025,.02),smoothstep(.05,.7,fr));
    base+=vec3(.75,.92,.62)*dn*(1.-fr)*.9*(.4+.6*uDay);
    lens=1.;spec=6.;pw=1600.;
    emit=(pow(max(dot(N,normalize(V+L)),0.),140.)*1.4+pow(max(dot(N,normalize(V+vec3(.55,.95,.15))),0.),60.)*.3)*(.3+.7*uDay);
    alpha=(.45+.55*smoothstep(.05,.6,fr)+.2*dn)*(vA.x>0.?vA.x:1.);
    if(vA.y>.5){base=vec3(.03,.075,.03);emit=pow(max(dot(N,normalize(V+L)),0.),40.)*.25;alpha=.55*vA.x;}
  }else if(mat>16.5&&mat<17.5){ // egg jelly: clear, a dark embryo inside
    float nv=max(dot(N,V),0.),fr=pow(1.-nv,2.);
    float emb=1.-smoothstep(.25,.5,length(vA.xyz-vec3(0.,.1,0.)));
    base=mix(vec3(.80,.88,.78),vec3(.10,.10,.06),emb*vC.x);alpha=.25+.5*fr+.6*emb*vC.x;spec=3.;pw=400.;
    emit=pow(max(dot(N,normalize(V+L)),0.),120.)*.8;
  }else if(mat>18.5&&mat<19.5){ // the room around the tank: unlit, blurred
    vec3 d=normalize(vA.xyz);float y=d.y;
    vec3 c=mix(vec3(.030,.028,.026),vec3(.075,.068,.060),smoothstep(-.3,.6,y));
    float bok=0.;for(int k=0;k<5;k++){vec3 o=normalize(vec3(h3(vec3(float(k),1.,2.))-.5,h3(vec3(float(k),4.,1.))*.6,h3(vec3(float(k),7.,3.))-.5));bok+=smoothstep(.985,.995,dot(d,o))*(.5+.5*h3(vec3(float(k))));}
    c+=vec3(.35,.28,.18)*bok*.25;
    c*=mix(.35,1.,uDay);c+=vec3(.0,.0,.012)*(1.-uDay);
    gl_FragColor=vec4(c,1.);return;
  }else if(mat>19.5&&mat<20.5){ // succulent: waxy bloom, blue-green
    float nv=max(dot(N,V),0.);base=vC*(.8+.3*n3(vP*300.));base=mix(base,vec3(.6,.72,.72),pow(1.-nv,2.)*.4);spec=.3;pw=30.;wrapL=.3;trans=.2;
  }else if(mat>22.5&&mat<23.5){ // a shaft of light in the mist
    float e=1.-abs(vA.x),v=vA.y;alpha=e*e*smoothstep(0.,.35,v)*smoothstep(1.,.85,v)*vA.z*.16*(.6+.4*n3(vec3(vA.x*3.,v*6.-uTime*.05,1.)))*smoothstep(.04,.2,dist);base=vC*uKeyC;unlit=2.;
  }else if(mat>21.5&&mat<22.5){ // firefly glow
    float r=length(vA.xy);alpha=pow(max(0.,1.-r),2.2)*vA.z;base=vC*(1.+2.*smoothstep(.35,.0,r));unlit=2.;
  }else if(mat>20.5&&mat<21.5){ // mist puff particles
    float r=length(vA.xy),w=n3(vec3(vA.xy*1.6,vP.x*23.+vP.z*17.+uTime*.04));float m=(1.-smoothstep(0.,1.,r))*smoothstep(.3,.8,w+.4*(1.-r));alpha=m*m*vA.z*.17*smoothstep(.05,.22,dist);base=vec3(.82,.87,.87);unlit=1.;
  }
  if(alpha<.003)discard;
  float diff=max(0.,(dot(N,L)+wrapL)/(1.+wrapL));
  float back=trans*max(0.,dot(-N,L))*.8;
  vec3 H=normalize(L+V);
  float sp=pow(max(dot(N,H),0.),pw)*spec;
  float fres=pow(1.-max(dot(N,V),0.),5.);
  vec3 hemi=mix(vec3(.04,.04,.035),uAmb*.55+vec3(.04,.06,.05),N.y*.5+.5);
  vec3 col=base*(hemi+uKeyC*(diff+back)*shadow)+uKeyC*sp*shadow+fres*.05*uAmb*spec;
  if(mat>1.5&&mat<2.5||mat>17.5&&mat<18.5)col+=base*uAmb*.25*(.5+.5*N.y);
  if(uTorch>0.){vec3 Lt=normalize(uCam-vP);float att=uTorch/(1.+dist*dist*18.);vec3 tc=vec3(1.,.93,.82);
    col+=base*tc*(max(dot(N,Lt),0.)*.8+.2)*att*shadow+tc*pow(max(dot(N,normalize(Lt+V)),0.),pw)*spec*att*.6;}
  if(lens>.5)col=base*(.5+.5*uDay)+uKeyC*sp*.9+fres*.08;
  if(unlit>1.5)col=base;else if(unlit>.5)col=base*(.2+.8*uDay);
  col+=addC+emit*uKeyC;alpha=min(1.,alpha+addA);
  // humid air: a faint haze that thickens with distance inside the glass
  float hz=(1.-exp(-dist*uHaze))*.55;if(mat>20.5&&mat<21.5||mat>22.5&&mat<23.5)hz*=.15;col=mix(col,uAmb*.18+vec3(.01,.015,.014),hz);
  col=pow(max(col,vec3(0.)),vec3(.9))*mix(1.12,1.3,uDay);col=col/(1.+.18*col);
  gl_FragColor=vec4(col,alpha*uAlpha);
}`;

// ---------------------------------------------------------------- habitats
// A habitat is a glass box (x across, y up, z toward the viewer) with substrate, water,
// plants, wood and stone, and places a frog can be: leaf tops and undersides, branches,
// rocks, the glass, the ground, the water.
const G_ = (h,x,z)=>h.ground(x,z);
function makeGround(spec){
// spec: {base(x,z), mounds:[{x,z,r,h}], pools:[{x,z,r,deep}], rough}
return (x,z)=>{
let g=spec.base(x,z);
for(const m of spec.mounds||[]){const d=((x-m.x)**2+(z-m.z)**2)/(m.r*m.r);if(d<4)g+=m.h*Math.exp(-d*1.8);}
if(spec.rough)g+=spec.rough*(fbm3(x*40,z*40,1.3)-.5);
for(const p of spec.pools||[]){const d=Math.hypot(x-p.x,(z-p.z)/(p.sz||1))/p.r;if(d<1.25){const k=d<1?1-d*d:0;g=mix(g,p.level-p.deep*k-.002,ss(1.25,.9,d));}}
return g;};}
function normalAt(h,x,z){const e=.002,hx=h.ground(x+e,z)-h.ground(x-e,z),hz=h.ground(x,z+e)-h.ground(x,z-e);return norm([-hx,2*e,-hz]);}

// ---- plant helpers: they add leaves (with stems) to hab.leaves
function plantRosette(h,rnd,o,n,opt){ // leaves radiating from a crown
const y0=h.ground(o[0],o[1]);
for(let k=0;k<n;k++){
const ring=k/Math.max(1,n-1),yaw=(opt.yaw0||0)+k*2.39996+rnd()*.3;
const L={o:[o[0]+Math.sin(yaw)*.004,opt.float!=null?opt.float:y0+(opt.lift||0)*(1-ring*.6)+.004,o[1]+Math.cos(yaw)*.004],yaw,
pitch:mix(opt.p0??1.1,opt.p1??.5,ring)+rnd()*.15,droop:mix(opt.d0??.4,opt.d1??1.2,ring)+rnd()*.2,
len:mix(opt.l0,opt.l1,ring)*(.9+.2*rnd()),wid:mix(opt.w0,opt.w1,ring)*(.9+.2*rnd()),cup:opt.cup??.2,shape:opt.shape||'lance',kind:opt.kind??0,
col:opt.col||[.12,.36,.10],stem:opt.stem?{base:[o[0],y0,o[1]]}:null,twist:(rnd()-.5)*.6};
h.leaves.push(L);}
}
function plantStemmed(h,rnd,base,leaves,opt){ // each leaf on its own petiole rising from base
const y0=h.ground(base[0],base[1]);
for(const s of leaves){
const top=[base[0]+s.dx,y0+s.h,base[1]+s.dz];
const L={o:top,yaw:s.yaw,pitch:s.pitch,droop:s.droop,len:s.len,wid:s.wid,cup:s.cup??.25,shape:opt.shape||'heart',kind:opt.kind??1,
col:s.col||opt.col||[.10,.34,.09],stem:{base:[base[0]+s.dx*.15,y0,base[1]+s.dz*.15],rad:opt.stemR||.0028},twist:s.twist||0,hero:s.hero};
h.leaves.push(L);}
}
function fern(h,rnd,base,n,opt){ // fronds: a rachis with paired pinnae
const y0=h.ground(base[0],base[1]);
for(let k=0;k<n;k++){
const yaw=(opt.yaw0||0)+k*TAU/n+rnd()*.4,pitch=mix(1.2,.6,rnd()),droop=1.2+rnd()*.8,len=opt.len*(.75+.4*rnd());
const R={o:[base[0],y0+.003,base[1]],yaw,pitch,droop,len,wid:0,cup:0};
const pts=[];for(let i=0;i<=10;i++)pts.push(leafPoint(R,i/10,0));
h.fronds.push({pts,col:opt.col||[.14,.38,.10],len,yaw,pinna:opt.pinna||.032});
}
}
function addBranch(h,pts,rad,col,opt={}){h.branches.push({pts:spline(pts,6),rad,col:col||[.30,.22,.15],moss:opt.moss??.5});}
function addRock(h,c,r,sq,col,opt={}){h.rocks.push({c,r,sq:sq||[1,.6,1],col:col||[.36,.36,.33],moss:opt.moss??.4,seed:h.rocks.length*7+3});}

function wallRelief(h,x,y){
if(h.wall==='stone')return .03*fbm3(x*9,y*9,1)+.012*fbm3(x*30,y*30,2);
if(h.wall==='sandstone')return .01*Math.sin(y*80+fbm3(x*8,y*4,1)*6)+.012*fbm3(x*10,y*10,3);
return .012*Math.sin(x*37+y*11)*Math.sin(y*23-x*7)+.008*Math.sin(x*91+y*53);}
// decoration that frogs don't perch on: wall climbers, moss cushions, hanging roots, epiphytes, sprigs
function dress(h,rnd,o){
const D=h.decor;const wz=(x,y)=>-h.D/2+.014+wallRelief(h,x,y);
for(let c=0;c<(o.climb||0);c++){let x=mix(-h.W/2+.03,h.W/2-.03,(c+rnd())/o.climb),y=h.soil(x,-h.D/2+.03)-.004,k=0,dir=rnd()<.5?-1:1;
const top=h.H*mix(o.climbLo||.4,o.climbHi||.95,rnd());
while(y<top&&k<120){x+=(rnd()-.5)*.012+dir*.0025;if(Math.abs(x)>h.W/2-.02)dir=-dir;y+=.006+rnd()*.004;k++;
const sd=k%2?1:-1,len=(.009+rnd()*.008)*(o.climbSize||1);const z=wz(x,y)+.004;
D.leaves.push({o:[x+sd*.002,y,z],yaw:sd*(.5+rnd()*.6),pitch:.9+rnd()*.5,droop:1.0+rnd()*.6,len,wid:len*.85,cup:.3,shape:'round',kind:2,col:mul(o.climbCol||[.07,.23,.07],.75+.5*rnd())});
if(rnd()<.06)D.roots.push({pts:[[x,y,z],[x+(rnd()-.5)*.01,y-.01,z+.004]],rad:.0006,col:[.24,.18,.12]});}}
// moss cushions on the soil in moss patches, and on stone walls
for(let k=0;k<(o.cushions||0);k++){const q=h.mossPatches.length?h.mossPatches[k%h.mossPatches.length]:null;if(!q)break;
const a=rnd()*TAU,r=Math.sqrt(rnd())*q.r,x=q.x+Math.cos(a)*r,z=q.z+Math.sin(a)*r;if(h.inWater(x,z)||Math.abs(x)>h.W/2-.012||Math.abs(z)>h.D/2-.012)continue;
const rr=.006+rnd()*.012;D.cushions.push({c:[x,h.soil(x,z)-rr*.1,z],r:rr,sq:[1,.38+rnd()*.2,1],col:mul([.20,.40,.10],.7+.5*rnd())});}
// hanging roots / moss strands from the lid and branches
for(let k=0;k<(o.roots||0);k++){let top;if(h.branches.length&&rnd()<.6){const B=h.branches[Math.floor(rnd()*h.branches.length)];top=B.pts[Math.floor(rnd()*B.pts.length)].slice();}
else top=[mix(-h.W/2+.02,h.W/2-.02,rnd()),h.H-.01,mix(-h.D/2+.02,-.02,rnd())];
const len=mix(.05,.22,rnd())*(o.rootLen||1),pts=[];const ph=rnd()*9,moss=rnd()<(o.strandMoss||0);
for(let i=0;i<=8;i++){const t=i/8;pts.push([top[0]+Math.sin(ph+t*3)*.006*t,top[1]-len*t,top[2]+Math.cos(ph*1.3+t*2)*.006*t]);}
if(pts[8][1]<h.soil(pts[8][0],pts[8][2])+.01)continue;
D.roots.push({pts,rad:moss?.0022:.0009+rnd()*.0006,col:moss?[.30,.36,.22]:[.26,.19,.13],moss});}
// bromeliads: strap-leaf rosettes with a red heart
for(const b of o.brom||[]){const n=14;for(let k=0;k<n;k++){const ring=k/(n-1),yaw=k*2.39996+rnd()*.2;
const inner=1-ring,col=lerp3([.09,.30,.08],[.55,.08,.07],Math.pow(inner,1.6)*(b.red??1));
D.leaves.push({o:[b.x+Math.sin(yaw)*.002,b.y,b.z+Math.cos(yaw)*.002],yaw,pitch:mix(1.35,.55,ring),droop:mix(.3,1.5,ring),len:b.s*mix(.55,1,ring),wid:b.s*.2,cup:.6,shape:'strap',kind:3,col,twist:(rnd()-.5)*.4});}}
D.mush=[];for(let k=0;k<(o.mush||0);k++){let x,z;if(h.branches.length&&rnd()<.5){const B=h.branches[0],p=B.pts[Math.floor(rnd()*B.pts.length)];x=p[0]+(rnd()-.5)*.02;z=p[2]+B.rad*(.8+rnd()*.4);D.mush.push({x,z,y:p[1]-B.rad*.2+rnd()*B.rad*.6,s:.004+rnd()*.006,side:1});continue;}
x=mix(-h.W/2+.03,h.W/2-.03,rnd());z=mix(-h.D/2+.04,h.D/2-.03,rnd());const n=1+Math.floor(rnd()*3);for(let i=0;i<n;i++)D.mush.push({x:x+(rnd()-.5)*.012,z:z+(rnd()-.5)*.012,y:h.soil(x,z),s:.004+rnd()*.008});}
// small ferns and sprigs through the moss
for(let k=0;k<(o.sprigs||0);k++){const q=h.mossPatches[k%Math.max(1,h.mossPatches.length)];if(!q)break;const a=rnd()*TAU,r=Math.sqrt(rnd())*q.r;
const x=q.x+Math.cos(a)*r,z=q.z+Math.sin(a)*r;if(h.inWater(x,z)||Math.abs(x)>h.W/2-.02||Math.abs(z)>h.D/2-.02)continue;
fern(h,rnd,[x,z],3+Math.floor(rnd()*3),{len:.03+rnd()*.03,pinna:.010,col:mul([.14,.40,.10],.8+.4*rnd()),yaw0:rnd()*6});}
}
const HABITATS={
stream:{name:'Cloud-forest stream',W:.50,D:.34,H:.46,sub:'soil',wall:'cork',
amb:[.46,.60,.62],key:[1.0,.95,.85],haze:2.2,humTarget:[.7,1],
critters:{iso:6,snail:1,firefly:0},
decor:{climb:9,wallMoss:.25,cushions:40,roots:14,strandMoss:.3,sprigs:10,brom:[{x:.16,y:.19,z:-.125,s:.06},{x:-.2,y:.135,z:-.115,s:.045,red:.6}]},
build(h,rnd){
const pools=[{x:-.05,z:.07,r:.11,sz:.62,deep:.03,level:.042}];
h.ground=makeGround({base:(x,z)=>.035+.06*ss(.1,-.17,z)+.012*Math.sin(x*14+1)*ss(0,-.15,z),
mounds:[{x:.17,z:.02,r:.06,h:.018},{x:-.19,z:-.04,r:.05,h:.02}],pools,rough:.004});
h.pools=pools;
h.mossPatches=[{x:.16,z:.05,r:.08},{x:-.2,z:.0,r:.07},{x:.02,z:-.1,r:.1},{x:-.12,z:-.12,r:.07},{x:-.05,z:.15,r:.06},{x:.1,z:.13,r:.05},{x:-.18,z:.12,r:.05}];
addRock(h,[.06,.045,.075],.028,[1,.55,.8],[.30,.31,.28],{moss:.6});
addRock(h,[-.16,.045,.10],.022,[1.1,.5,.9],[.33,.32,.29],{moss:.5});
addRock(h,[.11,.06,.02],.03,[1,.6,1],[.28,.29,.27],{moss:.7});
// a big heart-leaf plant arching over the water: the glass frog's leaves
plantStemmed(h,rnd,[.0,-.05],[
{dx:-.03,dz:.03,h:.20,yaw:-.35,pitch:.25,droop:.9,len:.15,wid:.105,hero:1,twist:.15},
{dx:.02,dz:.02,h:.24,yaw:.45,pitch:.35,droop:1.1,len:.14,wid:.10,hero:1},
{dx:.0,dz:-.01,h:.29,yaw:.05,pitch:.45,droop:1.2,len:.13,wid:.09,hero:1},
{dx:-.05,dz:-.02,h:.15,yaw:-1.2,pitch:.15,droop:.8,len:.12,wid:.085},
{dx:.06,dz:-.03,h:.13,yaw:1.4,pitch:.2,droop:.9,len:.12,wid:.085}],{shape:'heart',kind:1,col:[.09,.33,.10]});
// lance leaves behind
plantRosette(h,rnd,[-.16,-.10],7,{l0:.10,l1:.15,w0:.035,w1:.045,p0:1.25,p1:.8,d0:.4,d1:1.3,col:[.11,.36,.10],kind:0,lift:.01});
plantRosette(h,rnd,[.18,-.11],6,{l0:.12,l1:.17,w0:.05,w1:.06,p0:1.3,p1:.9,d0:.5,d1:1.2,col:[.10,.30,.12],kind:4,shape:'lance',lift:.01});
fern(h,rnd,[.19,.06],7,{len:.13,col:[.13,.38,.10]});
fern(h,rnd,[-.21,.07],6,{len:.11,col:[.12,.34,.09],yaw0:1});
addBranch(h,[[-.25,.12,-.12],[-.12,.16,-.11],[.02,.12,-.13],[.16,.18,-.12],[.25,.24,-.13]],.008,[.28,.20,.14],{moss:.7});
h.eggs={leaf:0,u:.62,v:.15,n:18};
}},
grotto:{name:'Moss grotto',W:.44,D:.34,H:.40,sub:'soil',wall:'stone',
amb:[.40,.52,.56],key:[.85,.86,.80],haze:2.8,humTarget:[.75,1],
critters:{iso:9,snail:1},
decor:{climb:5,climbCol:[.08,.25,.06],climbLo:.3,climbHi:.8,cushions:70,wallMoss:.38,roots:10,strandMoss:.7,sprigs:14},
build(h,rnd){
const pools=[{x:.04,z:.075,r:.085,sz:.75,deep:.035,level:.036}];
h.ground=makeGround({base:(x,z)=>.03+.05*ss(.05,-.17,z),mounds:[{x:-.15,z:.05,r:.05,h:.015}],pools,rough:.006});
h.pools=pools;
h.mossPatches=[{x:-.14,z:.05,r:.09},{x:.15,z:-.02,r:.08},{x:-.05,z:-.08,r:.1},{x:.18,z:.11,r:.05}];
// stacked mossy stones: the back is a stone wall, and boulders in front of it
addRock(h,[-.09,.05,.02],.06,[1,.55,.85],[.30,.30,.28],{moss:.85});
addRock(h,[.13,.06,-.06],.07,[1,.7,.8],[.28,.28,.27],{moss:.8});
addRock(h,[-.17,.11,-.10],.065,[1,.9,.7],[.32,.31,.30],{moss:.75});
addRock(h,[.04,.13,-.12],.06,[1.2,.8,.6],[.30,.30,.30],{moss:.8});
addRock(h,[.16,.035,.10],.025,[1,.5,1],[.33,.33,.31],{moss:.6});
addRock(h,[-.05,.04,.12],.02,[1,.5,1],[.32,.32,.3],{moss:.4});
fern(h,rnd,[-.19,-.02],6,{len:.09,col:[.12,.32,.09]});
fern(h,rnd,[.19,.02],5,{len:.08,col:[.14,.36,.09],yaw0:.5});
plantRosette(h,rnd,[.08,-.13],5,{l0:.06,l1:.09,w0:.045,w1:.055,p0:1.0,p1:.5,d0:.5,d1:1.2,col:[.08,.26,.09],shape:'round',kind:2,lift:.06});
addBranch(h,[[-.22,.20,-.13],[-.1,.24,-.12],[.05,.21,-.15],[.22,.27,-.14]],.007,[.25,.19,.13],{moss:.9});
}},
dune:{name:'Fog dune',W:.44,D:.30,H:.30,sub:'sand',wall:'sandstone',
amb:[.62,.58,.52],key:[1.0,.92,.80],haze:1.2,humTarget:[.3,.7],
critters:{beetle:2},
decor:{roots:4,rootLen:.5},
build(h,rnd){
h.ground=makeGround({base:(x,z)=>.04+.035*ss(.08,-.15,z)+.008*Math.sin(x*22+z*9)+.004*Math.sin(x*61-z*37),
mounds:[{x:-.1,z:-.02,r:.09,h:.03},{x:.12,z:.03,r:.08,h:.02}],rough:.003});
h.pools=[];h.mossPatches=[];
addRock(h,[.14,.06,-.06],.04,[1.3,.6,.9],[.62,.48,.36],{moss:0});
addRock(h,[-.17,.05,.07],.022,[1,.6,1],[.58,.46,.36],{moss:0});
addRock(h,[.03,.05,.1],.014,[1,.6,1],[.5,.42,.35],{moss:0});
h.succ=[{x:-.15,z:-.08,r:.035,kind:'rosette',col:[.42,.56,.52]},{x:.16,z:.07,r:.02,kind:'rosette',col:[.50,.58,.46]},
{x:.06,z:-.1,r:.012,kind:'pebble',col:[.60,.56,.48]},{x:.08,z:-.09,r:.011,kind:'pebble',col:[.58,.52,.50]},{x:.075,z:-.11,r:.01,kind:'pebble',col:[.62,.55,.48]},
{x:-.04,z:.11,r:.018,kind:'rosette',col:[.40,.52,.40]}];
addBranch(h,[[-.21,.05,-.03],[-.12,.09,-.06],[-.05,.07,-.1],[.04,.12,-.12]],.0045,[.42,.36,.30],{moss:0});
addBranch(h,[[.2,.06,.0],[.15,.11,-.03],[.1,.16,-.02]],.003,[.45,.38,.30],{moss:0});
}},
lagoon:{name:'Rainforest pond',W:.52,D:.36,H:.44,sub:'soil',wall:'cork',
amb:[.44,.58,.60],key:[1.0,.95,.85],haze:2.0,humTarget:[.65,1],
critters:{iso:5,snail:2,firefly:7,tadpoles:1},
decor:{climb:10,wallMoss:.3,cushions:36,roots:12,strandMoss:.2,sprigs:8,brom:[{x:-.19,y:.20,z:-.12,s:.06},{x:.2,y:.26,z:-.125,s:.05,red:.5},{x:.03,y:.30,z:-.13,s:.045}]},
build(h,rnd){
const pools=[{x:.02,z:.06,r:.15,sz:.6,deep:.035,level:.04}];
h.ground=makeGround({base:(x,z)=>.035+.055*ss(.08,-.17,z),mounds:[{x:-.2,z:-.02,r:.06,h:.02},{x:.21,z:.0,r:.05,h:.015}],pools,rough:.004});
h.pools=pools;
h.mossPatches=[{x:-.2,z:.08,r:.07},{x:.2,z:.1,r:.06},{x:-.08,z:-.11,r:.08},{x:.12,z:-.1,r:.07}];
addRock(h,[-.13,.045,.11],.02,[1.2,.5,.9],[.30,.30,.28],{moss:.6});
addRock(h,[.17,.045,.12],.024,[1,.55,.9],[.31,.30,.28],{moss:.5});
// broad leaves reaching out over the water: where the eggs go and where red-eyes sleep
plantStemmed(h,rnd,[-.1,-.06],[
{dx:.02,dz:.04,h:.22,yaw:.25,pitch:.2,droop:.9,len:.16,wid:.10,hero:1,twist:-.1},
{dx:-.03,dz:.02,h:.16,yaw:-.5,pitch:.25,droop:.9,len:.14,wid:.09,hero:1},
{dx:.0,dz:-.02,h:.28,yaw:.6,pitch:.35,droop:1.1,len:.14,wid:.09,hero:1}],{shape:'heart',kind:1,col:[.10,.33,.10]});
plantStemmed(h,rnd,[.12,-.07],[
{dx:-.02,dz:.04,h:.19,yaw:-.3,pitch:.2,droop:.8,len:.15,wid:.095,hero:1},
{dx:.03,dz:.0,h:.25,yaw:.3,pitch:.3,droop:1.0,len:.14,wid:.09,hero:1},
{dx:.04,dz:-.02,h:.13,yaw:1.2,pitch:.2,droop:.9,len:.12,wid:.08}],{shape:'lance',kind:0,col:[.09,.30,.10]});
// reeds at the water's edge
for(const [x,z] of [[-.17,.13],[.2,.06],[.09,.14]])plantRosette(h,rnd,[x,z],7,{l0:.12,l1:.18,w0:.010,w1:.013,p0:1.45,p1:1.15,d0:.2,d1:.9,col:[.20,.38,.12],shape:'strap',kind:3,cup:.3});
fern(h,rnd,[-.22,.03],6,{len:.11,col:[.12,.34,.09]});
plantRosette(h,rnd,[.22,-.12],6,{l0:.10,l1:.14,w0:.05,w1:.06,p0:1.2,p1:.8,d0:.5,d1:1.2,col:[.10,.30,.12],kind:4,lift:.01});
addBranch(h,[[-.26,.27,-.10],[-.14,.24,-.06],[-.02,.30,-.08],[.12,.27,-.05],[.26,.33,-.10]],.0075,[.28,.20,.14],{moss:.6});
h.eggs={leaf:0,u:.70,v:-.1,n:30,clutch:1};
}},
litter:{name:'Leaf-litter floor',W:.50,D:.38,H:.30,sub:'soil',wall:'cork',litter:9,
amb:[.42,.46,.44],key:[.95,.88,.74],haze:1.6,humTarget:[.6,.95],
critters:{iso:14,firefly:4},
decor:{climb:4,climbLo:.3,climbHi:.7,climbCol:[.10,.22,.07],cushions:18,roots:8,rootLen:.7,sprigs:6,mush:11},
build(h,rnd){
h.ground=makeGround({base:(x,z)=>.04+.04*ss(.1,-.18,z)+.006*Math.sin(x*18+z*7),mounds:[{x:-.12,z:.02,r:.07,h:.018},{x:.15,z:-.05,r:.08,h:.02}],rough:.005});
h.pools=[];h.mossPatches=[{x:-.18,z:-.1,r:.06},{x:.18,z:.1,r:.05}];
// a fallen log across the back, and a stump
addBranch(h,[[-.27,.065,-.09],[-.12,.07,-.11],[.04,.075,-.08],[.2,.08,-.12],[.27,.085,-.12]],.028,[.30,.22,.15],{moss:.7});
addBranch(h,[[.17,.04,.08],[.17,.08,.08],[.165,.10,.085]],.02,[.32,.24,.16],{moss:.4});
addRock(h,[-.17,.045,.1],.02,[1,.5,1],[.32,.30,.27],{moss:.5});
fern(h,rnd,[-.21,-.12],7,{len:.12,col:[.12,.32,.09]});
fern(h,rnd,[.2,-.13],6,{len:.10,col:[.11,.30,.08],yaw0:.4});
plantRosette(h,rnd,[.03,-.14],5,{l0:.08,l1:.11,w0:.04,w1:.05,p0:1.2,p1:.7,d0:.5,d1:1.1,col:[.09,.26,.09],kind:4,lift:.01});
}},
chaco:{name:'Chaco branches',W:.44,D:.30,H:.50,sub:'soil',wall:'cork',litter:2,
amb:[.62,.54,.44],key:[1.22,.98,.72],haze:1.0,humTarget:[.3,.65],
critters:{beetle:2,firefly:3},
decor:{climb:5,climbLo:.15,climbHi:.7,climbCol:[.16,.24,.09],roots:4,rootLen:.6,cushions:10,sprigs:6,brom:[{x:.15,y:.30,z:-.1,s:.05,red:.4},{x:-.18,y:.18,z:-.11,s:.04,red:.2}]},
build(h,rnd){
h.ground=makeGround({base:(x,z)=>.035+.03*ss(.1,-.15,z)+.006*Math.sin(x*15),mounds:[{x:.1,z:.04,r:.07,h:.015}],rough:.004});
h.pools=[];h.mossPatches=[];
// bare branches crossing the tank at different heights: highways for a frog that walks
addBranch(h,[[-.22,.10,-.08],[-.10,.16,-.04],[.02,.22,-.07],[.12,.30,-.03],[.22,.36,-.08]],.0075,[.46,.38,.30],{moss:.1});
addBranch(h,[[.21,.12,.05],[.10,.17,.02],[-.02,.20,.04],[-.12,.27,.0],[-.21,.32,.03]],.006,[.44,.36,.28],{moss:.1});
addBranch(h,[[-.20,.40,-.06],[-.05,.38,-.02],[.08,.42,-.05],[.20,.40,-.02]],.005,[.48,.40,.32],{moss:0});
addBranch(h,[[.0,.03,-.11],[.01,.15,-.1],[.03,.28,-.11],[.02,.42,-.12]],.009,[.42,.34,.26],{moss:.15});
addRock(h,[-.12,.045,.08],.03,[1.2,.55,.9],[.52,.44,.36],{moss:0});
h.succ=[{x:.16,z:.09,r:.025,kind:'rosette',col:[.40,.50,.38]},{x:-.18,z:-.05,r:.02,kind:'rosette',col:[.44,.52,.40]}];
plantStemmed(h,rnd,[-.15,-.09],[
{dx:-.01,dz:0,h:.16,yaw:.5,pitch:.35,droop:.6,len:0.128,wid:0.102,col:[.20,.32,.12],hero:1},
{dx:.02,dz:.01,h:.11,yaw:1.6,pitch:.25,droop:.5,len:0.112,wid:0.093,col:[.22,.34,.13]},
{dx:-.02,dz:.02,h:.21,yaw:-.6,pitch:.4,droop:.7,len:0.135,wid:0.105,col:[.18,.30,.11],hero:1},
{dx:.0,dz:-.01,h:.07,yaw:2.6,pitch:.2,droop:.4,len:0.098,wid:0.085,col:[.24,.34,.14]}],{shape:'heart',kind:1,stemR:.0026});
plantStemmed(h,rnd,[.17,-.06],[
{dx:0,dz:0,h:.13,yaw:-.9,pitch:.3,droop:.6,len:0.105,wid:0.085,col:[.22,.33,.13]},
{dx:.01,dz:.01,h:.19,yaw:-2.1,pitch:.35,droop:.7,len:0.120,wid:0.095,col:[.20,.31,.12],hero:1}],{shape:'heart',kind:1,stemR:.0024});
fern(h,rnd,[-.03,.1],5,{len:.09,col:[.30,.40,.16]});
for(const [x,z,c] of [[-.12,.02,[.42,.36,.20]],[.2,.12,[.38,.34,.18]],[.15,-.1,[.30,.38,.18]],[-.2,.1,[.36,.40,.20]],[.05,.11,[.40,.42,.22]],[-.06,-.12,[.32,.38,.18]]])plantRosette(h,rnd,[x,z],7,{l0:.08,l1:.14,w0:.008,w1:.011,p0:1.4,p1:1.0,d0:.3,d1:1.2,col:c,shape:'strap',kind:3});
}},
blackwater:{name:'Blackwater pool',W:.54,D:.36,H:.36,sub:'soil',wall:'cork',litter:3,
amb:[.46,.50,.46],key:[1.05,.94,.78],haze:1.6,humTarget:[.6,1],water:'tea',
critters:{snail:2,iso:3,tadpoles:0},
decor:{climb:6,climbLo:.4,climbHi:.95,wallMoss:.25,cushions:14,roots:16,rootLen:1.4,strandMoss:.3,sprigs:4},
build(h,rnd){
// most of the floor is a deep, tea-dark pool; a mossy bank at the back
const pools=[{x:.0,z:.03,r:.21,sz:.62,deep:.075,level:.075}];
h.ground=makeGround({base:(x,z)=>.05+.06*ss(-.02,-.16,z),mounds:[{x:-.2,z:-.12,r:.06,h:.02}],pools,rough:.004});
h.pools=pools;
h.mossPatches=[{x:-.18,z:-.13,r:.07},{x:.17,z:-.13,r:.06},{x:.0,z:-.15,r:.06}];
// a sunken root tangle and driftwood
addBranch(h,[[-.24,.13,-.12],[-.14,.08,-.06],[-.06,.035,.02],[.02,.02,.08]],.009,[.24,.18,.12],{moss:.3});
addBranch(h,[[.25,.16,-.10],[.16,.10,-.02],[.10,.05,.04]],.007,[.26,.19,.13],{moss:.3});
addBranch(h,[[-.04,.02,.10],[.06,.025,.12],[.15,.02,.10]],.005,[.22,.16,.11],{moss:0});
addRock(h,[.13,.02,.07],.022,[1.2,.5,1],[.26,.24,.20],{moss:.2});
addRock(h,[-.16,.02,.09],.018,[1,.5,1.1],[.27,.25,.21],{moss:.2});
// floating plants on the surface and broad leaves leaning over it
for(const [x,z] of [[-.12,.11],[.06,.02],[.16,.12],[-.03,.15]])plantRosette(h,rnd,[x,z],6,{l0:.018,l1:.024,w0:.014,w1:.017,p0:.2,p1:.05,d0:.1,d1:.2,col:[.30,.48,.20],kind:0,float:pools[0].level+.0015,shape:'heart',cup:.5});
plantStemmed(h,rnd,[-.17,-.12],[
{dx:.02,dz:.04,h:.20,yaw:.35,pitch:.15,droop:.8,len:.15,wid:.10,hero:1},
{dx:-.02,dz:.01,h:.26,yaw:-.3,pitch:.3,droop:1.0,len:.14,wid:.09}],{shape:'heart',kind:1,col:[.10,.30,.10]});
plantStemmed(h,rnd,[.18,-.13],[
{dx:-.02,dz:.04,h:.17,yaw:-.4,pitch:.2,droop:.9,len:.13,wid:.085,hero:1},
{dx:.01,dz:.0,h:.24,yaw:.4,pitch:.3,droop:1.0,len:.12,wid:.08}],{shape:'lance',kind:0,col:[.11,.31,.10]});
for(const [x,z] of [[-.23,-.02],[.23,-.03],[.08,-.15]])plantRosette(h,rnd,[x,z],7,{l0:.11,l1:.16,w0:.009,w1:.012,p0:1.45,p1:1.1,d0:.2,d1:.9,col:[.20,.36,.12],shape:'strap',kind:3,cup:.3});
fern(h,rnd,[-.06,-.15],5,{len:.10,col:[.12,.32,.09]});
}},
canopy:{name:'Canopy column',W:.36,D:.36,H:.78,sub:'soil',wall:'cork',
amb:[.46,.58,.60],key:[1.0,.96,.88],haze:1.8,humTarget:[.6,1],
critters:{iso:4,snail:1,firefly:9},
decor:{climb:8,climbHi:.98,wallMoss:.2,cushions:30,roots:18,rootLen:1.6,strandMoss:.4,sprigs:8,brom:[{x:-.10,y:.21,z:-.075,s:.055},{x:.06,y:.53,z:-.055,s:.05,red:.8},{x:-.15,y:.47,z:.06,s:.04}]},
build(h,rnd){
const pools=[{x:.06,z:.07,r:.08,sz:.9,deep:.03,level:.042}];
h.ground=makeGround({base:(x,z)=>.035+.05*ss(.1,-.16,z),mounds:[{x:-.12,z:.06,r:.05,h:.015}],pools,rough:.004});
h.pools=pools;h.mossPatches=[{x:-.12,z:.06,r:.07},{x:-.05,z:-.1,r:.08}];
addRock(h,[-.06,.045,.1],.02,[1,.6,1],[.32,.32,.3],{moss:.6});
// a climbing branch from the floor to the top corner, and a cross branch
addBranch(h,[[-.14,.03,-.12],[-.10,.20,-.08],[-.04,.38,-.10],[.06,.52,-.06],[.12,.66,-.12]],.011,[.30,.22,.15],{moss:.6});
addBranch(h,[[-.17,.46,.06],[-.05,.48,0],[.08,.45,.04],[.17,.50,-.02]],.006,[.32,.24,.16],{moss:.5});
// high leaves to launch from, low broad leaves to land on
const hi=[[.10,.66,-.10],[-.04,.40,-.09]];
for(const [x,y,z] of hi){for(let k=0;k<4;k++){const yaw=k*1.6+x*9;h.leaves.push({o:[x,y,z],yaw,pitch:.35,droop:.9,len:.12,wid:.075,cup:.25,shape:'heart',kind:1,col:[.10,.34,.10],stem:null,hero:y>.6?2:1});}}
plantStemmed(h,rnd,[.0,-.06],[
{dx:-.05,dz:.04,h:.14,yaw:-.6,pitch:.2,droop:.8,len:.15,wid:.10,hero:1},
{dx:.05,dz:.03,h:.18,yaw:.7,pitch:.3,droop:1.0,len:.14,wid:.10,hero:1},
{dx:.0,dz:-.02,h:.22,yaw:.1,pitch:.4,droop:1.1,len:.13,wid:.09}],{shape:'heart',kind:1,col:[.09,.31,.10]});
plantRosette(h,rnd,[.13,-.12],6,{l0:.12,l1:.18,w0:.03,w1:.04,p0:1.3,p1:.9,d0:.4,d1:1.1,col:[.12,.38,.10],lift:.01});
fern(h,rnd,[-.13,.08],6,{len:.12});
}}
};

function createHabitatInstance(id,seed){
const T=HABITATS[id];const rnd=rngFrom(seed||7);
const h={critters:T.critters||{},id,name:T.name,W:T.W,D:T.D,H:T.H,sub:T.sub,wall:T.wall,litter:T.litter||1,amb:T.amb,key:T.key,haze:T.haze,humTarget:T.humTarget,
leaves:[],branches:[],rocks:[],fronds:[],pools:[],mossPatches:[],succ:[],eggs:null,ground:()=>.03,decor:{leaves:[],cushions:[],roots:[]}};
T.build(h,rnd);h.soil=h.ground;h.inWater=(x,z)=>h.pools.find(p=>Math.hypot(x-p.x,(z-p.z)/(p.sz||1))<p.r*.92)||null;
for(const L of h.leaves){L.live=L.len>.07;L.bend=0;L.bv=0;}
h.wallMoss=(T.decor&&T.decor.wallMoss)||0;if(T.decor)dress(h,rngFrom((seed||7)+101),T.decor);h.broms=(T.decor&&T.decor.brom)||[];
// rocks lift the walkable ground
const g0=h.ground;
h.ground=(x,z)=>{let g=g0(x,z);for(const r of h.rocks){const dx=(x-r.c[0])/(r.r*r.sq[0]),dz=(z-r.c[2])/(r.r*r.sq[2]),d=dx*dx+dz*dz;if(d<1)g=Math.max(g,r.c[1]+r.r*r.sq[1]*Math.sqrt(1-d));}return g;};
h.soil=g0;
h.normalAt=(x,z)=>normalAt(h,x,z);
h.inWater=(x,z)=>h.pools.find(p=>Math.hypot(x-p.x,(z-p.z)/(p.sz||1))<p.r*.92)||null;
// perches
h.perch=(rnd,kind,filter)=>samplePerch(h,rnd,kind,filter);
return h;}

// frames for perches: p = contact point, n = side the frog's back faces, t = a forward hint
function samplePerch(h,rnd,kind,filter){
for(let tries=0;tries<60;tries++){
let P=null;
if(kind==='leafTop'||kind==='leafUnder'){
const cands=h.leaves.map((L,i)=>i).filter(i=>(h.leaves[i].len>.07)&&(!filter||filter(h.leaves[i],i)));if(!cands.length)return null;
const li=cands[Math.floor(rnd()*cands.length)];P={kind,leaf:li,u:mix(.35,.8,rnd()),v:mix(-.4,.4,rnd())};
}else if(kind==='brom'){if(!h.broms||!h.broms.length)return null;P={kind,brom:Math.floor(rnd()*h.broms.length)};}
else if(kind==='branch'){if(!h.branches.length)return null;const bi=Math.floor(rnd()*h.branches.length);P={kind,branch:bi,t:mix(.1,.9,rnd())};}
else if(kind==='rock'){if(!h.rocks.length)return null;const ri=Math.floor(rnd()*h.rocks.length);P={kind,rock:ri,a:rnd()*TAU,e:mix(.55,1,rnd())};}
else if(kind==='glass'){const face=rnd()<.6?'front':(rnd()<.5?'left':'right');P={kind,face,s:mix(-.35,.35,rnd()),y:mix(.15,.85,rnd())*h.H};}
else if(kind==='pond'){if(!h.pools.length)return null;const pl=h.pools[Math.floor(rnd()*h.pools.length)],a=rnd()*TAU,r=Math.sqrt(rnd())*pl.r*.7;P={kind,pool:h.pools.indexOf(pl),x:pl.x+Math.cos(a)*r,z:pl.z+Math.sin(a)*r*(pl.sz||1)};}
else if(kind==='water'){if(!h.pools.length)return null;const pl=h.pools[Math.floor(rnd()*h.pools.length)],a=rnd()*TAU,r=Math.sqrt(rnd())*pl.r*.6;P={kind,pool:h.pools.indexOf(pl),x:pl.x+Math.cos(a)*r,z:pl.z+Math.sin(a)*r*(pl.sz||1)};}
else{const x=mix(-h.W/2+.04,h.W/2-.04,rnd()),z=mix(-h.D/2+.05,h.D/2-.04,rnd());if(h.inWater(x,z))continue;P={kind:'ground',x,z};}
const f=perchFrame(h,P);if(!f)continue;
if(filter&&kind!=='leafTop'&&kind!=='leafUnder'&&!filter(f,P))continue;
P.frame=f;return P;}
return null;}
function perchFrame(h,P){
if(P.kind==='leafTop'||P.kind==='leafUnder'){const L=h.leaves[P.leaf],f=leafFrame(L,P.u,P.v);
const under=P.kind==='leafUnder';
return {p:f.p,n:under?mul(f.n,-1):f.n,t:mul(f.t,-1),leaf:L};}
if(P.kind==='brom'){const b=h.broms[P.brom];return {p:[b.x,b.y+.006,b.z],n:[0,1,0],t:[0,0,1]};}
if(P.kind==='branch'){const B=h.branches[P.branch],n=B.pts.length,fi=P.t*(n-1),i=Math.min(n-2,Math.floor(fi)),k=fi-i;
const c=lerp3(B.pts[i],B.pts[i+1],k),ax=norm(sub(B.pts[i+1],B.pts[i]));const ref=Math.abs(ax[1])>.8?norm([c[0]*.3,0,1]):[0,1,0];let up=norm(sub(ref,mul(ax,dot(ref,ax))));
return {p:madd(c,up,B.rad),n:up,t:ax.slice()};}
if(P.kind==='rock'){const R=h.rocks[P.rock],e=P.e,d=[Math.cos(P.a)*Math.sqrt(1-e*e),e,Math.sin(P.a)*Math.sqrt(1-e*e)];
const p=[R.c[0]+d[0]*R.r*R.sq[0],R.c[1]+d[1]*R.r*R.sq[1],R.c[2]+d[2]*R.r*R.sq[2]];
const n=norm([d[0]/R.sq[0],d[1]/R.sq[1],d[2]/R.sq[2]]);if(n[1]<.35)return null;
return {p,n,t:norm(cross(n,[1,0,0]))};}
if(P.kind==='glass'){const W=h.W,D=h.D,e=.001;
if(P.face==='front')return {p:[P.s*W,P.y,D/2-e],n:[0,0,-1],t:[0,1,0]};
if(P.face==='left')return {p:[-W/2+e,P.y,P.s*D*.8],n:[1,0,0],t:[0,1,0]};
return {p:[W/2-e,P.y,P.s*D*.8],n:[-1,0,0],t:[0,1,0]};}
if(P.kind==='water'){const pl=h.pools[P.pool];return {p:[P.x,pl.level,P.z],n:[0,1,0],t:[1,0,0],water:pl};}
if(P.kind==='pond'){const pl=h.pools[P.pool];return {p:[P.x,h.soil(P.x,P.z)+.001,P.z],n:normalAt({ground:h.soil},P.x,P.z),t:[1,0,0],water:pl,under:1};}
const y=h.ground(P.x,P.z);return {p:[P.x,y,P.z],n:h.normalAt(P.x,P.z),t:[0,0,1]};}

// ---------------------------------------------------------------- static scene meshes
function boxMesh(B,c,s,col,mat){ // axis box, flat normals
const [x,y,z]=c,[a,b,d]=s;
const F=[[[1,0,0],[0,1,0],[0,0,1]],[[-1,0,0],[0,1,0],[0,0,-1]],[[0,1,0],[0,0,1],[1,0,0]],[[0,-1,0],[0,0,-1],[1,0,0]],[[0,0,1],[1,0,0],[0,1,0]],[[0,0,-1],[-1,0,0],[0,1,0]]];
for(const [n,u,v] of F){const h=[a*n[0],b*n[1],d*n[2]],cu=[a*u[0],b*u[1],d*u[2]],cv=[a*v[0],b*v[1],d*v[2]];const o=add([x,y,z],h);
const i0=B.v(add(add(o,mul(cu,-1)),mul(cv,-1)),col,[0,0,0,mat],n),i1=B.v(add(add(o,cu),mul(cv,-1)),col,[0,0,0,mat],n),i2=B.v(add(add(o,cu),cv),col,[0,0,0,mat],n),i3=B.v(add(add(o,mul(cu,-1)),cv),col,[0,0,0,mat],n);
B.quad(i0,i1,i2,i3);}}
function leafMesh(B,L,nu,nv){
grid(B,nu,nv,(i,j)=>{const u=i/nu,v=j/nv*2-1;const p=leafPoint(L,u,v);
const c=lerp3(L.col,mul(L.col,1.25),u*.5);return {p,c,a:[u,v,L.kind||0,1]};});
}
function buildScene(h,lite){
const B=Builder(60000),rnd=rngFrom(911);
const W=h.W,D=h.D,G=h.ground;
const moss=(x,z)=>{let m=0;for(const q of h.mossPatches){const d=Math.hypot(x-q.x,z-q.z)/q.r;m=Math.max(m,Math.exp(-d*d*1.6));}return m;};
// substrate
const nx=lite?44:96,nz=lite?32:72,sx=W-.004,sz=D-.004;
grid(B,nx,nz,(i,j)=>{const x=-sx/2+sx*i/nx,z=-sz/2+sz*j/nz,y=h.soil(x,z);
if(h.sub==='sand'){const c=[.74,.62,.46];return {p:[x,y,z],c:mul(c,.9+.15*vnoise(x*30,z*30,1)),a:[0,0,0,12]};}
let ao=.7+.3*smooth((z+.15)/.3);for(const r of h.rocks){const d=Math.hypot((x-r.c[0])/r.sq[0],(z-r.c[2])/r.sq[2])/r.r;ao*=1-.55*Math.exp(-Math.max(0,d-.85)*4);}
const m=moss(x,z);
const wet=h.inWater(x,z);if(wet){const g=vnoise(x*400,z*400,2),g2=vnoise(x*90,z*90,5);return {p:[x,y,z],c:mul([.30,.27,.20],.55+.5*g*g2+.2*g2),a:[0,0,0,13]};}
const soil=[.15*ao,.10*ao,.07*ao],mc=[.21*ao,.42*ao,.12*ao];
return {p:[x,y,z],c:lerp3(soil,mc,smooth((m-.2)/.4)),a:[m,0,0,13]};});
// the substrate's cut face against the front glass: layers you can see through the glass
{const n=lite?40:90;
grid(B,n,6,(i,j)=>{const x=-sx/2+sx*i/n,top=h.soil(x,D/2-.003),y=top*j/6;const band=vnoise(x*60,y*200,3);
const c=h.sub==='sand'?mul([.70,.58,.42],.75+.3*band):lerp3([.10,.07,.05],[.20,.15,.10],band*(j<2?.3:1));
return {p:[x,y,D/2-.002],c,a:[0,0,0,h.sub==='sand'?12:13]};});}
// back wall
{const n=lite?24:60,m=lite?24:56;
grid(B,n,m,(i,j)=>{const x=-W/2+.002+(W-.004)*i/n,y=.01+(h.H-.02)*j/m;
const relief=wallRelief(h,x,y);
const z=-D/2+.014+relief;
if(h.wall==='cork')return {p:[x,y,z],c:[.27,.18,.11],a:[x*4,y*2,z*4,9]};
if(h.wall==='sandstone')return {p:[x,y,z],c:[.62,.48,.34],a:[x*3,y*3,z*3,8]};
return {p:[x,y,z],c:[.27,.28,.27],a:[x*3,y*3,z*3,8]};});}
// moss growing on the wall: a thin second skin where the wall stays damp
if(h.wallMoss>0){const n=lite?24:70,m=lite?24:64,i0=B.count(),mk=[];
for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){const x=-W/2+.003+(W-.006)*i/n,y=.01+(h.H-.02)*j/m;
const k=fbm3(x*7+3,y*7,4)*.75+fbm3(x*25,y*25,5)*.35+(.25-y/h.H*.35)+h.wallMoss*.6-.62;const md=smooth(k/.12);mk.push(md);
B.v([x,y,-D/2+.014+wallRelief(h,x,y)+.0015+.005*md*fbm3(x*60,y*60,6)],mul([.20,.38,.10],.6+.5*fbm3(x*40,y*40,7)),[x,y,0,6]);}
const ii=B.ni;for(let j=0;j<m;j++)for(let i=0;i<n;i++){const a=j*(n+1)+i,b=a+1,c=a+n+1,d=c+1;if(mk[a]>.05&&mk[b]>.05&&mk[c]>.05&&mk[d]>.05)B.quad(i0+a,i0+b,i0+d,i0+c);}
B.normals(i0,ii);}
// rocks
for(const r of h.rocks){const nu=lite?12:26,nv=lite?8:16;const s=r.seed;
grid(B,nu,nv,(i,j)=>{const th=i/nu*TAU,ph=j/nv*PI;let d=[Math.sin(ph)*Math.cos(th),Math.cos(ph),Math.sin(ph)*Math.sin(th)];
const k=1+.22*(fbm3(d[0]*1.6+s,d[1]*1.6,d[2]*1.6)-.5)+.08*(vnoise(d[0]*5+s,d[1]*5,d[2]*5)-.5);
const p=[r.c[0]+d[0]*r.r*r.sq[0]*k,r.c[1]+d[1]*r.r*r.sq[1]*k,r.c[2]+d[2]*r.r*r.sq[2]*k];
return {p,c:mul(r.col,.45+.55*smooth((d[1]+.7)/1.3)),a:[d[0]+s,d[1],d[2],8]};},true);
if(r.moss>0){ // a moss cap: a slightly bigger shell over the top that hugs the stone
grid(B,nu,nv/2,(i,j)=>{const th=i/nu*TAU,ph=j/nv*PI*r.moss*.95*(.75+.5*vnoise(Math.cos(th)*2+s,Math.sin(th)*2,s));let d=[Math.sin(ph)*Math.cos(th),Math.cos(ph),Math.sin(ph)*Math.sin(th)];
const k=1+.22*(fbm3(d[0]*1.6+s,d[1]*1.6,d[2]*1.6)-.5)+.08*(vnoise(d[0]*5+s,d[1]*5,d[2]*5)-.5)+.012+.018*vnoise(d[0]*9,d[1]*9+s,d[2]*9);
const edge=j===nv/2?-.025:0;
const p=[r.c[0]+d[0]*r.r*r.sq[0]*(k+edge),r.c[1]+d[1]*r.r*r.sq[1]*(k+edge),r.c[2]+d[2]*r.r*r.sq[2]*(k+edge)];
return {p,c:[.15,.32,.08],a:[d[0]+s,d[1],d[2],6]};},true);}}
// pools: pebble banks
for(const p of h.pools){const n=lite?10:24;for(let k=0;k<n;k++){if(rnd()<.3)continue;const a=k/n*TAU+rnd()*.25,rr=p.r*(.95+rnd()*.3);const x=p.x+Math.cos(a)*rr,z=p.z+Math.sin(a)*rr*(p.sz||1);
const r=.003+Math.pow(rnd(),2)*.012;sphere(B,[x,h.soil(x,z)-r*.15,z],r,mul([.30+rnd()*.1,.29+rnd()*.08,.26],.6+.4*rnd()),8,lite?6:10,lite?4:6,[1,.45+rnd()*.2,.8+rnd()*.4]);}}
for(const p of h.pools){const n=lite?6:22;for(let k=0;k<n;k++){const a=rnd()*TAU,rr=p.r*Math.sqrt(rnd())*.85;const x=p.x+Math.cos(a)*rr,z=p.z+Math.sin(a)*rr*(p.sz||1);
const r=.003+rnd()*.006;sphere(B,[x,h.soil(x,z)+r*.1,z],r,mul([.36,.33,.28],.7+.5*rnd()),8,lite?5:8,lite?3:5,[1,.5,1]);}}
// branches
for(const br of h.branches){tube(B,br.pts,br.pts.map((_,k)=>br.rad*(1-.35*k/br.pts.length)),lite?7:12,br.col,9,(t,a)=>[t*br.pts.length*.2,a,br.moss,9]);}
// stems
for(const L of h.leaves){if(!L.stem)continue;const top=L.o,b=L.stem.base,mid=[mix(b[0],top[0],.35),mix(b[1],top[1],.7),mix(b[2],top[2],.35)];
tube(B,spline([b,mid,top],5),(t)=>mix(L.stem.rad||.0024,(L.stem.rad||.0024)*.6,t),lite?4:6,[.14,.30,.10],20,(t,a)=>[t,a,0,20]);}
// decor: climbers and epiphytes, moss cushions, hanging roots
for(const L of h.decor.leaves){leafMesh(B,L,lite?3:(L.shape==='strap'?8:5),lite?1:2);}
for(const c of h.decor.cushions){sphere(B,c.c,c.r,c.col,6,lite?6:10,lite?4:6,c.sq,(d)=>[d[0]*3,d[1]*3,d[2]*3,6]);}
for(const m of h.decor.mush||[]){const cap=mul([.50,.34,.20],.8+.4*((m.x*977)%1+1)%1),stem=[.70,.64,.52];
if(m.side){sphere(B,[m.x,m.y,m.z],m.s*1.2,mul(cap,.8),20,lite?6:9,lite?3:5,[1,.3,1]);continue;}
tube(B,[[m.x,m.y-.002,m.z],[m.x+m.s*.1,m.y+m.s*1.2,m.z],[m.x+m.s*.15,m.y+m.s*2.2,m.z]],()=>m.s*.18,lite?4:6,stem,20,(t,a)=>[t,a,0,20]);
sphere(B,[m.x+m.s*.15,m.y+m.s*2.2,m.z],m.s,cap,20,lite?7:10,lite?3:5,[1,.45,1]);}
for(const R of h.decor.roots){tube(B,spline(R.pts,lite?1:2),(t)=>R.rad*(1-.5*t),lite?3:4,R.col,R.moss?6:9,(t,a)=>[t,a,0,R.moss?6:9]);}
// leaves
for(const L of h.leaves){if(L.live)continue;leafMesh(B,L,L.hero?(lite?18:24):(lite?8:16),L.hero?(lite?9:12):(lite?4:8));}
// fern fronds: rachis and leaflets
for(const F of h.fronds){tube(B,F.pts,(t)=>.0014*(1-t*.7),lite?3:4,mul(F.col,.8),9,(t,a)=>[t,a,0,9]);
const n=lite?8:16;for(let k=1;k<n;k++){const t=k/n,fi=t*(F.pts.length-1),i=Math.floor(fi),p=lerp3(F.pts[i],F.pts[Math.min(F.pts.length-1,i+1)],fi-i);
const ax=norm(sub(F.pts[Math.min(F.pts.length-1,i+1)],F.pts[i])),side=norm(cross(ax,[0,1,0]));
for(const sd of [-1,1]){const dir=norm(add(mul(side,sd),mul(ax,.5)));const yaw=Math.atan2(dir[0],dir[2]);
const pl=F.pinna*(1-t*.75)*(.8+.4*Math.sin(t*PI));
leafMesh(B,{o:p,yaw,pitch:.15-dir[1],droop:.6,len:pl,wid:pl*.32,cup:.1,shape:'lance',kind:2,col:F.col},lite?3:5,2);}}}
// succulents
for(const s of h.succ){const y0=h.soil(s.x,s.z);
if(s.kind==='pebble'){sphere(B,[s.x,y0+s.r*.25,s.z],s.r,s.col,20,lite?8:14,lite?5:9,[1,.7,1]);
B.grow(0,0);continue;}
const n=lite?8:16;for(let k=0;k<n;k++){const ring=k/n,yaw=k*2.39996,len=s.r*mix(.6,1.25,ring),w=len*.55;
const pts=[];const pitch=mix(1.25,.35,ring);for(let i=0;i<=5;i++){const t=i/5;pts.push([s.x+Math.sin(yaw)*len*t*Math.cos(pitch*(1-t*.3)),y0+.004+len*t*Math.sin(pitch*(1-t*.6))*.7,s.z+Math.cos(yaw)*len*t*Math.cos(pitch*(1-t*.3))]);}
tube(B,pts,(t,a)=>w*.5*Math.sin(PI*Math.min(1,t*1.1+.08))*(1-.45*Math.abs(Math.sin(a))),lite?6:9,s.col,20,(t,a)=>[t,a,0,20]);}}
// leaf litter on soil
if(h.sub==='soil'){const n=(lite?30:110)*(h.litter||1);for(let k=0;k<n;k++){const x=mix(-W/2+.01,W/2-.01,rnd()),z=mix(-D/2+.02,D/2-.01,rnd());if(h.inWater(x,z))continue;
if(h.rocks.some(r=>Math.hypot((x-r.c[0])/r.sq[0],(z-r.c[2])/r.sq[2])<r.r*1.05))continue;
const yaw=rnd()*TAU,Ln=(.012+rnd()*.016)*(h.litter>1?1.3:1),wd=.4+rnd()*.25,tone=rnd(),cy=Math.cos(yaw),sy=Math.sin(yaw),curl=rnd();
const col=mul(tone<.25?[.08,.055,.035]:tone<.6?[mix(.14,.24,tone),mix(.09,.15,tone),mix(.05,.08,tone)]:tone<.85?[.30,.19,.10]:[.36,.27,.16],(h.litter>1?1.25:1)*(.8+.3*rnd()));
grid(B,lite?3:6,2,(i,j)=>{const u=i/(lite?3:6),v=j-1,w=Ln*wd*.5*Math.sin(PI*Math.pow(u,.75))*v,fx=(u-.5)*Ln;
const px=x+sy*fx+cy*w,pz=z+cy*fx-sy*w;return {p:[px,h.soil(px,pz)+.0008+curl*.0022*v*v+(k%5)*.0002,pz],c:col,a:[0,1,v,13]};});}}
B.normals();
return B;}
function buildWater(h,lite){const B=Builder(4096);
for(const p of h.pools){const rings=lite?8:18,segs=lite?24:56;const c=B.count();B.v([p.x,p.level,p.z],[0,0,0],[p.level-h.soil(p.x,p.z),0,0,4],[0,1,0]);
for(let j=1;j<=rings;j++)for(let i=0;i<segs;i++){const a=i/segs*TAU,r=p.r*1.12*j/rings,x=p.x+Math.cos(a)*r,z=p.z+Math.sin(a)*r*(p.sz||1);
B.v([x,p.level,z],[0,0,0],[Math.max(0,p.level-h.soil(x,z)),0,0,4],[0,1,0]);}
for(let i=0;i<segs;i++)B.tri(c,c+1+i,c+1+(i+1)%segs);
for(let j=1;j<rings;j++)for(let i=0;i<segs;i++){const a=c+1+(j-1)*segs+i,b=c+1+(j-1)*segs+(i+1)%segs,d=c+1+j*segs+i,e=c+1+j*segs+(i+1)%segs;B.quad(a,d,e,b);}}
return B;}
function buildGlass(h){const B=Builder(64);const W=h.W,D=h.D,H=h.H;
const face=(o,u,v,n)=>{const a=B.v(o,[0,0,0],[0,0,0,5],n),b=B.v(add(o,u),[0,0,0],[0,0,0,5],n),c=B.v(add(add(o,u),v),[0,0,0],[0,0,0,5],n),d=B.v(add(o,v),[0,0,0],[0,0,0,5],n);B.quad(a,b,c,d);};
face([-W/2,0,D/2],[W,0,0],[0,H,0],[0,0,1]);face([-W/2,0,-D/2],[W,0,0],[0,H,0],[0,0,-1]);
face([-W/2,0,-D/2],[0,0,D],[0,H,0],[-1,0,0]);face([W/2,0,-D/2],[0,0,D],[0,H,0],[1,0,0]);
return B;}
function buildRoom(h,lite){const B=Builder(8192);const W=h.W,D=h.D,H=h.H;
sphere(B,[0,H*.4,0],4,[0,0,0],19,24,12,[1,1,1]);
// stand
// Seat the 16 mm black base 1 mm into the wood. Keep the lower edge unchanged.
boxMesh(B,[0,-.3375,0],[W/2+.05,.3225,D/2+.05],[.22,.14,.09],14);
boxMesh(B,[0,-.008,0],[W/2+.012,.008,D/2+.012],[.03,.03,.03],14);
// frame: dark trim along the glass edges and a lid with a lamp bar
const k=.006,c=[.02,.02,.022];
for(const sx of [-1,1])for(const sz of [-1,1])boxMesh(B,[sx*W/2,H/2,sz*D/2],[k*.5,H/2,k*.5],c,14);
for(const sz of [-1,1])boxMesh(B,[0,H,sz*D/2],[W/2+k*.7,k*.7,k*.7],c,14);
for(const sx of [-1,1])boxMesh(B,[sx*W/2,H,0],[k*.7,k*.7,D/2-k*.7],c,14);
boxMesh(B,[0,H+.018,-D*.12],[W*.42,.012,D*.16],[.05,.05,.055],14);
// mesh lid
const n=lite?8:22;for(let i=1;i<n;i++)boxMesh(B,[-W/2+W*i/n,H+.001,0],[.0006,.0006,D/2-k*.7],[.06,.06,.06],14);
return B;}

// ---------------------------------------------------------------- frogs: species and bodies
// Shape units are snout-vent lengths (SVL). Local frame: x right, y up (away from the surface
// it stands on), z forward; y=0 is the surface.
const SPECIES={
glass:{name:'Glass frog',latin:'Hyalinobatrachium',skin:0,size:.026,
bw:.25,bh:.11,bb:.09,hw:.27,snout:.0,headFlat:.5,eyeR:.085,eyeOut:.35,eyeFwd:.85,eyeUp:.55,eyeZ:.30,
legLen:1.15,armLen:1.05,limbR:.75,pad:1.15,web:.35,fweb:.15,wart:0,iris:[.66,.60,.38],pupil:0,translucent:1,
night:1,habitat:'stream',moves:['climb','hop'],perches:['leafUnder','leafUnder','leafTop','glass'],
blurb:'A frog you can see through. By day it sleeps pressed flat under a leaf, legs folded, a green smudge. From below you can watch its heart beat. At night it wakes, gold-eyed, to hunt along the leaves over the water.'},
mossy:{name:'Vietnamese mossy frog',latin:'Theloderma corticale',skin:1,size:.068,
bw:.30,bh:.15,bb:.11,hw:.31,snout:.0,headFlat:.6,eyeR:.07,eyeOut:.4,eyeFwd:.3,eyeUp:.65,eyeZ:.30,
legLen:1.0,armLen:.95,limbR:1.0,pad:.75,web:.4,fweb:0,wart:.07,iris:[.55,.35,.12],pupil:0,
night:1,habitat:'grotto',moves:['hop','climb'],perches:['rock','rock','ground','water'],
blurb:'Lumps, pits and blotches of green and rust: it looks exactly like moss on a wet stone, and it sits very still. Startle it and it tucks everything in and becomes a mossy ball. It likes to soak at the water\'s edge.'},
rain:{name:'Desert rain frog',latin:'Breviceps macrops',skin:2,size:.045,
bw:.44,bh:.36,bb:.28,hw:.40,snout:-.3,headFlat:.2,eyeR:.06,eyeOut:.12,eyeFwd:.5,eyeUp:.2,eyeZ:.28,
legLen:.55,armLen:.55,limbR:1.25,pad:0,web:0,fweb:0,wart:.012,iris:[.08,.06,.05],pupil:2,round:1,
night:1,habitat:'dune',moves:['walk'],perches:['ground'],
blurb:'A sand-coloured ball with stumpy legs and an indignant face. It cannot hop; it walks. By day it digs itself backwards into damp sand and vanishes. When bothered it puffs up and squeaks.'},
flying:{name:'Wallace\'s flying frog',latin:'Rhacophorus nigropalmatus',skin:3,size:.085,
bw:.27,bh:.13,bb:.10,hw:.30,snout:.1,headFlat:.5,eyeR:.075,eyeOut:.45,eyeFwd:.35,eyeUp:.6,eyeZ:.30,
legLen:1.15,armLen:1.15,limbR:.9,pad:1.25,web:1.0,fweb:.9,wart:0,iris:[.40,.30,.14],pupil:0,toe:1.5,
night:1,habitat:'canopy',moves:['climb','glide','hop'],perches:['leafTop','branch','leafTop','glass'],
blurb:'Huge feet, every toe webbed to the tip in black. High up it waits; then it leaps, spreads all four feet like parachutes and sails down across the tank to a lower leaf, and climbs back up.'},
redeye:{name:'Red-eyed tree frog',latin:'Agalychnis callidryas',skin:4,size:.06,
bw:.25,bh:.12,bb:.10,hw:.29,snout:-.05,headFlat:.4,eyeR:.10,eyeOut:.55,eyeFwd:.3,eyeUp:.6,eyeZ:.30,
legLen:1.15,armLen:1.1,limbR:.8,pad:1.2,web:.45,fweb:.25,wart:0,iris:[.85,.05,.03],pupil:1,
night:1,habitat:'stream',moves:['climb','hop'],perches:['leafUnder','leafTop','branch','glass'],
blurb:'By day it folds its bright legs and blue flanks away and sleeps as a plain green leaf-shape with its eyes shut. Disturb it and it flashes huge red eyes and orange feet.'},
horned:{name:'Asian horned frog',latin:'Megophrys nasuta',skin:5,size:.10,
bw:.30,bh:.14,bb:.10,hw:.36,snout:.8,headFlat:.7,eyeR:.06,eyeOut:.3,eyeFwd:.25,eyeUp:.7,eyeZ:.32,
legLen:.9,armLen:.9,limbR:.9,pad:0,web:.1,fweb:0,wart:.006,horn:1,upright:-.24,iris:[.45,.30,.15],pupil:0,
night:1,habitat:'grotto',moves:['walk','hop'],perches:['ground'],ambush:1,
blurb:'A dead leaf with eyes. Pointed snout, a horn over each eye, ridges like leaf veins. It sits in the litter for hours and only moves to lunge.'},
dart:{name:'Strawberry poison frog',latin:'Oophaga pumilio',skin:9,size:.021,
bw:.25,bh:.13,bb:.10,hw:.26,snout:-.05,headFlat:.4,eyeR:.075,eyeOut:.35,eyeFwd:.5,eyeUp:.5,eyeZ:.30,
legLen:1.0,armLen:1.0,limbR:.8,pad:.5,web:0,fweb:0,wart:.003,iris:[.04,.04,.04],pupil:2,
night:0,habitat:'lagoon',moves:['hop'],perches:['ground','leafTop','rock','brom','ground'],
blurb:'A frog the size of a fingernail, red with blue legs, out in broad daylight: its colour is a warning. The father calls with a buzzy trill and the mother carries each tadpole on her back up to its own little pool in a bromeliad.'},
pacman:{name:'Pac-man frog',latin:'Ceratophrys cranwelli',skin:8,size:.085,
bw:.48,bh:.24,bb:.20,hw:.56,snout:-.4,headFlat:.15,eyeR:.07,eyeOut:.3,eyeFwd:.35,eyeUp:.9,eyeZ:.24,
legLen:.62,armLen:.6,limbR:1.35,pad:0,web:.15,fweb:0,wart:.01,iris:[.62,.45,.18],pupil:0,round:1,horn:0,
night:1,habitat:'litter',moves:['walk'],perches:['ground'],ambush:1,
blurb:'Mostly mouth. It sinks into the damp litter until only its eyes and the line of its jaw show, and waits for anything small enough to fit. When something comes close the whole frog becomes a lunge.'},
waxy:{name:'Waxy monkey frog',latin:'Phyllomedusa sauvagii',skin:6,size:.07,
bw:.24,bh:.13,bb:.10,hw:.27,snout:-.05,headFlat:.4,eyeR:.075,eyeOut:.35,eyeFwd:.4,eyeUp:.55,eyeZ:.30,
legLen:1.05,armLen:1.15,limbR:.85,pad:.7,web:0,fweb:0,wart:0,iris:[.62,.58,.50],pupil:1,
night:1,habitat:'chaco',moves:['walk','climb'],perches:['branch','branch','leafTop','branch'],
blurb:'A frog from the dry Chaco that walks, hand over hand like a monkey, instead of jumping. It wipes wax from its skin all over its body with slow, careful strokes, and then sits out in the heat on a bare branch.'},
pipa:{name:'Surinam toad',latin:'Pipa pipa',skin:10,size:.13,
bw:.47,bh:.045,bb:.035,hw:.46,snout:.65,headFlat:1,eyeR:.02,eyeOut:.32,eyeFwd:.15,eyeUp:1.0,eyeZ:.30,
legLen:1.15,armLen:1.05,limbR:.62,pad:0,web:1.0,fweb:0,wart:.004,iris:[.18,.14,.10],pupil:0,toe:1.25,star:1,flat:1,aquatic:1,
night:0,habitat:'blackwater',moves:['swim'],perches:['pond'],
blurb:'Flat as a dead leaf lying on the bottom of dark water: a square body, a triangle for a head, eyes like pinpricks. Its fingers end in tiny stars that feel through the silt; when they touch food it opens wide and inhales. The mother carries her eggs sunk into the skin of her back, and the young hatch out of it as froglets.'}
};
const SPECIES_ORDER=['glass','mossy','rain','flying','redeye','horned','dart','pacman','waxy','pipa'];

// pose presets for limbs (right side), joint chains in SVL units
const HIND={
sit:[[.10,.11,-.36],[.40,.09,-.10],[.30,.035,-.47],[.42,.012,-.21]],
hop:[[.10,.10,-.38],[.24,.06,-.78],[.20,.04,-1.14],[.17,.02,-1.44]],
glide:[[.10,.08,-.36],[.36,.08,-.22],[.42,.07,-.48],[.56,.06,-.46]],
tuck:[[.10,.12,-.34],[.30,.13,-.10],[.18,.09,-.36],[.26,.06,-.12]],
walk:[[.11,.10,-.34],[.38,.07,-.20],[.34,.03,-.46],[.44,.012,-.28]]};
const FRONT={
sit:[[.14,.09,.15],[.27,.04,.06],[.25,.015,.24],[.28,.006,.30]],
reach:[[.14,.10,.15],[.31,.07,.24],[.30,.03,.42],[.32,.01,.50]],
glide:[[.14,.08,.14],[.30,.08,.10],[.36,.07,.26],[.44,.06,.32]],
tuck:[[.14,.09,.14],[.20,.04,.06],[.10,.03,.18],[.05,.02,.24]],
walk:[[.15,.10,.15],[.30,.05,.12],[.30,.02,.28],[.34,.008,.36]]};
function blendChains(table,w){const out=[[0,0,0],[0,0,0],[0,0,0],[0,0,0]];let tot=0;
for(const k in w){if(!w[k]||!table[k])continue;tot+=w[k];for(let j=0;j<4;j++)for(let i=0;i<3;i++)out[j][i]+=table[k][j][i]*w[k];}
if(tot>0)for(const j of out)for(let i=0;i<3;i++)j[i]/=tot;return out;}

// world transform for a frog: root (surface point), basis r,u,f; scale S
function toW(F,p){const s=F.S;return [F.root[0]+(F.r[0]*p[0]+F.u[0]*p[1]+F.f[0]*p[2])*s,F.root[1]+(F.r[1]*p[0]+F.u[1]*p[1]+F.f[1]*p[2])*s,F.root[2]+(F.r[2]*p[0]+F.u[2]*p[1]+F.f[2]*p[2])*s];}
function dirW(F,d){return [F.r[0]*d[0]+F.u[0]*d[1]+F.f[0]*d[2],F.r[1]*d[0]+F.u[1]*d[1]+F.f[1]*d[2],F.r[2]*d[0]+F.u[2]*d[1]+F.f[2]*d[2]];}
function toL(F,w){const d=sub(w,F.root);return [dot(d,F.r)/F.S,dot(d,F.u)/F.S,dot(d,F.f)/F.S];}

// the surface under a perched frog, as a quadric y=f(x,z) in its own frame (SVL units)
function fitSurface(F,world){ // world: array of points on the surface
const A=new Float64Array(36),b=new Float64Array(6);
for(const w of world){const q=toL(F,w),x=q[0],z=q[2],r=[1,x,z,x*x,x*z,z*z];for(let i=0;i<6;i++){b[i]+=r[i]*q[1];for(let j=0;j<6;j++)A[i*6+j]+=r[i]*r[j];}}
for(let i=0;i<6;i++)A[i*6+i]+=1e-4;
for(let c=0;c<6;c++){let p=c;for(let r=c+1;r<6;r++)if(Math.abs(A[r*6+c])>Math.abs(A[p*6+c]))p=r;
if(p!==c){for(let k=0;k<6;k++){const t=A[c*6+k];A[c*6+k]=A[p*6+k];A[p*6+k]=t;}const t=b[c];b[c]=b[p];b[p]=t;}
const d=A[c*6+c]||1e-9;for(let r=0;r<6;r++){if(r===c)continue;const f=A[r*6+c]/d;if(!f)continue;for(let k=c;k<6;k++)A[r*6+k]-=f*A[c*6+k];b[r]-=f*b[c];}}
const k=[0,1,2,3,4,5].map(i=>b[i]/(A[i*6+i]||1e-9));
return (x,z)=>clamp(k[0]+k[1]*x+k[2]*z+k[3]*x*x+k[4]*x*z+k[5]*z*z,-.6,.6);}
// body cross-section profile
function bodyProfile(sp,s,P){
const R=sp.round;
const e=Math.pow(Math.max(0,1-s*s),R?.42:.5);
const hd=ss(.15,.7,s);
const puff=1+.32*(P.puff||0),curl=P.curl||0,flat=P.glide||0;
// pear-shaped from above (narrow hips, widest behind the head), a hump over the hips in profile
const rear=R?1:mix(sp.flat?.9:.64,1,ss(-.95,-.05,s));
const hump=R||sp.flat?0:.16*Math.exp(-Math.pow((s+.40)/.24,2));
let w=sp.bw*e*rear*mix(1,sp.hw/sp.bw,hd),t=sp.bh*e*(1+hump)*(1-sp.headFlat*hd*.32),b=sp.bb*e*mix(.8,1,ss(-.9,-.1,s));
if(sp.flat){w*=1-ss(.15,1,s)*.88;}else if(sp.snout>0)w*=1-ss(.55,1,s)*sp.snout*.55;
if(sp.snout<0){w*=1+ss(.5,.9,s)*(-sp.snout)*.2;}
w*=puff*(1+flat*.12);t*=puff*(1-flat*.25);b*=puff*(1-flat*.35);
// curl: rounder, a ball
if(curl>0){const ball=.30*Math.pow(Math.max(0,1-s*s),.5);w=mix(w,ball*1.05,curl*.6);t=mix(t,ball,curl*.6);b=mix(b,ball*.8,curl*.6);}
return {w,t,b};}

function buildFrog(B,BT,frog,lod){
const sp=SPECIES[frog.sp],P=frog.pose,F=frog;
const close=lod>1,mid=lod>0;
const nu=close?30:mid?18:10,nv=close?26:mid?16:9;
const skinMat=sp.translucent?18:2,TB=sp.translucent?BT:B;
const spid=sp.skin;
const y0=sp.bb*(sp.round?.84:1)*(1+.32*(P.puff||0))*(1-.35*(P.crouch||0))+(sp.round?.005:.015)-(P.burrow||0)*sp.bb*2.6;
const bodyPitch=(sp.upright||0)*(1-(P.crouch||0))+(P.sitUp||0)*.32-(P.curl||0)*.25+(P.glide||0)*-.05;
const headYaw=P.headYaw||0,headPitch=(P.headPitch||0)-(P.curl||0)*.45+(P.sitUp||0)*-.15;
const breathe=1+.015*Math.sin(P.breath||0);
const throat=P.throat||0,gape=P.gape||0;
const cbp=Math.cos(bodyPitch),sbp=Math.sin(bodyPitch);
// local position on the body after head turn, body pitch, jaw
const placeL=(x,y,z,s)=>{
const k=ss(.22,.45,s);
if(k>0){const pz=.12;let yy=y,zz=z-pz;
// jaw opens below the lip line
if(gape>0&&y<0&&s>.3){const a=gape*.55*k;const c=Math.cos(a),si=Math.sin(a);const ny=yy*c-zz*si,nz=yy*si+zz*c;yy=ny;zz=nz;}
const ap=headPitch*k,c1=Math.cos(ap),s1=Math.sin(ap);let ny=yy*c1-zz*s1,nz=yy*s1+zz*c1;
const ay=headYaw*k,c2=Math.cos(ay),s2=Math.sin(ay);const nx=x*c2+nz*s2;nz=-x*s2+nz*c2;x=nx;y=ny;z=nz+pz;}
// whole body pitch around the hips
const hz=-.3,zz=z-hz;return [x,y0+y*cbp-zz*sbp,hz+y*sbp+zz*cbp];};
const wartAt=(q)=>sp.wart?sp.wart*Math.pow(Math.max(0,vnoise(q[0]*.45,q[1]*.45,q[2]*.45)-.42)*1.9,1.4)+sp.wart*.25*vnoise(q[0]*1.4,q[1]*1.4,q[2]*1.4):0;
// ---- body
const bodyBase=TB.count();
grid(TB,nu,nv,(i,j)=>{
const s=1-2*j/nv,th=i/nu*TAU;const pr=bodyProfile(sp,s,P);
const ct=Math.cos(th),st=Math.sin(th);
const sx=Math.sign(ct)*Math.pow(Math.abs(ct),.8),sy=Math.sign(st)*Math.pow(Math.abs(st),.85);
let x=pr.w*sx*breathe,y=st>0?pr.t*sy:pr.b*sy,z=s*.5;
if(sp.horn&&s>.7){const k=ss(.7,1,s);z+=k*k*.07;y-=k*.012;} // the pointed, leaf-tip snout
if(st<0&&s>.15&&s<.62)y-=throat*.05*Math.sin(PI*(s-.15)/.47)*(1-Math.abs(ct));
if(sp.round&&st<0)y*=.9;
const q=[x*30,y*30,z*30],dorsal=.5+.5*st;
const wart=wartAt(q);if(wart){const n=norm([x/(pr.w+1e-3),y/((st>0?pr.t:pr.b)+1e-3),0]);x+=n[0]*wart;y+=n[1]*wart;}
// horned frog: a ridge from each eye back along the body
if(sp.horn){const rx=Math.abs(x)-pr.w*.55;y+=st>0?.02*Math.exp(-rx*rx/.0012)*ss(-.6,.2,s):0;}
const region=(Math.abs(st)<(sp.round&&sp.hw>.5?.05:.07)&&s>(sp.hw>.5?.1:.5)&&ct!==0)?4:0;
const pl=placeL(x,y,z,s);
return {p:toW(F,pl),c:[dorsal,region,spid],a:[q[0],q[1],q[2],skinMat]};},true);
// close the snout and vent with fans
// a tadpole riding on the back
if(F.carry){const c=toW(F,placeL(0,sp.bh*1.05+.03,-.14,-.28)),t1=toW(F,placeL(.02,sp.bh*1.02+.03,-.36,-.6)),t2=toW(F,placeL(-.03+.03*Math.sin(P.breath*3),sp.bh*.9+.03,-.5,-.9));
sphere(B,c,.07*F.S,[.12,.10,.08],7,8,5,[1,.8,1.3]);tube(B,[c,t1,t2],[.035*F.S,.02*F.S,.004*F.S],4,[.25,.22,.18],7);}
// ---- eyes and lids
const eyeL=[];
for(const sd of [-1,1]){
const s=sp.eyeZ*2,pr=bodyProfile(sp,s,P);
const ex=sd*pr.w*(.58+.12*sp.eyeOut),ey=pr.t*(.70+.35*sp.eyeUp),ez=s*.5+.02;
const dir=norm([sd*1,sp.eyeUp,sp.eyeFwd]);
const c0=add([ex,ey,ez],mul(dir,sp.eyeR*sp.eyeOut*.35));
const r=sp.eyeR*(1-.25*(P.curl||0));
const ctr=placeL(c0[0],c0[1],c0[2],s);
// eye basis in local frame (z out, x forward-ish, y up)
const ez_=dir,ex_=norm(sub([0,0,1],mul(ez_,ez_[2]))),ey_=cross(ez_,ex_);
const kind=sp.pupil;
const cW=toW(F,ctr),eW=[dirW(F,ex_),dirW(F,ey_),dirW(F,ez_)];
sphere(B,cW,r*F.S,sp.iris,3,close?16:8,close?10:5,[1,1,1],(d)=>{const l=1+kind;return [d[2]*l,d[0]*l,d[1]*l];},[eW[1],eW[2],eW[0]]);
eyeL.push({c:cW,r:r*F.S,basis:eW});
// lid: skin cap over the top of the eye; closes with blink/sleep
const closed=clamp(Math.max(P.blink||0,P.eyesShut||0),0,1);
const lidA=mix(.62,PI*.97,closed);
if(close||closed>.2){grid(TB,close?14:8,close?6:3,(i,j)=>{const th=i/(close?14:8)*TAU,ph=j/(close?6:3)*lidA;
const d=[Math.sin(ph)*Math.cos(th),Math.cos(ph),Math.sin(ph)*Math.sin(th)];
// map so the cap's pole points up-and-back over the eye
const up=norm(add(ey_,mul(ez_,.35)));const ax=norm(cross(up,ex_)),bx=cross(ax,up);
const w=add(add(mul(ax,d[0]),mul(up,d[1])),mul(bx,d[2]));
const pl=add(c0,mul(w,r*1.06));const L2=placeL(pl[0],pl[1],pl[2],s);
const q=[pl[0]*30,pl[1]*30,pl[2]*30];
return {p:toW(F,L2),c:[.9,sp.skin===4&&closed>.5?0:0,spid],a:[q[0],q[1],q[2],skinMat]};},true);}
// horned frog: a soft horn over each eye
if(sp.horn){const hb=add(c0,[sd*r*.1,r*.8,-.01]),ht=add(hb,[sd*.035,.055,-.015]);
const pts=[hb,lerp3(hb,ht,.5),ht].map(p=>toW(F,placeL(p[0],p[1],p[2],s)));
tube(TB,pts,[r*.55*F.S,r*.28*F.S,r*.04*F.S],close?7:4,[.8,0,spid],skinMat,(t,a)=>[t*20,a*3,sd*10,skinMat]);}
}
// ---- limbs
const LR=sp.limbR,legs=[];
const wH={sit:1-(P.hop||0)-(P.glide||0)-(P.tuck||0)-(P.walk||0),hop:P.hop||0,glide:P.glide||0,tuck:P.tuck||0,walk:P.walk||0};
const wF={sit:1-(P.reach||0)-(P.glide||0)-(P.tuck||0)-(P.walk||0),reach:P.reach||0,glide:P.glide||0,tuck:P.tuck||0,walk:P.walk||0};
for(const k in wH)wH[k]=Math.max(0,wH[k]);for(const k in wF)wF[k]=Math.max(0,wF[k]);
const hind=blendChains(HIND,wH),front=blendChains(FRONT,wF);
const scaleChain=(ch,len)=>{const h=ch[0];return ch.map((p,i)=>i?[h[0]+(p[0]-h[0])*len,p[1],h[2]+(p[2]-h[2])*len]:p);};
for(const sd of [-1,1]){
for(const which of ['hind','front']){
let ch=scaleChain(which==='hind'?hind:front,which==='hind'?sp.legLen:sp.armLen);
ch=ch.map(p=>[p[0]*sd,p[1],p[2]]);
// gait: lift and swing feet
const g=P.gait||0;if(g>0){const ph=(P.gaitPh||0)+(which==='hind'?0:PI)+(sd>0?PI:0);const lift=Math.max(0,Math.sin(ph))*.08*g,sw=Math.cos(ph)*.10*g;
for(let j=2;j<4;j++){ch[j][1]+=lift*(j-1)*.5;ch[j][2]+=sw;}}
// waxing: one hand at a time strokes over the back and head
if((P.wipe||0)>0&&which==='front'){const ph=P.wipePh||0,side=Math.sin(ph*.25)>0?1:-1;if(sd===side){const w=P.wipe,k=Math.sin(ph);
const W=[ch[0],[ch[0][0]+.08*sd,.22,.02],[.10*sd,.27,-.05+.18*k],[.03*sd,.29,-.10+.24*k]];for(let j=1;j<4;j++)ch[j]=lerp3(ch[j],W[j],w);}}
// climbing reach alternates
if((P.reach||0)>0&&which==='front'){const ph=(P.gaitPh||0)+(sd>0?PI:0);ch[3][2]+=Math.sin(ph)*.06*P.reach;ch[2][2]+=Math.sin(ph)*.04*P.reach;}
// root the hip/shoulder onto the moving body
const hp=placeL(ch[0][0]*mix(1,sp.bw/.27,.75),which==='hind'?.0:-.03,ch[0][2],ch[0][2]*2);
const dh=sub(hp,ch[0]);ch[0]=hp;ch[1]=add(ch[1],mul(dh,.8));ch[2]=add(ch[2],[dh[0]*.55,0,dh[2]*.55]);ch[3]=add(ch[3],[dh[0]*.45,0,dh[2]*.45]);
// sunk into sand: the legs follow the body down
const bur=(P.burrow||0)*sp.bb*2.6;if(bur)for(let j=1;j<4;j++)ch[j][1]-=bur;
// keep feet on the surface unless the frog is airborne
const sf=!P.air&&F.surf?F.surf:null;
if(!P.air&&!((P.wipe||0)>.3&&which==='front'))for(let j=1;j<4;j++)ch[j][1]=Math.max(ch[j][1],(sf?sf(ch[j][0],ch[j][2]):0)+(j===1?.03:.006));
const pts=spline(ch,close?3:2).map(p=>toW(F,p));
const r0=(which==='hind'?.088:.052)*LR*(1+.25*(P.puff||0)),rr=which==='hind'?[1,.62,.38,.30]:[1,.72,.5,.42];
const rad=(t)=>{const fi=t*3,i=Math.min(2,Math.floor(fi)),k=fi-i;return mix(rr[i],rr[i+1],k)*r0*F.S*(i<2?1+(which==='hind'?.28:.18)*Math.sin(PI*k)*(i?.8:1):1);};
tube(B,pts,rad,close?9:5,(t)=>[mix(.75,.6,t),1,spid],2,(t,a)=>[t*20+sd*7,Math.cos(a)*3,Math.sin(a)*3+(which==='hind'?0:9),2]);
legs.push({which,sd,ch});
// toes and webs
if(lod>0){
const foot=ch[3],ank=ch[2];let dir=norm(sub(foot,ank));const up=[0,1,0];
const nT=which==='hind'?5:4;const tl=(which==='hind'?.20:.12)*(sp.toe||1)*(which==='hind'?sp.legLen:sp.armLen);
const spread=which==='hind'?mix(1.25,2.3,P.glide||0):mix(1.35,2.4,P.glide||0);
const side=norm(cross(up,dir));const tips=[],bases=[];
for(let t=0;t<nT;t++){const a=(t/(nT-1)-.5)*spread*(sd<0?-1:1);const lenk=which==='hind'?[.55,.75,1,1.15,.85][t]:[.6,.85,1,.75][t];
const td=norm(add(mul(dir,Math.cos(a)),mul(side,Math.sin(a))));
const base=add(foot,mul(td,.01));const tip=add(base,mul(td,tl*lenk));tip[1]=Math.max(tip[1],P.air?tip[1]:(sf?sf(tip[0],tip[2]):0)+.004);
const midp=add(lerp3(base,tip,.5),[0,.012*(P.air?0:1),0]);if(sf)midp[1]=Math.max(midp[1],sf(midp[0],midp[2])+.008);
bases.push(base);tips.push(tip);
const padR=(.017*sp.pad+.008)*(which==='hind'?1:.9);
tube(B,[base,midp,tip].map(p=>toW(F,p)),[.022*LR*F.S,.016*LR*F.S,.012*LR*F.S],close?5:3,[.6,1,spid],2,(t2,a2)=>[t2*10+t*3,9,sd*3,2]);
if(sp.star&&which==='front'){const sw=Math.sin((F.sweep||0)+t*1.3)*.4;for(let m=0;m<4;m++){const ang=(m/4)*TAU+.4+sw;const sd2=norm(add(add(mul(td,Math.cos(ang)*.7+.5),mul(side,Math.sin(ang))),[0,.15,0]));
tube(B,[tip,add(tip,mul(sd2,tl*.13))].map(p=>toW(F,p)),[.008*F.S,.003*F.S],3,[.6,3,spid],2,(t2,a2)=>[t2*10,9,m,2]);}}
if(sp.pad>0)sphere(B,toW(F,tip),padR*F.S,[.6,3,spid],2,close?8:4,close?4:3,[1,.42,1.1],(d)=>[d[0]*3+t,9,d[2]*3,2],[F.r,F.u,F.f]);}
const webF=which==='hind'?sp.web:sp.fweb;
if(webF>0){const wf=clamp(webF*(1+.25*(P.glide||0)),0,1);
for(let t=0;t<nT-1;t++){const a0=bases[t],a1=bases[t+1],b0=lerp3(bases[t],tips[t],wf),b1=lerp3(bases[t+1],tips[t+1],wf);
const notch=lerp3(lerp3(a0,a1,.5),lerp3(b0,b1,.5),.55+.35*wf);
const pts=[a0,a1,b1,notch,b0].map(p=>toW(F,p));const q=[a0,a1,b1,notch,b0].map(p=>[p[0]*30,p[1]*30,p[2]*30]);
const i0=B.count();for(let m=0;m<5;m++)B.v(pts[m],[.6,2,spid],[q[m][0],q[m][1],q[m][2],2]);
B.tri(i0,i0+1,i0+3);B.tri(i0+1,i0+2,i0+3);B.tri(i0,i0+3,i0+4);}}
}}}
// a burrowing frog pushes up a ring of sand around itself
const bur=P.burrow||0;
if(bur>.05&&lod>0){const n=close?28:16,m=close?6:4,R0=.30*(sp.round?1.2:1),R1=.75;
grid(B,n,m,(i,j)=>{const th=i/n*TAU,t=j/m,r=mix(R0,R1,t),h=bur*.16*Math.pow(1-t,1.6)*(1+.25*Math.sin(th*3+F.id))+.003;
const lx=Math.cos(th)*r*(1+.15*Math.cos(th*2)),lz=Math.sin(th)*r*1.15-.05,g=vnoise(lx*40,lz*40,F.id);
const sc=F.subCol||[.72,.61,.46,12];return {p:toW(F,[lx,h+(F.surf?F.surf(lx,lz):0),lz]),c:mul(sc,.85+.2*g).slice(0,3),a:[0,0,0,sc[3]]};},true);}
// glass frog: the organs show through the belly
if(sp.translucent){const c=(x,y,z)=>toW(F,placeL(x,y,z,z*2));
sphere(B,c(0,.02,.13),.045*F.S,[.75,.06,.05],7,close?10:6,close?6:4,[1,.8,1.1]);
sphere(B,c(0,.0,-.05),.075*F.S,[.92,.92,.86],7,close?10:6,close?6:4,[1.25,.7,1.3]);
sphere(B,c(.04,.01,.05),.05*F.S,[.35,.08,.06],7,close?8:5,close?5:3,[1.1,.6,1]);
if(F.gravid)for(let k=0;k<8;k++)sphere(B,c(Math.sin(k)*.08,-.01,-.12+k*.02),.022*F.S,[.95,.95,.75],7,5,3);}
// tongue
if(P.tongue>0&&P.tongueTo){const m0=toW(F,placeL(0,-.01,.42,.84));const tip=lerp3(m0,P.tongueTo,P.tongue);
const mid=add(lerp3(m0,tip,.5),mul(F.u,.004*P.tongue));tube(B,[m0,mid,tip],[.018*F.S,.014*F.S,.024*F.S],6,[.85,.4,.42],7);
sphere(B,tip,.03*F.S,[.85,.4,.42],7,6,4);}
// mouth inside when open
if(gape>.05){const m=toW(F,placeL(0,-.01,.32,.64));sphere(B,m,.11*F.S,[.75,.35,.38],7,8,4,[1.6,.3,1]);}
return {eyes:eyeL,legs};
}

// ---------------------------------------------------------------- behaviour
function setBasis(F,n,head){F.u=norm(n);let f=sub(head,mul(F.u,dot(head,F.u)));if(len(f)<1e-4)f=sub([0,0,1],mul(F.u,F.u[2]));if(len(f)<1e-4)f=sub([1,0,0],mul(F.u,F.u[0]));F.f=norm(f);F.r=cross(F.u,F.f);}
function slerpV(a,b,k){const d=clamp(dot(a,b),-1,1);if(d>.9995)return norm(lerp3(a,b,k));if(d<-.999){const o=Math.abs(a[0])<.9?[1,0,0]:[0,1,0];const m=norm(cross(a,o));return k<.5?norm(lerp3(a,m,k*2)):norm(lerp3(m,b,k*2-1));}
const th=Math.acos(d),s=Math.sin(th);return add(mul(a,Math.sin((1-k)*th)/s),mul(b,Math.sin(k*th)/s));}
const MOMENTS={
glass:[['sleepUnder','Asleep under a leaf, legs folded flat'],['rainCall','Calling after rain (mist at night)'],['heart','Its heart, seen through the belly'],['hunt','Caught a fly'],['call','Calling at night (watch the throat)'],['guard','Guarding the eggs'],['glassClimb','Climbing the glass']],
mossy:[['found','Found it on the moss (get close)'],['curl','Curled into a mossy ball'],['soak','Soaking in the water'],['hunt','Caught a fly'],['climb','Climbing a rock']],
rain:[['burrow','Digging in backwards'],['emerge','Coming up at night'],['walk','Walking, not hopping'],['squeak','Puffed up and squeaked'],['hunt','Caught a fly']],
flying:[['glide','A glide across the tank'],['webs','Webbed feet spread (get close)'],['glassClimb','Clinging to the glass'],['climbUp','Climbing back up high'],['hunt','Caught a fly'],['sleepLeaf','Asleep on a leaf by day']],
redeye:[['sleepUnder','Asleep, colours hidden'],['rainCall','Calling after rain (mist at night)'],['eggs','Resting by its eggs over the water'],['flash','Red eyes flashed'],['hunt','Caught a fly'],['glassClimb','Climbing the glass'],['leap','A leap between leaves']],
dart:[['dayHop','Hopping about in daylight'],['tadpole','Carrying a tadpole up to a bromeliad'],['call','Calling with a buzzy trill'],['hunt','Caught a fly'],['sleepDart','Asleep at night, tucked in']],
pacman:[['buried','Buried to the eyes'],['gulp','A lunge: all mouth'],['found','Found the pac-man frog (get close)'],['walk','Shuffling to a new spot']],
waxy:[['wipe','Wiping wax over its skin'],['bask','Sitting out in the heat, waxed'],['handOver','Walking hand over hand along a branch'],['hunt','Caught a fly']],
pipa:[['still','Lying flat on the bottom, unseen'],['feel','Feeling the silt with its star fingers'],['gulp','Inhaling a bloodworm'],['breathe','Swimming up for a breath'],['back','The egg pits in its back (get close)'],['found','Found the flat toad (get close)']],
horned:[['ambush','Waiting in the litter'],['lunge','A lunge from ambush'],['found','Spotted the dead-leaf frog (get close)'],['walk','A slow walk']]};

function createFrog(sp,hab,rnd,id){
const S=SPECIES[sp];
const F={id,sp,S:S.size*(.92+.16*rnd()),root:[0,0,0],r:[1,0,0],u:[0,1,0],f:[0,0,1],
pose:{breath:0,throat:0,blink:0,eyesShut:0,tuck:0,hop:0,glide:0,walk:0,reach:0,gait:0,gaitPh:0,crouch:0,sitUp:0,curl:0,puff:0,burrow:0,headYaw:0,headPitch:0,gape:0,tongue:0,tongueTo:null,air:false},
state:'idle',timer:1+rnd()*2,perch:null,move:null,prey:null,blinkAt:2,callT:0,startle:0,heading:[rnd()-.5,0,rnd()-.5],events:[],stuck:0};
// start somewhere it likes
const want=S.perches[0];let P=hab.perch(rnd,want,want.startsWith('leaf')&&hab.leaves.some(L=>L.hero)?(L)=>!!L.hero:null)||hab.perch(rnd,'ground');
placeOn(F,hab,P);
if(sp==='rain'&&id>0){F.pose.burrow=.84;F.state='burrowed';}
return F;}
function placeOn(F,hab,P){F.perch=P;const fr=P.frame||perchFrame(hab,P);P.frame=fr;F.root=fr.p.slice();setBasis(F,fr.n,F.heading||fr.t);}
function frameFor(F,hab,P){const fr=perchFrame(hab,P);P.frame=fr;const G={};setBasis(G,fr.n,P.head||F.f);return {root:fr.p.slice(),u:G.u,f:G.f};}
function emit(F,what){F.events.push(what);}
// a frog's weight and push on the leaf it is on: leaves are springs
function kickLeaf(hab,P,amt){if(!P||(P.kind!=='leafTop'&&P.kind!=='leafUnder'))return;const L=hab.leaves[P.leaf];if(L&&L.live)L.bv+=amt*(.4+.6*(P.u||.5))*(P.kind==='leafUnder'?.6:1);}
function rideLeaf(F,hab){const P=F.perch;if(!P||(P.kind!=='leafTop'&&P.kind!=='leafUnder'))return;const fr=perchFrame(hab,P);if(!fr)return;P.frame=fr;F.root=fr.p.slice();setBasis(F,fr.n,F.f);}
// pick where to go next
function choosePerch(F,hab,rnd,world){
const S=SPECIES[F.sp],night=world.night;
let kinds=S.perches;
if(F.sp==='glass'||F.sp==='redeye'){kinds=night?['leafTop','leafTop','leafUnder','branch','glass']:['leafUnder'];}
if(F.sp==='flying'){kinds=night?['leafTop','branch','leafTop','glass','leafTop']:['leafTop'];}
if(F.sp==='mossy'){kinds=['rock','rock','ground','water','rock'];}
if(F.sp==='waxy'){kinds=['branch','branch','branch','leafTop'];}
if(F.sp==='pipa'){kinds=['pond'];}
const kind=kinds[Math.floor(rnd()*kinds.length)];
const here=F.root;
const heroOnly=(F.sp==='glass'||F.sp==='redeye'||F.sp==='flying')&&hab.leaves.some(L=>L.hero);
const filt=kind.startsWith('leaf')?(L)=>!heroOnly||!!L.hero:null;
let best=null;
for(let k=0;k<6;k++){const P=hab.perch(rnd,kind,filt);if(!P)continue;const d=len(sub(P.frame.p,here));
let score=-Math.abs(d-.09)+rnd()*.05;
if(F.sp==='flying'&&night&&P.frame.p[1]<here[1]-.12&&d>.15)score+=.2; // glide down
if(F.sp==='flying'&&here[1]<.25&&P.frame.p[1]>.4)score+=.15;               // climb back up
if(F.sp==='glass'&&hab.eggs&&kind==='leafUnder'&&P.leaf===hab.eggs.leaf)score+=.08;
if(d<.015)score-=1;
if(F.sp==='waxy'&&kind==='branch'&&F.perch&&F.perch.kind==='branch'&&P.branch===F.perch.branch)score+=.12;
if(!best||score>best.score)best={P,score};}
return best&&best.P;}
// begin travelling to perch P
function goTo(F,hab,rnd,P,world){
const S=SPECIES[F.sp];const to=frameFor(F,hab,P);const from={root:F.root.slice(),u:F.u.slice(),f:F.f.slice()};
const d=len(sub(to.root,from.root));
let type='hop';
if(S.moves.includes('walk')&&!S.moves.includes('hop'))type='walk';
else if(S.moves.includes('glide')&&from.root[1]-to.root[1]>.12&&d>.14)type='glide';
else if(S.moves.includes('climb')&&((F.perch&&F.perch.leaf!==undefined&&P.leaf===F.perch.leaf&&P.kind===F.perch.kind&&d<.12)||(P.kind==='glass'&&F.perch&&F.perch.kind==='glass'&&P.face===F.perch.face&&d<.25)||(P.kind===(F.perch&&F.perch.kind)&&P.kind!=='leafTop'&&P.kind!=='leafUnder'&&d<.05)||d<.02))type='climb';
else if(F.sp==='horned')type=d<.06?'walk':'hop';
if(F.sp==='mossy'&&d<.05)type='climb';
if(F.sp==='waxy'){type='walk';emit(F,'handOver');}
if(F.sp==='pacman')type='walk';
if(F.sp==='pipa')type='swim';
const speed={walk:F.sp==='waxy'?.008:.012,climb:.022}[type]||0;
const dur=type==='swim'?clamp(d/.035,1.2,5)*(F.dash?.35:1):type==='hop'?mix(.32,.6,clamp(d/.2,0,1)):type==='glide'?mix(1.4,2.6,clamp(d/.5,0,1)):clamp(d/(speed*(F.S/.04)**.5),.6,12);
if(type==='hop'||type==='glide')kickLeaf(hab,F.perch,F.S*22);
F.move={type,from,to,P,t:0,dur,apex:type==='hop'?Math.max(.02,d*.35):0};
const FP=F.perch;if((type==='climb'||type==='walk')&&FP&&FP.leaf!==undefined&&P.leaf===FP.leaf&&FP.kind===P.kind)F.move.leafPath={kind:P.kind,leaf:P.leaf,u0:FP.u,v0:FP.v,u1:P.u,v1:P.v};
F.state='move';
if(type==='glide')emit(F,'glide');
if(type==='walk'&&F.sp!=='waxy')emit(F,'walk');
if(F.sp==='dart'&&!world.night&&type==='hop')emit(F,'dayHop');
if(F.sp==='dart'&&F.carry&&P.kind==='brom')F.move.drop=1;
if(type==='climb'&&P.kind==='glass')emit(F,'glassClimb');
if(type==='climb'&&P.kind==='rock')emit(F,'climb');
if(F.sp==='flying'&&to.root[1]>from.root[1]+.1)emit(F,'climbUp');
if(F.sp==='redeye'&&type==='hop')emit(F,'leap');
}
function stepMove(F,hab,dt){
const M=F.move;M.t+=dt;const k=clamp(M.t/M.dur,0,1),P=F.pose;
if(!M.leafPath&&(M.P.kind==='leafTop'||M.P.kind==='leafUnder')){const fr=perchFrame(hab,M.P);if(fr){M.to.root=fr.p.slice();M.to.u=fr.n.slice();}}
if(M.type==='swim'){ // a slow, flat glide with kicks of the big webbed feet
const kk=smooth(k),a=M.from.root,b=M.to.root,rise=M.P.kind==='water'||M.from.P==='water'?0:.012+len(sub(b,a))*.12;
F.root=add(lerp3(a,b,kk),[0,rise*Math.sin(PI*kk),0]);
const dir=sub(b,a);const hd=len([dir[0],0,dir[2]])>.005?[dir[0],0,dir[2]]:M.to.f;
const up=k<.2?slerpV(M.from.u,[0,1,0],k/.2):k>.8?slerpV([0,1,0],M.to.u,(k-.8)/.2):[0,1,0];
setBasis(F,up,lerp3(F.f,norm(hd),Math.min(1,dt*3)));
const kick=Math.max(0,Math.sin(M.t*5));P.hop=kick*.8*Math.min(1,Math.min(M.t*2,(M.dur-M.t)*2));P.air=k>.05&&k<.95;P.crouch=0;}
else if(M.type==='hop'){const up=norm(add(M.from.u,[0,1.5,0]));
F.root=add(lerp3(M.from.root,M.to.root,k),mul(up,M.apex*4*k*(1-k)));
const kk=smooth(k);const u=slerpV(M.from.u,M.to.u,kk);setBasis(F,u,lerp3(M.from.f,M.to.f,kk));
const ext=k<.12?k/.12:k>.75?(1-k)/.25:1;P.hop=ext;P.air=k>.05&&k<.95;P.crouch=k>.85?(k-.85)/.15:0;P.reach=k>.6?ext*.5:0;}
else if(M.type==='glide'){
const a=M.from.root,b=M.to.root,out=norm(sub([b[0],0,b[2]],[a[0],0,a[2]]));
const c=add(add(a,mul(out,len(sub(b,a))*.25)),[0,.05,0]);
const q=1-k;F.root=add(add(mul(a,q*q),mul(c,2*q*k)),mul(b,k*k));
const vel=norm(add(mul(sub(c,a),2*q),mul(sub(b,c),2*k)));
const fly=k>.1&&k<.9;
const flyU=norm(add([0,1,0],mul([vel[0],0,vel[2]],-.25)));
if(k<.1){setBasis(F,slerpV(M.from.u,flyU,k/.1),[vel[0],0,vel[2]]);}
else if(k<.88){setBasis(F,flyU,[vel[0],Math.min(0,vel[1])*.5,vel[2]]);F.root=add(F.root,mul(F.u,.003*Math.sin(M.t*9)));}
else{const kk=(k-.88)/.12;setBasis(F,slerpV(flyU,M.to.u,kk),lerp3([vel[0],0,vel[2]],M.to.f,kk));}
P.glide=k<.1?k/.1:k>.85?Math.max(0,(1-k)/.15):1;P.hop=k<.1?1-k/.1:0;P.air=k>.03&&k<.97;P.reach=k>.85?.6:0;}
else if(M.leafPath){ // crawling over one leaf: follow its curve
const L=M.leafPath,kk=smooth(k),P2={kind:L.kind,leaf:L.leaf,u:mix(L.u0,L.u1,kk),v:mix(L.v0,L.v1,kk)};const fr=perchFrame(hab,P2);
const ahead=perchFrame(hab,{kind:L.kind,leaf:L.leaf,u:mix(L.u0,L.u1,Math.min(1,kk+.05)),v:mix(L.v0,L.v1,Math.min(1,kk+.05))});
F.root=fr.p.slice();const dir=sub(ahead.p,fr.p);setBasis(F,fr.n,len(dir)>1e-5?dir:M.to.f);F.perch=P2;P2.frame=fr;
P.gait=Math.min(1,Math.min(M.t*3,(M.dur-M.t)*3));P.gaitPh+=dt*5;P.walk=0;P.reach=P.gait*.8;P.air=false;}
else{ // walk or climb: crawl with a gait
const kk=k;F.root=lerp3(M.from.root,M.to.root,kk);
// stay on surfaces for ground walks
if(M.to.P&&M.to.P.kind==='ground'&&M.from.u[1]>.7){F.root[1]=hab.ground(F.root[0],F.root[2]);setBasis(F,hab.normalAt(F.root[0],F.root[2]),sub(M.to.root,M.from.root));}
else setBasis(F,slerpV(M.from.u,M.to.u,smooth(kk)),lerp3(len(sub(M.to.root,M.from.root))>.01?sub(M.to.root,M.from.root):M.from.f,M.to.f,smooth(kk)));
P.gait=Math.min(1,Math.min(M.t*3,(M.dur-M.t)*3));P.gaitPh+=dt*(F.sp==='waxy'?3:M.type==='walk'?7:5);P.walk=M.type==='walk'&&F.sp!=='waxy'?P.gait:0;P.reach=M.type==='climb'||F.sp==='waxy'?P.gait*.9:0;P.air=false;}
if(k>=1){if(M.type==='hop'||M.type==='glide')kickLeaf(hab,M.P,F.S*(M.type==='glide'?60:42));F.root=M.to.root.slice();setBasis(F,M.to.u,M.to.f);F.perch=M.P;F.move=null;F.state='idle';F.timer=1.5+Math.random()*3;
P.hop=0;P.glide=0;P.air=false;P.gait=0;P.walk=0;P.reach=0;P.crouch=.6;
if(M.P.kind==='water')emit(F,F.sp==='pipa'?'breathe':'soak');F.dash=0;
if(M.drop&&F.carry){F.carry=0;emit(F,'tadpole');}}
}
function nearestWorm(F,world,range){let best=null,bd=range;for(const w of world.worms||[]){if(w.dead||w.p[1]>w.floor+.01)continue;const d=len(sub(w.p,F.root));if(d<bd){bd=d;best=w;}}return best;}
function nearestFly(F,world,range){let best=null,bd=range;for(const fl of world.flies){if(fl.dead)continue;const d=len(sub(fl.p,F.root));if(d<bd){bd=d;best=fl;}}return best;}

function stepFrog(F,hab,dt,world,rnd){
const S=SPECIES[F.sp],P=F.pose,night=world.night;
P.breath+=dt*(F.state==='sleep'?2.2:4.5);
// eyes
F.blinkAt-=dt;if(F.blinkAt<0){P.blink=1;F.blinkAt=2+rnd()*5;}P.blink=Math.max(0,P.blink-dt*7);
P.crouch=Math.max(0,P.crouch-dt*1.5);
const rain=world.t-world.mistT<30?1:0,dry=world.humLo&&world.hum<world.humLo?1:0;
const active=(S.night?(night?1:.15):(night?.2:1))*mix(.5,1.2,clamp(world.hum,0,1))*(dry?.35:1);
F.startle=Math.max(0,F.startle-dt);
// relax special poses
const relax=(k,rate)=>{P[k]=Math.max(0,P[k]-dt*rate);};
if(F.state!=='curl')relax('curl',.8);
if(F.state!=='wipe')relax('wipe',1.5);
if(F.sp==='pacman'&&F.state!=='buried'&&F.state!=='move')relax('burrow',.4);
if(F.state!=='puff')relax('puff',.5);
if(F.state!=='sleep'&&F.state!=='flash'){relax('tuck',1.2);relax('eyesShut',2);}
P.throat=F.state==='call'?.5+.5*Math.sin(world.t*22):.25+.25*Math.sin(world.t*3.2);
P.gape=Math.max(0,P.gape-dt*4);
if(P.tongue>0){P.tongue=Math.max(0,P.tongue-dt*6);if(P.tongue<=0)P.tongueTo=null;}
if(F.state!=='move'&&F.state!=='hold')rideLeaf(F,hab);
switch(F.state){
case 'hold':break;
case 'move':stepMove(F,hab,dt);break;
case 'burrowed':P.burrow=Math.min(.84,P.burrow+dt*.1);
if(night&&!dry&&rnd()<dt*(.08+.4*rain)){F.state='emerging';emit(F,'emerge');}break;
case 'emerging':P.burrow=Math.max(0,P.burrow-dt*.15);P.headPitch=.15*Math.sin(world.t*3);if(P.burrow<=0){F.state='idle';F.timer=2;}break;
case 'burrowing':P.burrow=Math.min(.84,P.burrow+dt*.07);P.headYaw=.12*Math.sin(world.t*9);F.root=add(F.root,mul(F.f,Math.sin(world.t*9)*.00004));
if(P.burrow>=.84){F.state='burrowed';P.headYaw=0;}break;
case 'curl':P.curl=Math.min(1,P.curl+dt*3);P.tuck=Math.min(1,P.tuck+dt*3);F.timer-=dt;if(F.timer<0){F.state='idle';F.timer=2;}break;
case 'puff':P.puff=Math.min(1,P.puff+dt*4);F.timer-=dt;if(F.timer<0){F.state='idle';F.timer=2;}break;
case 'flash':P.tuck=Math.max(0,P.tuck-dt*4);P.eyesShut=Math.max(0,P.eyesShut-dt*6);F.timer-=dt;if(F.timer<0){F.state=night?'idle':'sleep';F.timer=6;}break;
case 'sleep':P.tuck=Math.min(1,P.tuck+dt*.6);P.eyesShut=Math.min(1,P.eyesShut+dt*.8);P.crouch=.6;
F.timer-=dt;if((SPECIES[F.sp].night?night:!night)&&F.timer<0){F.state='idle';F.timer=1;}break;
case 'strike':{F.timer-=dt;const fl=F.prey;
if(fl&&!fl.dead){const to=sub(fl.p,F.root);const fl2=sub(to,mul(F.u,dot(to,F.u)));if(len(fl2)>1e-4)setBasis(F,F.u,lerp3(F.f,norm(fl2),Math.min(1,dt*12)));}
if(F.timer<.18&&!F.struck){F.struck=1;P.gape=1;P.tongue=1;P.tongueTo=fl?fl.p.slice():null;if(fl&&len(sub(fl.p,F.root))<F.S*2.6+.02){fl.dead=1;world.fed++;emit(F,'hunt');if(F.sp==='horned')emit(F,'lunge');if(F.sp==='pacman')emit(F,'gulp');}}
if(F.timer<0){F.state='idle';F.timer=1+rnd()*2;F.struck=0;F.prey=null;}break;}
case 'still':F.sweep=(F.sweep||0)+dt*1.2;P.reach=.4+.2*Math.sin(F.sweep);F.timer-=dt;
{const w=nearestWorm(F,world,F.S*1.6);if(w){F.state='sweep';F.prey=w;F.timer=.9;emit(F,'feel');break;}}
if(F.timer<0){F.state='idle';F.timer=.5;}break;
case 'sweep':{F.sweep=(F.sweep||0)+dt*9;P.reach=1;F.timer-=dt;const w=F.prey;
if(w&&!w.dead){const to=sub(w.p,F.root);to[1]=0;if(len(to)>1e-4)setBasis(F,F.u,lerp3(F.f,norm(to),Math.min(1,dt*6)));}
if(F.timer<.25&&!F.struck){F.struck=1;P.gape=1;if(w&&!w.dead&&len(sub(w.p,F.root))<F.S*1.9){w.dead=1;world.fed++;emit(F,'gulp');emit(F,'hunt');}}
if(F.timer<0){F.state='idle';F.timer=1+rnd()*2;F.struck=0;F.prey=null;P.reach=0;}break;}
case 'surface':P.headPitch=mix(P.headPitch,-.25,dt*2);F.timer-=dt;if(F.timer<0){P.headPitch=0;F.state='idle';F.timer=.3;const Pn=hab.perch(rnd,'pond');if(Pn)goTo(F,hab,rnd,Pn,world);}break;
case 'call':F.timer-=dt;if(F.timer<0){F.state='idle';F.timer=2;}break;
case 'wipe':P.wipe=Math.min(1,(P.wipe||0)+dt*2);P.wipePh=(P.wipePh||0)+dt*3.2;P.eyesShut=Math.min(.6,P.eyesShut+dt);F.timer-=dt;if(F.timer<0){F.state='idle';F.timer=2;}break;
case 'bask':P.eyesShut=Math.min(.75,P.eyesShut+dt*.5);P.tuck=Math.min(.7,P.tuck+dt*.4);F.timer-=dt;if(F.timer<0||night){F.state='idle';F.timer=1;}break;
case 'buried':P.burrow=mix(P.burrow,night?.2:.45,Math.min(1,dt*.3));P.eyesShut=Math.max(0,P.eyesShut-dt);F.timer-=dt;
{const fl=nearestFly(F,world,F.S*2.2+.02);if(fl){const to=norm(sub(fl.p,F.root));if(dot(to,F.f)>0){F.state='strike';F.prey=fl;F.timer=.35;F.struck=0;P.burrow=Math.min(P.burrow,.15);break;}}}
if(F.timer<0){F.state='idle';F.timer=.5;}break;
default:{ // idle
F.timer-=dt*active;
// look around a little
P.headYaw=mix(P.headYaw,.25*Math.sin(world.t*.3+F.id*3),dt);
// hunting: a fly close in front?
if((active>.3||S.ambush)&&!S.aquatic){const fl=nearestFly(F,world,F.S*2.6+.03);
if(fl){const to=norm(sub(fl.p,F.root));if(dot(to,F.f)>-.2){F.state='strike';F.prey=fl;F.timer=.45;F.struck=0;break;}}
else if(!S.ambush&&rnd()<dt*.25*active){const far=nearestFly(F,world,.16);if(far&&far.land&&far.landP){goTo(F,hab,rnd,far.landP,world);break;}}}
if(F.timer>0)break;
// the new three
if(F.sp==='pipa'){if(F.perch&&F.perch.kind==='water'){F.state='surface';F.timer=2+rnd()*2;break;}
{const w=nearestWorm(F,world,.12);if(w&&rnd()<.7){const P2={kind:'pond',pool:0,x:w.p[0]-F.f[0]*F.S*.6,z:w.p[2]-F.f[2]*F.S*.6};if(hab.inWater(P2.x,P2.z)){goTo(F,hab,rnd,P2,world);break;}}}
if(rnd()<.18){const P2={kind:'water',pool:0,x:F.root[0],z:F.root[2]};goTo(F,hab,rnd,P2,world);break;}
if(rnd()<.55){F.state='still';F.timer=8+rnd()*10;emit(F,'still');break;}}
if(F.sp==='pacman'){if(rnd()<.85){F.state='buried';F.timer=10+rnd()*20;emit(F,'buried');break;}}
if(F.sp==='waxy'){if(!night&&F.perch&&F.perch.kind==='branch'){if(rnd()<.5){F.state='wipe';F.timer=5+rnd()*4;emit(F,'wipe');}else{F.state='bask';F.timer=12+rnd()*10;emit(F,'bask');}break;}
if(night&&rnd()<.25){F.state='wipe';F.timer=4+rnd()*3;emit(F,'wipe');break;}}
if(F.sp==='dart'){if(night){if(F.state!=='sleep'){F.state='sleep';F.timer=8;emit(F,'sleepDart');}break;}
if(!F.carry&&rnd()<.15){F.carry=1;}
if(F.carry&&rnd()<.6){const Pb=hab.perch(rnd,'brom');if(Pb){goTo(F,hab,rnd,Pb,world);break;}}
if(rnd()<.2){F.state='call';F.timer=2;emit(F,'call');world.sound&&world.sound('call',F);break;}}
// day: sleepers go to sleep, rain frogs dig in
if(!night&&S.night){
if(F.sp==='rain'){if(F.perch&&F.perch.kind==='ground'){F.state='burrowing';emit(F,'burrow');}else{const P2=hab.perch(rnd,'ground');if(P2)goTo(F,hab,rnd,P2,world);}break;}
if(F.sp==='glass'||F.sp==='redeye'){if(F.perch&&F.perch.kind==='leafUnder'){F.state='sleep';F.timer=8;emit(F,'sleepUnder');if(hab.eggs&&F.perch.leaf===hab.eggs.leaf)emit(F,F.sp==='glass'?'guard':'eggs');}else{const P2=hab.perch(rnd,'leafUnder',(L,i)=>!!L.hero&&(!hab.eggs||F.sp!=='glass'||i===hab.eggs.leaf||rnd()<.6));if(P2)goTo(F,hab,rnd,P2,world);}break;}
if(F.sp==='flying'){if(F.perch&&F.perch.kind==='leafTop'){F.state='sleep';F.timer=8;emit(F,'sleepLeaf');}else{const P2=hab.perch(rnd,'leafTop',(L)=>!!L.hero);if(P2)goTo(F,hab,rnd,P2,world);}break;}
if(F.sp==='mossy'||F.sp==='horned'){F.timer=6;P.eyesShut=.7;if(F.sp==='horned')emit(F,'ambush');break;}}
// night: call sometimes, otherwise move on
if(night&&(F.sp==='glass'||F.sp==='redeye'||F.sp==='flying')&&rnd()<.25+.55*rain){if(rain)emit(F,'rainCall');F.state='call';F.timer=2.5;emit(F,'call');world.sound&&world.sound('call',F);break;}
if(F.sp==='horned'&&rnd()<.6){F.timer=4+rnd()*6;emit(F,'ambush');break;}
const Pn=choosePerch(F,hab,rnd,world);
if(Pn)goTo(F,hab,rnd,Pn,world);else F.timer=2;}
}
}
// a tap on the glass
function startle(F,world,rnd,hab_){
const S=SPECIES[F.sp];if(F.state==='move'||F.state==='burrowed')return;
if(F.sp==='mossy'){F.state='curl';F.timer=6+rnd()*4;emit(F,'curl');}
else if(F.sp==='rain'){F.state='puff';F.timer=3;emit(F,'squeak');world.sound&&world.sound('squeak',F);}
else if(F.sp==='pipa'&&F.state!=='move'){const P2=hab_&&hab_.perch(rnd,'pond');if(P2){F.dash=1;goTo(F,hab_,rnd,P2,world);}}
else if(F.sp==='pacman'&&F.state==='buried'){F.pose.gape=.6;F.timer=0;}
else if(F.sp==='redeye'&&F.state==='sleep'){F.state='flash';F.timer=4;F.pose.eyesShut=0;emit(F,'flash');}
else if(F.state==='sleep'){F.pose.eyesShut=.3;F.pose.blink=1;}
else if(F.state==='idle'){F.timer=0;}
}

// ---------------------------------------------------------------- the living tank: flies, mist, dew, ripples
function createWorld(hab,seed){
const rnd=rngFrom(seed||3);
const W={worms:[],bugs:[],t:0,night:false,day:1,hum:.7,mist:0,mistT:-99,fed:0,flies:[],beads:[],drips:[],ripples:[],puffs:[],rnd,sound:null};
W.addFlies=(n)=>{for(let k=0;k<n;k++){const p=[mix(-hab.W/2+.03,hab.W/2-.03,rnd()),hab.H*.9,mix(-hab.D/2+.03,hab.D/2-.03,rnd())];
W.flies.push({p,v:[0,-.02,0],land:false,t:rnd()*3,landP:null,ph:rnd()*9});}};
W.addWorms=(n)=>{const pl=hab.pools[0];if(!pl)return;for(let k=0;k<n;k++){const a=rnd()*TAU,r=Math.sqrt(rnd())*pl.r*.75,x=pl.x+Math.cos(a)*r,z=pl.z+Math.sin(a)*r*(pl.sz||1);
W.worms.push({p:[x,pl.level-.002,z],floor:hab.soil(x,z)+.0015,ph:rnd()*9,a:rnd()*TAU,dead:0});}};
W.mistNow=()=>{W.hum=Math.min(1,W.hum+.22);W.mistT=W.t;
for(let k=0;k<34;k++)W.puffs.push({p:[mix(-hab.W/2,hab.W/2,rnd())*.9,hab.H*(.85+.1*rnd()),mix(-hab.D/2,hab.D/2,rnd())*.9],v:[(rnd()-.5)*.03,-.02-.02*rnd(),(rnd()-.5)*.03],t:0,life:6+rnd()*5,s:.022+.035*rnd()});
// dew on the leaves
const big=hab.leaves.filter(L=>L.len>.07);
for(let k=0;k<70&&big.length;k++){const L=big[Math.floor(rnd()*big.length)];
W.beads.push({L,u:mix(.12,.9,rnd()),v:(rnd()*2-1)*.8,r:.0004+Math.pow(rnd(),2)*.0011,state:'stick',vel:0,t:0});}
if(W.beads.length>170)W.beads.splice(0,W.beads.length-170);
W.sound&&W.sound('mist');};
// small life: isopods in the litter, snails on the glass, beetles on the sand, fireflies at night
const C=hab.critters||{};
const groundSpot=()=>{for(let k=0;k<20;k++){const x=mix(-hab.W/2+.02,hab.W/2-.02,rnd()),z=mix(-hab.D/2+.03,hab.D/2-.02,rnd());if(!hab.inWater(x,z))return [x,z];}return [0,0];};
for(let k=0;k<(C.iso||0);k++){const [x,z]=groundSpot();W.bugs.push({kind:'iso',x,z,a:rnd()*TAU,sp:.004+rnd()*.004,s:.0035+rnd()*.003,t:rnd()*5,col:rnd()<.3?[.42,.38,.33]:rnd()<.5?[.22,.21,.20]:[.48,.30,.18]});}
for(let k=0;k<(C.beetle||0);k++){const [x,z]=groundSpot();W.bugs.push({kind:'beetle',x,z,a:rnd()*TAU,sp:.012,s:.004,t:rnd()*5,col:[.06,.05,.05]});}
for(let k=0;k<(C.snail||0);k++){W.bugs.push({kind:'snail',face:k%2?'left':'front',x:mix(-.3,.3,rnd()),y:hab.H*mix(.2,.7,rnd()),a:rnd()*TAU,sp:.0012,s:.006+rnd()*.003,t:0,col:[.55,.42,.28]});}
for(let k=0;k<(C.tadpoles?7:0);k++){const pl=hab.pools[0];if(!pl)break;W.bugs.push({kind:'tad',pool:pl,x:pl.x+(rnd()-.5)*pl.r,z:pl.z+(rnd()-.5)*pl.r*(pl.sz||1)*.8,a:rnd()*TAU,sp:.01+rnd()*.01,s:.003+rnd()*.002,ph:rnd()*9,t:0,dep:.75+rnd()*.2});}
for(let k=0;k<(C.firefly||0);k++){W.bugs.push({kind:'fly',p:[mix(-hab.W/2+.03,hab.W/2-.03,rnd()),hab.H*mix(.2,.8,rnd()),mix(-hab.D/2+.03,hab.D/2-.03,rnd())],v:[0,0,0],ph:rnd()*20,per:2.5+rnd()*3,glow:0,s:.0026});}
W.step=(dt)=>{W.t+=dt;
for(const b of W.bugs){b.t+=dt;
if(b.kind==='iso'||b.kind==='beetle'){const act=b.kind==='beetle'?(W.night?1:.3):(W.night?1:.25)*(.5+W.hum);
if(b.pause>0){b.pause-=dt;continue;}if(rnd()<dt*.15){b.pause=1+rnd()*4;continue;}
b.a+=(rnd()-.5)*dt*3;const nx=b.x+Math.sin(b.a)*b.sp*act*dt,nz=b.z+Math.cos(b.a)*b.sp*act*dt;
if(Math.abs(nx)>hab.W/2-.012||Math.abs(nz)>hab.D/2-.015||hab.inWater(nx,nz)){b.a+=PI*(.6+rnd()*.8);continue;}b.x=nx;b.z=nz;}
else if(b.kind==='tad'){const pl=b.pool;b.ph+=dt*(6+8*b.sp*50);if(b.pause>0){b.pause-=dt;continue;}if(rnd()<dt*.3)b.pause=rnd()*2;
b.a+=(rnd()-.5)*dt*4;const nx=b.x+Math.sin(b.a)*b.sp*dt,nz=b.z+Math.cos(b.a)*b.sp*dt;if(Math.hypot(nx-pl.x,(nz-pl.z)/(pl.sz||1))>pl.r*.8){b.a+=PI*.8;continue;}b.x=nx;b.z=nz;}
else if(b.kind==='snail'){b.a+=(rnd()-.5)*dt*.6;const lim=(b.face==='front'?hab.W:hab.D)*.45;b.x+=Math.sin(b.a)*b.sp*dt;b.y+=Math.cos(b.a)*b.sp*dt;
if(Math.abs(b.x)>lim){b.x=Math.sign(b.x)*lim;b.a=-b.a;}const lo=hab.ground(b.face==='front'?b.x:-hab.W/2,b.face==='front'?hab.D/2:b.x)+.015;if(b.y<lo||b.y>hab.H-.02){b.y=clamp(b.y,lo,hab.H-.02);b.a=PI-b.a;}}
else if(b.kind==='fly'){b.ph+=dt;const w=[Math.sin(b.ph*.7)*.02,Math.sin(b.ph*.53+1)*.012,Math.cos(b.ph*.61)*.02];b.v=add(mul(b.v,Math.pow(.3,dt)),mul(w,dt*2));b.p=madd(b.p,b.v,dt);
b.p[0]=clamp(b.p[0],-hab.W/2+.01,hab.W/2-.01);b.p[2]=clamp(b.p[2],-hab.D/2+.01,hab.D/2-.01);b.p[1]=clamp(b.p[1],hab.ground(b.p[0],b.p[2])+.02,hab.H-.02);
const c=(b.ph%b.per)/b.per;b.glow=(1-W.day)*Math.max(0,Math.sin(Math.min(1,c/.4)*PI))*(c<.4?1:0);}}

W.day=mix(W.day,W.night?0:1,Math.min(1,dt*.8));
W.hum=Math.max(.15,W.hum-dt*.0022);W.mist=clamp(1-(W.t-W.mistT)/40,0,1);
// flies
for(const f of W.flies){if(f.dead)continue;f.t-=dt;
if(f.land){const lp=f.landP;if(lp&&(lp.kind==='leafTop'||lp.kind==='leafUnder')){const fr=perchFrame(hab,lp);if(fr)f.p=madd(fr.p,fr.n,.0015);}if(f.t<0){f.land=false;f.landP=null;f.v=[(rnd()-.5)*.05,.04,(rnd()-.5)*.05];f.t=2+rnd()*4;}continue;}
f.ph+=dt;const wob=[Math.sin(f.ph*7.3)*.06,Math.sin(f.ph*5.1+1)*.04,Math.cos(f.ph*6.7)*.06];
f.v=add(mul(f.v,Math.pow(.2,dt)),mul(wob,dt*3));
f.p=madd(f.p,f.v,dt*1.6);
f.p[0]=clamp(f.p[0],-hab.W/2+.01,hab.W/2-.01);f.p[2]=clamp(f.p[2],-hab.D/2+.02,hab.D/2-.01);f.p[1]=clamp(f.p[1],hab.ground(f.p[0],f.p[2])+.006,hab.H-.01);
if(f.t<0){const kinds=['leafTop','ground','glass','leafTop','rock','branch'];const P=hab.perch(rnd,kinds[Math.floor(rnd()*kinds.length)]);
if(P&&len(sub(P.frame.p,f.p))<.12){f.land=true;f.p=madd(P.frame.p,P.frame.n,.0015);f.landP=P;f.t=4+rnd()*8;}else f.t=.5;}}
W.flies=W.flies.filter(f=>!f.dead);
for(const w of W.worms){w.ph+=dt*9;if(w.p[1]>w.floor){w.p[1]=Math.max(w.floor,w.p[1]-dt*.02);w.p[0]+=Math.sin(w.ph*.3)*dt*.003;}else{w.a+=(rnd()-.5)*dt*3;const nx=w.p[0]+Math.sin(w.a)*dt*.002,nz=w.p[2]+Math.cos(w.a)*dt*.002;if(hab.inWater(nx,nz)){w.p[0]=nx;w.p[2]=nz;w.floor=hab.soil(nx,nz)+.0015;}}}
W.worms=W.worms.filter(w=>!w.dead);
// dew: stick, grow, run, hang, drip
for(const b of W.beads){b.t+=dt;
if(b.state==='stick'){if(b.t>500)b.state='gone';if(W.mist>0)b.r=Math.min(.0024,b.r+dt*.00002*W.mist);if(b.r>.0018&&rnd()<dt*.15){b.state='slide';b.vel=0;}}
else if(b.state==='slide'){b.vel=Math.min(.3,b.vel+dt*.8);b.u+=b.vel*dt*(b.r*500);b.v+=Math.sin(b.t*3+b.u*20)*dt*.2*(1-b.u);b.v*=1-dt*1.2;
for(const o of W.beads)if(o!==b&&o.L===b.L&&o.state==='stick'&&Math.abs(o.u-b.u)<.03&&Math.abs(o.v-b.v)<.12){b.r=Math.cbrt(b.r**3+o.r**3);o.state='gone';}
if(b.u>=.975){b.u=.985;b.v=0;b.state='hang';b.t=0;b.hold=1.5+rnd()*5;}}
else if(b.state==='hang'){b.r=Math.min(.0032,b.r+dt*.00008);if(b.t>b.hold){b.state='gone';const p=leafPoint(b.L,1,0);W.drips.push({p:[p[0],p[1]-b.r,p[2]],vy:0,r:b.r});}}}
W.beads=W.beads.filter(b=>b.state!=='gone');
for(const d of W.drips){d.vy-=9.8*dt;d.p[1]+=d.vy*dt;const g=hab.ground(d.p[0],d.p[2]),pl=hab.inWater(d.p[0],d.p[2]),lvl=pl?pl.level:g;
if(d.p[1]<=lvl){d.gone=1;if(pl){W.ripples.push({x:d.p[0],z:d.p[2],t:0});W.sound&&W.sound('drip');}}}
W.drips=W.drips.filter(d=>!d.gone);
for(const r of W.ripples)r.t+=dt;W.ripples=W.ripples.filter(r=>r.t<4);
for(const p of W.puffs){p.t+=dt;p.p=madd(p.p,p.v,dt);p.v[1]*=1-dt*.3;}W.puffs=W.puffs.filter(p=>p.t<p.life);
// mist also makes the occasional drip from the lid
if(W.mist>.3&&rnd()<dt*.6*W.mist){const pl=hab.pools[0];if(pl)W.ripples.push({x:pl.x+(rnd()-.5)*pl.r,z:pl.z+(rnd()-.5)*pl.r*.6,t:0});}
};
return W;}
// sound: tiny synthesized voices, all through one gain node
function createSound(){
let ac=null,master=null,on=true;
const ensure=()=>{if(!ac){try{ac=new (window.AudioContext||window.webkitAudioContext)();master=ac.createGain();master.gain.value=.5;master.connect(ac.destination);}catch(e){ac=null;}}if(ac&&ac.state==='suspended')ac.resume();return ac;};
const tone=(f0,f1,dur,type,vol,delay=0)=>{if(!on||!ensure())return;const t=ac.currentTime+delay,o=ac.createOscillator(),g=ac.createGain();o.type=type||'sine';
o.frequency.setValueAtTime(f0,t);o.frequency.exponentialRampToValueAtTime(f1,t+dur);g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol,t+.008);g.gain.exponentialRampToValueAtTime(.0001,t+dur);
o.connect(g);g.connect(master);o.start(t);o.stop(t+dur+.02);};
const noise=(dur,vol,fc)=>{if(!on||!ensure())return;const n=ac.sampleRate*dur,buf=ac.createBuffer(1,n,ac.sampleRate),d=buf.getChannelData(0);for(let i=0;i<n;i++)d[i]=(Math.random()*2-1)*(1-i/n);
const s=ac.createBufferSource();s.buffer=buf;const f=ac.createBiquadFilter();f.type='bandpass';f.frequency.value=fc;f.Q.value=.7;const g=ac.createGain();g.gain.value=vol;s.connect(f);f.connect(g);g.connect(master);s.start();};
let amb=null;
const ambient=(o)=>{if(!ac||ac.state!=='running')return;
if(!amb){try{const n=ac.sampleRate*2,buf=ac.createBuffer(1,n,ac.sampleRate),d=buf.getChannelData(0);let b=0;for(let i=0;i<n;i++){b=b*.97+(Math.random()*2-1)*.03;d[i]=b*6+(Math.random()*2-1)*.15;}
const src=ac.createBufferSource();src.buffer=buf;src.loop=true;const f=ac.createBiquadFilter();f.type='bandpass';f.frequency.value=700;f.Q.value=.6;const g=ac.createGain();g.gain.value=0;src.connect(f);f.connect(g);g.connect(master);src.start();amb={g,f};}catch(e){amb={g:null};}}
if(amb.g){const v=on?o.water*.05+o.mist*.06:0;amb.g.gain.setTargetAtTime(v,ac.currentTime,.6);amb.f.frequency.setTargetAtTime(600+o.mist*900,ac.currentTime,.6);}
if(on&&o.night>.6&&Math.random()<o.dt*.45){const f0=4200+Math.random()*900,n=2+Math.floor(Math.random()*3);for(let k=0;k<n;k++)tone(f0,f0*.97,.025,'sine',.008*o.night,k*.07);}};
return {ambient,ensure,set on(v){on=v;},get on(){return on;},close(){try{ac&&ac.close();}catch(e){}ac=null;amb=null;},
play(kind,F){if(kind==='call'){if(F&&F.sp==='glass'){tone(5200,4800,.07,'sine',.06);tone(5400,5000,.06,'sine',.05,.18);}
else if(F&&F.sp==='dart'){for(let k=0;k<9;k++)tone(4200,4000,.018,'square',.012,k*.035);}
else if(F&&F.sp==='flying'){for(let k=0;k<4;k++)tone(1800,1500,.03,'square',.02,k*.06);}
else{tone(2400,1900,.09,'triangle',.05);tone(2400,1900,.09,'triangle',.05,.16);}}
else if(kind==='squeak'){tone(900,1500,.12,'sawtooth',.04);tone(1500,800,.25,'sawtooth',.035,.12);}
else if(kind==='mist'){noise(.6,.12,5000);}
else if(kind==='drip'){tone(1400,2600,.05,'sine',.03);}
else if(kind==='tap'){tone(300,180,.05,'triangle',.08);noise(.05,.08,2000);}
else if(kind==='note'){tone(880,880,.12,'sine',.05);tone(1320,1320,.2,'sine',.04,.1);}}};
}

// ---------------------------------------------------------------- GL
function createGL(gl){
const ext=gl.getExtension('OES_element_index_uint');
const sh=(t,s)=>{const o=gl.createShader(t);gl.shaderSource(o,s);gl.compileShader(o);if(!gl.getShaderParameter(o,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(o));return o;};
const prog=gl.createProgram();gl.attachShader(prog,sh(gl.VERTEX_SHADER,VS));gl.attachShader(prog,sh(gl.FRAGMENT_SHADER,FS));
gl.bindAttribLocation(prog,0,'aPos');gl.linkProgram(prog);if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(prog));
const A=['aPos','aNrm','aCol','aAux'].map(n=>gl.getAttribLocation(prog,n));
const U={};for(const n of ['uTorch','uProj','uView','uCam','uAmb','uKeyC','uLdir','uTime','uDay','uHum','uMist','uAlpha','uHaze','uNear','uTank','uDrop','uFrog'])U[n]=gl.getUniformLocation(prog,n);
const meshes=new Set();
function mesh(dynamic){const m={vb:[gl.createBuffer(),gl.createBuffer(),gl.createBuffer(),gl.createBuffer()],ib:gl.createBuffer(),count:0,dynamic,u32:!!ext};meshes.add(m);return m;}
function upload(m,B){const n=B.n,u=m.dynamic?gl.DYNAMIC_DRAW:gl.STATIC_DRAW;
const arrs=[B.P.subarray(0,n*3),B.N.subarray(0,n*3),B.C.subarray(0,n*3),B.A.subarray(0,n*4)];
for(let k=0;k<4;k++){gl.bindBuffer(gl.ARRAY_BUFFER,m.vb[k]);gl.bufferData(gl.ARRAY_BUFFER,arrs[k],u);}
gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,m.ib);
if(ext)gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,B.I.subarray(0,B.ni),u);else gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(B.I.subarray(0,B.ni)),u);
m.count=B.ni;return m;}
function draw(m){if(!m||!m.count)return 0;const sizes=[3,3,3,4];
for(let k=0;k<4;k++){if(A[k]<0)continue;gl.bindBuffer(gl.ARRAY_BUFFER,m.vb[k]);gl.enableVertexAttribArray(A[k]);gl.vertexAttribPointer(A[k],sizes[k],gl.FLOAT,false,0,0);}
gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,m.ib);gl.drawElements(gl.TRIANGLES,m.count,ext?gl.UNSIGNED_INT:gl.UNSIGNED_SHORT,0);return m.count/3;}
function free(m){if(!m)return;for(const b of m.vb)gl.deleteBuffer(b);gl.deleteBuffer(m.ib);meshes.delete(m);}
function dispose(){for(const m of [...meshes])free(m);gl.deleteProgram(prog);}
return {gl,prog,U,mesh,upload,draw,free,dispose};}
// ---- depth of field: the scene goes to a texture, then a gather blur by circle of confusion
const POST_VS=`attribute vec2 aP;varying vec2 vU;void main(){vU=aP*.5+.5;gl_Position=vec4(aP,0.,1.);}`;
const POST_FS=`precision highp float;varying vec2 vU;uniform sampler2D uC,uD;uniform vec2 uPx;uniform float uNear,uFar,uFocus,uAp,uMax;
float lin(float d){float z=d*2.-1.;return 2.*uNear*uFar/(uFar+uNear-z*(uFar-uNear));}
float coc(float z){return clamp(abs(z-uFocus)/z*uAp,0.,1.)*uMax;}
void main(){float z0=lin(texture2D(uD,vU).r),c0=coc(z0);vec3 acc=texture2D(uC,vU).rgb;float wsum=1.;
for(int i=0;i<24;i++){float fi=float(i),a=fi*2.39996,r=sqrt((fi+.5)/24.);vec2 o=vec2(cos(a),sin(a))*r;
vec2 uv=vU+o*uMax*uPx;float z=lin(texture2D(uD,uv).r),c=coc(z);
float w=smoothstep(r*uMax-1.,r*uMax+.5,z<z0?c:min(c,c0));acc+=texture2D(uC,uv).rgb*w;wsum+=w;}
gl_FragColor=vec4(acc/wsum,1.);}`;
function createPost(gl){
const dt=gl.getExtension('WEBGL_depth_texture');if(!dt)return null;
const sh=(t,s)=>{const o=gl.createShader(t);gl.shaderSource(o,s);gl.compileShader(o);if(!gl.getShaderParameter(o,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(o));return o;};
let prog;try{prog=gl.createProgram();gl.attachShader(prog,sh(gl.VERTEX_SHADER,POST_VS));gl.attachShader(prog,sh(gl.FRAGMENT_SHADER,POST_FS));gl.bindAttribLocation(prog,0,'aP');gl.linkProgram(prog);if(!gl.getProgramParameter(prog,gl.LINK_STATUS))return null;}catch(e){return null;}
const U={};for(const n of ['uC','uD','uPx','uNear','uFar','uFocus','uAp','uMax'])U[n]=gl.getUniformLocation(prog,n);
const quad=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,quad);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);
let fb=null,ct=null,dtex=null,w=0,h=0,ok=false;
function size(W,H){if(W===w&&H===h&&fb)return ok;w=W;h=H;
if(fb){gl.deleteFramebuffer(fb);gl.deleteTexture(ct);gl.deleteTexture(dtex);}
fb=gl.createFramebuffer();ct=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,ct);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
for(const [k,v] of [[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v);
dtex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,dtex);gl.texImage2D(gl.TEXTURE_2D,0,gl.DEPTH_COMPONENT,w,h,0,gl.DEPTH_COMPONENT,gl.UNSIGNED_INT,null);
for(const [k,v] of [[gl.TEXTURE_MIN_FILTER,gl.NEAREST],[gl.TEXTURE_MAG_FILTER,gl.NEAREST],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v);
gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,ct,0);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,dtex,0);
ok=gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE;gl.bindFramebuffer(gl.FRAMEBUFFER,null);return ok;}
function begin(W,H){if(!size(W,H))return false;gl.bindFramebuffer(gl.FRAMEBUFFER,fb);return true;}
function end(p){gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,w,h);gl.disable(gl.DEPTH_TEST);gl.disable(gl.BLEND);gl.useProgram(prog);
gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,ct);gl.uniform1i(U.uC,0);gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,dtex);gl.uniform1i(U.uD,1);gl.activeTexture(gl.TEXTURE0);
gl.uniform2f(U.uPx,1/w,1/h);gl.uniform1f(U.uNear,p.near);gl.uniform1f(U.uFar,p.far);gl.uniform1f(U.uFocus,p.focus);gl.uniform1f(U.uAp,p.ap);gl.uniform1f(U.uMax,p.max);
for(let k=1;k<8;k++)gl.disableVertexAttribArray(k);gl.bindBuffer(gl.ARRAY_BUFFER,quad);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);gl.enable(gl.DEPTH_TEST);}
function dispose(){if(fb){gl.deleteFramebuffer(fb);gl.deleteTexture(ct);gl.deleteTexture(dtex);}gl.deleteBuffer(quad);gl.deleteProgram(prog);}
return {begin,end,dispose};}

// ---------------------------------------------------------------- capture: a still PNG, or a short looping GIF
// The GIF encoder is self-contained: a median-cut palette over all frames, light ordered dither, LZW.
function medianCut(samples,n){ // samples: Uint8Array rgb triples -> palette [[r,g,b]...]
let boxes=[{s:0,e:samples.length/3}];const idx=new Uint32Array(samples.length/3);for(let i=0;i<idx.length;i++)idx[i]=i;
const range=(b)=>{let mn=[255,255,255],mx=[0,0,0];for(let i=b.s;i<b.e;i++){const o=idx[i]*3;for(let c=0;c<3;c++){const v=samples[o+c];if(v<mn[c])mn[c]=v;if(v>mx[c])mx[c]=v;}}
const r=[mx[0]-mn[0],mx[1]-mn[1]*1.2,mx[2]-mn[2]*.8];const ch=r[0]>=r[1]&&r[0]>=r[2]?0:r[1]>=r[2]?1:2;return {ch,w:r[ch]*(b.e-b.s)};};
while(boxes.length<n){let bi=-1,bw=0,bc=0;for(let i=0;i<boxes.length;i++){const b=boxes[i];if(b.e-b.s<2)continue;const r=range(b);if(r.w>bw){bw=r.w;bi=i;bc=r.ch;}}
if(bi<0)break;const b=boxes[bi];const sub=Array.from(idx.subarray(b.s,b.e));sub.sort((x,y)=>samples[x*3+bc]-samples[y*3+bc]);idx.set(sub,b.s);
const m=(b.s+b.e)>>1;boxes.splice(bi,1,{s:b.s,e:m},{s:m,e:b.e});}
return boxes.map(b=>{let r=0,g=0,bl=0;const k=b.e-b.s;for(let i=b.s;i<b.e;i++){const o=idx[i]*3;r+=samples[o];g+=samples[o+1];bl+=samples[o+2];}return [Math.round(r/k),Math.round(g/k),Math.round(bl/k)];});}
function gifEncode(frames,w,h,delayCs){ // frames: array of Uint8ClampedArray rgba
const step=Math.max(1,Math.floor(frames.length*w*h/60000));const S=[];
for(const f of frames)for(let i=0;i<w*h;i+=step){const o=i*4;S.push(f[o],f[o+1],f[o+2]);}
const pal=medianCut(Uint8Array.from(S),256);while(pal.length<256)pal.push([0,0,0]);
const cache=new Int16Array(32768).fill(-1);
const near=(r,g,b)=>{const key=(r>>3)<<10|(g>>3)<<5|(b>>3);let c=cache[key];if(c>=0)return c;let bd=1e9;
for(let i=0;i<256;i++){const p=pal[i],dr=p[0]-r,dg=p[1]-g,db=p[2]-b,d=dr*dr*2+dg*dg*4+db*db*3;if(d<bd){bd=d;c=i;}}cache[key]=c;return c;};
const BY=[0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5];
const out=[];const b8=(v)=>out.push(v&255),b16=(v)=>{out.push(v&255,(v>>8)&255);};const str=(s)=>{for(const c of s)out.push(c.charCodeAt(0));};
str('GIF89a');b16(w);b16(h);b8(0xF7);b8(0);b8(0);for(const p of pal)out.push(p[0],p[1],p[2]);
str('!\xFF\x0BNETSCAPE2.0');out.push(3,1,0,0,0);
for(const f of frames){out.push(0x21,0xF9,4,4);b16(delayCs);out.push(0,0);out.push(0x2C);b16(0);b16(0);b16(w);b16(h);b8(0);
const px=new Uint8Array(w*h);for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=y*w+x,o=i*4,d=(BY[(y&3)*4+(x&3)]-7.5)*.9;
px[i]=near(Math.max(0,Math.min(255,f[o]+d))|0,Math.max(0,Math.min(255,f[o+1]+d))|0,Math.max(0,Math.min(255,f[o+2]+d))|0);}
lzw(px,8,out);}
out.push(0x3B);return new Uint8Array(out);}
function lzw(px,minCode,out){out.push(minCode);const clear=1<<minCode,eoi=clear+1;let size=minCode+1,next=eoi+1;const dict=new Map();
const buf=[];let cur=0,nb=0;const emit=(c)=>{cur|=c<<nb;nb+=size;while(nb>=8){buf.push(cur&255);cur>>>=8;nb-=8;}};
emit(clear);let w=px[0];for(let i=1;i<px.length;i++){const k=px[i],key=w*4096+k;const v=dict.get(key);if(v!==undefined){w=v;continue;}
emit(w);if(next<4096){dict.set(key,next++);if(next>(1<<size)&&size<12)size++;}else{emit(clear);dict.clear();size=minCode+1;next=eoi+1;}w=k;}
emit(w);emit(eoi);if(nb>0)buf.push(cur&255);
for(let i=0;i<buf.length;i+=255){const n=Math.min(255,buf.length-i);out.push(n);for(let j=0;j<n;j++)out.push(buf[i+j]);}out.push(0);}
function saveBlob(blob,name,hook){if(hook&&hook(blob,name)===false)return;const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.style.display='none';document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove();},4000);}

// ---------------------------------------------------------------- the game: tanks, camera, tending, journal
const DAYLEN=170,NIGHTLEN=130;
const TANKS=[
{id:'stream',hab:'stream',frogs:['glass','glass'],title:'Glass frogs',unlock:0},
{id:'grotto',hab:'grotto',frogs:['mossy'],title:'Mossy frog',unlock:0},
{id:'dune',hab:'dune',frogs:['rain','rain'],title:'Rain frogs',unlock:0},
{id:'canopy',hab:'canopy',frogs:['flying'],title:'Flying frog',unlock:0},
{id:'lagoon',hab:'lagoon',frogs:['redeye','redeye','dart'],title:'Red-eyes',unlock:4},
{id:'litter',hab:'litter',frogs:['horned','pacman'],title:'Ambushers',unlock:8},
{id:'chaco',hab:'chaco',frogs:['waxy'],title:'Monkey frog',unlock:12},
{id:'blackwater',hab:'blackwater',frogs:['pipa'],title:'Flat toad',unlock:16,food:'worms'}
];
const CSS=`
.fg-root{position:relative;width:100%;height:100%;overflow:hidden;background:#070807;font:14px/1.35 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;color:#e8eadf;user-select:none;-webkit-user-select:none;touch-action:none;outline:none}
.fg-root canvas{position:absolute;inset:0;width:100%;height:100%;display:block}
.fg-ui{position:absolute;inset:0;pointer-events:none;transition:opacity .4s}
.fg-ui.fg-hide{opacity:0}
.fg-top{position:absolute;left:12px;top:10px;right:12px;display:flex;gap:8px;align-items:flex-start;justify-content:space-between}
.fg-card{pointer-events:auto;background:rgba(10,14,11,.62);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);border:1px solid rgba(200,220,190,.12);border-radius:12px;padding:8px 12px;max-width:min(420px,70vw)}
.fg-card h1{font-size:16px;margin:0;font-weight:650;letter-spacing:.2px}
.fg-card .fg-lat{font-style:italic;opacity:.65;font-size:12px}
.fg-card p{margin:6px 0 0;font-size:12.5px;opacity:.85;display:none}
.fg-card.fg-open p{display:block}
.fg-bar{position:absolute;left:0;right:0;bottom:max(10px,env(safe-area-inset-bottom));display:flex;justify-content:center;gap:6px;flex-wrap:wrap;padding:0 8px}
.fg-btn{pointer-events:auto;min-width:44px;height:44px;padding:0 12px;border-radius:22px;border:1px solid rgba(200,220,190,.16);background:rgba(10,14,11,.62);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);color:#e8eadf;font:inherit;font-size:13px;display:flex;align-items:center;gap:6px;cursor:pointer}
.fg-btn:active{transform:scale(.96)}
.fg-btn.fg-on{background:rgba(120,170,90,.35)}
.fg-btn b{font-size:17px;font-weight:400}
.fg-meter{pointer-events:auto;display:flex;flex-direction:column;gap:5px;font-size:11.5px;min-width:150px}
.fg-m{display:flex;align-items:center;gap:6px}.fg-m span{width:58px;opacity:.75}
.fg-track{position:relative;flex:1;height:6px;border-radius:3px;background:rgba(255,255,255,.1)}
.fg-fill{position:absolute;left:0;top:0;bottom:0;border-radius:3px;background:#8fc46a}
.fg-band{position:absolute;top:-2px;bottom:-2px;border:1px solid rgba(255,255,255,.35);border-radius:4px}
.fg-tabs{position:absolute;left:50%;transform:translateX(-50%);top:10px;display:flex;gap:4px}
.fg-tab{pointer-events:auto;padding:6px 10px;border-radius:16px;background:rgba(10,14,11,.5);border:1px solid rgba(200,220,190,.12);font-size:12px;cursor:pointer;color:#e8eadf}
.fg-tab.fg-cur{background:rgba(140,190,110,.35)}
.fg-toast{position:absolute;left:50%;top:22%;transform:translate(-50%,0);background:rgba(16,22,14,.8);border:1px solid rgba(180,220,150,.3);padding:10px 16px;border-radius:14px;font-size:14px;opacity:0;transition:opacity .5s,transform .5s;pointer-events:none;text-align:center}
.fg-toast.fg-show{opacity:1;transform:translate(-50%,-8px)}
.fg-panel{position:absolute;right:10px;top:60px;bottom:72px;width:min(360px,calc(100% - 20px));overflow:auto;background:rgba(10,14,11,.82);backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);border:1px solid rgba(200,220,190,.14);border-radius:14px;padding:12px 14px;pointer-events:auto;display:none}
.fg-panel.fg-open{display:block}
.fg-panel h2{font-size:15px;margin:2px 0 8px}.fg-panel h3{font-size:13px;margin:12px 0 4px;opacity:.9}
.fg-strip{display:flex;gap:4px;overflow-x:auto;margin:4px 0 6px}.fg-strip img{height:62px;border-radius:5px;flex:none;box-shadow:0 1px 4px #0008}.fg-mo{display:flex;gap:8px;font-size:12.5px;padding:3px 0;opacity:.55}.fg-mo.fg-got{opacity:1}.fg-mo i{font-style:normal;width:16px}
.fg-hint{position:absolute;left:50%;bottom:70px;transform:translateX(-50%);font-size:12px;opacity:.6;text-align:center;pointer-events:none;white-space:nowrap}
.fg-rec{position:absolute;right:14px;top:14px;width:12px;height:12px;border-radius:6px;background:#e33;display:none}
.fg-rec.fg-on{display:block;animation:fgb 1s infinite}@keyframes fgb{50%{opacity:.3}}
@media (max-width:1180px){.fg-tabs{top:auto;bottom:64px}.fg-hint{bottom:104px}}
@media (max-width:600px){.fg-btn span{display:none}.fg-btn{padding:0;min-width:42px;height:42px;flex:0 0 auto}.fg-bar{flex-wrap:nowrap;justify-content:flex-start;overflow-x:auto;gap:5px;scrollbar-width:none;-webkit-overflow-scrolling:touch}.fg-bar::-webkit-scrollbar{display:none}.fg-tabs{top:auto;bottom:62px;left:0;right:0;transform:none;justify-content:flex-start;overflow-x:auto;padding:0 8px;scrollbar-width:none}.fg-tab{flex:0 0 auto}.fg-hint{bottom:100px;white-space:normal;width:90%}.fg-meter{min-width:110px}.fg-card h1{font-size:14px}.fg-top{gap:6px}}
@media (max-width:600px) and (min-width:470px){.fg-bar{justify-content:center}}
@media (max-width:489px){.fg-bar{flex-wrap:wrap;justify-content:center;overflow:visible;left:50%;right:auto;transform:translateX(-50%);width:236px;padding:0}.fg-tabs{bottom:108px}.fg-hint{bottom:150px}}
`;
function create(container,opts={}){
const storageKey=opts.storageKey||'frogglass.v1';
const store=opts.storage===null?null:(opts.storage||(()=>{try{return window.localStorage;}catch(e){return null;}})());
let save={tank:'stream',journal:{},tanks:{},seen:0,sound:true};
try{const s=store&&store.getItem(storageKey);if(s)save={...save,...JSON.parse(s)};}catch(e){}
const persist=()=>{try{store&&store.setItem(storageKey,JSON.stringify(save));}catch(e){}};
// DOM
const root=document.createElement('div');root.className='fg-root';root.tabIndex=0;
const style=document.createElement('style');style.textContent=CSS;root.appendChild(style);
const canvas=document.createElement('canvas');root.appendChild(canvas);
const ui=document.createElement('div');ui.className='fg-ui';root.appendChild(ui);
ui.innerHTML=`<div class="fg-top"><div class="fg-card"><h1></h1><div class="fg-lat"></div><p></p></div>
<div class="fg-card fg-meter"><div class="fg-m"><span>Humidity</span><div class="fg-track"><div class="fg-band"></div><div class="fg-fill" data-k="hum"></div></div></div>
<div class="fg-m"><span>Flies</span><div class="fg-track"><div class="fg-fill" data-k="flies" style="background:#c9b56a"></div></div></div>
<div class="fg-m"><span>Journal</span><div class="fg-track"><div class="fg-fill" data-k="jr" style="background:#8fb7d0"></div></div></div>
<div class="fg-m fg-clock" data-k="clock" style="opacity:.75;cursor:pointer"></div></div></div>
<div class="fg-tabs"></div><div class="fg-hint">drag to look · scroll or pinch to zoom · double-tap a frog to follow it</div>
<div class="fg-toast"></div><div class="fg-panel"></div><div class="fg-rec"></div>
<div class="fg-bar">
<button class="fg-btn" data-a="mist"><b>💧</b><span>Mist</span></button>
<button class="fg-btn" data-a="feed"><b>🪰</b><span>Flies</span></button>
<button class="fg-btn" data-a="light"><b>☀</b><span>Lights</span></button>
<button class="fg-btn" data-a="tap"><b>✋</b><span>Tap glass</span></button>
<button class="fg-btn" data-a="follow"><b>🐸</b><span>Follow</span></button>
<button class="fg-btn" data-a="journal"><b>📖</b><span>Journal</span></button>
<button class="fg-btn" data-a="photo"><b>👁</b><span>Clear view</span></button>
<button class="fg-btn" data-a="snap"><b>📷</b><span>Photo</span></button>
<button class="fg-btn" data-a="gif"><b>🎞</b><span>GIF</span></button>
${opts.onClose?'<button class="fg-btn" data-a="close"><b>✕</b></button>':''}
</div>`;
container.appendChild(root);
const $=(s)=>ui.querySelector(s);
const gl=canvas.getContext('webgl',{antialias:true,alpha:false,powerPreference:'high-performance'})||canvas.getContext('experimental-webgl');
if(!gl){ui.innerHTML='<div class="fg-card" style="margin:20px">WebGL is not available here.</div>';return {dispose(){root.remove();}};}
const R=createGL(gl);const U=R.U;let post=null;try{post=createPost(gl);}catch(e){post=null;}
const sound=createSound();sound.on=save.sound!==false;
// ---- tank state
let tank=null,hab=null,world=null,frogs=[],rnd=rngFrom(77),meshes={},follow=null;
const dyn={o:R.mesh(true),t:R.mesh(true),f:R.mesh(true),l:R.mesh(true)},BL=Builder(20000),BO=Builder(40000),BT=Builder(20000),BF=Builder(2000);
const mobile=matchMedia&&matchMedia('(pointer:coarse)').matches;
function buildEggs(re){if(re&&meshes.eggs)R.free(meshes.eggs);
const eggsB=Builder(2048);if(hab.eggs){const L=hab.leaves[hab.eggs.leaf];const r2=rngFrom(5);
for(let k=0;k<hab.eggs.n;k++){const u=hab.eggs.u+(r2()-.5)*.12,v=hab.eggs.v+(r2()-.5)*.25,f=leafFrame(L,u,v);const cl=hab.eggs.clutch?1:0,r=(cl?.0027:.0021)+r2()*.0004;
sphere(eggsB,madd(f.p,f.n,cl?r*.7:-r*.8),r,[1,0,0],17,10,6);}eggsB.normals();}
meshes.eggs=R.upload(R.mesh(false),eggsB);}
function loadTank(id){
const T=TANKS.find(t=>t.id===id)||TANKS[0];tank=T;save.tank=T.id;
{const w=T.food==='worms';ui.querySelector('[data-a=feed] span').textContent=w?'Worms':'Flies';ui.querySelector('[data-a=feed] b').textContent=w?'🪱':'🪰';const m=ui.querySelector('[data-k=flies]');if(m)m.parentNode.previousElementSibling.textContent=w?'Food':'Flies';}
for(const k in meshes)R.free(meshes[k]);
hab=createHabitatInstance(T.hab,11+TANKS.indexOf(T));
world=createWorld(hab,5);world.sound=(k,F)=>{if(F&&camDist(F)>1.2)return;sound.play(k,F);};
const st=save.tanks[T.id]||{};world.hum=st.hum??.75;world.night=st.night??false;world.day=world.night?0:1;world.humLo=hab.humTarget[0];
world.clock=st.clock??(world.night?DAYLEN:DAYLEN-45); // a first visit opens lit, and the lights go down soon afterdryT=0;
rnd=rngFrom(101+TANKS.indexOf(T));frogs=T.frogs.map((sp,i)=>createFrog(sp,hab,rnd,i));
if(T.id==='stream'&&frogs[0])frogs[0].gravid=false;
for(const F of frogs)F.subCol=hab.sub==='sand'?[.72,.61,.46,12]:[.17,.12,.08,13];
world.addFlies(5);
meshes.scene=R.upload(R.mesh(false),buildScene(hab,mobile));
leafSig=null;buildEggs();
const wB=buildWater(hab,mobile);meshes.water=R.upload(R.mesh(false),wB);
meshes.glass=R.upload(R.mesh(false),buildGlass(hab));
const rB=buildRoom(hab,mobile);rB.normals();meshes.room=R.upload(R.mesh(false),rB);
cam.target=[0,hab.H*.38,0];const asp=root.clientWidth/Math.max(1,root.clientHeight);cam.goal={yaw:.0,pitch:.12,dist:Math.max(hab.W/Math.min(1,asp*1.1),hab.H)*1.55};Object.assign(cam,{yaw:cam.goal.yaw,pitch:cam.goal.pitch,dist:cam.goal.dist*1.15});cam.tgoal=cam.target.slice();follow=null;
refreshUI(true);persist();}
// ---- camera
const cam={yaw:0,pitch:.15,dist:1,target:[0,.2,0],tgoal:[0,.2,0],goal:{yaw:0,pitch:.15,dist:1},eye:[0,0,1],view:null,proj:null};
function camEye(){const cp=Math.cos(cam.pitch);return [cam.target[0]+cam.dist*cp*Math.sin(cam.yaw),cam.target[1]+cam.dist*Math.sin(cam.pitch),cam.target[2]+cam.dist*cp*Math.cos(cam.yaw)];}
const frogCentre=F=>add(F.root,mul(F.u,F.S*.15));
const camDist=F=>len(sub(cam.eye,frogCentre(F)));
let idleT=0,occT=0;const poke=()=>{idleT=0;};
// is anything (branch, leaf) between the eye and the frog?
function segDist(a,b,c,d){const u=sub(b,a),v=sub(d,c),w=sub(a,c);const A=dot(u,u),B=dot(u,v),C=dot(v,v),D=dot(u,w),E=dot(v,w),den=A*C-B*B;
let sc=den>1e-12?clamp((B*E-C*D)/den,0,1):0,tc=C>1e-12?clamp((B*sc+E)/C,0,1):0;sc=A>1e-12?clamp((B*tc-D)/A,0,1):0;return len(sub(add(a,mul(u,sc)),add(c,mul(v,tc))));}
function ptSeg(p,a,b){const ab=sub(b,a),t=clamp(dot(sub(p,a),ab)/Math.max(1e-12,dot(ab,ab)),0,1);return [len(sub(p,add(a,mul(ab,t)))),t];}
function blockedBy(eye,F){let n=0;const c0=frogCentre(F);for(const off of [[0,0,0],[0,0,-.35],[.3,0,.1],[-.3,0,.1]]){const c=add(c0,mul(add(add(mul(F.r,off[0]),mul(F.u,off[1])),mul(F.f,off[2])),F.S));n+=blockedRay(eye,c,F);}return n;}
function blockedRay(eye,c,F){const end=add(eye,mul(sub(c,eye),.9));let n=0;
for(const B of hab.branches)for(let i=0;i<B.pts.length-1;i++)if(segDist(eye,end,B.pts[i],B.pts[i+1])<B.rad*1.3)n+=2;
for(let li=0;li<hab.leaves.length;li++){if(F.perch&&F.perch.leaf===li)continue;const L=hab.leaves[li];
for(let a=1;a<5;a++)for(const v of [-.5,0,.5]){const [d,t]=ptSeg(leafPoint(L,a/5,v),eye,end);if(t>.05&&d<L.wid*.22){n++;break;}}}
return n;}
function unblock(){if(!follow||pointers.size||idleT<.6)return;const F=follow;const b0=blockedBy(cam.eye,F);if(!b0)return;
const c=frogCentre(F);let best=null;
for(const dy of [.35,-.35,.7,-.7,1.05,-1.05,1.5,-1.5])for(const dp of [0,.3,-.2]){const yaw=cam.goal.yaw+dy,pitch=clamp(cam.goal.pitch+dp,-1.1,1.4),cp=Math.cos(pitch);
let e=[c[0]+cam.dist*cp*Math.sin(yaw),c[1]+cam.dist*Math.sin(pitch),c[2]+cam.dist*cp*Math.cos(yaw)];
e[0]=clamp(e[0],-hab.W/2+.012,hab.W/2-.012);e[1]=Math.min(e[1],hab.H-.02);e[2]=clamp(e[2],-hab.D/2+.035,hab.D/2+.3);
const b=blockedBy(e,F);const cost=b*10+Math.abs(dy)+Math.abs(dp);if(!best||cost<best.cost)best={cost,yaw,pitch,b};if(!b)break;}
if(best&&best.b<=b0*.4){cam.goal.yaw=best.yaw;cam.goal.pitch=best.pitch;}}
function updateCam(dt){
idleT+=dt;if(idleT>25&&save.drift!==false&&!panel.classList.contains('fg-open')){const k=Math.min(1,(idleT-25)/8);cam.goal.yaw+=dt*.035*k;cam.goal.pitch+=Math.sin(idleT*.05)*dt*.004*k;}
const k=1-Math.pow(.0015,dt);
if(follow){const c=frogCentre(follow);cam.tgoal=c;}
cam.target=lerp3(cam.target,cam.tgoal,follow?1-Math.pow(.02,dt):k);
cam.yaw+=angWrap(cam.goal.yaw-cam.yaw)*k;cam.pitch+=(cam.goal.pitch-cam.pitch)*k;cam.dist+=(cam.goal.dist-cam.dist)*k;
let e=camEye();
// following a frog up close: keep the eye inside the box (or just in front of the glass), below the lid
if(follow&&cam.dist<.5){e[0]=clamp(e[0],-hab.W/2+.012,hab.W/2-.012);e[1]=Math.min(e[1],hab.H-.02);e[2]=clamp(e[2],-hab.D/2+.035,hab.D/2+.3);}
// inside the glass: stay above the substrate
if(Math.abs(e[0])<hab.W/2&&Math.abs(e[2])<hab.D/2&&e[1]<hab.H){const g=hab.ground(e[0],e[2])+.006;if(e[1]<g)e[1]=g;}
if(e[1]<-.25)e[1]=-.25;
cam.eye=e;}
function frameFrog(F,distK){const u=F.u,toward=norm(add(mul(u,.75),[0,.25,.55]));
cam.goal.yaw=Math.atan2(toward[0],toward[2]);cam.goal.pitch=clamp(Math.asin(clamp(toward[1],-1,1)),-1.1,1.4);cam.goal.dist=Math.max(.06,F.S*(distK||3.4));}
function camMatrices(){const w=canvas.width,h=canvas.height,near=Math.max(.0015,Math.min(.02,cam.dist*.05));
cam.near=near;cam.proj=m4Persp(.9,w/h,near,30);cam.view=m4Look(cam.eye,cam.target,[0,1,0]);cam.vp=m4Mul(cam.proj,cam.view);}
// ---- input
const pointers=new Map();let lastTap=0,pinch0=null,dragMoved=0;
canvas.addEventListener('pointerdown',ev=>{poke();root.focus({preventScroll:true});sound.ensure();canvas.setPointerCapture(ev.pointerId);pointers.set(ev.pointerId,{x:ev.clientX,y:ev.clientY,x0:ev.clientX,y0:ev.clientY});dragMoved=0;
if(pointers.size===2){const [a,b]=[...pointers.values()];pinch0={d:Math.hypot(a.x-b.x,a.y-b.y),dist:cam.goal.dist,mx:(a.x+b.x)/2,my:(a.y+b.y)/2};}});
canvas.addEventListener('pointermove',ev=>{const p=pointers.get(ev.pointerId);if(!p)return;const dx=ev.clientX-p.x,dy=ev.clientY-p.y;p.x=ev.clientX;p.y=ev.clientY;dragMoved+=Math.abs(dx)+Math.abs(dy);
if(pointers.size===1&&!(ev.buttons&2)&&!ev.shiftKey){cam.goal.yaw-=dx*.006;cam.goal.pitch=clamp(cam.goal.pitch+dy*.005,-1.1,1.45);}
else if(pointers.size===1){pan(dx,dy);}
else if(pointers.size===2&&pinch0){const [a,b]=[...pointers.values()];const d=Math.hypot(a.x-b.x,a.y-b.y);cam.goal.dist=clamp(pinch0.dist*pinch0.d/Math.max(20,d),.045,2.4);
const mx=(a.x+b.x)/2,my=(a.y+b.y)/2;pan(mx-pinch0.mx,my-pinch0.my);pinch0.mx=mx;pinch0.my=my;}});
const up=ev=>{const p=pointers.get(ev.pointerId);pointers.delete(ev.pointerId);if(pointers.size<2)pinch0=null;
if(p&&dragMoved<8&&pointers.size===0){const now=performance.now();if(now-lastTap<330){pick(ev.clientX,ev.clientY);lastTap=0;}else lastTap=now;}};
canvas.addEventListener('pointerup',up);canvas.addEventListener('pointercancel',up);
canvas.addEventListener('contextmenu',e=>e.preventDefault());
canvas.addEventListener('wheel',ev=>{poke();ev.preventDefault();cam.goal.dist=clamp(cam.goal.dist*Math.exp(ev.deltaY*.0012),.045,2.4);},{passive:false});
function pan(dx,dy){if(follow){follow=null;markFollow();}const e=cam.eye,f=norm(sub(cam.target,e)),r=norm(cross(f,[0,1,0])),u=cross(r,f);const s=cam.dist*.0016;
cam.tgoal=add(cam.tgoal,add(mul(r,-dx*s),mul(u,dy*s)));cam.tgoal[0]=clamp(cam.tgoal[0],-hab.W,hab.W);cam.tgoal[1]=clamp(cam.tgoal[1],-.1,hab.H*1.2);cam.tgoal[2]=clamp(cam.tgoal[2],-hab.D,hab.D);}
function project(p){const v=m4MulV(cam.vp,[p[0],p[1],p[2],1]);if(v[3]<=0)return null;const rc=canvas.getBoundingClientRect();return [rc.left+(v[0]/v[3]*.5+.5)*rc.width,rc.top+(.5-v[1]/v[3]*.5)*rc.height,v[3]];}
function pick(x,y){let best=null,bd=80;for(const F of frogs){const s=project(frogCentre(F));if(!s)continue;const d=Math.hypot(s[0]-x,s[1]-y);if(d<bd){bd=d;best=F;}}
if(best){follow=best;frameFrog(best,3.2);toast(SPECIES[best.sp].name);}else{follow=null;cam.tgoal=[0,hab.H*.38,0];}markFollow();}
root.addEventListener('keydown',ev=>{poke();const k=ev.key.toLowerCase();let used=true;
if(k==='arrowleft'||k==='a')cam.goal.yaw+=.12;else if(k==='arrowright'||k==='d')cam.goal.yaw-=.12;
else if(k==='arrowup'||k==='w')cam.goal.pitch=clamp(cam.goal.pitch+.08,-.35,1.45);else if(k==='arrowdown'||k==='s')cam.goal.pitch=clamp(cam.goal.pitch-.08,-.35,1.45);
else if(k==='+'||k==='=')cam.goal.dist=clamp(cam.goal.dist*.85,.045,2.4);else if(k==='-')cam.goal.dist=clamp(cam.goal.dist/.85,.045,2.4);
else if(k===' ')act('mist');else if(k==='f')act('follow');else if(k==='n'||k==='l')act('light');else if(k==='t')act('tap');else if(k==='j')act('journal');else if(k==='h')act('photo');
else if(k==='b'){save.dof=save.dof===false;persist();toast(save.dof!==false?'Lens blur on':'Lens blur off');}
else if(k==='m'){sound.on=!sound.on;save.sound=sound.on;persist();toast(sound.on?'Sound on':'Sound off');}else if(k==='g')act('feed');else if(k==='p')act('snap');else if(k==='r')act('gif');else if(k==='c')act('cycle');else if(k==='[')switchTank(-1);else if(k===']')switchTank(1);else if(k==='escape'){if(panel.classList.contains('fg-open'))panel.classList.remove('fg-open');else if(follow){follow=null;markFollow();}else if(opts.onClose)opts.onClose();}
else used=false;if(used){ev.preventDefault();ev.stopPropagation();}});
// ---- actions
const panel=$('.fg-panel'),recEl=$('.fg-rec');
function act(a){sound.ensure();
if(a==='mist'){world.mistNow();toast('Misted');}
else if(a==='feed'){if(tank.food==='worms'){world.addWorms(5);toast('Bloodworms sinking');}else{world.addFlies(6);toast('Fruit flies released');}}
else if(a==='light'){world.night=!world.night;world.clock=world.night?DAYLEN:0;toast(world.night?'Lights off: the night shift begins':'Lights on');}
else if(a==='cycle'){save.auto=save.auto===false;toast(save.auto!==false?'Day and night turn on their own':'The lights stay as you set them');}
else if(a==='snap'){snapReq=1;}
else if(a==='gif'){if(!rec)startGif();}
else if(a==='tap'){sound.play('tap');for(const F of frogs)startle(F,world,rnd,hab);}
else if(a==='follow'){const i=follow?frogs.indexOf(follow):-1;follow=frogs[(i+1)%frogs.length];frameFrog(follow);toast(SPECIES[follow.sp].name);}
else if(a==='journal'){renderJournal();panel.classList.toggle('fg-open');}
else if(a==='photo'){ui.classList.toggle('fg-hide');}
else if(a==='close'){opts.onClose&&opts.onClose();}
markFollow();refreshUI();}
ui.querySelectorAll('.fg-btn').forEach(b=>b.addEventListener('click',e=>{e.stopPropagation();act(b.dataset.a);}));
ui.addEventListener('pointerdown',e=>{if(ui.classList.contains('fg-hide')){ui.classList.remove('fg-hide');e.stopPropagation();}});
canvas.addEventListener('pointerdown',()=>{});
let cardSp=null;
function markFollow(){ui.querySelector('[data-a=follow]').classList.toggle('fg-on',!!follow);ui.querySelector('[data-a=light] b').textContent=world&&world.night?'☾':'☀';setCard();}
function setCard(force){const sp=follow?follow.sp:null;if(sp===cardSp&&!force)return;cardSp=sp;
const S=SPECIES[sp||tank.frogs[0]];$('.fg-card h1').textContent=sp?S.name:hab.name+' · '+tank.title;
$('.fg-card .fg-lat').textContent=sp?S.latin:[...new Set(tank.frogs)].map(s=>SPECIES[s].latin).join(', ');
const J=save.journal[S===SPECIES[sp]?sp:tank.frogs[0]]||{},todo=(MOMENTS[sp||tank.frogs[0]]||[]).filter(m=>!J[m[0]]).map(m=>m[1]);
$('.fg-card p').innerHTML='';$('.fg-card p').append(S.blurb);if(todo.length){const d=document.createElement('div');d.style.cssText='margin-top:6px;opacity:.75';d.textContent='Still to see: '+todo.join(' · ');$('.fg-card p').append(d);}
$('.fg-card').classList.toggle('fg-open',!!sp&&!narrowCard());}
const narrowCard=()=>root.clientWidth<600;
function switchTank(d){const open=TANKS.filter(t=>unlocked(t));const i=open.indexOf(tank);loadTank(open[(i+d+open.length)%open.length].id);}
const unlocked=t=>jrCount()>=t.unlock||save.all;
// ---- journal
const jrCount=()=>Object.values(save.journal).reduce((a,o)=>a+Object.keys(o).length,0);
const jrTotal=()=>Object.values(MOMENTS).reduce((a,l)=>a+l.length,0);
function award(sp,id){const J=save.journal[sp]||(save.journal[sp]={});if(J[id])return;const m=(MOMENTS[sp]||[]).find(x=>x[0]===id);if(!m)return;
J[id]=Date.now();thumbReq=sp+':'+id;toast('📖 '+SPECIES[sp].name+': '+m[1]);sound.play('note');persist();refreshUI();setCard(true);if(panel.classList.contains('fg-open'))renderJournal();}
function renderJournal(){let h='<h2>Field journal</h2><div style="opacity:.7;font-size:12px">Moments count when they happen in view and close enough to see.</div>';
const here=[...new Set(tank.frogs)],ord=[...here,...SPECIES_ORDER.filter(s=>!here.includes(s))];
for(const sp of ord){if(!MOMENTS[sp])continue;const S=SPECIES[sp];const J=save.journal[sp]||{};const inGame=TANKS.some(t=>t.frogs.includes(sp));if(!inGame)continue;
h+=`<h3>${S.name} <span style="opacity:.5;font-weight:400"><i>${S.latin}</i></span></h3>`;
const th=save.thumbs||{};let strip='';for(const [id] of MOMENTS[sp])if(J[id]&&th[sp+':'+id])strip+=`<img src="${th[sp+':'+id]}" title="${MOMENTS[sp].find(m=>m[0]===id)[1]}">`;if(strip)h+=`<div class="fg-strip">${strip}</div>`;
for(const [id,txt] of MOMENTS[sp])h+=`<div class="fg-mo ${J[id]?'fg-got':''}"><i>${J[id]?'✓':'·'}</i>${txt}</div>`;}
panel.innerHTML=h;}
function witnessed(F){ // is it on screen and close enough to see?
const s=project(frogCentre(F));if(!s)return false;const rc=canvas.getBoundingClientRect();
if(s[0]<rc.left||s[0]>rc.right||s[1]<rc.top||s[1]>rc.bottom)return false;
const px=F.S/(s[2]*Math.tan(.45))*rc.height;return px>14;}
function checkViews(){for(const F of frogs){const d=camDist(F),c=frogCentre(F);
const centred=(()=>{const s=project(c);if(!s)return false;const rc=canvas.getBoundingClientRect();return Math.hypot(s[0]-(rc.left+rc.width/2),s[1]-(rc.top+rc.height/2))<rc.height*.22;})();
if(F.sp==='glass'&&d<F.S*9&&dot(norm(sub(cam.eye,c)),F.u)<-.35)award('glass','heart');
if((F.sp==='mossy'||F.sp==='horned'||F.sp==='pacman')&&d<F.S*3.2+.06&&centred)award(F.sp,'found');
if(F.sp==='flying'&&F.pose.glide>.6&&d<.35)award('flying','webs');
if(F.sp==='pipa'){if(d<F.S*3+.06&&centred)award('pipa','found');if(d<F.S*3+.04&&dot(norm(sub(cam.eye,c)),F.u)>.6)award('pipa','back');}}}
// ---- toasts and UI
let toastT=0;const toastEl=$('.fg-toast');
function toast(t){toastEl.textContent=t;toastEl.classList.add('fg-show');toastT=2.6;}
function refreshUI(full){
if(full){setCard(true);
const tabs=$('.fg-tabs');tabs.innerHTML='';for(const t of TANKS){if(!unlocked(t))continue;const b=document.createElement('div');b.className='fg-tab'+(t===tank?' fg-cur':'');b.textContent=t.title;b.onclick=(e)=>{e.stopPropagation();loadTank(t.id);};tabs.appendChild(b);}
const [lo,hi]=hab.humTarget;const band=$('.fg-band');band.style.left=lo*100+'%';band.style.width=(hi-lo)*100+'%';}
$('[data-k=hum]').style.width=(world.hum*100).toFixed(0)+'%';
$('[data-k=flies]').style.width=Math.min(100,(world.flies.length+world.worms.length*2)*10)+'%';
$('[data-k=jr]').style.width=(jrCount()/jrTotal()*100).toFixed(0)+'%';
const narrow=root.clientWidth<600,auto=save.auto!==false,left=world.night?DAYLEN+NIGHTLEN-world.clock:DAYLEN-world.clock,mm=Math.max(0,Math.ceil(left/60));
$('[data-k=clock]').textContent=(world.night?'☾ Night':'☀ Day')+(auto?' · '+(narrow?'':(world.night?'dawn':'dusk')+' in ')+(left<60?'<1':mm)+' min':' · held');}
$('.fg-card').addEventListener('click',e=>{e.currentTarget.classList.toggle('fg-open');});
$('[data-k=clock]').addEventListener('click',e=>{e.stopPropagation();act('cycle');});
// ---- frame
let leafSig=null,thumbReq=null,timeScale=1,dryT=0,lastDry=-1e9,snapReq=0,rec=null;
let last=performance.now(),raf=0,running=true,scale=1,ema=16,saveT=0,uiT=0,disposed=false;
const dropU=new Float32Array(16),frogU=new Float32Array(16);
function resize(){const dpr=Math.min(window.devicePixelRatio||1,2)*scale;const w=Math.max(1,Math.round(root.clientWidth*dpr)),h=Math.max(1,Math.round(root.clientHeight*dpr));if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}}
function frame(now){if(disposed)return;raf=requestAnimationFrame(frame);
let dt=Math.min(.05,(now-last)/1000)*timeScale;last=now;if(!running)return;
ema=ema*.95+(dt*1000)*.05;
if(ema>26&&scale>.55){scale=Math.max(.55,scale-.05);ema=18;}else if(ema<15&&scale<1){scale=Math.min(1,scale+.02);ema=17;}
resize();
// day and night turn by themselves unless held
if(save.auto!==false){world.clock=(world.clock+dt)%(DAYLEN+NIGHTLEN);const n=world.clock>=DAYLEN;if(n!==world.night){world.night=n;toast(n?'Dusk: the lights go down':'Dawn: the lights come up');}}
if(world.hum<world.humLo){dryT+=dt;if(dryT>6&&now-lastDry>60000){lastDry=now;toast('The tank is drying out: the frogs are hiding. Mist it.');}}else dryT=0;
// simulate
const sub_=Math.ceil(dt/.02);for(let s=0;s<sub_;s++){const h=dt/sub_;world.step(h);stepLeaves(h);for(const F of frogs){stepFrog(F,hab,h,world,rnd);}}
for(const F of frogs){for(const e of F.events){if(witnessed(F))award(F.sp,e);}F.events.length=0;}
occT-=dt;if(occT<0){occT=.5;unblock();}
updateCam(dt);camMatrices();checkViews();
sound.ambient({water:hab.pools.length?1:0,mist:world.mist,night:1-world.day,dt});
toastT-=dt;if(toastT<0)toastEl.classList.remove('fg-show');
uiT-=dt;if(uiT<0){uiT=.5;refreshUI();}
saveT-=dt;if(saveT<0){saveT=10;save.tanks[tank.id]={hum:world.hum,night:world.night,clock:world.clock};persist();}
render(now/1000);
if(thumbReq){try{const W=144,H=Math.round(W*canvas.height/canvas.width),c2=document.createElement('canvas');c2.width=W;c2.height=H;c2.getContext('2d').drawImage(canvas,0,0,W,H);(save.thumbs||(save.thumbs={}))[thumbReq]=c2.toDataURL('image/jpeg',.62);persist();}catch(e){}thumbReq=null;}
if(snapReq){snapReq=0;canvas.toBlob(b=>{if(b){saveBlob(b,'frogglass-'+tank.id+'-'+Date.now()+'.png',opts.onCapture);toast('📷 Photo saved');}},'image/png');}
if(rec)recFrame(dt);}
// ---- GIF: about five seconds at 12.5 fps, 480 px wide
function startGif(){const W=Math.min(480,canvas.width),H=Math.round(W*canvas.height/canvas.width/2)*2;const c2=document.createElement('canvas');c2.width=W;c2.height=H;
rec={c2,x:c2.getContext('2d',{willReadFrequently:true}),W,H,frames:[],acc:0,n:62};recEl.classList.add('fg-on');toast('🎞 Recording five seconds…');}
function recFrame(dt){rec.acc+=dt;if(rec.acc<.08&&rec.frames.length)return;rec.acc=0;rec.x.drawImage(canvas,0,0,rec.W,rec.H);rec.frames.push(rec.x.getImageData(0,0,rec.W,rec.H).data);
if(rec.frames.length>=rec.n){const R0=rec;rec=null;recEl.classList.remove('fg-on');toast('🎞 Making the GIF…');
setTimeout(()=>{const bytes=gifEncode(R0.frames,R0.W,R0.H,8);saveBlob(new Blob([bytes],{type:'image/gif'}),'frogglass-'+tank.id+'-'+Date.now()+'.gif',opts.onCapture);toast('🎞 GIF saved');},30);}}
function render(time){
const w=canvas.width,h=canvas.height;
const fc=follow?len(sub(cam.eye,frogCentre(follow))):cam.dist;const dofOn=post&&save.dof!==false&&fc<.38&&post.begin(w,h);
gl.viewport(0,0,w,h);
gl.clearColor(.02,.02,.02,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.disable(gl.CULL_FACE);
gl.useProgram(R.prog);
const day=world.day;
const keyC=lerp3([.38,.46,.68],mul(hab.key,1.05),day),amb=lerp3([.30,.37,.52],hab.amb,day);
gl.uniformMatrix4fv(U.uProj,false,cam.proj);gl.uniformMatrix4fv(U.uView,false,cam.view);
gl.uniform3fv(U.uCam,cam.eye);gl.uniform3fv(U.uAmb,amb);gl.uniform3fv(U.uKeyC,keyC);gl.uniform3fv(U.uLdir,norm([-.22,1,.38]));
gl.uniform1f(U.uTorch,(1-day)*.9);gl.uniform1f(U.uTime,time);gl.uniform1f(U.uDay,day);gl.uniform1f(U.uHum,world.hum);gl.uniform1f(U.uMist,world.mist);gl.uniform1f(U.uAlpha,1);
gl.uniform1f(U.uHaze,.25+.35*world.hum);gl.uniform4f(U.uTank,hab.W,hab.D,hab.H,0);
dropU.fill(0);world.ripples.slice(-4).forEach((r,k)=>dropU.set([r.x,r.z,r.t,1],k*4));gl.uniform4fv(U.uDrop,dropU);
frogU.fill(0);frogs.slice(0,4).forEach((F,k)=>{const c=add(F.root,mul(F.u,F.S*.1));frogU.set([c[0],c[1],c[2],F.S*(F.pose.burrow>.9?0:.75)],k*4);});gl.uniform4fv(U.uFrog,frogU);
// dynamic meshes
{let sig='';for(const L of hab.leaves)if(L.live)sig+=(L.bend*400|0)+',';
if(sig!==leafSig){leafSig=sig;BL.reset();for(const L of hab.leaves)if(L.live)leafMesh(BL,L,L.hero?(mobile?18:24):(mobile?8:16),L.hero?(mobile?9:12):(mobile?4:8));BL.normals();R.upload(dyn.l,BL);
if(hab.eggs){const b=hab.leaves[hab.eggs.leaf].bend;if(Math.abs(b-(hab._eggB||0))>.004){hab._eggB=b;buildEggs(true);}}}}
BO.reset();BT.reset();BF.reset();
for(const F of frogs){updSurf(F);const d=camDist(F);if(F.pose.burrow>=.999)continue;const lod=d<.4?2:d<1.1?1:0;buildFrog(BO,BT,F,lod);}
buildLife(BO,BT);
BO.normals();
// keep flat normals on webs etc fine; translucent builder too
BT.normals();
R.upload(dyn.o,BO);R.upload(dyn.t,BT);R.upload(dyn.f,BF);
gl.disable(gl.BLEND);
R.draw(meshes.room);R.draw(meshes.scene);R.draw(dyn.l);R.draw(dyn.o);
gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
R.draw(meshes.water);R.draw(meshes.eggs);R.draw(dyn.t);
gl.depthMask(false);R.draw(meshes.glass);R.draw(dyn.f);gl.depthMask(true);
gl.disable(gl.BLEND);
if(dofOn){const k=clamp((.38-fc)/.1,0,1);post.end({near:cam.near,far:30,focus:fc,ap:clamp(.15/fc,.3,2.5)*k,max:Math.max(2,(mobile?6:10)*h/800)});}}
// leaves are damped springs: a sitting frog's weight bends them, landings and take-offs kick them, mist flutters them
function stepLeaves(dt){const load=new Map();
for(const F of frogs){const P=F.perch;if(!P||(P.kind!=='leafTop'&&P.kind!=='leafUnder'))continue;if(F.state==='move'&&!(F.move&&F.move.leafPath))continue;
load.set(P.leaf,(load.get(P.leaf)||0)+F.S*(.3+.7*(P.u||.5))*(P.kind==='leafUnder'?.8:1));}
for(let i=0;i<hab.leaves.length;i++){const L=hab.leaves[i];if(!L.live)continue;const st=Math.sqrt(.13/L.len);
const target=Math.min(.5,(load.get(i)||0)*4.6*st);const K=60*st,C=Math.sqrt(K)*.36;
if(world.mist>.05&&rnd()<dt*4*world.mist)L.bv+=(rnd()-.35)*.35*world.mist;
L.bv+=(-K*(L.bend-target)-C*L.bv)*dt;L.bend=clamp(L.bend+L.bv*dt,-.4,.8);}}
// what each frog is standing on, refitted when it settles somewhere new
function updSurf(F){if((F.state==='move'&&!(F.move&&F.move.leafPath))||!F.perch||F.pose.air){F.surf=null;F._sk=null;return;}
const key=F.root[0].toFixed(4)+F.root[1].toFixed(4)+F.root[2].toFixed(4)+F.f[0].toFixed(2);if(F._sk===key)return;F._sk=key;
const P=F.perch,pts=[];
if(P.kind==='leafTop'||P.kind==='leafUnder'){const L=hab.leaves[P.leaf];const du=Math.min(.35,F.S*1.3/L.len),dv=Math.min(.9,F.S*1.6/(L.wid*.5+1e-4));
for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++){const u=clamp(P.u+i*du*.5,.02,.98),v=clamp(P.v+j*dv*.5,-.98,.98);pts.push(leafPoint(L,u,v));}}
else if(P.kind==='ground'||P.kind==='rock'){for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++){const x=F.root[0]+(F.r[0]*i+F.f[0]*j)*F.S*.35,z=F.root[2]+(F.r[2]*i+F.f[2]*j)*F.S*.35;pts.push([x,hab.ground(x,z),z]);}}
else{F.surf=null;return;}
F.surf=fitSurface(F,pts);}
// beads, drips, flies, mist puffs
function buildLife(BO,BT){
for(const b of world.beads){const r=b.r;if(b.state==='hang'){const p=leafPoint(b.L,1,0);sphere(BT,[p[0],p[1]-r*.9,p[2]],r,[1,1,1],16,10,7,[1,1.15,1]);continue;}
const f=leafFrame(b.L,b.u,b.v);const d=len(sub(cam.eye,f.p));if(d>.6)continue;const t0=Math.abs(f.n[1])<.9?norm(cross(f.n,[0,1,0])):[1,0,0],t1=cross(f.n,t0);
const sq=b.state==='slide'?1.3:1;sphere(BT,madd(f.p,f.n,r*.5),r,[1,1,1],16,d<.25?12:7,d<.25?7:4,[sq,.8,1],(dd)=>[1,0,0],[f.t,f.n,f.b]);}
for(const d of world.drips)sphere(BT,d.p,d.r,[1,1,1],16,8,6,[1,1.3,1]);
for(const w of world.worms){const d=len(sub(cam.eye,w.p));if(d>.9)continue;const pts=[];for(let i=0;i<6;i++){const t=i/5;pts.push([w.p[0]+Math.sin(w.a)*(t-.5)*.012+Math.cos(w.a)*Math.sin(w.ph+t*5)*.0018,w.p[1]+Math.sin(w.ph*.7+t*4)*.0008,w.p[2]+Math.cos(w.a)*(t-.5)*.012-Math.sin(w.a)*Math.sin(w.ph+t*5)*.0018]);}
tube(BO,pts,(t)=>.0007*(1-.4*Math.abs(t-.5)),4,[.55,.06,.05],10);}
for(const f of world.flies){const d=len(sub(cam.eye,f.p));if(d>1.3)continue;sphere(BO,f.p,.0011,[.05,.04,.03],10,6,4,[1,.8,1.6]);
if(d<.5){const fl=f.land?0:Math.sin(world.t*140+f.ph)*.0008;for(const sd of [-1,1]){const a=BT.v(f.p,[1,1,1],[0,0,0,11],[0,1,0]),b=BT.v(add(f.p,[sd*.0022,.0009+fl,-.0012]),[1,1,1],[0,0,0,11],[0,1,0]),c=BT.v(add(f.p,[sd*.0012,.0006+fl,-.0026]),[1,1,1],[0,0,0,11],[0,1,0]);BT.tri(a,b,c);}}}
const fwd=norm(sub(cam.target,cam.eye)),rt=norm(cross(fwd,[0,1,0])),upv=cross(rt,fwd);
for(const b of world.bugs){
if(b.kind==='iso'||b.kind==='beetle'){const y=hab.ground(b.x,b.z),p=[b.x,y+b.s*.3,b.z];const d=len(sub(cam.eye,p));if(d>.7)continue;
const f=[Math.sin(b.a),0,Math.cos(b.a)],r=[f[2],0,-f[0]],n=hab.normalAt(b.x,b.z);
const segs=b.kind==='iso'&&d<.25?5:1;for(let k=0;k<segs;k++){const t=segs>1?(k/(segs-1)-.5):0,w=segs>1?1-Math.abs(t)*.55:1;
sphere(BO,madd(p,f,t*b.s*1.7),b.s*(segs>1?.62:1)*w,mul(b.col,1-.12*(k%2)),8,d<.25?8:5,d<.25?4:3,b.kind==='iso'?[1,.5,segs>1?.42:1.6]:[.8,.6,1.2],null,[r,n,f]);}
if(d<.2){for(const sd of [-1,1]){const a0=madd(madd(p,f,b.s*.95),r,sd*b.s*.3),a1=madd(madd(a0,f,b.s*.9),r,sd*b.s*.6+Math.sin(world.t*4+sd)*b.s*.15);tube(BO,[a0,a1],[b.s*.07,b.s*.04],3,mul(b.col,.7),8);}}}
else if(b.kind==='snail'){const fr=b.face==='front',p=fr?[b.x,b.y,hab.D/2-.002]:[-hab.W/2+.002,b.y,b.x],n=fr?[0,0,-1]:[1,0,0];const d=len(sub(cam.eye,p));if(d>.8)continue;
const up=[Math.sin(b.a)*(fr?1:0),Math.cos(b.a),Math.sin(b.a)*(fr?0:1)],side=cross(n,up);
tube(BO,[madd(p,up,-b.s*1.3),p,madd(madd(p,up,b.s*1.1),n,b.s*.15)],[b.s*.34,b.s*.42,b.s*.3],d<.3?8:5,[.36,.33,.28],8);
const sc=madd(madd(p,n,b.s*.55),up,-b.s*.2);sphere(BO,sc,b.s*.75,b.col,9,d<.3?12:7,d<.3?8:5,[1,1,.75],(dd)=>[Math.atan2(dd[0],dd[1])*3,dd[2]*6,1],[side,up,n]);
if(d<.3)for(const sd of [-1,1])tube(BO,[madd(madd(p,up,b.s*1.25),n,b.s*.2),madd(madd(madd(p,up,b.s*1.9),side,sd*b.s*.35),n,b.s*.45)],[b.s*.06,b.s*.04],3,[.45,.42,.36],8);}
else if(b.kind==='tad'){const pl=b.pool,g=hab.soil(b.x,b.z),y=mix(g+b.s*.6,pl.level-.002,b.dep),p=[b.x,y,b.z];const d=len(sub(cam.eye,p));if(d>.8)continue;
const f=[Math.sin(b.a),0,Math.cos(b.a)],r=[f[2],0,-f[0]],up=[0,1,0];sphere(BO,p,b.s,[.16,.13,.08],10,d<.3?8:5,d<.3?5:3,[.8,.7,1.1],null,[r,up,f]);
const pts=[];for(let i=1;i<=5;i++){const t=i/5;pts.push(madd(madd(p,f,-b.s*(.8+t*2.4)),r,Math.sin(b.ph-t*3.5)*b.s*.5*t));}tube(BO,[p,...pts],(t)=>b.s*mix(.45,.06,t),3,[.16,.14,.10],10);}
else if(b.kind==='fly'){if(b.glow<.02&&world.day>.5)continue;sphere(BO,b.p,b.s*.5,[.12,.10,.06],10,5,3,[1,.8,1.6]);
if(b.glow>.02){const s=b.s*(5+9*b.glow),i=BT.count();const n=mul(fwd,-1);for(const [x,y] of [[-1,-1],[1,-1],[1,1],[-1,1]])BT.v(add(b.p,add(mul(rt,x*s),mul(upv,y*s))),[.75,1,.35],[x,y,b.glow,22],n);BT.quad(i,i+1,i+2,i+3);}}}
// shafts of lamp light through the mist, by day
const shaft=world.day*Math.min(1,world.mist*1.4+Math.max(0,world.hum-.85)*2);
if(shaft>.02){const L=norm([-.22,1,.38]);for(let k=0;k<5;k++){const x0=hab.W*(-.35+.17*k+.05*Math.sin(k*7.3)),z0=-hab.D*.15+hab.D*.1*Math.cos(k*3.1);
const top=[x0,hab.H-.01,z0],bot=madd(top,L,-(hab.H*.95)/L[1]);const ax=norm(sub(top,bot)),side=norm(cross(ax,fwd));const w=.012+.01*((k*37)%3);
const i=BF.count(),a=shaft*(.5+.5*Math.sin(world.t*.3+k*2.1));BF.v(add(top,mul(side,-w)),[1,.95,.8],[-1,1,a,23],side);BF.v(add(top,mul(side,w)),[1,.95,.8],[1,1,a,23],side);BF.v(add(bot,mul(side,w*1.8)),[1,.95,.8],[1,0,a,23],side);BF.v(add(bot,mul(side,-w*1.8)),[1,.95,.8],[-1,0,a,23],side);BF.quad(i,i+1,i+2,i+3);}}
for(const p of world.puffs){const a=Math.sin(PI*clamp(p.t/p.life,0,1)),s=p.s*(1+p.t*.22);const n=mul(fwd,-1);
const i=BF.count();for(const [x,y] of [[-1,-1],[1,-1],[1,1],[-1,1]])BF.v(add(p.p,add(mul(rt,x*s),mul(upv,y*s))),[1,1,1],[x,y,a,21],n);BF.quad(i,i+1,i+2,i+3);}
}
const ro=new ResizeObserver(()=>resize());ro.observe(root);
document.addEventListener('visibilitychange',onVis);function onVis(){running=!document.hidden;last=performance.now();}
loadTank(opts.tank&&TANKS.some(t=>t.id===opts.tank)?opts.tank:save.tank);markFollow();
// first visit: introduce a frog after a moment
if(!save.seen){setTimeout(()=>{if(disposed||follow||idleT<3)return;save.seen=1;persist();follow=frogs[0];frameFrog(follow,3.4);markFollow();toast(SPECIES[follow.sp].name+' · double-tap any frog to follow it');},5000);}
raf=requestAnimationFrame(frame);
return {
root,get tank(){return tank.id;},setTank:loadTank,act,frogs:()=>frogs,world:()=>world,camera:cam,
pause(){running=false;},resume(){running=true;last=performance.now();},
debug:{hopTo(i,leaf,u,v,kind){const F=frogs[i];F.move=null;F.state='idle';goTo(F,hab,rnd,{kind:kind||'leafTop',leaf,u,v},world);return F.move.type;},putOn(i,leaf,u,v,kind){const F=frogs[i];F.move=null;F.state='idle';F.timer=99;placeOn(F,hab,{kind:kind||'leafTop',leaf,u,v});},leafInfo:()=>hab.leaves.map((L,i)=>[i,L.live,!!L.hero,L.o.map(x=>+x.toFixed(3)),+L.yaw.toFixed(2),+L.len.toFixed(3)]),leaves:()=>hab.leaves.map((L,i)=>L.live?[i,+L.bend.toFixed(3)]:null).filter(x=>x&&Math.abs(x[1])>.002),blocked:()=>[blockedBy(cam.eye,follow),idleT,pointers.size,cam.dist],speed(x){timeScale=x;},journal:()=>JSON.parse(JSON.stringify(save.journal)),go(i,kind,f){const F=frogs[i];const P=hab.perch(rnd,kind,f);if(P){goTo(F,hab,rnd,P,world);return F.move.type;}return null;},place(i,kind,f){const F=frogs[i];const P=hab.perch(rnd,kind,f);if(P){F.move=null;F.state='idle';F.timer=99;placeOn(F,hab,P);}return P&&P.kind;},studio(sp,i=0,x=0,z=.06,pose={}){const F=frogs[i];F.sp=sp;F.S=SPECIES[sp].size;F.state='hold';F.move=null;Object.assign(F.pose,{burrow:0,tuck:0,eyesShut:0,curl:0,puff:0,glide:0,hop:0},pose);let gy=-9;for(let a=0;a<12;a++)for(const rr of [0,.4,.8])gy=Math.max(gy,hab.ground(x+Math.cos(a)*F.S*rr,z+Math.sin(a)*F.S*rr));F.root=[x,gy,z];setBasis(F,[0,1,0],[0,0,1]);follow=F;return F.root;},award,unlockAll(){save.all=1;refreshUI(true);},hab:()=>hab,follow:(i)=>{follow=frogs[i];frameFrog(follow);markFollow();},setCam(o){Object.assign(cam.goal,o);Object.assign(cam,o);if(o.target){cam.tgoal=o.target.slice();cam.target=o.target.slice();}}},
dispose(){disposed=true;cancelAnimationFrame(raf);ro.disconnect();document.removeEventListener('visibilitychange',onVis);persist();post&&post.dispose();R.dispose();sound.close();try{const x=gl.getExtension('WEBGL_lose_context');x&&x.loseContext();}catch(e){}root.remove();}};
}

const FrogGlass={create,SPECIES,HABITATS,TANKS,MOMENTS,version:'0.9.1',_t:{buildScene,fitSurface,gifEncode,buildFrog,Builder,createHabitatInstance,createFrog,setBasis,rngFrom,HIND,FRONT}};
if(typeof module==='object'&&module.exports)module.exports=FrogGlass;
global.FrogGlass=FrogGlass;
})(typeof window!=='undefined'?window:globalThis);
