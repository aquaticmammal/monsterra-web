// Pure export formatting. Downloaded HTML contains no scripts, forms or remote resources.
const Book=(()=>{
 const esc=s=>String(s).replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
 const iso=t=>new Date(t*1000).toISOString().replace('T',' ').slice(0,16)+' UTC';
 function link(url){
   const u=new URL(url);
   if(u.protocol!=='https:'||u.username||u.password||u.port)throw Error('Invalid link in edition');
   return url;
 }
 function index(cat,selection,archive){
   const entries=[],groups=[],ids=new Map();
   for(const desk of cat.desks){
     const data=selection.get(desk.id);if(!data)continue;
     const lanes=[];
     for(const [name,keys] of data.lanes){
       const numbers=[];
       for(const key of keys){
         const [publisher,title,url,published]=data.rows[key];
         if(!ids.has(url)){
           const number=entries.length+1;
           const row={number,publisher,title,url:link(url),published:iso(published)};
           if(archive)row.lookup='https://web.archive.org/web/*/'+url;
           entries.push(row);ids.set(url,number);
         }
         numbers.push(ids.get(url));
       }
       lanes.push({name,numbers});
     }
     groups.push({label:desk.label,status:desk.status,lanes});
   }
   return {groups,entries};
 }
 function plain({title,intro,groups,entries}){
   const a=[title,intro,''];
   for(const g of groups){
     a.push(g.label.toUpperCase(),g.status);
     for(const lane of g.lanes)a.push(lane.name+' · '+(lane.numbers.join(', ')||'—'));
     a.push('');
   }
   for(const item of entries){
     a.push(item.number+'. '+item.title,item.publisher+' | '+item.published,item.url);
     if(item.lookup)a.push('Wayback lookup: '+item.lookup);
     a.push('');
   }
   return a.join('\n');
 }
 const css='html{background:#faf6ea;color:#1e362d;font:1rem/1.5 system-ui}body{max-width:47rem;margin:1rem auto;padding:0 4vw 3rem;overflow-wrap:anywhere}a{color:#115946;text-underline-offset:3px}h1,h2{font:700 2rem/1.08 Georgia,serif}h2{padding-top:1em;border-top:2px solid}h3{color:#914525}li{padding:.4em 0;break-inside:avoid}small{display:block}nav{columns:2 14em}nav a{display:block;padding:.25em 0}figure{margin:2em 0;break-inside:avoid}img{max-width:100%;height:auto}a:focus,:target{outline:2px dashed #916132}summary{cursor:pointer}@media(prefers-color-scheme:dark){html{background:#111d1a;color:#fcf3de}a{color:#b8ebc2}h3{color:#ffc779}}';
 function html({title,intro,groups,entries},plates){
   const out=['<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="referrer" content="no-referrer"><meta http-equiv="Content-Security-Policy" content="default-src \'none\';img-src data:;style-src \'unsafe-inline\';base-uri \'none\';form-action \'none\'"><title>',esc(title),'</title><style>',css,'</style></head><body><h1 id="top">',esc(title),'</h1><p>',esc(intro),'</p><nav>'];
   groups.forEach((g,i)=>out.push('<a href="#d'+i+'">'+esc(g.label)+'</a>'));
   if(plates.length)out.push('<a href="#gallery">Image River · photo album</a>');
   out.push('</nav>');
   const rendered=new Set();
   groups.forEach((g,i)=>{
     out.push('<h2 id="d'+i+'">'+esc(g.label)+'</h2><small>'+esc(g.status)+'</small>');
     for(const lane of g.lanes){
       if(!lane.numbers.length)continue;
       out.push('<h3>'+esc(lane.name)+'</h3><ul>');
       for(const n of lane.numbers){
         const item=entries[n-1];
         if(rendered.has(n)){
           out.push('<li><a href="#a'+n+'">'+esc(item.title)+'</a> · see earlier entry</li>');continue;
         }
         rendered.add(n);
         out.push('<li id="a'+n+'"><a dir="auto" href="'+esc(item.url)+'">'+esc(item.title)+'</a><small>'+esc(item.publisher)+' · '+item.published);
         if(item.lookup)out.push(' · <a href="'+esc(item.lookup)+'">Wayback lookup</a>');
         out.push('</small></li>');
       }
       out.push('</ul>');
     }
     out.push('<a href="#top">↑ Contents</a>');
   });
   if(plates.length){
     out.push('<h2 id="gallery">Image River</h2><p>Archive photographs, independent of the headlines. No endorsement implied. <a href="https://www.nasa.gov/nasa-brand-center/images-and-media/">NASA usage</a> · <a href="https://oceanexplorer.noaa.gov/faqs/">NOAA usage</a></p>');
     for(const p of plates){
       if(!/^data:image\/webp;base64,[A-Za-z0-9+/=]+$/.test(p.data))throw Error('Bad plate');
       out.push('<figure><img alt="'+esc(p.title)+'" src="'+p.data+'"><figcaption><a href="'+esc(link(p.url))+'">'+esc(p.title)+'</a> · '+esc(p.date)+'<small>'+esc(p.credit)+'</small></figcaption></figure>');
     }
     out.push('<a href="#top">↑ Contents</a>');
   }
   return out.join('')+'</body></html>';
 }
 function make(cat,selection,format,archive,plates,pocket){
   const {entries,groups}=index(cat,selection,archive);
   if(!entries.length)throw Error('No headlines to save');
   const title='Monsterra · '+(pocket?'Pocket':plates.length?'Field guide':'Reading edition');
   const missing=cat.desks.filter(d=>!d.file).map(d=>d.label);
   const intro=[cat.archive?'Dated archive':'Published directory',iso(cat.checked),'·',groups.length,'desks ·',entries.length,'distinct links.',
    pocket?'First available headline per lane.':'','Headlines and credits only. Original pages require internet.',
    archive?'Wayback links check for captures, which may not exist.':'',
    missing.length?'Unavailable in this edition: '+missing.join(', '):''].filter(Boolean).join(' ');
   const data={title,intro,groups,entries};
   const output=format==='txt'?plain(data):format==='json'?JSON.stringify(data):html(data,plates);
   return new Blob([output],{type:({txt:'text/plain',json:'application/json',html:'text/html'})[format]+';charset=utf-8'});
 }
 return {make,iso};
})();