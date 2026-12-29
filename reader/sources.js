// Use the exact packet on screen, even when a newer directory is waiting.
function openLaneSources(index){
 const entry=currentEntry, doc=currentEdition;
 if(!doc||!entry||doc.desk!==entry.id||!getSelectedFeedSet()?.feeds[index])return false;
 const modal=document.getElementById('sourcesDialog'),get=id=>modal.querySelector('#'+id);
 const box=get('sourcesList'),term=get('sourceFilter'),scope=get('sourceScope');
 const make=(tag,value)=>{const n=document.createElement(tag);n.textContent=value;return n};
 function action(text,url){
    const a=make('a',text);
    a.href=url;a.target='_blank';a.rel='noopener noreferrer';a.referrerPolicy='no-referrer';
    return a
 }
 const instant=ts=>new Date(ts*1000).toLocaleString(undefined,{dateStyle:'medium',timeStyle:'short'});
 const lane={lane:getSelectedFeedSet().feeds[index].lane,sources:fieldReader.layoutSourceIds(entry,index)}, visible=presentationLanes(doc)[index], missing=new Set(entry.missingSources||[]);
 get('sourcesLabel').textContent=lane.lane;
 get('sourcesTime').textContent=entry.label+' · edition checked '+instant(doc.checked);
 scope.checked=false;term.value='';
 const wasPaused=state.paused;
 if(!wasPaused)setPaused(true,{announce:false});
 function build(){
    const groups=new Map(), wide=scope.checked;
    get('sourcesLabel').textContent=wide?'Entire desk':lane.lane;
    // Changing the sort on an aggregate may stripe stories across arbitrary lanes.
    const keys=wide?Object.keys(doc.stories):visible;
    for(const key of keys){
      const row=doc.stories[key];
      if(!groups.has(row[0]))groups.set(row[0],[]);
      groups.get(row[0]).push(row);
    }
    const requested=wide?entry.lanes.flatMap(l=>l.sources||[]).concat([...missing]):lane.sources||[];
    for(const id of requested)if(!groups.has(id)&&own(PUBLISHERS,id))groups.set(id,[]);
    const fragment=document.createDocumentFragment(),cards=[];
    for(const [id,rows] of groups){
      const pub=PUBLISHERS[id], checked=doc.sources[id];
      const carried=checked && (checked<doc.checked || (entry.checked===doc.checked && entry.freshness==='retained'));
      const item=document.createElement('details'),summary=document.createElement('summary');
      summary.append(make('strong',pub.name),make('span',String(rows.length)));
      const desc=checked?(carried?'Carried · ':'Source checked · ')+instant(checked):
        missing.has(id)?'Unrepresented · no usable response':pub.enabled===false?'Disabled':'No headlines in this selection';
      const status=make('small',desc);
      if(carried||!checked)status.className='carried';
      summary.append(status);item.append(summary);
      if(approvedUrl(pub.site,pub.hosts,1810))item.append(action('Visit publisher ↗',pub.site));
      let list;
      function fill(){
        if(list)return;
        list=document.createElement('ul');
        for(const [,title,url,date] of rows){
          const li=document.createElement('li'),a=action(title,url);
          a.dir='auto';li.append(a,make('small',instant(date)));list.append(li);
        }
        item.append(list);
      }
      item.ontoggle=()=>{if(item.open)fill()};
      fragment.append(item);cards.push({item,rows,fill,name:pub.name.toLowerCase(),summary});
    }
    box.replaceChildren(fragment);
    function filter(){
      const q=term.value.trim().toLowerCase();
      let total=0,publishers=0;
      for(const c of cards){
        const byName=!q||c.name.includes(q);
        const match=byName?c.rows:c.rows.filter(row=>row[1].toLowerCase().includes(q));
        c.item.hidden=!byName&&!match.length;
        c.item.open=!!q&&!!match.length&&!c.item.hidden;
        if(!c.item.hidden){
          publishers++;total+=match.length;
          c.summary.querySelector('span').textContent=String(match.length);
          if(q)c.fill();
          const list=c.item.querySelector('ul');
          if(list)Array.from(list.children).forEach((li,i)=>li.hidden=!byName&&!c.rows[i][1].toLowerCase().includes(q));
        }
      }
      get('sourceCount').textContent=total+' headlines · '+publishers+' sources';
      box.scrollTop=0;
    }
    term.oninput=filter;filter();
 }
 scope.onchange=build;build();
 modal.onclose=()=>{
   box.replaceChildren();term.oninput=scope.onchange=modal.onclose=null;term.value='';
   if(!wasPaused)setPaused(false,{announce:false});
 };
 modal.showModal();return true;
}
