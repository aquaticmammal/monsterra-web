
/* Bahr: illustrative neighbourhood circulation, not a historical traffic survey.
   Uses the existing Al Rasheed centreline (OSM 2021 way 41257293, port-local metres)
   without changing any map polygons. No road, parked-car or save data is written. */
(function(G){
'use strict';
var spine=[[-248.76,326.08],[-200.38,330.15],[-162.56,331.46],[-133.51,332.01],[-51.45,327.27],[-17.78,322.42],[80.09,311.36],[181.25,301.07],[283.26,300.41]],half=3.45,twopi=2*Math.PI, hardCap=12;
function track(){
  var x=[],z=[],limits=[],dist=[],spineRow=[],total=0;
  // Hermite interpolation, with tangents weighted in metres rather than in segments.
  function evalRoad(X){
    var i=0;while(i<spine.length-2 && X>spine[i+1][0])i++;
    function slope(k){var a=spine[Math.max(0,k-1)],b=spine[Math.min(spine.length-1,k+1)];return (b[1]-a[1])/(b[0]-a[0]);}
    var a=spine[i],b=spine[i+1],w=b[0]-a[0],t=(X-a[0])/w,t2=t*t,m=slope(i)*w,n=slope(i+1)*w;
    return (2*t-3)*t2*a[1]+a[1]+(t-2)*t2*m+t*m+(-2*t+3)*t2*b[1]+(t-1)*t2*n;
  }
  function add(xx,zz,lim){var n=x.length;if(n) total+=Math.hypot(xx-x[n-1],zz-z[n-1]);x.push(xx);z.push(zz);limits.push(lim);dist.push(total);}
  var N=540,lo=spine[0][0],hi=spine[spine.length-1][0];
  for(var i=0;i<=N;i++){var X=lo+(hi-lo)*i/N,Z=evalRoad(X),d=(evalRoad(Math.min(X+.05,hi))-evalRoad(Math.max(X-.05,lo)))/(Math.min(X+.05,hi)-Math.max(X-.05,lo)),l=Math.hypot(1,d);spineRow.push([X,Z,1/l,d/l]);}
  function lane(i,sign){
    var p=spineRow[i],junction=Math.min(Math.abs(p[0]+51),Math.abs(p[0]-80),Math.abs(p[0]+163));
    var end=Math.min(i,N-i)*(hi-lo)/N;
    add(p[0]-sign*p[3]*half,p[1]+sign*p[2]*half,Math.min(9.1,Math.sqrt(2.2*end+2.7*2.7),5.3+.15*junction));
  }
  // Turning pockets use the two existing junctions, not block-sized loops invented on the map.
  function arc(i,sign){var p=spineRow[i];for(var j=1;j<40;j++){var a=Math.PI*j/40,n=sign*Math.cos(a)*half,f=sign*Math.sin(a)*half;add(p[0]+p[2]*f-p[3]*n,p[1]+p[3]*f+p[2]*n,2.7);}}
  for(i=0;i<=N;i++)lane(i,1);arc(N,1);for(i=N;i>=0;i--)lane(i,-1);arc(0,-1);add(x[0],z[0],2.7);
  return {x:x,z:z,s:dist,lim:limits,L:total};
}
var route=track();
// Vertex tangents avoid the tiny angular snaps of a piecewise-linear trace, especially in slow U-turns.
var bearings=[];for(var j=0,n=route.s.length-1;j<n;j++){
  var a=(j+n-1)%n,b=(j+1)%n,ax=route.x[j]-route.x[a],az=route.z[j]-route.z[a],bx=route.x[b]-route.x[j],bz=route.z[b]-route.z[j],
    al=Math.hypot(ax,az),bl=Math.hypot(bx,bz);
  bearings[j]=Math.atan2(ax/al+bx/bl,az/al+bz/bl);
}bearings.push(bearings[0]);
function pose(c){
  var s=c.s,d=route.s,n=d.length-2,i=c._i;
  if(i===undefined||s<d[i]||s>d[i+1]){
    if(i!==undefined && i<n && s>=d[i+1] && s<d[Math.min(n+1,i+4)]){while(i<n&&d[i+1]<s)i++;}
    else{var lo=0,hi=n;while(lo<hi){var mid=(lo+hi)>>1;if(d[mid+1]<s)lo=mid+1;else hi=mid;}i=lo;}
  }
  var t=(s-d[i])/(d[i+1]-d[i]),dx=route.x[i+1]-route.x[i],dz=route.z[i+1]-route.z[i];
  c.x=route.x[i]+t*dx;c.z=route.z[i]+t*dz;var dd=bearings[i+1]-bearings[i];if(dd>Math.PI)dd-=twopi;else if(dd< -Math.PI)dd+=twopi;c.yaw=bearings[i]+t*dd;c._i=i;c.limit=route.lim[i]+t*(route.lim[i+1]-route.lim[i]);
}
function streetZ(x){for(var i=1;i<spine.length-1&&spine[i][0]<x;i++);var a=spine[i-1],b=spine[i];return a[1]+(b[1]-a[1])*(x-a[0])/(b[0]-a[0]);}
function create(options){
  var cap=Math.min(hardCap,Math.max(0,Math.floor(options&&Number.isFinite(options.cap)?options.cap:hardCap))),cars=[],clock=0,walkers=[],lastPeople=null;
  var kinds=['hatchback','sedan','hatchback','van','sedan','hatchback','sedan','hatchback','van','hatchback','sedan','hatchback'];
  var gaps=[0,.89,2.03,3.23,3.88,5.14,6.05,6.81,8.02,9.12,10.11,11.17];
  for(var i=0;i<cap;i++){
    var phase=cap===12?gaps[i]/12:i/cap;
    var c={id:i,x:0,z:0,s:(185+route.L*phase)%route.L,yaw:0,visible:true,kind:kinds[i],variant:[6,2,3,1,4,0,7,2,5,1,0,4][i],speed:0,cruise:6.9+.37*((i*11)%7),braking:false};
    pose(c);c.speed=Math.min(c.cruise,c.limit);cars.push(c);
  }
  function wrap(s){return s>=route.L?s-route.L:s;}
  function refreshWalkers(){
    var raw=options&&options.people||(G.STREETLIFE&&G.STREETLIFE.people);if(!raw||raw===lastPeople)return;lastPeople=raw;walkers.length=0;
    for(var j=0;j<raw.length;j++){var p=raw[j];if(p.mode!=='walk'||!Number.isFinite(p.x1)||Math.max(p.x,p.x1)<-258||Math.min(p.x,p.x1)>295)continue;
      var reach=false;for(var k=0;k<=16;k++){var f=k/16,x=p.x+(p.x1-p.x)*f,z=p.z+(p.z1-p.z)*f;if(Math.abs(z-streetZ(x))<7){reach=true;break;}}
      var len=Math.hypot(p.x1-p.x,p.z1-p.z);if(reach&&len>.1)walkers.push({p:p,len:len,x:0,z:0});
    }
  }
  function tick(h,day){
    clock+=h;var demand=(day>.23&&day<.34)||(day>.63&&day<.82)?.84:day>.85||day<.2?.92:1;
    for(var j=0;j<walkers.length;j++){var w=walkers[j],p=w.p,t=((clock*p.sp+(p.ph||0))/w.len)%2,b=t>1,a=b?2-t:t;w.x=p.x+(p.x1-p.x)*a+(b?.7*(p.ox||0):0);w.z=p.z+(p.z1-p.z)*a+(b?.7*(p.oz||0):0);}
    for(var i=0;i<cap;i++){
      var c=cars[i],lead=cars[(i+1)%cap],gap=cap>1?(lead.s-c.s+route.L)%route.L:route.L,target=Math.min(c.cruise*demand,c.limit);
      // No passing. Comfortable following plus a hard no-overlap bound. Read all old positions before committing.
      // An active shift car participates in the normal queue; empty curb spaces do not block the lane.
      var sc=G.BahrShiftTrafficActor;if(sc && sc.occupies){var sg=(sc.s-c.s+route.L)%route.L;if(sg<gap)gap=sg;}
      target=Math.min(target,Math.max(0,(gap-6.7)/1.45));
      var fx=Math.sin(c.yaw),fz=Math.cos(c.yaw);
      for(j=0;j<walkers.length;j++){var w=walkers[j];if(w.p.gone)continue;var dx=w.x-c.x,dz=w.z-c.z,along=dx*fx+dz*fz;
        if(along>0&&along<19&&Math.abs(dx*fz-dz*fx)<1.65)target=Math.min(target,Math.max(0,(along-4)/1.4));}
      c.braking=target<c.speed-.2;var v=c.speed+Math.max(-3.6*h,Math.min(1.35*h,target-c.speed));
      c._advance=Math.max(0,Math.min(v*h,gap-6.6));c._v=c._advance/h;
    }
    for(i=0;i<cap;i++){var c=cars[i];c.s=wrap(c.s+c._advance);c.speed=c._v;pose(c);}
  }
  return {cars:cars, shiftCrossing:function(car){
    var fx=Math.sin(car.yaw),fz=Math.cos(car.yaw),best=999;
    for(var i=0;i<walkers.length;i++){var w=walkers[i];if(w.p.gone)continue;var dx=w.x-car.x,dz=w.z-car.z,along=dx*fx+dz*fz;
      if(along>0&&along<best&&Math.abs(dx*fz-dz*fx)<1.65)best=along;}
    return best;
  }, step:function(dt,day){if(!Number.isFinite(dt)||dt<=0)return cars;refreshWalkers();var n=Math.ceil(Math.min(.25,dt)*30),part=Math.min(.25,dt)/n;for(var j=0;j<n;j++)tick(part,Number.isFinite(day)?day:.5);return cars;}};
}
G.TRAFFIC_SIM={create:create,capacity:hardCap,routeForAudit:function(){return {x:route.x.slice(),z:route.z.slice(),s:route.s.slice()};}};
})(typeof window==='object'?window:globalThis);
// Bahr: small civilian traffic fleet. Static silhouettes in metres; wheels touch y=0, nose at +z.
// Renderer only: no route generation, street edits, car spawning or gameplay state here.
(function (w) {
'use strict';
var A = w.TRAFFIC_ART = {}, E = w.ENG, CAP=48, PAINT={seed:91}, GLASS=[.145,.205,.23];
var COLORS=[[.76,.74,.66],[.43,.51,.55],[.55,.31,.25],[.43,.46,.35]];
var NAMES=['hatchback','sedan','van'];
// half width, front/rear, bonnet height, roof, rear/front cabin ends and roof ends, wheelbase ends, wheel radius.
var SPEC=[
  [.83,1.79,-1.79,.82,1.45,-1.65,.86,-1.35,.29,-1.11,1.08,.285],
  [.87,2.19,-2.19,.79,1.38,-1.41,1.04,-.78,.31,-1.34,1.31,.295],
  [.93,2.29,-2.29,.99,1.99,-2.18,1.43,-2.10,.78,-1.40,1.40,.335]
];
var VX=[1,0,0], VNX=[-1,0,0], VY=[0,1,0], VNY=[0,-1,0], VZ=[0,0,1], VNZ=[0,0,-1];
function face(b,ps,k,h){
  var p=ps[0],q=ps[1],s=ps[2],x=q[0]-p[0],y=q[1]-p[1],z=q[2]-p[2],X=s[0]-p[0],Y=s[1]-p[1],Z=s[2]-p[2];
  var flip=(y*Z-z*Y)*h[0]+(z*X-x*Z)*h[1]+(x*Y-y*X)*h[2]<0, ids=[];
  for(var i=0;i<ps.length;i++)ids.push(b.add(ps[flip?ps.length-i-1:i],[(k===3||k===4)?-3.25:.5,k]));
  for(i=1;i<ids.length-1;i++)b.tri(ids[0],ids[i],ids[i+1]);
}
function panelPoint(q,u,v){
  var p=[];
  for(var i=0;i<3;i++)p[i]=(1-v)*(q[0][i]*(1-u)+q[1][i]*u)+v*(q[3][i]*(1-u)+q[2][i]*u);
  return p;
}
// Painted pillars are proper strips around dark glass, not overlapping decals.
function windowPanel(b,q,h,cuts){
  function strip(u,a,t,v,k){face(b,[panelPoint(q,u,a),panelPoint(q,t,a),panelPoint(q,t,v),panelPoint(q,u,v)],k,h);}
  strip(0,0,1,.10,0);strip(0,.91,1,1,0);
  for(var u=0,i=0;i<cuts.length;i++){var c=cuts[i];strip(u,.10,c[0],.91,c[1]);u=c[0];}
}
function wheel(b,s,w,z,r){
  var xo=s*(w+.02),xi=s*(w-.16),n=8,vertices=[],inner=[],h=[s,0,0];
  for(var i=0;i<n;i++){var a=i*Math.PI/4,dy=-Math.cos(a)*r,dz=Math.sin(a)*r;
    vertices.push([xo,r+dy,z+dz]);inner.push([xi,r+dy,z+dz]);}
  var hubs=[];
  for(i=0;i<n;i++){
    var j=(i+1)%n, f=vertices[i],g=vertices[j],y=(f[1]+g[1])/2-r,zz=(f[2]+g[2])/2-z;
    face(b,[f,g,inner[j],inner[i]],2,[0,y,zz]);hubs.push([xo,r+(f[1]-r)*.48,z+(f[2]-z)*.48]);
  }
  for(i=0;i<n;i++){j=(i+1)%n;face(b,[vertices[i],vertices[j],hubs[j],hubs[i]],2,h);}
  face(b,hubs,1,h);
}
function build(kind){
  var b=new E.MeshBuilder(), sp=SPEC[kind],w=sp[0],front=sp[1],rear=sp[2],belt=sp[3],roof=sp[4],back=sp[5],nose=sp[6],a=sp[7],c=sp[8],rw=sp[9],fw=sp[10],r=sp[11],rb=w*(kind===2?.92:.82);
  function ring(ww,y,z0,z1){return [[-ww,y,z0],[+ww,y,z0],[+ww,y,z1],[-ww,y,z1]];}
  var low=ring(w*.92,r+.085,rear+.08,front-.10),waist=ring(w,belt-.14,rear,front),top=ring(w*.965,belt,rear+.055,front-.07),cr=ring(rb,roof,a,c),cb=ring(w*.966,belt,back,nose), dirs=[VNZ,VX,VZ,VNX];
  face(b,low,2,VNY);
  for(var i=0;i<4;i++){var j=(i+1)%4;face(b,[low[i],low[j],waist[j],waist[i]],0,dirs[i]);face(b,[waist[i],waist[j],top[j],top[i]],0,dirs[i]);}
  // Exposed bonnet and tail deck only; no doubled surfaces under the cabin.
  face(b,[cb[0],cb[1],top[1],top[0]],0,VY);face(b,[cb[3],cb[2],top[2],top[3]],0,VY);face(b,cr,0,VY);
  for(i=0;i<4;i++){j=(i+1)%4;var cuts=(i===0||i===2)?[[.07,0],[.93,1],[1,0]]:
    kind===2?(i===1?[[.64,0],[.94,1],[1,0]]:[[.06,0],[.36,1],[1,0]]):
    [[.065,0],[.48,1],[.525,0],[.925,1],[1,0]];
    windowPanel(b,[cb[i],cb[j],cr[j],cr[i]],dirs[i],cuts);
  }
  for(var si=-1;si<=1;si+=2){
    wheel(b,si,w,rw,r);wheel(b,si,w,fw,r);
    // Narrow embedded lights follow the actual front/rear body bevel.
    function lens(i,u0,u1,col){var j=(i+1)%4, q=[waist[i],waist[j],top[j],top[i]], ofs=dirs[i], pts=[[u0,.15],[u1,.15],[u1,.8],[u0,.8]].map(function(t){var p=panelPoint(q,t[0],t[1]);p[2]+=.006*ofs[2];return p;});face(b,pts,col,ofs);}
    lens(2,si<0?.09:.70,si<0?.30:.91,3);lens(0,si<0?.055:.82,si<0?.18:.945,4);
  }
  return b.finish();
}
A.init=function(){
  var art={models:[],groups:[],off:[0,0,0,1],single:{seed:91,yaw:0},stats:{draws:0,visible:0,triangles:0}};
  art.single.off=art.off;
  for(var k=0;k<3;k++){art.models[k]=E.upload(build(k));for(var v=0;v<COLORS.length;v++){
    var data=new Float32Array(8*CAP);art.groups.push({n:0,data:data,gpu:E.inst?E.makeInst(data):null});
  }}
  return art;
};
A.dispose=function(art){if(!art)return; art.models.forEach(function(m){if(m)E.free(m);});art.groups.forEach(function(g){if(g.gpu)E.freeInst(g.gpu);});art.groups.length=art.models.length=0;};
A.draw=function(art,cars,eye,FR,night){
  if(!art||!art.models.length||!cars)return;
  var stats=art.stats;stats.draws=stats.visible=stats.triangles=0;var K=COLORS.length,i,g,v,k,s,c;
  for(i=0;i<art.groups.length;i++)art.groups[i].n=0;
  // No distance cutoff: even the previously invisible moving car remains continuous along the street.
  for(i=0;i<cars.length;i++){c=cars[i];if(!c||c.visible===false||!Number.isFinite(c.x)||!Number.isFinite(c.z)||!Number.isFinite(c.yaw))continue;
    k=c.kind==='sedan'||c.kind===1?1:c.kind==='van'||c.kind===2?2:0;
    v=((c.variant|0)%K+K)%K;g=art.groups[k*K+v];
    var y=w.HARBOUR.groundY(c.x,c.z)+.041;
    if(!Number.isFinite(y)||(FR&&!E.sphereIn(FR,c.x,y+1,c.z,3.25)))continue;
    if(g.n===CAP)flush(art,k,v,g);
    s=g.n++*8;g.data[s]=c.x;g.data[s+1]=y;g.data[s+2]=c.z;g.data[s+3]=1;g.data[s+4]=c.yaw;g.data[s+5]=0;g.data[s+6]=1;g.data[s+7]=0;
    stats.visible++;
  }
  for(i=0;i<art.groups.length;i++){g=art.groups[i];if(g.n)flush(art,(i/K)|0,i%K,g);}
  return stats;
};
function flush(art,k,v,g){
  var m=art.models[k],n=g.n,d=g.data,stats=art.stats;g.n=0;if(!m||!n)return;
  stats.triangles+=(m.count/3)*n;
  if(E.inst&&g.gpu){E.fillInst(g.gpu,d,n);E.drawInst(m,g.gpu,n,COLORS[v],GLASS,0,PAINT);stats.draws++;return;}
  for(var i=0;i<n;i++){var s=i*8;art.off[0]=d[s];art.off[1]=d[s+1];art.off[2]=d[s+2];art.single.yaw=d[s+4];E.draw(m,COLORS[v],GLASS,0,art.single);}
  stats.draws+=n;
}
})(window);

// Bahr Ghazza: the frame loop, the light of the day, the camera and the harbour's life.
(function () {
'use strict';
var E = ENG, M = E.math, clamp = M.clamp, mix = M.mix, smooth = M.smooth, norm = M.norm;
var canvas = document.getElementById('c');
var coarse = !!(window.matchMedia && matchMedia('(pointer: coarse)').matches);
var W = 1, Hh = 1, DPR = 1, DPRCAP = coarse ? 1.25 : 1.75;
window.LOADK = 1;   // 1 in full; 0.65 once a slow device has already given up fine water and sharp pixels: trees, cafés, poles and small things drawn nearer
function resize() {
  W = innerWidth; Hh = innerHeight;
  DPR = Math.min(window.devicePixelRatio || 1, DPRCAP);
  var width = Math.round(W * DPR), height = Math.round(Hh * DPR);
  if (canvas.width !== width) canvas.width = width;
  if (canvas.height !== height) canvas.height = height;
}
// the canvas takes its size before the context exists: resizing a live context waits for the GPU, which is
// still compiling the shaders (E.initGL leaves them compiling while the world is built)
resize();
var gl = E.initGL(canvas);
if (!gl) {
  var why=E.graphicsStatus && E.graphicsStatus.unsupported;
  document.body.innerHTML='';
  var msg=document.createElement('p'); msg.style.cssText='padding:2em;font:18px serif;color:white';
  msg.textContent=why||'This harbour needs WebGL.'; document.body.appendChild(msg); return;
}
// Resource handles are tied to one context; this build discards source data for
// uploaded meshes. Never advance a blank scene or pretend reloading restores a live trip.
function stopHarbourGraphics(shader) {
  if (E.graphicsStatus.lost) return;
  E.graphicsStatus.lost=true;
  if(window.SEASOUND && window.SEASOUND.mute) window.SEASOUND.mute(true);
  var box=document.createElement('div'), note=document.createElement('p'), button=document.createElement('button');
  box.setAttribute('role','alert'); box.style.cssText='position:fixed;z-index:2147483647;inset:0;background:#101e26;color:white;display:flex;align-items:center;justify-content:center;flex-direction:column;padding:24px;text-align:center;font:18px system-ui';
  note.textContent=shader?
    'Unable to prepare the harbour graphics (program '+E.graphicsStatus.shaderFailure+'). Saved progress is kept. Try reloading or use a browser with WebGL. · تعذّر تشغيل رسومات الميناء. تقدّمك محفوظ. أعد التحميل أو استخدم متصفّحًا يدعم WebGL.':
    'The graphics connection was lost. The scene is paused. Reload to reopen the harbour. Saved progress is kept; unfinished actions may be lost. · توقّف العرض. أعد تحميل الميناء للمتابعة. تقدّمك المحفوظ باقٍ.';
  button.textContent='Reload harbour · أعد فتح الميناء'; button.type='button'; button.style.cssText='padding:12px 18px;font:inherit;color:#162b34;background:#fff';
  button.onclick=function(){location.reload();}; box.appendChild(note); box.appendChild(button); document.body.appendChild(box);
  if(button.focus) button.focus();
}
canvas.addEventListener('webglcontextlost',function(){stopHarbourGraphics(false);},false);
var seaStencil = gl.getContextAttributes().stencil && (E.stencilBits != null ? E.stencilBits : gl.getParameter(gl.STENCIL_BITS)) > 0;   // read before the shaders went to compile: asking now would wait for them
addEventListener('resize', resize);
function lerp3(a, b, t) { return [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)]; }
function readCatch(key) {
  try {
    var n = Number(localStorage.getItem(key));
    return Number.isFinite(n) && n >= 0 ? n : 0;
  } catch (e) { return 0; }
}

// ---------- build the world ----------
// Optional CPU-submission profiler; does not read GL state or introduce a GPU fence.
// Enable with ?frameProfile or window.BahrFrame.enable(true), then .snapshot().
var probeHot=/(?:^|[?&])frameProfile(?:[=&]|$)/.test(location.search||''), probeRows=null, probeN=0, probeTotal=0, probeFirst=-1, probeLast=0, probeSlot=0, probeHeap=[], probeSkipInterval=true;
var probeNames=['interval','cpu','simulation','shadow','world','seaAndBlends','aquarium'];
function probeStart(now,interval){
  if(!probeRows)probeRows=new Float64Array(180*7);
  probeSlot=probeN*7;
  for(var i=0;i<7;i++)probeRows[probeSlot+i]=-1;
  if(!probeSkipInterval)probeRows[probeSlot]=interval;probeSkipInterval=false;
  probeFirst=probeLast=performance.now();
}
function probeMark(i){var t=performance.now();probeRows[probeSlot+i]=Math.max(0,t-probeLast);probeLast=t}
function probeEnd(){probeRows[probeSlot+1]=Math.max(0,performance.now()-probeFirst);probeN=(probeN+1)%180;probeTotal++}
function probeMemory(n){if(!probeHot)return;var m=performance.memory;if(m&&Number.isFinite(m.usedJSHeapSize))probeHeap.push([n,m.usedJSHeapSize])}
window.BahrFrame={
  enable:function(on){probeHot=!!on;probeSkipInterval=true;return probeHot},
  reset:function(){probeN=probeTotal=0;probeSkipInterval=true},
  snapshot:function(){
    var ms={},len=Math.min(probeTotal,180),over33=0,over50=0;
    for(var j=0;j<7;j++){
      var a=[];for(var i=0;i<len;i++){var x=probeRows[i*7+j];if(x>=0){a.push(x);if(j===0){if(x>1000/30)over33++;if(x>50)over50++}}}
      a.sort(function(a,b){return a-b});ms[probeNames[j]]=a.length?{samples:a.length,p50:a[Math.ceil(a.length*.5)-1],p95:a[Math.ceil(a.length*.95)-1],max:a[a.length-1]}:null;
    }
    return {enabled:probeHot,frames:probeTotal,windowFrames:len,ms:ms,intervalsOver33:over33,intervalsOver50:over50,
      quality:{canvas:[canvas.width,canvas.height],viewport:[W,Hh],dpr:DPR,cap:DPRCAP,water:WATERQ,detail:window.LOADK},
      startupMs:__LT.map(function(p){return [p[0],p[1]-__LT[0][1]]}),sampledStartupJsHeapBytes:probeHeap.map(function(p){return p.slice()}),
      timing:'CPU submission, NOT GPU execution. Startup JS heap samples are optional; not peak device/GPU memory.'}
  },
  camera:function(){return {pose:{tx:cam.tx,ty:cam.ty,tz:cam.tz,yaw:cam.yaw,pitch:cam.pitch,r:cam.r},day:dayFraction(),viewport:[W,Hh],dpr:DPR,scene:aq?'aquarium':dive?'underwater':'harbour'}},
  // Intentionally reject mismatched modes and framing; do not interrupt a tour, a dive transition, or a fishing ride.
  restoreCamera:function(k){
    if(!k||!k.pose||k.scene!=='harbour'||aq||dive||diving||follow||TOUR.grand.on||!Array.isArray(k.viewport)||k.viewport[0]!==W||k.viewport[1]!==Hh||k.dpr!==DPR||!Number.isFinite(k.day)||k.day<0||k.day>=1)return false;
    var keys=['tx','ty','tz','yaw','pitch','r'];if(!keys.every(function(key){return Number.isFinite(k.pose[key])})||k.pose.r<=0)return false;
    keys.forEach(function(key){cam[key]=k.pose[key]});goal=null;idleT=0;dayT=k.day*DAY_LEN;return true
  }
};

var __LT = window.__loadT = [['start', performance.now() | 0]]; function __m(n) { __LT.push([n, performance.now() | 0]); probeMemory(n); }
var WD = HARBOUR.build(), G = {}, k;
__m('harbour');
// the ground, the sea and the site are map-wide: cut into 250 m tiles so each pass draws only the tiles its frustum
// touches (E.tileMesh; the sea's boxes are padded for its waves). TILE_PAD is the slack for leaves that flutter.
// A thinly spread mesh takes bigger tiles (500 m, then one box for the lot): pieces of a few dozen triangles
// would only cost calls.
var TILE = 250, TILE_PAD = 1, SEA_PAD = 12;
function tiled(mesh, pad) {
  return E.tileMesh(mesh, TILE, pad, 2);
}
G.ground = E.upload(tiled(WD.ground, TILE_PAD)); G.sea = E.upload(tiled(WD.sea, SEA_PAD)); G.sky = E.upload(WD.sky); WD.ground = WD.sea = WD.sky = null;
G.site = {}; Object.keys(WD.site).forEach(function (key) { G.site[key] = E.upload(tiled(WD.site[key], TILE_PAD)); if(key!=='beachFace') WD.site[key]=null; });
// the camp's eye-level things (far-city.js: doors, steps, air conditioners, cables, dishes, rebar): 64 m tiles, drawn only
// from close by, through the view frustum with its far side pulled in
var GSN = {}, SNEAR = HISTORIC_PORT.shati && HISTORIC_PORT.shati.near;
if (SNEAR) Object.keys(SNEAR).forEach(function (key) { if (SNEAR[key].indices && SNEAR[key].indices.length) GSN[key] = E.splitTiled(E.tileMesh(SNEAR[key], 64, 1)).map(function (m) { return E.upload(m); }); });   if (SNEAR) HISTORIC_PORT.shati.near = SNEAR = null;   // uploaded: let the arrays go
var SNEAR_LOOK = { doorG:[[.38,.62,.54],[.52,.74,.64],0,{ seed:64 }], doorB:[[.18,.36,.62],[.28,.48,.74],0,{ seed:64 }], doorR:[[.50,.19,.14],[.64,.28,.20],0,{ seed:64 }], doorW:[[.64,.70,.72],[.78,.82,.82],0,{ seed:64 }],
  dark:[[.07,.07,.07],[.13,.13,.12],0], pale:[[.82,.82,.79],[.92,.92,.89],7], conc:[[.58,.56,.52],[.70,.68,.63],3], dish:[[.86,.86,.84],[.95,.95,.93],7], rebar:[[.30,.18,.12],[.44,.27,.17],0] };
var cityDetails = HISTORIC_PORT.detail.blocks.map(function (block) {
  return {x:block.x,y:block.y,z:block.z,r:block.r,
    trim:E.upload(block.meshes.cityTrim), glass:E.upload(block.meshes.cityGlass)};
});
HISTORIC_PORT.detail.blocks.length=0;
// the lived-in layer: tanks and stair heads on the roofs, shutters and balconies, cars and trees at the kerb
HISTORIC_PORT.life.build(BAHR_MAP.buildings);
__m('life');
var prewarmHarbour=!!window.BG_WARM||/[?&]warm\b/.test(location.search||'');
var cityStartup=E.graphicsStatus.streetStaging={waiting:0,bytes:0,loaded:0};
function detailBytes(m){return m.positions.byteLength+m.normals.byteLength+m.uvs.byteLength+m.indices.byteLength;}
function useStreetDetail(block,k){
  var src=block.held[k];
  if(src){
    block.g[k]=E.upload(src);
    block.held[k]=null;
    cityStartup.waiting--;cityStartup.bytes-=detailBytes(src);cityStartup.loaded++;
  }
  return block.g[k];
}
var lifeBlocks = HISTORIC_PORT.life.blocks.map(function (block) {
  var g={},held={},keys=Object.keys(block.meshes);
  keys.forEach(function(k){
    var src=block.meshes[k];
    // Only defer small, compact typed meshes, never the map or the main building shells.
    // Cap CPU staging at 6 MiB; coarse devices shouldn't inherit a second unbounded mesh cache.
    var bytes=src&&src.positions&&src.indices&&src.uvs&&src.normals?detailBytes(src):0;
    if(!prewarmHarbour&&bytes>0&&bytes<=32768&&cityStartup.bytes+bytes<=6*1024*1024&&LATER(k)){
      held[k]=src;cityStartup.waiting++;cityStartup.bytes+=bytes;
    }else g[k]=E.upload(src);
  });
  function LATER(k){return !/^(lifeTankBF|lifeTankWF|lifeConcrete)$/.test(k);}
  return {x:block.x,y:block.y,z:block.z,r:block.r,g:g,held:held,keys:keys};
});
HISTORIC_PORT.life.blocks.length=0;
WD.palmPts = WD.palmPts.concat(HISTORIC_PORT.life.palmPts);
if (HISTORIC_PORT.life._covered) WD.palmPts = WD.palmPts.filter(function (p) { return !HISTORIC_PORT.life._covered(p[0], p[2]); });   // no palm grows through a roof
var SITE_STYLE = {
  land:[[.73,.63,.44],[.89,.80,.59],17],
  coast:[[.65,.57,.45],[.80,.71,.54],3],
  beachFace:[[.73,.63,.44],[.89,.80,.59],17],
  apron:[[.68,.63,.54],[.76,.71,.61],3],
  parks:[[.48,.53,.33],[.58,.61,.39],17],
  rashidGarden:[[.34,.48,.25],[.53,.63,.35],17],
  minor:[[.55,.53,.50],[.61,.59,.54],3],
  major:[[.35,.37,.38],[.45,.46,.45],3],
  piers:[[.69,.65,.57],[.80,.75,.66],3],
  rubble:[[.66,.65,.62],[.80,.79,.75],0],   // concrete armour: tetrapods and blocks, weathered grey
  lights:[[.92,.91,.88],[.96,.95,.92],3],
  shatiTankB:[[.07,.07,.08],[.20,.20,.21],7.25], shatiTankW:[[.84,.84,.80],[.94,.94,.90],7.25], shatiSheet:[[.46,.44,.40],[.62,.50,.38],0],
  shatiWash0:[[.80,.22,.22],[.90,.36,.30],0], shatiWash1:[[.88,.88,.84],[.96,.96,.92],0], shatiWash2:[[.22,.40,.70],[.34,.52,.80],0],
  slabPink:[[.86,.50,.62],[.94,.62,.72],3], slabPurple:[[.48,.32,.62],[.58,.42,.72],3], slabYellow:[[.92,.78,.26],[.98,.86,.40],3], slabBlue:[[.24,.48,.78],[.34,.58,.86],3], slabBurgundy:[[.46,.12,.20],[.58,.20,.28],3],
  beaconRed:[[.74,.13,.11],[.84,.22,.17],0], beaconGreen:[[.12,.50,.26],[.20,.60,.32],0],
  // the flats as the harbour photographs show them (2008-2021): off-white and cream render, pale grey bare concrete,
  // a few in warm sand; roofs the same concrete gone grey
  wall0:[[.87,.84,.77],[.93,.90,.83],3], roof0:[[.74,.72,.67],[.82,.80,.74],3],
  wall1:[[.92,.91,.87],[.97,.96,.92],3], roof1:[[.78,.77,.73],[.86,.85,.80],3],
  wall2:[[.76,.75,.72],[.84,.83,.79],3], roof2:[[.66,.65,.62],[.74,.73,.69],3],
  wall3:[[.88,.80,.69],[.93,.86,.75],3], roof3:[[.76,.71,.64],[.84,.78,.70],3],
  farWall0:[[.87,.84,.77],[.93,.90,.83],3], farRoof0:[[.74,.72,.67],[.82,.80,.74],3],
  farWall1:[[.92,.91,.87],[.97,.96,.92],3], farRoof1:[[.78,.77,.73],[.86,.85,.80],3],
  farWall2:[[.76,.75,.72],[.84,.83,.79],3], farRoof2:[[.66,.65,.62],[.74,.73,.69],3],
  farWall3:[[.88,.80,.69],[.93,.86,.75],3], farRoof3:[[.76,.71,.64],[.84,.78,.70],3]
};
Object.assign(SITE_STYLE,HISTORIC_PORT.detail.palette);
var histNight = 0;   // the armour is pale limestone grey by day; under the moon that albedo read as a bright speckled band along the arm, so it darkens after dark
// what each site key is (its tests by name, its draw options) is worked out once, not three regexes a key a frame
var SITE_INFO = {};
function siteInfo(key) {
  return SITE_INFO[key] || (SITE_INFO[key] = { extra:Object.hasOwnProperty.call(HISTORIC_PORT.detail.palette,key),
    detailOnly:/^(roof|wall|far|shati|park|rashidGarden|minor|major)/.test(key), shati:/^shati/.test(key),
    overlay:/^(minor|major|apron|parks|rashidGarden)$/.test(key),
    opt:key==='mosqueStone' ? { seed:143 } : /^(parks|rashidGarden)$/.test(key) ? { seed:55 } : key === 'apron' ? { seed:56 } : /^wall\d$/.test(key) ? { seed:58, farSky:1 } : /^farWall\d$/.test(key) ? { seed:60, farSky:1 } : /^(land|roof\d|farRoof\d)$/.test(key) ? { farSky:1 } : undefined });   // farSky: only the ground and the town, which reach the horizon, pay for the sky-coloured haze
}
function drawHistoric(detail, reflection) {
  Object.keys(G.site).forEach(function (key) {
    var I = siteInfo(key);
    if (!detail && (I.extra || I.detailOnly)) return;
    if (reflection && key==='landmarkGlass') return;
    if (I.shati && Math.hypot(eye[0] - 1310, eye[2] - 420) > 900) return;   // the camp's tanks, sheets and washing: only from the north beach and over it
    var style = SITE_STYLE[key];
    if (key === 'rubble' && histNight > 0.01) { var dk = 1 - 0.55 * histNight; style = [style[0].map(function (v) { return v * dk; }), style[1].map(function (v) { return v * dk; }), style[2]]; }
    if (I.overlay) { gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(-1, -2); }
    E.draw(G.site[key], style[0], style[1], style[2], I.opt);
    if (I.overlay) gl.disable(gl.POLYGON_OFFSET_FILL);
  });
}
// how far each kind of small thing is still worth drawing: fruit and flowers vanish first, tanks on the roofs last
var LIFE_FAR = { lifeFruit:220, lifeLemon:220, lifeIceFlower:220, lifeLily:220, lifeOleP:240, lifeOleW:240, lifeDish:260, lifeRebar:260, lifeWeed:200, lifeDune:260, lifePot:220, lifeIce:260, lifeGlassCar:300,
  lifeSabr:420, lifeShrub:420, lifeBoug:480, lifeClothR:480, lifeClothW:480, lifeClothB:480, lifeShutB:450, lifeShutG:450, lifeShutS:450, lifeMetal:420, lifeSolar:600, lifeTaxi:500, lifeTyre:260, lifeBumper:220, lifeCar:500, lifeCarD:500,
  lifeOleander:450, lifeTamarisk:500, lifeBark:500, lifeAwning:700, lifeLeaf:800, lifeTrunk:600, lifeFig:800, lifeOlive:800, lifeTankB:240, lifeTankW:240, lifeTankBF:1e9, lifeTankWF:1e9, lifeConcrete:1e9 };
function drawCityDetails(frustum) {
  var trim=SITE_STYLE.cityTrim, glass=SITE_STYLE.cityGlass;
  cityDetails.forEach(function (block) {
    if (!E.sphereIn(frustum,block.x,block.y,block.z,block.r)) return;
    E.draw(block.trim,trim[0],trim[1],trim[2]);
    E.draw(block.glass,glass[0],glass[1],glass[2],{ seed:59 });
  });
  if (GSN.dark && Math.hypot(eye[0] - 1310, eye[2] - 420) < 480) {
    var p4 = frustum[4], nearD = 150 * (coarse ? 0.7 : 1) * window.LOADK, NF = frustum.slice(0, 5).concat([[-p4[0], -p4[1], -p4[2], nearD - p4[3]]]);
    E.setCull(NF);
    for (var sk in GSN) { var sl = SNEAR_LOOK[sk]; for (var gi = 0; gi < GSN[sk].length; gi++) E.draw(GSN[sk][gi], sl[0], sl[1], sl[2], sl[3]); }   // in 16-bit pieces
    E.setCull(frustum);
  }
  var LP = HISTORIC_PORT.life.palette;
  if (!window.__lifeOff) lifeBlocks.forEach(function (block) {
    if (!E.sphereIn(frustum,block.x,block.y,block.z,block.r)) return;
    // small things fade out of the drawing list beyond a kilometre; the roofs' tanks still read from there
    var d = Math.hypot(block.x-eye[0],block.z-eye[2]) - block.r;
    block.keys.forEach(function (k) {
      if (d > (LIFE_FAR[k] || 1000) * (coarse ? 0.7 : 1) * window.LOADK) return;
      if (k === 'lifeTankBF' || k === 'lifeTankWF') { if (d <= 240 * (coarse ? 0.7 : 1) * window.LOADK) return; }   // near tanks take over inside 240 m
      var st = LP[k]; E.draw(useStreetDetail(block,k),st[0],st[1],st[2]);
    });
  });
}
var MARKET_Z = HISTORIC_PORT.marketZ;
G.life = {}; for (k in WD.life) G.life[k] = E.upload(WD.life[k]);
// glow sprites: a square for the halo, a strip for its reflection on the water
function quadMesh(y0, y1, legacyBatch) { var b = new E.MeshBuilder(); var a = b.add([-0.5, y0, 0], [0, 0]), c = b.add([0.5, y0, 0], [1, 0]), d = b.add([0.5, y1, 0], [1, 1]), e = b.add([-0.5, y1, 0], [0, 1]); b.quad(a, c, d, e); var m=b.finish();if(legacyBatch)m.bahrLegacyBatch=true;return E.upload(m); }
// the cone of light a lamp boat pours into the sea
(function () { var b = new E.MeshBuilder(), N = 20, top = [], bot = [];
  for (var i = 0; i <= N; i++) { var a = i / N * 6.283; top.push(b.add([Math.cos(a) * 0.5, -0.3, Math.sin(a) * 0.5], [i / N, 0])); bot.push(b.add([Math.cos(a) * 7.5, -15, Math.sin(a) * 7.5], [i / N, 1])); }
  for (i = 0; i < N; i++) b.quad(top[i], top[i + 1], bot[i + 1], bot[i]);
  G.cone = E.upload(b.finish()); })();
// shafts of sunlight under the water: a 40 m tile of slanted ribbons, laid round the eye 3 x 3 so they stay put in the world
var SHAFT_T = 40, shaftDir = null;
function buildShafts(sd) {
  var b = new E.MeshBuilder(), H = 16, k = 0.75 / Math.max(0.35, sd[1]), kx = clamp(-sd[0] * k, -0.9, 0.9), kz = clamp(-sd[2] * k, -0.9, 0.9);
  var rnd = (function () { var x = 7; return function () { x = (x * 16807) % 2147483647; return x / 2147483647; }; })();
  for (var i = 0; i < 26; i++) {
    var x = rnd() * SHAFT_T, z = rnd() * SHAFT_T, w = 0.6 + rnd() * 2.2, h = H * (0.6 + rnd() * 0.5), a = rnd() * 3.14;
    for (var c = 0; c < 2; c++) { var ca = Math.cos(a + c * 1.571) * w * 0.5, sa = Math.sin(a + c * 1.571) * w * 0.5;
      var p0 = b.add([x - ca, -0.15, z - sa], [i, 0]), p1 = b.add([x + ca, -0.15, z + sa], [i + 0.999, 0]);
      var p2 = b.add([x + ca * 1.6 + kx * h, -h, z + sa * 1.6 + kz * h], [i + 0.999, 1]), p3 = b.add([x - ca * 1.6 + kx * h, -h, z - sa * 1.6 + kz * h], [i, 1]);
      b.quad(p0, p1, p2, p3); }
  }
  if (G.shafts) E.free && E.free(G.shafts);
  G.shafts = E.upload(b.finish()); shaftDir = sd.slice();
}
function drawShafts(eye, S) {
  var sun = smooth((S.dir[1] + 0.02) / 0.3) * (1 - S.night * 0.9);
  if (sun < 0.03 || !S.dir) return;
  if (!shaftDir || Math.abs(shaftDir[0] - S.dir[0]) + Math.abs(shaftDir[1] - S.dir[1]) + Math.abs(shaftDir[2] - S.dir[2]) > 0.04) buildShafts(S.dir);
  var c = [0.16 * sun * S.sun[0], 0.30 * sun * S.sun[1], 0.30 * sun * S.sun[2]];
  var gx = Math.floor(eye[0] / SHAFT_T), gz = Math.floor(eye[2] / SHAFT_T);
  for (var i = -1; i <= 1; i++) for (var j = -1; j <= 1; j++) E.draw(G.shafts, c, c, 26, { off:[(gx + i) * SHAFT_T, 0, (gz + j) * SHAFT_T, 1] });
}
G.glowQ = quadMesh(-0.5, 0.5, true);
(function () { var b = new E.MeshBuilder(), q = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(function (c) { return b.add([c[0], 0, c[1]], [c[0] > 0 ? 1 : 0, c[1] > 0 ? 1 : 0]); }); b.quad(q[3], q[2], q[1], q[0]); b.quad(q[0], q[1], q[2], q[3]); G.poolQ = E.upload(b.finish()); })();   // a flat unit square for pools of light
G.reflQ = quadMesh(-0.15, 1.0, true);   // a lamp's streak on the water (mat 20): it had been swallowed into the comment above, so no streak was ever drawn
// Grow glow streams only to their observed high-water mark. Counts still reset each frame; original 4000 limit and order are unchanged.
var GLOW = {}; ['lamp', 'warm', 'green', 'red', 'sea', 'foam', 'moon'].forEach(function (c) { GLOW[c] = { data:new Float32Array(16*8), n:0, buf:null, bufLen:0, rdata:new Float32Array(16*8), rn:0, rbuf:null, rbufLen:0 }; });
function growGlow(data) {var next = new Float32Array(Math.min(4000*8,data.length*2));next.set(data);return next;}
function flushGlow(g, reflected) {
 var d=reflected?g.rdata:g.data, n=reflected?g.rn:g.n, b=reflected?g.rbuf:g.buf, len=reflected?g.rbufLen:g.bufLen;
 if(d.length>len){
   // makeInst uploads the current contents; avoid a second upload on this one draw.
   var replacement=E.makeInst(d);if(b)E.freeInst(b);b=replacement;
   if(reflected){g.rbuf=b;g.rbufLen=d.length;}else{g.buf=b;g.bufLen=d.length;}
 }else E.fillInst(b,d,n);
 return b;
}
// white water drawn as see-through pieces rather than added light: flat patches on the sea, puffs of spray
var FOAMF = { data:new Float32Array(4000 * 8), n:0 }, FOAMP = { data:new Float32Array(2000 * 8), n:0 }, SHADE = { data:new Float32Array(3000 * 8), n:0 }; FOAMF.buf = E.makeInst(FOAMF.data); FOAMP.buf = E.makeInst(FOAMP.data); SHADE.buf = E.makeInst(SHADE.data);
// shadows of the fish and turtles on the sand of the shallows, soft and drifting, seen down through clear water
function seaShadows(sunY, sk) {
  SHADE.n = 0; SHADE.top = eye[1] > 1.2; if (sk <= 0.02) return;
  for (var fk in GF) { var F = GF[fk], D = F.data; for (var i = 0; i < F.n; i += (F.n > 300 ? 2 : 1)) { var o = i * 8, x = D[o], y = D[o + 1], z = D[o + 2];
    var g = HARBOUR.groundY(x, z); if (g < -6 || g > -0.2 || Math.abs(x - eye[0]) > 90 || Math.abs(z - eye[2]) > 90) continue; var h = y - g;
    shadeAdd(x + sunY[0] * h, g + 0.04, z + sunY[1] * h, D[o + 3] * (1.1 + h * 0.08), D[o + 4], 0.45, sk * Math.max(0.15, 1 - h * 0.12)); } }
  CRW.list.forEach(function (c) { if (c.k === 'jelly' || Math.abs(c.x - eye[0]) > 90 || Math.abs(c.z - eye[2]) > 90) return; var g = HARBOUR.groundY(c.x, c.z); if (g < -7 || g > -0.3) return; var h = c.y - g; if (h < 0.3) return;
    shadeAdd(c.x + sunY[0] * h, g + 0.04, c.z + sunY[1] * h, c.K.scale * 1.6, c.yaw, 0.8, sk * Math.max(0.2, 1 - h * 0.1)); });
}
// seen from above the water, a shadow on the sand is drawn where the eye's line to it crosses the surface, so the sea doesn't hide it
function shadeAdd(x, g, z, size, yaw, aspect, k) {
  if (SHADE.top) { var t = (eye[1] - 0.45) / (eye[1] - g); x = eye[0] + (x - eye[0]) * t; z = eye[2] + (z - eye[2]) * t; g = eye[1] + (g - eye[1]) * t; size *= t; k *= 1.25; }
  foamAdd(SHADE, x, g, z, size, yaw, aspect, k, 0);
}
// Wakes only. paceRoute places samples at equal intervals on the distance axis.
// Confirm the bracketing pair before using it, including at exact knots. The
// original lower-bound lookup handles round-off, zero and irregular routes.
// Reuse the two ends of a ribbon; no scratch value escapes the current draw.
var wakeA = {}, wakeB = {};
function wakePoint(route,distance,out) {
  var hi = Math.ceil(distance / route[1].s);
  if (hi>0 && hi<route.length && route[hi-1].s<distance && distance<=route[hi].s) {
    var a=route[hi-1], b=route[hi], f=(distance-a.s)/(b.s-a.s);
    out.x=mix(a.x,b.x,f); out.z=mix(a.z,b.z,f); out.yaw=angleTo(a.yaw,b.yaw,f);
    return out;
  }
  return routeSample(route,distance,'s');
}
// Render-space wake LOD. The full Kelvin wedge remains untouched close up. Low-pass
// the arms to six curved route segments (+ four prop-wash pieces) as texture falls below a pixel.
function wakeMeters(bo,v,p,h){
  var depth=Math.max(1,-(v[2]*bo.x+v[10]*bo.z+v[14]));
  return 2*depth/(Math.max(1,h)*p[5]);
}
function wakeRibbons(bo,ty,meters,gain,fr) {
  if(gain<=.002)return;
  var b=bo.route, end=b[b.length-1].s,dir=bo.direction,reach=ty.len*.45,
      start=bo.distance-dir*reach,available=dir>0?start:end-start;
  if(available<=0||start<0||start>end)return;
  var maxLength=Math.min(available,72), p=wakePoint(b,start,wakeA), a=0;
  for(var j=0;j<6 && a<maxLength;j++){
    var next=Math.min(a+12,maxLength),q=wakePoint(b,start-dir*next,p===wakeA?wakeB:wakeA),mid=(a+next)*.5,
        lat0=ty.beam*.5+.40*a,lat1=ty.beam*.5+.40*next,
        ax=Math.cos(p.yaw),az=-Math.sin(p.yaw),bx=Math.cos(q.yaw),bz=-Math.sin(q.yaw);
    for(var side=-1;side<=1;side++){if(side===0 && j>=4)continue;
      var x0=p.x+side*ax*lat0,z0=p.z+side*az*lat0,x1=q.x+side*bx*lat1,z1=q.z+side*bz*lat1,
          vx=x1-x0,vz=z1-z0,len=Math.hypot(vx,vz);
      if(len<.1)continue;
      var x=(x1+x0)*.5,z=(z1+z0)*.5,wide=side?2.25+.025*mid:ty.beam*.70+mid*.065,
          width=Math.max(wide,Math.min(10,meters*2.2)), // use physical pixels, conserve coverage when widened
          energy=gain*Math.exp(-mid*(side?.021:.044))*wide/width*(side?.85:.88);
      foamAdd(FOAMF,x,HARBOUR.waterHeight(x,z,tNow)+.18,z,len*1.30,Math.atan2(vx,vz),width/(len*1.30),energy,-3);
    }
    p=q;a=next;
  }
}
function foamAdd(F, x, y, z, size, yaw, aspect, k, seed) {
  if (k <= 0.01 || F.n * 8 >= F.data.length) return;
  var o = F.n * 8, D = F.data; D[o] = x; D[o + 1] = y; D[o + 2] = z; D[o + 3] = size; D[o + 4] = yaw; D[o + 5] = seed % 40; D[o + 6] = Math.min(1, k); D[o + 7] = aspect; F.n++;
}
var GLOW_COL = { lamp:[1.0, 0.97, 0.90], warm:[1.0, 0.80, 0.50], green:[0.35, 1.0, 0.45], red:[1.0, 0.25, 0.18], sea:[0.30, 0.78, 1.0], foam:[0.55, 0.62, 0.62], moon:[0.80, 0.84, 0.92] };
// a lamp within about 20 m of open water (checked once per lamp): its light lies on the sea
function wetLamp(m) { if (m.wet == null) { m.wet = false; for (var a = 0; a < 8 && !m.wet; a++) for (var r = 4; r <= 22; r += 6) if (HARBOUR.groundY(m[0] + Math.cos(a * 0.785) * r, m[2] + Math.sin(a * 0.785) * r) < -0.4) { m.wet = true; break; } } return m.wet; }
// Static wet contacts only; test the lamp itself then nearby concentric rings once.
function harborFoot(m) {
  if(m.harborWet !== undefined)return m.harborWet;
  if(HARBOUR.groundY(m[0],m[2])<-.4)return (m.harborWet=[m[0],m[2]]);
  for(var r=1;r<=15;r+=2)for(var i=0;i<8;i++){
    var ang=i*Math.PI*.25, x=m[0]+Math.cos(ang)*r,z=m[2]+Math.sin(ang)*r;
    if(HARBOUR.groundY(x,z)<-.4)return (m.harborWet=[x,z]);
  }
  return (m.harborWet=false);
}
function glowAdd(c, x, y, z, size, k, refl, wetFoot) {
  var g = GLOW[c]; if (g.n >= 4000 || k <= 0.002) return;
  if (g.n * 8 === g.data.length) g.data=growGlow(g.data); var o = g.n * 8; g.data[o] = x; g.data[o + 1] = y; g.data[o + 2] = z; g.data[o + 3] = size; g.data[o + 4] = 0; g.data[o + 5] = 0; g.data[o + 6] = k; g.data[o + 7] = 0; g.n++;
  // its streak on the water (refl: true, or how much stronger): drawn longer the further off it is, as a lamp's
  // reflection stretches toward whoever looks at it across the water
  if (refl && g.rn < 4000 && (!wetFoot || seaStencil)) {
    // The source stays on its actual head; the water image starts at the nearest wet edge.
    if(wetFoot){x=wetFoot[0];z=wetFoot[1];}
    var rd = Math.hypot(x - eye[0], z - eye[2]), rs = Math.max(size * 0.8, rd * 0.018);
    var trueLamp=c==='warm'||c==='lamp'||c==='red'||c==='green';
    // World-space width: a distant boat must not create a hundred-metre bar.
    if(trueLamp)rs=wetFoot?Math.min(6.8,Math.max(size*.95,rd*.016)):Math.min(5.0,Math.max(.7,size*.72)+Math.min(1.6,rd*.004));
    if(g.rn*8===g.rdata.length)g.rdata=growGlow(g.rdata); o = g.rn * 8; g.rdata[o] = x; g.rdata[o + 1] = 0; g.rdata[o + 2] = z; g.rdata[o + 3] = rs; g.rdata[o + 4] = 0; g.rdata[o + 5] = 0;
    g.rdata[o + 6] = k * Math.min(1, 6 / Math.max(1, y)) * (refl === true ? 1 : refl); var ext = Math.max(0, Math.min(70, rd * 0.35) / rs - 9), eh = Math.max(0, eye[1]), sE = eh / Math.max(1e-3, Math.hypot(rd, eh)), graz = (1 - sE) * (1 - sE) * (1 - sE);
    g.rdata[o + 7] = (1 + (8 + ext) * graz) - 9;
    if(trueLamp){var stretch=wetFoot?Math.min(53,14+6*Math.sqrt(Math.max(y,0))+rd*.055):Math.min(42,7+4*Math.sqrt(Math.max(y,0))+Math.min(15,.04*rd));
      g.rdata[o+7]=((1-graz)*rs*1.15 + graz*stretch)/rs-9;
      g.rdata[o+6]*=(1-.44*smooth((rd-90)/650))*(.80+.20*graz);}
    g.rn++; }   // the streak only stretches when the water is seen at a low angle; from above it shrinks to a glint under the lamp
}
G.boats = {}; for (k in WD.boatTypes) { var bt = WD.boatTypes[k]; G.boats[k] = { cap:E.upload(bt.hull.cap), hull:E.upload(bt.hull), paint:E.upload(bt.paint), wood:E.upload(bt.wood), lamps:bt.lamps ? E.upload(bt.lamps) : null }; }
// the launches' blue steel (gantry, booms, net drum): its own mesh so it stays blue whatever the livery
for (k in WD.boatTypes) if (WD.boatTypes[k].steel) G.boats[k].steel = E.upload(WD.boatTypes[k].steel);
// tyres hung as fenders (launches, lamp boats), and the nets and floats in the fleet's hasakas
for (k in WD.boatTypes) ['dark', 'netA', 'netB', 'floats', 'flagK', 'flagW', 'flagG', 'flagR'].forEach(function (part) { if (WD.boatTypes[k][part]) G.boats[k][part] = E.upload(WD.boatTypes[k][part]); });
var BOAT_DARK = [0.07, 0.07, 0.075];
function drawBoatGear(t, o) {   // after the hull, paint and wood: o.kind is left at 1
  o.kind = 1;
  if (t.dark) E.draw(t.dark, BOAT_DARK, BOAT_DARK, 18, o);
  if (t.flagK) { E.draw(t.flagK, [0.04, 0.04, 0.04], [0.04, 0.04, 0.04], 18, o); E.draw(t.flagW, [0.96, 0.96, 0.94], [0.96, 0.96, 0.94], 18, o); E.draw(t.flagG, [0.02, 0.46, 0.22], [0.02, 0.46, 0.22], 18, o); E.draw(t.flagR, [0.82, 0.08, 0.10], [0.82, 0.08, 0.10], 18, o); }
  if (t.netA) { E.draw(t.netA, [0.16, 0.40, 0.24], [0.16, 0.40, 0.24], 18, o); E.draw(t.netB, [0.30, 0.08, 0.09], [0.30, 0.08, 0.09], 18, o); E.draw(t.floats, [0.95, 0.93, 0.88], [0.95, 0.93, 0.88], 18, o); }
}
// the basin's moored hasakas, one baked mesh per colour (harbour.js placeMoored)
G.moored = (WD.mooredGroups || []).map(function (g) { return { col:g.col, stripe:g.stripe, style:g.style || 0, hull:E.upload(tiled(g.hull, TILE_PAD)), paint:E.upload(tiled(g.paint, TILE_PAD)), wood:E.upload(tiled(g.wood, TILE_PAD)), cap:E.upload(tiled(g.cap, TILE_PAD)) }; });   // spread over the whole harbour: tiled like the site
// what lies in the moored boats: nets in green, dark red and orange, white sacking, a blue tarp, and the floats
var MX = (WD.mooredGroups && WD.mooredGroups.extra) || {}, GMX = {};
Object.keys(MX).forEach(function (k) { GMX[k] = E.upload(tiled(MX[k], TILE_PAD)); }); MX = null; WD.mooredGroups = null;
var MX_LOOK = { netG:[[0.14, 0.38, 0.22], [0.22, 0.50, 0.30], 0], netR:[[0.30, 0.08, 0.09], [0.40, 0.13, 0.12], 0], netO:[[0.86, 0.42, 0.14], [0.94, 0.56, 0.20], 0],
  netW:[[0.86, 0.85, 0.80], [0.94, 0.93, 0.89], 0], netB:[[0.16, 0.36, 0.64], [0.22, 0.46, 0.74], 0], floats:[[0.95, 0.60, 0.16], [0.97, 0.95, 0.90], 0] };
function drawMoored(depthOnly) {
  G.moored.forEach(function (g) {
    if (depthOnly) { E.draw(g.cap, [0, 0, 0], null, 18, { pheno:[0, 0, 0, 0] }); return; }
    var o = { pheno:[0, 0, 0, 0], seed:3.1 + g.style * 100 };
    o.kind = 0; E.draw(g.hull, g.col, g.stripe, 18, o); o.seed = 3.1;
    o.kind = 1; E.draw(g.paint, [0.13, 0.13, 0.14], [0.13, 0.13, 0.14], 18, o);
    o.kind = 2; E.draw(g.wood, [0.5, 0.4, 0.3], [0.6, 0.5, 0.4], 18, o);
  });
  if (!depthOnly) Object.keys(GMX).forEach(function (k) { var L = MX_LOOK[k]; E.draw(GMX[k], L[0], L[1], L[2], { seed:77 }); });
}

// water: 'fine' = the new sea (trochoidal swells, short waves, glow through the crests, ripples round hulls),
// 'light' = the first sea, cheap for weak phones. Remembered; phones start light.
var WATERQ = 0, manualWater = false, slowT = 0, slowT2 = 0;
(function () { var saved = null; try { saved = localStorage.getItem('bahr.water.v1'); } catch (e) {}
  manualWater = saved === 'fine-manual';
  WATERQ = saved ? (saved === 'fine' || manualWater ? 1 : 0) : (coarse ? 0 : 1); })();
var BOATU = new Float32Array(32), BOATUB = new Float32Array(32);
function setWater(q, preference) {
  if (q && !G.seaHQ) G.seaHQ = E.upload(tiled(HARBOUR.buildSeaHQ(), SEA_PAD));
  WATERQ = q && G.seaHQ ? 1 : 0; HARBOUR.waterQ = WATERQ;
  slowT = 0;
  if (preference) {
    manualWater = preference === 'manual' && Boolean(WATERQ);
    try { localStorage.setItem('bahr.water.v1', manualWater ? 'fine-manual' : 'light'); } catch (e) {}
  }
  var b = document.getElementById('waterq'); if (b) { b.classList.toggle('fine', !!WATERQ); b.querySelector('.q').textContent = WATERQ ? 'fine' : 'light'; b.setAttribute('aria-label', WATERQ ? 'Water: fine (tap for light)' : 'Water: light (tap for fine)'); }
}
function switchWater() { setWater(!WATERQ, 'manual'); }
G.palms = WD.palms.map(function (p) { return { stem:E.upload(p.stem), leaves:E.upload(p.leaves), fruit:E.upload(p.fruit) }; });
var palmInst = [[], [], []];
WD.palmPts.forEach(function (p, i) { palmInst[i % 3].push(p[0], p[1], p[2], 0.85 + (i * 0.37 % 0.3), i * 2.1, (i * 37) % 900, 0.9 + (i * 0.13 % 0.2), 0); });
// each variant's palms sorted into 120 m tiles, each tile boxed by its palms' spheres (the meshes' own reach times
// the palm's scale, and a metre over for the fronds' flutter): the shadow and main passes skip tiles out of view
var PALM_EXT = [0, 1, 2].map(function (v) { var R = 0, y0 = 1e9, y1 = -1e9;
  [WD.palms[v], WD.palmsLo[v]].forEach(function (p) { ['stem', 'leaves', 'fruit'].forEach(function (k) { var m = p[k], P = m && m.positions; if (!P) return;
    for (var i = 0; i < P.length; i += 3) { R = Math.max(R, Math.hypot(P[i], P[i + 2])); y0 = Math.min(y0, P[i + 1]); y1 = Math.max(y1, P[i + 1]); } }); });
  return { R:R, y0:y0, y1:y1 }; });
var PALM_T = palmInst.map(function (a, v) { var X = PALM_EXT[v];
  return E.tileInst(new Float32Array(a), 120, function (d, o) { var s = d[o + 3]; return [d[o], d[o + 1] + s * (X.y0 + X.y1) / 2, d[o + 2], Math.hypot(s * X.R, s * (X.y1 - X.y0) / 2) + 1]; }); });
G.palmInst = PALM_T.map(function (t) { return { buf:E.makeInst(t.data), n:t.data.length / 8, tiles:t.tiles }; });
// palms near the eye in full, every leaflet and date; further off the same palms with broad leaflets and lumped bunches
G.palmsLo = WD.palmsLo.map(function (p) { return { stem:E.upload(p.stem), leaves:E.upload(p.leaves), fruit:E.upload(p.fruit) }; });
// all uploaded: the CPU copies of the map-wide meshes would only sit in a phone's memory now (some 30 MB). The beach face stays
// for the street life's sand heights below
WD.ground = WD.sea = WD.sky = WD.life = WD.mooredGroups = WD.palms = WD.palmsLo = null; Object.keys(WD.site).forEach(function (key) { if (key !== 'beachFace') WD.site[key] = null; });
var PALM_NEAR = coarse ? 45 : 70, palmEye = [1e9, 0, 1e9];
G.palmSplit = PALM_T.map(function (pt) { var n = pt.data.length; return { all:pt.data, tiles:pt.tiles, nt:[], ft:[], near:new Float32Array(n), far:new Float32Array(n), nn:0, nf:0, bufN:E.makeInst(new Float32Array(n)), bufF:E.makeInst(new Float32Array(n)) }; });
__m('pre-trees'); var TRS = TREES.build(); __m('trees'); E.deferTownMap=true; TOWNMAP.build(); __m('townmap'); CORNICHE.build(); __m('corniche'); STREETS.build(); __m('streets'); STREETLIFE.build(TRS, WD.palmPts, HISTORIC_PORT.beachFaceTop || WD.site.beachFace); __m('streetlife');
E.deferTownMap=false;
E.setTownMap(TOWNMAP.canvas); // Includes sand lots, or the base town if none were produced.
E.setG('uGridAll', '1f', 0);
function palmLod() {
  if (Math.abs(eye[0] - palmEye[0]) + Math.abs(eye[2] - palmEye[2]) < 10) return; palmEye = eye.slice();
  G.palmSplit.forEach(function (P) { P.nn = P.nf = 0; P.nt = []; P.ft = [];
    P.tiles.forEach(function (t) { var n0 = P.nn, f0 = P.nf;   // the near and far lists keep the tiles' order, so each tile is a range of each
      for (var o = t.s * 8; o < (t.s + t.n) * 8; o += 8) { var near = Math.hypot(P.all[o] - eye[0], P.all[o + 2] - eye[2]) < PALM_NEAR;
        var D = near ? P.near : P.far, k = (near ? P.nn++ : P.nf++) * 8; for (var q = 0; q < 8; q++) D[k + q] = P.all[o + q]; }
      P.nt.push({ s:n0, n:P.nn - n0, b:t.b }); P.ft.push({ s:f0, n:P.nf - f0, b:t.b }); });
    if (P.nn) E.fillInst(P.bufN, P.near, P.nn); if (P.nf) E.fillInst(P.bufF, P.far, P.nf); });
}
// the seabed: kurkar reefs as one mesh, plants instanced from the cells near the eye
var BEDW = SEABED.build(), GB = {}, bedEye = [1e9, 0, 1e9];
__m('seabed');
G.rocks = E.upload(tiled(BEDW.rocks, TILE_PAD));
(function () { var bm = SEABED.bedMap(BEDW.reefs); E.setBedMap(bm.data, bm.w, bm.h); })();
var BED_LOOK = { cymo:[0, [0.10, 0.28, 0.10], [0.38, 0.62, 0.22], 16000], halo:[1, [0.07, 0.22, 0.09], [0.22, 0.46, 0.18], 14000], padina:[2, [0.46, 0.34, 0.17], [0.60, 0.48, 0.26], 2000], urchin:[3, [0.09, 0.04, 0.09], [0.30, 0.10, 0.26], 2000], ulva:[4, [0.18, 0.48, 0.13], [0.52, 0.84, 0.32], 2000], cysto:[5, [0.24, 0.18, 0.07], [0.62, 0.50, 0.20], 3000], stone:[6, [0.50, 0.42, 0.28], [0.74, 0.64, 0.46], 1500], star:[7, [0.90, 0.36, 0.10], [0.99, 0.74, 0.42], 1000], cucumber:[8, [0.05, 0.04, 0.04], [0.20, 0.16, 0.13], 1000], shells:[9, [0.72, 0.64, 0.52], [0.95, 0.92, 0.84], 3000] };
for (var bk in BED_LOOK) { var BL = BED_LOOK[bk]; GB[bk] = { mesh:E.upload(BEDW.meshes[bk]), kind:BL[0], base:BL[1], acc:BL[2], data:new Float32Array(BL[3] * 8), n:0 }; GB[bk].buf = E.makeInst(GB[bk].data); }
// the layers of the coast: Anthedon, columns on the seabed, the buoy line, the plaque posts
var TW = TOUR.build(), GT = {}; for (var tk2 in TW) GT[tk2] = E.upload(TW[tk2]);
__m('tour');
// things the sea keeps: found by swimming close, remembered
var FW = FINDS.build(TW), GFD = {}; for (var fk2 in FW.meshes) GFD[fk2] = E.upload(FW.meshes[fk2]);
var findsBook = AQUARIUM.findBook(FW.list), FOUND = findsBook.seen;
var FIND_COL = { jar:[[0.70, 0.40, 0.25], [0.62, 0.44, 0.30]], anchor:[[0.56, 0.53, 0.47], [0.42, 0.46, 0.36]], weights:[[0.40, 0.42, 0.44], [0.55, 0.50, 0.40]] };
function findsNear() {
  if (!(eye[1] < 0) || TOUR.grand.on) return;   // the grand tour finds nothing for the player
  FW.list.forEach(function (f) { if (FOUND[f.id] || Math.hypot(f.x - eye[0], f.y - eye[1], f.z - eye[2]) > 7.5) return;
    if (!findsBook.add(f.id, 1)) return;
    var L = FINDS.LORE[f.lore], n = Object.keys(FOUND).length;
    toastQ.push({ ar:L.ar, en:L.en, note:n + ' / ' + FW.list.length });
    if (!plqOpen || plqOpen.find) plaque({ en:L.en, ar:L.ar, t_en:L.t_en, t_ar:L.t_ar, under:true, find:true }); });
}
// an old launch lying on the seabed outside the breakwater, half full of sand, tipped on its side
var WRECK = (function () { var x = -125, z = -475; for (var zz = -405; zz > -550; zz -= 4) if (HARBOUR.groundY(x, zz) < -6 && HARBOUR.armDist(x, zz) > 30) { z = zz; break; }
  return { x:x, z:z, y:HARBOUR.groundY(x, z) - 0.35, yaw:0.9 }; })();
function drawWreck(FR) {
  var W = WRECK; if (Math.hypot(W.x - eye[0], W.z - eye[2]) > 80 || !E.sphereIn(FR, W.x, W.y, W.z, 8)) return;
  var t = G.boats.launch, o = { off:[W.x, W.y, W.z, 1], yaw:W.yaw, seed:3, pheno:[0, 0, 0.2, 1] };
  o.kind = 0; E.draw(t.hull, [0.30, 0.34, 0.30], [0.40, 0.42, 0.36], 18, o);
  o.kind = 1; E.draw(t.paint, [0.26, 0.30, 0.27], [0.26, 0.30, 0.27], 18, o);
  o.kind = 2; E.draw(t.wood, [0.17, 0.19, 0.15], [0.22, 0.24, 0.18], 18, o);
}
function drawFinds(FR) {
  drawWreck(FR);
  FW.list.forEach(function (f) { var d = Math.hypot(f.x - eye[0], f.z - eye[2]); if (d > 70 || !E.sphereIn(FR, f.x, f.y, f.z, 1.5)) return;
    var c = FIND_COL[f.kind]; E.draw(GFD[f.kind], c[0], c[1], 3, { off:[f.x, f.y, f.z, 1], yaw:f.yaw, seed:f.x });
  });
}
function findGlints() {
  FW.list.forEach(function (f) { if (FOUND[f.id] || Math.hypot(f.x - eye[0], f.z - eye[2]) > 40) return;
    glowAdd('warm', f.x, f.y + 0.35 + Math.sin(tNow * 1.3 + f.x) * 0.1, f.z, 0.22, 0.25 + 0.2 * Math.max(0, Math.sin(tNow * 2.1 + f.z)), false); });
}
var STOPS = TOUR.stops();
// the day's catch laid out on the four market counters
var MKT = [];
(function () { var r = M.rng(31), kinds = ['sardine', 'sultan', 'bouri', 'ajaj'];
  kinds.forEach(function (id, ci) {
    var sp = SEA.byId[id], L = sp.len, cx = 24 + ci * 6.6, arr = [], cols = Math.floor(4.2 / (L * 0.62)), rows = Math.floor(1.4 / (L * 1.05));
    for (var a = 0; a < cols; a++) for (var b = 0; b < rows; b++) for (var lay = 0; lay < (id === 'sardine' ? 2 : 1); lay++)
      arr.push(cx - 2.1 + (a + 0.5) * 4.2 / cols + (r() - 0.5) * 0.03, 2.62 + lay * 0.04 + sp.w * L * 0.5, MARKET_Z - 2 - 0.7 + (b + 0.5) * 1.4 / rows, L * (0.9 + r() * 0.2), (b % 2 ? 0 : Math.PI) + (r() - 0.5) * 0.25, (a * 7 + b) % 997, 0.85 + r() * 0.3, 0);
    var d = new Float32Array(arr); MKT.push({ sp:sp, buf:E.makeInst(d), n:arr.length / 8 });
  }); })();
// the people of the port
var CRD = CROWD.build();
__m('crowd');
// carts on the fishing quay, a few metres in from the edge, each on its own stretch either side of the net heaps (and clear
// of the man standing at x -123 and the walkers by the market)
// the painted wall along the back of the west quay
var MUR = MURALS.build(HARBOUR, -232, -48);
var CRT = CARTS.build(1.7, function (x) { return HARBOUR.quayEdge(x); }, [[-230, -136, 6], [68, 128, 3.5], [-114, -46, 8.5], [190, 240, 4]]);
var roadTraffic = TRAFFIC_SIM.create({cap:12});
var roadTrafficArt = TRAFFIC_ART.init();
var WLD = WILDLIFE.build();   // cormorants, egrets, gulls at rest, the port cats, pigeon lofts, swifts, the quail nets
var GUL = GULLS.build();
var KIT = KITES.build(HISTORIC_PORT.beach);
// the big animals, one draw each
var CRW = CREATURES.build(), GC = {};
for (var ck in CRW.meshes) GC[ck] = E.upload(CRW.meshes[ck]);
var JSW = { data:new Float32Array(110 * 8), n:0 }; JSW.buf = E.makeInst(JSW.data);   // the nomad jellyfish swarm round a diver
// the fish: one mesh and one instance buffer per kind
var FISH = SEA.build(), GF = {};
__m('sea');
SEA.SPECIES.forEach(function (sp) {
  var n = 0; FISH.schools.forEach(function (s) { if (s.sp === sp) n += s.fish.length; });
  var f = GF[sp.id] = { sp:sp, mesh:E.upload(FISH.meshes[sp.id]), data:new Float32Array(Math.max(1, n) * 8), n:0 };
  f.buf = E.makeInst(f.data);
});

// ---------- the night fleet: launches and lamp boats go out at dusk and come home at dawn ----------
var FLEET = [];
// open water just outside the harbour mouth, where every boat's way to its grounds begins
var SEAGATE = HISTORIC_PORT.gate;
// The line of buoys (tour.js) stands for the enforced fishing limit. The night boats run out to it, turn back
// just short of it and work in a long row inside it; nothing crosses it. limitZ(x): the line's z at x.
function limitZ(x) {
  var B = TOUR.buoys, n = B.length, i = 0;
  if (x >= B[n - 1][0]) i = n - 2; else while (i < n - 2 && B[i + 1][0] < x) i++;
  var a = B[i], c = B[i + 1]; return a[1] + (c[1] - a[1]) * (x - a[0]) / (c[0] - a[0]);
}
var LINE = { x0:-495, step:90, outer:28, inner:58, lane:100, turn:9, approach:130 };
(function () {
  var r = M.rng(48), b = WD.boats;
  // Small timetable offsets for vessels sharing the same bend or fairway.
  var leaveSpacing = {3:.003,6:-.006};
  var returnSpacing = {3:-.012,6:-.006,7:-.011,8:-.011,9:-.006};
  b.forEach(function (bo) { if (bo.fishing && bo.kind !== 'hasaka') FLEET.push(bo); });
  // Each boat's place in the outer row, 90 m apart along the whole line. The first to leave goes furthest,
  // so no boat ever catches up another in the fairway, going out or coming home.
  var spots = FLEET.map(function (bo, i) { return LINE.x0 + i * LINE.step; });
  spots.sort(function (p, q) { return Math.abs(q - SEAGATE[0]) - Math.abs(p - SEAGATE[0]); });
  FLEET.forEach(function (bo, i) {
    bo.home = [bo.x, bo.z, bo.yaw];
    r(); r();
    var gx = spots[i], ax = gx + 12;
    // straight out from the shoreward side, a sharp turn back just short of the buoys, then lie to in the row
    bo.via = [[ax, limitZ(ax) + LINE.approach], [ax, limitZ(ax) + LINE.turn]];
    bo.ground = [gx - 6, limitZ(gx - 6) + LINE.outer];
    bo.leave = 0.735 + i * 0.008 + r() * 0.008 + (leaveSpacing[i] || 0);
    bo.back = 0.15 + i * 0.009 + (returnSpacing[i] || 0);
  });
  // by day the small hasakas go out alone, one man and his lines, not far, and are back before dusk
  var hs = b.filter(function (bo) { return bo.kind === 'hasaka' && bo.fishing; }).slice(0, 5);
  hs.forEach(function (bo, i) {
    bo.home = [bo.x, bo.z, bo.yaw]; bo.day = true;
    var a = (i / Math.max(1, hs.length - 1) - 0.5) * 1.4 + (r() - 0.5) * 0.2, d = 80 + r() * 110;
    bo.ground = [SEAGATE[0] + Math.sin(a) * d, SEAGATE[1] - Math.cos(a) * d * 0.9];
    bo.leave = 0.34 + i * 0.017; bo.back = 0.60 + i * 0.01 - (i===3 ? .006 : 0);
    FLEET.push(bo);
  });
  FLEET.forEach(buildRoute);
})();
// The rest of the night fleet: lamp boats from the Strip's other landings, working the same line. In 2019 Gaza had
// about 1,200 fishing boats; these fill out the row between the port's own boats, one in each gap and a second row
// behind. They come in along the coast from both ends at dusk, innermost first, and go home the same way after
// dawn. Only the ones near the eye get a whole boat's drawing; the rest are one instanced draw per livery.
var FARLINE = [];
(function () {
  var r = M.rng(1219), END = 1400, night = FLEET.filter(function (bo) { return !bo.day; }), sides = {};
  // small timetable offsets so the port's boats coming home cross the coast lane between these, not into them
  var backNudge = { 1:-.002, 13:-.002, 19:.002 };
  var liv = [night[1], night[4], night[7]].map(function (bo) { return [bo.col, bo.stripe, bo.cabin]; });
  var spots = [];
  night.forEach(function (bo, k) { var g = LINE.x0 + k * LINE.step;
    if (k < night.length - 1) spots.push([g + LINE.step / 2, LINE.outer]);
    spots.push([g - LINE.step / 4, LINE.inner]); });
  spots.forEach(function (s, n) {
    var x = s[0] + (r() - 0.5) * 5, side = x < 0 ? -1 : 1, lv = liv[n % 3];
    var bo = { kind:'lamp', far:true, side:side, group:n % 3, col:lv[0], stripe:lv[1], cabin:lv[2], seed:r() * 10, speed:9000,
      ground:[x, limitZ(x) + s[1] + (r() - 0.5) * 4], out:0 };
    (sides[side] = sides[side] || []).push(bo);
  });
  for (var sd in sides) {
    var L = sides[sd].sort(function (p, q) { return Math.abs(p.ground[0]) - Math.abs(q.ground[0]); });
    L.forEach(function (bo, j) {
      // each waits in its own place in the queue up the coast, out of sight
      var fx = bo.side * (END + j * 30), x = bo.ground[0], F = [fx, limitZ(fx) + LINE.lane], W = [x + bo.side * 30, limitZ(x + bo.side * 30) + LINE.lane];
      bo.home = [F[0], F[1], Math.atan2(W[0] - F[0], W[1] - F[1])]; bo.path = [W];
      bo.x = F[0]; bo.z = F[1]; bo.yaw = bo.home[2];
      bo.leave = 0.716 + j * 0.0075 + r() * 0.002;
      bo.back = 0.118 + (L.length - 1 - j) * 0.0075 + r() * 0.002 + (backNudge[FARLINE.length] || 0);
      buildRoute(bo); FARLINE.push(bo);
    });
  }
})();
var FARI = [0, 1, 2].map(function (i) { var d = new Float32Array(FARLINE.length * 8), b = FARLINE.filter(function (bo) { return bo.group === i; })[0];
  return { data:d, buf:E.makeInst(d), n:0, lv:[b.col, b.stripe, b.cabin] }; }), FARPOOL = [];
// near ones go back in `near` to be drawn as whole boats; far ones are packed for the instanced draw, with one lamp glow each
function farLine(near, S, FR, lampK, under) {
  FARI.forEach(function (g) { g.n = 0; }); FARPOOL.length = 0;
  if (under) return;
  var lit = clamp(S.night * 1.4, 0, 1);
  FARLINE.forEach(function (bo) {
    if (!bo.shown) return;
    var glow = lit * smooth((bo.out - .35) / .30);
    if (lampK > 0 && bo.atSea && !bo.moving) FARPOOL.push([bo.x, bo.z, lampK, bo]);
    if (!E.sphereIn(FR, bo.x, 1, bo.z, 10)) return;
    if (Math.hypot(bo.x - eye[0], bo.z - eye[2]) < 200) { near.push(bo); return; }
    var g = FARI[bo.group], o = g.n * 8, D = g.data, h = HARBOUR.waterHeight(bo.x, bo.z, tNow);
    D[o] = bo.x; D[o + 1] = h; D[o + 2] = bo.z; D[o + 3] = 1; D[o + 4] = bo.yaw; D[o + 5] = 0; D[o + 6] = 1; D[o + 7] = 0; g.n++;
    var gs = Math.max(6.5, Math.hypot(bo.x - eye[0], bo.z - eye[2]) * 0.009);
    if (glow > 0.02) { var haze=smooth((Math.hypot(bo.x-eye[0],bo.z-eye[2])-200)/780);
      glowAdd('warm',bo.x,h+2.3,bo.z,gs*0.83,glow*(.98-.55*haze),true);
      glowAdd('lamp',bo.x,h+2.0,bo.z,gs*1.75,glow*(.11-.06*haze),false); }
  });
}
function farLineDraw(S) {
  var t = G.boats.lamp, glow = clamp(S.night * 1.4, 0, 1);
  FARI.forEach(function (g, i) { if (!g.n) return; E.fillInst(g.buf, g.data, g.n);
    var o = { seed:3.7 + i, pheno:[0, glow, 0, 0] };
    o.kind = 0; E.drawInst(t.hull, g.buf, g.n, g.lv[0], g.lv[1], 18, o);
    o.kind = 1; E.drawInst(t.paint, g.buf, g.n, g.lv[2], g.lv[2], 18, o);
    o.kind = 2; E.drawInst(t.wood, g.buf, g.n, [0.5, 0.4, 0.3], [0.6, 0.5, 0.4], 18, o);
    o.kind = 3; E.drawInst(t.lamps, g.buf, g.n, [1, 0.95, 0.85], [1.0, 0.90, 0.66], 18, o); });
}
// the near far-line boats' crews: three men on each deck under the canopy, drawn instanced (trousers, faces and hands
// in one pass each, shirts in two colours), standing where aboard() puts them on the boat's own swell
var FARC = (function () { var tr = new E.MeshBuilder(), sh = new E.MeshBuilder(), sk = new E.MeshBuilder();
  [-1, 1].forEach(function (sd) { E.addRotBox(tr, sd * 0.1, 0.44, 0, 0.14, 0.88, 0.17, 0, 1);
    E.appendMesh(sh, E.tube(function (t) { return [sd * (0.25 + t * 0.03), 1.42 - t * 0.52, t * 0.1]; }, function () { return 0.06; }, 5, 1, [1, 0, 0]));
    E.appendMesh(sk, E.createOrb([sd * 0.28, 0.86, 0.11], 0.055, 1)); });
  E.appendMesh(sh, E.tube(function (t) { return [0, 0.84 + t * 0.62, 0]; }, function (t) { return 0.21 - t * 0.04; }, 6, 2, [1, 0, 0]));
  E.appendMesh(sk, E.createOrb([0, 1.60, 0.01], 0.115, 1.1)); E.appendMesh(tr, E.createOrb([0, 1.67, -0.01], 0.12, 0.6));
  var n = FARLINE.length * 3;
  return { tr:E.upload(tr.finish()), sh:E.upload(sh.finish()), sk:E.upload(sk.finish()), all:new Float32Array(n * 8), a:new Float32Array(n * 8), b:new Float32Array(n * 8), bufs:null,
    spots:[[0.5, 0.58, -0.6, 0.5], [-0.55, 0.58, 1.1, -2.5], [0.15, 0.58, -2.6, 3.0]] }; })();
function farCrew(near) {
  var C = FARC, n = 0, na = 0, nb = 0;
  near.forEach(function (bo, bi) { if (bo.heave == null) return;
    C.spots.forEach(function (sp, i) { var p = aboard(bo, sp), tint = 0.85 + ((bo.seed * 7.3 + i * 3.1) % 1) * 0.3, row = [p[0], p[1], p[2], 0.98 + i * 0.02, bo.yaw + sp[3], 0, tint, 0];
      C.all.set(row, n * 8); n++; if ((bo.seed * 10 + i) % 2 < 1) { C.a.set(row, na * 8); na++; } else { C.b.set(row, nb * 8); nb++; } }); });
  if (!n) return;
  if (!C.bufs) C.bufs = [E.makeInst(C.all), E.makeInst(C.a), E.makeInst(C.b)];
  E.fillInst(C.bufs[0], C.all, n); E.drawInst(C.tr, C.bufs[0], n, [0.14, 0.15, 0.18], [0.14, 0.15, 0.18], 0, {}); E.drawInst(C.sk, C.bufs[0], n, [0.56, 0.40, 0.28], [0.56, 0.40, 0.28], 0, {});
  if (na) { E.fillInst(C.bufs[1], C.a, na); E.drawInst(C.sh, C.bufs[1], na, [0.86, 0.84, 0.78], [0.86, 0.84, 0.78], 0, {}); }
  if (nb) { E.fillInst(C.bufs[2], C.b, nb); E.drawInst(C.sh, C.bufs[2], nb, [0.88, 0.42, 0.12], [0.88, 0.42, 0.12], 0, {}); }
}
// last night's catch on the quay by the market: a blue crate for every 40 kg, sardines heaped in each, set down in
// two rows behind the auctioneer (crowd.js's CROWD.AUC), waiting their turn to be called
function CRX(i) { return CROWD.AUC[0] - 2.6 + (i % 8) * 0.75; }
function CRZ(i) { return CROWD.AUC[1] + 2.1 + Math.floor(i / 8) * 0.62; }
var CRATES = { n:Math.min(16, Math.ceil(readCatch('bahr.lastnight.v1') / 40)), mesh:null, buf:null, per:0 };
(function () { var cb = new E.MeshBuilder(), r = M.rng(404), arr = [], sp = SEA.byId.sardine;
  for (var i = 0; i < 16; i++) { var cx = CRX(i), cz = CRZ(i), cy = 1.7 + 0.0;
    E.addRotBox(cb, cx, cy + 0.15, cz, 0.62, 0.30, 0.50, 0, i);
    for (var f = 0; f < 10; f++) arr.push(cx - 0.22 + (f % 5) * 0.11 + (r() - 0.5) * 0.03, cy + 0.31 + sp.w * sp.len * 0.5, cz - 0.1 + Math.floor(f / 5) * 0.2, sp.len, (f % 2 ? 0 : Math.PI) + (r() - 0.5) * 0.4, (i * 10 + f) % 997, 0.9 + r() * 0.2, 0); }
  CRATES.per = 10; CRATES.data = new Float32Array(arr); CRATES.buf = E.makeInst(CRATES.data);
  CRATES.list = []; for (i = 0; i < 16; i++) { var one = new E.MeshBuilder(); E.addRotBox(one, CRX(i), 1.85, CRZ(i), 0.62, 0.30, 0.50, 0, i); CRATES.list.push(E.upload(one.finish())); } })();
// the dawn auction's boxes: the fish crowd.js laid on the ice, drawn from the sea's own fish meshes
var AUCF = []; Object.keys(CROWD.AUCF || {}).forEach(function (id) { var L = CROWD.AUCF[id]; if (!GF[id] || !L.length) return; var d = new Float32Array(L); AUCF.push({ f:GF[id], n:d.length / 8, buf:E.makeInst(d) }); });
// lamp posts along the quay's edge, every 20 m, their heads leaning out over the water: after dark each throws a
// warm streak across the basin (the glows below). One mesh for the posts, one for the heads.
var QLAMP = []; (function () { var pb = new E.MeshBuilder(), hb = new E.MeshBuilder();
  for (var x = -34; x <= 186; x += 20) { var z = HARBOUR.quayEdge(x) + 1.0, g = Math.max(1.0, HARBOUR.groundY(x, z));
    E.addRotBox(pb, x, g + 0.25, z, 0.30, 0.5, 0.30, 0, 1); E.addRotBox(pb, x, g + 3.6, z, 0.13, 6.7, 0.13, 0, 1);
    E.addRotBox(pb, x, g + 6.95, z - 0.55, 0.08, 0.08, 1.2, 0, 1);
    E.addRotBox(hb, x, g + 6.86, z - 1.1, 0.30, 0.12, 0.46, 0, 1);
    QLAMP.push([x, g + 6.75, z - 1.1]); }
  G.qpost = E.upload(pb.finish()); G.qhead = E.upload(hb.finish());
  var wash=new E.MeshBuilder();
  QLAMP.forEach(function(L,i){var half=5.9+.65*Math.cos(i*2.4),reach=7.8+.9*Math.sin(i*1.8);
    function v(u,w){var xx=L[0]+u*half, zz=HARBOUR.quayEdge(xx)+.12+w*reach;
      return wash.add([xx,HISTORIC_PORT.elevation(zz)+.066,zz],[(u+1)*.5,.48+.52*w]);}
    wash.quad(v(-1,0),v(-1,1),v(1,1),v(1,0));
  });G.quayWash=E.upload(wash.finish());
 })();
// the crews: two on each launch, one on each lamp boat, in work clothes
(function () { var r = M.rng(77);
  FLEET.forEach(function (bo) {
    var spots = bo.kind === 'launch' ? [[1.0, 1.11, 0.6, 0.4, 'hold'], [-0.3, 1.11, 4.2, Math.PI * 0.1, 'rest']] : bo.kind === 'hasaka' ? [[0, 0.30, -1.5, 0, 'hold', 1]] : [[0, 0.6, -2.3, 0, 'rest']];
    bo.crew = spots.map(function (sp) { var w = PEOPLE.outfit(r, 1); w.kind = 1; w.contextWear='deck'; if (r() < 0.6) { w.thobe = [[0.20, 0.24, 0.30], [0.30, 0.26, 0.20], [0.42, 0.40, 0.36]][Math.floor(r() * 3)]; } return { at:sp, w:w }; });
  }); })();
function angleTo(a,b,t) { var delta=b-a; return a + Math.atan2(Math.sin(delta),Math.cos(delta))*t; }
function buildRoute(bo) {
  var home = bo.home.slice(0,2), mouth = HARBOUR.MOUTH;
  var points = bo.path ? [home].concat(bo.path, [bo.ground]) : HISTORIC_PORT.route(home, bo.ground);
  if (bo.via) Array.prototype.splice.apply(points, [points.length - 1, 0].concat(bo.via));
  var route = [], length = 0;
  function add(x,z,yaw) {
    var prior=route[route.length-1];
    if (prior) length += Math.hypot(x-prior.x,z-prior.z);
    route.push({x:x,z:z,yaw:yaw,s:length,travel:length});
  }
  function bearing(a,b) { return Math.atan2(b[0]-a[0],b[1]-a[1]); }
  add(home[0],home[1],bearing(home,points[1]));
  // Round the bends but keep the same harbour entrance and fishing grounds.
  for (var i=1;i<points.length-1;i++) {
    var a=points[i-1], p=points[i], b=points[i+1];
    var ab=Math.hypot(a[0]-p[0],a[1]-p[1]), bc=Math.hypot(b[0]-p[0],b[1]-p[1]);
    var offshore = p[1] < mouth[1]-18;
    var cut=offshore ? Math.min(35,ab*.45,bc*.36) : Math.min(14,ab*.24,bc*.24);
    var start=[mix(p[0],a[0],cut/ab),mix(p[1],a[1],cut/ab)];
    var end=[mix(p[0],b[0],cut/bc),mix(p[1],b[1],cut/bc)];
    for (var j=0;j<=12;j++) {
      var t=j/12, v=1-t, x0=mix(start[0],p[0],t), z0=mix(start[1],p[1],t);
      var x1=mix(p[0],end[0],t), z1=mix(p[1],end[1],t);
      add(v*x0+t*x1,v*z0+t*z1,Math.atan2(x1-x0,z1-z0));
    }
  }
  add(bo.ground[0],bo.ground[1],bearing(points[points.length-2],bo.ground));
  bo.route=paceRoute(route,length,!!bo.via);
  bo.berthApproach=null;
  var travel=bo.route[bo.route.length-1].travel;
  bo.trip=bo.speed ? travel/bo.speed : clamp(travel/6600,0.072,0.145);
}
// open: the night boats open the throttle once clear of the harbour, so the long run out to the line
// doesn't hurry them through the basin and the fairway
function paceRoute(route,length,open) {
  var count=Math.ceil(length/2), step=length/count, points=[], angles=[0], travel=0;
  for(var i=0;i<=count;i++) {
    var s=i*step, p=routeSample(route,s,'s');
    points.push({x:p.x,z:p.z,yaw:p.yaw,s:s,travel:0});
    if(i) angles[i]=angles[i-1]+Math.abs(angleTo(points[i-1].yaw,p.yaw,1)-points[i-1].yaw);
  }
  // Ease off before the bow turns, then pick up speed as the stern clears it.
  var radius=Math.ceil(20/step);
  for(i=1;i<=count;i++) {
    var lo=Math.max(0,i-1-radius), hi=Math.min(count,i+radius);
    var cruise=open ? mix(1,.55,smooth((-points[i].z-380)/120)) : 1;
    travel+=step*(cruise+22*(angles[hi]-angles[lo])/((hi-lo)*step));
    points[i].travel=travel;
  }
  return points;
}
function routeSample(route,distance,axis) {
  var lo=0, hi=route.length-1;
  while (hi-lo>1) {
    var mid=(lo+hi)>>1;
    if (route[mid][axis]<distance) lo=mid;
    else hi=mid;
  }
  var a=route[lo], b=route[hi], f=(distance-a[axis])/(b[axis]-a[axis]);
  return {x:mix(a.x,b.x,f),z:mix(a.z,b.z,f),yaw:angleTo(a.yaw,b.yaw,f),
    distance:mix(a.s,b.s,f),travel:mix(a.travel,b.travel,f),pace:(b.s-a.s)/(b.travel-a.travel)};
}
function routePose(route,s) {
  return routeSample(route,route[route.length-1].travel*s,'travel');
}
// Begin lining up for home while still on the fishing ground. This spreads the turn
// across more frames without changing the return timetable or the position of the hull.
function offshoreHeading(bo, yaw, elapsed) {
  var lead = bo.day ? 0 : .15;
  return yaw + Math.PI * smooth((elapsed + lead) / (.08 + lead));
}
function finishBerthing(bo,u,route) {
  var berth=bo.berthApproach, prep=.82, reverse=.91;
  if (u<=prep) {
    var t=clamp((u-.08)/(prep-.08),0,1), out=1-smooth(t);
    var p=routeSample(route,mix(berth.travel,route[route.length-1].travel,out),'travel');
    p.yaw+=Math.PI;
    if (u<.08) p.yaw=offshoreHeading(bo,route[route.length-1].yaw,u);
    p.out=out; p.power=4*t*(1-t)*p.pace; p.moving=true; p.direction=-1;
    return p;
  }
  // Turn in the fairway, then back down the last straight to the berth.
  var backing=smooth((u-reverse)/(1-reverse)), distance=berth.s*(1-backing);
  var end=routeSample(route,distance,'s');
  end.yaw=u<reverse ? angleTo(berth.yaw+Math.PI,berth.yaw,smooth((u-prep)/(reverse-prep)))
    : angleTo(end.yaw,bo.home[2],backing);
  end.out=0; end.power=0; end.moving=true; end.direction=-1;
  return end;
}
function fleetPos(bo, dx) {
  var away = bo.day ? (dx > bo.leave && dx < bo.back) : (dx > bo.leave || dx < bo.back);
  var u = ((dx - (away ? bo.leave : bo.back) + 1) % 1) / bo.trip;
  var route=bo.route, start=route[0], end=route[route.length-1];
  if (u>=1) {
    if (!away) return {x:start.x,z:start.z,yaw:bo.home[2],moving:false,out:0,power:0};
    var tillReturn = (dx - bo.back) / bo.trip;
    var heading = !bo.day && tillReturn < 0 ? offshoreHeading(bo,end.yaw,tillReturn) : end.yaw;
    return {x:end.x,z:end.z,yaw:heading,moving:false,out:1,power:0};
  }
  if (!away && bo.berthApproach) return finishBerthing(bo,u,route);
  // Make the turn while the vessel has little way on, then accelerate along the whole route.
  var t=clamp((u-.08)/.84,0,1), along=smooth(t);
  var out=away ? along : 1-along, p=routePose(route,out);
  if (!away) p.yaw+=Math.PI;
  if (u<.08) p.yaw=away ? angleTo(bo.home[2],p.yaw,smooth(u/.08)) : offshoreHeading(bo,end.yaw,u);
  if (u>.92 && !away) p.yaw=angleTo(p.yaw,bo.home[2],smooth((u-.92)/.08));
  p.moving=true; p.out=out; p.power=4*t*(1-t)*p.pace; p.direction=away ? 1 : -1;
  return p;
}

// Match the rendered wave across the length and beam of each hull.
function settleHull(bo, hull) {
  if (bo.beached) {
    bo.heave=HARBOUR.groundY(bo.x,bo.z)+.25; bo.roll=bo.pitch=0;
    return;
  }
  var sy=Math.sin(bo.yaw), cy=Math.cos(bo.yaw), fore=hull.len*.37, beam=hull.beam*.43;
  var h=HARBOUR.waterHeight, mid=h(bo.x,bo.z,tNow);
  var bow=h(bo.x+sy*fore,bo.z+cy*fore,tNow), stern=h(bo.x-sy*fore,bo.z-cy*fore,tNow);
  var right=h(bo.x+cy*beam,bo.z-sy*beam,tNow), left=h(bo.x-cy*beam,bo.z+sy*beam,tNow);
  bo.heave=mid*.5+(bow+stern)*.25;
  bo.pitch=Math.atan2(stern-bow,2*fore);
  bo.roll=Math.atan2(right-left,2*beam);
}
function aboard(bo, point) {
  var sr=Math.sin(bo.roll), cr=Math.cos(bo.roll), sp=Math.sin(bo.pitch), cp=Math.cos(bo.pitch);
  var sy=Math.sin(bo.yaw), cy=Math.cos(bo.yaw);
  var x=cr*point[0]-sr*point[1], r=sr*point[0]+cr*point[1];
  var y=cp*r-sp*point[2], z=sp*r+cp*point[2];
  return [bo.x+cy*x+sy*z,bo.heave+y,bo.z-sy*x+cy*z,1];
}

// ---------- the light of the day ----------
var DAY_LEN = 360, dayT = DAY_LEN * 0.64, fast = false;
var MOON = norm([0.30, 0.55, -0.78]);
var MOON_SKY = norm([0.30, 0.24, -0.78]);   // where the disc is drawn: lower, so it hangs over the sea in view
function S0night(dx) { var u = (dx - 0.22) / 0.56, e = Math.sin(Math.PI * u); return 1 - smooth((e + 0.25) / 0.25); }
function look(dx) {
  var u = (dx - 0.22) / 0.56, e = Math.sin(Math.PI * u);
  var day = smooth((e + 0.05) / 0.30), night = 1 - smooth((e + 0.25) / 0.25), gold = Math.exp(-Math.pow((e - 0.10) / 0.15, 2)) * (1 - night);
  var cu = clamp(u, 0, 1);
  // the sun climbs out of the land in the east and sets into the sea in the west, swinging south at noon
  var sun = norm([-0.38 * Math.sin(Math.PI * cu), Math.max(0.05, e * 0.92), Math.cos(Math.PI * cu)]);
  var S = {};
  S.dir = norm(lerp3(sun, MOON, smooth((night - 0.15) / 0.70)));
  S.sun = lerp3(lerp3([1.0, 0.95, 0.86], [1.0, 0.56, 0.26], gold * 0.85).map(function (c) { return c * (0.35 + 0.65 * day) * (1 + gold * 0.35); }), [0.32, 0.40, 0.62], night);   // the low sun's light: warmer and, across the sea, strong
  S.sky = lerp3(lerp3([0.32, 0.54, 0.84], [0.52, 0.50, 0.72], gold * 0.5), [0.03, 0.05, 0.13], night);
  S.hor = lerp3(lerp3([0.80, 0.87, 0.93], [1.0, 0.70, 0.46], gold * 0.8), [0.10, 0.13, 0.22], night);
  S.hemiG = lerp3([0.52, 0.46, 0.36].map(function (c) { return c * (0.45 + 0.55 * day); }), [0.08, 0.09, 0.13], night);
  // sunrise over the town: the low sun deep gold and strong, the light coming back off the ground warm, the sky a
  // little rose. Morning only (the evening keeps its own look); it is the hour of the fish auction on the quay.
  // Out of summer the sun comes up south of east (about 118 degrees at Gaza in December), so it rakes along the quay
  // from the south instead of hiding straight behind the town.
  var am = gold * smooth((0.42 - u) / 0.12);
  if (am > 0) {
    var rise = norm([sun[0] - 0.50 * am, sun[1], sun[2]]);
    S.dir = norm(lerp3(rise, MOON, smooth((night - 0.15) / 0.70)));
    S.sun = lerp3(S.sun, [1.60, 0.84, 0.40], am * 0.80);
    S.hemiG = lerp3(S.hemiG, [0.80, 0.56, 0.36], am * 0.75);
    S.sky = lerp3(S.sky, [0.62, 0.55, 0.70], am * 0.50);
    S.hor = lerp3(S.hor, [1.0, 0.66, 0.42], am * 0.35);
  }
  S.night = night; S.gold = gold; S.am = am;
  return S;
}

// ---------- the camera ----------
function home() { var portrait = Hh > W; return { tx:12, ty:2, tz:-3, yaw:-0.25, pitch:1.23, r:portrait ? 945 : 960 }; }
var cam = home(), goal = null, dive = false, surfaceCam = null;
var cameraPoseKeys=['tx','ty','tz','pitch','r','yaw'];
function moveCamera(pose) {
  var turn = pose.yaw - cam.yaw;
  goal = Object.assign({}, pose, {yaw:cam.yaw + Math.atan2(Math.sin(turn), Math.cos(turn))});
  idleT = 0;
}
function goHome() {
  if (aq || diving) return;
  title.classList.add('gone');
  ride(false);
  plaque(null);
  tourBtn.classList.remove('on');
  togglePlaces(false);
  if (dive) transition(function () { setDive(false, home()); });
  else moveCamera(home());
}
// places worth going under: the rocks of the arms, the basin, the sandy grounds outside
var DIVE_SPOTS = [[428, -173, 0.6], [-12, -88, 0.2], [-38, -192, 0.6], [-20, -255, 0.3], [84, -84, -0.8], [150, -262, -0.4]];
var LURES = [], spareLures = [];
function diveCam() {
  if (follow) { var fy = HARBOUR.groundY(follow.x, follow.z); return { tx:follow.x + 3, ty:Math.max(fy + 1.2, -3.2), tz:follow.z + 2, yaw:cam.yaw, pitch:-0.12, r:13 }; }
  // at night, go down under the nearest lamp boat that has the sardines round it
  if (LURES.length) {
    var bl = null, bd2 = 1e9;
    LURES.forEach(function (L) { FISH.schools.forEach(function (sc) { if (sc.sp.id !== 'sardine') return; var d = Math.hypot(L[0] - sc.x, L[1] - sc.z) + Math.hypot(L[0] - cam.tx, L[1] - cam.tz) * 0.2; if (d < bd2) { bd2 = d; bl = L; } }); });
    if (bl) return { tx:bl[0] + 3, ty:-3.2, tz:bl[1] + 2, yaw:cam.yaw, pitch:-0.12, r:13 };
  }
  var best = DIVE_SPOTS[0], bd = 1e9;
  DIVE_SPOTS.forEach(function (d) { var k = Math.hypot(d[0] - cam.tx, d[1] - cam.tz); if (k < bd) { bd = k; best = d; } });
  var gy = HARBOUR.groundY(best[0], best[1]);
  return { tx:best[0], ty:Math.min(-0.9, gy * 0.55), tz:best[1], yaw:best[2], pitch:0.10, r:11 };
}
var eye = [0, 0, 0], proj, view, lastDivePose = null;
function orbitEye() {
  var sx = Math.sin(cam.yaw), sz = Math.cos(cam.yaw), cp = Math.cos(cam.pitch);
  return [cam.tx + sx * cp * cam.r, cam.ty + Math.sin(cam.pitch) * cam.r, cam.tz + sz * cp * cam.r];
}
function camera() {
  eye = orbitEye();
  var gy = HARBOUR.groundY(eye[0], eye[2]);
  if (TOUR.grand.on && !TOUR.grand.paused) eye[1] = Math.max(eye[1], gy + 0.45);   // the grand tour flies its own path, in and out of the water
  else if (dive) {
    if (gy > -0.8 || HARBOUR.groundY(cam.tx, cam.tz) > -0.8) {
      if (lastDivePose) Object.assign(cam, lastDivePose);
      else {
        var fallback = DIVE_SPOTS[0];
        Object.assign(cam, { tx:fallback[0], ty:-2, tz:fallback[1], yaw:fallback[2], pitch:0.10, r:5 });
      }
      eye = orbitEye(); gy = HARBOUR.groundY(eye[0], eye[2]);
    }
    eye[1] = clamp(eye[1], gy + 0.45, -0.35);
    if (!lastDivePose) lastDivePose = {};
    Object.assign(lastDivePose, cam);
  } else eye[1] = Math.max(eye[1], Math.max(gy, 0) + 1.6);
  proj = E.m4Perspective(Hh > W ? 0.95 : 0.72, W / Hh, 0.5, 3000);
  view = E.m4LookAt(eye, [cam.tx, cam.ty, cam.tz], [0, 1, 0]);
}
var down = null, pinch = null;
var muted = false, soundToggle=document.getElementById('sound-toggle');
try { muted=localStorage.getItem('bahr.sound.v1')==='muted'; } catch (e) {}
SEASOUND.mute(muted);
soundToggle.setAttribute('aria-pressed',String(muted));
function toggleSound() {
  muted=!muted; SEASOUND.mute(muted);
  soundToggle.setAttribute('aria-pressed',String(muted));
  if (!muted) SEASOUND.start();
  try { localStorage.setItem('bahr.sound.v1',muted?'muted':'on'); } catch (e) {}
}
soundToggle.addEventListener('click',toggleSound);
function wake() { SEASOUND.start(); }
addEventListener('pointerdown', wake); addEventListener('keydown', wake);
// quiet for a minute: the view drifts slowly round on its own until someone touches it again
var userMotion = window.matchMedia ? matchMedia('(prefers-reduced-motion: reduce)') : null;
var cachedClockHand=document.getElementById('hand'),lastClockHalfDegree=-9999;
var idleT = 0; ['pointerdown', 'pointermove', 'keydown', 'wheel'].forEach(function (ev) { addEventListener(ev, function () { idleT = 0; }, { passive:true }); });
canvas.addEventListener('pointerdown', function (e) {
  if (streetRound&&streetRound.active() || diving || (down && Object.keys(down.pts).length >= (aq ? 1 : 2))) return;
  try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
  if (!down) down = { id:e.pointerId, x:e.clientX, y:e.clientY, pan:e.button === 2 || e.shiftKey, pts:{} };
  down.pts[e.pointerId] = [e.clientX, e.clientY];
  if (Object.keys(down.pts).length === 2) { var p = Object.values(down.pts); pinch = { d:Math.hypot(p[0][0] - p[1][0], p[0][1] - p[1][1]), r:cam.r, mx:(p[0][0] + p[1][0]) / 2, my:(p[0][1] + p[1][1]) / 2 }; }
  if (!aq) goal = null;
});
canvas.addEventListener('pointermove', function (e) {
  if (diving || !down || !down.pts[e.pointerId]) return;
  var prev = down.pts[e.pointerId], dx = e.clientX - prev[0], dy = e.clientY - prev[1];
  down.pts[e.pointerId] = [e.clientX, e.clientY];
  var ids = Object.keys(down.pts);
  if (aq) { aqLook.yaw = clamp(aqLook.yaw - dx * 0.004, -0.9, 0.9); aqLook.pitch = clamp(aqLook.pitch + dy * 0.003, -0.4, 0.5); return; }
  if (ids.length === 2 && pinch) {
    var p = Object.values(down.pts), d = Math.hypot(p[0][0] - p[1][0], p[0][1] - p[1][1]);
    setCameraRadius(pinch.r * pinch.d / Math.max(10, d));
    var mx = (p[0][0] + p[1][0]) / 2, my = (p[0][1] + p[1][1]) / 2;
    if (mx !== pinch.mx || my !== pinch.my) pan(mx - pinch.mx, my - pinch.my);
    pinch.mx = mx; pinch.my = my;
    return;
  }
  if (down.pan) pan(dx, dy);
  else if(e.pointerType==='touch')orbit(dx*3.6/Math.max(1,W),dy*2.16/Math.max(1,Hh));
  else orbit(dx*.005,dy*.004);
});
function setCameraRadius(r) { cam.r=clamp(r,dive?3:12,dive?40:1150); }
function orbit(horizontal,vertical) {
  cam.yaw-=horizontal;
  cam.pitch=clamp(cam.pitch+vertical,dive?-.75:.04,dive?1:1.35);
}
// TOUR-CARE: bounds include authored destinations; an interrupted flight never snaps back.
var tourPanBounds = null;
function visitableBounds() {
  if (tourPanBounds) return tourPanBounds;
  var b = [-1100, 1140, -870, 840];
  function include(x, z) { if (!Number.isFinite(x) || !Number.isFinite(z)) return;
    b[0] = Math.min(b[0], x - 50); b[1] = Math.max(b[1], x + 50);
    b[2] = Math.min(b[2], z - 50); b[3] = Math.max(b[3], z + 50); }
  STOPS.forEach(function (st) { if (st.cam) include(st.cam.tx, st.cam.tz); });
  TOUR.grandStops().forEach(function (st) { include(st.t[0], st.t[2]); });
  return tourPanBounds = b;
}
function pan(dx, dy) {
  if (follow) ride(false);
  var s = cam.r * 0.0016, cy = Math.cos(cam.yaw), sy = Math.sin(cam.yaw);
  var b = visitableBounds();
  cam.tx = clamp(cam.tx - (dx * cy - dy * sy) * s, Math.min(b[0], cam.tx), Math.max(b[1], cam.tx));
  cam.tz = clamp(cam.tz - (-dx * sy - dy * cy) * s, Math.min(b[2], cam.tz), Math.max(b[3], cam.tz));
}
function up(e) { if (!down || !down.pts[e.pointerId]) return; delete down.pts[e.pointerId]; if (!Object.keys(down.pts).length) down = null; pinch = null; }
canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
canvas.addEventListener('lostpointercapture', up);
addEventListener('blur', function () { down = pinch = null; });
canvas.addEventListener('contextmenu', function (e) { e.preventDefault(); });
canvas.addEventListener('wheel', function (e) { e.preventDefault(); if ((streetRound&&streetRound.active()) || aq || diving) return; setCameraRadius(cam.r*Math.exp(e.deltaY*.0011)); goal=null; }, { passive:false });
var orbitKeys={arrowleft:[1,0],arrowright:[-1,0],arrowup:[0,.75],arrowdown:[0,-.75]};
addEventListener('keydown', function (e) {
  if (e.target && e.target.closest && e.target.closest('#place-panel, #sound-panel, #qm-panel')) return;
  if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return;
  var key = e.key.toLowerCase();
  if (!aq && !diving && (orbitKeys[key] || key==='+' || key==='=' || key==='-' || key==='_')) {
    e.preventDefault(); goal=null;
    if (orbitKeys[key]) {
      var move=orbitKeys[key];
      if (e.shiftKey) pan(move[0]*26,move[1]*26);
      else orbit(move[0]*.13,move[1]*.13);
    } else setCameraRadius(cam.r*(key==='+' || key==='=' ? .86 : 1/.86));
    return;
  }
  if (e.repeat) return;
  if (key === 'p') { document.body.classList.toggle('photo'); return; }
  if (key === 'm') { toggleSound(); return; }
  if (key === 'w') { switchWater(); return; }
  if (diving) return;
  if (key === 'a') { toggleAq(); return; }
  if (aq) {
    if (key === 'arrowleft' || key === 'arrowright') { e.preventDefault(); aqGo(aqStop + (key === 'arrowleft' ? -1 : 1)); }
    return;
  }
  if (key === 'h') goHome();
  if (key === 'b') ride(true);
  if (key === 'n') haul();
  if (key === 'd') toggleDive();
  if (key === ']') dayT += DAY_LEN * 0.04;
  if (key === '[') dayT -= DAY_LEN * 0.04;
});
document.getElementById('clock').addEventListener('click', function () { if (diving) return; weddingVisitSettled=false; fast = !fast; this.classList.toggle('fast', fast); });
// going under and coming up: the picture washes to sea-green, the camera moves, it clears
var veil = document.getElementById('veil'), diveBtn = document.getElementById('dive'), diving = false;
function transition(change) {
  if (diving) return;
  diving = true; down = pinch = null; veil.classList.add('on');
  setTimeout(function () {
    try { change(); }
    finally { veil.classList.remove('on'); diving = false; }
  }, 480);
}
function setDive(on, pose) {
  if (on && !dive) { surfaceCam = Object.assign({}, cam); lastDivePose = null; }
  dive = on; goal = null;
  Object.assign(cam, pose || (on ? diveCam() : surfaceCam || home()));
  diveBtn.classList.toggle('under', on);
  diveBtn.setAttribute('aria-label', on ? 'Come up for air' : 'Go under the water');
}
function toggleDive() { if (!aq) transition(function () { setDive(!dive); }); }
diveBtn.addEventListener('click', toggleDive);
// riding with a boat: the camera keeps to one boat of the fleet; press again for the next one
var rideBtn = document.getElementById('ride'), follow = null, followI = -1;
function ride(on) {
  if (!on) { follow = null; rideBtn.classList.remove('on'); return; }
  if (aq || diving) return;
  goal = null;
  var out = FLEET.some(function (bo) { return bo.atSea || bo.moving; });
  for (var tries = 0; tries < FLEET.length; tries++) { followI = (followI + 1) % FLEET.length; if (!out || FLEET[followI].atSea || FLEET[followI].moving) break; }
  follow = FLEET[followI]; rideBtn.classList.add('on');
  if (!dive) Object.assign(cam, { tx:follow.x, ty:2, tz:follow.z, r:34, pitch:0.22 });
  else Object.assign(cam,diveCam());
}
rideBtn.addEventListener('click', function () { ride(true); });
var title = document.getElementById('title');
function titleTally() {
  if (title.classList.contains('gone')) return;
  var old = title.querySelector('.tally'); if (old && old.parentNode) old.parentNode.removeChild(old);
  var met = AQUARIUM.count(), fd = Object.keys(FOUND).length, best = HAUL.best; if (!met && !fd && !best) return;
  var h = '<div class="tally">';
  if (met) h += '<span><svg viewBox="0 0 30 30"><path d="M5 15 q7 -8 15 0 q-8 8 -15 0 z" fill="#5fb3b0" stroke="#1f2a33" stroke-width="1.4"/><path d="M20 15 l5 -4 v8 z" fill="#5fb3b0" stroke="#1f2a33" stroke-width="1.4"/></svg>' + met + ' / ' + AQUARIUM.LIFE.length + '</span>';
  if (fd) h += '<span><svg viewBox="0 0 30 30"><path d="M12 4 h6 v3 q5 3 4 11 q-1 6 -4 8 h-6 q-3 -2 -4 -8 q-1 -8 4 -11 z" fill="#c9774a" stroke="#1f2a33" stroke-width="1.4" stroke-linejoin="round"/></svg>' + fd + ' / ' + FW.list.length + '</span>';
  if (best) h += '<span><svg viewBox="0 0 36 36"><path d="M6 10 q12 22 24 0" fill="none" stroke="#f4efe2" stroke-width="1.8"/><circle cx="6" cy="10" r="2.4" fill="#e8883a"/><circle cx="18" cy="8.5" r="2.4" fill="#e8883a"/><circle cx="30" cy="10" r="2.4" fill="#e8883a"/></svg>' + best + ' kg</span>';
  title.querySelector('.card').insertAdjacentHTML('beforeend', h + '</div>');
}
setTimeout(titleTally, 0);
title.addEventListener('click', function () { title.classList.add('gone'); });
setTimeout(function () { title.classList.add('gone'); }, 5200);

// The directory follows the archived map markers. Off-map entries open their references only.
var placesToggle = document.getElementById('places-toggle'), placePanel = document.getElementById('place-panel');
var placeChoice = document.getElementById('place-choice'), placeRecord = document.getElementById('place-record');
var placeRecenter = document.getElementById('place-recenter');
var placePin = document.getElementById('place-pin'), selectedPlace = null;
placeChoice.add(new Option('Choose a place', ''));
var placeGroups = new Map();
BAHR_MAP.places.forEach(function (place) {
  if (!placeGroups.has(place.group)) {
    var group = document.createElement('optgroup');
    group.label = place.group;
    placeChoice.append(group); placeGroups.set(place.group, group);
  }
  placeGroups.get(place.group).append(new Option(place.name, place.id));
});
function togglePlaces(open) {
  placePanel.hidden = !open;
  placesToggle.setAttribute('aria-expanded', String(open));
  if (open) { title.classList.add('gone'); placeChoice.focus(); }
  else placePin.hidden = true;
}
placesToggle.addEventListener('click', function () { togglePlaces(placePanel.hidden); });
document.getElementById('home-view').addEventListener('click', goHome);
placePanel.addEventListener('keydown', function (event) {
  if (event.key === 'Escape') { togglePlaces(false); placesToggle.focus(); }
});
// BG-MAPGUARD: click-driven field notes; never reads or writes the live camera or world.
var siteEvidence = (function(){
  var at = function(id){return document.getElementById('field-'+id);};
  var refs={
    roots15:["Voigt · Roots Hotel terrace, October 2015","فويغت، شرفة فندق روتس، تشرين الأول ٢٠١٥","https://www.tripadvisor.fr/LocationPhotoDirectLink-g663088-d7021114-i157649355-Roots_Hotel-Gaza_City_Gaza.html"],
    port20:["Mounir Kleibo · Gaza Sea Port 17, circa 2019–20","منير قليبو، ميناء غزة ١٧، نحو ٢٠١٩–٢٠٢٠","https://commons.wikimedia.org/wiki/File:Gaza_Sea_Port_17.jpg"],
    hotelArchive09:['Dhia Khaled · exterior photographs, July 2009','ضياء خالد، صور خارجية، تموز ٢٠٠٩','https://elagha.net/1592'],
    wafa22:['WAFA · Gaza hotel directory, p. 22','وفا، دليل فنادق غزة، ص ٢٢','https://info.wafa.ps/userfiles/server/pdf/pal_Hotels.pdf#page=22'],
    adam14:['Mark Pearson · Adam Hotel, 2014','مارك بيرسون، فندق آدم، ٢٠١٤','https://mark-pearson-2tfz.squarespace.com/siege/'],
    adam18:['Sawa · Adam Hotel, December 2018 listing','سوا، فندق آدم، كانون الأول ٢٠١٨','https://palsawa.com/post/181481/'],
    iceLater:['Palestinian NGO Network · cooperative interview, 2021','شبكة المنظمات الأهلية الفلسطينية، مقابلة مع التعاونية، ٢٠٢١','https://pngoportal.org/post/24185/'],
    municipal:['Gaza Municipality · harbour plate, pp. 65–66','دليل بلدية غزة، ص ٦٥–٦٦','https://www.mogaza.org/storage/f/gaza_english_guidebook.pdf#page=67'],
    geo:['Palestinian Ministry of Local Government · November 2018 layer','وزارة الحكم المحلي، طبقة تشرين الثاني ٢٠١٨','https://orthophotos.geomolg.ps/adaptor/rest/services/Orthophotos_GS_201811_Satellite_50cm_jpg_PG1923/MapServer'],
    fao:['FAO photograph · 20 June 2019, p. 61','صورة الفاو، ٢٠ حزيران ٢٠١٩، ص ٦١','https://www.un.org/unispal/wp-content/uploads/2019/12/OCHAHUMRESPLAN_111219.pdf#page=61'],
    cold:['World Bank · 2020 fisheries study','البنك الدولي، دراسة قطاع الصيد ٢٠٢٠','https://documents1.worldbank.org/curated/en/139111590727850333/pdf/Rapid-Fishery-and-Aquaculture-Sector-Diagnosis-Using-Fishery-Performance-Indicators-in-the-Gaza-Strip.pdf#page=23'],
    coast:['Andreou et al. · shoreline study, figure 10','دراسة أندريو وآخرين حول خط الساحل، الشكل ١٠','https://discovery.ucl.ac.uk/id/eprint/10143951/']
  };
  var specifics={
    roots:["The dated terrace view shows two levels of cream balcony boxes over wood-framed glass. The harbour photo shows red gabled shades. We kept the mapped outline and restored the original lower model height instead of the later generic tower height. Height in metres, unseen sides and interior are not verified.","تُظهر صورة الشرفة صفّين من الشرفات الفاتحة فوق زجاج بإطارات خشبية. وفي صورة الميناء تظهر مظلّات حمراء ذات أسقف مثلّثة. أبقينا حدود المبنى واستعدنا ارتفاع النموذج الأصلي المنخفض. الارتفاع بالأمتار والأوجه التي لا تظهر والتفاصيل الداخلية غير موثّقة.","roots15","port20"],
    palestine:['Dhia Khaled’s 2009 exterior and the WAFA directory show a pale bowed frontage, dark ribbons of windows and small round balconies beside them. The map supplies the footprint; the model retains its previous height. Bay spacing, story spacing, rear walls and its precise circa-2020 finish are not verified.','تُظهر صورة ضياء خالد لعام ٢٠٠٩ ودليل وفا واجهة فاتحة منحنية، وصفوفاً من النوافذ الداكنة وشرفات صغيرة مستديرة بجانبها. مسقط المبنى من الخريطة وارتفاعه كما في النسخة السابقة. لم نتحقق من المسافات بين النوافذ والطوابق أو الواجهة الخلفية أو التشطيبات الدقيقة نحو عام ٢٠٢٠.','hotelArchive09','wafa22'],
    citystar:['The 2009 view identifies part of City Star’s west façade. The WAFA directory independently shows its blue glazing and pale piers. The shaded upper balconies and contrasting arcade follow these views; bay counts, dimensions and exact appearance in 2020 are interpretive, and the rear is not photo-matched.','تُظهر صورة عام ٢٠٠٩ جزءاً من الواجهة الغربية لفندق سيتي ستار. ويُظهر دليل وفا زجاجه الأزرق ودعاماته الفاتحة. استند رسم الشرفات العلوية المظلّلة والأقواس ذات اللونين إلى هاتين الصورتين. عدد الفتحات وأبعادها ومظهرها الدقيق عام ٢٠٢٠ تقديرية؛ ولم تُطابق الواجهة الخلفية بصورة.','hotelArchive09','wafa22'],
    adam:['The 2014 and 2018 views support the window rows and upper bands of glazing. We kept the original mapped outline and in-game roof height. Unseen surfaces are not a measured survey.','تُظهر صورتا ٢٠١٤ و٢٠١٨ صفوف النوافذ والأشرطة الزجاجية العليا. أبقينا حدود المبنى الأصلية وارتفاع السطح في اللعبة. الجوانب التي لا تظهر في الصور ليست موثّقة بقياسات.','adam14','adam18'],
    mosque:['In the municipal harbour photograph the dome and minarets sit together at the port entrance. Read their silhouette against the roofline. The photograph does not give wall heights or window spacing. The 2019 night view and February 2020 daylight view show the ribbed central dome, a crest of carved stone, and window groups separated by horizontal bands. The profiles, spacing and hidden faces here are interpretations.','في صورة الميناء التي نشرتها البلدية، تظهر القبّة والمئذنتان معاً عند المدخل. تأمّل شكلها فوق السطوح؛ لا تعطي الصورة قياسات الجدران أو المسافات بين النوافذ. تُظهر صورتا ٢٠١٩ وشباط ٢٠٢٠ أضلاع القبّة الوسطى والشرافات المنحوتة ومجموعات النوافذ التي تفصل بينها أحزمة أفقية. الأبعاد وتوزيع الزخارف والأوجه غير المرئية تقديرية.','municipal','geo'],
    market:['Look down at the catch rather than the building: a June 2019 photograph records fish laid in red crates with ice. It documents the work, not the coordinates of each stall.','انظر إلى الصيد نفسه: في صورة من حزيران ٢٠١٩ يظهر السمك في صناديق حمراء مع الثلج. توثّق الصورة العمل لا موقع كل بسطة.','fao','cold'],
    ice:['Ice is part of the fishing day. The 2018 project record documents replacement of the machinery; the 2020 study records ice and cold storage. Neither establishes what a particular door looked like. In a 2021 interview the cooperative reported that the old plant had been out of operation since September 2020.','الثلج جزء من يوم الصياد. يوثّق سجلّ مشروع ٢٠١٨ استبدال الآلات، وتذكر دراسة ٢٠٢٠ مصنع الثلج والتخزين المبرّد. لا يحدّد أيّ منهما شكل باب بعينه. وفي مقابلة عام ٢٠٢١، أفادت التعاونية بأن المصنع القديم كان متوقّفاً منذ أيلول ٢٠٢٠.','cold','iceLater'],
    tawfeeq:['The study records a gear store, ice plant and cold storage used by the cooperative. The map outline below is not a floor plan of those activities.','تذكر الدراسة مخزن معدات ومصنع ثلج ومرفق تبريد للتعاونية. حدود المبنى في الخريطة ليست مخططاً لتوزيع هذه الأعمال في داخله.','cold'],
    lighthouse:['The mosaic tower is identifiable in a photograph dated about 2019–20; the image metadata and description disagree on the day. The position is a photo-based marker, not a traced building outline. Harbour shapes varied over time.','يمكن تمييز برج الفسيفساء في صورة من نحو ٢٠١٩–٢٠٢٠، لكن تاريخ الوصف لا يطابق بيانات الصورة. العلامة مأخوذة من الصورة وليست حدوداً مرسومة للمبنى. تغيّر شكل الميناء بمرور الزمن.','coast']
  };
  var footprints=null;
  function getFeature(p){
    if(!p.osm)return null;
    if(!footprints){footprints=new Map();BAHR_MAP.buildings.forEach(function(b){if(b[2]&&!footprints.has(b[2]))footprints.set(b[2],b);});}
    return footprints.get(p.osm)||null;
  }
  function outline(building){
    if(!building||!building[1])return '';
    var xy=building[1][0],rings=building[1][2]; if(!xy||!rings||!rings.length)return '';
    var minX=Infinity,minZ=Infinity,maxX=-Infinity,maxZ=-Infinity;
    for(var j=0;j<xy.length;j+=2){minX=Math.min(minX,xy[j]);maxX=Math.max(maxX,xy[j]);minZ=Math.min(minZ,xy[j+1]);maxZ=Math.max(maxZ,xy[j+1]);}
    var s=64/Math.max(maxX-minX,maxZ-minZ);if(!Number.isFinite(s))return '';
    var cx=(minX+maxX)/2,cz=(minZ+maxZ)/2,k=0,d='';
    for(var r=0;r<rings.length;r++){if(k+2*rings[r]>xy.length)return '';for(var n=0;n<rings[r];n++,k+=2)d+=(n?'L':'M')+(50+(xy[k]-cx)*s).toFixed(2)+' '+(40+(xy[k+1]-cz)*s).toFixed(2)+' ';d+='Z ';}return d;
  }
  function fill(p){
    if(!p)return;
    var b=getFeature(p), row=specifics[p.id], typ=b?'Mapped outline':!p.inside?'Outside this scene':p.id==='market'?'Approximate location':'Place marker',
        arab=b?'حدود مرسومة على الخريطة':!p.inside?'خارج المشهد':p.id==='market'?'موقع تقريبي':'علامة موقع';
    at('type').textContent=typ+' · '+arab;
    var en,ar;
    if(row){en=row[0];ar=row[1];}
    else if(b){en='This place is linked to a building outline in the archived map. The outline records its shape from above, not its paint, occupants or exact height.';ar='يرتبط هذا المكان بحدود مبنى في الخريطة المؤرشفة. تبيّن الحدود شكله من الأعلى، لا لونه أو سكّانه أو ارتفاعه الدقيق.';}
    else if(!p.inside){en='Included for context, not rebuilt here. This entry does not add or move a building.';ar='ورد هذا المكان للسياق فقط. لم يُعَد بناؤه هنا ولم يُنقل إلى داخل المشهد.';}
    else{en='The source identifies the place. This marker is not linked to a surveyed building outline; the scene should not be read as an exact portrait of the façade.';ar='يعرّف المصدر بهذا المكان. لا ترتبط العلامة بحدود مبنى مرفوعة مساحياً، ولا يمثّل المشهد توثيقاً دقيقاً للواجهة.';}
    at('en').textContent=en;at('ar').textContent=ar;
    // Only the two harbour working buildings get an outline plate; no plot/household lookup.
    var path=(p.id==='ice'||p.id==='tawfeeq')&&outline(b); at('plate').hidden=!path;if(path)at('outline').setAttribute('d',path);
    for(var i=0;i<2;i++){var a=at('ref'+i), ref=row&&refs[row[i+2]];a.hidden=!ref;if(ref){a.textContent=ref[0]+' · '+ref[1];a.href=ref[2];}}
  }
  var details=at('notes');
  details.addEventListener('toggle',function(){if(details.open)fill(selectedPlace);});
  return function(p){if(details.open)fill(p);};
})();
placeChoice.addEventListener('change', function () {
  selectedPlace = BAHR_MAP.places.find(function (p) { return p.id === placeChoice.value; });
  placeRecord.hidden = !selectedPlace;
  placeRecenter.hidden = !selectedPlace || !selectedPlace.inside;
  if (!selectedPlace) return;
  var p = selectedPlace;
  placeRecord.querySelector('h2').textContent = p.name;
  placeRecord.querySelector('.ar').textContent = p.ar;
  placeRecord.querySelector('.place-note').textContent = p.note;
  placeRecord.querySelector('a').href = p.url;
  siteEvidence(p);
  placePin.textContent = p.name;
  focusPlace(p);
});
placeRecenter.addEventListener('click', function () { focusPlace(selectedPlace); });
var bahrBlockViews={"south":[-173,14,352,2.92,0.65,144],"middle":[28,13,338,2.92,0.72,145],"north":[223,14,334,2.92,0.72,153]};
  Object.keys(bahrBlockViews).forEach(function (id) {
    document.getElementById('block-'+id+'-visit').addEventListener('click',function(){
      if(aq||diving)return;
      if(TOUR.grand.on)grandHalt(true);
      if(dive)setDive(false);
      ride(false);plaque(null);togglePlaces(false);placePin.hidden=true;
      var v=bahrBlockViews[id];
      moveCamera({tx:v[0],ty:v[1],tz:v[2],yaw:v[3],pitch:v[4],r:Hh>W?v[5]*1.17:v[5]});
    });
  });
var weddingVisitSettled=false, weddingVisit=document.getElementById('wedding-visit');weddingVisit.hidden=!STREETLIFE.weddingBeach;
weddingVisit.addEventListener('click',function(){
  var s=STREETLIFE.weddingBeach;if(!s||aq||diving)return;
  if(TOUR.grand.on)grandHalt(true);if(dive)setDive(false);ride(false);togglePlaces(false);plaque(null);
  tourBtn.classList.remove('on');title.classList.add('gone');dayT=(Math.floor(dayT/DAY_LEN)+.844)*DAY_LEN;
  SEASOUND.reception.clock(dayFraction(),true);weddingVisitSettled=true;
  moveCamera({tx:s[0],ty:HARBOUR.groundY(s[0],s[1])+1.2,tz:s[1]+.2,r:Hh>W?13.5:11.0,yaw:-2.94,pitch:.38});
  toastQ.push({en:'A summer beach wedding',ar:'عرس صيفي على الشاطئ',note:'An imagined family gathering / مشهد عائلي متخيّل'});
});
document.getElementById('net-bench-look').addEventListener('click',function(){
  if(aq||diving||streetRound.active())return;
  if(TOUR.grand.on)grandHalt(true);if(dive)setDive(false);
  ride(false);plaque(null);togglePlaces(false);placePin.hidden=true;title.classList.add('gone');
  moveCamera({tx:-157.5,ty:HARBOUR.groundY(-157.5,347.5)+.95,tz:347.5,yaw:-3.75,pitch:.15,r:5});
  toastQ.push({en:'Net-mending bench',ar:'رتق شباك الصيد',note:'An imagined street routine / مشهد يومي متخيّل'});
});
document.getElementById('traffic-view').addEventListener('click',function(){
  if(aq||diving)return;
  if(TOUR.grand.on)grandHalt(true);
  if(dive)setDive(false);
  ride(false);plaque(null);togglePlaces(false);placePin.hidden=true;
  moveCamera({tx:-51,ty:3,tz:327,yaw:2.72,pitch:.31,r:Hh>W?77:62});
});
// Optional Al-Rashid rounds. The stops are imagined handoffs on the existing street near mapped places,
// never claims about who lived or worked at a particular address. No fast-forward or persistent economy.
// A fictional net-mending routine on a checked public verge; it does not identify a workshop, employer or resident.
// Fictional dispatch, receiving and return encounters; neither their locations nor their people
// identify a particular Palestinian home, employer, historic auction, or resident.
var shiftLifeVisual=(function(){
 'use strict';
 var here=null,depart=null,kit=null,clothes=null,lifeOn=false;
 var ID={pickup:1,market:2,twine:3,'return':4},DURATION=1.35;
 var COL={cart:[.22,.39,.37],tyre:[.10,.13,.14],rail:[.58,.65,.61],fish:[.67,.73,.66],tubs:[.65,.37,.19],spool:[.21,.56,.45],cap:[.78,.62,.33],wrap:[.43,.54,.50]};
 var limit=(v,l,h)=>Math.max(l,Math.min(h,v)), lerp=(a,b,u)=>a+(b-a)*u;
 function phase(d){var h=(((d%1)+1)%1)*24;return h<5.6||h>=19.1?'closed':h<7.6?'dawn':h<16.8?'day':'packing';}
 function clock(){return typeof tNow==='number'?tNow:0;}
 function safe(x,z,r){ // Placement only: do NOT inspect buildings, parked vehicles or trees each frame.
   var env=HISTORIC_PORT.life,bs=env._covered,parks=env._parked||[],trees=env.treePts||[];
   var g=HARBOUR.groundY(x,z);if(!Number.isFinite(g)||g<.09)return false;
   for(var i=0;i<8;i++){var a=i*Math.PI/4,c=x+Math.cos(a)*r,e=z+Math.sin(a)*r;if(bs(c,e)||Math.abs(HARBOUR.groundY(c,e)-g)>.35)return false;}
   if(bs(x,z))return false;
   for(var j=0;j<parks.length;j++){var p=parks[j],dx=p[0]-x,dz=p[1]-z;if(dx*dx+dz*dz<(r+2.65)*(r+2.65))return false;}
   for(var k=0;k<trees.length;k++){var tr=trees[k],dx=tr[1]-x,dz=tr[2]-z;if(dx*dx+dz*dz<(r+.75)*(r+.75))return false;}
   return true;
 }
 function place(raw){
   if(!raw||!Object.prototype.hasOwnProperty.call(ID,raw.stage)||!Number.isFinite(raw.x)||!Number.isFinite(raw.z)||Math.abs(raw.x)>1500||Math.abs(raw.z)>1500)return null;
   // Put the receiving cart beside the accessible mark rather than inside the player's path.
   // Try the landward side first (the Al-Rashid verge is on this side); never force a new asset into a building.
   var ns=[0,.45,-.45,.85,-.85,1.25,-1.25,1.70,-1.70,2.22,-2.22,2.8,-2.8,Math.PI],dist=[1.85,1.48,2.35,1.22,2.8],site=null;
   for(var j=0;j<dist.length&&!site;j++) for(var i=0;i<ns.length&&!site;i++){
     var a=ns[i],sn=Math.sin(a),cs=Math.cos(a),x=raw.x+sn*dist[j],z=raw.z+cs*dist[j],ax=x+cs*.94,az=z-sn*.94;
     if(!safe(x,z,.76)||!safe(ax,az,.37))continue;
     // Keep the two ends of the trolley and the worker on the same ground plane.
     if(Math.abs(HARBOUR.groundY(ax,az)-HARBOUR.groundY(x,z))>.32)continue;
     site={stage:raw.stage,site:raw.site||'',pick:raw.stage==='pickup'||(raw.stage==='twine'&&raw.site==='market')||(raw.stage==='return'&&raw.site==='bench'),id:ID[raw.stage],x:raw.x,z:raw.z,px:x,pz:z,ax:ax,az:az,yaw:a,gy:HARBOUR.groundY(x,z),ay:HARBOUR.groundY(ax,az)};
   }
   if(!site)return null;
   // Optional auction buyer: never displace a sleeve of a tree to add a second actor.
   var candidates=[[1.75,-.45],[1.65,.7],[-1.7,.25],[1.64,-1.32]];
   if(site.stage==='market')for(var v of candidates){
     var bx=site.px+v[0]*Math.cos(site.yaw)+v[1]*Math.sin(site.yaw),bz=site.pz-v[0]*Math.sin(site.yaw)+v[1]*Math.cos(site.yaw);
     if(Math.hypot(bx-site.ax,bz-site.az)>.72&&Math.hypot(bx-site.x,bz-site.z)>1.2&&safe(bx,bz,.37)){site.bx=bx;site.bz=bz;site.by=HARBOUR.groundY(bx,bz);break;}
   }
   return site;
 }
 function setScene(raw){
   if(here&&raw&&raw.stage===here.stage&&raw.x===here.x&&raw.z===here.z&&here.site===(raw.site||'')&&!here.used)return true;
   here=place(raw);lifeOn=!!(here||depart);return !!here;
 }
 function handoff(){
   if(!here||here.used)return false;
   here.used=true;depart={site:here,start:clock(),heard:false};lifeOn=true;return true;
 }
 function clear(keepDepart){here=null;if(keepDepart!==true)depart=null;lifeOn=!!depart;}
 function build(){
   function b(){return new E.MeshBuilder();}
   function box(d,x,y,z,w,h,l,r){E.addRotBox(d,x,y,z,w,h,l,r||0,0);}
   function rod(d,x,y,z,xx,yy,zz,r0,r1,n){
     E.appendMesh(d,E.tube(t=>[lerp(x,xx,t),lerp(y,yy,t),lerp(z,zz,t)],t=>lerp(r0,r1,t),n||8,1,Math.abs(yy-y)>.6*Math.hypot(xx-x,zz-z)?[1,0,0]:[0,1,0]));
   }
   var chassis=b(),wheels=b(),rails=b(),crate=b(),fish=b(),bob=b(),rim=b(),cover=b(),straps=b(),gloves=b();
   box(chassis,0,.49,0,1.0,.09,.55);
   for(var s of [-1,1]){
    rod(rails,-.5,.38,.24*s,.48,.38,.24*s,.026,.026);
    rod(rails,.38,.42,.24*s,.65,.87,.24*s,.027,.027);
    for(var xx of [-.31,.31]){box(rails,xx,.24,.24*s,.042,.37,.048);rod(wheels,xx,.12,.245*s,xx,.12,.295*s,.12,.12,9);}
   }
   rod(rails,.65,.87,-.24,.65,.87,.24,.033,.033,8);
   // Short slatted fish crate, open rim and actual gaps, not a colored cube.
   box(crate,0,.035,0,.70,.065,.43);
   for(var s of [-1,1]){
    for(var j=0;j<3;j++){var cy=.085+j*.074;box(crate,0,cy,s*.207,.69,.05,.030);box(crate,s*.34,cy,0,.032,.05,.40);}
    for(var n of [-1,1])box(crate,.32*s,.14,n*.19,.035,.245,.035);
    box(crate,0,.255,s*.205,.72,.041,.051);box(crate,s*.34,.255,0,.05,.041,.40);
   }
   // The silver catch tapers to forked tails; it vanishes from re-used empty return boxes.
   for(var i=0;i<4;i++){var x=-.15+.025*(i%2),z=-.142+i*.094,y=.125+.013*(i%3);
    for(var q of [[0,.056,.02,.049],[.056,.18,.049,.038],[.18,.25,.038,.018],[.25,.28,.018,.003]])
      rod(fish,x+q[0],y,z,x+q[1],y,z,q[2],q[3],7);
    rod(fish,x+.014,y,z,x-.074,y+.013,z+.039,.018,.004,5);rod(fish,x+.014,y,z,x-.071,y+.022,z-.036,.018,.004,5);
   }
   rod(bob,-.15,.117,0,.15,.117,0,.096,.096,12);
   for(var i=0;i<7;i++)rod(rim,-.135+i*.043,.117,0,-.130+i*.043,.117,0,.099,.099,11);
   for(var s of [-1,1])rod(rim,s*.155,.117,0,s*.174,.117,0,.121,.121,12);
   box(cover,-.01,.265,0,.67,.035,.38,-.035);
   for(var u of [-.20,.20]){box(straps,u,.294,0,.031,.024,.49);for(var side of [-1,1])box(straps,u,.142,side*.238,.031,.28,.020);}
   // A dark sleeve just below the near corner supplies a support point for a held item.
   rod(gloves,.18,-.017,-.16,.27,-.19,-.39,.052,.079,7);
   rod(gloves,-.18,-.017,-.16,-.20,-.18,-.37,.048,.073,7);
   var upload=d=>E.upload(d.finish()),r=M.rng(8846311);
   clothes=[PEOPLE.outfit(r,1),PEOPLE.outfit(r,0),PEOPLE.outfit(r,1)];
   return {chassis:upload(chassis),wheels:upload(wheels),rails:upload(rails),crate:upload(crate),fish:upload(fish),bob:upload(bob),rim:upload(rim),cover:upload(cover),straps:upload(straps),gloves:upload(gloves)};
 }
 function sceneShape(s,day,anim){
   var p=phase(day),u=limit(anim,0,1),w=u*u*(3-2*u),pos=0,up=0;
   var carry=s.pick,tw=s.stage==='twine',ret=s.stage==='return',mid=s.stage==='market',beat=((day*360+3)%11+11)%11;
   // Shoulder-to-cart motion, rather than a pop on the same game tick as the button.
   if(anim>=0){pos=carry?w:1-w;up=Math.sin(w*Math.PI)*.14+.56*pos;}
   var auction=mid&&p==='dawn'&&Number.isFinite(s.bx);
   return {phase:p,worker:p!=='closed',bid:auction,pose:anim>=0?(u<.28?'down':u<.80?'reach2':'hold'):
     p==='packing'?(beat<3?'down':'hold'):auction?(beat<3?'reach':beat<5.7?'hold':'rest'):tw?(beat<2.5?'reach2':'hold'):'rest',
    buyerPose:auction&&beat>=3&&beat<5.7?'wave':'rest',spool:tw,fish:!tw&&!ret,cover:p==='closed'&&!tw,
    offset:pos*.65,lift:up,basket:!tw&&(carry||!mid||anim>=0),time:u};
 }
 function drawOne(s,eye,fr,d,anim){
   var dx=eye[0]-s.px,dz=eye[2]-s.pz;
   if(dx*dx+dz*dz>42*42||Math.abs(eye[1]-s.gy)>25||!E.sphereIn(fr,s.px,s.gy+1,s.pz,3.3))return;
   if(!kit)kit=build();
   var f=sceneShape(s,d,anim),sn=Math.sin(s.yaw),cs=Math.cos(s.yaw);
   function prop(mesh,c,x,y,z){E.draw(kit[mesh],c,c,0,{off:[s.px+cs*x+sn*z,s.gy+y,s.pz-sn*x+cs*z,1],yaw:s.yaw,ao:1});}
   // The twine drop has its own small parcel on a slim cart rather than another net-mender at the bench.
   prop('chassis',COL.cart,0,0,0);prop('wheels',COL.tyre,0,0,0);prop('rails',COL.rail,0,0,0);
   if(f.basket){
    prop('crate',COL.tubs,f.offset,.536+f.lift,0);
    if(f.cover)prop('cover',COL.wrap,f.offset,.536+f.lift,0);else if(f.fish)prop('fish',COL.fish,f.offset,.536+f.lift,0);
   }else if(f.spool){prop('bob',COL.spool,f.offset,.535+f.lift,0);prop('rim',COL.cap,f.offset,.535+f.lift,0);}
   var near=dx*dx+dz*dz<25*25, existingBench=s.stage==='twine'&&Math.hypot(s.px+157.5,s.pz-347.5)<5;
   if(!f.worker)return;
   if(!existingBench)PEOPLE.drawPerson(CRD.meshes,clothes[s.id%2],[s.ax,s.ay,s.az,1],Math.atan2(s.px-s.ax,s.pz-s.az),f.pose,'stand');
   if(f.bid&&near)PEOPLE.drawPerson(CRD.meshes,clothes[2],[s.bx,s.by,s.bz,1],Math.atan2(s.ax-s.bx,s.az-s.bz),f.buyerPose,'stand');
 }
 function cargo(eye,fr){
   if(!here||here.used||!window.BahrShiftTravel)return;
   var kind=here.stage==='market'?1:here.stage==='twine'&&here.site==='bench'?2:here.stage==='return'&&here.site==='quay'?3:0;
   if(!kind)return;
   var travel=window.BahrShiftTravel,mode=travel.mode?travel.mode():travel.state().mode;if(mode!=='drive'&&mode!=='foot')return;
   if(depart&&clock()-depart.start<.64)return;
   if(!kit)kit=build();
   var x,y,z,yaw,s;
   function put(m,c){E.draw(kit[m],c,c,0,{off:[x,y,z,s],yaw:yaw,ao:1});}
   if(mode==='drive'){
     var a=window.BahrShiftTrafficActor;if(kind===2||!a||a.visible===false||!Number.isFinite(a.yaw))return; // a small spool travels inside the cabin
     yaw=a.yaw;s=1;x=a.x-.47*Math.sin(yaw);z=a.z-.47*Math.cos(yaw);y=HARBOUR.groundY(a.x,a.z)+1.491;
     if(!E.sphereIn(fr,x,y+.15,z,.7))return;
     put('crate',COL.tubs);if(kind===1)put('cover',COL.wrap);put('straps',COL.cart);return;
   }
   // A small world-space rim at the bottom of the pedestrian view, not a HUD icon.
   // FOV/aspect determine its position; a narrow upright screen never gets a face-full of crate.
   var fx=cam.tx-eye[0],fy=cam.ty-eye[1],fz=cam.tz-eye[2],dd=Math.hypot(fx,fy,fz),hh=Math.hypot(fx,fz);
   if(!hh||!dd)return;fx/=dd;fy/=dd;fz/=dd;
   var rx=-fz/(hh/dd),rz=fx/(hh/dd),ux=-fy*rz,uz=fy*rx,uy=hh/dd;
   var deep=1.06,hx=deep/Math.max(.05,proj[0]),hy=deep/Math.max(.05,proj[5]);
   s=Math.min(.64,1.15*hx);var right=.47*hx,down=-.95*hy;
   x=eye[0]+fx*deep+rx*right+ux*down;y=eye[1]+fy*deep+uy*down;z=eye[2]+fz*deep+rz*right+uz*down;yaw=Math.atan2(fx,fz);
   if(kind===2){put('bob',COL.spool);put('rim',COL.cap);}else{put('crate',COL.tubs);if(kind===1)put('fish',COL.fish);}
   put('gloves',COL.cart);
 }
 function draw(eye,fr,d){
   if(!lifeOn)return;
   if(depart){
    var elapsed=clock()-depart.start,prev=depart.site;
    if(elapsed<0||elapsed>DURATION){if(here===depart.site&&here.used)here=null;depart=null;lifeOn=!!here;}
    else{
     // Sound at pickup/lowering contact, never a backlog on a later app resume.
     if(!depart.heard&&elapsed>=.34){depart.heard=true;
      if(elapsed<.62&&!document.hidden&&window.SEASOUND&&SEASOUND.shiftPropSound)
       SEASOUND.shiftPropSound(prev.px,prev.gy+.75,prev.pz,prev.stage==='twine'?'cloth':'crate');
     }
     drawOne(prev,eye,fr,d,elapsed/DURATION);
    }
   }
   cargo(eye,fr);
   if(here&&!here.used&&(!depart||Math.hypot(here.px-depart.site.px,here.pz-depart.site.pz)>2.5))drawOne(here,eye,fr,d,-1);
 }
 function state(){var s=here||depart&&depart.site;return s?{stage:s.stage,x:s.x,z:s.z,propX:s.px,propZ:s.pz,actorX:s.ax,actorZ:s.az,phase:phase(dayFraction()),buyer:Number.isFinite(s.bx),handoff:!!depart}:null;}
 document.addEventListener('visibilitychange',function(){if(document.hidden&&depart)depart.heard=true;});
 window.BahrShiftLife={setScene:setScene,handoff:handoff,clear:clear,state:state,phase:phase};
 return {on:()=>lifeOn,draw:draw};
})();

// Illustrative, not a surveyed plant inventory. Baked against the mapped core and shift route. [x,z,type,scale,yaw radians].
var bahrGreenerPoints = [[-137.22,369.48,2,1.05,3.12],[-137.42,371.77,0,0.98,4.001],[-138.32,370.54,0,0.95,2.894],[-135.9,363.83,2,1.08,2.738],[-137.56,367.14,0,1.21,3.626],[-129.18,349.14,0,1.01,3.985],[-127.36,349.57,2,0.89,3.512],[-155.82,360.16,2,0.99,0.727],[-154.04,360.73,0,0.98,4.116],[-137.14,362.56,0,1.02,4.362],[-133.95,361.7,2,0.95,1.419],[-133.46,350.23,0,0.94,2.777],[-163.71,359.96,2,1.14,2.882],[-133.21,354.5,0,1.26,2.661],[-131.39,354.93,0,0.98,4.779],[-142.44,357.16,0,1.03,0.64],[-140.65,357.68,0,0.81,5.88],[-153.33,366.85,2,0.99,5.055],[-151.55,367.42,0,0.96,1.99],[-155.21,366.38,1,0.91,4.459],[-137.35,364.85,2,1.17,3.524],[-146.2,364.22,0,1.18,0.575],[-144.41,364.76,0,1.03,2.212],[-148.09,363.77,2,0.89,5.57],[-126.77,360.62,0,1.21,5.234],[26.68,353.71,0,1.11,0.684],[25.96,351.48,3,0.87,6.138],[24.76,352.78,0,1.09,0.048],[16.52,333.83,0,1.0,4.263],[24.09,350.55,3,0.84,2.442],[14.59,333.65,0,1.04,5.599],[23.7,358.7,3,1.05,0.341],[25.18,359.68,0,1.03,3.254],[20.76,340.44,0,1.03,1.214],[22.61,340.73,3,0.81,3.265],[18.83,340.26,0,1.0,1.285],[31.4,348.21,1,1.0,5.053],[29.47,348.02,0,0.81,1.332],[25.81,345.96,1,1.03,6.198],[27.65,346.25,0,0.81,3.067],[46.43,362.48,0,1.03,3.958],[47.9,363.47,3,1.05,2.654],[53.33,329.24,3,1.01,2.24],[55.17,329.54,0,1.08,4.484],[51.4,329.05,3,0.82,0.914],[51.66,339.63,0,1.15,5.793],[43.78,344.15,3,1.28,0.031],[10.27,338.81,3,1.07,1.464],[12.12,339.1,0,0.96,5.459],[19.19,349.97,0,1.03,2.686],[51.8,346.55,3,1.0,1.952],[-110.47,345.79,1,1.09,1.936],[-108.65,346.2,0,0.91,0.69],[-84.26,344.48,2,1.08,5.835],[-70.9,343.57,2,1.19,2.506],[-96.82,345.59,2,0.98,0.582],[-95.0,345.99,1,0.98,6.167],[-98.74,345.29,0,0.99,6.113],[-62.75,343.63,2,1.16,0.206],[-60.92,343.99,0,0.92,0.203],[-64.67,343.37,2,0.89,5.089],[-75.88,346.84,2,1.16,1.598],[-74.05,347.22,0,0.93,3.609],[-122.37,351.23,1,1.24,1.032],[-103.22,352.85,2,1.11,1.722],[-101.4,353.26,1,1.1,1.77],[-178.58,346.14,2,1.07,1.36],[-68.7,350.79,2,1.04,5.806],[-66.87,351.16,0,0.86,1.836],[-114.23,354.03,2,1.07,1.897],[-112.41,354.45,1,0.87,5.339],[-183.59,352.7,1,1.03,2.236],[-181.82,353.31,0,1.1,3.047],[-134.16,363.99,2,1.03,2.281],[-135.69,361.54,0,1.02,1.398],[-136.44,360.32,2,0.84,6.023],[-86.26,354.97,2,1.1,0.585],[-84.43,355.36,0,0.94,4.636],[-12.73,339.12,0,1.28,4.315],[-10.88,339.4,1,0.98,5.677],[3.04,334.96,0,1.06,1.197],[1.11,334.78,1,0.87,5.103],[98.96,326.5,0,1.06,5.444],[100.81,326.79,3,0.99,5.554],[61.56,333.09,1,1.24,1.909],[63.4,333.39,3,1.0,0.384],[59.63,332.9,0,0.95,0.207],[69.94,330.19,0,1.24,3.256],[71.78,330.49,3,1.08,4.119],[68.01,330.0,1,0.84,3.844],[-5.36,338.07,0,1.27,0.843],[-3.51,338.35,1,0.85,6.195],[-20.78,338.5,0,1.23,3.125],[-18.93,338.74,3,1.1,0.875],[23.16,354.13,1,1.11,0.106],[23.43,351.79,3,0.99,2.541],[-29.5,339.62,1,1.17,1.892],[-27.64,339.82,3,0.93,5.52],[-19.48,345.19,1,1.08,3.693],[-21.42,345.05,3,0.95,2.109],[89.63,325.62,0,1.17,3.208],[91.47,325.92,3,0.93,4.444],[93.39,325.95,1,0.88,2.306],[75.88,328.79,0,1.02,4.506],[77.72,329.09,3,1.02,4.919],[73.95,328.6,1,0.98,3.706],[115.16,328.66,3,1.17,6.253],[209.9,317.71,3,1.12,3.794],[211.71,318.19,0,0.97,0.312],[208.0,317.33,2,0.97,3.528],[195.44,315.41,0,1.22,2.894],[173.89,317.01,0,1.25,5.744],[175.72,317.39,2,0.99,4.532],[234.42,317.53,3,1.18,2.007],[236.22,318.04,0,1.05,1.194],[224.72,319.78,0,1.26,2.434],[226.52,320.28,2,0.83,5.984],[123.0,321.65,3,1.14,0.482],[124.85,321.94,0,0.87,3.379],[121.07,321.47,2,0.8,4.056],[108.96,327.88,2,0.99,2.449],[110.81,328.17,3,1.03,4.38],[107.03,327.71,0,0.91,5.17],[204.58,323.02,0,1.15,3.196],[205.06,321.21,2,0.97,1.457],[205.29,319.31,3,1.02,2.442],[185.6,316.29,0,1.04,2.434],[130.25,321.28,2,1.11,0.815],[132.09,321.57,3,0.99,3.654],[155.29,320.28,3,1.08,4.534],[157.13,320.61,0,0.83,2.602],[146.42,318.86,2,1.09,1.631],[-193.63,265.78,2,1.12,3.197],[-197.55,265.81,0,0.89,6.081],[0.62,276.5,3,1.25,0.861],[-137.65,375.45,3,1.08,3.428],[-138.22,377.31,0,0.93,5.642],[241.34,405.96,0,1.06,0.083],[241.87,404.09,1,0.92,0.218],[-246.32,406.71,3,0.99,1.978],[16.59,277.52,3,1.0,2.696],[17.21,279.83,0,0.89,5.717],[-245.67,390.72,2,1.11,0.343],[-247.54,390.22,0,0.95,3.448],[-243.38,390.05,1,0.82,2.462],[-192.33,368.22,0,1.11,3.53],[-192.92,365.91,1,0.81,0.874],[-191.24,364.6,0,1.01,2.701],[59.74,407.64,0,1.27,1.579],[173.62,408.96,3,1.0,0.143],[225.98,396.11,2,1.0,2.963],[225.45,397.98,0,0.88,3.46],[225.34,393.81,1,1.09,0.874],[-233.25,394.8,3,1.13,1.787],[-232.75,392.93,0,0.94,0.068],[76.93,400.49,2,1.09,4.715],[76.56,402.32,0,0.91,5.153],[103.87,289.55,3,1.15,0.214],[102.02,289.3,0,0.84,0.12],[100.1,289.31,2,0.89,4.584],[-179.45,304.38,2,1.08,3.728],[-181.25,303.88,0,1.07,5.612],[47.47,278.96,3,1.2,2.731],[-156.27,308.73,2,1.01,2.685]];

// Bahr Greener Streets: four illustrative container gardens, world-space opaque triangles.
// Build once per cell/material/LOD. Do not run per frame. All scales are in scene metres.
function bahrGreenerBuild(B,type,x,y,z,scale,yaw,low,part){
  if(!(scale>0)||type<0||type>3||part<0||part>2)return;
  var C=Math.cos,S=Math.sin,cs=C(yaw),sn=S(yaw),pi=Math.PI,tau=2*pi;
  function add(p){return B.add([x+scale*(cs*p[0]-sn*p[2]),y+scale*p[1],z+scale*(sn*p[0]+cs*p[2])]);}
  function pt(a,r,h){return [C(a)*r,h,S(a)*r];}
  function off(p,a,r,h){return [p[0]+r*C(a),p[1]+h,p[2]+r*S(a)];}
  // Orient each convex shell outwards. Shared vertices create a soft fold without transparency.
  function shell(v,faces){var ctr=[0,0,0],id=[],i,f,a,b,c,ux,uy,uz,vx,vy,vz;
    for(i=0;i<v.length;i++){id.push(add(v[i]));for(var k=0;k<3;k++)ctr[k]+=v[i][k]/v.length;}
    for(i=0;i<faces.length;i++){f=faces[i];a=v[f[0]];b=v[f[1]];c=v[f[2]];
      ux=b[0]-a[0];uy=b[1]-a[1];uz=b[2]-a[2];vx=c[0]-a[0];vy=c[1]-a[1];vz=c[2]-a[2];
      if((uy*vz-uz*vy)*(a[0]-ctr[0])+(uz*vx-ux*vz)*(a[1]-ctr[1])+(ux*vy-uy*vx)*(a[2]-ctr[2])<0)B.tri(id[f[0]],id[f[2]],id[f[1]]);else B.tri(id[f[0]],id[f[1]],id[f[2]]);
    }
  }
  function vessel(n,r0,r1,h,wx,wz){var base=[],lip=[],rim=[],a,i,j,cen;
    for(i=0;i<n;i++){a=tau*i/n+pi/4; base.push(add([C(a)*r0*wx,0,S(a)*r0*wz]));
      lip.push(add([C(a)*r1*wx,h*(low?1:.84),S(a)*r1*wz]));
      if(!low)rim.push(add([C(a)*r1*1.07*wx,h,S(a)*r1*1.07*wz]));}
    cen=add([0,h,0]);for(i=0;i<n;i++){j=(i+1)%n;B.quad(base[i],lip[i],lip[j],base[j]);if(!low)B.quad(lip[i],rim[i],rim[j],lip[j]);var top=low?lip:rim;B.tri(cen,top[j],top[i]);}
  }
  // A leaf has a base, two shoulders, a lifted central ridge and a free tip. Width and angle
  // vary by whorl, not every frame. The underside has its own outward normal at steep angles.
  function blade(p,a,reach,rise,w,bend,tipRise){var left=off(off(p,a,reach*.48,rise*.55),a+pi/2,w,0),right=off(off(p,a,reach*.48,rise*.55),a-pi/2,w,0),tip=off(p,a+bend,reach,tipRise),mid=off(p,a,reach*.51,rise*.63+.025);
    if(low){shell([p,left,right,tip],[[0,1,2],[1,3,2],[0,3,1],[0,2,3]]);return;}
    shell([p,left,mid,right,tip],[[0,1,2],[0,2,3],[1,4,2],[2,4,3],[0,3,1],[1,3,4]]);
  }
  // Three-sided tapered branch; ends are embedded in the junction, roots or crown.
  function stem(p,q,r,s){var dx=q[0]-p[0],dz=q[2]-p[2],dy=q[1]-p[1],len=Math.hypot(dx,dy,dz);if(!len)return;
    var apex=low?add(q):-1;var az=Math.atan2(dz,dx),u=[-S(az),0,C(az)],w=[dy*C(az)/len,-Math.hypot(dx,dz)/len,dy*S(az)/len],a,b=[],e=[],i;
    for(i=0;i<3;i++){a=tau*i/3;var ox=u[0]*C(a)+w[0]*S(a),oy=w[1]*S(a),oz=u[2]*C(a)+w[2]*S(a);
      b[i]=add([p[0]+r*ox,p[1]+r*oy,p[2]+r*oz]);if(!low)e[i]=add([q[0]+s*ox,q[1]+s*oy,q[2]+s*oz]);}
    for(i=0;i<3;i++){var j=(i+1)%3;if(low)B.tri(b[i],b[j],apex);else B.quad(b[i],b[j],e[j],e[i]);}
  }
  function crown(p,r,h,a,n){var v=[off(p,a,r*.15,h*.55),off(p,a+pi,r*.12,-h*.51)],fs=[],i,j;
    for(i=0;i<n;i++)v.push(off(p,a+tau*i/n,r*(1+.12*S(i*1.7)),h*.08*S(i*2.3)));
    for(i=0;i<n;i++){j=(i+1)%n;fs.push([0,2+i,2+j],[1,2+j,2+i]);}shell(v,fs);}
  // A little scalloped cup, not a camera-facing square; remains a colored head from behind.
  function bloom(p,a,r){var n=low?3:8,bottom=add(off(p,0,0,-r*.50)),middle=add(off(p,a,r*.13,r*.12)),ring=[],i;
    for(i=0;i<n;i++)ring.push(add(off(p,a+tau*i/n,r*(low?1:i%2?.70:1.15),r*(low?.45:i%2?.18:.75))));
    for(i=0;i<n;i++){var j=(i+1)%n;B.tri(middle,ring[j],ring[i]);B.tri(bottom,ring[i],ring[j]);}}
  var i,a,p,q;
  if(part===0){if(type===0)vessel(low?5:8,.16,.23,.34,1,1);else if(type===1)vessel(4,.25,.29,.39,1.17,1);else if(type===2)vessel(low?5:8,.22,.32,.21,1,1);else vessel(low?5:8,.16,.22,.30,1,1);return;}
  if(type===0){ // Broad arching leaves above a tall clay container.
    if(part!==1)return;var N=8;for(i=0;i<N;i++){var k=i;a=k*2.39996;
      p=pt(a,.045,.335);var tall=k%3===0,up=tall?.81:.73;blade(p,a,tall?.29+.025*C(k):.48+.04*S(k),up,tall?.083:.124,.12*S(k*1.4),tall?.79+.05*C(k):.35+.08*S(k));}return;}
  if(type===1){ // A low, divided woody trunk with air below a spreading, silvery crown.
    var limbs=6,branchStart=[.015,.65,.008];if(part===2)stem([0,.38,0],branchStart,.052,.037);
    for(i=0;i<limbs;i++){a=i*2.39996+.5;var rr=[.33,.30,.24,.13,.32,.20][i],height=[1.04,1.10,1.26,1.48,1.18,1.35][i];q=pt(a,rr,height);
      if(part===1)crown(q,low?.23:.24,.27+.035*S(i),a,low?3:5);
      else if(part===2)stem(branchStart,off(q,a,0,-.025),.028,low?.016:.011);
    }return;}
  if(type===2){ // A squat bowl, spreading fleshy outer blades and a compact upright heart.
    if(part!==1)return;var counts=[8,5];for(var row=0;row<2;row++){var count=counts[row];for(i=0;i<count;i++){
      a=tau*i/count+row*.49;p=pt(a,.025,.205);var h=row?.53+.045*C(a):.25+.045*C(a);blade(p,a,row?.18:.39,h,row?.045:.073,.07*S(a),h);}}
    return;}
  // Flower pot: offset heads at three distinct heights above a lower cluster of leaves.
  if(part===1){var leaves=low?6:7;for(i=0;i<leaves;i++){a=i*2.39996;p=pt(a,.035,.30);blade(p,a,.29,.27,.068,.14*S(i),.22+.055*C(i));}}
  var sizes=[.107,.129,.101,.09,.082],heights=[.75,.93,.67,.83,.72],rs=[.16,.06,.20,.22,.19];
  for(i=0;i<5;i++){a=i*2.39996+.30;q=pt(a,rs[i],heights[i]);if(part===1)stem(pt(a,.035,.30),q,.019,.009);else if(part===2)bloom(q,a,sizes[i]);}
}

// Fixed street-garden cells only. World units are metres. No camera-angle or per-frame
// load input: rotating in place must not change geometry. Foliage bounds do frustum culling.
function bahrGreenerChoose(previous, distance, lowGraphics) {
  // Signed nearest-surface distance may be negative with the camera inside a cell.
  // Invalid camera samples neither trigger uploads nor throw away known good detail.
  if (typeof distance !== 'number' || distance !== distance || distance === -Infinity)
    return previous === 0 || previous === 1 ? previous : 2;
  var inNear = lowGraphics ? 16 : 24, outNear = lowGraphics ? 24 : 34;
  var inFar = lowGraphics ? 105 : 140, outFar = lowGraphics ? 133 : 174;
  // Exact boundaries are deterministic. Permit skipping the middle tier on a teleport.
  // Unknown cells use entry thresholds, never the wider exit thresholds.
  if (distance <= inNear || (previous === 0 && distance < outNear)) return 0;
  if (distance <= inFar || ((previous === 0 || previous === 1) && distance < outFar)) return 1;
  return 2;
}
// Optional for lazy detail. Cheap coarse cells should be ready before the player enters
// the street; this caps promotions per frame, not triangles or milliseconds.
function bahrGreenerBuildBudget(lowGraphics) {
  return lowGraphics ? 1 : 2;
}

// Finite, illustrative container gardens. Existing STREETGREEN, existing mesh/materials and the map are untouched.
// Gardens use an opaque main-scene material and receive the normal world light, shadow and fog.
var greenGardens=(function(){
  'use strict';
  var CHUNK=32,MAX_POINTS=16,MAX_DRAW=18,MAX_LOW_DRAW=12,MAX_CACHED=56;
  var P=bahrGreenerPoints, clusters=null, candidates=[], cached=0, frame=0, lowGraphics=false;
  var individual=/*QA_ONLY_SWITCH*/false; // replaced at compose time only in the comparison fixture
  var stats=window.__bahrGreenBatch={totalPlants:P.length,totalChunks:0,draws:0,visiblePlants:0,visibleChunks:0,nearChunks:0,coarseChunks:0,triangles:0,uploads:0,cacheHits:0,cacheSize:0,frame:0,totalUploads:0,evictions:0};
  // Shared opaque mesh: vertices carry constant RGB per triangle in two 5-bit-sRGB integer coordinates.
  // This reuses the engine's packed UV stream (no texture fetch, extra attribute or per-material draw).
  var rgb=[[[.58,.33,.23],[.19,.39,.235],[0,0,0]],[[.48,.43,.33],[.35,.46,.28],[.36,.27,.17]],[[.62,.48,.33],[.33,.48,.375],[0,0,0]],[[.30,.44,.46],[.20,.38,.22],[.79,.415,.38]]];
  var white=[1,1,1],opt={ao:1}, testing=individual;
  function resetFrame(){
    stats.draws=stats.visiblePlants=stats.visibleChunks=stats.nearChunks=stats.coarseChunks=stats.triangles=stats.uploads=stats.cacheHits=0;
    stats.frame=++frame;
  }
  function init(){
    var by=Object.create(null); clusters=[];lowGraphics=!!(window.matchMedia&&window.matchMedia('(pointer: coarse)').matches);
    for(var i=0;i<P.length;i++){
      var p=P[i],x=p[0],z=p[1],k=Math.floor(x/CHUNK)+','+Math.floor(z/CHUNK),group=by[k];
      if(!group||group.p.length>=MAX_POINTS){
        group=by[k]={id:clusters.length,p:[],x0:Infinity,y0:Infinity,z0:Infinity,x1:-Infinity,y1:-Infinity,z1:-Infinity,band:2,view:false,last:0,h:[null,null],used:[0,0]};
        clusters.push(group);
      }
      var y=HARBOUR.groundY(x,z)-.011,sc=p[3],r=sc*.62+.025;
      group.p.push([x,y,z,p[2],sc,p[4]]);
      // Both LODs currently fit in 0.57r x 1.631h per unit scale; allow for rounding and wider authored forms.
      group.x0=Math.min(group.x0,x-r);group.x1=Math.max(group.x1,x+r);group.y0=Math.min(group.y0,y-.025);group.y1=Math.max(group.y1,y+1.72*sc+.025);group.z0=Math.min(group.z0,z-r);group.z1=Math.max(group.z1,z+r);
    }
    // Expand the full planter bounds beyond the entry radius by a metre.
    // If the LOD bands ever grow beyond these limits, turn the shortcut off.
    var guard=lowGraphics?106:141;
    if(bahrGreenerChoose(2,guard,lowGraphics)!==2)guard=Infinity;
    for(i=0;i<clusters.length;i++){
      var c=clusters[i];
      c.west=c.x0-guard;c.east=c.x1+guard;c.north=c.z0-guard;c.south=c.z1+guard;
      c.above=c.y1+guard;c.below=c.y0-guard;
      c.cx=(c.x0+c.x1)*.5;c.cy=(c.y0+c.y1)*.5;c.cz=(c.z0+c.z1)*.5;
      c.radius=Math.hypot(c.x1-c.cx,c.y1-c.cy,c.z1-c.cz)+.025;
    }
    stats.totalChunks=clusters.length;
  }
  function addPlant(b,p,band){
    var t=p[3],v0,color,rg,bl;
    for(var j=0;j<3;j++){
      v0=b.uv.length;bahrGreenerBuild(b,t,p[0],p[1],p[2],p[4],p[5],band===1,j);
      color=rgb[t][j];rg=Math.round(color[0]*31)*32+Math.round(color[1]*31);bl=Math.round(color[2]*31);
      for(var u=v0;u<b.uv.length;u+=2){b.uv[u]=rg;b.uv[u+1]=bl;}
    }
    // One tiny feathered foot-contact fan per pot, inside the existing mesh draw.
    // These planters have already been screened off layered road/apron surfaces.
    var sides=band===1?6:8,x=p[0],z=p[2],r=[.25,.39,.33,.25][t]*p[4];
    var hub=b.add([x,HISTORIC_PORT.elevation(z)+.008,z],[-2,0]), ring=[];
    for(var i=0;i<sides;i++){
      var a=i*Math.PI*2/sides,zz=z+Math.sin(a)*r*.81;
      ring[i]=b.add([x+Math.cos(a)*r,HISTORIC_PORT.elevation(zz)+.008,zz],[-1,0]);
    }
    for(i=0;i<sides;i++)b.tri(hub,ring[(i+1)%sides],ring[i]);
  }
  function upload(b){
    if(!b.idx.length)return null;
    if(b.p.length>65535*3)throw Error('garden submesh exceeds uint16 budget');
    return E.upload(b.finish());
  }
  function make(c,band){
    var entries=[],q=null;
    for(var i=0;i<c.p.length;i++){
      if(!q)q=new E.MeshBuilder();
      addPlant(q,c.p[i],band);
      if(testing||i===c.p.length-1){var o=upload(q);if(o)entries.push(o);q=null;}
    }
    c.h[band]=entries;c.used[band]=frame;cached++;stats.uploads+=entries.length;stats.totalUploads+=entries.length;
  }
  function evict(){
    while(cached>MAX_CACHED){var old=null,oi=0,best=Infinity;
      for(var i=0;i<clusters.length;i++){var c=clusters[i];for(var k=0;k<2;k++)if(c.h[k]&&c.used[k]<best){old=c;oi=k;best=c.used[k];}}
      if(!old||best===frame)break;var entries=old.h[oi];for(i=0;i<entries.length;i++)E.free(entries[i]);old.h[oi]=null;cached--;stats.evictions++;
    }stats.cacheSize=cached;
  }
  function sortNear(a,b){return a.rank-b.rank||a.id-b.id;}
  function draw(eye,fr,under){
    resetFrame();
    if(under||!P.length||(E.graphicsStatus&&E.graphicsStatus.lost))return;
    if(!clusters)init();candidates.length=0;
    var xx=eye[0],yy=eye[1],zz=eye[2],i,c;
    for(i=0;i<clusters.length;i++){
      c=clusters[i];
      // Only sleeping cells can bypass the frustum: active ones still need
      // the old visibility-dependent exit history, even after a camera cut.
      if(c.band===2 && (zz<c.north||zz>c.south||yy>c.above||xx<c.west||xx>c.east||yy<c.below))continue;
      if(fr&&!E.sphereIn(fr,c.cx,c.cy,c.cz,c.radius))continue;
      var dx=Math.max(0,c.x0-xx,xx-c.x1),dy=Math.max(0,c.y0-yy,yy-c.y1),dz=Math.max(0,c.z0-zz,zz-c.z1);
      c.d=Math.sqrt(dx*dx+dy*dy+dz*dz);c.band=bahrGreenerChoose(c.band,c.d,lowGraphics);
      if(c.band===2)continue;
      // Two metres of stickiness at the cap avoids flickering between near-equal candidates.
      c.rank=c.d-(c.last===frame-1?2:0);candidates.push(c);
    }
    candidates.sort(sortNear);var cap=Math.min(candidates.length,lowGraphics?MAX_LOW_DRAW:MAX_DRAW),opens=bahrGreenerBuildBudget(lowGraphics),builds=opens;
    for(i=0;i<cap;i++){
      c=candidates[i];var band=c.band,entries=c.h[band];
      if(!entries){if(builds){make(c,band);builds--;entries=c.h[band];}else if(c.h[1-band]){band=1-band;entries=c.h[band];}else continue;}
      else stats.cacheHits++;
      c.last=frame;c.used[band]=frame;stats.visiblePlants+=c.p.length;stats.visibleChunks++;
      if(band===0)stats.nearChunks++;else stats.coarseChunks++;
      for(var m=0;m<entries.length;m++){var mesh=entries[m];E.draw(mesh,white,white,50,opt);stats.draws++;stats.triangles+=mesh.count/3;}
    }
    evict();
  }
  // Context loss is handled by Bahr's own pause/reload path. No secondary loop or frame callback.
  return {draw:draw};
})();

var netBench=(function(){
 'use strict';
 var X=-157.5,Z=347.5,g=null,kit=null,ward=null;
 var wood=[.39,.28,.19],rope=[.24,.57,.52],floatC=[.88,.57,.24],crateC=[.34,.43,.46];
 var modelDay=360;
 function sat(u){return Math.max(0,Math.min(1,u));}
 function smooth(u){u=sat(u);return u*u*(3-2*u);}
 function lerp(a,b,u){return a+(b-a)*u;}
 function clock(d){
  var t=((d%1+1)%1)*modelDay, h=t/15,ph=h<5.6||h>=19.1?'closed':h<7.6?'setup':h<16.8?'mending':'fold';
  var out={phase:ph,wx:0,wz:.83,wyaw:Math.PI,pose:'rest',feet:'stand',crateX:.92,crateZ:.26,crateY:0,net:0,guest:0,gx:0,gz:0,gyaw:0,gpose:'rest',gfeet:'stand',sound:null};
  if(ph==='closed')return out;
  function cue(kind,start,tag,duration){if(t>=start&&t<start+duration)out.sound={x:X+out.wx,z:Z+out.wz,kind:kind,serial:tag};}
  if(ph==='setup'){
   var a=t-84; // arrive with a slatted crate; finish the short reach before spreading the net.
   var move=smooth(a/7),lower=smooth((a-7)/2),u=smooth((a-10)/5);
   out.wx=lerp(-3.6,.96,move)*(1-u)+.18*u;
   out.wz=.94;out.wyaw=lerp(Math.PI*.5,Math.PI,smooth((a-5)/2));
   out.pose=a<8?'carry':a<11?'down':a<22?'reach2':'hold';
   if(a<6.6)out.feet=Math.floor(a*2.3)%2?'walkA':'walkB';
   out.crateX=lerp(out.wx+.23,.96,lower);out.crateZ=lerp(out.wz-.17,.24,lower);out.crateY=.92*(1-lower);
   out.net=smooth((a-14)/11);cue('crate',92.75,'set-down',.65);cue('cloth',102,'open-net',1.5);
  }else if(ph==='mending'){
   var a=t-114,cyc=Math.floor(a/27),beat=a-cyc*27,side=cyc%2===0?1:-1;
   var along=smooth((beat-13.8)/3.4);
   out.net=1;out.wx=side*(.56-1.12*along);out.wyaw=Math.PI+side*.15;
   out.pose=beat<6?'hold':beat<10?'reach2':beat<12?'reach':'rest';
   if(beat>=13.8&&beat<17.2){out.wyaw=side>0?-Math.PI*.5:Math.PI*.5;out.feet=Math.floor(beat*2.5)%2?'walkA':'walkB';}
   if(cyc%3===1||cyc%3===2){
    var u=smooth(beat/4),v=smooth((beat-15)/5);
    out.guest=beat<20.3?1:0;out.gx=lerp(-3.95,-1.50,u)-v*2.50;out.gz=.14;out.gyaw=beat<13?1.4:-1.5;
    out.gpose=beat<4||beat>=15?'rest':beat<8?'hold':'reach';
    if(beat<4||beat>=15)out.gfeet=Math.floor(beat*2.1)%2?'walkA':'walkB';
   }
   cue('cloth',114+cyc*27+8,'stitch-'+cyc,.7);
  }else{
   var a=t-252,u=smooth((a-3)/16),leave=smooth((a-24)/10);
   out.net=1-u;out.wx=lerp(.5,-.53,smooth(a/7))+leave*3.95;
   out.pose=a<13?'reach2':a<21?'hold':a<25?'wave':'carry';out.wyaw=a>24?Math.PI*.5:Math.PI;
   if(a>24)out.feet=Math.floor(a*2)%2?'walkA':'walkB';
   out.crateX=lerp(.94,out.wx+.22,smooth((a-23)/2));out.crateZ=lerp(.25,out.wz-.17,smooth((a-23)/2));out.crateY=.94*smooth((a-23)/2);
   var come=smooth((a-3)/7),depart=smooth((a-20)/9);
   out.guest=(a>=3&&a<29)?1:0;out.gx=lerp(-3.9,-1.63,come)-depart*2.3;out.gz=.14;out.gyaw=depart>0?-1.55:1.40;
   out.gpose=a>11&&a<16?'wave':'rest';if(a<10||a>20)out.gfeet=Math.floor(a*2)%2?'walkA':'walkB';
   cue('cloth',261,'fold-net',1.4);cue('crate',276,'lift-crate',.65);
  }
  return out;
 }
 function build(){
  var e=E,bb=()=>new e.MeshBuilder(),box=(b,x,y,z,l,h,w)=>e.addRotBox(b,x,y,z,l,h,w,0,0),upload=b=>e.upload(b.finish());
  var bench=bb(),fold=bb(),lattice=bb(),corks=bb(),tub=bb();
  function rod(b,a,c,r,n){
   var fn=(s)=>[lerp(a[0],c[0],s),lerp(a[1],c[1],s),lerp(a[2],c[2],s)];
   var v=fn,axis=Math.abs(c[0]-a[0])>Math.abs(c[1]-a[1])+Math.abs(c[2]-a[2])?[0,1,0]:[1,0,0];e.appendMesh(b,e.tube(v,()=>r,n||5,1,axis));
  }
  // Two light sawhorses with a spar; sides open so the net actually shows daylight through the knots.
  [-.89,.89].forEach(function(x){for(var s of [-1,1])rod(bench,[x,.05,.43*s],[x,1.10,.03*s],.048);rod(bench,[x,.42,-.27],[x,.42,.27],.034);});
  rod(bench,[-1.16,1.1,0],[1.16,1.1,0],.06,8);
  // A single reusable slatted crate. No textures, alpha blending, point lights or per-frame mesh rebuilds.
  box(tub,0,.04,0,.64,.07,.43);
  for(var s of [-1,1]){
   for(var j=0;j<3;j++){box(tub,0,.125+j*.10,s*.195,.64,.065,.035);box(tub,s*.30,.125+j*.10,0,.04,.065,.36);}
   for(var k of [-1,1])box(tub,s*.29,.20,k*.17,.045,.37,.045);
  }
  // Diamond mesh wrapped over a spar: two inclined faces, upper selvedge, five cork floats.
  function strand(u,v,s){return [u*2.14-1.07,1.155-.66*v,.01+s*.34*v];}
  for(var s of [-1,1]){
   for(var side of [-1,1])for(var n=-6;n<18;n++){
    var u=n/11,du=side*3/11,low=Math.max(0,Math.min((0-u)/du,(1-u)/du)),hi=Math.min(1,Math.max((0-u)/du,(1-u)/du));
    if(hi-low>.001)rod(lattice,strand(u+du*low,low,s),strand(u+du*hi,hi,s),.013,4);
   }
   rod(lattice,strand(0,1,s),strand(1,1,s),.021,5);
  }
  for(var i=0;i<5;i++){var x=-.95+i*.475;rod(corks,[x-.059,1.165,0],[x+.059,1.165,0],.054,7);}
  // The folded half is still visible after dusk and while it is hanging over the spar at dawn.
  for(var i=0;i<4;i++){rod(fold,[-.68,.09+i*.039,.018*Math.sin(i)],[.68,.09+i*.039,.018*Math.cos(i)],.056,6);}
  var r=M.rng(50917);ward=[PEOPLE.outfit(r,1),PEOPLE.outfit(r,0)];
  return {bench:upload(bench),tub:upload(tub),lattice:upload(lattice),corks:upload(corks),fold:upload(fold)};
 }
 function draw(eye,fr,d){
  var dx=eye[0]-X,dz=eye[2]-Z;if(dx*dx+dz*dz>45*45||Math.abs(eye[1]-5)>30)return;
  if(g===null)g=HARBOUR.groundY(X,Z);
  if(!E.sphereIn(fr,X,g+1,Z,5.5))return;
  if(!kit)kit=build();
  var a=clock(d), near=dx*dx+dz*dz<32*32, p=function(m,c,x,y,z,scale){
    E.draw(kit[m],c,c,0,{off:[X+x,y,Z+z,scale],ao:1});
  };
  p('bench',wood,0,g,0,1);if(a.phase==='closed')return;
  var cgy=HARBOUR.groundY(X+a.crateX,Z+a.crateZ);p('tub',crateC,a.crateX,cgy+a.crateY,a.crateZ,1);
  if(a.net>.005){ // Grow from fixed leading corner, keeping the top edge of the net at spar height.
   var s=a.net;p('lattice',rope,-1.07*(1-s),g+1.155*(1-s),0,s);p('corks',floatC,-1.07*(1-s),g+1.155*(1-s),0,s);
  }
  if(near&&a.net<.997){var s=1-a.net;p('fold',rope,-1.07*a.net,g+1.10,0,s);}
  var P=function(w,x,z,yaw,pose,feet){PEOPLE.drawPerson(CRD.meshes,ward[w],[X+x,HARBOUR.groundY(X+x,Z+z),Z+z,1],yaw,pose,feet);};
  P(0,a.wx,a.wz,a.wyaw,a.pose,a.feet);if(a.guest&&near)P(1,a.gx,a.gz,a.gyaw,a.gpose,a.gfeet);
 }
 window.BAHR_BLOCK_CUE=function(d,t){return clock(d).sound;};
 return {draw:draw,at:clock};
})();

var streetRound=(function(){
 'use strict';
 var D=document,id=function(k){return D.getElementById(k);},el=id('street-panel'),go=id('street-go'),hand=id('street-handoff'),turn=id('street-turn'),guide=id('street-guide'),cue=id('street-cue'),range=id('street-range'),pin=id('street-person-pin'),exit=id('street-exit');
 var active='',mode='',saved=null,route=null,walk=[],stops=[],current=null,car=null,cruise=0,cargo=0,done=0,x=-179,z=0,dir=1,yaw=0,going=false,guided=true,look=0,ptr=null,ttl=0,msg='',sAt=0,wardrobes=[],lastRange=-999,allowed=true;
 var L=null,coverageMiss=0,lastX=-1e6,firstPosition=null;
 // Added Stroll mode: a first-person visit on the existing sampled Al-Rashid verge.
 // There is no off-route navigation or second geometry. Keep key and pointer lifetimes explicit.
 var footHold=0,footPointer=null,footKey='',tilt=0,inspected=null,priorLook=null,edge='',mBar=id('stroll-controls'),mBack=id('stroll-back'),mFwd=id('stroll-forward'),mSee=id('stroll-see'),mNote=id('stroll-note'),mName=id('stroll-name');
 function strolling(){return active&&mode==='stroll';}
 function releaseFoot(){footHold=0;footPointer=null;footKey='';if(mode==='stroll')going=false;}
 function freezeFoot(){releaseFoot();ptr=null;}
 function dismissSite(restore){
  if(restore&&priorLook){look=priorLook.look;tilt=priorLook.tilt;}
  inspected=null;priorLook=null;mNote.hidden=true;
 }
 function walkStep(dt,sign){
  var lo=walk[0].x+.1,hi=walk[walk.length-1].x-.1;
  var next=clamp(x+Math.min(.12,Math.max(0,dt))*2.1*sign,lo,hi);
  edge=next<=lo?'End of this modeled walk · go forward':next>=hi?'End of this modeled walk · go back':'';
  x=next;
  if(edge)releaseFoot();
 }
 function startFoot(sign,point,key){dismissSite(false);footHold=sign;footPointer=point;footKey=key;going=true;}
 function shortStep(sign){dismissSite(false);walkStep(.12,sign);after(0);}
 function inspectHere(){
  if(!strolling())return;
  freezeFoot();
  if(inspected){dismissSite(true);after(0);return;}
  var pbest=null,dmin=100;
  BAHR_MAP.places.forEach(function(p){
   if(!p.inside||!p.name||!p.note||['tawfeeq','ice','mosque','market','adam','roots','citystar','commodore','palestine','rotana'].indexOf(p.id)<0)return;
   var d=Math.hypot(p.x-x,p.z-z);if(d<dmin){pbest=p;dmin=d;}
  });
  if(!pbest){edge='No mapped place within 100 m here';interfaceNow();return;}
  // A mapped point is not a verdict that the building can be seen from here.
  // Keep the visitor's exact view. Give a relative bearing in the same handedness as the camera.
  inspected=pbest;
  var delta=Math.atan2(pbest.x-x,pbest.z-z)-(yaw+look), wrapped=Math.atan2(Math.sin(delta),Math.cos(delta)),
      sectors=['ahead','ahead on your left','to your left','behind on your left','behind you','behind on your right','to your right','ahead on your right'],
      bearing=sectors[(Math.round(wrapped/(Math.PI/4))+8)%8];
  label(mName,pbest.name+(pbest.ar?' · '+pbest.ar:''));
  label(id('stroll-description'),pbest.note);
  label(id('stroll-distance'),'Mapped position · '+Math.round(dmin)+' m · '+bearing);
  mNote.hidden=false;after(0);
 }
 function strollUI(){
  var line='Hold to walk · drag to look around';
  label(id('street-mode'),'ON FOOT · AL-RASHID');label(cue,line);label(range,edge||'W/S to move · A/D to look · E for a nearby place');
  label(mSee,inspected?'Back to walk':'Nearby place');
 }
 // A hold has one owner: pointer OR keyboard. A cancelled/lost pointer must
 // release the hold just like pointerup; synthetic keyboard clicks take one step.
 function footButton(button,sign){
  button.addEventListener('pointerdown',function(e){
   if(!strolling()||footKey||footPointer!==null||e.button>0)return;e.preventDefault();
   startFoot(sign,e.pointerId,'');try{button.setPointerCapture(e.pointerId);}catch(err){}
  });
  function lift(e){if(strolling()&&e.pointerId===footPointer){releaseFoot();}}
  button.addEventListener('pointerup',lift);button.addEventListener('pointercancel',lift);button.addEventListener('lostpointercapture',lift);
  button.addEventListener('click',function(e){if(strolling()&&e.detail===0)shortStep(sign);});
 }
 // Release outside the button even on browsers where setPointerCapture fails.
 function globalLift(e){if(strolling()&&footPointer!==null&&e.pointerId===footPointer)releaseFoot();}
 addEventListener('pointerup',globalLift,true);addEventListener('pointercancel',globalLift,true);
 footButton(mFwd,1);footButton(mBack,-1);mSee.addEventListener('click',inspectHere);
 function strollKeys(e,k){
  var keys=['escape',' ','arrowup','arrowdown','arrowleft','arrowright','enter','w','s','a','d','e','home'];
  if(keys.indexOf(k)<0)return;
  if((k==='enter'||k===' ')&&e.target&&e.target.tagName==='BUTTON')return;
  e.preventDefault();e.stopImmediatePropagation();
  if(k==='escape'&&!e.repeat){if(inspected){dismissSite(true);after(0);}else close(true);}
  else if(k==='e'||k==='enter'){if(!e.repeat)inspectHere();}
  else if(k==='a'||k==='arrowleft'||k==='d'||k==='arrowright'){dismissSite(false);look+=k==='a'||k==='arrowleft'?.12:-.12;}
  else if(k==='home'){dismissSite(false);look=tilt=0;}
  else if(k===' '){freezeFoot();}
  else if((k==='w'||k==='s'||k==='arrowup'||k==='arrowdown')&&!e.repeat){if(footPointer!==null)return;var sign=k==='s'||k==='arrowdown'?-1:1;if(footKey&&footHold!==sign){releaseFoot();return;}startFoot(sign,null,k);}
 }
 addEventListener('keyup',function(e){if(strolling()&&(e.key||'').toLowerCase()===footKey)releaseFoot();},true);
 addEventListener('blur',freezeFoot);addEventListener('pagehide',freezeFoot);addEventListener('orientationchange',freezeFoot);
 addEventListener('resize',function(){if(strolling())freezeFoot();});
 D.addEventListener('visibilitychange',function(){if(D.hidden)freezeFoot();});

 // Shift travel: one player-owned hatchback on the ORIGINAL traffic spline. An illustrative
 // curb delivery never moves the cartographic market. Ambient parked cars are untouchable.
 var tr=null,trStops=null,trFleet=null,trWay=null,trActor={id:'shift',kind:'hatchback',variant:3,x:0,z:0,s:0,yaw:0,speed:0,visible:true,occupies:false},
     trBar=id('shift-tr-controls'),trFwd=id('shift-tr-forward'),trBack=id('shift-tr-back'),trAct=id('shift-tr-action');
 function shiftActive(){return active==='shift'&&mode==='shift'&&!!tr;}
 function trInit(){
  init();if(trStops)return;trStops={};trWay=[];trFleet=roadTraffic.cars.concat([trActor]);
  // Fixed locations from the saved route audit. The bay sweeps and foot exits are verified
  // against parked bodies, tree trunks, existing mapped building walls and ground.
  function add(key,idx,hx,name){
   var s=route.s[idx],c=trPose(s),fx=route.x[idx],f=fromX(fx),p=fromX(hx),q={id:key,name:name,s:s,x:hx,z:p.z,bayX:c.x-4.3*Math.cos(c.yaw),bayZ:c.z+4.3*Math.sin(c.yaw),footX:fx,footZ:f.z};
   trStops[key]=q;trWay.push(q);
  }
  add('quay',102,-142,'Quay-side pull-in');add('market',275,31,'Market-side pull-in');
  trStops.bench={id:'bench',name:'Net-mending bench pavement',x:-157.5,z:fromX(-157.5).z};
 }
 function trPose(s){
  var n=route.s.length-1,lo=0,hi=n-1;while(lo<hi){var m=(lo+hi)>>1;if(route.s[m+1]<s)lo=m+1;else hi=m;}
  var i=lo,ds=route.s[i+1]-route.s[i],t=clamp((s-route.s[i])/ds,0,1),dx=route.x[i+1]-route.x[i],dz=route.z[i+1]-route.z[i];
  return {x:route.x[i]+dx*t,z:route.z[i]+dz*t,yaw:Math.atan2(dx,dz),curve:ds<.4};
 }
 function trOffset(s){
  var off=0,slope=0;for(var i=0;i<2;i++){var d=s-trWay[i].s,span=13,ad=Math.abs(d);if(ad>=span)continue;
   var u=1-ad/span;off=4.3*u*u*(3-2*u);slope=-(d<0?-1:d>0?1:0)*4.3*6*u*(1-u)/span;}
  return {v:off,k:slope};
 }
 function trPlace(){
  var a=trActor,p=trPose(a.s),o=trOffset(a.s);
  a.x=p.x-Math.cos(p.yaw)*o.v;a.z=p.z+Math.sin(p.yaw)*o.v;a.yaw=p.yaw-Math.atan(o.k);
  a.visible=!(tr&&tr.waitSpawn);a.occupies=a.visible&&!!tr&&!tr.parked&&tr.mode==='drive'; // Reserve the lane through the whole merge.
  if(!tr)return;if(tr.mode==='drive'){x=a.x;z=a.z;yaw=a.yaw;}
  else{x=tr.fx;var f=fromX(x);z=f.z;yaw=f.yaw;}
 }
 function trStopInput(){if(!tr)return;tr.hold=0;tr.key='';tr.pointer=null;tr.approach=false;trActor.speed=0;going=false;ptr=null;}
 function trSuspend(){
  if(!shiftActive())return;trStopInput();
  tr.block=false;var focused=D.activeElement;if(focused&&(focused===trBack||focused===trFwd||focused===trAct)&&focused.blur)focused.blur();
 }
 function trStart(which){
  trInit();var bay=trStops[which||'quay'];if(!bay||!Number.isFinite(bay.s))return false;
  if(shiftActive())return false;if(!open('stroll'))return false;
  active=mode='shift';D.body.classList.remove('stroll-manual');D.body.classList.add('shift-travel');mBar.hidden=true;trBar.hidden=false;
  tr={mode:'foot',fx:bay.footX,stop:bay.id,parked:true,next:bay.id==='quay'?'market':'quay',hold:0,key:'',pointer:null,approach:false,block:false};
  if(bay.id==='quay')look=-.60;trActor.s=bay.s;trActor.speed=0;window.BahrShiftTrafficActor=trActor;trPlace();after(0);trAct.focus();return true;
 }
 // Checkpoint while the travel state still exists. Clearing tr before the
 // mission's travelClosing callback would discard the last usable position.
 function trLeave(){
  if(window.BahrShiftWork&&typeof window.BahrShiftWork.travelClosing==='function')window.BahrShiftWork.travelClosing();
  trStopInput();tr=null;trActor.occupies=false;window.BahrShiftTrafficActor=null;trBar.hidden=true;D.body.classList.remove('shift-travel');
 }
 // Finish the task without starting a new walk: x/z and view remain in place.
 // travelClosing restores the roam clock; keep-walking intentionally restores
 // the just-finished shift clock instead. This order is part of the experience.
 function trContinue(){
  if(!shiftActive()||tr.mode!=='foot')return false;
  var heldClock=dayT;trLeave();
  dayT=heldClock;mode=active='stroll';dir=1;guided=false;cargo=0;current=null;goal=null;
  D.body.classList.add('stroll-manual');D.body.classList.add('bahr-finale-active');
  mBar.hidden=false;freezeFoot();after(0);mFwd.focus();return true;
 }
 function trNear(k,r){var a=trStops&&trStops[k];return !!(shiftActive()&&tr.mode==='foot'&&a&&Math.hypot(x-a.x,z-a.z)<=(Number.isFinite(r)?r:2.5));}
 function trBoard(){
  if(!shiftActive()||tr.mode!=='foot'||!tr.parked||Math.abs(tr.fx-trStops[tr.stop].footX)>4.1)return false;
  trStopInput();tr.mode='drive';look=tilt=0;trPlace();after(0);return true;
 }
 function trAlight(){
  if(!shiftActive()||tr.mode!=='drive'||!tr.parked||trActor.speed>.01)return false;
  trStopInput();tr.mode='foot';tr.fx=trStops[tr.stop].footX;look=tilt=0;trPlace();after(0);return true;
 }
 function trGap(s,behind){
  var min=L;for(var i=0;i<roadTraffic.cars.length;i++){var c=roadTraffic.cars[i];var ds=behind?fwd(c.s,s):fwd(s,c.s);if(ds<min)min=ds;}
  return min;
 }
 function trPark(){
  if(!shiftActive()||tr.mode!=='drive')return false;
  if(tr.parked)return true;var n=trStops[tr.next],d=fwd(trActor.s,n.s);if(d>23)return false;
  tr.hold=0;tr.key='';tr.pointer=null;tr.approach=true;return true;
 }
 function trNext(s){
  var a=fwd(s,trStops.quay.s),b=fwd(s,trStops.market.s);return a<b?'quay':'market';
 }
 function trStep(dt){
  if(!tr||!Number.isFinite(dt)||dt<=0||(window.BahrShiftWork&&window.BahrShiftWork.looking&&window.BahrShiftWork.looking()))return;
  // Keep control consistent at lower frame rates; discard suspended wall time.
  dt=Math.min(dt,.25);var n=Math.ceil(dt*30),h=dt/n,r=tr,a=trActor;
  if(r.mode==='foot'){r.fx=clamp(r.fx+dt*2.1*r.hold,walk[0].x+.1,walk[walk.length-1].x-.1);going=!!r.hold;trPlace();return;}
  if(r.waitSpawn){if(trGap(a.s,false)<8||trGap(a.s,true)<18){r.block=true;trPlace();return;}r.waitSpawn=false;r.block=false;}
  var crossing=roadTraffic.shiftCrossing(a);
  for(var j=0;j<n;j++){
   if(r.parked){if(r.hold!==1)break;
    if(trGap(a.s,false)<8||trGap(a.s,true)<18){r.block=true;break;}
    r.parked=false;r.stop=null;
   }
   var bay=trStops[r.next],until=fwd(a.s,bay.s),gap=trGap(a.s,false),p=trPose(a.s);
   // Tight bend caps plus a comfortable approach; the two tiny sampled curb pockets
   // are the only places a driver may get out. A quick brake never jumps to a bay.
   var limit=p.curve?2.2:6.5,target=r.hold===1?limit:r.approach?Math.min(3.0,limit):0;
   target=Math.min(target,Math.sqrt(5.8*until),Math.max(0,(gap-6.85)/1.35),Math.max(0,(crossing-4.0)/1.4));if(until<.5&&gap>8&&crossing>4.5&&(r.hold===1||r.approach))target=Math.max(.32,target);
   r.block=(r.hold===1||r.approach)&&(gap<8||crossing<4.5)&&until>1;
   a.speed=clamp(target,a.speed-(r.hold<0?6:3.6)*h,a.speed+1.65*h);
   var adv=Math.min(a.speed*h,Math.max(0,gap-6.55),Math.max(0,crossing-3.3),until);crossing-=adv;
   if(adv>0){a.s=(a.s+adv)%L;}
   if(until<.035&&r.hold>=0&&(r.hold===1||r.approach||a.speed>.05)){
    a.s=bay.s;trStopInput();r.parked=true;r.stop=bay.id;r.next=bay.id==='quay'?'market':'quay';r.block=false;break;
   }
  }
  going=a.speed>.03;trPlace();
 }
 function trCamera(){
  var w0=window.BahrShiftWork;
  if(w0&&w0.looking&&w0.looking()){
    // Optional sea-facing view of the same coast; no route camera or world data changes.
    goal=null;cam.tx=15;cam.ty=9;cam.tz=145;cam.yaw=2.3;cam.pitch=.25;cam.r=Hh>W?180:155;return;
  }
  var f=tr.mode==='foot',g=yaw+look;
  if(f){var R=2.45,cp=Math.cos(tilt);cam.r=R;cam.yaw=g+Math.PI;cam.pitch=tilt;cam.tx=x+R*cp*Math.sin(g);cam.tz=z+R*cp*Math.cos(g);cam.ty=HARBOUR.groundY(x,z)+1.67-R*Math.sin(tilt);}
  else{cam.r=7;cam.yaw=g+Math.PI;cam.pitch=clamp(.20+tilt*.40,.105,.46);cam.tx=x+1.6*Math.sin(yaw);cam.tz=z+1.6*Math.cos(yaw);cam.ty=HARBOUR.groundY(x,z)+1.05;}
 }
 function trUI(){
  var f=tr.mode==='foot',b=trStops[tr.stop],n=trStops[tr.next],remaining=f?0:Math.ceil(fwd(trActor.s,n.s)),nearCar=f&&b&&Math.abs(tr.fx-b.footX)<=4.1;
  label(id('street-mode'),f?'ON FOOT · AL-RASHID':'HATCHBACK · AL-RASHID');
  label(trBack,f?'Walk back':'Brake');label(trFwd,f?'Walk forward':'Drive');label(trAct,f?'Get in':tr.parked?'Get out':'Pull in');
  trAct.disabled=f?!nearCar:!tr.parked&&remaining>23;
  label(cue,f?'':tr.parked?b.name+' · parked':tr.block?'Waiting for traffic':(tr.approach?'Pulling in · ':'')+n.name+' · '+remaining+' m');
  label(range,f?(nearCar?'Beside your hatchback · drag to look':Math.round(Math.abs(tr.fx-b.footX))+' m to your parked hatchback'):(tr.parked?'Hold Drive to pull out':Math.round(trActor.speed*3.6)+' km/h · release to slow'));
 }
 function trStatus(){
  if(!shiftActive())return {active:false};
  return {active:true,mode:tr.mode,stop:tr.stop,parked:tr.parked,x:x,z:z,footX:tr.fx,carX:trActor.x,carZ:trActor.z,carS:trActor.s,carYaw:trActor.yaw,carVisible:trActor.visible,speed:trActor.speed,look:Math.atan2(Math.sin(look),Math.cos(look)),tilt:tilt,next:tr.next};
 }
 // Validate before acquiring camera/travel ownership. Restoring never resumes
 // held input or velocity, and an occupied traffic slot waits before rejoining.
 function trRestore(v){
  if(!v||typeof v!=='object'||(v.mode!=='drive'&&v.mode!=='foot')||!Number.isFinite(v.carS)||!Number.isFinite(v.footX))return false;
  trInit();if(v.carS<0||v.carS>=L||v.footX<walk[0].x-1||v.footX>walk[walk.length-1].x+1)return false;
  if(typeof v.parked!=='boolean'||(v.parked&&v.stop!=='quay'&&v.stop!=='market')||(!v.parked&&(v.mode==='foot'||v.stop!=null)))return false;
  if(shiftActive()||!trStart(v.stop||'quay'))return false;
  trStopInput();tr.mode=v.mode;tr.fx=clamp(v.footX,walk[0].x+.1,walk[walk.length-1].x-.1);tr.parked=v.parked;tr.stop=v.parked?v.stop:null;
  trActor.s=tr.parked?trStops[tr.stop].s:v.carS;tr.next=tr.parked?(tr.stop==='quay'?'market':'quay'):trNext(trActor.s);
  // Ambient traffic starts from a different clock after a load. Wait off the traffic
  // mesh, not *inside* an existing car, until the remembered position is clear.
  tr.waitSpawn=!tr.parked&&(trGap(trActor.s,false)<8||trGap(trActor.s,true)<18);
  look=Number.isFinite(v.look)?Math.atan2(Math.sin(v.look),Math.cos(v.look)):0;tilt=Number.isFinite(v.tilt)?clamp(v.tilt,-.78,.62):0;
  trPlace();after(0);return true;
 }
 // Pointer capture is best-effort on older tablets. Global up/cancel listeners
 // are the fallback; key ownership prevents a second simultaneous input hold.
 function trPointer(button,sign){
  button.addEventListener('pointerdown',function(e){if(!shiftActive()||tr.pointer!==null||tr.key||e.button>0)return;e.preventDefault();tr.pointer=e.pointerId;tr.hold=sign;tr.approach=false;try{button.setPointerCapture(e.pointerId);}catch(_){}});
  function up(e){if(shiftActive()&&tr.pointer===e.pointerId){tr.pointer=null;tr.hold=0;}}
  ['pointerup','pointercancel','lostpointercapture'].forEach(function(k){button.addEventListener(k,up);});addEventListener('pointerup',up,true);addEventListener('pointercancel',up,true);
  button.addEventListener('click',function(e){if(!shiftActive()||e.detail!==0||tr.hold)return;tr.hold=sign;trStep(.23);tr.hold=0;after(0);});
 }
 function trAction(){if(!shiftActive())return;if(tr.mode==='foot')trBoard();else if(tr.parked)trAlight();else trPark();}
 // Native button Enter/Space stays native; gameplay keys only consume events
 // after that exception. The evening lookout owns the view until Escape/return.
 function trKeys(e,k){
  if(window.BahrShiftWork&&window.BahrShiftWork.looking&&window.BahrShiftWork.looking()&&k!=='escape')return;
  if((k==='enter'||k===' ')&&e.target&&e.target.tagName==='BUTTON')return;
  if(['w','s','arrowup','arrowdown','a','d','arrowleft','arrowright',' ','e','escape','home'].indexOf(k)<0)return;e.preventDefault();e.stopImmediatePropagation();
  if(k==='a'||k==='arrowleft'||k==='d'||k==='arrowright'){look+=(k==='a'||k==='arrowleft')?.12:-.12;return;}
  if(e.repeat)return;if(k==='escape'){close(true);return;}if(k==='e'){trAction();return;}if(k==='home'){look=tilt=0;return;}if(k===' '){trStopInput();return;}
  if(tr.pointer!==null)return;var u=(k==='w'||k==='arrowup')?1:-1;if(tr.key&&u!==tr.hold){trStopInput();return;}tr.key=k;tr.hold=u;tr.approach=false;
 }
 trPointer(trFwd,1);trPointer(trBack,-1);trAct.addEventListener('click',trAction);
 addEventListener('keyup',function(e){if(shiftActive()&&(e.key||'').toLowerCase()===tr.key){tr.key='';tr.hold=0;}},true);
 ['blur','pagehide','orientationchange','resize'].forEach(function(k){addEventListener(k,trSuspend);});
 D.addEventListener('visibilitychange',function(){if(D.hidden)trSuspend();});
 window.BahrShiftTravel={mode:function(){return shiftActive()?tr.mode:null;},start:trStart,enter:trStart,board:trBoard,park:trPark,alight:trAlight,close:function(){if(!shiftActive())return false;close(true);return true;},continueOnFoot:trContinue,state:trStatus,near:trNear,restore:trRestore,stops:function(){trInit();var dst={};for(var k in trStops)dst[k]=Object.assign({},trStops[k]);return dst;}};

 function init(){
  if(route)return;
  route=TRAFFIC_SIM.routeForAudit();L=route.s[route.s.length-1];
  var probe=HISTORIC_PORT.life._covered,parked=HISTORIC_PORT.life._parked||[];
  // Candidate verge points have to be outside building footprints. Prefer the pavement behind the parked row.
  // Do once on entry, never every frame. Store the sampled path, not a second copy of the map.
  var prev=7.4;
  for(var i=1;i<route.x.length-1&&route.x[i]>=route.x[i-1]-.001;i++){
   if(route.x[i]<-185||route.x[i]>255)continue;
   var dx=route.x[i+1]-route.x[i-1],dz=route.z[i+1]-route.z[i-1],h=Math.hypot(dx,dz),nx=-dz/h,nz=dx/h,best=1e9,k0=null;
   for(var j=0;j<24;j++){var k=5.7+.35*j,xx=route.x[i]+k*nx,zz=route.z[i]+k*nz;
    var score=Math.abs(k-7.55)+Math.abs(k-prev)*2.7,unsafe=0;
    if(probe(xx,zz)||probe(xx-.5,zz)||probe(xx+.5,zz)||probe(xx,zz-.36)||probe(xx,zz+.36)||HARBOUR.groundY(xx,zz)<.3)unsafe+=1000;
    for(var p=0;p<parked.length;p++){var v=parked[p],xx0=Math.abs(v[0]-xx);if(xx0<3&&Math.hypot(xx0,v[1]-zz)<2.63)unsafe+=70;}
    if(score+unsafe<best){best=score+unsafe;k0=[xx,zz,k];}
   }
   if(best>=1000)coverageMiss++;prev=k0[2];walk.push({x:k0[0],z:k0[1],laneX:route.x[i],s:route.s[i]});
  }
  var names=[['tawfeeq','Net mender','a spool of net twine','مصلّح الشباك'],['ice','Ice seller','a wrapped lunch','بائع الثلج'],['mosque','Neighbour','a small bag of bread','الجارة'],['market','Fish seller','a parcel of tea','بائع السمك'],['adam','Café cook','a clean apron','طباخ المقهى'],['roots','Kitchen helper','a tin of coffee','مساعد المطبخ'],['rotana','Florist','a bundle of ribbon','بائع الزهور'],['citystar','Neighbour','a borrowed book','الجار']];
  names.forEach(function(a,i){var site=BAHR_MAP.places.find(function(p){return p.id===a[0];});if(!site)return;
   var h=walk.reduce(function(best,q){return Math.abs(q.laneX-site.x)<Math.abs(best.laneX-site.x)?q:best;},walk[0]);
   var ss=[h.s,route.s[nearest(h.laneX,1)]];
   stops.push({x:h.x,z:h.z,s:ss,streetName:site.name,person:a[1],parcel:a[2],ar:a[3],idx:i});
   var w=PEOPLE.outfit(M.rng(770001+i*953),i%3===0?0:1);w.kind=i%3===0?0:1;wardrobes[i]=w;
  });
 }
 function nearest(X,back){var best=Infinity,at=0;for(var i=1;i<route.x.length-1;i++){var d=route.x[i+1]-route.x[i-1];if(back?d>=0:d<=0)continue;var n=Math.abs(X-route.x[i]);if(n<best){best=n;at=i;}}return at;}
 function fromX(X){var lo=0,hi=walk.length-1;while(lo<hi){var m=(lo+hi)>>1;if(walk[m].x<X)lo=m+1;else hi=m;}var i=Math.max(1,lo),a=walk[i-1],b=walk[i],d=Math.max(.01,b.x-a.x),u=clamp((X-a.x)/d,0,1);return {z:a.z+u*(b.z-a.z),yaw:Math.atan2(d,b.z-a.z)};}
 function fwd(s,t){return (t-s+L)%L;}
 function choose(exclude){var best=Infinity,res=null;for(var i=0;i<stops.length;i++){var q=stops[i];if(q===exclude)continue;
   if(mode==='drive'){for(var k=0;k<2;k++){var dist=fwd(car.s,q.s[k]);if(dist>12&&dist<best){res=q;best=dist;sAt=q.s[k];}}}
   else{var dist=(q.x-x)*dir;if(dist>5&&dist<best){best=dist;res=q;}}
  }if(!res&&mode==='walk'){dir*=-1;return choose(exclude);}return res;}
 function remaining(){if(!current)return 0;if(mode==='walk')return Math.abs(current.x-x);var d=fwd(car.s,sAt);return d>L-3?0:d;}
 function snapshot(){return {active:!!active,mode:mode,loaded:cargo,completed:done,going:going,guided:guided,distance:Math.round(remaining()),x:x,z:z,car:car&&car.id,target:current&&current.streetName,vergeMiss:coverageMiss,manual:mode==='stroll',inspecting:inspected&&inspected.id,tilt:tilt};}
 function label(n,t){if(n.textContent!==t)n.textContent=t;}
 function interfaceNow(){if(!active)return;if(shiftActive()){trUI();return;}if(strolling()){range.classList.toggle('st-edge',!!edge);strollUI();return;}var dist=remaining(),ready=guided&&current&&dist<=3.3&&(mode==='walk'||car.speed<.86);
  label(id('street-mode'),(mode==='drive'?'DRIVING':'ON FOOT')+'  ·  AL-RASHID');go.setAttribute('aria-pressed',String(going));label(go,going?'Pause':mode==='walk'?'Walk':'Drive');
  hand.hidden=!guided||!current;hand.disabled=!ready;turn.hidden=mode!=='walk';label(guide,guided?'Explore':done>=3?'New round':'Deliveries');
  var line=guided&&current?'For the '+current.person.toLowerCase()+': '+current.parcel:done>=3?'Round complete · three parcels delivered':'Explore the street at your own pace';label(cue,line);
  var detail=ttl>0?msg:guided&&current?(ready?'At the curb · tap Hand over':(Math.ceil(dist)+' m · '+(mode==='walk'&&(current.x-x)*dir<0?'turn round · ':'' )+'near '+current.streetName)):'Assisted route · drag the view to look around';
  label(range,detail);label(hand,'Hand over');}
 function open(which){
  if(active||aq||dive||diving||follow||TOUR.grand.on||HAUL.anim||D.body.classList.contains('qm-working')||D.body.classList.contains('photo'))return false;
  init();mode=which;active=which;releaseFoot();tilt=0;edge='';dismissSite(false);var manual=strolling();mBar.hidden=!manual;id('street-guided-controls').hidden=!!manual;D.body.classList.toggle('stroll-manual',!!manual);saved={cam:Object.assign({},cam),goal:goal&&Object.assign({},goal)};goal=null;down=pinch=null;look=0;dir=1;going=false;guided=true;done=0;cargo=1;ttl=0;
  if(mode==='drive'){
   var best=Infinity;roadTraffic.cars.forEach(function(c){if(c.kind!=='hatchback')return;var d=Math.abs(c.x+179)+(Math.sin(c.yaw)<.1?600:0);if(d<best){best=d;car=c;}});
   if(!car){active='';return false;}cruise=car.cruise;car.cruise=0;x=car.x;z=car.z;yaw=car.yaw;
  }else{x=Math.max(walk[0].x+2,Math.min(walk[walk.length-1].x-2,-180));var p=fromX(x);z=p.z;yaw=p.yaw;}
  if(manual){guided=false;cargo=0;current=null;}else current=choose(null);title.classList.add('gone');togglePlaces(false);plaque(null);D.body.classList.add('street-run');el.hidden=false;idleT=0;
  after(1);interfaceNow();(manual?mFwd:go).focus();return true;
 }
 function close(restore){if(!active)return;if(shiftActive())trLeave();if(car){car.cruise=cruise;car=null;}freezeFoot();dismissSite(false);D.body.classList.remove('stroll-manual');D.body.classList.remove('bahr-finale-active');id('finale-way-pin').hidden=true;active='';ptr=null;going=false;current=null;pin.hidden=true;el.hidden=true;D.body.classList.remove('street-run');idleT=0;
  if(restore&&saved){Object.assign(cam,saved.cam);goal=saved.goal;}saved=null;if(restore)placesToggle.focus();}
 function before(dt){if(!active)return;if(aq||dive||diving||follow||TOUR.grand.on||HAUL.anim||!placePanel.hidden||D.body.classList.contains('qm-working')){close(false);return;}
  if(shiftActive()){trStep(dt);return;}
  if(strolling()){if(footHold)walkStep(dt,footHold);return;}
  if(ttl>0)ttl=Math.max(0,ttl-dt);
  if(mode==='drive'){var d=remaining(),stop=guided&&current;car.cruise=going?(stop?Math.min(cruise,Math.sqrt(3.4*Math.max(0,d-1.25))):cruise):0;
   if(going&&stop&&d<2.7&&car.speed<.82){going=false;car.cruise=0;}
  }else if(going){var step=dt*2.1,lo=walk[0].x+.1,hi=walk[walk.length-1].x-.1,xt=clamp(x+step*dir,lo,hi);
   if(guided&&current&&Math.abs(current.x-x)<=Math.max(1.25,step)){going=false;}else{x=xt;if(x<=lo||x>=hi)going=false;}
  }
 }
 function after(dt){if(!active)return;idleT=0;if(shiftActive()){trCamera();trUI();return;}var baseY,p;if(mode==='drive'){x=car.x;z=car.z;yaw=car.yaw;}
  else{p=fromX(x);z=p.z;yaw=p.yaw+(dir<0?Math.PI:0);}
  if(strolling()){
   // Set the actual eye on the verified pavement; orbitEye inverts this expression exactly.
   var gaze=yaw+look,r0=2.45,cp=Math.cos(tilt);
   cam.r=r0;cam.yaw=gaze+Math.PI;cam.pitch=tilt;cam.tx=x+r0*cp*Math.sin(gaze);cam.tz=z+r0*cp*Math.cos(gaze);
   cam.ty=HARBOUR.groundY(x,z)+1.67-r0*Math.sin(tilt);interfaceNow();return;
  }
  var drive=mode==='drive',ang=yaw+look,r=drive?9.15:2.45,adv=drive?2.65:2.1;
  var tx=x+Math.sin(ang)*adv,tz=z+Math.cos(ang)*adv;
  cam.tx=tx;cam.tz=tz;cam.ty=HARBOUR.groundY(x,z)+(drive?1.16:1.60);cam.yaw=ang+Math.PI;cam.r=r;cam.pitch=drive?.22:.005;
  interfaceNow();
 }
 function handoff(){if(!active||!guided||!current||remaining()>3.3||(car&&car.speed>=.86))return;
  var old=current;done++;going=false;ttl=3;msg='Delivered to the '+old.person.toLowerCase()+' · '+done+' / 3';
  if(done>=3){guided=false;cargo=0;current=null;}else{current=choose(old);cargo=1;if(mode==='walk')dir=current.x>=x?1:-1;}
  interfaceNow();}
 function toggleGo(){if(!active)return;going=!going;ttl=0;interfaceNow();}
 function toggleGuide(){if(!active)return;guided=!guided;going=false;
  if(guided){if(done>=3)done=0;cargo=1;current=choose(null);}else{current=null;cargo=0;}ttl=0;interfaceNow();}
 function finaleMark(){
  var badge=id('finale-way-pin'), w=window.BahrShiftWork, st=w&&w.state();
  if(!st||!st.active||st.complete){badge.hidden=true;return;}
  var f=tr.mode==='foot',q=st.goal, name='', ht=1.8;
  if(f){
   var dest=q&&scenePoint();if(!dest){badge.hidden=true;return;}
   var ready=trNear(st.leg,2.8);
   if(st.phase===1||st.phase===3) {
    var d=window.BahrShiftLife.state(), closed=d&&d.phase==='closed';
    if(d&&Number.isFinite(d.actorX)&&Number.isFinite(d.actorZ)&&!closed) dest={x:d.actorX,z:d.actorZ};else ht=1.08;
   } else ht=1.08;
   q=dest;
   name=st.leg==='market'?'Market trolley':st.leg==='bench'?'Net bench':'Dispatch rack';
  }else{
   var ready=tr.parked, bay=trStops[tr.parked?tr.stop:tr.next];
   if(!ready&&fwd(trActor.s,bay.s)>42){badge.hidden=true;return;}
   q={x:bay.bayX,z:bay.bayZ};
   name=ready?'Get out here':bay.id==='market'?'Market pull-in':'Dispatch pull-in';ht=1.3;
  }
  if(Math.hypot(q.x-x,q.z-z)>(f?23:51)){badge.hidden=true;return;}
  var p=E.m4MulVec(E.m4Mul(proj,view),[q.x,HARBOUR.groundY(q.x,q.z)+ht,q.z]);
  var sx=p[0]/p[3], sy=p[1]/p[3];
  if(p[3]<=0||Math.abs(sx)>.83||sy<-.49||sy>.81){badge.hidden=true;return;}
  badge.hidden=false;label(badge,name);badge.classList.toggle('is-ready',ready);
  badge.style.left=((sx+1)*W*.5).toFixed(0)+'px';badge.style.top=((1-sy)*Hh*.5).toFixed(0)+'px';
  function scenePoint(){var d=window.BahrShiftLife&&window.BahrShiftLife.state();return d&&Number.isFinite(d.propX)?{x:d.propX,z:d.propZ}:q;}
 }
 function mark(){if(shiftActive()){pin.hidden=true;finaleMark();return;}if(!active||!guided||!current){pin.hidden=true;return;}var q=current;var vec=E.m4MulVec(E.m4Mul(proj,view),[q.x,HARBOUR.groundY(q.x,q.z)+2.4,q.z]);
  var sx=vec[0]/vec[3],sy=vec[1]/vec[3];if(vec[3]<=0||Math.abs(sx)>.93||Math.abs(sy)>.92||Math.hypot(q.x-x,q.z-z)>75){pin.hidden=true;return;}pin.hidden=false;pin.style.left=((sx+1)*W*.5).toFixed(0)+'px';pin.style.top=((1-sy)*Hh*.5).toFixed(0)+'px';}
 function draw(eye,fr){if(!guided||!current)return;var q=current,y=HARBOUR.groundY(q.x,q.z);
  if(Math.hypot(eye[0]-q.x,eye[2]-q.z)>52||!E.sphereIn(fr,q.x,y+1,q.z,2))return;
  PEOPLE.drawPerson(CRD.meshes,wardrobes[q.idx],[q.x,y,q.z,1],Math.atan2(x-q.x,z-q.z),Math.hypot(q.x-x,q.z-z)<12?'wave':'hold',null);}
 id('street-stroll').addEventListener('click',function(){open('stroll');});
 id('street-walk').addEventListener('click',function(){open('walk');});id('street-drive').addEventListener('click',function(){open('drive');});exit.addEventListener('click',function(){close(true);});go.addEventListener('click',toggleGo);hand.addEventListener('click',handoff);guide.addEventListener('click',toggleGuide);
 turn.addEventListener('click',function(){dir=-dir;look=0;going=false;ttl=0;interfaceNow();});
 canvas.addEventListener('pointerdown',function(e){if(active&&!ptr&&!(window.BahrShiftWork&&window.BahrShiftWork.looking&&window.BahrShiftWork.looking())){ptr={id:e.pointerId,x:e.clientX,y:e.clientY};try{canvas.setPointerCapture(e.pointerId);}catch(e){}}});
 canvas.addEventListener('pointermove',function(e){if(!active||!ptr||ptr.id!==e.pointerId)return;if(strolling()||shiftActive()){if(inspected)dismissSite(false);look-=(e.clientX-ptr.x)*4.5/Math.max(1,W);tilt=clamp(tilt-(e.clientY-ptr.y)*1.55/Math.max(1,Hh),-.78,.62);ptr.y=e.clientY;}else look=clamp(look-(e.clientX-ptr.x)*3/Math.max(1,W),-1.25,1.25);ptr.x=e.clientX;});
 function release(e){if(ptr&&ptr.id===e.pointerId)ptr=null;}canvas.addEventListener('pointerup',release);canvas.addEventListener('pointercancel',release);canvas.addEventListener('lostpointercapture',release);
 addEventListener('blur',function(){if(active){going=false;ptr=null;}});
 addEventListener('keydown',function(e){if(!active||e.altKey||e.ctrlKey||e.metaKey)return;
  var k=(e.key||'').toLowerCase();if(shiftActive()){trKeys(e,k);return;}if(strolling()){strollKeys(e,k);return;}if(['escape',' ','arrowup','arrowdown','arrowleft','arrowright','enter','w','s','a','d','e'].indexOf(k)<0)return;
  if(k==='enter'&&(e.target&&e.target.tagName==='BUTTON'))return;e.preventDefault();e.stopImmediatePropagation();if(e.repeat)return;
  if(k==='escape')close(true);else if(k==='e'||k==='enter')handoff();else if(k==='arrowleft'||k==='a')look=clamp(look+.42,-1.25,1.25);else if(k==='arrowright'||k==='d')look=clamp(look-.42,-1.25,1.25);
  else if(k==='arrowdown'||k==='s'){going=false;}else toggleGo();},true);
 // A keyboard shortcut can select other activities even while their HUD buttons are hidden.
 // Release the driver first so other activities retain sole ownership of the camera.
 addEventListener('keydown',function(e){if(active&&!e.altKey&&!e.ctrlKey&&!e.metaKey&&!e.repeat&&!e.defaultPrevented&&/^[gh]$/i.test(e.key||''))close(true);},true);
 D.addEventListener('visibilitychange',function(){if(D.hidden&&active){going=false;ptr=null;if(car)car.cruise=0;}});
 return {travelCars:function(){return shiftActive()?trFleet:roadTraffic.cars;},active:function(){return !!active;},footAudio:function(w){w.footHere=!!active&&(mode==='walk'||mode==='stroll'||(shiftActive()&&tr.mode==='foot'));w.footX=x;w.footZ=z;},before:before,after:after,info:snapshot,pin:mark,draw:draw};
})();

function focusPlace(p) {
  if (!p || !p.inside || aq) return;
  ride(false);
  if (dive) setDive(false);
  plaque(null);
  var gy = Math.max(0, HARBOUR.groundY(p.x,p.z));
  var height = {mosque:13,deira:7,lighthouse:8,baqa:4,market:4}[p.id] || 6;
  var pose = p.id==='commodore' ? Object.assign({},HISTORIC_PORT.detail.commodoreView)
    : {tx:p.x,ty:gy+height,tz:p.z,yaw:2.48,pitch:.38,r:coarse?89:68};
  if (p.id==='adam' && HISTORIC_PORT.detail.adamHarbourView) { pose=Object.assign({},HISTORIC_PORT.detail.adamHarbourView); if(W < Hh)pose={tx:129,ty:22,tz:276,yaw:-1.76,pitch:.50,r:60}; }
  if (p.id==='roots' && HISTORIC_PORT.detail.rootsView) { pose=Object.assign({},HISTORIC_PORT.detail.rootsView); if(W<Hh)pose={tx:191.3,ty:6.86,tz:247.5,yaw:2.68,pitch:.04,r:31}; }
  if (p.id==='palestine') pose={tx:252,ty:HARBOUR.groundY(252,244)+19,tz:245,yaw:-2.77,pitch:.18,r:W<Hh?68:54};
  if (p.id==='citystar') pose={tx:246,ty:HARBOUR.groundY(246,325)+14,tz:325,yaw:-2.95,pitch:.24,r:W<Hh?56:42};
  if (p.id==='mosque') pose={tx:-114.81,ty:15.48,tz:292.5,yaw:2.723,pitch:W<Hh ? .083 : -.029,r:W<Hh?55:48};
  if (p.id==='commodore' && coarse) pose.r=56;
  if (p.id==='lighthouse') { pose.pitch=.18; pose.r=coarse?59:43; }
  moveCamera(pose);
}
function positionPlacePin() {
  var p = selectedPlace;
  if (placePanel.hidden || !p || !p.inside || dive) { if(!placePin.hidden)placePin.hidden=true; return; }
  var height = {mosque:30,deira:12,lighthouse:17,baqa:8,market:8}[p.id] || 13;
  var anchor = p.id==='commodore' ? HISTORIC_PORT.detail.commodorePin
    : [p.x,Math.max(0,HARBOUR.groundY(p.x,p.z))+height,p.z];
  var v = E.m4MulVec(E.m4Mul(proj,view),anchor);
  var x = v[0]/v[3], y = v[1]/v[3];
  if (v[3] <= 0 || Math.abs(v[2]/v[3]) > 1 || Math.abs(x) > .95 || y < -.94 || y > 1.14) { if(!placePin.hidden)placePin.hidden=true; return; }
  if(placePin.hidden)placePin.hidden=false;
  var newLeft = ((x+1)*W*.5).toFixed(1)+'px';
  var newTop = Math.max(45,(1-y)*Hh*.5).toFixed(1)+'px';
  if(placePin.style.left!==newLeft)placePin.style.left=newLeft;
  if(placePin.style.top!==newTop)placePin.style.top=newTop;
}

// ---------- shadows ----------
var sm = null, lightVP = null, shadowT = 99, castDir = [0, 1, 0];
try { sm = E.shadowInit(coarse ? 1024 : 2048); if (!sm.ok) sm = null; } catch (e) { sm = null; }
// the town and the boats seen upside down in the water: drawn mirrored under y = 0 into a half-size picture the fine sea reads
var MIRY = new Float32Array([1,0,0,0, 0,-1,0,0, 0,0,1,0, 0,0,0,1]);
var seaPassStats={checks:0,skipped:0,drawn:0}, lastSeaTile=0;
function seaMayDraw(o,P) {
  if(!o || !P || !o.tiles || !o.bb || !o.tiles.length) return true;
  if(!E.boxIn(P,o.bb)) return false;
  var tiles=o.tiles;
  if(lastSeaTile<tiles.length && E.boxIn(P,tiles[lastSeaTile].b)) return true;
  for(var j=0;j<tiles.length;j++) if(j!==lastSeaTile && E.boxIn(P,tiles[j].b)){lastSeaTile=j;return true;}
  return false;
}
function reflectPass(view, boats) {
  seaPassStats.checks++;
  if(!seaMayDraw(G.seaHQ || G.sea,E.cullP)){seaPassStats.skipped++;return false;}

  var r = E.reflInit(Math.max(64, canvas.width >> 1), Math.max(64, canvas.height >> 1));
  if (!r.ok) return false;
  seaPassStats.drawn++;
  gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, null); gl.activeTexture(gl.TEXTURE0);
  gl.bindFramebuffer(gl.FRAMEBUFFER, r.fb); gl.viewport(0, 0, r.w, r.h);
  gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  var sg = E.setG, mainCull = E.cullP, mview = E.m4Mul(view, MIRY); sg('uView', 'm4', mview); sg('uClipY', '1f', -0.05);
  E.setCull(E.frustum(E.m4Mul(proj, mview)));
  drawHistoric(true,true);
  boats.forEach(function (bo) {
    var t = G.boats[bo.kind], o = { off:[bo.x, bo.heave, bo.z, 1], yaw:bo.yaw, seed:bo.seed + (bo.sty || 0) * 100, pheno:[bo.roll, 0, bo.pitch, 0] };
    o.kind = 0; E.draw(t.hull, bo.col, bo.stripe, 18, o); o.seed = bo.seed;
    o.kind = 1; E.draw(t.paint, bo.cabin, bo.cabin, 18, o);
    o.kind = 2; E.draw(t.wood, [0.5, 0.4, 0.3], [0.6, 0.5, 0.4], 18, o); if (t.steel) { o.kind = 1; E.draw(t.steel, [0.13, 0.33, 0.62], [0.13, 0.33, 0.62], 18, o); o.kind = 2; }
  });
  G.moored.forEach(function (g) { E.draw(g.hull, g.col, g.stripe, 18, { kind:0, pheno:[0, 0, 0, 0], seed:3.1 + g.style * 100 }); });
  sg('uView', 'm4', view); sg('uClipY', '1f', -1e6); E.setCull(mainCull);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, canvas.width, canvas.height);
  return true;
}
// the shadows follow the camera: a square of ground centred a little ahead of where it looks, sized to the zoom,
// so the whole town (it runs a kilometre inland) casts them, finer close to. Sizes come in steps and the corner
// snaps to whole texels, so the edges hold still as the square moves
var SHB = { x:0, z:0, h:0, want:null };
function shadowWant() {
  var fx = cam.tx - eye[0], fz = cam.tz - eye[2], fl = Math.hypot(fx, fz);
  if (fl < 1) { fx = 0; fz = 1; fl = 1; }
  var hw = Math.min(700, Math.max(130, cam.r * 1.7 + 80));
  var h = 150 * Math.pow(1.15, Math.ceil(Math.log(hw / 150) / Math.log(1.15)));
  return { x:cam.tx + fx / fl * h * 0.4, z:cam.tz + fz / fl * h * 0.4, h:h };
}
function castShadows(L) {
  var W = SHB.want || shadowWant(); SHB.x = W.x; SHB.z = W.z; SHB.h = W.h; SHB.want = null;
  var c = [0, 8, 0], e = [c[0] + L[0] * 300, c[1] + L[1] * 300, c[2] + L[2] * 300];
  var lv = E.m4LookAt(e, c, [0, 1, 0]), mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
  [-1, 1].forEach(function (sx) { [-6, 70].forEach(function (y) { [-1, 1].forEach(function (sz) {
    var v = E.m4MulVec(lv, [W.x + sx * W.h, y, W.z + sz * W.h]); for (var i = 0; i < 3; i++) { if (v[i] < mn[i]) mn[i] = v[i]; if (v[i] > mx[i]) mx[i] = v[i]; }
  }); }); });
  // across the light the square is 2.9 half-sizes wide (the ground runs longer along it at a low sun); one texel in
  // metres is fixed for each size, and the corner is laid on that grid
  var tx = W.h * 2.9 / sm.size, cl = E.m4MulVec(lv, [W.x, 8, W.z]);
  for (var a = 0; a < 2; a++) { mn[a] = Math.floor((cl[a] - W.h * 1.45) / tx) * tx; mx[a] = mn[a] + tx * sm.size; }
  var lp = E.m4Ortho(mn[0], mx[0], mn[1], mx[1], -mx[2] - 4, -mn[2] + 4);
  lightVP = E.m4Mul(lp, lv);
  var LF = E.frustum(lightVP); E.setCull(LF);   // casters outside the shadow box would be clipped anyway: the tiled site skips them
  E.shadowBegin(lv, lp);
  Object.keys(G.site).filter(function (key) { return /^(wall|roof|rubble|lights|beacon|slab|adobe|limestone|goldDome|cedar|canopy|hotel(Ochre|Cream|Roof)|mosque|plinth|domeSilver|mosaic|kiosk|awnWhite|deira|canvas|boothOchre|gardenFoliage)/.test(key); })
    .forEach(function (key) { E.draw(G.site[key], [0, 0, 0]); });
  [G.life.shed, G.life.roof].forEach(function (mesh) { E.draw(mesh, [0, 0, 0]); });
  WD.boats.forEach(function (bo) { if (!E.sphereIn(LF, bo.x, 1, bo.z, 16)) return; var t = G.boats[bo.kind]; [t.hull, t.paint, t.wood].forEach(function (o) { E.draw(o, [0, 0, 0], null, 0, { off:[bo.x, bo.y0 || 0, bo.z, 1], yaw:bo.yaw }); }); });
  G.moored.forEach(function (g) { E.draw(g.hull, [0, 0, 0]); });
  G.palmsLo.forEach(function (p, i) { var I = G.palmInst[i]; E.drawInstTiles(p.stem, I.buf, I.tiles, I.n, [0, 0, 0], null, 0); E.drawInstTiles(p.leaves, I.buf, I.tiles, I.n, [0, 0, 0], null, 0); });
  TREES.shadow(TRS, eye); CORNICHE.shadow(eye); STREETS.shadow(eye); STREETLIFE.shadow(eye);
  E.shadowEnd(); E.setCull(null);
  shadowT = 0; castDir = L.slice();
}

// ---------- meeting the sea's life, and the aquarium it fills ----------
var toastEl = document.getElementById('toast'), toastT = 0, toastQ = [];
function showMet(id) {
  var l = AQUARIUM.byId[id]; if (!l) return;
  toastQ.push(l);
}
function meetNear() {
  var e = eye; if (TOUR.grand.on) return;
  if (e[1] < 0) {
    meetInstances(GF, e, 12);
    meetInstances(GB, e, 11);
  }
  CRW.list.forEach(function (c) { var d = Math.hypot(c.x - e[0], c.y - e[1], c.z - e[2]); if ((e[1] < 0 && d < 11) || (c.k === 'dolphin' && c.y > -0.4 && d < 45) || (c.breath > 0.5 && d < 30)) if (AQUARIUM.meet(c.k)) showMet(c.k); });
}
function meetInstances(groups, eye, reach) {
  var reach2 = reach * reach;
  for (var id in groups) {
    if (AQUARIUM.met[id] || !AQUARIUM.byId[id]) continue;
    var group = groups[id], data = group.data;
    for (var i = 0; i < group.n * 8; i += 8) {
      var x = data[i] - eye[0], y = data[i + 1] - eye[1], z = data[i + 2] - eye[2];
      if (x*x + y*y + z*z >= reach2) continue;
      if (AQUARIUM.meet(id)) showMet(id);
      break;
    }
  }
}
function toastStep(dt) {
  if (toastT > 0) { toastT -= dt; if (toastT <= 0) toastEl.classList.remove('on'); return; }
  if (toastT > -0.6) { toastT -= dt; return; }
  var l = toastQ.shift(); if (!l) return;
  if (toastEl.dataset) toastEl.dataset.book = l === bookAlert ? '1' : '';
  toastEl.innerHTML = '<span class="ar">' + l.ar + '</span><span class="en">' + l.en + '</span><span class="n">' + (l.note != null ? l.note : AQUARIUM.count() + ' / ' + AQUARIUM.LIFE.length) + '</span>';
  toastEl.classList.add('on'); toastT = l.note != null ? 4.2 : 3.2;
  if (l.note == null) aqBtn.classList.add('new');
}
// ---------- the night haul: ride a lit boat, wait for the sardines to gather in its light, close the net ----------
var haulBtn = document.getElementById('haul'), haulKg = haulBtn.querySelector('.kg');
var HAUL = { night:0, best:readCatch('bahr.best.v1'), anim:null, nightOn:false };
// Port ledger: only caught fish enter; the box does not exist at market until the hull is tied up.
// QUAY JOURNAL BEGIN. The boat and scale share one commit; v2/v1 remain read-only.
// Exactly one visible page is granted the writer lock when the host supplies Web Locks.
// Older engines still compare the original serialized snapshot before each commit.
function createQuayJournal(host, fleet, seed) {
  'use strict';
  var KEY='bahr.quay.inventory.v3', OLD='bahr.landing.v2', SCALE='bahr.quay.scale.v1';
  var capacity=96, raw=null, oldRaw=null, scaleRaw=null, issue='', session=false, listener=null;
  var durable, locked=false, owner=true, ticket=null, locks=null, seq=0, stale=false, generation=0;
  var doc=host.document, storage, first=true;
  var paused=false, denied=false, writerListener=null;
  function announce(){if(writerListener)writerListener(status());}
  function int(v,min,max){return Number.isSafeInteger(v)&&v>=min&&v<=max;}
  function count(v){return int(v,0,Number.MAX_SAFE_INTEGER-2);}
  function okBoat(v){return int(v,0,fleet.length-1)&&!fleet[v].day&&!fleet[v].far;}
  function validSlip(s){
    return !!(s&&typeof s.id==='string'&&/^landing-[0-9a-z]+-[0-9a-z]{1,10}-[1-9][0-9]*$/.test(s.id)&&
      int(s.kg,1,40)&&int(s.pay,0,10*s.kg)&&int(s.buyer,0,3)&&(s.buyer===3?s.pay===0:s.pay>0));
  }
  function empty(){
    return {v:3,r:0,landing:{v:2,p:seed,n:1,d:fleet.map(function(){return null;}),q:[],personalTotal:0,landedTotal:0},
      scale:{version:1,boxes:0,soldKg:0,sharedKg:0,credit:0,byBuyer:[0,0,0],recent:[],pending:null}};
  }
  function validate(o,legacy){
    if(!o||o.v!==3||!count(o.r))return false;
    var a=o.landing,k=o.scale,seen=Object.create(null);
    if(!a||a.v!==2||typeof a.p!=='string'||!/^[0-9a-z]+-[0-9a-z]{1,10}$/.test(a.p)||
       !count(a.n)||!a.n||!Array.isArray(a.d)||a.d.length>fleet.length||!Array.isArray(a.q)||a.q.length>capacity)return false;
    if(legacy&&a.personalTotal===undefined)a.personalTotal=0;
    if(legacy&&a.landedTotal===undefined)a.landedTotal=0;
    if(!count(a.personalTotal)||!count(a.landedTotal))return false;
    if(!a.q.every(function(v){
      if(!v||!int(v.s,1,a.n-1)||seen[v.s]||!okBoat(v.b)||!int(v.k,1,40)||!int(v.t,1,a.n-1))return false;
      seen[v.s]=true;return true;
    }))return false;
    if(!a.d.every(function(d,i){
      return d===null||!!(d&&okBoat(i)&&int(d.kg,0,640)&&int(d.trip,1,a.n-1)&&
        int(d.personal,0,d.kg)&&typeof d.auto==='boolean');
    }))return false;
    while(a.d.length<fleet.length)a.d.push(null);
    if(!k||k.version!==1||![k.boxes,k.soldKg,k.sharedKg,k.credit].every(count)||
       !Array.isArray(k.byBuyer)||k.byBuyer.length!==3||!k.byBuyer.every(count)||
       k.byBuyer[0]+k.byBuyer[1]+k.byBuyer[2]!==k.soldKg||!Array.isArray(k.recent)||
       k.recent.length>4||!k.recent.every(validSlip)||(k.pending!==null&&(!legacy||!validSlip(k.pending))))return false;
    return !k.recent.some(function(s){return a.q.some(function(v){return lotId(a,v)===s.id;});});
  }
  function lotId(a,v){return 'landing-'+a.p+'-'+v.s;}
  function post(k,s){
    if(k.recent.some(function(a){return a.id===s.id;}))return false;
    k.boxes++;
    if(s.buyer===3)k.sharedKg+=s.kg;
    else{k.soldKg+=s.kg;k.credit+=s.pay;k.byBuyer[s.buyer]+=s.kg;}
    k.recent.push({id:s.id,kg:s.kg,pay:s.pay,buyer:s.buyer});
    if(k.recent.length>4)k.recent.shift();
    return true;
  }
  function oldPending(o){
    var a=o.landing,k=o.scale,p=k.pending;
    if(!p)return true;
    var position=a.q.findIndex(function(v){return lotId(a,v)===p.id;});
    var suffix=p.id.slice(('landing-'+a.p+'-').length);
    if(p.id.indexOf('landing-'+a.p+'-')!==0||!int(Number(suffix),1,a.n-1)||position>0)return false;
    if(position===0){if(a.q[0].k!==p.kg)return false;a.q.shift();}
    else if(a.q.length&&a.q[0].s<Number(suffix))return false;
    post(k,p);k.pending=null;return validate(o,false);
  }
  function ready(){return !session&&!issue&&owner;}
  function status(){
    if(session)return 'session';
    if(issue==='protected'||issue==='unreadable')return issue;
    return locked&&!owner?(paused?'paused':denied?'denied':'other'):issue;
  }
  function changed(){generation++;if(listener)listener(durable);}
  function refresh(){
    if(session)return;
    var val,left=null,right=null;
    try{
      val=storage.getItem(KEY);
      if(val===null){left=storage.getItem(OLD);right=storage.getItem(SCALE);}
    }catch(e){issue='unreadable';return;}
    if(!first&&raw===val&&left===oldRaw&&right===scaleRaw){
      if(issue==='unreadable')issue='';
      return;
    }
    first=false;
    // Deletion or downgrade is not permission for a resumed page to recreate stock.
    if(raw!==null&&val===null){issue='protected';return;}
    try{
      var o=empty();
      if(val!==null)o=JSON.parse(val);
      else{if(left!==null)o.landing=JSON.parse(left);if(right!==null)o.scale=JSON.parse(right);}
      if(!validate(o,val===null)||!oldPending(o))throw Error('inconsistent quay record');
      if(raw!==null&&val!==raw&&o.r<=durable.r)throw Error('non-increasing quay revision');
      raw=val;oldRaw=left;scaleRaw=right;durable=o;issue='';changed();
    }catch(e){issue='protected';}
  }
  function transact(edit){
    if(!session){
      if(!owner)return false;
      var before=generation;
      refresh();
      if(before!==generation||issue==='protected'||issue==='unreadable')return false;
    }
    var draft=JSON.parse(JSON.stringify(durable));
    if(edit(draft.landing,draft.scale)===false)return false;
    draft.r++;
    if(!validate(draft,false))return false;
    if(!session){
      var next=JSON.stringify(draft);
      try{
        if(storage.getItem(KEY)!==raw||(raw===null&&
          (storage.getItem(OLD)!==oldRaw||storage.getItem(SCALE)!==scaleRaw))){
          refresh();return false;
        }
        storage.setItem(KEY,next); // The only durable mutation in the quay.
      }catch(e){issue='retry';return false;}
      raw=next;oldRaw=null;scaleRaw=null;issue='';
    }
    durable=draft;return true;
  }
  function settle(s){
    if(!validSlip(s))return false;
    return transact(function(a,k){
      var v=a.q[0];
      if(!v||lotId(a,v)!==s.id||v.k!==s.kg||!post(k,s))return false;
      a.q.shift();
    });
  }
  function release(){
    if(!locked)return;
    owner=false;seq++;
    var t=ticket;ticket=null;
    if(t){if(t.unlock)t.unlock();else t.controller.abort();}
    announce();
  }
  function resume(){
    if(doc&&doc.hidden)return;
    var old=status();refresh();
    if(!locked||ticket||paused||denied){if(old!==status())announce();return;}
    var id=++seq, t=ticket={};
    // A browser advertising locks but refusing this request must not become an
    // unlocked writer. A page without Web Locks still uses the stale guard.
    function refused(){
      if(seq!==id||ticket!==t)return;
      ticket=null;owner=false;denied=true;announce();
    }
    try{
      t.controller=new host.AbortController();
      locks.request(KEY,{mode:'exclusive',signal:t.controller.signal},function(){
        if(seq!==id||ticket!==t||paused||denied)return;
        if(doc&&doc.hidden){ticket=null;return;}
        var holding=new Promise(function(resolve){t.unlock=resolve;});
        owner=true;refresh();announce();
        return holding;
      }).catch(refused);
    }catch(e){refused();}
  }
  function switchWait(expected){
    // No forced takeover, no write and no pending sale: the player must see
    // the current crate and choose again. Reject a tap after a concurrent grant.
    if(session||expected!==status()||doc&&doc.hidden)return false;
    if(expected==='unreadable'){resume();announce();return true;}
    if(!locked||owner)return false;
    if(expected==='other'){paused=true;release();return true;}
    if(expected!=='denied'&&expected!=='paused')return false;
    paused=false;denied=false;resume();announce();return true;
  }
  durable=empty();
  try{storage=host.localStorage;if(!storage)throw Error('no storage');}
  catch(e){session=true;}
  if(!session){
    if(host.navigator&&host.AbortController)try{locks=host.navigator.locks;}catch(e){}
    if(locks&&typeof locks.request==='function'){locked=true;owner=false;}
    refresh();
    if(host.addEventListener){
      host.addEventListener('storage',function(e){
        if(e.key===null||e.key===KEY||(!raw&&(e.key===OLD||e.key===SCALE)))refresh();
      });
      host.addEventListener('pagehide',release);
      host.addEventListener('pageshow',resume);
      host.addEventListener('focus',resume);
    }
    if(doc&&doc.addEventListener)doc.addEventListener('visibilitychange',function(){if(doc.hidden)release();else resume();});
    resume();
  }
  return {read:function(){return durable;},settle:settle,transact:transact,status:status,
    subscribe:function(fn){listener=fn;},onWriter:function(fn){writerListener=fn;},switchWait:switchWait,boatOK:okBoat,validSlip:validSlip,lotId:lotId,
    editable:function(){return session||(owner&&(!issue||issue==='retry'));},persistent:ready};
}
// QUAY JOURNAL END

var quayJournal=createQuayJournal(window,FLEET,Date.now().toString(36)+'-'+(Math.random().toString(36).slice(2,9)||'0'));
var landingTrip = (function(){
  var capacity=16, compact=96, watch=null, afterBoat=null;
  var legacyView=CRATES.n, deck=[], clock=[], q=[], lastSeen='', notice='';
  var button=document.getElementById('landing-action'), btnEn=button.querySelector('.len'), btnAr=button.querySelector('.lar');
  FLEET.forEach(function(bo,i){bo.landingIndex=i;clock[i]=0;});
  function validInt(n,min,max){return Number.isSafeInteger(n)&&n>=min&&n<=max;}
  var boatOK=quayJournal.boatOK;
  function lot(v){return v?{id:quayJournal.lotId(quayJournal.read().landing,v),boat:v.b+1,kind:FLEET[v.b].kind,species:'sardine',kg:v.k,boxes:[v.k],trip:v.t}:null;}
  function sync(){
    var o=quayJournal.read(),a=o.landing;
    deck=a.d;q=a.q;
    if(q.length||o.r||o.scale.boxes)legacyView=0;
    CRATES.n=q.length?Math.min(capacity,q.length):legacyView;
  }
  function warn(){
    var code=quayJournal.status();
    if(!code||notice===code)return;
    notice=code;
    var labels={session:['Catch kept this session only','الصيد محفوظ لهذه الجلسة فقط'],
      other:['The quay is active in another tab','الرصيف مفتوح في نافذة أخرى'],
      paused:['Waiting paused at the scales','أُوقف الانتظار عند الميزان'],
      denied:['Return to the scales to retry','عُد إلى الميزان لإعادة المحاولة'],
      protected:['Quay records protected','سجلّ الرصيف محمي'],
      unreadable:['Cannot read the quay record','تعذّرت قراءة سجلّ الرصيف'],
      retry:['Could not save the catch. Try again.','تعذّر حفظ الصيد. حاول مجددًا.']};
    toastQ.push({ar:labels[code][1],en:labels[code][0],note:'⚓'});
  }
  function change(edit){
    var ok=quayJournal.transact(edit);
    sync();
    if(!ok||quayJournal.status()==='session')warn();else notice='';
    return ok;
  }
  sync();
  quayJournal.subscribe(function(o){
    sync();HAUL.night=o.landing.personalTotal;afterBoat=watch=null;clock.fill(0);
    if(quayMarket&&quayMarket.reloaded)quayMarket.reloaded();
  });
  window.BAHR_LANDING={peek:function(){return lot(q[0]);},count:function(){return q.length;},storageOK:quayJournal.persistent,
    status:quayJournal.status,settle:function(s){var ok=quayJournal.settle(s);sync();return ok;}};
  function index(bo){var i=bo&&bo.landingIndex;return boatOK(i)&&FLEET[i]===bo?i:-1;}
  function atBerth(bo){return !bo.moving&&bo.out===0&&Math.hypot(bo.x-bo.home[0],bo.z-bo.home[1])<1.3;}
  function canAdd(bo){var i=index(bo);return i<0?0:640-(deck[i]?deck[i].kg:0);}
  function add(bo,kg,personal){
    var i=index(bo);if(i<0||!bo.atSea||bo.moving||!validInt(kg,1,640)||!luredSchool(bo))return 0;
    kg=Math.min(kg,canAdd(bo));if(!kg)return 0;

    return change(function(a){
      var d=a.d[i]||(a.d[i]={trip:a.n++,kg:0,personal:0,auto:false});
      d.kg+=kg;
      if(personal){d.personal+=kg;a.personalTotal+=kg;}else d.auto=true;
    })?kg:0;
  }
  function unload(i,d){
    if(q.length>=compact||!d.kg)return false;
    var announce=follow===FLEET[i]||d.announce;
    var ok=change(function(a){
      var v=a.d[i],w=Math.min(40,v.kg),p=Math.min(w,v.personal);
      a.q.push({s:a.n++,b:i,k:w,t:v.trip});v.kg-=w;v.personal-=p;a.landedTotal+=p;
      if(!v.kg)a.d[i]=null;else if(announce)v.announce=true;
    });
    if(!ok)return false;
    if(follow===FLEET[i])afterBoat=follow;
    if(!deck[i]&&announce)toastQ.push({ar:'أُفرغ الصيد عند الرصيف',en:'Last box ashore',note:'boat '+(i+1)});
    return true;
  }
  function tick(dt,day,lk){
    if(TOUR.grand.on||aq||document.hidden||!quayJournal.editable()){watch=null;return;}
    // One or two working lamp crews pass boxes even if the visitor stays ashore.
    // They too need a live assigned shoal; scenic offshore lights and daytime skiffs never book a landing.
    FLEET.forEach(function(bo,i){
      if(!boatOK(i))return;
      var d=deck[i];
      if(!dt)return;
      if((i===0||i===2)&&bo!==follow&&bo.atSea&&!bo.moving&&bo.gather>=.92&&bo.tight>.67&&lk>.60&&(!d||!d.auto)&&q.length<24){
        var sc=luredSchool(bo);
        if(sc&&sc.sp.id==='sardine'&&(sc.keep==null||sc.keep>.8)&&Math.hypot(bo.x-sc.cx,bo.z-sc.cz)<10){
          var weight=5*(5+Math.floor(4*bo.tight));if(add(bo,weight,false)){bo.gather=0;sc.keep=.55;d=deck[i];}
        }
      }
      if(!d)return;
      if(!atBerth(bo)){clock[i]=0;return;}
      if(!d.kg){clock[i]=0;return;}
      if(watch===bo)watch=null;
      clock[i]+=Math.min(.4,dt);
      // A laden box goes ashore one at a time; no spurious boxes when pausing, rewinding the clock or switching rides.
      if(clock[i]>=1.35){clock[i]=0;unload(i,d);}
    });
    if(afterBoat&&afterBoat!==follow)afterBoat=null;
  }
  function watchOn(){if(!watch||watch!==follow||aq||diving||dive||TOUR.grand.on||!deck[watch.landingIndex]||!deck[watch.landingIndex].kg||atBerth(watch)){watch=null;return false;}return true;}
  function unloading(){var i=index(follow);return i>=0&&deck[i]&&deck[i].kg&&atBerth(follow)&&!aq&&!dive&&!diving&&!TOUR.grand.on&&q.length<compact;}
  function actionMode(i){
    if(i<0||dive||aq||diving||TOUR.grand.on)return 0;
    if(deck[i]&&deck[i].kg>0)return atBerth(follow)?(q.length>=compact?5:3):watch===follow?2:1;
    return afterBoat===follow&&q.length?4:0;
  }
  function ui(){
    var i=index(follow),d=i>=0?deck[i]:null;
    if(watch&&watch!==follow)watch=null;
    var mode=actionMode(i);
    var en=mode===1?'Ride the catch home':mode===2?'Slow the return':mode===3?'Unloading':mode===4?'Follow the boxes':'';
    var ar=mode===1?'رافق الصيد إلى الميناء':mode===2?'تمهّل':mode===3?'تفريغ الصيد':mode===4?'تتبّع الصناديق':'';
    if(mode===5){en='Quay full · visit market';ar='الرصيف ممتلئ · إلى السوق';}
    var cap=d&&d.kg>0?' · '+d.kg+' kg':'',s=mode+'|'+en+cap;
    if(lastSeen===s)return;lastSeen=s;btnEn.textContent=en+cap;btnAr.textContent=ar;button.hidden=!mode;button.disabled=mode===3;button.setAttribute('aria-label',en+cap+' / '+ar);button.setAttribute('aria-pressed',String(mode===2));
  }
  function visit(){if(window.BAHR_MARKET&&typeof window.BAHR_MARKET.visit==='function'){return window.BAHR_MARKET.visit()!==false;}
    ride(false);moveCamera({tx:CROWD.AUC[0],ty:1.9,tz:CROWD.AUC[1],r:20,yaw:2.9,pitch:.33});return true;
  }
  button.addEventListener('click',function(){var i=index(follow);if(i<0||aq||diving||dive||TOUR.grand.on)return;
    var mode=actionMode(i);
    if(mode===5||mode===4){if(visit())afterBoat=null;}
    else if(mode===1||mode===2)watch=watch===follow?null:follow;
    ui();
  });
  var loadMesh=null,iceMesh=null,fishMesh=null;
  function draw(bo){
    var i=index(bo),d=deck[i];if(!d||!d.kg||!Number.isFinite(bo.heave))return;
    if(!loadMesh){var cb=new E.MeshBuilder(),ice=new E.MeshBuilder(),fish=new E.MeshBuilder();
      E.addRotBox(cb,0,.035,0,.56,.07,.40,0,0);
      [-1,1].forEach(function(side){E.addRotBox(cb,0,.13,side*.20,.60,.23,.04,0,0);E.addRotBox(cb,side*.28,.13,0,.04,.23,.39,0,0);});
      E.addRotBox(ice,0,.16,0,.49,.055,.33,0,0);
      for(var n=0;n<5;n++)E.addRotBox(fish,-.16+(n%3)*.135,.204+((n+1)%2)*.009,-.09+Math.floor(n/3)*.13,.064,.038,.17,.22*(n%3-1),0);
      loadMesh=E.upload(cb.finish());iceMesh=E.upload(ice.finish());fishMesh=E.upload(fish.finish());
    }
    var total=Math.ceil(d.kg/40),near=Math.hypot(bo.x-eye[0],bo.z-eye[2])<65;
    // Lift the last box to the deckhand at the rail as the boat lies alongside.
    // Use the local quay direction from terrain at this berth; never carry a box through unseen streets.
    if(near&&clock[i]>0&&!bo.moving&&!d.rail){var side=[0,0],score=-Infinity;
      for(var k=0;k<12;k++){var a=k*Math.PI/6,dx=Math.cos(a),dz=Math.sin(a),g=HARBOUR.groundY(bo.x+dx*7,bo.z+dz*7);
        if(g>score){score=g;side=[dx,dz];}}
      d.rail=side;
    }
    // All sixteen physical crates fit in two low stacks per station; batched to one mesh per box and visible only beside a laden hull.
    for(var c=0;c<total;c++){var p=aboard(bo,[(c%2?1:-1)*.34,(bo.kind==='launch'?1.10:.57)+.254*Math.floor(c/8),-.2+(Math.floor(c/2)%4)*.47]);if(c===total-1&&d.rail&&clock[i]>0&&!bo.moving&&q.length<compact){var u=Math.min(1,clock[i]/1.35),v=u*u*(3-2*u);
        p[0]+=d.rail[0]*1.4*v;p[2]+=d.rail[1]*1.4*v;p[1]+=.45*Math.sin(u*Math.PI);}
      var o={off:p,yaw:bo.yaw};
      E.draw(loadMesh,[.12,.40,.51],[.19,.48,.58],0,o);if(near&&c+8>=total){E.draw(iceMesh,[.82,.86,.84],[.91,.94,.93],0,o);E.draw(fishMesh,[.48,.62,.63],[.75,.81,.81],0,o);}
    }
  }
  // Legacy values continue to record personal performances; old scenery is never promoted to a saleable lot.
  return {add:add,canAdd:canAdd,tick:tick,draw:draw,ui:ui,watchOn:watchOn,unloading:unloading,night:function(){return quayJournal.read().landing.personalTotal;},nightEnd:function(){if(!quayJournal.editable())return false;return change(function(a){a.personalTotal=0;a.landedTotal=0;});},deck:function(bo){var i=index(bo);return i<0?null:deck[i];}};
})();
HAUL.night=landingTrip.night();

function luredSchool(bo) { for (var i = 0; i < FISH.schools.length; i++) { var sc = FISH.schools[i]; if (sc.lure && sc.lure[3] === bo) return sc; } return null; }
function netAvailable(bo, lampK) { return !!(bo && bo.atSea && !bo.moving && !aq && !diving && lampK > 0.5); }
function lampStrength(dx) { return smooth((S0night(dx) - 0.3) / 0.4); }
function dayFraction() { return ((dayT % DAY_LEN) + DAY_LEN) % DAY_LEN / DAY_LEN; }
// Fishing keeps its real active-time window even when fast travel was requested.
// The grand tour still owns its own clock; no route, camera or tour state is changed.
function fishingDayRate() {
  if(window.BahrShiftWork&&window.BahrShiftWork.looking&&window.BahrShiftWork.looking())return 0;
  // An explicit ride home advances the same timetable, not the boat position or the catch amount.
  if(landingTrip.unloading()){
    var tying=document.getElementById('clock'), labelTie='Unloading at the berth / تفريغ الصيد عند الرصيف';
    if(tying.title!==labelTie){tying.title=labelTie;tying.setAttribute('aria-label',labelTie);}
    tying.classList.remove('fast');tying.classList.add('fishing');return 1;
  }
  if (landingTrip.watchOn() && !HAUL.anim) {
    var clockHome=document.getElementById('clock');clockHome.classList.add('fast');clockHome.classList.remove('fishing');
    var labelHome='Riding the catch home / عودة الصيد إلى الميناء';if(clockHome.title!==labelHome){clockHome.title=labelHome;clockHome.setAttribute('aria-label',labelHome);}
    return follow.direction===-1 && follow.out<.24 ? 4 : 24;
  }
  var held = fast && !TOUR.grand.on && (!!HAUL.anim || netAvailable(follow, lampStrength(dayFraction())));
  var clock = document.getElementById('clock');
  // A fast-travel setting is not cancelled or saved: use the natural pace while the player watches.
  var sv=STREETLIFE.weddingBeach;if(weddingVisitSettled&&(!sv||!SEASOUND.reception.visible||TOUR.grand.on||aq||dive||follow||diving||(Math.hypot(cam.tx-sv[0],cam.tz-sv[1])>20&&(!goal||Math.hypot(goal.tx-sv[0],goal.tz-sv[1])>5))))weddingVisitSettled=false;
  var atWedding=fast&&weddingVisitSettled;if(atWedding)held=true;
  var atMarket = fast && quayMarket && quayMarket.holdClock(); if(atMarket) held=true;
  var label = atWedding ? 'Watching the wedding at normal speed / العرس بالسرعة العادية' : atMarket ? 'Working the fish scales at normal speed / الميزان بالسرعة العادية' : held ? 'Fishing at normal speed; fast travel resumes after fishing' : fast ? 'Fast travel on; tap for normal time' : 'Let the day run faster';
  if (clock.title !== label) { clock.title = label; clock.setAttribute('aria-label', label); }
  clock.classList.toggle('fast', fast && !held);
  clock.classList.toggle('fishing', !!held);
  clock.setAttribute('aria-pressed', String(fast));
  return fast && !held ? 24 : 1;
}
function haulStep(dt, lampK, activeElapsed) {
  var activeDt = Number.isFinite(activeElapsed) ? Math.max(0, activeElapsed) : dt;
  FLEET.forEach(function (bo) { var lit = bo.atSea && !bo.moving && lampK > 0.5;
    bo.gather = lit ? Math.min(1, (bo.gather || 0) + activeDt / 26) : Math.max(0, (bo.gather || 0) - activeDt / 8);
    var tw = Math.sin(tNow * 0.75 + bo.seed * 5); bo.tight = Math.pow(0.5 + 0.5 * tw, 3); });
  FISH.schools.forEach(function (sc) { if (sc.keep != null && sc.keep < 1) sc.keep = Math.min(1, sc.keep + dt / 45); sc.haul = 0; });
  if (HAUL.anim) { var A = HAUL.anim; A.t += dt; if (A.sc) A.sc.haul = Math.min(1, A.t / 2.5) * (A.t < 4.2 ? 1 : Math.max(0, 1 - (A.t - 4.2) / 0.6));
    if (A.t > 3.6 && !A.done) { A.done = true; if (A.sc) A.sc.keep = 0.2; }
    if (A.t > 4.8) HAUL.anim = null; }
  landingTrip.tick(activeDt,dayFraction(),lampK);landingTrip.ui();
  var can = netAvailable(follow, lampK) && landingTrip.canAdd(follow)>0 && !landingTrip.watchOn();
  haulBtn.classList.toggle('on', can);
  if (can) { haulBtn.style.setProperty('--g', follow.gather.toFixed(3)); haulBtn.classList.toggle('ready', follow.gather > 0.9 && !HAUL.anim); haulBtn.classList.toggle('tight', follow.gather > 0.3 && follow.tight > 0.7 && !HAUL.anim); }
  var onboard=landingTrip.deck(follow);haulKg.textContent=onboard&&onboard.kg?onboard.kg+' kg':'';
  // night falls and lifts: at dawn the night's catch goes up to the market
  if (lampK > 0.5 && !HAUL.nightOn) HAUL.nightOn = true;
  if (lampK <= 0 && HAUL.nightOn) { HAUL.nightOn = false;
    if (HAUL.night > 0 && landingTrip.nightEnd()) {
      HAUL.best=Math.max(HAUL.best,readCatch('bahr.best.v1'));
      var best = HAUL.night > HAUL.best; if (best) { HAUL.best = HAUL.night; try { localStorage.setItem('bahr.best.v1', HAUL.best); } catch (e) {} }
      try { localStorage.setItem('bahr.lastnight.v1', HAUL.night); } catch (e) {}
      toastQ.push({ar:'حصيلة الصيد الليلي',en:'Night haul: '+HAUL.night+' kg',note:best?'personal best':'best '+HAUL.best+' kg'}); HAUL.night = 0; } }
}
function haul() {
  if (!netAvailable(follow, lampStrength(dayFraction())) || HAUL.anim || follow.gather < 0.12) return;
  var school = luredSchool(follow);
  if (!school) return;
  var g = follow.gather, kg = Math.max(5, Math.round(g * g * (follow.kind === 'launch' ? 320 : 170) * (0.55 + 0.9 * follow.tight) * (0.9 + Math.random() * 0.2) / 5) * 5);
  if (TOUR.grand.on || school.sp.id!=='sardine' || landingTrip.watchOn()) return;
  kg=landingTrip.add(follow,kg,true);if(!kg)return;
  HAUL.anim = { bo:follow, t:0, sc:school, x:follow.x, z:follow.z };
  follow.gather = 0; HAUL.night += kg;
  var total = HAUL.night;
  setTimeout(function () { toastQ.push({ ar:'سردين ' + kg + ' كغ', en:kg + ' kg of sardines', note:'tonight ' + total + ' kg' }); }, 3600);
}
haulBtn.addEventListener('click', haul);
// the dolphins come to the boat you ride, once it is out past the breakwater: racing the bow when it is under way,
// circling slow round the light when it stops
var podK = 0, podBo = null;
function podJoin(dt) {
  var want = follow && follow.out > .72 && !aq ? follow : null;
  if (want) podBo = want;
  podK = clamp(podK + (want ? dt / 5 : -dt / 4), 0, 1);
  if (podK <= 0 || !podBo) return;
  var bo = podBo, fx = Math.sin(bo.yaw), fz = Math.cos(bo.yaw), L = WD.boatTypes[bo.kind].len, k = smooth(podK);
  CRW.list.forEach(function (c) { if (c.k !== 'dolphin') return;
    var ex, ez, ey, eyaw, ep, i = c.i;
    if (bo.moving) { var side = i % 2 ? 1 : -1, fwd = L / 2 + 1.5 + (i >> 1) * 2.6, lat = side * (1.4 + (i >> 1) * 1.1);
      ex = bo.x + fx * fwd + fz * lat; ez = bo.z + fz * fwd - fx * lat; eyaw = bo.yaw;
      var bp = tNow * 1.25 + i * 1.9, arc = Math.sin(bp); ey = -1.1 + Math.max(0, arc) * 1.5; ep = Math.cos(bp) * (arc > -0.2 ? 0.5 : 0.1);
    } else { var R = 13 + i * 1.6, an = tNow * (0.11 - i * 0.008) * (i % 2 ? 1 : -1) + i * 1.3, sg = i % 2 ? 1 : -1;
      ex = bo.x + Math.cos(an) * R; ez = bo.z + Math.sin(an) * R; eyaw = Math.atan2(-Math.sin(an) * sg, Math.cos(an) * sg);
      var bp2 = tNow * 0.5 + i * 1.7, arc2 = Math.sin(bp2); ey = -1.8 + Math.max(0, arc2) * 2.0; ep = Math.cos(bp2) * (arc2 > -0.2 ? 0.42 : 0.06); }
    c.x = mix(c.x, ex, k); c.z = mix(c.z, ez, k); c.y = Math.min(0.3, mix(c.y, ey, k)); c.pitch = mix(c.pitch, ep, k);
    var dy = eyaw - c.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); c.yaw += dy * k;
  });
}
// at night the water is full of small lights: plankton flashing blue-green where anything moves through it
var lastEye = [0, 0, 0], stir = 0;
function plankton(night) {
  var mv = Math.hypot(eye[0] - lastEye[0], eye[1] - lastEye[1], eye[2] - lastEye[2]); lastEye = eye.slice();
  stir = Math.min(1, stir * 0.96 + mv * 0.25);
  var k0 = (night - 0.3) / 0.7, cell = 1.6, cx = Math.floor(eye[0] / cell), cy = Math.floor(eye[1] / cell), cz = Math.floor(eye[2] / cell);
  for (var i = -5; i <= 5; i++) for (var j = -3; j <= 2; j++) for (var l = -5; l <= 5; l++) {
    var gx = cx + i, gy = cy + j, gz = cz + l, h = Math.sin(gx * 127.1 + gy * 311.7 + gz * 74.7) * 43758.5453; h -= Math.floor(h);
    if (h > 0.75) continue;
    var x = (gx + h * 2) * cell, y = (gy + ((h * 7) % 1)) * cell, z = (gz + ((h * 13) % 1)) * cell;
    if (y > -0.3) continue;
    var fl = Math.max(0, Math.sin(tNow * (1.5 + h * 3) + h * 40)), d = Math.hypot(x - eye[0], y - eye[1], z - eye[2]);
    var near = Math.max(0, 1 - d / 12), k = k0 * near * (0.35 * fl * fl + 0.9 * stir * fl);
    glowAdd('sea', x, y, z, 0.14 + 0.12 * h, Math.min(1, k * 1.6), false);
  }
  // and round the fish and the big animals near by
  CRW.list.forEach(function (c) { var d = Math.hypot(c.x - eye[0], c.y - eye[1], c.z - eye[2]); if (d > 25 || c.y > -0.3) return;
    for (var q = 0; q < 6; q++) { var a = tNow * 0.7 + q * 1.05 + c.seed; glowAdd('sea', c.x + Math.cos(a) * 0.9, c.y + Math.sin(a * 1.3) * 0.4, c.z + Math.sin(a) * 0.9, 0.06, k0 * 0.6 * Math.max(0, Math.sin(tNow * 4 + q * 2 + c.seed)), false); } });
}
// spray where the swell breaks on the breakwater's sea face: points along each arm, a metre or three out on the
// open-sea side, that throw white water up as a crest runs into the stones
var SPRAY = (function () {
  var pts = [], H = HARBOUR;
  BAHR_MAP.shore.forEach(function (path) {
    for (var i = 1; i < path.length; i++) {
      var a = path[i - 1], b = path[i], len = Math.hypot(b[0] - a[0], b[1] - a[1]); if (len < 1) continue;
      var nx = -(b[1] - a[1]) / len, nz = (b[0] - a[0]) / len;
      for (var s = 0; s < len; s += 4) {
        var px = a[0] + (b[0] - a[0]) * s / len, pz = a[1] + (b[1] - a[1]) * s / len;
        [1, -1].forEach(function (sd) {
          var x = px + nx * sd * 6, z = pz + nz * sd * 6;
          var basin = x > -281 && x < 201 && z > -313 && z < 193;
          if (!basin && H.groundY(x, z) < -0.6 && H.armDist(x, z) > 1) pts.push([x, z, px, pz, Math.sin(x * 12.9 + z * 78.2) * 0.5 + 0.5]);
        });
      }
    }
  });
  return pts;
})();
// the corniche in the evening: each seller's lamp and the steam off his pot, the cafés' strings of bulbs, the families'
// lanterns on the sand, the argileh smoke drifting over the terraces and the mats (corniche.js and streetlife.js place them)
function puffs(p, n, t, rate, rise, grow, k, seed) {   // a slow column of steam or smoke, puffs rising, swelling and thinning
  for (var j = 0; j < n; j++) { var f = (t * rate + j / n + seed * 0.37) % 1, w = Math.sin(Math.PI * f);
    foamAdd(FOAMP, p[0] + f * 0.45 + Math.sin(t * 0.9 + j * 2.1 + seed) * 0.08 * f, p[1] + f * rise, p[2] - f * 0.15, 0.16 + f * grow, 0, 1, k * Math.pow(w, 0.7), seed * 7 + j); }
}
function cornicheEvening(night, dx, t) {
  var C = CORNICHE, SL = STREETLIFE, lk = smooth((night - 0.02) / 0.35), occ = SL.occ ? SL.occ(dx) : 0.4, ex = eye[0], ez = eye[2];
  (C.carts || []).forEach(function (c, i) { var d = Math.hypot(c.x - ex, c.z - ez); if (d > 520) return;
    if (lk > 0) { glowAdd('warm', c.lamp[0], c.lamp[1], c.lamp[2], 0.75, lk, false); glowAdd('warm', c.lamp[0], c.lamp[1] - 0.5, c.lamp[2], 4.2, lk * 0.2, false); }
    if (d < 120) { puffs(c.steam, 6, t, c.kind === 2 ? 0.45 : 0.33, c.kind === 2 ? 0.8 : 1.7, c.kind === 2 ? 0.35 : 0.8, c.kind === 2 ? 0.4 : 0.62, i);
      if (lk > 0) glowAdd('warm', c.steam[0] + 0.2, c.steam[1] + 0.5, c.steam[2], 1.1, lk * 0.1, false); } });   // the lamp catching the steam
  if (lk > 0) (C.bulbPts || []).forEach(function (b, i) { var dx2 = b[0] - ex, dz2 = b[2] - ez; if (dx2 * dx2 + dz2 * dz2 > 300 * 300) return;
    glowAdd('warm', b[0], b[1], b[2], 0.30, lk * (0.82 + 0.18 * Math.sin(t * 1.7 + i * 0.9)), false); });
  var famHome = night > 0.7 && !(dx > 0.7 && dx < 0.97), lan = smooth((night - 0.25) / 0.4);
  if (!famHome && lan > 0) (SL.lamps || []).forEach(function (L) { var d = Math.hypot(L[0] - ex, L[2] - ez); if (d > 420) return;
    glowAdd('lamp', L[0], L[1], L[2], 0.55, lan, false); glowAdd('warm', L[0], L[1] + 0.3, L[2], 3.6, lan * 0.22, false); });
  (C.hooks || []).forEach(function (h, i) { var q = (i * 0.618034) % 1; if (q >= occ) return; var d = Math.hypot(h[0] - ex, h[2] - ez); if (d > 90) return;
    puffs([h[0], h[1] + 0.35, h[2]], 3, t, 0.16, 1.5, 0.6, 0.42, i + 40); });
  if (!famHome) (SL.hooks || []).forEach(function (h, i) { var d = Math.hypot(h[0] - ex, h[2] - ez); if (d > 80) return;
    puffs([h[0], h[1] + 0.3, h[2]], 3, t, 0.15, 1.4, 0.6, 0.4, i + 90); });
}
function breakwaterSpray(dt, night) {
  SPRAY.forEach(function (p) {
    if (Math.abs(p[0] - eye[0]) > 220 || Math.abs(p[1] - eye[2]) > 220) return;
    // the swell runs in sets: each crest reaches the arm a little later further along it, and only some break high
    var ph = tNow * 0.85 - (p[0] * 0.031 + p[1] * 0.047) + p[4] * 0.8, cyc = Math.floor(ph / 6.283);
    if (p[5] == null) p[5] = cyc;
    if (cyc !== p[5]) { p[5] = cyc; var gate = Math.sin(cyc * 12.9898 + p[4] * 78.233) * 43758.5453; gate -= Math.floor(gate);
      var set = 0.5 + 0.5 * Math.sin(tNow * 0.11 + p[4] * 2); if (gate < 0.35 + 0.45 * set) { p[9] = 1.4 + p[4] * 0.9; p[7] = p[9]; p[8] = 0.55 + 0.45 * set * gate; } }
    if (!(p[7] > 0)) return;
    var wh = HARBOUR.waterHeight(p[0], p[1], tNow);   // only for the arms that are throwing spray now
    p[7] -= dt; var a = 1 - Math.max(0, p[7]) / p[9], st = p[8], d = Math.hypot(p[0] - eye[0], p[1] - eye[2]);
    var vis = (1 - night * 0.5) * clamp(2.2 - d / 100, 0, 1); if (vis <= 0) return;
    var ox = p[0] - p[2], oz = p[1] - p[3], ol = Math.hypot(ox, oz) || 1; ox /= ol; oz /= ol;
    var H = st * (2.6 + p[4] * 3.4);
    for (var q = 0; q < 7; q++) {
      var f = q / 6, jx = Math.sin(q * 2.3 + p[4] * 9) * 1.2, jz = Math.cos(q * 1.7 + p[4] * 7) * 1.2, out = (0.4 + a * 2.2) * (0.5 + f);
      var y = wh + 0.2 + H * Math.sin(Math.PI * Math.min(1, a * 1.25)) * (0.55 + 0.45 * Math.sin(f * 3.0));
      foamAdd(FOAMP, mix(p[0], p[2], 0.55) + ox * out + jx, y, mix(p[1], p[3], 0.55) + oz * out + jz, 0.9 + a * 2.4 + f * 0.6, 0, 1, st * Math.pow(1 - a, 1.3) * 0.95 * vis, q);
    }
    foamAdd(FOAMF, p[0], wh + 0.1, p[1], 4.5 + a * 3, p[4] * 6, 1, st * (1 - a) * 0.9 * vis, 11);
  });
}
// bubbles: the trail a working boat's propeller leaves under the surface, and threads of oxygen pearling up
// out of the seagrass on a bright day
// bubbles left in the water where a propeller has passed: they stay put in the world, drift and rise and thin out
var BUB = [], bubT = 0;
function bubbles(k0) {
  var now = tNow, dtb = Math.min(0.1, Math.max(0, now - bubT)); bubT = now;
  FLEET.forEach(function (bo) { if (!bo.power || Math.hypot(bo.x - eye[0], bo.z - eye[2]) > 80) return;
    var ty = WD.boatTypes[bo.kind], fx = Math.sin(bo.yaw), fz = Math.cos(bo.yaw), sx = bo.x - fx * ty.len * 0.45, sz = bo.z - fz * ty.len * 0.45;
    var n = Math.min(8, Math.ceil(dtb * 70 * Math.min(1, 0.4 + bo.power * 6)));
    for (var q = 0; q < n && BUB.length < 1400; q++) BUB.push([sx + (Math.random() - 0.5) * 0.7, -0.45 - Math.random() * 0.9, sz + (Math.random() - 0.5) * 0.7, 0, 3 + Math.random() * 3, 0.04 + Math.pow(Math.random(), 3) * 0.34]); });
  for (var b = BUB.length - 1; b >= 0; b--) { var B = BUB[b]; B[3] += dtb;
    if (B[3] > B[4] || B[1] > -0.1) { BUB[b] = BUB[BUB.length - 1]; BUB.pop(); continue; }
    B[1] += dtb * (0.12 + B[5] * 0.6); B[0] += Math.sin(now * 2 + b) * dtb * 0.15; B[2] += Math.cos(now * 1.7 + b) * dtb * 0.15;
    var life = 1 - B[3] / B[4], spread = 1 + B[3] * 0.35;
    if (Math.abs(B[0] - eye[0]) < 60 && Math.abs(B[2] - eye[2]) < 60) foamAdd(FOAMP, B[0], B[1], B[2], B[5] * spread, 0, 1, Math.min(1, k0 * life * 1.4), b); }
  var cell = 2.4, cx = Math.floor(eye[0] / cell), cz = Math.floor(eye[2] / cell);
  for (var i2 = -7; i2 <= 7; i2++) for (var l = -7; l <= 7; l++) {
    var gx = cx + i2, gz = cz + l, hh = Math.sin(gx * 51.3 + gz * 17.9) * 43758.5453; hh -= Math.floor(hh);
    if (hh > 0.06) continue;
    var x = (gx + 0.5) * cell, z = (gz + 0.5) * cell, g = HARBOUR.groundY(x, z); if (g > -1.8 || g < -12) continue;
    for (var q2 = 0; q2 < 4; q2++) { var rise = ((tNow * 0.32 + q2 * 0.25 + hh * 9) % 1), y2 = g + 0.4 + rise * Math.min(4, -g - 0.6);
      var d = Math.hypot(x - eye[0], y2 - eye[1], z - eye[2]);
      glowAdd('foam', x + Math.sin(rise * 9 + hh * 20) * 0.08, y2, z + Math.cos(rise * 7) * 0.08, 0.06 + rise * 0.03, k0 * 1.1 * Math.max(0, 1 - d / 16) * (1 - rise * 0.5), false); }
  }
}
// under a lamp boat at night the water in its light is full of plankton drawn up to it, glittering as they turn
function lampMotes(L) {
  var cell = 1.25, cx = Math.floor(L[0] / cell), cz = Math.floor(L[2] / cell), rise = tNow * 0.04;
  for (var i = -8; i <= 8; i++) for (var j = 0; j < 8; j++) for (var l = -8; l <= 8; l++) {
    var gx = cx + i, gz = cz + l, h = Math.sin(gx * 63.7 + gz * 29.1 + j * 17.3) * 43758.5453; h -= Math.floor(h);
    if (h > 0.4) continue;
    var y = -0.5 - (j + ((h * 9 + rise / cell) % 1)) * cell;
    var x = (gx + h * 5 % 1) * cell + Math.sin(tNow * 0.4 + h * 30) * 0.2, z = (gz + h * 11 % 1) * cell + Math.cos(tNow * 0.33 + h * 23) * 0.2;
    var rq = Math.hypot(x - L[0], z - L[2]), dep = -y + 1.3; if (rq > dep * 1.15 || y < HARBOUR.groundY(x, z) + 0.2) continue;
    var d = Math.hypot(x - eye[0], y - eye[1], z - eye[2]); if (d < 0.5 || d > 30) continue;
    var tw = Math.max(0, Math.sin(tNow * (1.6 + h * 4.5) + h * 70)); tw = tw * tw * tw * tw;
    glowAdd('warm', x, y, z, (0.07 + 0.05 * h) * (1 + d * 0.035), L[3] * (0.16 + 0.95 * tw) * Math.exp(-dep * 0.11) * (1 - rq / (dep * 1.15)) * Math.min(1, d), false);
  }
}
// by day the water is never empty: motes of marine snow hang round the swimmer, sinking slowly, catching the light
function marineSnow(k0) {
  var cell = 1.1, cx = Math.floor(eye[0] / cell), cy = Math.floor(eye[1] / cell), cz = Math.floor(eye[2] / cell), fall = tNow * 0.05;
  for (var i = -6; i <= 6; i++) for (var j = -3; j <= 3; j++) for (var l = -6; l <= 6; l++) {
    var gx = cx + i, gz = cz + l, h = Math.sin(gx * 91.7 + gz * 47.3 + (cy + j) * 13.1) * 43758.5453; h -= Math.floor(h);
    if (h > 0.45) continue;
    var y = (cy + j + ((h * 11 - fall / cell) % 1 + 1) % 1) * cell;
    var x = (gx + h * 3 % 1) * cell + Math.sin(tNow * 0.3 + h * 20) * 0.15, z = (gz + h * 7 % 1) * cell + Math.cos(tNow * 0.26 + h * 17) * 0.15;
    if (y > -0.4 || y < HARBOUR.groundY(x, z) + 0.05) continue;
    var d = Math.hypot(x - eye[0], y - eye[1], z - eye[2]); if (d < 0.4) continue;
    glowAdd('foam', x, y, z, 0.035 + 0.03 * h, k0 * (0.30 + 0.25 * h) * Math.max(0, 1 - d / 7.5) * Math.min(1, d * 0.8), false);
  }
}
// how near the people are, for the sound: the market by day, the lantern circles at night
function crowdNear() {
  var nt = S0night(((dayT % DAY_LEN) + DAY_LEN) % DAY_LEN / DAY_LEN), best = clamp(1 - Math.hypot(eye[0] - 34, eye[2] - MARKET_Z + 2) / 70, 0, 1) * (1 - nt) * (1 - Math.min(0.7, Math.max(0, eye[1]) / 150));
  if (nt > 0.5) CRD.lanterns.forEach(function (L) { best = Math.max(best, clamp(1 - Math.hypot(eye[0] - L[0], eye[2] - L[2]) / 45, 0, 1) * 0.6); });
  return best;
}
// grey mullet leap clear of the water now and then, in the harbour and along the shore
var LEAP = { next:3, a:null, data:new Float32Array(8), buf:null };
LEAP.buf = E.makeInst(LEAP.data);
function leapStep(dt, under) {
  if (LEAP.a) { LEAP.a.t += dt; if (LEAP.a.t > LEAP.a.dur + 0.6) LEAP.a = null; }
  if ((LEAP.next -= dt) > 0 || LEAP.a || under) return;
  LEAP.next = 2.5 + Math.random() * 6;
  var c = FISH.schools.filter(function (sc) { return sc.sp.id === 'bouri' && sc.cx != null && Math.hypot(sc.cx - eye[0], sc.cz - eye[2]) < 160; });
  if (!c.length) return; var sc = c[Math.floor(Math.random() * c.length)], yaw = Math.random() * 6.283;
  LEAP.a = { t:0, dur:0.75 + Math.random() * 0.3, x:sc.cx + (Math.random() - 0.5) * 6, z:sc.cz + (Math.random() - 0.5) * 6, yaw:yaw, h:0.6 + Math.random() * 0.6, L:1.6 + Math.random() * 1.2 };
}
function drawLeap() {
  var A = LEAP.a; if (!A) return; var u = A.t / A.dur, sp = SEA.byId.bouri;
  if (u <= 1) { var fx = Math.sin(A.yaw), fz = Math.cos(A.yaw), x = A.x + fx * (u - 0.5) * A.L, z = A.z + fz * (u - 0.5) * A.L, y = 4 * A.h * u * (1 - u) - 0.05;
    var D = LEAP.data; D[0] = x; D[1] = y; D[2] = z; D[3] = sp.len * 1.7; D[4] = A.yaw; D[5] = 7; D[6] = 1; D[7] = 0; E.fillInst(LEAP.buf, D, 1);
    var pitch = Math.atan2(4 * A.h * (1 - 2 * u), A.L) * 0.9;
    E.drawInst(GF.bouri.mesh, LEAP.buf, 1, sp.back, sp.belly, 16, { kind:sp.kind, seed:sp.index * 1.7, pheno:[0, 0, -pitch, 1] }); }
}
function leapFoam() {
  var A = LEAP.a; if (!A) return; var fx = Math.sin(A.yaw), fz = Math.cos(A.yaw);
  [[-0.5, 0], [0.5, A.dur]].forEach(function (e) { var age = A.t - e[1]; if (age < 0 || age > 0.6) return; var k = (1 - age / 0.6) * 0.8;
    for (var q = 0; q < 5; q++) glowAdd('foam', A.x + fx * e[0] * A.L + Math.cos(q * 1.26) * age * 0.9, 0.1, A.z + fz * e[0] * A.L + Math.sin(q * 1.26) * age * 0.9, 0.5 + age, k, false); });
}
// the cork floats of the net, drawn as a ring closing round the boat
var corkB = new E.MeshBuilder(); E.appendMesh(corkB, E.createOrb([0, 0, 0], 0.16, 0.7)); var CORK = E.upload(corkB.finish());
function drawNet(S0n) {
  var A = HAUL.anim; if (!A) return;
  var k = smooth(Math.min(1, A.t / 3.4)), R = mix(11, 3.2, k), fade = A.t > 4.2 ? 1 - (A.t - 4.2) / 0.6 : 1;
  if (fade <= 0) return;
  for (var i = 0; i < 30; i++) { var a = i / 30 * 6.283 + A.t * 0.05, x = A.x + Math.cos(a) * R, z = A.z + Math.sin(a) * R;
    E.draw(CORK, i % 2 ? [0.92, 0.50, 0.20] : [0.95, 0.92, 0.84], [1, 1, 1], 0, { off:[x, HARBOUR.waterHeight(x, z, tNow) + 0.05 + Math.sin(tNow * 2 + i) * 0.04 - (1 - fade) * 0.3, z, 1] }); }
  // the lamp catching the corks, and sardines flashing silver as the net draws them up to the top
  for (i = 0; i < 30; i += 3) { a = i / 30 * 6.283 + A.t * 0.05; glowAdd('warm', A.x + Math.cos(a) * R, HARBOUR.waterHeight(A.x + Math.cos(a) * R, A.z + Math.sin(a) * R, tNow) + 0.2, A.z + Math.sin(a) * R, 0.35, 0.35 * fade * S0n, false); }
  var boil = smooth((A.t - 1.2) / 1.6) * fade;
  for (i = 0; i < 26 && boil > 0; i++) { var h = Math.sin(i * 12.9898) * 43758.5453, u = h - Math.floor(h), w = Math.sin(i * 78.233 + Math.floor(tNow * 3 + u * 5)) * 0.5 + 0.5, ra = Math.sqrt(u) * R * 0.8, an = i * 2.399 + tNow * 0.4;
    var flick = Math.max(0, Math.sin(tNow * (7 + u * 6) + i * 1.7)); glowAdd('warm', A.x + Math.cos(an) * ra, HARBOUR.waterHeight(A.x + Math.cos(an) * ra, A.z + Math.sin(an) * ra, tNow) + 0.12 + flick * 0.25 * w, A.z + Math.sin(an) * ra, 0.22 + 0.25 * w, boil * flick * 0.9, false); }
}
// cast nets thrown from the surf: a man wading to his knees gathers the net, swings and throws it, it opens into a
// wheel in the air, lands in a ring of splashes, sinks, and is hauled back closing on whatever it caught
var CASTNET = (function () {
  // a cast net as it really goes: thrown, it opens into a flat round skirt with a line of lead weights at its rim and
  // spins as it falls; on the water it sinks and is hauled in, closing into a deep bell. Thin twine, mostly see-through.
  function build(H, sag) {
    var b = new E.MeshBuilder(), N = 30, i, yAt = function (u) { return H * (1 - u) - sag * u * u * (1 - u) * 4; };
    for (i = 0; i < N; i++) { (function (a) { E.appendMesh(b, E.tube(function (u) { return [Math.cos(a) * u, yAt(u), Math.sin(a) * u]; }, function () { return 0.006; }, 3, 4)); })(i / N * 6.283); }
    for (var r = 1; r <= 8; r++) (function (rr) { E.appendMesh(b, E.tube(function (u) { return [Math.cos(u * 6.283) * rr, yAt(rr), Math.sin(u * 6.283) * rr]; }, function () { return rr > 0.99 ? 0.022 : 0.005; }, 3, 30)); })(r / 8);
    var lead = new E.MeshBuilder(); for (i = 0; i < 28; i++) { var a3 = i / 28 * 6.283; E.appendMesh(lead, E.createOrb([Math.cos(a3), yAt(1) - 0.015, Math.sin(a3)], 0.03, 1.4)); }
    var f = new E.MeshBuilder(), rings = [];
    for (r = 0; r <= 8; r++) { rings.push([]); for (i = 0; i <= 30; i++) { var a2 = i / 30 * 6.283, u = r / 8; rings[r].push(f.add([Math.cos(a2) * u, yAt(u), Math.sin(a2) * u], [i / 30, u])); } }
    for (r = 0; r < 8; r++) for (i = 0; i < 30; i++) f.quad(rings[r][i], rings[r + 1][i], rings[r + 1][i + 1], rings[r][i + 1]);
    return { mesh:E.upload(b.finish()), lead:E.upload(lead.finish()), fill:E.upload(f.finish()) };
  }
  var open = build(0.16, 0.10), bell = build(0.9, 0), men = [];
  [-500, -430, 330, 470].forEach(function (x, i) { var z = HISTORIC_PORT.beach(x); while (HARBOUR.groundY(x, z) > -0.4 && z > -200) z -= 0.5; /* out to his knees down the sloping sand */ men.push({ x:x, z:z, y:HARBOUR.groundY(x, z), ph:i * 3.7, w:null }); });
  return { open:open, bell:bell, men:men };
})();
function castNets(S0) {
  if (S0.night > 0.5) return;
  // Cast fishers own their work clothes rather than borrowing a market bystander's outfit.
  CASTNET.men.forEach(function (m, i) {
    if (Math.hypot(m.x - eye[0], m.z - eye[2]) > 170) return;
    if (!m.w) { m.w=PEOPLE.outfit(M.rng((982371+i*11939)>>>0),i===2?0:1); m.w.contextWear='work'; }
    var w=m.w, c = (tNow + m.ph) % 14, pose = 'hold', net = null;
    if (c < 2.0) pose = 'hold';
    else if (c < 2.6) pose = 'reach';
    else if (c < 4.0) { var u = (c - 2.6) / 1.4; pose = 'reach'; net = [m.z - 1 - u * 3.5, 1.5 + 1.6 * u * (1 - u) * 2 - u * 1.5, 0.4 + 2.2 * Math.pow(u, 0.6), u, 'open', u * 2.2]; }
    else if (c < 6.0) { var u2 = (c - 4.0) / 2.0; pose = 'down'; net = [m.z - 4.5, 0.02 - u2 * 0.30, 2.6, 1, 'open', 2.2];
      if (u2 < 0.35) for (var q = 0; q < 12; q++) { var qa = q / 12 * 6.283; foamAdd(FOAMP, m.x + Math.cos(qa) * 2.6, 0.15 + (1 - u2 / 0.35) * 0.35, m.z - 4.5 + Math.sin(qa) * 2.6, 0.5 + u2 * 1.5, 0, 1, (1 - u2 / 0.35) * 0.9, q); }
      foamAdd(FOAMF, m.x, 0.1, m.z - 4.5, 6.5, 0, 1, (1 - u2) * 0.7, 3); }
    else if (c < 12.0) { var u3 = smooth((c - 6.0) / 6.0); pose = 'down'; var rr3 = mix(2.6, 0.45, u3); net = [mix(m.z - 4.5, m.z - 1.4, u3), -0.9 * rr3 + 0.04 + smooth((u3 - 0.75) / 0.25) * 0.55, rr3, 1, 'bell', 2.2];   // drawn in under the water; only at the end lifted out, dripping
      if (Math.sin(tNow * 9 + i) > 0.6) foamAdd(FOAMP, m.x + Math.sin(tNow * 3) * net[2] * 0.5, 0.12, net[0], 0.35, 0, 1, 0.5, i); }
    PEOPLE.drawPerson(CRD.meshes, w, [m.x, m.y, m.z, 1], 0, pose, null);
    if (net) { var NM = CASTNET[net[4]], no = { off:[m.x, net[1], net[0], net[2]], yaw:net[5] + i };
      E.draw(NM.mesh, [0.74, 0.74, 0.68], [0.86, 0.86, 0.80], 0, no); E.draw(NM.lead, [0.20, 0.20, 0.21], [0.30, 0.30, 0.31], 0, no);
      gl.depthMask(false); E.draw(NM.fill, [0.70, 0.71, 0.66], [0.80, 0.80, 0.76], 0, { off:no.off, yaw:no.yaw, alpha:0.18 }); gl.depthMask(true); }
  });
}
// the surf on the open beaches: lines of white water that rise out at the bar, roll in, spread thin and slide back
var SURFZ = {};
function surfLines(night) {
  if (night > 0.85) return;
  var x0 = Math.floor((eye[0] - 150) / 3) * 3;
  for (var x = x0; x < eye[0] + 150; x += 3) {
    if (x > -300 && x < 220) continue;
    var bz = SURFZ[x]; if (bz == null) { bz = HISTORIC_PORT.beach(x); if (bz > -150) while (HARBOUR.groundY(x, bz) > 0 && bz > -150) bz -= 0.5; SURFZ[x] = bz; }   // the water's edge, down the slope
    if (bz < -150 || Math.abs(bz - eye[2]) > 170) continue;
    var j = Math.sin(x * 0.13) * 0.06 + Math.sin(x * 0.041) * 0.08;
    var swh = HARBOUR.waterHeight(x, bz - 14, tNow);
    for (var k = 0; k < 3; k++) {
      var u = (tNow * 0.085 + k / 3 + j) % 1, d = 32 * (1 - u) * (1 - u) + 5.0, z = bz - d;
      var kk = Math.sin(Math.PI * Math.min(1, u * 1.15)) * (0.6 + 0.4 * Math.sin(x * 0.37 + k * 2)) * (1 - night * 0.7);
      foamAdd(FOAMF, x + Math.sin(tNow * 0.3 + x) * 0.4, swh + 0.08, z, 4.6, Math.PI / 2, 0.20 + u * 0.40, kk * 1.25, (x / 3 + k) & 31);
    }
  }
}
// the aquarium hall
var GA=null,AQB=null,GCASE=null,GCASEG=null,aq=false,aqStop=0,aqLook={yaw:0,pitch:0,z:8,x:3},aqAt=null;
function readyAquarium(){
  if(GA)return;
  var AQW=AQUARIUM.build();
  GA={};
['stone', 'floor', 'sand', 'rocks', 'frame'].forEach(function (k) { GA[k] = E.upload(AQW[k]); });
GA.back = {}; for (var tk in AQW.back) GA.back[tk] = E.upload(AQW.back[tk]);
GA.surf = {}; for (tk in AQW.surf) GA.surf[tk] = E.upload(AQW.surf[tk]);
GA.glass = {}; AQUARIUM.TANKS.forEach(function (T) { var b = new E.MeshBuilder(), H = AQUARIUM.HALL, x = T.side * (H.HW - 0.22);
  var a = b.add([x, H.TY0, T.z - H.TL / 2], [0, 0]), c = b.add([x, H.TY0, T.z + H.TL / 2], [1, 0]), d = b.add([x, H.TY1, T.z + H.TL / 2], [1, 1]), f = b.add([x, H.TY1, T.z - H.TL / 2], [0, 1]); b.quad(a, c, d, f);
  GA.glass[T.id] = E.upload(b.finish()); });
AQB = {};
AQUARIUM.LIFE.forEach(function (l) { if (l.type === 'crit' || !l.n) return; var d = new Float32Array(l.n * 8); AQB[l.id] = { data:d, buf:E.makeInst(d), n:0 }; });
var caseB = new E.MeshBuilder(); E.addRotBox(caseB, -5.7, 0.75, -1.5, 1.3, 1.5, 6.4, 0, 1); E.addRotBox(caseB, -5.7, 1.52, -1.5, 1.4, 0.04, 6.5, 0, 2);
GCASE = E.upload(caseB.finish());
var glassB = new E.MeshBuilder(); (function () { var x0 = -6.35, x1 = -5.05, y0 = 1.54, y1 = 2.4, z0 = -4.7, z1 = 1.7;
  [[[x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0]], [[x0, y1, z0], [x0, y1, z1], [x1, y1, z1], [x1, y1, z0]], [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0]], [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]]].forEach(function (q) {
    var i = q.map(function (p) { return glassB.add(p, [0, 0]); }); glassB.quad(i[0], i[1], i[2], i[3]); }); })();
GCASEG = E.upload(glassB.finish());

  E.graphicsStatus.aquariumReady=true;
}
if(prewarmHarbour)readyAquarium();
__m('aquarium');
var aqBtn = document.getElementById('aq'), aqUI = document.getElementById('aqui'), aqSel = null;
// the last stop in the hall: a case by the door with everything found on the seabed
var AQ_STOPS = AQUARIUM.TANKS.concat([{ id:'finds', en:'What the sea keeps', ar:'ما يحفظه البحر', side:-1, z:-1.5 }]);
function drawCase() {
  E.draw(GCASE, [0.34, 0.26, 0.18], [0.44, 0.34, 0.24], 0);
  FW.list.forEach(function (f, i) { if (!FOUND[f.id]) return; var c = FIND_COL[f.kind];
    var an = f.kind === 'anchor';
    E.draw(GFD[f.kind], c[0], c[1], 3, { off:[-5.7, 1.56 + (f.kind === 'jar' ? 0.12 : an ? 0.33 : 0.08), -4.1 + i * 1.04, f.kind === 'weights' ? 0.95 : f.kind === 'jar' ? 0.8 : 0.85], yaw:f.kind === 'jar' ? 1.2 : an ? Math.PI / 2 : 0.5, seed:i, pheno:an ? [0, 0, 1.45, 1] : null }); });
}
var bookAlert = {en:'Discoveries not saved. Retry in Aquarium.', ar:'لم تُحفظ الاكتشافات. أعِد المحاولة في الأكواريوم.', note:'!'};
var warned = false;
function unsaved() { return AQUARIUM.encounters.pending() + findsBook.pending(); }
function aqRefresh() {
  var card = aqUI.querySelector('.card'), target = document.activeElement, scroll = card.scrollTop;
  var active = target && card.contains(target), retry = active && target.id === 'aq-save-retry';
  var key = active && target.dataset.id;
  aqCard();
  card.scrollTop = scroll;
  if (active) {
    var next = retry ? document.getElementById('aq-save-retry') || aqUI.querySelector('.next') :
      Array.prototype.find.call(card.querySelectorAll('button.chip[data-id]'), function (c) { return c.dataset.id === key; });
    if (next) next.focus({preventScroll:true});
  }
}
function updateDiscovery() {
  titleTally();
  if (unsaved()) {
    if (!warned && !aq) toastQ.unshift(bookAlert);
    warned = true;
  } else if (warned) {
    warned = false;
    var i = toastQ.indexOf(bookAlert);
    if (i >= 0) toastQ.splice(i, 1);
    if (toastEl.dataset && toastEl.dataset.book === '1') { toastEl.classList.remove('on'); toastT = 0; }
  }
  if (aq) aqRefresh();
}
findsBook.listen(updateDiscovery);
AQUARIUM.encounters.listen(updateDiscovery);
function aqCard() {
  buildAqCard();
  if (!unsaved()) return;
  aqUI.querySelector('.card').insertAdjacentHTML('afterbegin',
    '<div class="aq-pending"><span role="status"><span lang="ar" dir="rtl">لم تُحفظ بعض الاكتشافات</span><br>Unsaved discoveries</span>' +
    '<button type="button" id="aq-save-retry"><span lang="ar" dir="rtl">حفظ</span> / Retry</button></div>');
}
function buildAqCard() {
  var T = AQ_STOPS[aqStop];
  if (T.id === 'finds') { var hf = '<div class="tank"><span class="ar">' + T.ar + '</span><span class="en">' + T.en + '</span></div><div class="chips">';
    FW.list.forEach(function (f) { var L = FINDS.LORE[f.lore]; hf += FOUND[f.id] ? '<button class="chip' + (aqSel === f.id ? ' sel' : '') + '" data-id="' + f.id + '"><span class="ar">' + L.ar + '</span> ' + L.en + '</button>' : '<span class="chip unmet">· · ·</span>'; });
    hf += '</div>'; var sf = aqSel && FW.list.filter(function (f) { return f.id === aqSel; })[0];
    if (sf) hf += '<div class="fact">' + FINDS.LORE[sf.lore].t_en + '</div>';
    aqUI.querySelector('.card').innerHTML = hf; aqUI.querySelector('.count').textContent = Object.keys(FOUND).length + ' / ' + FW.list.length;
    return; }
  var here = AQUARIUM.LIFE.filter(function (l) { return l.tank === T.id; });
  var h = '<div class="tank"><span class="ar">' + T.ar + '</span><span class="en">' + T.en + '</span></div><div class="chips">';
  here.forEach(function (l) {
    if (AQUARIUM.met[l.id]) h += '<button class="chip' + (aqSel === l.id ? ' sel' : '') + '" data-id="' + l.id + '"><span class="ar">' + l.ar + '</span> ' + l.en + '</button>';
    else h += '<span class="chip unmet">· · ·</span>';
  });
  h += '</div>';
  var L = aqSel && AQUARIUM.byId[aqSel];
  if (L && L.tank === T.id) h += '<div class="fact"><i>' + L.sci + '</i> ' + L.fact + '</div>';
  else if (T.note) h += '<div class="fact">' + T.note + '</div>';
  aqUI.querySelector('.card').innerHTML = h;
  aqUI.querySelector('.count').textContent = AQUARIUM.count() + ' / ' + AQUARIUM.LIFE.length;
}
aqUI.querySelector('.card').addEventListener('click', function (e) {
  if (e.target.closest('#aq-save-retry')) {
    AQUARIUM.encounters.retry(); findsBook.retry();
    return;
  }
  var button = e.target.closest('button.chip[data-id]');
  if (!button) return;
  var id = button.dataset.id, keyboard = document.activeElement === button;
  aqSel = aqSel === id ? null : id;
  var scroll = this.scrollTop;
  aqCard();
  this.scrollTop = scroll;
  if (keyboard) {
    var replacement = Array.prototype.find.call(this.querySelectorAll('button.chip[data-id]'), function (chip) { return chip.dataset.id === id; });
    if (replacement) replacement.focus({preventScroll:true});
  }
});
function aqGo(i) { aqStop = (i + AQ_STOPS.length) % AQ_STOPS.length; aqSel = null; aqLook.yaw = 0; aqLook.pitch = 0; aqCard(); }
aqUI.querySelector('.prev').onclick = function () { aqGo(aqStop - 1); };
aqUI.querySelector('.next').onclick = function () { aqGo(aqStop + 1); };
function toggleAq() {
  transition(function () {
    aq = !aq; document.body.classList.toggle('inaq', aq); aqBtn.classList.remove('new'); if (aq) { plaque(null); tourBtn.classList.remove('on'); }
    if (aq) { aqGo(aqStop); var T = AQ_STOPS[aqStop]; aqLook.z = T.z; aqLook.x = -T.side * 2.6; }
  });
}
aqBtn.addEventListener('click', toggleAq);
function drawAquarium(dt) {
  readyAquarium();
  var H = AQUARIUM.HALL, T = AQ_STOPS[aqStop], k = 1 - Math.exp(-dt * 2.5);
  aqLook.z += (T.z - aqLook.z) * k; aqLook.x += (-T.side * (Hh > W ? 5.6 : 2.6) - aqLook.x) * k;
  var yaw = aqLook.yaw, side = T.side;
  var ex = aqLook.x, ey = 1.7, ez = aqLook.z;
  var dir = [side * Math.cos(yaw), Math.sin(aqLook.pitch) + 0.08, Math.sin(yaw)];
  var aeye = [ex, ey, ez];
  var pr = E.m4Perspective(Hh > W ? 1.05 : 0.80, W / Hh, 0.1, 200), vw = E.m4LookAt(aeye, [ex + dir[0] * 10, ey + dir[1] * 10, ez + dir[2] * 10], [0, 1, 0]);
  gl.viewport(0, 0, canvas.width, canvas.height);
  gl.clearColor(0.04, 0.08, 0.11, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  var sg = E.setG;
  sg('uProj', 'm4', pr); sg('uView', 'm4', vw); sg('uCam', '3f', aeye); sg('uRes', '2f', [canvas.width, canvas.height]);
  sg('uSunDir', '3f', norm([0.25, 1, 0.2])); sg('uSunCol', '3f', [0.70, 0.82, 0.88]);
  sg('uShadowOn', '1f', 0); sg('uSky', '3f', [0.30, 0.44, 0.50]); sg('uGround', '3f', [0.22, 0.20, 0.17]); sg('uFog', '3f', [0.05, 0.12, 0.16]); sg('uHorizon', '3f', [0.05, 0.12, 0.16]);
  sg('uFogNear', '1f', 14); sg('uFogFar', '1f', 70); sg('uTime', '1f', tNow); sg('uNight', '1f', 0); sg('uLamp', '4f', [ex, 5.5, ez, 0.25]); sg('uMoon', '4f', [0, 1, 0, 0]);
  E.draw(GA.floor, [0.44, 0.40, 0.35], [0.56, 0.51, 0.44], 3, { seed:3 });
  E.draw(GA.stone, [0.78, 0.71, 0.58], [0.88, 0.82, 0.70], 3, { seed:1 });
  E.draw(GA.frame, [0.26, 0.20, 0.13], [0.36, 0.28, 0.18], 0);
  AQUARIUM.TANKS.forEach(function (Tk) { E.draw(GA.back[Tk.id], Tk.water, Tk.water, 9); E.draw(GA.surf[Tk.id], Tk.water.map(function (v) { return Math.min(1, v * 1.5 + 0.06); }), Tk.water, 9); });
  E.draw(GA.sand, [0.72, 0.64, 0.48], [0.84, 0.76, 0.58], 17, { seed:2 });
  E.draw(GA.rocks, [0.62, 0.55, 0.42], [0.80, 0.72, 0.56], 21);
  var LY = AQUARIUM.layout(tNow);
  for (var id in LY.fish) { var B = AQB[id], a = LY.fish[id], sp = SEA.byId[id]; B.data.set(a); B.n = a.length / 8; E.fillInst(B.buf, B.data, B.n); E.drawInst(GF[id].mesh, B.buf, B.n, sp.back, sp.belly, 16, { kind:sp.kind, seed:sp.index * 1.7 }); }
  for (id in LY.plants) { var Bp = AQB[id], ap = LY.plants[id], G2 = GB[id]; Bp.data.set(ap); Bp.n = ap.length / 8; E.fillInst(Bp.buf, Bp.data, Bp.n); E.drawInst(G2.mesh, Bp.buf, Bp.n, G2.base, G2.acc, 22, { kind:G2.kind, seed:G2.kind * 3.1 }); }
  drawCase();
  var jel = [];
  LY.crit.forEach(function (c) { var K = CREATURES.KINDS[c.k]; if (c.k === 'jelly') { jel.push(c); return; } E.draw(GC[c.k], K.back, K.belly, 24, { kind:K.kind, off:[c.x, c.y, c.z, c.scale * K.scale], yaw:c.yaw, seed:c.seed, pheno:[0, 0, 0, 0] }); });
  gl.depthMask(false);
  jel.forEach(function (c) { var K = CREATURES.KINDS.jelly; E.draw(GC.jelly, K.back, K.belly, 24, { kind:3, off:[c.x, c.y, c.z, c.scale * K.scale], yaw:c.yaw, seed:c.seed, alpha:0.55 }); });
  AQUARIUM.TANKS.forEach(function (Tk) { E.draw(GA.glass[Tk.id], Tk.water.map(function (v) { return v * 1.6 + 0.05; }), Tk.water, 9, { alpha:0.22 }); });
  E.draw(GCASEG, [0.70, 0.80, 0.82], [0.8, 0.9, 0.9], 9, { alpha:0.12 });
  gl.depthMask(true);
}
// ---------- the tour: stops along the coast, each with its plaque ----------
var plq = document.getElementById('plaque'), pill = document.getElementById('pill'), tourBtn = document.getElementById('tour'), tourI = -1, plqOpen = null, nearStop = null;
function plaque(st) {
  if (st !== plqOpen) plq.scrollTop = 0;
  plqOpen = st; plq.inert = !st;
  if (!st) { plq.classList.remove('on'); nearStop = null; return; }
  plq.querySelector('.t .en').textContent = st.en; plq.querySelector('.t .ar').textContent = st.ar;
  plq.querySelector('p.en').textContent = st.t_en; plq.querySelector('p.ar').textContent = st.t_ar;
  plq.classList.toggle('sea', !!st.under); plq.classList.toggle('find', !!st.find); plq.classList.add('on'); pill.classList.remove('on');
}
function tourTo(i) {
  if (aq || diving) return;
  tourI = (i + STOPS.length) % STOPS.length; var st = STOPS[tourI];
  tourBtn.classList.add('on'); ride(false);
  goal = null;
  if (st.dayT != null) dayT = st.dayT * DAY_LEN;   // set the stop's hour on either side of a dive transition
  if (!!st.under !== dive) {
    transition(function () { setDive(!!st.under, st.cam); plaque(st); });
    return;
  }
  if (st.under) Object.assign(cam, st.cam);
  else moveCamera(st.cam);
  plaque(st);
}
tourBtn.addEventListener('click', function () { tourTo(tourI + 1); });
plq.querySelector('.pn').onclick = function () { tourTo(tourI + 1); };
plq.querySelector('.pp').onclick = function () { tourTo(tourI - 1); };
plq.querySelector('.px').onclick = function () { if (diving) return; plaque(null); tourBtn.classList.remove('on'); tourBtn.focus({preventScroll:true}); };
// ---------- the grand tour (tour.js): one long flight round everything, through the day; any touch or key pauses it ----------
var grandBtn = document.getElementById('grand'), gcap = document.getElementById('gcap'), gbar = document.getElementById('gbar'), gcapI = -1;
var grandWay = document.getElementById('gway'), grandWayPose = null, grandWayKey = '';
function grandWayUpdate(o) {
  if (o) grandWayPose = o;
  var active = TOUR.grand.on, p = grandWayPose, paused = TOUR.grand.paused;
  var visible = active && p && (paused || !p.holding);
  grandWay.hidden = !visible;
  if (!active) { grandWayPose = null; grandWayKey = ''; return; }
  if (!visible) return;
  var st = TOUR.grand.stops()[p.i], mode = paused ? 'paused' : 'travel';
  if (!st) return;
  var key = mode + ':' + p.i;
  if (key === grandWayKey) return;
  grandWayKey = key;
  grandWay.querySelector('.en').textContent = (paused ? 'Tour paused · ' : 'Travelling to · ') + st.en;
  grandWay.querySelector('.ar').textContent = (paused ? 'الجولة متوقّفة · ' : 'في الطريق إلى · ') + st.ar;
}
function grandHere() { return { e:eye.slice(), c:[cam.tx, cam.ty, cam.tz] }; }
function grandLive(kind, x, y, z) { if (kind === 'spear') { var sp = CRD.list.filter(function (p) { return p.mode === 'swim'; })[0]; if (!sp) return null; var sa = tNow * 0.05 + sp.ph; return [sp.x + Math.cos(sa) * 9, sp.y, sp.z + Math.sin(sa) * 6]; }   // crowd.js's spearfisher, on his loop
  var best = null, bd = 40; CRW.list.forEach(function (c) { if (c.k !== kind) return; var d = Math.hypot(c.x - x, c.z - z); if (d < bd) { bd = d; best = [c.x, c.y, c.z]; } }); return best; }
function grandUI() {
  var on = TOUR.grand.on, paused = on && TOUR.grand.paused;
  document.body.classList.toggle('grand', on && !paused); document.body.classList.toggle('grandp', paused);
  grandBtn.setAttribute('aria-pressed', String(on)); grandBtn.querySelector('.l').textContent = on ? 'End tour' : 'Grand tour';
  gbar.querySelector('.gpl').textContent = paused ? '▶' : '❚❚'; gbar.querySelector('.gpl').setAttribute('aria-label', paused ? 'Go on with the tour' : 'Pause the tour');
  if (!on) { gcap.classList.remove('on'); gcapI = -1; }
  grandWayUpdate();
}
function grandStart() {
  if (aq || diving || TOUR.grand.on) return;
  title.classList.add('gone'); togglePlaces(false); ride(false); plaque(null); tourBtn.classList.remove('on');
  fast = false; document.getElementById('clock').classList.remove('fast'); goal = null;
  if (dive) { dive = false; diveBtn.classList.remove('under'); diveBtn.setAttribute('aria-label', 'Go under the water'); }
  TOUR.grand.start(grandHere(), dayFraction(), grandLive); grandUI();
}
// pause (the camera is handed back where it is) or end; under the water the game is left in its own dive
function grandHalt(end) {
  if (!TOUR.grand.on) return;
  if (end) TOUR.grand.stop(); else TOUR.grand.pause();
  goal = null; idleT = 0;
  var under = eye[1] < 0;
  if (under !== dive) {
    if (under) { var d = [cam.tx - eye[0], cam.ty - eye[1], cam.tz - eye[2]], L = Math.hypot(d[0], d[1], d[2]) || 1, rr = Math.min(10, L);
      Object.assign(cam, { tx:eye[0] + d[0] / L * rr, ty:Math.min(-0.8, eye[1] + d[1] / L * rr), tz:eye[2] + d[2] / L * rr, r:rr });
      surfaceCam = { tx:cam.tx, ty:2, tz:cam.tz, yaw:cam.yaw, pitch:0.4, r:70 }; lastDivePose = null; }
    dive = under; diveBtn.classList.toggle('under', dive); diveBtn.setAttribute('aria-label', dive ? 'Come up for air' : 'Go under the water');
  }
  if (cam.r > 1150) cam.r = 1150;
  grandUI();
}
function grandGo(fn) {   // resume or skip: back out of the player's own dive first
  if (dive) { dive = false; diveBtn.classList.remove('under'); }
  fn(grandHere(), dayFraction()); grandUI();
}
function grandFrame(dt) {
  var o = TOUR.grand.frame(dt);
  if (!o) { if (!TOUR.grand.on) grandHalt(true); grandUI(); return; }
  grandWayUpdate(o);
  dayT = (o.day - Math.floor(o.day)) * DAY_LEN; idleT = 0; goal = null; follow = null;
  var dx = o.e[0] - o.c[0], dy = o.e[1] - o.c[1], dz = o.e[2] - o.c[2], r = Math.max(0.5, Math.hypot(dx, dy, dz));
  cam.tx = o.c[0]; cam.ty = o.c[1]; cam.tz = o.c[2]; cam.r = r; cam.pitch = Math.asin(clamp(dy / r, -1, 1)); cam.yaw = Math.atan2(dx, dz);
  // the caption: the place and one line, faded in as the camera arrives
  var st = o.stop, show = !!(st && o.capK);
  if (show && gcapI !== o.capI) {
    if (gcap.classList.contains('on')) gcap.classList.remove('on');
    else { gcapI = o.capI; gcap.querySelector('.t .en').textContent = st.en; gcap.querySelector('.t .ar').textContent = st.ar;
      gcap.querySelector('p.en').textContent = st.l_en; gcap.querySelector('p.ar').textContent = st.l_ar;
      gcap.classList.toggle('sea', !!st.under); gcap.classList.add('on'); }
  } else if (!show && gcap.classList.contains('on')) gcap.classList.remove('on');
  gbar.querySelector('.gc').textContent = (Math.min(o.capI, o.n - 1) + 1) + ' / ' + o.n;
}
grandBtn.addEventListener('click', function () { if (TOUR.grand.on) grandHalt(true); else grandStart(); });
addEventListener('keydown', function (e) {
  if (e.repeat || e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || typeof e.key !== 'string' || e.key.toLowerCase() !== 'g') return;
  var target = e.target;
  if (target && (target.isContentEditable || /^(INPUT|SELECT|TEXTAREA|BUTTON)$/.test(target.tagName))) return;
  if (document.body.classList.contains('photo') || aq || diving) return;
  if (TOUR.grand.on) grandHalt(true); else grandStart();
  e.preventDefault();
});
gbar.querySelector('.gpl').onclick = function () { if (TOUR.grand.paused) grandGo(TOUR.grand.resume); else grandHalt(false); };
gbar.querySelector('.gp').onclick = function () { grandGo(function (f, d) { TOUR.grand.skip(-1, f, d); }); };
gbar.querySelector('.gn').onclick = function () { grandGo(function (f, d) { TOUR.grand.skip(1, f, d); }); };
gbar.querySelector('.gx').onclick = function () { grandHalt(true); };
canvas.addEventListener('pointerdown', function () { if (TOUR.grand.on && !TOUR.grand.paused) grandHalt(false); }, true);
canvas.addEventListener('wheel', function () { if (TOUR.grand.on && !TOUR.grand.paused) grandHalt(false); }, { capture:true, passive:true });
// any other button ends the tour first, so the game is never driven two ways at once
document.addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('button'); if (TOUR.grand.on && b && b !== grandBtn && !gbar.contains(b)) grandHalt(true); }, true);
addEventListener('keydown', function (e) {
  if (!TOUR.grand.on || e.ctrlKey || e.metaKey || e.altKey) return;
  var k = e.key;
  if (k === 'Escape') { grandHalt(true); } else if (k === ' ') { if (TOUR.grand.paused) grandGo(TOUR.grand.resume); else grandHalt(false); }
  else if (TOUR.grand.paused) return;
  else if (k === 'ArrowRight' || k === 'ArrowLeft') { var dir = k === 'ArrowRight' ? 1 : -1; grandGo(function (f, d) { TOUR.grand.skip(dir, f, d); }); }
  else { grandHalt(false); return; }   // any other key pauses, and goes on to do its own thing
  e.preventDefault(); e.stopImmediatePropagation();
}, true);
pill.onclick = function () { if (nearStop && !diving) { tourI = STOPS.indexOf(nearStop); plaque(nearStop); } };
function nearPlaques() {
  if (plqOpen) return;
  var best = null, bd = 1e9;
  STOPS.forEach(function (st) { if (!!st.under !== dive) return; var d = Math.hypot(st.x - cam.tx, st.z - cam.tz); if (d < (st.under ? 25 : 45) && d < bd) { bd = d; best = st; } });
  if (best !== nearStop) { nearStop = best; if (best) { pill.innerHTML = best.en + '<span class="ar">' + best.ar + '</span>'; pill.classList.add('on'); } else pill.classList.remove('on'); }
}
// NET TO TABLE • optional, hands-on business at the existing port scale.
// Numbers and offers are a game economy, not historical prices. Ambient scenery is never stock.
var quayMarket = (function(){
  var D=document, byId=function(id){return D.getElementById('qm-'+id);};
  var panel=byId('panel'), pin=byId('pin'), enter=byId('visit'), done=byId('close'), primary=byId('primary'), extra=byId('extra'), keep=byId('keep');
  var turn=byId('turn'),waitState='';
  var titleEl=byId('caption'), line=byId('line'), tally=byId('tally'), dial=byId('dial'), hands=byId('needle');
  var active=false, current='', round=0, phase='ready', receipt=null, viewButton=null, lastUI='', refreshAt=-1, busy=false, paperOK=true, withheld=false;
  var DELIVER=[];
  var parties=[['fish counter','بسطة السمك'],['lunch kitchen','المطبخ'],['street stall','بسطة السوق']];
  var book=quayJournal.read().scale;
  function landing(){return window.BAHR_LANDING;}
  function queue(){return landing().count();}
  function reloaded(){
    book=quayJournal.read().scale;current='';round=0;phase='ready';receipt=null;lastUI='';withheld=false;
    if(active)CROWD.marketCall=null;
  }
  function hash(s){var h=2166136261;for(var i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619);}return h>>>0;}
  function quote(lot,r){
    var h=hash(lot.id), b=(h%3+r)%3, supply=book.byBuyer[b], q=2+((hash(lot.id+'-'+r)>>>6)%5), premium=(lot.kg>=30?1:0);
    // A counter that has already bought much more stock than the other two bids less.
    var min=Math.min.apply(Math,book.byBuyer);return {buyer:b,unit:Math.max(1,q+premium-(supply-min>=80?2:0)),kg:lot.kg};
  }
  function settle(lot,s){var l=landing();if(!l||busy||!quayJournal.validSlip(s))return false;
    var live=l.peek();if(!live||live.id!==s.id||live.kg!==s.kg)return false;
    busy=true;
    try{
      if(!l.settle(s)){withheld=s.buyer===3?'keep':'sell';return false;}
      book=quayJournal.read().scale;
      withheld=false;receipt=s;phase='receipt';CROWD.marketCall=null;
      if(DELIVER.length<6)DELIVER.push({age:0,buyer:s.buyer,boat:lot.boat});
      return true;
    }finally{busy=false;}
  }
  function inRange(){return Math.hypot(cam.tx-CROWD.AUC[0],cam.tz-CROWD.AUC[1])<15&&cam.r<55;}
  function near(){return Math.hypot(cam.tx-CROWD.AUC[0],cam.tz-CROWD.AUC[1])<48&&cam.r<115;}
  function excluded(){return aq||dive||diving||TOUR.grand.on||D.body.classList.contains('photo');}
  function visit(){
    if(aq||diving||TOUR.grand.on||D.body.classList.contains('photo'))return false;
    viewButton=D.activeElement;
    if(dive)setDive(false);
    ride(false);togglePlaces(false);plaque(null);tourBtn.classList.remove('on');title.classList.add('gone');
    var x=CROWD.AUC[0],z=CROWD.AUC[1];moveCamera({tx:x+.3,ty:2.65,tz:z-.4,r:Hh>W?14:12.5,yaw:2.96,pitch:.37});
    active=true;panel.hidden=false;D.body.classList.add('qm-working');done.focus({preventScroll:true});update(true);return true;
  }
  function close(focus){active=false;panel.hidden=true;D.body.classList.remove('qm-working');CROWD.marketCall=null;
    if(focus&&viewButton&&viewButton.focus&&!viewButton.hidden)viewButton.focus({preventScroll:true});}
  function plain(el,t){if(el.textContent!==t)el.textContent=t;}
  function bilingual(el,en,ar){plain(el.querySelector('.qm-en'),en);plain(el.querySelector('.qm-ar'),ar);}
  function action(el,en,ar,on){el.hidden=!on;if(on)bilingual(el,en,ar);}
  function update(force){
    if(!force&&tNow<refreshAt)return;refreshAt=tNow+.20;
    book=quayJournal.read().scale;
    var state=quayJournal.status();
    paperOK=!state;
    var l=landing(),ct=queue(), available=!excluded(), p=openTime(), arrived=inRange();
    byId('shift').hidden=!active||busy||!(phase==='receipt'||ct===0);
    if(active&&(!available||follow||plqOpen||!placePanel.hidden||(!goal&&!near()))){close(false);}
    var showPin=available&&!active&&!follow&&!plqOpen&&placePanel.hidden&&near();
    pin.hidden=!showPin;
    if(showPin){plain(pin,ct?'⚖ '+ct+' · To the scales / إلى الميزان':'⚖ Fish scales / ميزان السمك');}
    if(!active)return;
    var lot=l&&l.peek();
    if(phase!=='receipt'&&(lot?lot.id:'')!==current){phase='ready';round=0;current=lot?lot.id:'';withheld=false;CROWD.marketCall=null;}
    var key=[ct,current,phase,round,p,arrived,book.boxes,state,receipt&&receipt.id].join('|');if(!force&&key===lastUI)return;lastUI=key;
    action(primary,'','',false);action(extra,'','',false);action(keep,'','',false);
    var hadTurn=turn&&D.activeElement===turn;
    if(turn)turn.hidden=true;waitState='';
    if(hadTurn&&quayJournal.editable())done.focus({preventScroll:true});
    var kg=phase==='receipt'&&receipt?receipt.kg:lot&&phase==='bidding'?lot.kg:0;
    hands.style.transform='rotate('+(-65+kg/40*130)+'deg)';plain(dial.querySelector('.qm-weight'),kg+' kg');
    var sold='Sold '+book.soldKg+' kg · home '+book.sharedKg+' kg · '+book.credit+' game credits';
    var ar='مُباع '+book.soldKg+' كغ · للبيت '+book.sharedKg+' كغ · '+book.credit+' نقطة لعب';
    var hint={session:['session only','لهذه الجلسة فقط'],retry:['not saved','لم يُحفظ'],other:['waiting','في الانتظار'],paused:['waiting paused','الانتظار متوقّف'],denied:['access unavailable','الوصول غير متاح'],protected:['record protected','السجلّ محمي'],unreadable:['record unavailable','السجلّ غير متاح']}[state];
    bilingual(tally,sold+(hint?' · '+hint[0]:''),ar+(hint?' · '+hint[1]:''));
    if(!quayJournal.editable()){
      CROWD.marketCall=null;
      if(state==='other'){
        bilingual(titleEl,'Waiting for the quay','بانتظار دورك على الرصيف');
        bilingual(line,'Hide or close the other tab. The scales will open here automatically.','أخفِ النافذة الأخرى أو أغلقها. سيفتح الميزان هنا تلقائيًا.');
        if(turn)action(turn,'Cancel wait','إلغاء الانتظار',true);
      }else if(state==='paused'){
        bilingual(titleEl,'Waiting paused','توقّف الانتظار');
        bilingual(line,'You can keep exploring. Rejoin when you want to use the scales.','يمكنك متابعة التجوّل. عُد إلى الدور لاستعمال الميزان.');
        if(turn)action(turn,'Rejoin queue','العودة إلى الدور',true);
      }else if(state==='denied'||state==='unreadable'){
        bilingual(titleEl,'Quay unavailable','الرصيف غير متاح الآن');
        bilingual(line,'Nothing has been sold or changed. Retry access to this record.','لم يتم أيّ بيع أو تغيير. أعِد محاولة فتح السجلّ.');
        if(turn)action(turn,'Retry access','أعِد المحاولة',true);
      }else{
        bilingual(titleEl,'Quay record protected','سجلّ الرصيف محمي');
        bilingual(line,'The saved record cannot be opened. It has not been replaced.','تعذّر فتح السجلّ المحفوظ. لم نَستبدِله.');
      }
      if(turn&&!turn.hidden){waitState=state;if(hadTurn)turn.focus({preventScroll:true});}
      return;
    }
    if(phase==='receipt'&&receipt){var s=receipt,home=s.buyer===3;
      bilingual(titleEl,home?'Set aside for home':'Sold to the '+parties[s.buyer][0],home?'حصة البيت':'بيع إلى '+parties[s.buyer][1]);
      bilingual(line,home?s.kg+' kg for the household.':s.kg+' kg × '+s.pay/s.kg+' = '+s.pay+' credits to the boat.',home?s.kg+' كغ للبيت.':s.kg+' كغ × '+s.pay/s.kg+' = '+s.pay+' نقطة للمركب.');
      action(primary,ct?'Next crate ('+ct+')':'Back to the quay',ct?'الصندوق التالي ('+ct+')':'العودة إلى الرصيف',true);return;
    }
    if(!lot){bilingual(titleEl,'The empty scale','الميزان فارغ');
      bilingual(line,'Ride a lit boat at night, haul sardines, then follow it back. The fish on the counters belong to other crews.','اركب مركباً مضاءً ليلاً، واسحب شبكة السردين ثم عُد معه. السمك المعروض هنا لطواقم أخرى.');return;}
    if(!arrived){bilingual(titleEl,'Approaching the scales…','نقترب من الميزان…');bilingual(line,'Your crate stays on the quay.','صندوقك ينتظر على الرصيف.');return;}
    if(!p){CROWD.marketCall=null;bilingual(titleEl,'Crates wait on ice','الصناديق على الثلج');bilingual(line,'Buyers return at dawn. Use the clock to let the night pass.','يعود المشترون عند الفجر. استخدم الساعة لتسريع مرور الليل.');return;}
    var desc=lot.kg+' kg sardines · boat '+lot.boat+' · '+ct+' crate'+(ct===1?'':'s')+' on quay';
    var descAr=lot.kg+' كغ سردين · مركب '+lot.boat+' · الصناديق على الرصيف: '+ct;
    if(phase!=='bidding'){bilingual(titleEl,desc,descAr);bilingual(line,p===1?'Put your first crate on the scale. One caller, up to three offers.':'The dawn ring has dispersed. The counter buys directly.',p===1?'ضَع الصندوق الأول على الميزان. منادٍ واحد وثلاثة عروض على الأكثر.':'انتهى مزاد الفجر. تشتري البسطة مباشرةً.');action(primary,'Weigh crate','زِن الصندوق',true);return;}
    if(p===2)round=0;
    var q=quote(lot,round);if(p===2){q.buyer=0;q.unit=2+(lot.kg>=30?1:0);}
    CROWD.marketCall=p===1?{bid:q.buyer}:null;
    bilingual(titleEl,q.kg+' kg · '+parties[q.buyer][0]+' offers '+q.unit+'/kg',q.kg+' كغ · '+parties[q.buyer][1]+' تعرض '+q.unit+' نقطة للكيلو');
    bilingual(line,p===2?'Counter price in game credits.':round<2?'Take this offer or release it to hear the next buyer.':'Last call. Take this offer or keep the fish for home.',p===2?'سعر البسطة بنقاط اللعبة.':round<2?'اقبل العرض أو اتركه لسماع المشتري التالي.':'النداء الأخير. اقبل العرض أو خذ السمك للبيت.');
    if(withheld==='keep')bilingual(line,'Not saved. Your crate is still here. Tap Keep for home to retry.','لم يُحفظ الاختيار. صندوقك هنا. اضغط «احفظه للبيت» لإعادة المحاولة.');
    else if(withheld)bilingual(line,'Sale not saved. Your crate is still on the scale; retry when storage is available.','لم يُحفظ البيع. صندوقك ما زال على الميزان. أعِد المحاولة عند توفّر مساحة.');
    action(primary,'Sell · '+(q.kg*q.unit),'بِع · '+q.kg*q.unit,true);action(extra,'Next call','النداء التالي',p===1&&round<2);action(keep,'Keep for home','احفظه للبيت',true);
  }
  function openTime(){var t=dayFraction();return t>.19&&t<.36?1:t>=.36&&t<.70?2:0;}
  function press(mode){
    if(!active||excluded()||busy||!quayJournal.editable())return;
    if(phase==='receipt'){if(mode==='primary'){phase='ready';receipt=null;round=0;current='';if(!queue()){close(true);return;}}update(true);return;}
    if(!inRange()||!openTime())return;
    var l=landing(),lot=l&&l.peek();if(!lot||current!==lot.id){update(true);return;}
    if(mode==='primary'&&phase==='ready'){phase='bidding';round=0;update(true);return;}
    if(phase!=='bidding')return;
    if(mode==='extra'){if(openTime()===1&&round<2)round++;update(true);return;}
    // Re-evaluate session at the tap. At the dawn/day boundary never accept a quote the player didn't see.
    var q=quote(lot,round), p=openTime();if(p===2){q.buyer=0;q.unit=2+(lot.kg>=30?1:0);}
    if(mode==='primary'&&primary.querySelector('.qm-en').textContent!=='Sell · '+q.kg*q.unit){update(true);return;}
    if(mode==='primary'&&titleEl.querySelector('.qm-en').textContent!==q.kg+' kg · '+parties[q.buyer][0]+' offers '+q.unit+'/kg'){update(true);return;}
    settle(lot,{id:lot.id,kg:lot.kg,pay:mode==='keep'?0:lot.kg*q.unit,buyer:mode==='keep'?3:q.buyer});update(true);
  }
  function draw(dt,eye,under,fr){
    if(!DELIVER.length)return;
    var d=DELIVER[0];d.age+=dt;if(d.age>8){DELIVER.shift();return;}
    var X=CROWD.AUC[0],Z=CROWD.AUC[1],u=Math.min(1,d.age/7), a=d.buyer===0?X+11:d.buyer===1?X-10:d.buyer===2?X+6:X-7;
    var x=mix(X+1.6,a,u),z=mix(Z+1,HARBOUR.quayBack(a)-2.8,u);
    if(under||Math.hypot(x-eye[0],z-eye[2])>80||!E.sphereIn(fr,x,2.7,z,3))return;
    var porter=CRD.list.find(function(i){return i.mode==='porter';});if(!porter||!CRD.auc)return;
    var py=Math.atan2(a-(X+1.6),HARBOUR.quayBack(a)-2.8-(Z+1)),foot=Math.floor(d.age*2.4)%2?'walkA':'walkB';
    var off=[x,1.7,z,1];PEOPLE.drawPerson(CRD.meshes,porter.w,off,py,u<1?'carry':'down',u<1?foot:null);
    var drop=u<1?0:Math.max(0,(d.age-7))*.9;
    var o={off:[x,1.7-drop,z,1],yaw:py};E.draw(CRD.auc.shoulder,[.17,.45,.52],[.24,.56,.61],0,o);E.draw(CRD.auc.shoulderIce,[.78,.85,.88],[.94,.96,.98],7,o);
  }
  // Market state cannot wait on a slow WebGL frame or a suspended animation clock.
  // Repaint only on ownership changes, without advancing the scene or making a sale.
  quayJournal.onWriter(function(){if(active&&!D.hidden)update(true);});
  if(turn)turn.addEventListener('click',function(){
    if(active&&!busy&&!turn.hidden&&!excluded())quayJournal.switchWait(waitState);
  });
  enter.addEventListener('click',visit);pin.addEventListener('click',visit);done.addEventListener('click',function(){close(true);});
  primary.addEventListener('click',function(){press('primary');});extra.addEventListener('click',function(){press('extra');});keep.addEventListener('click',function(){press('keep');});
  panel.addEventListener('keydown',function(e){if(e.key==='Escape'){e.preventDefault();close(true);}});
  function leaveForShift(){if(!active||busy||!(phase==='receipt'||queue()===0))return false;close(false);return true;}
window.BAHR_MARKET={visit:visit,leaveForShift:leaveForShift,state:function(){return {soldKg:book.soldKg,sharedKg:book.sharedKg,credit:book.credit,stockCount:queue(),open:active};}};
  return {update:update,draw:draw,reloaded:reloaded,holdClock:function(){return active&&!excluded()&&openTime()>0&&(queue()>0||phase==='receipt');}};
})();

// ---------- draw ----------
// A shift is an imagined port-side errand, not a reconstruction of an individual's job.
// All stops are public roadside meeting points, not invented market or workshop footprints.
// No catch, kg, bidder credit, or simulated money is created by this route.
var shiftWork=(function(){
 'use strict';
 var D=document,by=function(s){return D.getElementById(s);},startButton=by('shift-start'),
     task=by('shift-task-strip'),taskName=by('shift-task-title'),taskWay=by('shift-task-way'),
     actionButton=by('shift-do'),statusNote=by('shift-task-note'),exit=by('street-exit');
 var live=false,phase=0,lastStepAt=-1e9,elapsedUI=0,elapsedSave=0,mem=null,
     oldExit='',lastScene='',savedPose='',cachedStops=null,feedbackUntil=0,roamClock=null,lookout=false,priorEvening=null,lookButton=by('finale-lookout'),evidenceButton=by('finale-evidence');
 // Phase is the sole mission cursor: six handoffs (0..5), then completion (6).
 // Parallel arrays below share that index. Do not infer phase from cargo or UI.
 var LEGS=['quay','market','market','bench','bench','quay','done'],
     SCENES=['pickup','market','twine','twine','return','return','closed'],
     CARGO=['nothing','iced fish crate','nothing','net twine','nothing','empty crate','nothing'],
     ITEMS=['01 / 03','01 / 03','02 / 03','02 / 03','03 / 03','03 / 03','03 / 03'];
 // Retain these established seam names: travel, save ledger, and visual life.
 // Resolve on demand because the standalone page may install save/life later.
 function T(){return window.BahrShiftTravel;}
 function S(){return window.BahrShiftSave;}
 function V(){return window.BahrShiftLife;}
 function str(el,v){if(el.textContent!==v)el.textContent=v;}
 function now(){return typeof performance!=='undefined'&&performance.now?performance.now():Date.now();}
 function fraction(){return ((dayT%DAY_LEN)+DAY_LEN)%DAY_LEN/DAY_LEN;}
 function period(){var v=V(),q=v&&v.phase?v.phase(fraction()):null;if(q)return q==='closed'?'night':q==='packing'?'dusk':q;var h=fraction()*24;return h<5.6||h>=19.1?'night':h<7.6?'dawn':h<16.8?'day':'dusk';}
 function titleFor(){return ['Collect the iced crate','Fish crate → market trolley','Pick up the spool','Twine → net bench','Collect the empty crate','Empty crate → dispatch','Shift complete'][phase];}
 function actFor(){var p=period();
  return [p==='night'?'Lift the crate from the ice rack':'Lift the iced crate',
    p==='dawn'?'Pass crate to the buyer':p==='night'?'Stow crate in ice':'Set crate on trolley',
    p==='night'?'Take the tagged spool':'Take the net twine',
    p==='night'?'Stow twine by the folded net':p==='dusk'?'Pass twine before packing up':'Pass the green twine',
    'Lift the empty crate','Stack the empty crate','Keep walking'][phase];
 }
 function spot(){return phase===6||!cachedStops?null:cachedStops[LEGS[phase]]||null;}
 function reach(){return 2.8;}
 function atSpot(){return !!(T()&&T().state().mode==='foot'&&T().near(LEGS[phase],reach()));}
 function data(){return {mission:{phase:phase,leg:LEGS[phase]},travel:T().state(),clock:fraction()*DAY_LEN,complete:phase===6};}
 function syncPlaces(){var r=mem||(S()&&S().read()),has=!!(r&&r.mission&&!r.complete);
   str(by('shift-start-en'),live?'On Al-Rashid':has?'Continue A Day on Al-Rashid':r&&r.complete?'Start another day on Al-Rashid':'A Day on Al-Rashid');
   str(by('shift-start-ar'),has?'تابع يومك في شارع الرشيد':'يوم في شارع الرشيد');
 }
 // Capture session memory before attempting durable storage. A denied write
 // must not prevent same-session resume. savedPose only throttles repeat writes;
 // it is not the serialized record and deliberately rounds x/z to whole metres.
 function checkpoint(){
  if(!live||!T()||!T().state().active)return false;
  var record=data();
  mem=record;
  savedPose=[record.mission.phase,record.travel.mode,record.travel.stop,
    Math.round(record.travel.x),Math.round(record.travel.z),!!record.travel.parked].join('|');
  elapsedSave=0;
  return S()?S().write(record):false;
 }
 function periodLine(){
   var p=period();if(phase===0)return p==='dawn'?'The first crates are going out.':p==='night'?'The dispatch rack holds a crate on ice.':'The crate on ice is bound for the market trolley.';
   if(phase===1)return p==='dawn'?'A buyer lifts a hand for the crate.':p==='night'?'The receiving rack keeps the fish on ice.':p==='dusk'?'The receiver is packing up; there is still room.':'The market receiver has cleared the trolley.';
   if(phase===2)return 'The fish is off your hands. Take a moment by the trolley, then carry twine back to the net bench.';
   if(phase===3)return p==='night'?'The bench is closed; leave the spool by the folded net.':p==='dusk'?'The net is coming off the spar.':'The next run of mesh needs green twine.';
   if(phase===4)return 'Stay beside the net as long as you like. The empty crate can go back with you.';
   if(phase===5)return 'Nest it with the empties at the dispatch bay.';
   return 'Fish delivered. Twine at the bench. Crate returned.';
 }
 function scene(){
  var goalStop=spot(),life=V();
  if(!life)return;
  if(!live||!goalStop){life.clear(phase===6&&live);lastScene='';return;}
  var sceneKey=phase+'|'+goalStop.x+'|'+goalStop.z;
  if(lastScene===sceneKey)return;
  lastScene=sceneKey;
  life.setScene({stage:SCENES[phase],x:goalStop.x,z:goalStop.z,site:LEGS[phase]});
 }
 function ui(force){
  if(!live)return;var tr=T().state();if(!tr.active){travelClosing();return;}
  var p=spot(),can=phase===6||atSpot(),dist=p?Math.hypot(tr.x-p.x,tr.z-p.z):0,drive=tr.mode==='drive';
  var near=dist<13,place=LEGS[phase]==='quay'?'dispatch bay':LEGS[phase]==='market'?'market receiving point':'net bench',
      way=phase===6?(lookout?'Boats on the water, lights along the quay.':'The day\'s work is done. Stay on the street or watch the coast in the evening.'):
      can?periodLine():drive?(tr.parked?'Get out and walk to ':near?'Pull into the marked bay, then walk to ':'Drive toward ')+place:
      (p.x>=tr.x?'Forward':'Back')+' · '+Math.max(1,Math.ceil(dist))+' m to '+place;
  if(!can&&drive&&!tr.parked&&!near&&p)way+=' · '+Math.ceil(dist)+' m';
  if(!can&&!drive&&dist>45&&tr.parked&&Math.hypot(tr.x-tr.carX,tr.z-tr.carZ)<13)way+=' · or take the car';
  str(taskName,ITEMS[phase]+'  '+titleFor());str(taskWay,way);
  actionButton.disabled=!can;
  actionButton.hidden=!can;str(actionButton,actFor());
  lookButton.hidden=phase!==6;str(lookButton,lookout?'Back to the quay':'Evening lookout');
  evidenceButton.hidden=!(window.BAHR_FINALE_EVIDENCE&&(phase===2||phase===4));
  by('shift-tr-controls').hidden=lookout;
  if(phase===6)str(taskName,lookout?'Al-Rashid at evening':'The last crate is home');

  var note='';
  if(now()<feedbackUntil)note=['','Crate lifted. Walk or take the hatchback.','The crate is off your hands.','Spool aboard. Bring it back to the green net.','Twine delivered.','One empty crate for dispatch.','All three errands finished.'][phase];
  else if(phase<6)note=CARGO[phase]==='nothing'?(phase===0?'Illustrative shift · Al-Rashid roadside dispatch':'Hands free'):'Carrying: '+CARGO[phase];
  var temp=!S()||!S().status().persistent;statusNote.classList.toggle('shift-volatile',temp);if(temp)note+=(note?' · ':'')+'This session only';
  str(statusNote,note);
  // Keep live regions stable: navigation distance is deliberately not aria-live.
  exit.setAttribute('aria-label',phase===6?'Leave and return to your previous view':'Pause and leave this shift');str(exit,phase===6?'Leave ×':'Pause ×');
 }
 // UI refresh is throttled independently from save checks. ui() can close a
 // stale travel session, so the second live guard is intentional, not redundant.
 function frame(dt){
  if(!live)return;
  elapsedUI+=dt;elapsedSave+=dt;
  if(elapsedUI<.15)return;
  elapsedUI=0;ui(false);
  if(live&&elapsedSave>=5){
   var travelState=T().state(),poseKey=[phase,travelState.mode,travelState.stop,
     Math.round(travelState.x),Math.round(travelState.z),!!travelState.parked].join('|');
   if(poseKey!==savedPose)checkpoint();else elapsedSave=0;
  }
 }
 function openRecord(rec){
  if(live||!T())return false;
  var started=false,resuming=rec&&rec.mission&&!rec.complete,previousClock=dayT;
  if(resuming&&rec.travel)started=T().restore(rec.travel);
  // A failed restore is not permission to restart at the quay. Another activity
  // may own the camera; leave the existing checkpoint intact and return false.
  if(!resuming)started=T().start('quay');
  if(!started)return false;
  phase=resuming?Math.max(0,Math.min(5,rec.mission.phase|0)):0;
  roamClock=previousClock;
  dayT=resuming&&Number.isFinite(rec.clock)?Math.max(0,Math.min(DAY_LEN,rec.clock)):DAY_LEN*(6.25/24);
  // Only an explicit successful new start replaces a completed day's ledger.
  if(!resuming&&rec&&rec.complete&&S())S().clear();
  cachedStops=T().stops();live=true;lookout=false;priorEvening=null;D.body.classList.add('bahr-finale-active');oldExit=exit.textContent||'Exit ×';task.hidden=false;D.body.classList.add('bahr-shift');
  feedbackUntil=0;lastStepAt=-1e9;elapsedUI=0;elapsedSave=0;lastScene='';
  scene();ui(true);checkpoint();syncPlaces();return true;
 }
 function start(){return openRecord(mem||(S()&&S().read()));}
 // Location + debounce guard each handoff before any phase mutation. Advancing
 // exactly once then checkpointing keeps visual handoff and saved phase aligned.
 function action(){
  if(!live||!T().state().active||now()-lastStepAt<650)return false;
  if(phase===6){
   if(lookout){lookout=false;if(priorEvening!==null)dayT=priorEvening;priorEvening=null;}
   return T().continueOnFoot();
  }
  if(!atSpot())return false;
  lastStepAt=now();var vis=V();if(vis)vis.handoff();phase++;
  feedbackUntil=now()+2700;scene();ui(true);checkpoint();syncPlaces();return true;
 }
 // Persist the actual shift clock, not the optional evening presentation clock.
 // Checkpoint precedes live=false and travel teardown; only then restore roam/UI.
 function travelClosing(){
  if(!live)return;
  if(window.BAHR_FINALE_EVIDENCE)window.BAHR_FINALE_EVIDENCE.hide(false);
  if(lookout&&priorEvening!==null)dayT=priorEvening;
  lookout=false;priorEvening=null;
  checkpoint();
  live=false;
  D.body.classList.remove('bahr-finale-active');by('finale-way-pin').hidden=true;
  if(roamClock!==null){dayT=roamClock;roamClock=null;}
  task.hidden=true;D.body.classList.remove('bahr-shift');
  str(exit,oldExit||'Exit ×');
  exit.removeAttribute&&exit.removeAttribute('aria-label');
  if(V())V().clear();
  lastScene='';syncPlaces();
 }
 function pause(){if(!live)return false;travelClosing();T().close();return true;}
 function state(){return {active:live,phase:phase,leg:LEGS[phase],cargo:CARGO[phase],goal:spot(),complete:phase===6};}
 lookButton.addEventListener('click',function(){
   if(!live||phase!==6||now()-lastStepAt<650)return;
   if(lookout){lookout=false;if(priorEvening!==null)dayT=priorEvening;priorEvening=null;}
   else{lookout=true;priorEvening=dayT;dayT=DAY_LEN*(20.5/24);goal=null;}
   ui(true);
 });
 evidenceButton.addEventListener('click',function(){
   if(!live||!window.BAHR_FINALE_EVIDENCE)return;
   if(phase===2||phase===4)window.BAHR_FINALE_EVIDENCE.show('homes',evidenceButton);
 });
 startButton.addEventListener('click',start);actionButton.addEventListener('click',action);
 by('qm-shift').addEventListener('click',function(){
   // Starting a different task must never close an unsettled sale or claim a lot.
   if(!window.BAHR_MARKET||!window.BAHR_MARKET.state().open)return;
   if(window.BAHR_MARKET.leaveForShift&&window.BAHR_MARKET.leaveForShift())start();
 });
 // Don't register global key shortcuts. Native focus/Enter works; original camera controls keep their own keys.
 window.BahrShiftWork={state:state,start:start,action:action,pause:pause,resume:start,travelClosing:travelClosing,checkpoint:checkpoint,frame:frame,looking:function(){return live&&lookout;}};
 // Save can be injected after this script; it and travel are looked up at interaction time.
 by('places-toggle').addEventListener('click',syncPlaces);
 return window.BahrShiftWork;
})();

var tNow = 0, last = performance.now();
var SEA_DEEP = [0.025, 0.16, 0.28], SEA_SHALLOW = [0.13, 0.55, 0.56];
document.addEventListener('visibilitychange',function () { slowT=slowT2=0; probeSkipInterval=true; down=pinch=null; last=performance.now(); });
var UW_BED = [0, 0];
var audioWorld = { bedAt:SEABED.bedAt, coast:BAHR_MAP.coast, breakwaters:BAHR_MAP.shore, boats:WD.boats,
  gulls:GUL.list, animals:CRW.list, castNets:CASTNET.men, groundY:HARBOUR.groundY,
  swell:HISTORIC_PORT.swell, crowd:crowdNear, spray:SPRAY };
function updateHarbourSound(dt) {
  if (aq) {
    SEASOUND.tick(dt, { under:true, day:0, height:0, depth:2 });
    return;
  }
  streetRound.footAudio(audioWorld);
  audioWorld.eye = eye; audioWorld.yaw = cam.yaw; audioWorld.riding = follow;
  audioWorld.time = tNow; audioWorld.leap = LEAP.a; audioWorld.haul = HAUL.anim;
  audioWorld.dx = dayFraction(); audioWorld.fast = fast; audioWorld.lures = LURES;   // the hour (power rota, prayers), the lamp boats at work
  SEASOUND.tick(dt, { under:eye[1] < 0, day:1 - S0night(dayFraction()), height:Math.max(0, eye[1]),
    depth:Math.max(0, -eye[1]), world:audioWorld });
}
function frame(now) {
  if (E.graphicsStatus.lost) return;
  try { renderHarbourFrame(now); E.graphicsStatus.firstFrameComplete=true; }
  catch(error) {
    if (!E.graphicsStatus.shaderFailure) throw error;
    stopHarbourGraphics(true);
  }
}
function renderHarbourFrame(now) {
  var pf=probeHot&&!document.hidden; if(pf)probeStart(now,Math.max(0,now-last));
  var elapsed=Math.max(0,(now-last)/1000), dt=Math.min(.1,elapsed); last=now; tNow+=dt; E.setCull(null);
  // Use real visible frame times to distinguish sustained strain from one stalled frame.
  if (WATERQ && !manualWater && !aq && !document.hidden) {
    var sample=Math.min(elapsed,1);
    slowT = elapsed>1/28 ? slowT+sample : Math.max(0,slowT-sample*2);
    if (slowT>=3) {
      setWater(0,'automatic');
      toastQ.push({ ar:'ماء أخفّ ليبقى البحر سلساً', en:'Switched to lighter water', note:'tap the wave button for fine' });
    }
  } else slowT=0;
  // past light water, two more steps for a device that still can't keep up: sharp pixels go first, then the far small things
  if (!WATERQ && !aq && !document.hidden && window.LOADK > .7) {
    var sample2=Math.min(elapsed,1);
    slowT2 = elapsed>1/26 ? slowT2+sample2 : Math.max(0,slowT2-sample2*2);
    if (slowT2>=4) {
      slowT2=0;
      if (DPRCAP>1.01 && (window.devicePixelRatio||1)>1.01) { DPRCAP=1; resize(); }
      else window.LOADK=.65;
    }
  }
  if (!aq) toastStep(dt);
  if(!aq) SEASOUND.reception.clock(dayFraction(),false);
  if (SEASOUND.on) updateHarbourSound(dt);
  if (aq) { if(pf)probeMark(2); drawAquarium(dt); if(pf){probeMark(6);probeEnd()} requestAnimationFrame(frame); return; }
  dayT += dt * fishingDayRate();
  if (TOUR.grand.on) grandFrame(dt);
  var dx = dayFraction();
  if(streetRound.active()) streetRound.before(dt);
  roadTraffic.step(dt,dx);
  if(streetRound.active()) streetRound.after(dt);
  shiftWork.frame(dt);
  if (goal) { var k = 1 - Math.exp(-dt * 3); for(var pi=0;pi<cameraPoseKeys.length;pi++){var f=cameraPoseKeys[pi];cam[f]+=(goal[f]-cam[f])*k;} }
  var clockAngle=Math.round((dx*360+180)*2); if(cachedClockHand&&clockAngle!==lastClockHalfDegree){lastClockHalfDegree=clockAngle;cachedClockHand.setAttribute('transform','rotate('+(clockAngle*.5)+' 15 15)');}
  idleT += dt; if (idleT > 60 && !aq && !diving && !dive && !follow && !goal && !TOUR.grand.on && !streetRound.active() && !document.body.classList.contains('photo') && !document.body.classList.contains('bahr-finale-active') && !(userMotion&&userMotion.matches)) cam.yaw += dt * 0.035 * Math.min(1, (idleT - 60) / 6);
  // the fleet moves with the day
  FLEET.forEach(function (bo) {
    var p = fleetPos(bo, dx);
    if (follow===bo) { cam.tx+=p.x-bo.x; cam.tz+=p.z-bo.z; }
    bo.x=p.x; bo.z=p.z; bo.yaw=p.yaw;
    bo.out=p.out; bo.atSea=p.out>0.5; bo.moving=p.moving; bo.power=p.power;
    bo.distance=p.distance; bo.direction=p.direction;
  });
  FARLINE.forEach(function (bo) { var p = fleetPos(bo, dx);
    bo.x = p.x; bo.z = p.z; bo.yaw = p.yaw; bo.out = p.out; bo.moving = p.moving; bo.atSea = p.out > 0.5;
    bo.power=p.power; bo.distance=p.distance; bo.direction=p.direction; bo.shown = p.moving || p.out > 0; });
  camera();
  positionPlacePin(); if(streetRound.active())streetRound.pin(); quayMarket.update(false);
  var S = look(dx);
  // lamp boats on their grounds at night: where the sardines gather
  var lampK = lampStrength(dx);
  var oldLures=LURES; LURES=spareLures; spareLures=oldLures; LURES.length=0;
  if (lampK > 0) {
    if (follow && follow.atSea && !follow.moving) LURES.push([follow.x, follow.z, lampK, follow]);
    FLEET.forEach(function (bo) { if (bo !== follow && bo.atSea && !bo.moving) LURES.push([bo.x, bo.z, lampK, bo]); });
  }
  haulStep(dt, lampK, document.hidden ? 0 : elapsed);
  if(pf)probeMark(2);
  shadowT += dt;
  if (sm) {
    var sw = shadowWant(), moved = Math.hypot(sw.x - SHB.x, sw.z - SHB.z) > SHB.h * 0.22 || Math.abs(sw.h - SHB.h) > 1;
    if (moved && shadowT > (coarse ? 0.3 : 0.15)) SHB.want = sw;
    if (SHB.want || shadowT > (fast ? 0.6 : 3) || S.dir[0] * castDir[0] + S.dir[1] * castDir[1] + S.dir[2] * castDir[2] < 0.9995) castShadows(S.dir);
  }
  if(pf)probeMark(3);
  var under = eye[1] < 0, lit = 1 - S.night * 0.68;
  var lampOn = smooth((S.night - .05) / .5) + S.gold * .15;
  // under the water: everything fades into green-blue, the light comes down from above
  // the water's own colour from inside: olive-green over the seagrass, pale and warm over bare sand in the shallows, blue as it deepens
  var bedHere = SEABED.bedAt(eye[0], eye[2]), gHere = HARBOUR.groundY(eye[0], eye[2]), sandHere = (1 - bedHere.grass) * (1 - bedHere.rock) * clamp((gHere + 9) / 6, 0, 1);
  if (!under || UW_BED[0] < 0) { UW_BED[0] = under ? bedHere.grass : -1; UW_BED[1] = sandHere; }   // a fresh dive starts in the right water
  else {
    // Preserve the old 60 Hz response at every rate, using capped simulation time.
    var uwBlend=1-Math.pow(.97,60*dt);
    UW_BED[0]+=(bedHere.grass-UW_BED[0])*uwBlend;UW_BED[1]+=(sandHere-UW_BED[1])*uwBlend;
  }
  var uwBase = lerp3(lerp3([0.06, 0.33, 0.37], [0.07, 0.31, 0.22], Math.max(0, UW_BED[0]) * 0.8), [0.13, 0.42, 0.40], UW_BED[1] * 0.7);
  var UW = lerp3(lerp3(lerp3(uwBase, [0.025, 0.16, 0.34], clamp(-eye[1] / 10, 0, 0.8)), [0.12, 0.27, 0.28], S.gold * 0.6), [0.10, 0.22, 0.40], S.night).map(function (c) { return c * lit; });
  gl.viewport(0, 0, canvas.width, canvas.height);
  if (under) gl.clearColor(UW[0], UW[1], UW[2], 1); else gl.clearColor(S.hor[0], S.hor[1], S.hor[2], 1);
  gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  var sg = E.setG;
  sg('uProj', 'm4', proj); sg('uView', 'm4', view); sg('uCam', '3f', eye); sg('uSunDir', '3f', S.dir); sg('uSunCol', '3f', S.sun);
  sg('uRes', '2f', [canvas.width, canvas.height]); sg('uWind', '2f', [0.9, -0.5]); sg('uWaterQ', '1f', WATERQ);
  sg('uShadowOn', '1f', sm && lightVP ? 1 : 0);
  if (sm && lightVP) { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, sm.tex); sg('uLightVP', 'm4', lightVP); sg('uTexel', '1f', 1 / sm.size); }
  if (under) {
    sg('uSunCol', '3f', [S.sun[0] * 0.70, S.sun[1] * 0.92, S.sun[2] * 0.95]);
    sg('uSky', '3f', UW.map(function (c) { return c * 2.0; })); sg('uGround', '3f', UW.map(function (c) { return c * 1.1 + 0.03 * lit; })); sg('uFog', '3f', UW); sg('uHorizon', '3f', S.sky);
    sg('uFogNear', '1f', 2); sg('uFogFar', '1f', 46);
  } else {
    sg('uSky', '3f', S.sky); sg('uGround', '3f', S.hemiG); sg('uFog', '3f', S.hor); sg('uHorizon', '3f', S.hor);
    sg('uFogNear', '1f', 160 + Math.max(0, cam.r - 180) * .86);
    sg('uFogFar', '1f', 1100 + Math.max(0, cam.r - 180));
  } sg('uTime', '1f', tNow); sg('uNight', '1f', S.night); sg('uDayT', '1f', dx); sg('uSnow', '1f', 0);
  sg('uMoon', '4f', [MOON_SKY[0], MOON_SKY[1], MOON_SKY[2], under ? 0 : clamp((S.night - 0.35) * 2.5, 0, 1)]);   // the moon's road on the sea, under the disc
  var lampU = [0, 0, 0, 0];
  if (under) { var lb = 1e9; LURES.forEach(function (L) { var d = Math.hypot(L[0] - eye[0], L[1] - eye[2]); if (d < 90 && d < lb) { lb = d; lampU = [L[0], 0.4, L[1], L[2] * 0.9]; } }); }
  sg('uLamp', '4f', lampU);
  var FR = E.frustum(E.m4Mul(proj, view)); E.setCull(FR);
  gl.depthMask(false); E.draw(G.sky, S.sky, S.sky, 4, { off:[eye[0], 0, eye[2], 1] }); gl.depthMask(true);   // under the sea it is the open water beyond everything
  E.draw(G.ground, [0.78, 0.68, 0.50], [0.90, 0.82, 0.64], 17, { seed:1.3 });
  histNight = S.night; drawHistoric(!under);
  if (!under) drawCityDetails(FR);
  if (!under) {
  var Lf = G.life;
  E.draw(Lf.shed, [0.30, 0.36, 0.40], [0.40, 0.46, 0.50], 0);
  E.draw(Lf.roof, [0.62, 0.66, 0.66], [0.74, 0.78, 0.78], 14);
  E.draw(Lf.netG, [0.16, 0.42, 0.26], [0.26, 0.56, 0.34], 0, { seed:77 });
  E.draw(Lf.netB, [0.16, 0.34, 0.58], [0.26, 0.46, 0.70], 0, { seed:77 });
  E.draw(Lf.netO, [0.86, 0.44, 0.14], [0.96, 0.58, 0.22], 0, { seed:77 });
  E.draw(Lf.netF, [0.95, 0.62, 0.16], [0.98, 0.96, 0.90], 0);   // the floats on the heaps
  E.draw(Lf.crates, [0.12, 0.34, 0.66], [0.20, 0.44, 0.78], 0);
  E.draw(Lf.cratesR, [0.72, 0.12, 0.10], [0.84, 0.20, 0.16], 0);
  // the fish market and the fishermen's stores
  E.draw(Lf.mkWall, [0.80, 0.77, 0.69], [0.90, 0.87, 0.78], 3, { seed: 23 });
  E.draw(Lf.mkDark, [0.07, 0.07, 0.08], [0.12, 0.12, 0.13], 0);
  E.draw(Lf.mkTile, [0.86, 0.88, 0.88], [0.95, 0.97, 0.97], 7);
  E.draw(Lf.mkIce, [0.84, 0.90, 0.94], [0.95, 0.98, 1.00], 7);
  E.draw(Lf.mkFish, [0.52, 0.58, 0.62], [0.78, 0.82, 0.84], 7);
  E.draw(Lf.mkAwnR, [0.66, 0.18, 0.15], [0.78, 0.30, 0.22], 0);
  E.draw(Lf.mkAwnB, [0.18, 0.34, 0.56], [0.28, 0.46, 0.68], 0);
  E.draw(Lf.mkAwnG, [0.18, 0.44, 0.30], [0.28, 0.56, 0.38], 0);
  E.draw(Lf.mkSign, [0.88, 0.80, 0.30], [0.30, 0.52, 0.70], 0);
  E.draw(Lf.mkBandG, [0.16, 0.46, 0.30], [0.24, 0.56, 0.36], 3, { seed: 31 });
  E.draw(Lf.mkBandT, [0.16, 0.50, 0.52], [0.24, 0.60, 0.62], 3, { seed: 32 });
  E.draw(Lf.mkBandB, [0.20, 0.40, 0.66], [0.30, 0.50, 0.76], 3, { seed: 33 });
  E.draw(Lf.mkBack, [0.66, 0.63, 0.57], [0.78, 0.75, 0.68], 3, { seed: 38 });
  E.draw(Lf.mkSheet, [0.50, 0.52, 0.53], [0.66, 0.66, 0.64], 3, { seed: 39 });
  E.draw(Lf.mkDoorS, [0.52, 0.55, 0.56], [0.66, 0.68, 0.68], 3, { seed: 35 });
  E.draw(Lf.mkDoorR, [0.46, 0.30, 0.20], [0.60, 0.42, 0.30], 3, { seed: 36 });
  E.draw(Lf.mkDoorW, [0.70, 0.76, 0.80], [0.84, 0.88, 0.90], 3, { seed: 37 });
  E.draw(Lf.mkConc, [0.62, 0.60, 0.56], [0.72, 0.70, 0.65], 3, { seed: 34 });
  E.draw(Lf.mkRubble, [0.66, 0.63, 0.58], [0.78, 0.75, 0.70], 3, { seed: 35 });
  E.draw(Lf.mkCrateR, [0.52, 0.118, 0.085], [0.78, 0.24, 0.16], 0);
  E.draw(Lf.tires, [0.09, 0.09, 0.09], [0.14, 0.14, 0.13], 0);
  palmLod();
  for (var pi = 0; pi < 3; pi++) { var PS = G.palmSplit[pi];
    [[G.palms[pi], PS.bufN, PS.nn, PS.nt], [G.palmsLo[pi], PS.bufF, PS.nf, PS.ft]].forEach(function (L) { var P = L[0]; if (!L[2]) return;
      E.drawInstTiles(P.stem, L[1], L[3], L[2], [0.40, 0.32, 0.22], [0.58, 0.48, 0.34], 11, { kind:10 });
      E.drawInstTiles(P.leaves, L[1], L[3], L[2], [0.22, 0.34, 0.15], [0.44, 0.54, 0.24], 1, { kind:14 });
      if (P.fruit) E.drawInstTiles(P.fruit, L[1], L[3], L[2], [0.78, 0.42, 0.12], [0.92, 0.62, 0.20], 7); });
  }
  }
  if (!under) { TREES.draw(TRS, eye, FR);
STREETGREEN.draw(eye,FR);
 CORNICHE.draw(eye, FR, S.night); STREETS.draw(eye, FR, S.night, dx); STREETLIFE.draw(eye, FR, S.night, dx, tNow, CRD); }
  if(!under)TRAFFIC_ART.draw(roadTrafficArt,streetRound.travelCars(),eye,FR,S.night);
  if(!under&&shiftLifeVisual.on())shiftLifeVisual.draw(eye,FR,dx);
  greenGardens.draw(eye,FR,under);
  if(!under)netBench.draw(eye,FR,dx);
  if(!under&&streetRound.active())streetRound.draw(eye,FR);
  CROWD.draw(CRD, tNow, eye, under, FR, S.night, dx > 0.19 && dx < 0.36);
  quayMarket.draw(dt,eye,under,FR);
  if (!under) CARTS.draw(CRT, tNow, eye, FR, CRD.meshes);
  if (!under) MURALS.draw(MUR, eye, FR);
  if (!under) GULLS.draw(GUL, eye, FR, S.night);
  if (!under) KITES.draw(KIT, tNow, eye, FR, CRD.meshes, S.night);
  if (!under) WILDLIFE.draw(eye, FR, S.night, dx, tNow, CRD.meshes);
  var mktSeen = !under && Math.hypot(eye[0] - 30, eye[2] - MARKET_Z + 5) < 55 && E.sphereIn(FR, 30, 2, MARKET_Z - 5, 22);   // a sardine is a few pixels at 55 m: past that, and off screen, the market's fish cost 300k triangles for nothing
  if (mktSeen && CRATES.n) { for (var ci = 0; ci < CRATES.n; ci++) E.draw(CRATES.list[ci], [0.22, 0.46, 0.70], [0.3, 0.55, 0.8], 0);
    var sd = SEA.byId.sardine; E.drawInst(GF.sardine.mesh, CRATES.buf, CRATES.n * CRATES.per, sd.back, sd.belly, 16, { kind:sd.kind, seed:sd.index * 1.7, pheno:[0, 0, 0, -1] }); }
  if (!under && Math.hypot(eye[0] - 76, eye[2] - MARKET_Z) < 700) { var qn = clamp((S.night - 0.1) / 0.5, 0, 1);
    E.draw(G.qpost, [0.34, 0.35, 0.36], [0.42, 0.43, 0.44], 0); E.draw(G.qhead, M.mixVec([0.30, 0.30, 0.30], [1.0, 0.78, 0.48], qn), M.mixVec([0.36, 0.36, 0.36], [1.0, 0.86, 0.60], qn), qn > 0 ? 9 : 0); }
  if (!under && dx > 0.19 && dx < 0.36 && Math.hypot(eye[0] - CROWD.AUC[0], eye[2] - CROWD.AUC[1]) < 60 && E.sphereIn(FR, CROWD.AUC[0], 1.9, CROWD.AUC[1] - 1, 4))
    AUCF.forEach(function (a) { var sp = a.f.sp; E.drawInst(a.f.mesh, a.buf, a.n, sp.back, sp.belly, 16, { kind:sp.kind, seed:sp.index * 1.7, pheno:[0, 0, 0, -1] }); });
  if (mktSeen) MKT.forEach(function (m) { E.drawInst(GF[m.sp.id].mesh, m.buf, m.n, m.sp.back, m.sp.belly, 16, { kind:m.sp.kind, seed:m.sp.index * 1.7, pheno:[0, 0, 0, -1] }); });
  // Anthedon's ruins and mosaic, the columns on the seabed, plaque posts, the buoy line far out
  E.draw(GT.ruins, [0.70, 0.62, 0.48], [0.82, 0.74, 0.58], 3, { seed:5 });
  if (!under) { E.draw(GT.aqHall, [0.86, 0.82, 0.72], [0.93, 0.90, 0.82], 3, { seed:11 }); E.draw(GT.aqBand, [0.16, 0.44, 0.58], [0.22, 0.58, 0.66], 12, { kind:0 });
    E.draw(GT.aqWin, lampOn > 0.05 ? lerp3([0.12, 0.30, 0.38], [0.30, 0.80, 0.86], clamp(lampOn, 0, 1)) : [0.12, 0.30, 0.38], [0.4, 0.9, 0.9], lampOn > 0.05 ? 9 : 0); }
  E.draw(GT.cols, [0.80, 0.78, 0.72], [0.90, 0.88, 0.83], 3, { seed:7 });
  E.draw(GT.mosaic, [1, 1, 1], [1, 1, 1], 25);
  E.draw(GT.sea, [0.72, 0.70, 0.64], [0.80, 0.78, 0.72], 3, { seed:9 });
  if (under) drawFinds(FR);
  STOPS.forEach(function (st) { if (st.under || st.id === 'limit') return; E.draw(GT.post, [0.62, 0.54, 0.40], [0.74, 0.66, 0.50], 3, { off:[st.x, Math.max(0, HARBOUR.groundY(st.x, st.z)), st.z, 1], yaw:0.4 }); });
  // buoys ride the same swell as the boats: heave from the sea surface, a gentle roll and nod of their own
  if (!under) TOUR.buoys.forEach(function (b, i) { var hy = HARBOUR.waterHeight(b[0], b[1], tNow), rl = Math.sin(tNow * 1.25 + i * 3.7) * 0.08, pt = Math.sin(tNow * 0.85 + i * 1.9) * 0.05;
    E.draw(GT.buoy, i % 2 ? [0.92, 0.90, 0.86] : [0.80, 0.18, 0.12], [1, 1, 1], 18, { kind:1, off:[b[0], hy, b[1], 1], seed:i, pheno:[rl, 0, pt, 0] }); });
  // the reefs, and the plants round the eye when under the water
  E.draw(G.rocks, [0.62, 0.55, 0.42], [0.80, 0.72, 0.56], 21);
  if (under) {
    if (Math.hypot(eye[0] - bedEye[0], eye[2] - bedEye[2]) > 4) { SEABED.gather(BEDW, eye, coarse ? 34 : 50, GB); bedEye = eye.slice(); for (bk in GB) if (GB[bk].n) E.fillInst(GB[bk].buf, GB[bk].data, GB[bk].n); }
    for (bk in GB) { var Bk = GB[bk]; if (Bk.n) E.drawInst(Bk.mesh, Bk.buf, Bk.n, Bk.base, Bk.acc, 22, { kind:Bk.kind, seed:Bk.kind * 3.1 }); }
  }
  // turtles, dolphins, rays and the rest: drawn when near (dolphins show from above too)
  CREATURES.step(CRW, tNow, HARBOUR.groundY, under ? eye : null);
  podJoin(dt); leapStep(dt, eye[1] < 0);
  // the sardine shoal the tunny are driving, if one is near: the feeding gulls go to it
  var FEED = null; FISH.schools.forEach(function (sc) { if (sc.sp.id !== 'sardine' || sc.cx == null || !(sc.fear > 0.05)) return; if (Math.hypot(sc.cx - eye[0], sc.cz - eye[2]) > 320) return; if (!FEED || sc.fear > FEED.k) FEED = { x:sc.cx, z:sc.cz, k:sc.fear }; });
  GULLS.step(GUL, tNow, dt, follow && follow.z > -260 ? [follow] : FLEET.filter(function (bo) { return bo.moving && bo.z > -260; }), FEED, S.night);
  var jellies = [];
  CRW.list.forEach(function (c) {
    var d = Math.hypot(c.x - eye[0], c.z - eye[2]);
    if (d > (under ? 60 : (c.k === 'dolphin' || c.k === 'sunfish' || c.k === 'jelly' ? 220 : 0))) return;
    if (!E.sphereIn(FR, c.x, c.y, c.z, 4)) return;
    if (c.k === 'jelly') { jellies.push(c); return; }
    E.draw(GC[c.k], c.K.back, c.K.belly, 24, { kind:c.K.kind, off:[c.x, c.y, c.z, c.K.scale], yaw:c.yaw, seed:c.seed, pheno:[c.alarm || 0, 0, c.pitch, 0] });
  });
  // the fish, near enough to be seen
  SEA.step(FISH, tNow, HARBOUR.groundY, eye, under ? 60 : (eye[1] < 30 ? 70 : 0), GF, LURES, document.hidden ? 0 : elapsed);   // from above the surface only the near shoals show, and from high up none
  meetNear(); findsNear();
  nearPlaques();
  for (var fk in GF) { var F = GF[fk]; if (!F.n) continue;
    E.fillInst(F.buf, F.data, F.n); E.drawInst(F.mesh, F.buf, F.n, F.sp.back, F.sp.belly, 16, { kind:F.sp.kind, seed:F.sp.index * 1.7 }); }
  seaShadows([-S.dir[0] / Math.max(0.2, S.dir[1]), -S.dir[2] / Math.max(0.2, S.dir[1])], smooth((S.dir[1] - 0.05) / 0.3) * (1 - S.night));
  if (SHADE.n && !SHADE.top) { gl.depthMask(false); E.fillInst(SHADE.buf, SHADE.data, SHADE.n); E.drawInst(G.glowQ, SHADE.buf, SHADE.n, [0, 0, 0], [0, 0, 0], 27, { kind:2 }); gl.depthMask(true); }
  // boats: lamps blaze on the boats that are out, and glow softly on the ones in port at night
  for (var gc in GLOW) { GLOW[gc].n = 0; GLOW[gc].rn = 0; }
  var CAPS = [], NEARB = [], REFLB = [], FARN = [];
  farLine(FARN, S, FR, lampK, under);
  WD.boats.concat(FARN).forEach(function (bo) {
    var t = G.boats[bo.kind], hull = WD.boatTypes[bo.kind];
    if (!bo.beached) { var bd = Math.hypot(bo.x - eye[0], bo.z - eye[2]); if (bd < 140) NEARB.push([bd, bo]); }
    if (!E.sphereIn(FR, bo.x, 1, bo.z, 10)) return;
    settleHull(bo,hull);
    if (!bo.beached) CAPS.push(bo);
    REFLB.push(bo);
    var offshore=smooth(((bo.out || 0)-.35)/.30);
    var mooredGlow=clamp(S.night*.35,0,1)*(bo.kind==='launch' ? 1 : .4);
    var glow=mix(mooredGlow,clamp(S.night*1.4,0,1),offshore);
    var o = { off:[bo.x, bo.heave, bo.z, 1], yaw:bo.yaw, seed:bo.seed + (bo.sty || 0) * 100, pheno:[bo.roll, glow, bo.pitch, 0] };
    o.kind = 0; E.draw(t.hull, bo.col, bo.stripe, 18, o); o.seed = bo.seed;
    o.kind = 1; E.draw(t.paint, bo.cabin, bo.cabin, 18, o);
    o.kind = 2; E.draw(t.wood, [0.5, 0.4, 0.3], [0.6, 0.5, 0.4], 18, o); if (t.steel) { o.kind = 1; E.draw(t.steel, [0.13, 0.33, 0.62], [0.13, 0.33, 0.62], 18, o); o.kind = 2; }
    if (Math.hypot(bo.x - eye[0], bo.z - eye[2]) < 150) { drawBoatGear(t, o); o.kind = 2; }   // tyres and nets: small, so only near
    if (t.lamps) { o.kind = 3; E.draw(t.lamps, [1, 0.95, 0.85], [1.0, 0.90, 0.66], 18, o); }
    if (glow > 0.02) hull.lampPts.forEach(function (q) {
      var p=aboard(bo,q);
      glowAdd('warm',p[0],p[1],p[2],Math.max(q[3],.16)*mix(7,11,offshore),glow*(q[3]>.25 ? 1.2 : .7),bo.beached ? false : (q[3]>.25 ? 1.6 : 1.2));   // the big lamp heads throw the longest streaks
      var fw = eye[1] / (eye[1] - p[1]), wdx = eye[0] + (p[0] - eye[0]) * fw - bo.x, wdz = eye[2] + (p[2] - eye[2]) * fw - bo.z, wcy = Math.cos(bo.yaw), wsy = Math.sin(bo.yaw);
      var behindHull = Math.abs(wcy * wdx - wsy * wdz) < hull.beam * 0.45 && Math.abs(wsy * wdx + wcy * wdz) < hull.len * 0.45;   // the line to it crosses the surface under the hull: hidden
      if (under && offshore > 0.5 && eye[1] < -1 && !behindHull) { var fq = 0.55 * eye[1] / (eye[1] - p[1]);   // from under the water: each lamp a blurred blaze through the surface, drawn part way along the eye's line to it so the surface can't cut it
        glowAdd('warm',eye[0]+(p[0]-eye[0])*fq,eye[1]*0.45,eye[2]+(p[2]-eye[2])*fq,Math.max(q[3],.16)*11*fq,glow*(q[3]>.25 ? 1.0 : .6),false); }
    });
  });
  farLineDraw(S); farCrew(FARN);
  drawMoored(false);
  // the crews, riding the same swell as their boats
  if (!under) FLEET.forEach(function (bo) {
    if (!bo.crew || Math.hypot(bo.x - eye[0], bo.z - eye[2]) > 160 || !E.sphereIn(FR, bo.x, 1.5, bo.z, 8)) return;
    landingTrip.draw(bo);
    bo.crew.forEach(function (c) { var a = c.at;
      var po=aboard(bo,a); PEOPLE.drawPerson(CRD.meshes,c.w,po,bo.yaw+a[3],a[4],null);
      if (a[5] && bo.atSea && !bo.moving) E.draw(CRD.rod, [0.30, 0.24, 0.16], [0.4, 0.34, 0.24], 0, { off:po, yaw:bo.yaw + a[3] }); });
  });
  drawNet(Math.max(0.3, S.night)); if (under) findGlints(); else leapFoam();
  FOAMF.n = 0; FOAMP.n = 0;
  if (!under) { castNets(S); surfLines(S.night); }
  if (!under && S.night > 0.35) { var mk = Math.min(1, (S.night - 0.35) * 2.5); glowAdd('moon', eye[0] + MOON_SKY[0] * 900, eye[1] + MOON_SKY[1] * 900, eye[2] + MOON_SKY[2] * 900, 24, mk, false); glowAdd('moon', eye[0] + MOON_SKY[0] * 900, eye[1] + MOON_SKY[1] * 900, eye[2] + MOON_SKY[2] * 900, 90, mk * 0.18, false); }
  // a dolphin's leap: white water where it breaks the surface and where it goes back in
  if (!under) CRW.list.forEach(function (c) { if (c.k !== 'dolphin' || !(c.leapU > 0) || Math.hypot(c.x - eye[0], c.z - eye[2]) > 260) return;
    var sk = c.leapU < 0.25 ? 1 - c.leapU / 0.25 : c.leapU > 0.7 ? (c.leapU - 0.7) / 0.3 : 0; if (sk <= 0) return;
    var wh = HARBOUR.waterHeight(c.x, c.z, tNow) + 0.15;
    for (var q = 0; q < 8; q++) { var qa = q * 0.785 + c.seed, qr = 0.4 + (1 - sk) * 1.2; glowAdd('foam', c.x + Math.cos(qa) * qr, wh + sk * 0.5 * ((q % 3) / 2), c.z + Math.sin(qa) * qr, 0.9 + sk * 0.6, 0.7 * sk * (1 - S.night * 0.5), true); } });
  if (!under) CROWD.splashes.forEach(function (j) { var age = j[2] - 4.4; if (age < 0) return; for (var q = 0; q < 6; q++) glowAdd('foam', j[0] + Math.cos(q * 1.05) * (0.3 + age), 0.1, j[1] + Math.sin(q * 1.05) * (0.3 + age), 0.6 + age, Math.max(0, 0.9 - age * 1.1), false); });
  // The wake follows the water the boat actually passed through, turns and all: two arms of the Kelvin wedge
  // opening at 19.5 degrees, churned white water straight behind, and the bow pushing a wave aside.
  if (!under) { function drawBoatWake(bo) {
    if (!bo.power || !bo.direction || !E.sphereIn(FR,bo.x,0,bo.z,110)) return; // full wake envelope, not just the hull
    var wm=wakeMeters(bo,view,proj,canvas.height), broad=smooth((wm-.32)/.64);
    // A smooth rolloff based on projected stroke width, not a horizontal world-radius wall.
    var vis=1-smooth((wm-3.8)/4.2);
    if(vis<=0)return;
    var route = bo.route, end = route[route.length - 1].s, ty = WD.boatTypes[bo.kind], reach = ty.len * 0.45, beam = ty.beam;
    var light = bo.power * (1 - S.night * 0.45);
    if(bo.far){wakeRibbons(bo,ty,wm,light*vis,FR);return;}
    wakeRibbons(bo,ty,wm,light*broad*vis,FR);
    if(broad>=1)return;
    light*=1-broad;
    for (var i = 0; i < 56; i++) {
      var back = i * 1.6, s = bo.distance - bo.direction * (reach + back);
      if (s < 0 || s > end) break;
      var p = wakePoint(route,s,wakeA), sy = Math.sin(p.yaw), cy = Math.cos(p.yaw), h = HARBOUR.waterHeight(p.x, p.z, tNow) + 0.1;
      var fx = sy * bo.direction, fz = cy * bo.direction, px = cy, pz = -sy, lat = back * 0.45 + beam * 0.5;
      var ka = Math.exp(-back * 0.022) * light * 0.95 * Math.min(1, (i + 1) / 3);
      for (var sd = -1; sd <= 1; sd += 2) { var ax = -fx * 0.943 + px * sd * 0.333, az = -fz * 0.943 + pz * sd * 0.333;
        foamAdd(FOAMF, p.x + px * sd * lat, h, p.z + pz * sd * lat, 2.7, Math.atan2(ax, az), 0.22 + back * 0.008, ka, i * 2 + (sd > 0 ? 1 : 0)); }
      if (back < 50) foamAdd(FOAMF, p.x, h, p.z, 2.5, Math.atan2(fx, fz), (beam * 0.85 + back * 0.10) / 2.5, Math.exp(-back * 0.045) * light * 0.8, i + 7);
    }
    var bx = Math.sin(bo.yaw), bz = Math.cos(bo.yaw), hb = HARBOUR.waterHeight(bo.x, bo.z, tNow) + 0.1;
    for (var sd2 = -1; sd2 <= 1; sd2 += 2) { var cx = bo.x + bx * ty.len * 0.30 + bz * sd2 * beam * 0.62, cz = bo.z + bz * ty.len * 0.30 - bx * sd2 * beam * 0.62;
      foamAdd(FOAMF, cx, hb, cz, ty.len * 0.75, bo.yaw - sd2 * 0.5, 0.30, Math.min(1, 1.6 * light), 30 + sd2);
      foamAdd(FOAMF, cx + bz * sd2 * beam * 0.6 - bx * ty.len * 0.25, hb, cz - bx * sd2 * beam * 0.6 - bz * ty.len * 0.25, ty.len * 0.7, bo.yaw - sd2 * 0.35, 0.35, Math.min(1, 1.2 * light), 32 + sd2); }
   } FLEET.forEach(drawBoatWake); FARLINE.forEach(drawBoatWake); }
  // the bait ball boiling at the top, tunny slashing through it, and gulls hitting the water
  if (!under && FEED && FEED.k > 0.3) for (var bq = 0; bq < 12; bq++) { var bh = Math.sin(bq * 12.9898) * 43758.5453, bu = bh - Math.floor(bh), ba = bq * 2.399 + tNow * 0.3, brr = Math.sqrt(bu) * 4;
    var bfl = Math.max(0, Math.sin(tNow * (5 + bu * 6) + bq * 1.7)); foamAdd(FOAMP, FEED.x + Math.cos(ba) * brr, HARBOUR.waterHeight(FEED.x, FEED.z, tNow) + 0.1 + bfl * 0.3, FEED.z + Math.sin(ba) * brr, 0.8 + 0.9 * bfl, 0, 1, (FEED.k - 0.3) * 1.1 * bfl * (1 - S.night * 0.6), bq); }
  if (!under) GUL.list.forEach(function (g) { if (g.kind !== 'feed') return; if (g.dip) { g.spl = 1; g.sx = g.x; g.sz = g.z; } else if (g.spl > 0) g.spl = Math.max(0, g.spl - dt * 1.2);
    if (g.spl > 0) for (var q = 0; q < 5; q++) { var age = 1 - g.spl; foamAdd(FOAMP, g.sx + Math.cos(q * 1.26) * age * 0.8, 0.15 + Math.sin(q * 2.1 + 1) * 0.5 * g.spl * (q % 2), g.sz + Math.sin(q * 1.26) * age * 0.8, 0.9 + age * 1.8, 0, 1, Math.min(1, g.spl * 1.3), q); foamAdd(FOAMP, g.sx, 0.3 + (1 - g.spl) * 1.4, g.sz, 0.7 + (1 - g.spl), 0, 1, g.spl * g.spl, 9); } });
  if (!under) cornicheEvening(S.night, dx, tNow);
  if (!under && S.night > 0.55) CRD.lanterns.forEach(function (L, i) { var d = Math.hypot(L[0] - eye[0], L[2] - eye[2]); if (d < 400) { var lk = Math.min(1, (S.night - 0.55) * 2.2) * (0.85 + 0.15 * Math.sin(tNow * 7 + i * 3)); glowAdd('warm', L[0], L[1] + 0.2, L[2], 2.4, lk, false); glowAdd('warm', L[0], L[1] + 0.8, L[2], 7.0, lk * 0.3, false); } });
  if (under && S.night > 0.3) plankton(S.night);
  if (under && lampU[3] > 0.02) lampMotes(lampU);
  if (under) { marineSnow(1 - S.night * 0.75); bubbles(1 - S.night * 0.6); }
  if (!under) breakwaterSpray(dt, S.night);
  if (!under) drawLeap();
  // jellyfish: see-through, after everything solid; under the water after the surface too, which would cover them
  function drawJellies() {
    if (under) { JSW.n = CREATURES.swarm(eye, tNow, JSW.data, coarse ? 60 : 110, FR); if (JSW.n) { var JK = CREATURES.KINDS.jelly; gl.depthMask(false); E.fillInst(JSW.buf, JSW.data, JSW.n); E.drawInst(GC.jswarm, JSW.buf, JSW.n, JK.back, JK.belly, 24, { kind:3 }); gl.depthMask(true); } }
    if (jellies.length) { gl.depthMask(false); jellies.forEach(function (c) { E.draw(GC.jelly, c.K.back, c.K.belly, 24, { kind:3, off:[c.x, c.y, c.z, c.K.scale], yaw:c.yaw, seed:c.seed, alpha:0.55 }); }); gl.depthMask(true); }
  }
  if (!under) drawJellies();
  if(pf)probeMark(4);
  // Mark pixels where the sea is visible. Reflections can then cross a wave crest
  // without disappearing, while harbour walls, boats, and land still occlude them.
  var reflectionMask = seaStencil && !under && S.night > 0.02;
  if (reflectionMask) {
    gl.enable(gl.STENCIL_TEST);
    gl.stencilMask(0xff);
    gl.clear(gl.STENCIL_BUFFER_BIT);
    gl.stencilFunc(gl.ALWAYS,1,0xff);
    gl.stencilOp(gl.KEEP,gl.KEEP,gl.REPLACE);
  }
  // the hulls' lids into depth only, so the sea stops at the gunwale instead of filling the boats
  if (!under && CAPS.length) { gl.colorMask(false, false, false, false);
    CAPS.forEach(function (bo) { E.draw(G.boats[bo.kind].cap, [0, 0, 0], null, 18, { off:[bo.x, bo.heave, bo.z, 1], yaw:bo.yaw, seed:bo.seed, pheno:[bo.roll, 0, bo.pitch, 0] }); });
    drawMoored(true);
    gl.colorMask(true, true, true, true); }
  if (WATERQ) { NEARB.sort(function (a, b) { return a[0] - b[0]; }); BOATU.fill(0); BOATUB.fill(0);
    for (var bi = 0; bi < Math.min(8, NEARB.length); bi++) { var nb2 = NEARB[bi][1], ty = WD.boatTypes[nb2.kind];
      BOATU.set([nb2.x, nb2.z, nb2.yaw, ty.len], bi * 4); BOATUB.set([ty.beam, nb2.seed || bi, nb2.moving ? Math.min(1,nb2.power||0)*(1-smooth((NEARB[bi][0]-95)/45)) : 0, 0], bi * 4); }
    E.setG('uBoats', '4f', BOATU); E.setG('uBoatsB', '4f', BOATUB); }
  var reflOn = WATERQ && !under && reflectPass(view, REFLB);
  if (reflOn) { gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, E.refl.tex); gl.activeTexture(gl.TEXTURE0); }
  E.setG('uReflOn', '1f', reflOn ? 1 : 0);
  E.draw(WATERQ && G.seaHQ ? G.seaHQ : G.sea, SEA_DEEP, lerp3(SEA_SHALLOW, S.hor, 0.12), 15, { kind:0 });
  if (under) drawJellies();
  if (reflectionMask) gl.disable(gl.STENCIL_TEST);
  if (SHADE.n && SHADE.top) { gl.depthMask(false); E.fillInst(SHADE.buf, SHADE.data, SHADE.n); E.drawInst(G.glowQ, SHADE.buf, SHADE.n, [0, 0, 0], [0, 0, 0], 27, { kind:2 }); gl.depthMask(true); }
  if (FOAMF.n || FOAMP.n) { gl.depthMask(false);
    if (FOAMF.n) { E.fillInst(FOAMF.buf, FOAMF.data, FOAMF.n); E.drawInst(G.glowQ, FOAMF.buf, FOAMF.n, [1, 1, 1], [1, 1, 1], 27, { kind:0 }); }
    if (FOAMP.n) { E.fillInst(FOAMP.buf, FOAMP.data, FOAMP.n); E.drawInst(G.glowQ, FOAMP.buf, FOAMP.n, [1, 1, 1], [1, 1, 1], 27, { kind:1 }); }
    gl.depthMask(true); }
  // Half-pools make the bank visible *beside* a lamp, not a chain of glowing spheres.
  if(!under && S.night>.16 && E.sphereIn(FR,76,2,177,128)){
    var apronK=smooth((S.night-.16)/.57);
    gl.depthMask(false);gl.enable(gl.POLYGON_OFFSET_FILL);gl.polygonOffset(-2,-4);E.draw(G.quayWash,[.95,.73,.43],[.93,.77,.56],9,{seed:81,alpha:apronK*.29});gl.disable(gl.POLYGON_OFFSET_FILL);gl.depthMask(true);}
  // lights of the night: minarets ringed in green, the harbour mouth's red and green, and every lamp on the water
  var nk = smooth((S.night - 0.1) / 0.6);
  // the square's strings of lights, a slow shimmer along each string; the fountain's spray by day and night
  if (!under && nk > 0 && Math.hypot(eye[0] - 0, eye[2] - MARKET_Z) < 420) HARBOUR.squareLights.forEach(function (b, i) {
    glowAdd(b[3] === 1 ? 'green' : b[3] === 2 ? 'red' : 'warm', b[0], b[1], b[2], 0.9, nk * (0.75 + 0.25 * Math.sin(tNow * 1.3 + i * 0.7)), false); });
  if (nk > 0) { HISTORIC_PORT.detail.lights.forEach(function (m) {
    var foot=!under && harborFoot(m);
    if (m[4]) glowAdd('warm',m[0],m[1],m[2],m[4],nk*(.85+.15*Math.sin(tNow*.8)),foot ? .94 : false,foot);
    else glowAdd('warm',m[0],m[1],m[2],2.4,nk*.8,foot ? 1.10 : false,foot);   // a lamp by the water lies on it too
  });
    glowAdd('red', 60, 5, -1180, 3.0, nk * (0.35 + 0.25 * (Math.sin(tNow * 0.9) > 0.6 ? 1 : 0)), true);
    if (!under) QLAMP.forEach(function (L,i) {
      var foot=harborFoot(L),k=nk*(.97+.11*Math.cos(i*2.4));
      glowAdd('warm',L[0],L[1],L[2],1.7,k,foot ? 3.1 : false,foot);
      glowAdd('warm',L[0],L[1]-.12,L[2],5.8,k*.16,false); });   // the quay's lamps and their light on the basin
    // the buoy line by night: a small light on each buoy, a short flash every few seconds, each in its own time,
    // and a faint glow between so the line still reads; sized up with distance so it holds from the shore
    if (!under) TOUR.buoys.forEach(function (b, i) { var d = Math.hypot(b[0] - eye[0], b[1] - eye[2]), ph = (tNow * 0.31 + i * 0.37) % 1;
      var fl = ph < 0.16 ? 1 : 0.3, hy = HARBOUR.waterHeight(b[0], b[1], tNow) + 1.95;
      glowAdd(i % 2 ? 'warm' : 'red', b[0], hy, b[1], Math.max(1.6, d * 0.005), nk * fl, true); });
    (function () { var lp = BAHR_MAP.places.find(function (q) { return q.id === 'lighthouse'; }), ly = Math.max(.8, HISTORIC_PORT.groundY(lp.x, lp.z)) + 10.4;   // the lighthouse's lamp: a continuous white light, seen about two miles out (2016)
      glowAdd('lamp', lp.x, ly, lp.z, 7.5, nk, true); glowAdd('lamp', lp.x, ly, lp.z, 22, nk * .28, false); })();
    HARBOUR.mouthLights.forEach(function (m) { var blink = 0.55 + 0.45 * (Math.sin(tNow * 1.6 + (m[4] === 'red' ? 0 : 2)) > 0 ? 1 : 0); glowAdd(m[4], m[0], m[1], m[2], m[3] * 3.5, nk * blink, true); }); }
  if (!under && S.night > .2 && (LURES.length || FARPOOL.length)) {   // a lamp boat's light lying on the sea round it: soft, cool white, wider than the boat
    gl.depthMask(false);
    LURES.concat(FARPOOL).forEach(function (L) { if (Math.hypot(L[0] - eye[0], L[1] - eye[2]) > 1400) return;
      E.draw(G.poolQ, [1.0, .96, .84], [1.0, .96, .84], 9, { seed:81, alpha:.34 * L[2] * Math.min(1, (S.night - .2) * 2.5), off:[L[0], .12, L[1], 21] }); });
    gl.depthMask(true);
  }
  gl.depthMask(false); gl.blendFunc(gl.ONE, gl.ONE);
  if (under) drawShafts(eye, S);
  if (under) LURES.forEach(function (L) { if (Math.hypot(L[0] - eye[0], L[1] - eye[2]) < 110) E.draw(G.cone, [L[2], 0.80 * L[2], 0.50 * L[2]], [1, 0.8, 0.5], 23, { off:[L[0], 0, L[1], 1] }); });
  if (!under) {
    if (reflectionMask) {
      gl.enable(gl.STENCIL_TEST);
      gl.stencilMask(0);
      gl.stencilFunc(gl.EQUAL,1,0xff);
      gl.stencilOp(gl.KEEP,gl.KEEP,gl.KEEP);
      gl.disable(gl.DEPTH_TEST);
    }
    for (gc in GLOW) {
      var reflected = GLOW[gc];
      if (reflected.rn) { E.drawInst(G.reflQ, flushGlow(reflected,true), reflected.rn, GLOW_COL[gc], GLOW_COL[gc], 20); }
    }
    if (reflectionMask) { gl.enable(gl.DEPTH_TEST); gl.disable(gl.STENCIL_TEST); gl.stencilMask(0xff); }
  }
  for (gc in GLOW) { var gg = GLOW[gc];
    if (gg.n) { E.drawInst(G.glowQ, flushGlow(gg,false), gg.n, GLOW_COL[gc], GLOW_COL[gc], 19); } }
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(true);
  if(pf){probeMark(5);probeEnd()}
  requestAnimationFrame(frame);
}
document.getElementById('waterq').addEventListener('click', switchWater);
// Independent of the renderer tier: the original Art Direction remains the default.
(function () {
  var b=document.getElementById('sea-look'); if (!b) return;
  try { b.checked=localStorage.getItem('bahr.sea-look.v1')==='soft'; } catch (e) { b.checked=false; }
  function setSeaLook(save) { E.setG('uSeaLook','1f',b.checked ? 1 : 0);
    if (save) try { localStorage.setItem('bahr.sea-look.v1',b.checked?'soft':'original'); } catch(e) {} }
  b.addEventListener('change',function(){setSeaLook(true);});setSeaLook(false);
})();
setWater(WATERQ);
E.setG('uClipY', '1f', -1e6); E.setG('uRefl', '1i', 3); E.setG('uReflOn', '1f', 0);
window.__bahr = {streetRound:function(){return streetRound.info();},roadTraffic:function(){return roadTraffic.cars.map(function(c){return {x:c.x,z:c.z,yaw:c.yaw,speed:c.speed,kind:c.kind,visible:c.visible};});},  seaPassStats:seaPassStats, CRW:CRW, water:function (q) { setWater(q); }, tour:function (i) { tourTo(i); }, aq:function (on, stop, all) { if (all) AQUARIUM.LIFE.forEach(function (l) { AQUARIUM.meet(l.id); }); aq = on; document.body.classList.toggle('inaq', aq); if (stop != null) { aqGo(stop); var T = AQ_STOPS[aqStop]; aqLook.z = T.z; aqLook.x = -T.side * 2.6; } }, crit:function (k, n, r, p, y) { if (!dive) __bahr.dive(true); var L = CRW.list.filter(function (c) { return c.k === k; })[n || 0]; CREATURES.step(CRW, tNow + 0.2, HARBOUR.groundY); Object.assign(cam, { tx:L.x, ty:Math.min(L.y, -0.8), tz:L.z, r:r, pitch:p, yaw:y }); }, school:function (i, r, p, y) { if (!dive) __bahr.dive(true); var c = SEA.centre(FISH.schools[i], tNow + 0.3); Object.assign(cam, { tx:c[0], ty:c[1], tz:c[2], r:r, pitch:p, yaw:y }); }, GF:GF, FISH:FISH, eye:function () { return eye; }, cam:cam, setDay:function (x) { dayT = x * DAY_LEN; }, look:look, dive:function (on) { if (on !== dive) setDive(on); }, cam2:function (c) { goal = null; Object.assign(cam, c); }, FW:FW, FOUND:FOUND, KIT:KIT, stops:STOPS, fleetPos:fleetPos, WRECK:WRECK, LEAP:LEAP, FLEET:FLEET, HAUL:HAUL, haul:haul, follow:function () { return follow; }, grand:function (t) { TOUR.grand.seek(t, grandLive); grandUI(); } };
try { if (E.warmMeshes() > 0) __m('warm'); }
catch(error) { if(!E.graphicsStatus.shaderFailure)throw error;stopHarbourGraphics(true);return; }   // ?warm only: every mesh drawn once, unseen, so the first look at a new view doesn't stall
requestAnimationFrame(frame);
__m('end');
})();


