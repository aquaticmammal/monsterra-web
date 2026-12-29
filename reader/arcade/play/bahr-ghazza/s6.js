
(function () {
'use strict';
var E = ENG, B = E.MeshBuilder, H = HISTORIC_PORT, M = E.math;
var D = H.detail = {};
var places = Object.fromEntries(BAHR_MAP.places.map(function (p) { return [p.id,p]; }));
D.customFootprints = new Set([places.deira.osm, 'way_299206998', 'way_299207007', 'way_299207004', places.commodore.osm]);
var palette = D.palette = {
  cityGlass:[[.20,.24,.25],[.37,.40,.38],0],
  landmarkGlass:[[.20,.24,.25],[.37,.40,.38],0],
  cityTrim:[[.81,.76,.68],[.91,.84,.73],3],
  limestone:[[.77,.68,.50],[.95,.86,.67],3],
  goldDome:[[.67,.50,.30],[.91,.72,.40],7],
  adobe:[[.55,.28,.17],[.72,.42,.24],3],
  lightTrim:[[.91,.85,.73],[.97,.91,.80],3],
  cedar:[[.47,.30,.20],[.61,.44,.31],3],
  canopy:[[.81,.71,.50],[.96,.87,.68],3],
  mosaicBlue:[[.21,.47,.63],[.37,.59,.70],3],
  mosaicRed:[[.66,.30,.23],[.76,.47,.32],3],
  mosaicSlate:[[.27,.29,.27],[.38,.40,.36],3],
  mosaicWhite:[[.90,.90,.87],[.98,.98,.95],0],
  mosaicGrey:[[.70,.71,.70],[.80,.81,.80],0],
  mosaicYellow:[[.90,.74,.22],[.98,.85,.35],0],
  mosaicGreen:[[.24,.54,.34],[.34,.64,.44],0],
  mosaicBlack:[[.06,.06,.07],[.14,.14,.15],0],
  frostGlass:[[.90,.90,.86],[.98,.98,.95],0],
  domeSilver:[[.62,.64,.65],[.80,.82,.83],7],
  plinthGrey:[[.50,.50,.48],[.62,.61,.58],3],
  mosqueStone:[[.88,.82,.68],[.96,.91,.79],3],
  kioskWhite:[[.80,.80,.76],[.92,.91,.86],3],
  kioskBlue:[[.52,.66,.76],[.64,.76,.84],3],
  kioskGrey:[[.62,.63,.62],[.74,.74,.72],3],
  kioskRed:[[.66,.16,.14],[.80,.24,.20],0],
  kioskInside:[[.46,.38,.28],[.62,.52,.38],0],
  awnWhite:[[.88,.86,.82],[.96,.95,.92],0],
  bannerBlue:[[.10,.28,.62],[.16,.38,.76],0],
  chairRed:[[.70,.10,.10],[.86,.18,.16],7],
  tableWhite:[[.84,.84,.82],[.95,.95,.93],7],
  fenceRed:[[.72,.14,.12],[.86,.22,.18],0],
  fenceWhite:[[.86,.86,.84],[.96,.96,.94],0],
  gardenWood:[[.31,.24,.16],[.45,.35,.22],3],
  gardenFoliage:[[.27,.38,.16],[.44,.53,.22],0],
  deiraRender:[[.76,.47,.38],[.86,.57,.47],3],
  canvasCream:[[.86,.80,.66],[.95,.90,.78],0],
  canvasGrey:[[.62,.68,.72],[.76,.81,.84],0],
  scrubDry:[[.52,.50,.30],[.68,.64,.40],0],
  boothOchre:[[.62,.45,.26],[.76,.57,.34],3],
  deiraTile:[[.52,.20,.12],[.68,.29,.17],3],
  canvas:[[.84,.83,.78],[.95,.94,.90],0],
  wicker:[[.46,.40,.30],[.62,.55,.42],3],
  ironDark:[[.09,.08,.08],[.17,.15,.14],0],
  hotelOchre:[[.93,.60,.22],[.99,.76,.36],3],
  hotelCream:[[.91,.86,.71],[.98,.95,.85],3],
  hotelRoof:[[.63,.59,.49],[.77,.72,.61],3],
  hotelGlass:[[.09,.41,.39],[.17,.56,.53],7],
  hotelGlassDark:[[.07,.31,.30],[.13,.47,.44],7],
  hotelMetal:[[.14,.23,.21],[.24,.35,.31],0],
  hotelSign:[[.56,.08,.055],[.71,.12,.08],0]
};
var b, lights;
function box(key, x,y,z,w,h,d,yaw,seed) {
  E.addRotBox(b[key], x,y,z,w,h,d,yaw || 0,seed || 0);
}
function turnedLine(key, x,z, dx,dz, y, width,height,depth,seed) {
  box(key,x,y,z,width,height,depth,Math.atan2(dz,dx),seed);
}
function windowFace(x,y,z,dx,dz,w,h) {
  var glass=b.cityGlass, ux=dx*w*.5, uz=dz*w*.5, lo=y-h*.5, hi=y+h*.5;
  glass.quad(glass.add([x-ux,lo,z-uz],[0,0]),glass.add([x+ux,lo,z+uz],[1,0]),
    glass.add([x+ux,hi,z+uz],[1,1]),glass.add([x-ux,hi,z-uz],[0,1]));
}
function round(key,x,y,z,h,lower,upper,segments) {
  E.appendMesh(b[key],E.tube(function (u) { return [x,y+h*u,z]; },
    function (u) { return M.mix(lower,upper,u); }, segments || 12, 1, [1,0,0]));
}
function dome(key,x,y,z,height,radius) {
  E.appendMesh(b[key],E.tube(function (u) { return [x,y+height*u,z]; },
    function (u) { return Math.max(.025,radius * Math.pow(1-u*u,.62)); }, 16, 8, [1,0,0]));
}
function arch(key,x,y,z,dx,dz,w,h) {
  function p(u,v) { return b[key].add([x+u*dx,y+v,z+u*dz],[u,v]); }
  var radius=w*.5, spring=h-radius;
  b[key].quad(p(-radius,0),p(radius,0),p(radius,spring),p(-radius,spring));
  var center=p(0,spring);
  for (var j=0;j<12;j++) {
    var a=Math.PI*j/12, c=Math.PI*(j+1)/12;
    b[key].tri(center,p(radius*Math.cos(a),spring+radius*Math.sin(a)),p(radius*Math.cos(c),spring+radius*Math.sin(c)));
  }
}
// an n-sided prism, tapering from r0 to r1, with faces centred on phase + (k + .5) * 2pi / n
function prism(key,x,y,z,h,r0,r1,n,phase) {
  var m=b[key], lo=[], hi=[];
  for (var k=0;k<=n;k++) {
    var a=phase+k*2*Math.PI/n;
    lo.push(m.add([x+Math.cos(a)*r0,y,z+Math.sin(a)*r0],[k/n*4,0]));
    hi.push(m.add([x+Math.cos(a)*r1,y+h,z+Math.sin(a)*r1],[k/n*4,1]));
  }
  for (k=0;k<n;k++) m.quad(lo[k],lo[k+1],hi[k+1],hi[k]);
}
// an arch drawn on face k of a prism (radius r at that height), standing a hair proud of it
function faceArch(key,x,y,z,r,n,phase,k,w,h,out) {
  var a=phase+(k+.5)*2*Math.PI/n, ap=r*Math.cos(Math.PI/n)+(out||.03);
  arch(key,x+Math.cos(a)*ap,y,z+Math.sin(a)*ap,-Math.sin(a),Math.cos(a),w,h);
}
// a crescent on a short rod with two gilded balls, the way the minaret and dome tops are finished
function finial(x,y,z,size) {
  round('goldDome',x,y,z,1.1*size,.05*size,.04*size,6);
  E.appendMesh(b.goldDome,E.createOrb([x,y+.35*size,z],.17*size,1));
  E.appendMesh(b.goldDome,E.createOrb([x,y+.7*size,z],.12*size,1));
  E.appendMesh(b.goldDome,E.tube(function (u) {
    var t=-.15*Math.PI+u*1.3*Math.PI; return [x,y+1.3*size+Math.sin(t)*.28*size,z+Math.cos(t)*.28*size];
  },function (u) { return .055*size*Math.sin(Math.PI*u)+.008; },6,12,[1,0,0]));
}
function pointedDome(key,x,y,z,height,radius) {
  dome(key,x,y,z,height*.8,radius);
  round(key,x,y+height*.78,z,height*.32,radius*.22,.02,10);
}
// Al-Hassaina Mosque, Gaza Sea Port 02. The earlier shell and side garden are retained.
// Daylight frontage proportions are read from the February 2020 photograph, not surveyed.
function mosque(p) {
  var x=p.x,z=p.z,y=H.elevation(z), dx=.997,dz=-.077, nx=dz,nz=-dx;
  function at(u,v) { return [x+u*dx+v*nx, z+u*dz+v*nz]; }
  var wallX=Math.cos(.077),wallZ=Math.sin(.077),wallNX=wallZ,wallNZ=-wallX;
  function onHall(u,v){return [x+u*wallX+v*wallNX,z+u*wallZ+v*wallNZ];}
  // Place-specific relief, modelled by eye after M. Kleibo, Gaza Sea Port 02 (16 Feb 2020)
  // and M. Helles' 2019 photograph. Evidence of form, not a measured elevation.
  // Geometry is baked into existing static materials. It has no runtime update or new texture.
  function leaf(c,ax,az,w,h) {
    var m=b.lightTrim, lx=-az*.13, lz=ax*.13;
    // Cut profile: a stepped foot, a pair of small shoulders, and an upswept leaf.
    var poly=[[-.5,0],[.5,0],[.5,.27],[.27,.45],[.32,.56],[.12,.72],[0,1],[-.12,.72],[-.32,.56],[-.27,.45],[-.5,.27]];
    var side=poly.map(function(p){return [-1,1].map(function(v){return m.add([c[0]+ax*p[0]*w+v*lx,y+9.03+p[1]*h,c[1]+az*p[0]*w+v*lz],p);});});
    var center=[-1,1].map(function(v){return m.add([c[0]+v*lx,y+9.03+.31*h,c[1]+v*lz],[.5,.31]);});
    for(var t=0;t<side.length;t++){
      var n=(t+1)%side.length;
      m.tri(center[0],side[n][0],side[t][0]);m.tri(center[1],side[t][1],side[n][1]);
      if(t!==0)m.quad(side[t][0],side[n][0],side[n][1],side[t][1]);
    }
  }
  function slimBay(c,ax,az,normalX,normalZ) {
    // Decompose the inherited single dark opening into a low storey and twin upper lights.
    // Clay-coloured inset, mullions and horizontal masonry respect the existing frontages.
    var rot=Math.atan2(az,ax);
    function bar(key,along,level,width,height,depth,offset) {
      box(key,c[0]+ax*along+normalX*offset,y+level,c[1]+az*along+normalZ*offset,width,height,depth,rot);
    }
    bar('mosqueStone',0,3.37,1.91,.83,.16,.035);
    bar('lightTrim',0,3.03,2.09,.16,.22,.08);
    bar('limestone',0,3.76,1.99,.15,.18,.055);
    bar('lightTrim',0,4.65,.14,1.89,.14,.08);
    bar('lightTrim',0,2.14,.10,1.16,.10,.08);
    bar('mosqueStone',0,4.94,1.58,.075,.09,.08);
  }

  // the hall
  box('mosqueStone',x,y+4.4,z,21,8.8,17,.077,7);
  box('lightTrim',x,y+.25,z,21.6,.5,17.6,.077,8);                 // plinth course
  box('lightTrim',x,y+8.85,z,21.5,.45,17.6,.077);                 // cornice
  box('lightTrim',x,y+7.6,z,21.15,.22,17.15,.077,9);              // carved frieze band under it
  // stepped crenellation along the roof edge
  [[0,-8.75,21.4,0],[-10.65,0,17,1]].forEach(function (edge) {
    var len=edge[2], n=Math.floor(len/1.15);
    for (var i=0;i<n;i++) {
      var t=(i+.5)/n*len-len/2, c=edge[3] ? onHall(edge[0],t) : onHall(t,edge[1]);
      leaf(c,edge[3]?wallNX:wallX,edge[3]?wallNZ:wallZ, .62, .86);
      if(i%2===0){ // returning cornice brackets, not dimensional survey
        var inward=edge[3]?[wallX,wallZ]:[wallNX*(edge[1]>0?-1:1),wallNZ*(edge[1]>0?-1:1)];
        box('limestone',c[0]+inward[0]*.08,y+8.39,c[1]+inward[1]*.08,.22,.39,.25,.077);
      }
    }
  });
  // tall arched windows with a smaller arched light above each, on the long sides and the qibla end
  [[-8.69,-1]].forEach(function (side) {
    for (var i=-2;i<=2;i++) {
      var c=onHall(i*3.55,side[0]);
      arch('lightTrim',c[0],y+1.3,c[1],wallX,wallZ,2.16,5.25);
      arch('landmarkGlass',c[0]+wallNX*side[1]*.05,y+1.58,c[1]+wallNZ*side[1]*.05,wallX,wallZ,1.63,4.64);
      box('lightTrim',c[0],y+.93,c[1],2.25,.19,.35,.077);
      // Two-storey reading, as visible under the contrasting string courses in the daylight photograph.
      var face=[c[0]+wallNX*side[1]*.12,c[1]+wallNZ*side[1]*.12];
      slimBay(face,wallX,wallZ,wallNX*side[1],wallNZ*side[1]);
      arch('landmarkGlass',c[0]+wallNX*side[1]*.05,y+6.35,c[1]+wallNZ*side[1]*.05,wallX,wallZ,.75,1.04);
    }
  });
  for (var j=-1;j<=1;j++) {   // Retained side elevation, not an independently verified orientation.
    var c=onHall(-10.56,j*4.6), w=j ? 1.9 : 2.6;
    arch('lightTrim',c[0],y+1.3,c[1],-wallNX,-wallNZ,w+.5,5.6);
    arch('landmarkGlass',c[0]-wallX*.05,y+1.58,c[1]-wallZ*.05,-wallNX,-wallNZ,w,5.0);
  }
  box('mosqueStone',at(-11.4,0)[0],y+3.6,at(-11.4,0)[1],1.7,7.2,5.2,.077,11);   // Retained lateral projection.
  dome('lightTrim',at(-11.4,0)[0],y+7.2,at(-11.4,0)[1],1.2,1.9);
  // Quay 07 • Gaza Sea Port 02, Mounir.Kleibo, 16 Feb 2020.
  // The camera faces the pair across the landward axis, not along the street.
  // Keep the inherited hall, ground and side garden. Local +v faces the water.
  var face=onHall, U=wallX,V=wallZ,N=wallNX,O=wallNZ;
  function windowFace(x,y,z,dx,dz,w,h) {homesQuad(b.landmarkGlass,x,z,dx,dz,0,0,-w*.5,w*.5,y-h*.5,y+h*.5,0);}
  function atFace(k,u,z0,z1,v,w){
    var c=face(u,v);homesQuad(b[k],c[0],c[1],U,V,N,O,-w*.5,w*.5,y+z0,y+z1,0);
  }
  function course(k,u,z0,z1,v,w,d){
    var c=face(u,v);box(k,c[0],y+(z0+z1)*.5,c[1],w,z1-z0,d,.077);
  }
  function art(k,a){var m=b[k],ids=a.map(function(t){var c=face(t[0],t[2]);return m.add([c[0],y+t[1],c[1]],[t[0],t[1]])});
    if(ids.length===4)m.quad.apply(m,ids);else m.tri.apply(m,ids);
  }
  function pointed(k,u,lo,hi,w,d,t){
    var r=w*.5,h=hi-lo,prev=null;
    for(var i=0;i<=12;i++){
      var f=i/6-1,q=Math.abs(f),z=hi-h*.48*(1-Math.sqrt(1-q*q)+q*.38),x=u+f*r;
      var row=[[x,z,d],[x+f*t,z+t,d]];
      if(prev){
        if(t>.01)art(k,[prev[0],row[0],row[1],prev[1]]);
        if(t<.01)art(k,[[prev[0][0],lo,d],[x,lo,d],row[0],prev[0]]);
      }
      prev=row;
    }
  }
  function seal(u,z,r,v,base){
    var c=face(u,v),g=b[base?'mosaicSlate':'limestone'],l=b[base?'mosqueStone':'lightTrim'],p0=g.add([c[0],y+z,c[1]],[.5,.5]),prev;
    for(var j=0;j<=10;j++){
      var a=j*Math.PI/5,xx=Math.cos(a)*r,zz=Math.sin(a)*r;
      var pts=[g,l,l].map(function(m,s){
        var q=s===2?1.23:s===1?.78:1;return m.add([c[0]+U*xx*q+N*(s?.028:0),y+z+zz*q,c[1]+V*xx*q+O*(s?.028:0)],[xx,zz]);
      });
      if(prev){g.tri(p0,prev[0],pts[0]);l.quad(prev[1],prev[2],pts[2],pts[1]);}prev=pts;
    }
  }
  // The patterned screen is a low-cost lattice, not a transcription of every perforation.
  function screen(u,z0,z1,v,w,cols){
    atFace('limestone',u,z0-.055,z1+.055,v,w+.12);
    atFace('landmarkGlass',u,z0,z1,v+.018,w);
    var step=w/cols,h=z1-z0,rows=Math.ceil(h/step),stepY=h/rows;
    for(var j=0;j<rows;j++)for(var i=0;i<cols;i++){
      var cx=u-w*.5+(i+.5)*step,cy=z0+(j+.5)*stepY,dx=step*.50,dy=stepY*.50;
      art(i%3===1&&j%3===1?'limestone':'lightTrim',[[cx-dx,cy,v+.037],[cx,cy+dy,v+.037],[cx+dx,cy,v+.037],[cx,cy-dy,v+.037]]);
    }
  }
  function colonnade(u,w,h,v,n){
    atFace('mosaicSlate',u,h,h+.42,v,w);
    for(var i=0;i<=n;i++)atFace('lightTrim',u+(i/n-.5)*w,h,h+.44,v+.04,w/n*.42);
    course('mosqueStone',u,h+.41,h+.51,v,w+.07,.18);
    course('lightTrim',u,h-.11,h+.025,v-.03,w+.31,.42);
  }
  // The central dome sits behind a warm band of interrupted dark lights.
  var mx=x,mz=z,dr=3.48;
  prism('mosqueStone',mx,y+8.75,mz,1.58,dr,dr,24,0);
  prism('goldDome',mx,y+9.83,mz,.67,dr+.035,dr+.035,24,0);
  for(var k=0;k<24;k++){
    var a=(k+.5)*Math.PI/12,cs=Math.cos(a),sn=Math.sin(a),r0=dr+.04;
    windowFace(mx+r0*cs,y+10.16,mz+r0*sn,-sn,cs,.36,.58);
  }
  for(var yy of [9.71,10.51])round('lightTrim',mx,y+yy,mz,.105,dr+.14,dr+.11,24);
  dome('mosaicWhite',mx,y+10.57,mz,3.17,dr-.055);
  finial(mx,y+13.69,mz,1.05);
  lights.push([mx,y+9.7,mz,.6]);
  // Central shallow arcade. The photograph shows three upper openings above two
  // pointed, screened lower ones. Do not turn either screen into a ground-level entrance.
  course('mosqueStone',0,.24,8.93,8.76,14.85,.59);
  course('limestone',0,8.40,8.86,9.09,14.85,.13);
  course('lightTrim',0,8.84,9.03,8.85,14.90,.73);
  course('mosqueStone',0,.19,8.50,9.24,6.1,.58);
  course('lightTrim',0,8.42,8.61,9.32,6.26,.67);
  course('mosqueStone',0,4.22,9.34,9.54,2.85,.47);
  course('limestone',0,8.92,9.14,9.79,3.17,.24);
  for(var t=-7;t<=7;t++)atFace('lightTrim',t*.19,8.965,9.145,9.932,.091);
  course('lightTrim',0,9.14,9.35,9.64,3.34,.77);
  pointed('limestone',0,4.24,8.45,2.19,9.83,.087);
  for(var axis of [-1,1])atFace('limestone',axis*1.14,4.30,7.10,9.835,.073);
  for(var col of [-1,0,1]){
    var u=2.12*col,c=face(u,col?9.65:9.90),w=col?1.01:1.66,h=col?1.50:2.45;
    arch('lightTrim',c[0],y+4.29,c[1],U,V,w+.13,h+.095);
    arch('ironDark',c[0]+N*.025,y+4.29,c[1]+O*.025,U,V,w,h);
    for(var s of [-1,1])atFace('mosqueStone',u+s*w*.47,4.29,4.29+h-w*.54,(col?9.72:9.97),.079);
  }
  course('mosqueStone',0,.24,4.14,9.77,4.25,.62);
  for(var sign of [-1,1]){
    screen(sign*.87,1.25,2.21,10.143,1.28,6);
    pointed('mosaicSlate',sign*.87,2.52,3.39,1.34,10.139,0);
    pointed('lightTrim',sign*.87,2.50,3.40,1.36,10.177,.092);
    for(var j=0;j<4;j++)for(var k=-3+j;k<=3-j;k++){
      var cx=sign*.87+.174*k,cy=2.59+j*.182;
      art('lightTrim',[[cx-.085,cy,10.18],[cx,cy+.092,10.18],[cx+.085,cy,10.18],[cx,cy-.092,10.18]]);
    }
    course('lightTrim',sign*1.92,.43,4.12,10.05,.23,.32);
    for(var s=0;s<2;s++){
      var x0=(4.03+s*1.89)*sign, v=9.16;
      atFace('limestone',x0,4.27,8.25,v,1.82);atFace('mosqueStone',x0,4.27,8.17,v+.025,1.66);
      screen(x0,4.36,5.99,v+.052,.86,4);
      for(var t of [-1,0,1])seal(x0+t*.343,6.97+(t===0?.382:0),.22,v+.10,false);
      for(var t of [-1,1])atFace('lightTrim',x0+t*.84,4.1,8.24,v+.16,.08);
    }
    // Shallow blind arches with slotted reveals along the ground course.
    for(var j=0;j<2;j++){
      var x0=sign*(2.97+j*2.79);
      course('mosqueStone',x0,.23,4.05,9.22,2.74,.72);
      for(var k=-2;k<=2;k++){
        atFace('limestone',x0+k*.363,1.22,2.38,9.604,.15);
        for(var l=0;l<5;l++)atFace('mosaicSlate',x0+k*.363,1.3+l*.215,1.36+l*.215,9.627,.044);
      }
      for(var k=-4;k<4;k++){
        var a=k*.308,cc=a+.308;
        art('limestone',[[x0+a,2.99-.13*a*a,9.63],[x0+cc,2.99-.13*cc*cc,9.63],[x0+cc,3.1-.13*cc*cc,9.63],[x0+a,3.10-.13*a*a,9.63]]);
      }
    }
  }
  colonnade(0,4.39,4.015,10.235,25);
  for(var u of [-2.17,-1.94,0,1.94,2.17])course('lightTrim',u,3.93,4.65,10.22,.141,.22);
  // Twin front cupolas. The plinth flanks the taller rear tower shafts.
  for(var sign of [-1,1]){
    var u=sign*8.97,c=face(u,9.34);
    course('mosqueStone',u,.02,6.58,9.32,3.26,2.48);
    for(var i=-2;i<=2;i++)atFace('limestone',u+.40*i,1.38,2.47,10.59,.17);
    arch('lightTrim',c[0]+N*1.27,y+4.04,c[1]+O*1.27,U,V,2.13,2.41);
    arch('ironDark',c[0]+N*1.30,y+4.04,c[1]+O*1.30,U,V,1.89,2.28);
    colonnade(u,2.3,4.015,10.75,11);
    prism('lightTrim',c[0],y+6.44,c[1],.46,1.74,1.42,8,.39);
    prism('mosqueStone',c[0],y+6.87,c[1],.3,1.43,1.38,8,.39);
    dome('mosaicWhite',c[0],y+7.14,c[1],1.21,1.23);finial(c[0],y+8.27,c[1],.7);
  }
  // Small heads of the openings and two different gallery profiles are clearest in daylight.
  for(var sign of [-1,1]){
    var c=face(7.79*sign,6.8),tx=c[0],tz=c[1],ph=Math.PI/8;
    box('mosqueStone',tx,y+4.79,tz,3.13,9.58,3.24,.077);
    prism('lightTrim',tx,y+9.52,tz,.63,1.64,1.16,8,ph);
    for(var q=0;q<3;q++)prism('mosqueStone',tx,y+10.13+q*.127,tz,.13,1.29-q*.063,1.27-q*.063,8,ph);
    prism('mosqueStone',tx,y+10.48,tz,5.51,1.10,1.05,8,ph);
    for(var k=0;k<8;k++){
      faceArch('limestone',tx,y+10.97,tz,1.10,8,ph,k,.52,3.47,.032);
      faceArch('frostGlass',tx,y+11.04,tz,1.10,8,ph,k,.39,3.34,.058);
      var a=ph+(k+.5)*Math.PI/4,cs=Math.cos(a),sn=Math.sin(a);
      windowFace(tx+1.031*cs,y+15.39,tz+1.031*sn,-sn,cs,.16,.14);
    }
    function deck(h,r,n,p){
      prism('mosqueStone',tx,y+h,tz,.27,r*.72,r,n,p);
      prism('lightTrim',tx,y+h+.27,tz,.08,r*1.02,r*1.02,n,p);
      prism('limestone',tx,y+h+.35,tz,.068,r*.996,r*.996,n,p);
      prism('mosqueStone',tx,y+h+.418,tz,.19,r*1.02,r*1.02,n,p);
      var m=b.mosaicSlate;
      for(var j=0;j<n;j++){
        var a=p+j*2*Math.PI/n,t=a+2*Math.PI/n;
        function P(A,q){return m.add([tx+(r-.02)*Math.cos(A),y+h+q,tz+(r-.02)*Math.sin(A)],[A,q]);}
        m.quad(P(a,.59),P(a+.027,.59),P(a+.027,.99),P(a,.99));
        for(var q of [.78,.973])m.quad(P(a,q),P(t,q),P(t,q+.028),P(a,q+.028));
      }
    }
    deck(15.95,1.54,8,ph);
    prism('mosqueStone',tx,y+16.52,tz,3.83,.84,.82,16,0);
    deck(20.32,1.14,16,0);
    prism('limestone',tx,y+20.88,tz,2.37,.77,.76,8,ph);
    for(var k=0;k<8;k++)faceArch('frostGlass',tx,y+21.10,tz,.76,8,ph,k,.37,2.09,.029);
    prism('mosqueStone',tx,y+23.23,tz,.31,.77,1.02,8,ph);
    for(var q=0;q<3;q++)prism('lightTrim',tx,y+23.521+q*.12,tz,.129,1.03-q*.059,1.005-q*.059,8,ph);
    E.appendMesh(b.mosaicWhite,E.tube(function(u){return [tx,y+23.86+u*1.85,tz]},function(u){return .025+.64*Math.pow(Math.max(0,1-u*u),.78)*(.92+.21*Math.sin(u*4));},12,6,[1,0,0]));
    finial(tx,y+25.60,tz,1.04);
    [12.6,18.7,22.16].forEach(function(level){lights.push([tx,y+level,tz,.85]);});
  }
  // Light stone piers and an open iron screen below the podium. No speculative inscription.
  for(var i=-3;i<=3;i++){
    course('lightTrim',i*3.42,.05,1.19,11.14,.40,.38);
    course('mosqueStone',i*3.42,1.18,1.27,11.14,.48,.44);
    course('mosaicSlate',i*3.42,1.27,1.42,11.14,.14,.14);
  }
  for(var j=-3;j<3;j++){
    course('mosqueStone',(j+.5)*3.42,.01,.54,11.14,3.12,.22);
    atFace('mosaicSlate',(j+.5)*3.42,1.06,1.10,11.16,3.08);
    for(var k=1;k<=11;k++)atFace('mosaicSlate',j*3.42+.14+k*.26,.53,1.24,11.16,.046);
  }
  // Existing side garden retained. Its arrangement is interpretive.
  var lawnU=16.5, lawnW=13, lawnD=9;
  var lc=at(lawnU,0), lawn=b.gardenFoliage;
  var corners=[at(lawnU-lawnD/2,-lawnW/2),at(lawnU+lawnD/2,-lawnW/2),at(lawnU+lawnD/2,lawnW/2),at(lawnU-lawnD/2,lawnW/2)];
  lawn.quad.apply(lawn,corners.map(function (c) { return lawn.add([c[0],y+.06,c[1]],[0,0]); }));
  var pa=at(lawnU,0);   // Paved walk through the side garden.
  box('lightTrim',pa[0],y+.08,pa[1],lawnD+2,.08,2.6,.077,20);
  [[-1,1],[1,1],[-1,-1],[1,-1]].forEach(function (cnr,i) {
    var pp=at(lawnU+cnr[0]*3.2,cnr[1]*4.4), py=y;
    E.appendMesh(b.gardenWood,E.tube(function (u) { return [pp[0]+Math.sin(u*1.2+i)*.25,py+u*7.5,pp[1]]; },function (u) { return .24-.08*u; },7,4,[1,0,0]));
    for (var f=0;f<11;f++) {
      var fa=f*2.4+i, len=2.4+((f*7)%5)*.18, droop=.9+((f*3)%4)*.25;
      E.appendMesh(b.gardenFoliage,E.tube(function (u) { return [pp[0]+Math.sin(i*.2+1.2)*.25+Math.cos(fa)*len*u, py+7.5+Math.sin(u*Math.PI*.8)*.8-droop*u*u, pp[1]+Math.sin(fa)*len*u]; },function (u) { return .32*Math.sin(Math.PI*Math.min(1,u*1.1))+.02; },3,6,[0,1,0]));
    }
  });
  [[-1,-1],[-1,1],[1,-1],[1,1],[0,-1],[0,1]].forEach(function (lp) {   // lamp posts on the forecourt wall line
    var c2=at(lawnU+lp[0]*lawnD/2,lp[1]*(lawnW/2+.4));
    round('mosaicSlate',c2[0],y,c2[1],4.2,.08,.06,6);
    E.appendMesh(b.lightTrim,E.createOrb([c2[0],y+4.35,c2[1]],.22,1));
    lights.push([c2[0],y+4.35,c2[1],.4]);
  });
  // the low wall and railing around the forecourt
  [[0,-1],[0,1],[1,0]].forEach(function (side) {
    var len=side[0] ? lawnW : lawnD, n=Math.round(len/1.6);
    var c3=side[0] ? at(lawnU+lawnD/2,0) : at(lawnU,side[1]*(lawnW/2+.4));
    var ax=side[0] ? nx : dx, az=side[0] ? nz : dz;
    turnedLine('lightTrim',c3[0],c3[1],ax,az,y+.35,len,.7,.35,0);
    turnedLine('mosaicSlate',c3[0],c3[1],ax,az,y+1.32,len,.05,.05,0);
    for (var i=0;i<=n;i++) { var t=i/n*len-len/2; box('mosaicSlate',c3[0]+ax*t,y+1.0,c3[1]+az*t,.05,.65,.05,0); }
  });
}
// Al-Deira Hotel, Rashid Abdelhamid's two-storey hotel on the sand, from Marius Arnesen's photograph of the land side
// (April 2009), the 2009 view from the harbour, and 2011 pictures of the inner court and the roof terrace. Hand-trowelled
// terracotta render; tall round-headed windows in white surrounds with iron balconies, small arched lights between them
// and white grilles under the parapet; at the street end a band of square windows under a tiled eave, with two shallow
// domes on the roof. A low wall runs from the hotel to the sea round the beach restaurant, roofed in white canvas; a tiled
// porch over the west door, a small booth by the street. A ficus fills the inner court; wicker chairs on the roof terrace.
function inPlan(px,pz,o) {
  var c=false;
  for (var i=0,j=o.length-2;i<o.length;j=i,i+=2)
    if ((o[i+1]>pz)!==(o[j+1]>pz) && px<(o[j]-o[i])*(pz-o[i+1])/(o[j+1]-o[i+1])+o[i]) c=!c;
  return c;
}
// a canvas roof slung over a run of wall: low half-ellipse hoops from a to c, w0 wide at a and w1 at c, h high, the
// cloth sagging between them; each bay its own cloth (keys cycles through the colours), closed at the ends
function vault(keys,ax,az,cx,cz,w0,w1,y0,h) {
  var len=Math.hypot(cx-ax,cz-az), dx=(cx-ax)/len, dz=(cz-az)/len, sx=-dz, sz=dx, N=8, bay=3.2, nb=Math.max(1,Math.round(len/bay)), per=3;
  function at(along) { return [ax+dx*along, az+dz*along, M.mix(w0,w1,along/len)]; }
  function ring(m,along,sag) {
    var row=[], p=at(along);
    for (var k=0;k<=N;k++) { var t=-1+2*k/N, yy=y0+h*(1-sag)*Math.sqrt(Math.max(0,1-t*t));
      row.push(m.add([p[0]+sx*t*p[2]/2,yy,p[1]+sz*t*p[2]/2],[k/N,along/4])); }
    return row;
  }
  for (var bi=0;bi<nb;bi++) {
    var m=b[keys[(bi*7+3)%keys.length]], rows=[];
    for (var j=0;j<=per;j++) { var u=j/per; rows.push(ring(m,(bi+u)*len/nb,.22*Math.sin(Math.PI*u)*Math.sin(Math.PI*u))); }
    for (j=0;j<per;j++) for (var k=0;k<N;k++) m.quad(rows[j][k],rows[j+1][k],rows[j+1][k+1],rows[j][k+1]);
    [[0,0],[nb-1,per]].forEach(function (e) {
      if (e[0]!==bi) return; var row=rows[e[1]], pe=at(e[1] ? (bi+1)*len/nb : bi*len/nb), mid=m.add([pe[0],y0,pe[1]],[.5,0]);
      for (var k2=0;k2<N;k2++) m.tri(mid,row[k2],row[k2+1]);
    });
    if (bi>0) { var hp=at(bi*len/nb);                                                   // the hoop the cloth is stretched over
      E.appendMesh(b.ironDark,E.tube(function (u) { var t=-1+2*u; return [hp[0]+sx*t*hp[2]/2,y0+h*Math.sqrt(Math.max(0,1-t*t))+.035,hp[1]+sz*t*hp[2]/2]; },
        function () { return .035; },4,14,[dx,0,dz])); }
  }
}
function deira(p, entry, buildings) {
  var x=p.x,z=p.z,y=H.elevation(z)-.08, plan=entry[1], outline=plan[0], top=7.8, streetZ=259.5, pattern='sbsbbsbbsb';
  H.drawFootprint(b.deiraRender,plan,y-.3,y+top);
  for (var i=0;i<outline.length;i+=2) {
    var j=(i+2)%outline.length, ax=outline[i],az=outline[i+1],vx=outline[j]-ax,vz=outline[j+1]-az;
    var n=Math.hypot(vx,vz), dx=vx/n,dz=vz/n,mx=dz,mz=-dx, yaw=Math.atan2(dz,dx);
    if (inPlan(ax+vx*.5+mx*.6,az+vz*.5+mz*.6,outline)) { mx=-mx; mz=-mz; }
    var cx=ax+vx*.5, cz=az+vz*.5, adx=-mz, adz=mx;                                        // arches are wound to face out
    turnedLine('deiraRender',cx-mx*.11,cz-mz*.11,dx,dz,y+top+.42,n,.84,.22,i);          // the parapet
    turnedLine('lightTrim',cx-mx*.11,cz-mz*.11,dx,dz,y+top+.86,n+.04,.06,.28,i);        // its white coping
    // the tiled pent roof over the street end's window band, wherever this wall runs past it
    var u0=0,u1=1;
    if (Math.abs(vz)>.01) { var us=(streetZ-az)/vz; if (vz>0) u0=Math.max(0,us); else u1=Math.min(1,us); }
    else if (az<streetZ) u1=0;
    if (u1-u0>.05) {
      var el=(u1-u0)*n, eu=(u0+u1)/2, ex=ax+vx*eu, ez=az+vz*eu;
      for (var st=0;st<4;st++) box('deiraTile',ex+mx*(.75-st*.18),y+top-.72+st*.17,ez+mz*(.75-st*.18),el+.9-st*.1,.19,1.5-st*.36,yaw,i);
      box('deiraTile',ex+mx*1.48,y+top-.86,ez+mz*1.48,el+.9,.22,.08,yaw,i);
    }
    if (n<6) continue;
    var bays=Math.max(2,Math.round(n/2.75)), bw=n/bays;
    for (var k=0;k<bays;k++) {
      var u=(k+.5)/bays, wx=ax+vx*u, wz=az+vz*u;
      var nearPorch=Math.hypot(wx-504.0,wz-255.4)<1.9;
      if (wz>streetZ) {                                                                  // the square-windowed block
        box('lightTrim',wx+mx*.05,y+top-1.5,wz+mz*.05,bw-.04,1.4,.1,yaw,k);
        box('landmarkGlass',wx+mx*.11,y+top-1.5,wz+mz*.11,bw-.5,1.0,.04,yaw,k);
        box('lightTrim',wx+mx*.14,y+top-1.5,wz+mz*.14,.07,1.0,.05,yaw,k);
        box('landmarkGlass',wx+mx*.05,y+2.0,wz+mz*.05,1.0,1.2,.04,yaw,k);
        box('lightTrim',wx+mx*.1,y+1.36,wz+mz*.1,1.2,.08,.14,yaw,k);
        if (k%2) box('kioskGrey',wx+mx*.3+dx*1.1,y+3.6,wz+mz*.3+dz*1.1,.8,.5,.4,yaw,k);  // an air conditioner
        continue;
      }
      if (pattern[k%pattern.length]==='b' || bays<3) {                                   // a tall window and its balcony
        arch('lightTrim',wx+mx*.05,y+3.4,wz+mz*.05,adx,adz,2.15,3.0);
        arch('landmarkGlass',wx+mx*.085,y+3.58,wz+mz*.085,adx,adz,1.7,2.62);
        box('lightTrim',wx+mx*.1,y+4.65,wz+mz*.1,1.7,.06,.05,yaw,k);
        box('lightTrim',wx+mx*.32,y+3.48,wz+mz*.32,2.15,.08,.62,yaw,k);
        box('ironDark',wx+mx*.6,y+3.8,wz+mz*.6,2.0,.55,.02,yaw,k);
        box('ironDark',wx+mx*.6,y+4.09,wz+mz*.6,2.05,.04,.05,yaw,k);
      } else {                                                                           // a small arched light
        arch('lightTrim',wx+mx*.05,y+4.55,wz+mz*.05,adx,adz,1.1,1.55);
        arch('landmarkGlass',wx+mx*.085,y+4.68,wz+mz*.085,adx,adz,.76,1.26);
      }
      box('lightTrim',wx+mx*.05,y+top-.55,wz+mz*.05,.95,.26,.06,yaw,k);                 // a white grille under the parapet
      box('ironDark',wx+mx*.09,y+top-.55,wz+mz*.09,.62,.1,.03,yaw,k);
      if (!nearPorch) { box('landmarkGlass',wx+mx*.05,y+1.9,wz+mz*.05,.9,1.1,.04,yaw,k);  // the ground floor
        box('lightTrim',wx+mx*.1,y+1.3,wz+mz*.1,1.1,.08,.14,yaw,k); }
    }
  }
  // the roof: two domes on low drums at the street end, a tank, the open court and its tree, the terrace over the sea
  [[513.5,264.2,2.5,1.5],[522.4,261.8,2.3,1.4]].forEach(function (d,di) {
    round('deiraRender',d[0],y+top,d[1],.75,d[2]+.05,d[2]+.05,16);
    dome('deiraTile',d[0],y+top+.75,d[1],d[3],d[2]);
  });
  round('tableWhite',508.6,y+top,261.5,1.1,.55,.55,10);
  box('kioskGrey',526.5,y+top+.3,257.5,.9,.6,.5,.3,1);
  var cy=-.18, ccx=516.2, ccz=252.6;
  box('ironDark',ccx,y+top+.02,ccz,5.0,.06,4.4,cy,2);                                    // looking down into the court
  turnedLine('lightTrim',ccx-Math.sin(cy)*2.4,ccz+Math.cos(cy)*2.4,Math.cos(cy),Math.sin(cy),y+top+.2,5.4,.4,.2,3);
  turnedLine('lightTrim',ccx+Math.sin(cy)*2.4,ccz-Math.cos(cy)*2.4,Math.cos(cy),Math.sin(cy),y+top+.2,5.4,.4,.2,4);
  [[0,0,2.2,1.6],[1.3,.9,1.6,1.2],[-1.2,-.6,1.7,1.1],[.4,-1.2,1.4,1.0]].forEach(function (c) {
    dome('gardenFoliage',ccx+c[0],y+top-.6,ccz+c[1],c[3]+.6,c[2]);
  });
  var tx=Math.cos(-.18), tz=Math.sin(-.18);                                                // along the sea parapet
  for (var t=0;t<4;t++) {
    var tu=-7.5+t*5, px=516+tx*tu+.18*2.2, pz=243.6+tz*tu+.984*2.2;
    box('lightTrim',px,y+top+.72,pz,.8,.05,.8,-.18,t);
    round('ironDark',px,y+top,pz,.7,.04,.04,4);
    for (var q=0;q<3;q++) {
      var an=-.18+(q-1)*1.4+Math.PI/2, sx=px+Math.cos(an)*.85, sz=pz+Math.sin(an)*.85;
      box('wicker',sx,y+top+.22,sz,.62,.44,.62,an,q);
      box('wicker',sx+Math.cos(an)*.27,y+top+.62,sz+Math.sin(an)*.27,.1,.5,.62,an,q);
    }
    if (t%3===0) lights.push([px,y+top+1.4,pz,.25,1.1]);
  }
  // the low walls of the beach restaurant, from the hotel's sea corner to the sand, under long canvas vaults
  var wy=H.elevation(230)-.3, wh=2.7, edgeZ=246.2;
  ['way_299206998','way_299207007'].forEach(function (id) {
    var e=buildings.find(function (v) { return v[2]===id; });
    if (!e) return;
    var o=e[1][0];
    for (var q=0;q<o.length;q+=2) {
      var a2=[o[q],o[q+1]], c2=[o[(q+2)%o.length],o[(q+3)%o.length]];
      if (a2[1]>edgeZ && c2[1]>edgeZ) continue;                                          // the stretch along the hotel is open
      if (a2[1]>edgeZ || c2[1]>edgeZ) {
        var hi=a2[1]>edgeZ ? a2:c2, lo=hi===a2 ? c2:a2, f=(edgeZ-lo[1])/(hi[1]-lo[1]);
        hi=[lo[0]+(hi[0]-lo[0])*f,edgeZ]; if (a2[1]>edgeZ) a2=hi; else c2=hi;
      }
      var l2=Math.hypot(c2[0]-a2[0],c2[1]-a2[1]);
      if (l2<.3) continue;
      var ux=(c2[0]-a2[0])/l2, uz=(c2[1]-a2[1])/l2, mxw=(a2[0]+c2[0])/2, mzw=(a2[1]+c2[1])/2;
      turnedLine('deiraRender',mxw,mzw,ux,uz,wy+wh/2,l2+.25,wh,.25,q);
      turnedLine('lightTrim',mxw,mzw,ux,uz,wy+wh+.03,l2+.3,.08,.32,q);
      if (l2>20) { var dpx=a2[0]+ux*l2*.62, dpz=a2[1]+uz*l2*.62;                         // a plain door in the long walls
        box('lightTrim',dpx,wy+1.05,dpz,1.2,2.1,.3,Math.atan2(uz,ux),q); box('landmarkGlass',dpx,wy+1.0,dpz,.95,1.95,.32,Math.atan2(uz,ux),q); }
    }
  });
  turnedLine('deiraRender',(497.8+502.3)/2,edgeZ,1,0,wy+wh/2,4.6,wh,.25,9);               // closing it against the hotel
  turnedLine('lightTrim',(497.8+502.3)/2,edgeZ,1,0,wy+wh+.03,4.7,.08,.32,9);
  var cloth=['canvas','canvas','canvasCream','canvas','canvasGrey'];                     // each vault spans its run wall to wall
  // axes and widths measured between the two walls each vault spans (OSM way_299206998 and way_299207007)
  vault(cloth,499.06,213.2,501.38,245.9,6.97,7.4,wy+wh,1.0);                            // over the west run and its sea corner
  vault(cloth,502.9,215.9,521.4,213.27,8.11,7.56,wy+wh,1.1);                             // over the sea run
  vault(cloth,521.4,215.42,528.9,214.15,11.86,11.24,wy+wh,1.2);
  vault(cloth,527.1,222.5,529.22,243.0,4.29,2.88,wy+wh,.85);                             // and the east run
  round('tableWhite',499.6,wy+wh,246.2,1.1,.5,.5,10);                                    // the tank on the closing wall
  // dry grass and a few low bushes on the open ground before the hotel's west front
  var sr=(function () { var q=9137; return function () { q=(q*16807)%2147483647; return q/2147483647; }; })();
  for (var sc=0;sc<30;sc++) { var sz2=247.5+sr()*21, sx2=495.5+sr()*(506.4-4.1*(268.4-sz2)/22.4-496.6), gy2=H.elevation(sz2)-.1;
    for (var bl=0;bl<7;bl++) { var ba=sr()*6.283, bh=.25+sr()*.35, lean=.3+sr()*.4, bx2=sx2+(sr()-.5)*.3, bz2=sz2+(sr()-.5)*.3, wx2=-Math.sin(ba)*.04, wz2=Math.cos(ba)*.04;
      for (var fc=0;fc<2;fc++) { var g0=b.scrubDry.add([bx2-wx2,gy2,bz2-wz2]), g1=b.scrubDry.add([bx2+wx2,gy2,bz2+wz2]), g2=b.scrubDry.add([bx2+Math.cos(ba)*bh*lean,gy2+bh,bz2+Math.sin(ba)*bh*lean]);
        if (fc) b.scrubDry.tri(g1,g0,g2); else b.scrubDry.tri(g0,g1,g2); } } }
  for (var sb=0;sb<4;sb++) { var bz3=250+sr()*17, bx3=497+sr()*(504-4.1*(268.4-bz3)/22.4-497); E.appendMesh(b.gardenFoliage,E.createOrb([bx3,H.elevation(bz3)+.15,bz3],.45+sr()*.3,.6)); }
  // the porch on the hotel's west wall: a tiled roof on two posts over the door, and two cloth awnings, all square to it
  var pz0=255.4, px0=506.4-4.1*(268.4-pz0)/22.4, wl=Math.hypot(4.1,22.4), tdx=4.1/wl, tdz=22.4/wl, onx=-tdz, onz=tdx, pyaw=Math.atan2(onz,onx);
  function wp(out,al) { return [px0+onx*out+tdx*al, pz0+onz*out+tdz*al]; }
  var q1=wp(1.25,0); box('deiraTile',q1[0],y+3.15,q1[1],2.5,.14,4.6,pyaw,7);
  q1=wp(2.45,0); box('deiraTile',q1[0],y+3.02,q1[1],.2,.2,4.7,pyaw,7);
  [-2.1,2.1].forEach(function (o2) { var pp=wp(2.3,o2); box('lightTrim',pp[0],y+1.54,pp[1],.16,3.1,.16,pyaw,8); });
  q1=wp(.06,0); box('lightTrim',q1[0],y+1.2,q1[1],.1,2.4,1.5,pyaw,9);
  q1=wp(.1,0); box('canvas',q1[0],y+1.15,q1[1],.04,2.2,1.2,pyaw,10);
  [-5.0,4.8].forEach(function (al) { var aw=wp(.6,al); box('canvas',aw[0],y+2.45,aw[1],1.1,.06,1.6,pyaw,11); });
  q1=wp(1.4,0); lights.push([q1[0],y+2.8,q1[1],.35,1.4]);
  // the booth at the street corner, under a tiled hip roof
  var by=H.elevation(272)-.3, bxc=503.6, bzc=272.2, byw=-.18;
  box('boothOchre',bxc,by+1.35,bzc,2.1,2.7,2.1,byw,13);
  box('landmarkGlass',bxc-Math.cos(byw)*1.06,by+1.75,bzc-Math.sin(byw)*1.06,.04,.8,1.2,byw,14);
  box('lightTrim',bxc,by+2.74,bzc,2.3,.1,2.3,byw,15);
  prism('deiraTile',bxc,by+2.78,bzc,.9,1.95,.1,4,Math.PI/4+byw);
  // tables under parasols in the walled garden on the sea side
  [[510,230],[516.5,234],[521,227.5],[512,225]].forEach(function (g,gi) {
    var gy=H.elevation(g[1])-.08;
    round('tableWhite',g[0],gy,g[1],2.3,.05,.05,4);
    prism(gi%2 ? 'canvas':'deiraTile',g[0],gy+2.0,g[1],.5,1.5,.06,8,0);
    box('lightTrim',g[0],gy+.72,g[1],.9,.05,.9,gi,gi);
    for (var q2=0;q2<4;q2++) { var a3=q2*Math.PI/2+gi*.4; box('wicker',g[0]+Math.cos(a3)*.85,gy+.25,g[1]+Math.sin(a3)*.85,.6,.5,.6,a3,q2); }
    lights.push([g[0],gy+1.9,g[1],.22,1.7]);
  });
}
// Sharif Sarhan's lighthouse (2016), from Mounir Kleibo's photograph (Dec 2019 / Feb 2020) and Mohammed Masri's (2017):
// a grey concrete plinth in a low round island on the paved plaza; a tapering tower clad in triangles, mostly white and
// pale grey with red, blue, yellow, green and black among them, every triangle held in a dark steel frame; a frosted
// lantern with dark mullions and a railing round its foot; a ribbed silver dome and a tall needle. About 15 m in all.
// The coffee stalls across the square from the lighthouse, from a dusk photograph looking past the tower towards the
// city, and Middle East Eye's 2019 captions of evening stalls at the port: a low row of painted kiosks under red sheet
// roofs and striped awnings, red plastic chairs set out on the paving, red-and-white barriers along the road, a blue
// banner, and battery LED strings that light it after dark. The row's exact place and count are interpretive.
function kiosks(p) {
  var cx=p.x+3, cz=p.z+33, ux=1, uz=0, nx=0, nz=-1, yaw=0, n=5, w=3.0;   // a row east-west on the city side of the tower (+z is south here), facing it
  var y=Math.max(.8,H.groundY(cx,cz)), rr=(function () { var s=7177; return function () { s=(s*16807)%2147483647; return s/2147483647; }; })();
  function at(u,v) { return [cx+ux*u+nx*v, cz+uz*u+nz*v]; }                    // u along the row, v out towards the square
  var bodies=['kioskWhite','kioskBlue','kioskWhite','kioskGrey','kioskBlue'];
  for (var i=0;i<n;i++) {
    var u=(i-(n-1)/2)*w, c=at(u,-1.1), h=2.45+rr()*.2, k=bodies[i];
    box(k,c[0],y+h/2,c[1],w-.45,h,2.2,yaw,10+i);                                   // the stall, a hand's width from the next
    box(k==='kioskBlue' ? 'kioskWhite':'kioskBlue',c[0],y+.45,c[1],w-.41,.9,2.24,yaw,15+i);   // a painted dado all round
    var bk=at(u+(rr()-.5)*.6,-2.23); box('landmarkGlass',bk[0],y+1.0,bk[1],.8,1.9,.05,yaw,25+i);   // the back door
    var f=at(u,.02);
    box('kioskInside',f[0],y+1.55,f[1],w-.9,1.0,.06,yaw,20+i);                         // the serving hatch, open on a lit inside
    var sh=at(u,-.05); box('lightTrim',sh[0],y+1.75,sh[1],w-1.0,.04,.2,yaw,22+i);         // a shelf inside
    for (var g=0;g<6;g++) { var gp=at(u-w/2+.65+g*(w-1.3)/5,-.02); box(g%3 ? 'tableWhite':'kioskRed',gp[0],y+1.85,gp[1],.12,.18,.1,yaw,23+g); }   // cups, tins, a kettle
    var ct=at(u,.22); box('lightTrim',ct[0],y+1.02,ct[1],w-.7,.07,.42,yaw,30+i);  // the counter
    var r0=at(u,-1.0); box('kioskRed',r0[0],y+h+.06,r0[1],w+.06,.1,2.6,yaw,40+i);  // the red sheet roof
    for (var s=0;s<6;s++) {                                                        // the striped awning over the hatch
      var a=at(u-w/2+.25+s*(w-.5)/5,.75);
      box(s%2 ? 'awnWhite':'kioskRed',a[0],y+h-.28,a[1],(w-.5)/5+.02,.05,1.3,yaw,50+s);
    }
    var v1=at(u,1.4); box('kioskRed',v1[0],y+h-.42,v1[1],w-.3,.22,.04,yaw,60+i);   // the scalloped valance
    if (i===2) { var bn=at(u,.05); box('bannerBlue',bn[0],y+h+.45,bn[1],w*1.6,.65,.08,yaw,70); }   // the blue banner
    for (var l=0;l<4;l++) { var lp=at(u-w/2+.4+l*(w-.8)/3,1.38); lights.push([lp[0],y+h-.5,lp[1],.2]); }   // the LED string
    for (var t=0;t<2;t++) {                                                        // tables and red chairs on the paving
      var tc=at(u+(t?.75:-.75)+(rr()-.5)*.4,2.6+t*1.4+rr()*.5);
      box('tableWhite',tc[0],y+.7,tc[1],.72,.04,.72,rr()*.6,79);                      // square plastic table top
      round('tableWhite',tc[0],y,tc[1],.68,.04,.04,4);
      for (var q=0;q<4;q++) {
        var an=q*Math.PI/2+rr()*.5, sx=tc[0]+Math.cos(an)*.62, sz=tc[1]+Math.sin(an)*.62;
        box('chairRed',sx,y+.4,sz,.4,.05,.4,an,80+q);                             // seat
        [[-1,-1],[1,-1],[-1,1],[1,1]].forEach(function (lg) { box('chairRed',sx+Math.cos(an)*lg[0]*.17-Math.sin(an)*lg[1]*.17,y+.2,sz+Math.sin(an)*lg[0]*.17+Math.cos(an)*lg[1]*.17,.04,.4,.04,an,85); });
        box('chairRed',sx+Math.cos(an)*.19,y+.66,sz+Math.sin(an)*.19,.04,.48,.4,an,90+q);   // back
      }
    }
  }
  [-1,1].forEach(function (sd) {                                                   // two tall parasols over the seating
    var pc=at(sd*w*1.2,3.4);
    round('tableWhite',pc[0],y,pc[1],2.3,.04,.04,4);
    round(sd<0 ? 'kioskRed':'awnWhite',pc[0],y+2.3,pc[1],.45,1.6,.05,10);
  });
  for (var bb=0;bb<9;bb++) {                                                       // the barriers along the road edge
    var bp=at((bb-4)*1.9,7.2);
    box(bb%2 ? 'fenceWhite':'fenceRed',bp[0],y+.45,bp[1],1.8,.5,.35,yaw,100+bb);
  }
}

function beacon(p) {
  var x=p.x,z=p.z,y=Math.max(.8,H.groundY(x,z));
  // the island: a low concrete curb round a bed of sand
  round('plinthGrey',x,y-.06,z,.42,3.6,3.6,32);
  var bed=b.canopy, center=bed.add([x,y+.3,z],[0,0]);
  for (var i=0;i<32;i++) {
    var a=i*Math.PI/16,c=(i+1)*Math.PI/16;
    bed.tri(center,bed.add([x+3.45*Math.cos(c),y+.3,z+3.45*Math.sin(c)],[1,0]),bed.add([x+3.45*Math.cos(a),y+.3,z+3.45*Math.sin(a)],[0,1]));
  }
  round('lightTrim',x,y+.34,z,.08,3.62,3.62,32);
  // the plinth
  round('plinthGrey',x,y+.3,z,2.35,2.15,2.12,24);
  round('plinthGrey',x,y+2.62,z,.18,2.25,2.25,24);
  // the clad tower
  var weights=[['mosaicWhite',34],['mosaicGrey',16],['mosaicBlue',12],['mosaicRed',10],['mosaicYellow',9],['mosaicGreen',7],['mosaicBlack',8],['lightTrim',4]];
  var total=weights.reduce(function (t,w) { return t+w[1]; },0);
  function pick(v) { var acc=0; for (var i=0;i<weights.length;i++) { acc+=weights[i][1]; if (v*total<acc) return weights[i][0]; } return 'mosaicWhite'; }
  var r=M.rng(2016), rows=11, columns=14, y0=y+2.8, th=6.6, rb=2.05, rt=1.3;
  function point(c,row,out) {
    var angle=(c+(row%2)*.5)*2*Math.PI/columns, u=row/rows, radius=M.mix(rb,rt,u)+(out||0);
    return [x+Math.cos(angle)*radius,y0+u*th,z+Math.sin(angle)*radius];
  }
  function triangle(a,c,d) {
    var mesh=b[pick(r())];
    mesh.tri(mesh.add(a,[0,0]),mesh.add(c,[1,0]),mesh.add(d,[.5,1]));
  }
  function bar(a,c) { E.appendMesh(b.mosaicBlack,E.tube(function (u) { return [M.mix(a[0],c[0],u),M.mix(a[1],c[1],u),M.mix(a[2],c[2],u)]; },function () { return .018; },4,1,[0,1,0])); }
  for (var row=0;row<rows;row++) for (var c=0;c<columns;c++) {
    var a=point(c,row), d=point(c+1,row), u=point(c,row+1), v=point(c+1,row+1);
    if (row%2) { triangle(a,u,v); triangle(a,v,d); } else { triangle(a,u,d); triangle(d,u,v); }
    var A=point(c,row,.02), D2=point(c+1,row,.02), U=point(c,row+1,.02), V=point(c+1,row+1,.02);
    bar(A,D2);
    if (row%2) { bar(A,U); bar(A,V); } else { bar(A,U); bar(D2,U); }
  }
  // the lantern: a frosted drum on a dark ring, mullions, two bands, a railing at its foot
  var ly=y0+th;
  round('mosaicBlack',x,ly,z,.22,1.45,1.8,16);
  round('mosaicBlack',x,ly+.22,z,.12,1.85,1.85,24);
  for (var k=0;k<20;k++) { var ka=k*Math.PI/10; box('mosaicBlack',x+Math.cos(ka)*1.8,ly+.72,z+Math.sin(ka)*1.8,.04,.9,.04,0); }
  round('mosaicBlack',x,ly+1.16,z,.05,1.8,1.8,24);
  prism('frostGlass',x,ly+.34,z,2.0,1.5,1.5,12,0);
  for (var k=0;k<12;k++) { var ma=k*Math.PI/6; box('mosaicBlack',x+Math.cos(ma)*1.53,ly+1.34,z+Math.sin(ma)*1.53,.06,2.0,.06,0); }
  [ly+.95,ly+1.62].forEach(function (hy) { round('mosaicBlack',x,hy,z,.06,1.54,1.54,24); });
  round('domeSilver',x,ly+2.34,z,.16,1.6,1.6,24);
  // the ribbed silver dome and its needle
  dome('domeSilver',x,ly+2.5,z,1.5,1.55);
  for (var k=0;k<12;k++) {
    var ra=k*Math.PI/6;
    E.appendMesh(b.mosaicGrey,E.tube(function (u) { var rr=1.57*Math.pow(1-u*u,.62); return [x+Math.cos(ra)*rr,ly+2.5+u*1.48,z+Math.sin(ra)*rr]; },function () { return .03; },4,8,[0,1,0]));
  }
  round('mosaicBlack',x,ly+3.95,z,2.2,.09,.012,6);
  for (var k=0;k<4;k++) lights.push([x+Math.cos(k*Math.PI/2)*.9,ly+1.3,z+Math.sin(k*Math.PI/2)*.9,.3]);
  lights.push([x,ly+1.3,z,.3,9]);   // the lamp itself, a glow that carries out to sea and across the square   // the lamp, seen through the frosted drum from every side
}
function rashidGarden() {
  return;   // the garden's trees are now grown for real by trees.js (pines, olives, ficus) at these same points
  var r=M.rng(2014);
  BAHR_MAP.rashidTrees.forEach(function (p) {
    var x=p[0],z=p[1],y=H.elevation(z),size=.8+r()*.45;
    round('gardenWood',x,y,z,3.1*size,.2*size,.1*size,7);
    for(var branch=0;branch<5;branch++) {
      var a=branch*2.4+r()*.5, radial=(.75+r())*size;
      var top=[x+Math.cos(a)*radial,y+(3.6+r()*1.3)*size,z+Math.sin(a)*radial];
      E.appendMesh(b.gardenFoliage,E.createOrb(top,(1.27+r()*.58)*size,.65+r()*.28));
    }
  });
}
function cafe(p) {
  var x=p.x,z=p.z,y=Math.max(1.25,H.elevation(z));
  for(var level=0;level<2;level++) {
    var deck=y+level*2.9+.34, outerZ=z-5.5+level*2.2;
    box('cedar',x,deck,outerZ,21-4*level,.36,11-1.8*level,-.09,level);
    box('cedar',x,deck+.73,outerZ-5.3+level*.9,20.8-4*level,.16,.16,-.09);
    for (var col=0;col<6;col++) {
      var px=x-8.6+col*3.45, pz=outerZ-4.2+col*.25;
      box('cedar',px,deck-1.52,pz,.34,3.45,.34,0,col);
      box('cedar',px,deck+.35,pz-1.09,.12,.90,.12);
      if(level && col>0 && col<5) {
        round('cedar',px,deck+.1,pz+2,2.15,.065,.065,6);
        dome(col%2 ? 'canopy' : 'mosaicRed',px,deck+2.12,pz+2,.55,1.36);
      }
    }
  }
  box('cedar',x+2.7,y+4.38,z+1,15.9,2.65,4.4,-.09);
  box('canopy',x+2.7,y+5.85,z+.65,16.8,.28,5.65,-.09);
}
function commodore(entry) {
  var part=entry[1], ring=part[0], count=part[2][0];
  var y=H.elevation(ring[1])-.10, height=22;
  var edges=[];
  for(var i=0;i<count;i++) {
    var j=(i+1)%count*2, ax=ring[i*2],az=ring[i*2+1], vx=ring[j]-ax,vz=ring[j+1]-az;
    var len=Math.hypot(vx,vz);
    edges.push({x:ax,z:az,dx:vx/len,dz:vz/len,w:len,mx:(ax+ring[j])*.5});
  }
  // The geotag places the camera on the ENE side. Use the landward end of that wall
  // for the photographed entrance. Keep the archived outline for the main volume.
  var front=edges.reduce(function (a,c) { return a.mx>c.mx?a:c; });
  var direction=front.dz>0?1:-1, dx=front.dx*direction,dz=front.dz*direction;
  var nx=dz,nz=-dx, span=18.3, offset=front.w*.72;
  var x=front.x+front.dx*(direction>0?offset:front.w-offset);
  var z=front.z+front.dz*(direction>0?offset:front.w-offset);
  var roof=y+height;
  H.drawFootprint(b.hotelOchre,part,y,roof);
  H.drawFootprint(b.hotelRoof,part,roof-.02,roof+.028);
  entry[3].forEach(function (rim) { H.drawFootprint(b.hotelCream,rim,roof-.025,roof+.44); });
  function at(u,v,depth) { return [x+u*dx+depth*nx,y+v,z+u*dz+depth*nz]; }
  function bar(key,u,v,depth,w,h,d) {
    var q=at(u,v,depth);
    turnedLine(key,q[0],q[2],dx,dz,q[1],w,h,d,0);
  }
  function panel(key,u0,u1,v0,v1,d0,d1) {
    var layer=b[key];
    var a=layer.add(at(u0,v0,d0),[0,0]),c=layer.add(at(u0,v1,d0),[0,1]);
    var d=layer.add(at(u1,v1,d1),[1,1]),e=layer.add(at(u1,v0,d1),[1,0]);
    layer.quad(a,c,d,e);
  }
  // Side and rear glazing is an inferred regular room grid.
  edges.forEach(function (edge) {
    var bays=Math.max(2,Math.round(edge.w/3.8));
    for(var bay=0;bay<bays;bay++) {
      var along=(bay+.5)*edge.w/bays;
      var px=edge.x+edge.dx*along,pz=edge.z+edge.dz*along;
      if(edge===front && Math.abs((px-x)*dx+(pz-z)*dz)<span*.53) continue;
      var ex=edge.dz,ez=-edge.dx;
      // The rings are counterclockwise in the map's x/z plane.
      for(var f=0;f<6;f++) {
        var level=y+3.45+f*3.05;
        turnedLine('hotelCream',px+ex*.065,pz+ez*.065,edge.dx,edge.dz,level-1.01,1.65,.12,.18,bay);
        turnedLine('hotelGlassDark',px+ex*.04,pz+ez*.04,edge.dx,edge.dz,level,1.46,1.68,.085,bay);
      }
    }
  });
  // Cream columns and a continuous cornice frame the tall glazed lobby.
  var half=span/2;
  for(var col=0;col<16;col++) {
    var a=-half+span*col/16,d=a+span/16;
    for(var row=0;row<5;row++) {
      var lo=.22+row*1.05;
      panel((row+col*3)%7<2?'hotelGlassDark':'hotelGlass',a+.028,d-.028,lo+.022,lo+1.025,.13,.13);
    }
    bar('hotelMetal',a+.012,2.84,.15,.063,5.38,.075);
  }
  [-half+.17,-5.1,5.1,half-.17].forEach(function (u) {
    bar('hotelCream',u,2.72,.44,.48,5.46,.54);
  });
  bar('hotelCream',0,5.7,.32,span+.22,.46,.93);
  bar('hotelCream',0,5.97,.34,span+.37,.16,1.07);
  bar('hotelOchre',0,.11,.27,span,.18,.77);
  // The photo shows five ranks of square windows on the two ochre flanks.
  [-7.25,-4.65,4.65,7.25].forEach(function (u) {
    for(var row=0;row<5;row++) {
      var mid=7.68+row*3.04;
      bar('hotelCream',u,mid-.93,.16,1.76,.14,.33);
      panel('hotelGlass',u-.79,u+.79,mid-.84,mid+.86,.15,.15);
      bar('hotelMetal',u,mid,.155,.054,1.75,.07);
    }
  });
  // The bay is a shallow cylinder section. Each pane follows the curve.
  var halfBay=3.37, base=5.87;
  function bow(u) { var t=u/halfBay; return .20+1.64*(1-t*t); }
  for(var pane=0;pane<16;pane++) {
    var u0=-halfBay+pane*halfBay/8, u1=u0+halfBay/8;
    for(var f=0;f<10;f++) {
      var v=base+f*1.585;
      panel((pane*5+f*3)%13<3?'hotelGlassDark':'hotelGlass',u0+.016,u1-.016,v+.018,v+1.562,bow(u0)+.025,bow(u1)+.025);
    }
    bar('hotelMetal',u0,13.79,bow(u0)+.034,.048,15.84,.052);
    panel('hotelCream',u0,u1,21.72,22.12,bow(u0)+.017,bow(u1)+.017);
    var cap=b.hotelRoof;
    cap.quad(cap.add(at(u0,22.12,0)),cap.add(at(u0,22.12,bow(u0)+.017)),
      cap.add(at(u1,22.12,bow(u1)+.017)),cap.add(at(u1,22.12,0)));
  }
  bar('hotelMetal',halfBay,13.79,bow(halfBay)+.034,.048,15.84,.052);
  bar('hotelGlassDark',0,1.34,.20,3.27,2.62,.15);
  [-1.64,0,1.64].forEach(function (u) { bar('hotelMetal',u,1.35,.3,.085,2.7,.11); });
  bar('hotelCream',0,3.83,.87,10.6,.22,1.64);
  bar('hotelCream',0,4.20,1.58,10.2,.76,.12);
  // Bake the visible lettering into small runs of geometry so the sign works offline.
  var sign=document.createElement('canvas');
  sign.width=340;sign.height=32;
  // read back once on the CPU: a GPU canvas's getImageData waits for the GPU, which is still compiling the shaders
  var ctx=sign.getContext('2d',{willReadFrequently:true});
  if(ctx) {
    ctx.font='bold 29px Georgia, serif';ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.fillText('Commodore Gaza Hotel',170,17,327);
    var mask=ctx.getImageData(0,0,340,32).data;
    for(var sy=0;sy<32;sy+=2) {
      for(var sx=0;sx<340;) {
        if(mask[(sy*340+sx)*4+3]<117) { sx++;continue; }
        var start=sx++;
        while(sx<340&&mask[(sy*340+sx)*4+3]>=117)sx++;
        panel('hotelSign',(170-sx)*.027,(170-start)*.027,4.49-(sy+2)*.020,4.49-sy*.020,1.648,1.648);
      }
    }
  }
  // Enter from the Al-Rashid Street side of the block, where the neighboring hotel
  // does not obstruct the lobby and sign.
  D.commodoreView={tx:x+nx*.3,ty:y+10.9,tz:z+nz*.3,
    yaw:Math.atan2(nx,nz)-.78,pitch:.095,r:40};
  D.commodorePin=[x,roof+2.2,z];
}

// Harbour-core facades. This layer only changes surface dress. No interior, name,
// family assignment or household history is inferred from a mapped outline.
var homesNamed = new Set(BAHR_MAP.places.map(function(q){return q.osm;}));
var ADAM_WAY = 'way_41255927';
D.facadePass={version:1, named:[], ordinary:[], ordinaryWindows:0, ordinaryQuads:0, hotelQuads:0,
  note:'Adam Hotel: its pale window grid, warm return and dark upper ribbons follow 2014 and 2018 photographs. Bay counts, exact face assignment and spacing are interpretive. The original mapped shell and roofline have been retained. Anonymous window fittings are representative and do not identify households.'};
function homesInside(entry){
  var p=entry[1][0],n=entry[1][2][0];
  for(var k=0;k<n;k++) if(p[k*2]<-266 || p[k*2]>334 || p[k*2+1]<110 || p[k*2+1]>400) return false;
  return true;
}
function adamEdges(entry){
  if(entry[2]!==ADAM_WAY||!homesInside(entry)) return null;
  var p=entry[1][0],n=entry[1][2][0]; if(n!==4) return null;
  var es=[], area=0;
  for(var k=0;k<n;k++){var j=(k+1)%n;area+=p[k*2]*p[2*j+1]-p[2*k+1]*p[j*2];}
  for(var k=0;k<n;k++){
    var j=(k+1)%n,ax=p[k*2],az=p[k*2+1],dx=p[j*2]-ax,dz=p[j*2+1]-az,len=Math.hypot(dx,dz);
    if(len<3) return null; dx/=len;dz/=len;
    es.push({i:k,x:ax,z:az,dx:dx,dz:dz,nx:(area>0?1:-1)*dz,nz:-(area>0?1:-1)*dx,w:len});
  }
  // Choose the broad face turned towards the harbour and its seaward return.
  // This orientation is an interpretation, not a registered photogrammetric solve.
  var broad=es.slice().sort(function(a,b){return a.nx-b.nx;})[0];
  var end=es.slice().sort(function(a,b){return a.nz-b.nz;})[0];
  return broad.i===end.i ? null : [broad,end];
}
function homesQuad(layer,ax,az,dx,dz,nx,nz,u0,u1,lo,hi,off){
  var x=ax+nx*off,z=az+nz*off;
  layer.quad(layer.add([x+dx*u0,lo,z+dz*u0],[0,0]),layer.add([x+dx*u1,lo,z+dz*u1],[1,0]),
             layer.add([x+dx*u1,hi,z+dz*u1],[1,1]),layer.add([x+dx*u0,hi,z+dz*u0],[0,1]));
}
function adamDress(entry){
  if(!entry) return; var edges=adamEdges(entry); if(!edges) return;
  var grd=H.elevation(entry[1][0][1])-.12,h=entry[0],top=grd+h;
  edges.forEach(function(e,side){
    function panel(key,u,w,y,hh,off){
      homesQuad(b[key],e.x,e.z,e.dx,e.dz,e.nx,e.nz,u-w/2,u+w/2,grd+y,grd+y+hh,off);
      D.facadePass.hotelQuads++;
    }
    var w=e.w, body=side?'limestone':'hotelCream', band='landmarkGlass';
    // Two seaward faces only, floor zero kept plain: no invented lobby, sign or tenant.
    panel(body,w/2,w-.04,.12,h-.22,.074);
    var lo=3.08, crown=h*.77, rows=Math.max(3,Math.round((crown-lo)/3.05)), fh=(crown-lo)/rows;
    var cols=Math.max(4,Math.round((w-2.2)/(side?2.15:2.55))),step=(w-1.8)/cols;
    for(var row=0;row<rows;row++){
      var cy=lo+(row+.51)*fh;
      if(side && row>0)panel('hotelCream',w/2,w-.4,lo+row*fh-.10,.15,.122);
      for(var col=0;col<cols;col++){
        var x=.9+(col+.5)*step,ww=Math.min(side?.89:1.19,step*.62),wh=side?1.35:1.13;
        panel(band,x,ww,cy-wh*.5,wh,.167);
        panel('deiraTile',x,ww+.07,cy-wh*.5-.064,.065,.198);
      }
    }
    // A recessed-looking, mullioned pair of dark glazed upper ribbons; nothing exceeds the roofline.
    var capH=h-crown-.29, rr=capH/2;
    for(var r=0;r<2;r++){
      var bot=crown+rr*r+.18, ah=Math.max(.6,rr*.68), clear=w-.95;
      panel(band,w/2,clear,bot,ah,.153);
      var bays=Math.max(5,Math.round(clear/1.72));
      for(var j=1;j<bays;j++)panel(body,.475+j*clear/bays,.075,bot,ah,.20);
      panel('hotelCream',w/2,clear+.08,bot-.102,.104,.195);
    }
    panel('hotelCream',w/2,w-.10,h-.28,.16,.13);
  });
  D.facadePass.named.push(entry[2]);
  D.adamHarbourView={tx:126,ty:17,tz:277,yaw:-1.59,pitch:.19,r:35};
}
// Roots Café/Hotel, public sea-facing terrace. Exterior cues from Voigt, Oct 2015.
// Ground plan and model height come from the unchanged existing shell. No image textures or interior inference.
var ROOTS_PORT_WAY='way_280689644';
function rootsEdgeSet(entry){
  if(entry[2]!==ROOTS_PORT_WAY)return null;
  var p=entry[1][0],n=entry[1][2][0],out=[],area=0;
  for(var i=0;i<n;i++){var j=(i+1)%n;area+=p[2*i]*p[2*j+1]-p[2*j]*p[2*i+1];}
  var side=area>0?1:-1;
  for(var i=0;i<n;i++){
    var j=(i+1)%n,x=p[2*i],z=p[2*i+1],dx=p[2*j]-x,dz=p[2*j+1]-z,L=Math.hypot(dx,dz);
    if(L<.6)continue; dx/=L;dz/=L;
    var nx=side*dz,nz=-side*dx;
    if(x+dx*L*.5>172 && x+dx*L*.5<210 && z+dz*L*.5<252 && nz<-.45)out.push({i:i,x:x,z:z,dx:dx,dz:dz,nx:nx,nz:nz,L:L});
  }
  return out;
}
function rootsDress(entry){
  if(!entry)return;
  var edges=rootsEdgeSet(entry),g=H.elevation(entry[1][0][1])-.12,h=entry[0],pairs=[],shades=0;
  // Four shallow steps in the 2021 ring, four boxed pairs in the October 2015
  // photograph. The oblique port view confirms the dark returns and red roof skin.
  edges.forEach(function(e){
    var L=e.L, mid=L*.5, centre=[6,8,10,12].indexOf(e.i)>=0, wing=e.i===3||e.i===14;
    function panel(k,a,c,lo,hi,d){homesQuad(b[k],e.x,e.z,e.dx,e.dz,e.nx,e.nz,a,c,g+lo,g+hi,d)}
    function box1(k,u,y0,y1,d,w,t){
      turnedLine(k,e.x+e.dx*u+e.nx*d,e.z+e.dz*u+e.nz*d,e.dx,e.dz,g+(y0+y1)/2,w,y1-y0,t,7);
    }
    function surf(k,list){
      var m=b[k],a=list.map(function(t){return m.add([e.x+e.dx*t[0]+e.nx*t[2],g+t[1],e.z+e.dz*t[0]+e.nz*t[2]],[t[0],t[1]])});
      if(a.length===3)m.tri(a[0],a[1],a[2]);else m.quad(a[0],a[1],a[2],a[3]);
    }
    panel('hotelCream',.009,L-.009,.09,h-.042,.087);
    if(!centre&&!wing)return;
    var w=centre?L:L*.53, a=centre?0:e.i===3?L-w:0, u=a+w/2;
    var count=centre?2:4;
    // Dark covered café and separate timber frames; no claims about rooms within.
    for(var k=0;k<count;k++){
      var span=L/count,x0=k*span;
      panel('cedar',x0+.04,x0+span-.04,.125,2.18,.12);
      panel('landmarkGlass',x0+.103,x0+span-.103,.23,2.08,.157);
      panel('cedar',x0+.085,x0+span-.085,1.75,1.81,.19);
      panel('hotelMetal',x0+.08,x0+span-.08,.17,.24,.19);
    }
    box1('ironDark',mid,2.175,2.28,.77,L,.99);
    box1('ironDark',mid,2.165,2.31,1.28,L,.109);
    for(var k=0;k<4;k++)panel('kioskGrey',L*(k+.5)/4-.024,L*(k+.5)/4+.024,2.208,2.253,1.342);
    for(var side of [1,-1])box1('ironDark',mid+side*(L*.5-.075),.06,2.23,1.25,.073,.074);
    if(centre){
      pairs.push(e.i);
      var t=mid;
      box1('wicker',t,.71,.78,1.86,.79,.65);
      box1('ironDark',t,.11,.71,1.86,.075,.08);
      box1('ironDark',t,.075,.135,1.86,.41,.41);
      for(var s of [-1,1]){
        var v=t+s*.64;
        box1('wicker',v,.425,.491,1.85,.42,.43);
        box1('ironDark',v,.075,.44,1.85,.073,.39);
        box1('wicker',v+s*.172,.473,.855,1.85,.061,.39);
      }
      for(var s=-1;s<=1;s++){
        var off=u+s*w*.165;
        panel('hotelRoof',off-.097,off+.097,2.56,2.954,.131);
        panel('mosqueStone',off-.08,off+.08,2.56,2.914,.153);
      }
    }
    // Project the supporting piers, not just the two rail lines. Recessed glazing
    // is one solid facade plane behind the return, with a shallow segmental underside.
    for(var side of [-1,1]){
      var x0=u+side*(w*.5-.092);
      box1('hotelCream',x0,2.28,7.26,.48,.188,.85);
      if(!centre)for(var l=0;l<3;l++)box1('lightTrim',x0,2.54+l*.157,2.65+l*.157,.922,.194,.09);
    }
    for(var level=0;level<2;level++){
      var y=3.17+level*1.85,pair=w*(centre?.505:.80),recess=w-.36;
      panel('hotelRoof',u-recess*.5,u+recess*.5,y-.09,y+1.62,.158);
      var door=w*(centre?.45:.62);
      panel('cedar',u-door*.5,u+door*.5,y,y+1.325,.211);
      panel('landmarkGlass',u-door*.5+.064,u+door*.5-.064,y+.07,y+1.261,.245);
      panel('ironDark',u-.023,u+.023,y+.05,y+1.26,.285);
      for(var side of [-1,1]){
        var x0=u+side*(door*.5+.131);
        panel('ironDark',x0-.025,x0+.025,y+.89,y+1.022,.29);
        panel('frostGlass',x0-.029,x0+.029,y+1.02,y+1.085,.305);
      }
      box1('lightTrim',u,y-.12,y+.403,.57,w-.32,.773);
      box1('hotelMetal',u,y+.506,y+.577,.954,recess,.072);
      for(var s of [-.447,0,.447])panel('ironDark',u+s*recess-.022,u+s*recess+.022,y+.392,y+.52,.987);
      if(centre){
        box1('mosaicWhite',u,y-.245,y+.406,1.133,pair,.553);
        box1('mosqueStone',u,y-.323,y-.245,1.144,pair+.06,.576);
        box1('lightTrim',u,y-.347,y-.306,1.15,pair+.113,.611);
        box1('hotelMetal',u,y+.532,y+.61,1.378,pair+.07,.094);
        for(var side of [-1,1]){
          box1('hotelMetal',u+side*pair*.477,y+.413,y+.592,1.372,.05,.076);
          box1('hotelMetal',u+side*pair*.486,y+.523,y+.595,1.166,.062,.46);
        }
      }
      if(!level){
        var W=w*.5-.12;
        function soffit(v){return y+1.58-(centre?.16:0)*(v*v)}
        for(var q=-5;q<5;q++){
          var p=q/5,r=(q+1)/5,sx=u+p*W,ex=u+r*W,sy=soffit(p),ey=soffit(r);
          surf('hotelCream',[[sx,sy,.932],[ex,ey,.932],[ex,y+1.90,.932],[sx,y+1.90,.932]]);
          surf('hotelRoof',[[sx,sy,.186],[ex,ey,.186],[ex,ey,.932],[sx,sy,.932]]);
        }
      }
    }
    // Six distinct gable roofs; hip colour above, louvres and dark fascia below.
    var W=w*(centre?.347:.404),bot=6.484,top=h-.029,front=1.417;
    for(var side of [-1,1]){
      var x0=u+side*W;
      surf('deiraTile',[[x0,bot,.13],[x0,bot,front],[u,top,front],[u,top,.13]]);
      surf('ironDark',[[x0,bot-.082,front+.038],[x0,bot+.033,front+.038],[u,top+.006,front+.038],[u,top-.104,front+.038]]);
      box1('ironDark',u+side*W*.848,5.47,bot+.021,1.052,.078,.084);
      box1('ironDark',u+side*W*.835,bot-.107,bot, .763,.115,1.298);
      box1('ironDark',u+side*W*.849,5.912,6.002,.553,.068,.89);
    }
    surf('ironDark',[[u-W,bot,front],[u+W,bot,front],[u,top,front]]);
    box1('ironDark',u,bot-.12,bot+.013,front,W*2,.085);
    for(var q=0;q<8;q++){
      var f=(q+.32)/9,rr=W*(.887-f*.93);
      panel('gardenWood',u-rr,u+rr,bot+f*(top-bot),bot+f*(top-bot)+.042,front+.021);
    }
    panel('ironDark',u-.038,u+.038,bot,top-.05,front+.03);
    shades++;
  });
  D.rootsDetails={faces:edges.length,shades:shades,paired:pairs};
  D.rootsView={tx:191.46,ty:g+4.36,tz:247.9,yaw:2.82,pitch:-.082,r:19.25};
}
// Waterfront foreground in Gaza Sea Port 02. A small scene at the camera end,
// not a second mosque entrance. Location is approximate within the phone GPS
// uncertainty. Reconstruct only the visible furniture, no names or private people.
function portTables(){
  var x=-99.87,z=189.26,dx=.99477,dz=.10212,nx=-dz,nz=dx,base=H.elevation(z);
  var theta=Math.atan2(dz,dx);
  function at(u,v){return [x+u*dx+v*nx,z+u*dz+v*nz]}
  function slab(k,u,v,w,h,d,y){var c=at(u,v);box(k,c[0],base+y,c[1],w,h,d,theta);}
  function panel(k,a,b0,d,f,h){var m=b[k];
    function p(u,v){var c=at(u,v);return m.add([c[0],base+h,c[1]],[u*.6,v*.6]);}
    m.quad(p(a,d),p(b0,d),p(b0,f),p(a,f));
  }
  // Greys and muted rose courses over the already-dry port apron.
  panel('plinthGrey',-2.87,2.87,-.28,4.21,.031);
  for(var i=0;i<6;i++){
    var v=.091+i*.682;
    panel('mosaicRed',-2.86,2.86,v,v+.232,.041);
    for(var j=-4;j<4;j++){
      var u=j*.654+.05*(i%2);
      panel('kioskGrey',u,u+.016,v-.24,v+.224,.047);
    }
  }
  panel('gardenFoliage',-2.86,2.86,4.20,5.77,.031);
  for(var s of [-1,1]){
    var u=1.39*s;
    for(var j of [-1,1]){
      var v=2.24+j*.62,c=at(u,v);
      slab('plinthGrey',u,v,.49,.066,.41,.072);
      round('mosaicRed',c[0],base+.097,c[1],.63,.142,.142,10);
    }
    slab('plinthGrey',u,2.24,.802,.085,1.94,.721);
    slab('tableWhite',u,2.24,.816,.046,1.962,.784);
  }
  // The two observed chairs and blue water can are removable objects, not survey points.
  for(var u of [-1.27,-1.79]){
    slab('wicker',u,3.49,.40,.06,.41,.445);slab('wicker',u,3.665,.39,.423,.06,.68);
    for(var k of [-1,0,1])slab('gardenWood',u+.097*k,3.625,.021,.236,.022,.712);
    for(var k of [-1,1])slab('gardenWood',u+.157*k,3.49,.034,.38,.324,.244);
  }
  slab('bannerBlue',-1.38,2.91,.245,.309,.211,.965);
  slab('bannerBlue',-1.38,2.91,.207,.046,.175,1.133);
  slab('mosaicYellow',-1.321,2.89,.058,.042,.059,1.173);
  slab('ironDark',-1.435,2.91,.045,.048,.106,1.175);
  for(var h of [.245,.645])slab('gardenWood',0,4.046,5.772,.093,.052,h);
  for(var i=-14;i<=14;i++){
    var u=i*.193;
    slab('gardenWood',u,4.112,.137,.74,.047,.412);
    var m=b.gardenWood,c=at(u,4.09),l=at(u-.069,4.09),r=at(u+.069,4.09);
    m.tri(m.add([c[0],base+.9,c[1]],[0,1]),m.add([l[0],base+.778,l[1]],[0,0]),m.add([r[0],base+.778,r[1]],[1,0]));
  }
}
function homesFit(entry){
  if(homesNamed.has(entry[2])||!homesInside(entry)||entry[0]<7) return 0;
  var p=entry[1][0],n=entry[1][2][0],cx=0,cz=0;
  for(var k=0;k<n;k++){cx+=p[2*k];cz+=p[2*k+1];}
  // Restrict representative detail to the already modelled first strip of ordinary buildings.
  if(cz/n>320 || cz/n<236 || cx/n<-236 || cx/n>253) return 0;
  var id=parseInt(entry[2].slice(4),10);
  return Number.isFinite(id)?1+(id%3):0;
}
function homesWindow(style,entry,wx,wy,wz,dx,dz,ww,h,a,bay,fl){
  if(fl<1 || dz===0 && dx<0 || dx<.44 || (a+bay*3+fl*5)%3===1) return;
  var tr=b.cityTrim,nx=dz,nz=-dx, half=ww*.5;
  function fit(u0,u1,lo,hi,off){
    homesQuad(tr,wx,wz,dx,dz,nx,nz,u0,u1,wy+lo,wy+hi,off);
    D.facadePass.ordinaryQuads++;
  }
  if(style===1){  // two casements sharing a pale central stile, with a recessed glass head.
    fit(-.035,.035,-h*.49,h*.49,.043);
    fit(-half-.095,half+.095,-h*.52-.11,-h*.51,.056);
  } else if(style===2){ // top of a partly lowered roller shade over the existing opening.
    var drop=(fl+bay)%3===0?.36:.22;
    fit(-half,half,h*.49-drop,h*.51,.059);
    fit(-half-.03,half+.03,h*.49-drop-.042,h*.49-drop,.080);
  } else { // side-stacked instead of centred opening and a short projecting pale lintel.
    fit(ww*.13,ww*.13+.07,-h*.5,h*.51,.048);
    fit(-half-.11,half+.11,h*.51,h*.51+.14,.075);
  }
  if(!D.facadePass.ordinary.includes(entry[2])) D.facadePass.ordinary.push(entry[2]);
  D.facadePass.ordinaryWindows++;
}

// Historical port block relief, grounded in the matching January 2021 way outlines.
// These shallow courses and casement treatments illustrate the buildings' possible appearance.
// There is no evidence here for who lived in a building or what a particular window looked like.
var blockFronts={"way_296154172":[2,2,3],"way_299414655":[1,3,2],"way_299437585":[0,10,9],"way_299437588":[2,10,9],"way_299437591":[0,2,0],"way_299437593":[1,0,2],"way_299437595":[0,0,1],"way_299437600":[0,1,0],"way_299437605":[2,2,5],"way_299437606":[2,7,6],"way_299437607":[2,7,0],"way_299448999":[2,6,1],"way_299449000":[2,5,1],"way_299449002":[2,4,15],"way_299449003":[1,0],"way_299449005":[1,2,3],"way_299449009":[0,1,2],"way_299449012":[0,0,1],"way_299449015":[1,0],"way_299449024":[0,2,0],"way_299449026":[1,0,2],"way_299449033":[0,0,2],"way_299449037":[0,2,1],"way_299449041":[0,2,0],"way_299449043":[0,2,0],"way_299449046":[0,2,3],"way_299449047":[1,0,2],"way_299449048":[1,0,1],"way_299449049":[0,1,4],"way_299449054":[2,0,1],"way_299449058":[2,6,2],"way_299449061":[2,1,5],"way_299449062":[2,6,2],"way_299449063":[2,7,2],"way_299449064":[2,7,1],"way_299449065":[2,6,0],"way_41254002":[1,1,0],"way_41254280":[1,1,2],"way_41254451":[1,2,1],"way_41254770":[2,4,5],"way_41255742":[2,5,4],"way_41256063":[1,0,1],"way_41257323":[1,0],"way_41257818":[1,1,3]};
D.blockRelief={ids:[],faces:0,quads:0,pairs:0,openings:0,styles:[0,0,0],
  source:'© OpenStreetMap contributors, January 2021 historical extract. Identical source-way and metric edge sequence checked. Period waterfront views support only representative regular openings, pale slab bands and recessed strips; front faces and joinery are interpretations.'};
function blockPanel(key,e,left,right,bot,top,out){
 if(right-left<.018||top-bot<.012)return;
 homesQuad(b[key],e.x,e.z,e.dx,e.dz,e.nx,e.nz,left,right,bot,top,out);
 D.blockRelief.quads++;
}
// Slab lip with a visible underside. Side-wall and underside returns read differently
// from a flat painted line as the visitor walks around; nothing reaches the footway.
function blockLip(e,left,right,y,depth,thick){
 blockPanel('cityTrim',e,left,right,y,y+thick,depth);
 var a=[e.x+e.dx*left,e.z+e.dz*left],c=[e.x+e.dx*right,e.z+e.dz*right];
 function v(pos,off,ty){return [pos[0]+e.nx*off,ty,pos[1]+e.nz*off];}
 function q(k,arr){var t=b[k];t.quad(t.add(arr[0],[0,0]),t.add(arr[1],[1,0]),t.add(arr[2],[1,1]),t.add(arr[3],[0,1]));D.blockRelief.quads++;}
 q('cityGlass',[v(a,.064,y),v(c,.064,y),v(c,depth,y),v(a,depth,y)]);
 q('cityTrim',[v(a,depth,y+thick),v(c,depth,y+thick),v(c,.064,y+thick),v(a,.064,y+thick)]);
}
function makeBlockFace(entry,a,grade){
 var conf=blockFronts[entry[2]]; if(!conf || conf.indexOf(a,1)<0)return null;
 var p=entry[1][0],n=entry[1][2][0],j=2*((a+1)%n),k=a*2,dx=p[j]-p[k],dz=p[j+1]-p[k+1],w=Math.hypot(dx,dz);
 var h=entry[0],fl=Math.min(16,Math.max(1,Math.round(h/3)));if(w<4.2||fl<2)return null;
 dx/=w;dz/=w;var e={x:p[k],z:p[k+1],dx:dx,dz:dz,nx:dz,nz:-dx,w:w,kind:conf[0],floors:fl};
 if(D.blockRelief.ids.indexOf(entry[2])<0){D.blockRelief.ids.push(entry[2]);D.blockRelief.styles[e.kind]++;}
 D.blockRelief.faces++;
 var base=grade+.07,fh=h/fl,l=Math.min(.55,w*.055);
 if(e.kind===0){
   // Compact mass: a slim projecting lintel beneath the uppermost parapet,
   // ends kept clear to read the existing, often skewed, outline.
   blockLip(e,l,w-l,base+h-.42,.16,.11);
 }else if(e.kind===1){
   // Wide rectangle: continuous slab tops divide upper masonry panels floor by floor.
   for(var nF=1;nF<fl;nF++){var y=base+nF*fh-.035;
     blockLip(e,l,w-l,y,nF===1?.24:.155,nF===1?.17:.105);}
 }else{
   // Compound footprint: local corner returns, rather than a straight band through a bend.
   var reach=Math.min(2.2,.26*w);
   for(var nF=1;nF<fl;nF++){var y=base+nF*fh-.04;blockLip(e,l,l+reach,y,.178,.135);
     if(w>9)blockLip(e,w-l-reach,w-l,y,.178,.135);}
 }
 return e;
}
function blockReveals(e,wy,ww,wx,wz,bay,fl){
 if(!e||fl<1)return;
 var u=(wx-e.x)*e.dx+(wz-e.z)*e.dz,lo=wy-.56,hi=wy+.56;
 // Reuse the opening's actual generated pick; never add a new aperture onto a blind party wall.
 var a=u-ww*.5,c=u+ww*.5;D.blockRelief.openings++;
 if(e.kind===0){
   blockPanel('cityTrim',e,a-.075,a+.015,lo-.035,hi+.05,.122);
   blockPanel('cityTrim',e,c-.015,c+.075,lo-.035,hi+.05,.122);
   if(bay%2===0)blockPanel('cityTrim',e,a,c,hi-.29,hi-.245,.135);
 }else if(e.kind===1){
   // Typical small punched opening; only the lower reveal and the outer pier stand proud.
   blockPanel('cityTrim',e,a-.115,c+.115,lo-.13,lo-.037,.148);
   if(((fl+bay)&1)===0){blockPanel('cityTrim',e,u-.036,u+.036,lo+.024,hi-.024,.15);D.blockRelief.pairs++;}
 }else{
   blockPanel('cityTrim',e,a-.15,c+.15,hi+.04,hi+.155,.174);
   if(bay===0||bay%3===2)blockPanel('cityTrim',e,u+.095,u+.153,lo+.02,hi-.02,.133);
 }
}

// Two named hotels on the original, surveyed shells. Reference dress uses public elevations only.
// No source photographs/textures, personal identities or extra footprints embedded.
var hotelLookups={way_41254475:'palestine',way_41254836:'citystar'};
D.waterfrontHotels={ids:[],quads:0,triangles:0};
function hotelFrontDetail(entry) {
  if(!entry || !hotelLookups[entry[2]]) return;
  var palestine=entry[2]==='way_41254475',pts=entry[1][0],n=entry[1][2][0],
      g=H.elevation(pts[1])-.12,h=entry[0],pi=Math.PI,stats=D.waterfrontHotels;
  if((palestine&&n!==9)||(!palestine&&n!==5))return;
  stats.ids.push(entry[2]); // rear and other faces keep baseline; elevations from existing game.
  function surface(i) {
    var j=(i+1)%n, ax=pts[2*i],az=pts[2*i+1], dx=pts[2*j]-ax,dz=pts[2*j+1]-az,w=Math.hypot(dx,dz);
    dx/=w;dz/=w;var nx=dz,nz=-dx;
    function Q(mat,u0,y0,o0,u1,y1,o1,u2,y2,o2,u3,y3,o3){
      var m=b[mat];function V(u,Y,o){return m.add([ax+dx*u+nx*o,g+Y,az+dz*u+nz*o],[u*.4,Y*.4]);}
      m.quad(V(u0,y0,o0),V(u1,y1,o1),V(u2,y2,o2),V(u3,y3,o3));stats.quads++;stats.triangles+=2;
    }
    function band(mat,a,c,lo,hi,offset,count){
      count=count||1;if(lo>=hi||a>=c)return;
      function d(u){return typeof offset==='function'?offset(u):offset;}
      for(var k=0;k<count;k++){var a0=a+(c-a)*k/count,b0=a+(c-a)*(k+1)/count,
        l=d(a0),r=d(b0);Q(mat,a0,lo,l,b0,lo,r,b0,hi,r,a0,hi,l);}
    }
    function slab(mat,a,c,Y,depth,start,end,count){
      count=count||1;function d(o,u){return typeof o==='function'?o(u):o;}
      for(var k=0;k<count;k++){var a0=a+(c-a)*k/count,b0=a+(c-a)*(k+1)/count,A=d(start,a0),B=d(start,b0),C=d(end,b0),D=d(end,a0);
        Q(mat,a0,Y,A,b0,Y,B,b0,Y,C,a0,Y,D);
        Q(mat,a0,Y-depth,D,b0,Y-depth,C,b0,Y,C,a0,Y,D);}
    }
    return {w:w,Q:Q,band:band,slab:slab};
  }
  if(palestine){
    // The archive already has a faceted bowed street end: follow all six segments rather than flatten it into a box.
    [8,0,1,2,3,4].forEach(function(i){
      var f=surface(i),w=f.w;
      f.band('hotelCream',0,w,.23,h-.04,.13);
      var lo=.40*h,fh=(h*.94-lo)/6;
      for(var row=0;row<6;row++){
        var y=lo+row*fh;
        f.band('landmarkGlass',.10,w-.10,y+.12,y+fh*.84,.20);
        var N=Math.max(1,Math.round(w/1.4));
        for(var j=1;j<N;j++){var u=w*j/N;f.band('mosaicSlate',u-.026,u+.026,y+.14,y+fh*.8,.23);}
        f.band('lightTrim',.01,w-.01,y+fh*.84,y+fh*.84+.10,.25);
      }
      f.band('limestone',0,Math.min(.15,w*.08),lo-.05,h-.04,.26);
      f.slab('lightTrim',0,w,h-.055,.19,.10,.31);
      // Lower broad casements (not a claim about an entrance behind the canopy).
      for(var j=1;j<3;j++){var y=h*(.10+.105*j);f.band('landmarkGlass',.25,w-.25,y,y+h*.066,.19);}
      f.slab('mosaicSlate',0,w,h*.354,.19,.12,1.04);
    });
    // Narrow projecting rounded stack ONLY beside the front corner. Other side windows not inferred.
    var f=surface(7),w=f.w,A=w-6.2,B=w-.16,lo=.40*h,fh=(h*.94-lo)/6;
    f.band('hotelCream',A-.35,w,lo-1.4,h-.05,.15);
    function curve(u){return .18+1.05*Math.sin(pi*Math.max(0,Math.min(1,(u-A)/(B-A))));}
    for(var row=0;row<6;row++){
      var y=lo+fh*row;
      f.band('landmarkGlass',A+.10,B-.08,y+.24,y+fh*.82,.19);
      f.slab('lightTrim',A,B,y+.16,.19,.16,curve,8);
      f.band('lightTrim',A,B,y+.84,y+.96,curve,8);
      for(var k=0;k<11;k++){var u=A+.14+(B-A-.28)*k/10;f.band('lightTrim',u-.053,u+.053,y+.16,y+.84,curve);}
    }
  }else{
    // West-side photo records the frontage, not the entire hotel. Set the outward-facing segment and corner return.
    var f=surface(4),w=f.w;
    f.band('limestone',0,w,.19,h-.06,.14);
    var a=.9,c=w-.7,step=(c-a)/3,lo=h*.32,hi=h*.70;
    for(var j=0;j<3;j++){
      var u=a+j*step+.4,v=a+(j+1)*step-.4, mid=(u+v)/2;
      function bow(p){return .19+(j===1?.64:.32)*Math.sin(pi*Math.max(0,Math.min(1,(p-u)/(v-u))));}
      var rowh=(hi-lo)/2;
      for(var row=0;row<2;row++){
        var y=lo+row*rowh;
        f.band('mosaicBlue',u,v,y+.38,y+rowh-.33,bow,6);
        for(var k=1;k<5;k++){var t=u+(v-u)*k/5; f.band('landmarkGlass',t-.048,t+.048,y+.4,y+rowh-.31,p=>bow(p)+.043);}
        f.band('mosaicSlate',u,v,y+rowh*.54,y+rowh*.54+.06,p=>bow(p)+.031,6);
        f.slab('limestone',u-.18,v+.18,y+rowh-.10,.20,.10,p=>bow(p)+.2,6);
      }
      // Contrasting recessed, shaded balcony band above the blue paired tiers.
      f.band('landmarkGlass',u,v,h*.74,h*.91,.16);
      f.band('limestone',mid-.18,mid+.18,h*.73,h*.92,.25);
      f.band('limestone',u,v,h*.74,h*.78,.30);
    }
    f.slab('lightTrim',.03,w-.03,h-.12,.32,.13,.68);
    f.band('hotelCream',.10,w-.10,h*.27,h*.304,.19);
    // Alternating pale/dark semicircular portico stones, not fabricated decorative text.
    var x0=1.0,st=(w-2)/5;
    for(var j=0;j<5;j++){
      var m=x0+(j+.5)*st,rr=Math.min(st*.39,h*.081),cy=h*.105;
      f.band('landmarkGlass',m-rr,m+rr,.2,cy,.20);
      for(var k=0;k<14;k++){var th0=pi*k/14,th1=pi*(k+1)/14,
        p=m+rr*Math.cos(th0),q=m+rr*Math.cos(th1),y0=cy+rr*Math.sin(th0),y1=cy+rr*Math.sin(th1),R=rr+.21;
        f.Q('landmarkGlass',q,cy,.20,p,cy,.20,p,y0,.20,q,y1,.20);
        f.Q(k%2?'lightTrim':'mosaicSlate',p,y0,.26,m+R*Math.cos(th0),cy+R*Math.sin(th0),.26,m+R*Math.cos(th1),cy+R*Math.sin(th1),.26,q,y1,.26);
      }
    }
    // Only the visible corner return, not a four-sided copy of the front.
    f=surface(3);w=f.w;var a=w-7.1,c=w-.2;
    f.band('limestone',a-.15,w,.2,h-.02,.13);
    f.band('landmarkGlass',a+.3,c-.3,h*.74,h*.90,.18);
    for(var rr=0;rr<2;rr++){var y=h*(.34+.19*rr);f.band('mosaicBlue',a+.34,c-.25,y,y+h*.144,.21);
    for(var k=1;k<4;k++){var u=a+k*(c-a)/4;f.band('mosaicSlate',u-.04,u+.04,y,y+h*.144,.25);}}
    f.slab('lightTrim',a,c,h-.12,.32,.13,.68);
  }
}

function blockTexture(entry, i) {
  if (D.customFootprints.has(entry[2])) return;
  var part=entry[1], p=part[0], nOuter=part[2][0];
  var height=entry[0], grade=H.elevation(p[1])-.12;
  var near = Math.abs(p[0]) < 645 && p[1] < 545;
  if(!near && i%3) return;
  entry[3].forEach(function (parapet) {
    H.drawFootprint(b.cityTrim,parapet,grade+height-.03,grade+height+.45);
  });
  var y=grade+.07;
  var facades=adamEdges(entry), fit=homesFit(entry), rootsEdges=rootsEdgeSet(entry);
  var r=M.rng(i+331);
  for (var a=0;a<nOuter;a++) {
    var j=(a+1)%nOuter*2, k=a*2, dx=p[j]-p[k],dz=p[j+1]-p[k+1], l=Math.hypot(dx,dz);
    if(l<3.5) continue;
    var mx=dz/l,mz=-dx/l;
    if(!near && a%2) continue;
    var bfront=makeBlockFace(entry,a,grade);
    var bays=Math.min(5,Math.max(1,Math.floor(l/3.45)));
    for(var bay=0;bay<bays;bay++) {
      var t=(bay+.5)/bays, wx=p[k]+dx*t+mx*.065,wz=p[k+1]+dz*t+mz*.065;
      var floors=Math.min(16,Math.max(1,Math.round(height/3)));
      for(var floor=0;floor<floors;floor++) {
        var wy=y+(floor+.55)*(height/floors), ww=1.03+r()*.42;
        if(r()<.15) continue;
        if(facades && (a===facades[0].i || a===facades[1].i)) continue;
        if(rootsEdges && rootsEdges.some(function(e){return e.i===a;}))continue;
        if(hotelLookups[entry[2]] && (mz<-.70 || mx<-.85 && wz<(entry[2]==='way_41254475'?250:332))) continue;
        windowFace(wx,wy,wz,dx/l,dz/l,ww,floor===0?1.38:1.12);
        if(fit) homesWindow(fit,entry,wx,wy,wz,dx/l,dz/l,ww,floor===0?1.38:1.12,a,bay,floor);
        if(bfront)blockReveals(bfront,wy,ww,wx,wz,bay,floor);
        if(i%5===0 && floor>0) turnedLine('cityTrim',wx+mx*.24,wz+mz*.24,dx/l,dz/l,wy-.73,ww+.42,.15,.55,i);
      }
    }
  }
}
// Inert with an empty catalog. Add reviewed, wall-relative geometry at assembly time only.
// Bake the vertices into the existing spatial block and its opaque/glass batches.
var bahrFacadeCatalog = /* BAHR_FACADE_CATALOG_BEGIN */ [] /* BAHR_FACADE_CATALOG_END */;
var facadeQueue = null;
function prepareBahrFacades(buildings) {
  facadeQueue=null;
  if(!Array.isArray(bahrFacadeCatalog)) throw new Error('Facade catalog must be an array');
  if(!bahrFacadeCatalog.length) return;
  if(bahrFacadeCatalog.length>128) throw new Error('Facade catalog capacity exceeded');
  var records=new Map(), plan=new Map(),triangles=0;
  buildings.forEach(function(e){records.set(e[2],records.has(e[2])?null:e);});
  bahrFacadeCatalog.forEach(function(def){
    var entry=def&&records.get(def.building);
    if(!entry||plan.has(def.building)||!Array.isArray(def.patches)||!def.patches.length||def.patches.length>64) throw new Error('Missing, duplicate, or invalid facade target');
    var ring=entry[1][0],n=entry[1][2][0],planned=[],area=0;
    for(var i=0;i<n;i++){var j=(i+1)%n;area+=ring[2*i]*ring[2*j+1]-ring[2*j]*ring[2*i+1];}
    var grade=H.elevation(ring[1])-.12;
    def.patches.forEach(function(p){
      if(!p||!Number.isInteger(p.edge)||p.edge<0||p.edge>=n||(p.material!=='cityTrim'&&p.material!=='cityGlass')||
        !Array.isArray(p.triangles)||!p.triangles.length||p.triangles.length>64) throw new Error('Invalid facade edge, material or triangle list');
      var a=2*p.edge,z=a+1,bx=2*((p.edge+1)%n),dx=ring[bx]-ring[a],dz=ring[bx+1]-ring[z],len=Math.hypot(dx,dz);
      if(len<.05||Math.abs(area)<.01||!(entry[0]>0))throw new Error('Degenerate facade edge');
      var sign=area>0?1:-1;
      p.triangles.forEach(function(tri){
        if(++triangles>4096||!Array.isArray(tri)||tri.length!==3) throw new Error('Invalid facade triangle budget');
        var verts=tri.map(function(v){
          if(!Array.isArray(v)||v.length!==3||!v.every(Number.isFinite)||v[0]<0||v[0]>1||v[1]<0||v[1]>1||v[2]<0||v[2]>.30)throw new Error('Facade vertex outside its mapped wall');
          return [ring[a]+v[0]*dx+sign*dz*v[2]/len,grade+v[1]*entry[0],ring[z]+v[0]*dz-sign*dx*v[2]/len];
        });
        var va=verts[0],vb=verts[1],vc=verts[2], ax=vb[0]-va[0],ay=vb[1]-va[1],az=vb[2]-va[2],cx=vc[0]-va[0],cy=vc[1]-va[1],cz=vc[2]-va[2];
        if(Math.hypot(ay*cz-az*cy,az*cx-ax*cz,ax*cy-ay*cx)<.000001) throw new Error('Degenerate facade triangle');
        planned.push({material:p.material,xyz:verts,uv:tri});
      });
    });
    plan.set(def.building,planned);
  });
  facadeQueue=plan;
}
function drawBahrFacade(entry,builders) {
  var patch=facadeQueue.get(entry[2]);if(!patch)return;
  for(var i=0;i<patch.length;i++){
    var t=patch[i],builder=builders[t.material];
    var a=builder.add(t.xyz[0],t.uv[0].slice(0,2)),b=builder.add(t.xyz[1],t.uv[1].slice(0,2)),c=builder.add(t.xyz[2],t.uv[2].slice(0,2));builder.tri(a,b,c);
  }
}

D.build=function (buildings) {
  var blocks=new Map();
  prepareBahrFacades(buildings);
  buildings.forEach(function (entry,i) {
    var point=entry[1][0], key=Math.floor(point[0]/180)+','+Math.floor(point[1]/180);
    if (!blocks.has(key)) blocks.set(key,{cityTrim:new B(),cityGlass:new B()});
    b=blocks.get(key);
    blockTexture(entry,i);
    if(facadeQueue) drawBahrFacade(entry,b);
  });
  facadeQueue=null;
  D.blocks=[];
  blocks.forEach(function (builders) {
    var bounds=[Infinity,Infinity,Infinity,-Infinity,-Infinity,-Infinity];
    var meshes={};
    Object.keys(builders).forEach(function (key) {
      var builder=builders[key];
      if (!builder.idx.length) return;
      for (var i=0;i<builder.p.length;i+=3) {
        for (var axis=0;axis<3;axis++) {
          var value=builder.p[i+axis];
          bounds[axis]=Math.min(bounds[axis],value);
          bounds[axis+3]=Math.max(bounds[axis+3],value);
        }
      }
      meshes[key]=builder.finish();
    });
    if (!Number.isFinite(bounds[0])) return;
    D.blocks.push({x:(bounds[0]+bounds[3])*.5,y:(bounds[1]+bounds[4])*.5,z:(bounds[2]+bounds[5])*.5,
      r:Math.hypot(bounds[3]-bounds[0],bounds[4]-bounds[1],bounds[5]-bounds[2])*.5,meshes:meshes});
  });
  b={}; lights=[];
  Object.keys(palette).forEach(function (key) {
    if (key!=='cityGlass' && key!=='cityTrim') b[key]=new B();
  });
  mosque(places.mosque);
  portTables();
  D.period07={frame:'2021-01', frontVector:[Math.sin(.077),-Math.cos(.077)], seats:[-99.87,189.26], status:'interpreted elevation and furniture, not a survey'};
  deira(places.deira,buildings.find(function (v) { return v[2]===places.deira.osm; }),buildings);
  commodore(buildings.find(function (v) { return v[2]===places.commodore.osm; }));
  adamDress(buildings.find(function(v){return v[2]===ADAM_WAY;}));
  rootsDress(buildings.find(function(v){return v[2]===ROOTS_PORT_WAY;}));
  hotelFrontDetail(buildings.find(function(v){return v[2]==='way_41254475';}));
  hotelFrontDetail(buildings.find(function(v){return v[2]==='way_41254836';}));
  beacon(places.lighthouse);
  kiosks(places.lighthouse);
  cafe(places.baqa);
  rashidGarden();
  D.lights=lights;
  var meshes={};
  Object.keys(b).forEach(function (key) { meshes[key]=b[key].finish(); });
  b=null;
  return meshes;
};
})();

