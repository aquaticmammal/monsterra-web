// Photo URLs have passed the publisher policy at build time. No speculative downloads.
for (const trigger of document.querySelectorAll('[data-photo]')) {
  trigger.hidden=false;
  let box;
  function close(){
    box.remove();box=null;
    trigger.setAttribute('aria-expanded','false');trigger.focus();
  }
  trigger.onclick=()=>{
    if(box){close();return}
    const url=new URL(trigger.dataset.photo);
    if(url.protocol!=='https:')return;
    box=document.createElement('aside');
    const message=document.createElement('div'), load=document.createElement('button'), cancel=document.createElement('button');
    message.setAttribute('role','status');
    message.textContent='External image · '+url.hostname+'. Size unknown, possibly several MB. Loading connects to that host.';
    load.textContent='Load once';cancel.textContent='Close';
    cancel.onclick=close;
    box.append(message,load,cancel);trigger.closest('li').append(box);
    trigger.setAttribute('aria-expanded','true');load.focus({preventScroll:true});
    box.onkeydown=e=>{if(e.key==='Escape')close()};
    load.onclick=()=>{
      const img=new Image();
      load.disabled=true;
      img.referrerPolicy='no-referrer';img.alt='Publisher photograph';
      img.decoding='async';
      message.textContent='Opening photo…';
      img.onload=()=>{message.textContent=url.hostname;load.remove()};
      img.onerror=()=>{img.remove();message.textContent='Image unavailable. The original story is linked above.';load.remove()};
      box.append(img);cancel.focus({preventScroll:true});img.src=url.href;
    };
  };
}
for(const b of document.querySelectorAll('[data-plate]')){
  const source=new URL(b.dataset.plate,location.href);
  if(source.origin!==location.origin)continue;
  const label=b.textContent;
  let img;
  b.hidden=false;
  b.onclick=()=>{
    if(img){
      img.remove();img=null;b.textContent=label;
      b.setAttribute('aria-expanded','false');return;
    }
    img=new Image();img.alt=b.closest('li').querySelector('b').textContent;
    img.onerror=()=>{b.textContent='Photo unavailable - close'};
    b.setAttribute('aria-expanded','true');b.textContent='Close photo';
    b.closest('li').append(img);img.src=source.href;
  };
}
