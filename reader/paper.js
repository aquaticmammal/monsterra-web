(function(){
'use strict';
function el(id){return document.getElementById(id)}
function esc(x){return String(x).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;')}
function size(x){return x<1000?x+' B':x<1000000?Math.ceil(x/1000)+' KB':(x/1000000).toFixed(2)+' MB'}
function say(s){el('status').textContent=s}
function date(t){return new Date(t*1000).toISOString().slice(0,10)}
function request(path,callback){
 var xhr=new XMLHttpRequest(),done=false;
 function finish(ok){if(!done){done=true;callback(ok?xhr.responseText:null)}}
 xhr.open('GET',path,true);xhr.timeout=45000;
 xhr.onerror=xhr.ontimeout=function(){finish(false)};
 xhr.onload=function(){finish(xhr.status===200)};xhr.send();
}
function parallel(items,work,finish){
 var index=0,active=0,failed=false;
 function next(){
  if(failed)return;
  if(index===items.length&&!active){finish(true);return}
  while(active<4&&index<items.length){
   active++;
   work(items[index++],function(ok){
    active--;
    if(!ok&&!failed){failed=true;finish(false);return}
    next();
   });
  }
 }
 next();
}
var picker=el('picker'),desks=picker.querySelectorAll('.desk'),stamp=+picker.getAttribute('data-time'),
sizes=JSON.parse(picker.getAttribute('data-sizes')),catalog={},stored={},pending={},blobURL='',saving=false,queue=[],active=0;
function checkbox(type,n,text){
 return '<label><input type="checkbox" checked class="'+type+'" value="'+esc(n)+'"> '+esc(text)+'</label>';
}
function filters(d,c){
 var h='<details><summary>Columns &amp; publications</summary>',pubs=[];
 c.names.forEach(function(n,i){h+=checkbox('lane',i,n)});
 c.rows.forEach(function(r){if(pubs.indexOf(r[4])<0)pubs.push(r[4])});
 h+='<hr><button type="button" class="toggle">Clear publishers</button><br>';
 pubs.sort().forEach(function(p){h+=checkbox('pub',p,p)});
 var box=el('opt-'+d);box.innerHTML=h+'</details>';
 box.querySelector('.toggle').onclick=function(){
  var value=this.textContent==='Select publishers';
  each(box.querySelectorAll('.pub'),function(x){x.checked=value});
  this.textContent=value?'Clear publishers':'Select publishers';update();
 };
}
function each(nodes,fn){Array.prototype.forEach.call(nodes,fn)}
function tick(){
 while(active<3&&queue.length)load(queue.shift());
}
function load(input){
 var d=input.value,box=el('opt-'+d);
 if(!input.checked){delete pending[d];return}
 active++;
 request(d+'.json',function(raw){
  active--;delete pending[d];
  try{
   var c=JSON.parse(raw);
   if(!c||c.checked!==stamp)throw Error();
   filters(d,c);catalog[d]=c;
  }catch(e){box.textContent='Index unavailable. Recheck this desk or reload.';pending[d]='failed'}
  tick();update();
 });
}
function update(){
 if(saving)return;
 el('again').hidden=true;
 var missing=0,error=false;
 each(desks,function(input){
  var d=input.value,box=el('opt-'+d);box.hidden=!input.checked;
  if(!input.checked){if(pending[d]==='failed')delete pending[d];return}
  if(!catalog[d]){
   missing++;
   if(!pending[d]){pending[d]=true;box.textContent='Loading…';queue.push(input)}
   if(pending[d]==='failed')error=true;
  }
 });
 tick();
 el('save').disabled=true;
 if(missing){say(error?'Index failed. Uncheck the unavailable desk or reload.':'Loading '+missing+' desk indexes…');return}
 var plan=selection();
 if(el('from').value&&el('to').value&&el('from').value>el('to').value){say('End date must follow start.');return}
 el('save').disabled=!plan.list.length;
 say(plan.list.length?plan.local+' texts · '+(plan.list.length-plan.local)+' links only · '+size(plan.bytes)+' to fetch before compression · '+size(render(plan,true))+' file':'Select a desk or broaden the filters.');
}
function selection(){
 var list=[],seen={},sets={},jobs=[],bytes=0,local=0,from=el('from').value,to=el('to').value;
 each(desks,function(input){
  if(!input.checked)return;
  var d=input.value,c=catalog[d],box=el('opt-'+d),pub={},index={};
  each(box.querySelectorAll('.pub:checked'),function(p){pub['@'+p.value]=true});
  c.rows.forEach(function(r){index[r[0]]=r});
  each(box.querySelectorAll('.lane:checked'),function(l){
   c.lanes[l.value].forEach(function(key){
    var r=index[key],day=date(r[3]);
    if(seen[key]||!pub['@'+r[4]]||(from&&day<from)||(to&&day>to)||(!r[8]&&el('only').checked))return;
    seen[key]=true;list.push(r);
    if(!el('body').checked||!r[8])return;
    local++;
    if(!stored[key])(sets[r[9]]||(sets[r[9]]=[])).push(r);
   });
  });
 });
 Object.keys(sets).forEach(function(g){
  var rows=sets[g],cost=rows.reduce(function(a,r){return a+r[8]},0);
  if(sizes[g]<cost){jobs.push({group:g,rows:rows});bytes+=sizes[g]}
  else rows.forEach(function(r){jobs.push({one:r[0]});bytes+=r[8]});
 });
 return {list:list,jobs:jobs,bytes:bytes,local:local};
}
function getText(job,cb){
 var k=job.one;
 request(k?'../../text/a/'+k+'/':'b'+job.group+'.json',function(raw){
  var ok=false;
  try{
   if(k){
    var part=raw.split('<!--paper:'+k+'-->')[1].split('<!--end-paper-->');
    if(part.length!==2||part[1].indexOf('<!--edition:'+stamp+'-->')!==0)throw Error();
    var blocks=part[0].split('</p>');blocks.pop();
    if(!blocks.length)throw Error();
    stored[k]=blocks.map(function(b){
     return b.replace(/^<p dir="auto">/,'').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&#x27;/g,"'").replace(/&quot;/g,'"').replace(/&amp;/g,'&');
    });
   }else{
    var chunk=JSON.parse(raw);
    if(chunk[0]!==stamp)throw Error();
    job.rows.forEach(function(r){
     if(!Array.isArray(chunk[1][r[0]]))throw Error();
     stored[r[0]]=chunk[1][r[0]];
    });
   }
   ok=true;
  }catch(e){}
  cb(ok);
 });
}
function link(url,label){return '<a rel="noreferrer" href="'+esc(url)+'">'+esc(label)+'</a>'}
function render(plan,measure){
 var extraHTML=0,extraTXT=0;
 var fmt=el('format').value,heading='Monsterra · '+date(stamp)+' UTC',include=el('body').checked;
 var txt=[heading,plan.local+' texts · '+(plan.list.length-plan.local)+' links only'],toc=[],pages=[];
 plan.list.forEach(function(r,i){
  var has=include&&r[8],lines=has&&!measure?stored[r[0]]:[],note=has?r[6]:'Link only',id='n'+i,
  credit=[r[4],r[5],date(r[3]),note].filter(Boolean).join(' · ');
  if(has&&measure){extraHTML+=r[10];extraTXT+=r[11]}
  if(fmt!=='html')txt.push(r[1]+'\n'+credit+'\n'+r[2]+'\n'+r[7].join('\n')+'\n'+lines.join('\n\n'));
  if(fmt==='txt')return;
  toc.push('<li>'+link(has?'#'+id:r[2],r[1]+(has?'':' ↗'))+'<br><small>'+esc(credit)+'</small></li>');
  if(has)pages.push('<article id="'+id+'"><h2 dir="auto">'+esc(r[1])+'</h2><small>'+esc(credit)+'</small>'+
   lines.map(function(s){return '<p dir="auto">'+esc(s)+'</p>'}).join('')+link(r[2],'Original ↗')+' '+
   r[7].map(function(u){return link(u,u.indexOf('web.archive.org')>=0?'Snapshot':'License')}).join(' ')+' · '+link('#top','Contents')+
   (i+1<plan.list.length&&plan.list[i+1][8]?' · '+link('#n'+(i+1),'Next →'):'')+'</article>');
 });
 var html='<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="referrer" content="no-referrer"><title>'+heading+'</title><style>'+document.querySelector('style').textContent+'main{max-width:40em}</style><main id="top"><header><strong>'+heading+'</strong></header><p>'+txt[1]+' · ↗ needs internet</p><ol>'+toc.join('')+'</ol>'+pages.join('')+'</main></html>';
 var plain='\ufeff'+txt.join('\n\n').replace(/\n/g,'\r\n');
 if(measure){
  var h=new Blob([html]).size+extraHTML,t=new Blob([plain]).size+extraTXT;
  // Two stored files, their names in local and directory headers, and EOCD.
  return fmt==='html'?h:fmt==='txt'?t:h+t+2*(30+46+14+13)+22;
 }
 return fmt==='zip'?zip([['Monsterra.html',html],['Monsterra.txt',plain]]):new Blob([fmt==='txt'?plain:html],{type:fmt==='txt'?'text/plain;charset=utf-8':'text/html;charset=utf-8'});
}
// Store UTF-8 entries without compression. No library or external requests.
function zip(files){
 var chunks=[],central=[],pos=0,len=0,enc=new TextEncoder(),table=[];
 function u(n){return [n&255,(n>>>8)&255]}
 function w(n){return u(n).concat(u(n>>>16))}
 for(var j=0;j<256;j++){var v=j;for(var m=0;m<8;m++)v=(v>>>1)^((v&1)?0xedb88320:0);table[j]=v}
 files.forEach(function(file){
  var name=enc.encode(file[0]),data=enc.encode(file[1]),crc=-1;
  for(var i=0;i<data.length;i++)crc=table[(crc^data[i])&255]^(crc>>>8);
  var fields=u(20).concat(u(2048),u(0),u(0),u(33),w(~crc),w(data.length),w(data.length),u(name.length),u(0));
  chunks.push(new Uint8Array(w(0x04034b50).concat(fields)),name,data);
  central.push(new Uint8Array(w(0x02014b50).concat(u(20),fields,u(0),u(0),u(0),w(0),w(pos))),name);
  pos+=30+name.length+data.length;len+=46+name.length;
 });
 return new Blob(chunks.concat(central,[new Uint8Array(w(0x06054b50).concat(w(0),u(files.length),u(files.length),w(len),w(pos),u(0)))]),{type:'application/zip'});
}
function save(){
 var plan=selection(),finished=0;
 saving=true;el('save').disabled=true;el('again').hidden=true;
 each(picker.querySelectorAll('button,input,select'),function(x){x.disabled=true});
 say('Preparing '+plan.list.length+' stories…');
 parallel(plan.jobs,function(job,cb){getText(job,function(ok){
  if(saving)say('Reading '+(++finished)+' / '+plan.jobs.length+' files…');cb(ok);
 })},function(ok){
  saving=false;each(picker.querySelectorAll('button,input,select'),function(x){x.disabled=false});
  el('save').disabled=false;
  if(!ok){say('Incomplete. Retry Save to reuse finished texts. If the edition changed, reload.');return}
  try{
   var file=render(plan),name='Monsterra-'+date(stamp)+'.'+el('format').value,a=el('again');
   say('Ready · '+file.size.toLocaleString()+' bytes · '+plan.local+' texts · '+(plan.list.length-plan.local)+' links only');
   if(navigator.msSaveOrOpenBlob){navigator.msSaveOrOpenBlob(file,name);return}
   if(blobURL)URL.revokeObjectURL(blobURL);
   blobURL=URL.createObjectURL(file);a.href=blobURL;a.download=name;a.hidden=false;a.click();
  }catch(e){say('Could not create file. Try a smaller selection or plain text.')}
 });
}
if(!window.TextEncoder)el('format').remove(2);
if(!window.Blob||!(navigator.msSaveOrOpenBlob||window.URL&&URL.createObjectURL)){
 say('Use the all-headlines TXT link in the text edition on this browser.');return;
}
picker.hidden=false;
picker.onchange=update;
el('all').onclick=el('none').onclick=function(){var all=this.id==='all';each(desks,function(d){d.checked=all});update()};
el('save').onclick=save;
each(desks,function(d){d.checked=location.hash==='#'+d.value});
update();
})();