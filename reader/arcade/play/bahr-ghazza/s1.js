
;(function(w,d){
  'use strict';
  var panel=d.getElementById('bahr-finale-note'), heading=d.getElementById('bahr-finale-note-title'), body=d.getElementById('bahr-finale-note-copy'), close=d.getElementById('bahr-finale-note-close');
  var previous=null;
  panel.hidden=true;
  function show(id, opener){
    if(id!=='dawn'&&id!=='homes'&&id!=='evening')return false;
    var card=d.getElementById('bahr-finale-evidence-'+id);
    if(!card)return false;
    heading.replaceChildren();
    var label=card.querySelector('summary');
    for(var i=0;i<label.childNodes.length;i++)heading.appendChild(label.childNodes[i].cloneNode(true));
    body.replaceChildren(card.querySelector('.bfe-copy').cloneNode(true));
    if(panel.hidden)previous=opener||d.activeElement;
    panel.hidden=false;
    heading.focus({preventScroll:true});
    return true;
  }
  function hide(restore){
    if(panel.hidden)return;
    panel.hidden=true;
    body.replaceChildren();
    if(restore!==false&&previous&&previous.isConnected&&typeof previous.focus==='function'){
      previous.focus({preventScroll:true});
    }
    previous=null;
  }
  // Registered before the travel capture handlers. Only the top note owns Escape.
  if(w.addEventListener)w.addEventListener('keydown',function(e){
    if(panel.hidden)return;
    if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();if(!e.repeat)hide();return;}
    if(!e.altKey&&!e.ctrlKey&&!e.metaKey&&/^(?:[ghwsaed ]|Arrow.*|Home)$/i.test(e.key||''))e.stopImmediatePropagation();
  },true);
  close.addEventListener('click',hide);
  panel.addEventListener('keydown',function(e){
    e.stopPropagation();
    if(e.key==='Escape'){e.preventDefault();hide();}
  });
  w.BAHR_FINALE_EVIDENCE={show:show,hide:hide};
})(window,document);
