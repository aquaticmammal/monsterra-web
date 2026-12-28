let currentEdition, loadingEdition=false, lastAttempt=0, pendingEdition;
const deskId="iran-palestine";
function stampEdition(error=false){
  const badge=document.querySelector("#edition");
  if(!currentEdition){
    badge.textContent="Unavailable · retry";
    return;
  }
  const instant=new Date(currentEdition.checked*1000);
  const stale=Date.now()-instant>8*3600000;
  badge.textContent=(stale?instant.toLocaleDateString([], {month:"short",day:"numeric"})+" · ":"")+(error?"Offline · ":stale?"Delayed · ":"Checked ")+instant.toLocaleTimeString([], {hour:"numeric",minute:"2-digit"});
  badge.title=instant.toLocaleString()+" · "+Object.keys(currentEdition.stories).length+" stories";
}
function displayEdition(d){
  if(currentEdition && (state.paused||state.laneMotion.some(m=>m.dragging)||document.querySelector(".feed-track:hover, .feed-track:focus-within"))){
    pendingEdition=d;return;
  }
  const old=currentEdition;
  const items=d.lanes.map((keys,index)=>{
    const feed=getSelectedFeedSet().feeds[index];
    if(keys.length<6)throw Error("Incomplete lane");
    return keys.map(key=>{
      const [id,title,url,published,photo]=d.stories[key];
      const sourceDef=PUBLISHERS[id];
      if(!sourceDef||!title||typeof title!=="string"||!Number.isInteger(published)||new URL(url).protocol!=="https:"||!sourceDef.hosts.includes(new URL(url).host))throw Error("Bad item");
      const image=photo&&new URL(photo).protocol==='https:'&&sourceDef.images.includes(new URL(photo).host)?photo:'';
      const name=sourceDef.name;
      const visual=feed.sources.find(s=>s.name===name)?.sourceVisual||sourceVisualFor({name,site:sourceDef.site});
      return {source:name,sourceName:name,sourceVisual:visual,originalUrl:url,title,date:new Date(published*1000),image,imageStatus:image?"rss":"placeholder",linkMode:"direct",language:"en",hasRealImage:!!image};
    });
  });
  state.stories=items.flat();
  if(!old||JSON.stringify(old.stories)!==JSON.stringify(d.stories)||JSON.stringify(old.lanes)!==JSON.stringify(d.lanes)){
    items.forEach((stories,i)=>{
      const feed=getSelectedFeedSet().feeds[i], lane=lanes[i], motion=state.laneMotion[i];
      const track=lane.querySelector(".feed-track");
      const anchor=motion.virtual?.items.find(x=>x.story && x.offset+x.height>track.scrollTop);
      const offset=anchor?track.scrollTop-anchor.offset:0;
      const active=new Set(stories.map(s=>s.sourceName));
      const diagnostics={totalSources:feed.sources.length,successfulSources:new Set(stories.map(s=>s.sourceName)).size,failedSources:0,failedMessages:[],failedSourceNames:feed.sources.map(s=>s.name).filter(n=>!active.has(n))};
      renderLane(lane,feed,{stories,title:feed.lane,diagnostics},{preserveScroll:!!old});
      const match=anchor&&motion.virtual.items.find(x=>x.story?.originalUrl===anchor.story.originalUrl);
      if(match){track.scrollTop=match.offset+offset;motion.position=track.scrollTop;renderVirtualLane(i,{force:true});}
    });
    updateTicker();
  }
  pendingEdition=null;
  currentEdition=d;
  stampEdition();
}
async function loadFeeds({force=false}={}){
  if(loadingEdition)return;
  loadingEdition=true;lastAttempt=Date.now();
  const request=async name=>{
    const r=await fetch("./editions/"+name+".json",{cache:"no-cache",signal:AbortSignal.timeout(15000)});
    if(!r.ok)throw Error("Unavailable");
    return r.json();
  };
  try{
    if(currentEdition&&!force && (await request("index")).checked===currentEdition.checked){stampEdition();return;}
    const d=await request(deskId);
    if(d.version!==1||d.desk!==deskId||d.lanes.length!==3||!Number.isInteger(d.checked))throw Error("Invalid edition");
    displayEdition(d);
    document.querySelector("#outage")?.remove();
  }catch(e){
    console.warn("Edition unavailable",e.message);
    stampEdition(true);
    if(!currentEdition&&!document.querySelector("#outage")){
      const button=document.createElement("button");
      button.id="outage";button.textContent="Edition unavailable · Try again";
      button.onclick=()=>loadFeeds({force:true});
      document.body.append(button);
    }
  }finally{loadingEdition=false;}
}
function startEdition(){
  const share=document.querySelector("#share");
  share.onclick=async()=>{
    const url=new URL("./#"+deskId,location.href).href;
    try{await navigator.clipboard.writeText(url);flashAction(share,"Copied","Copy link");}
    catch{window.prompt("Copy this desk link",url);}
  };
  const tick=()=>{
    if(document.hidden)return;
    if(pendingEdition)displayEdition(pendingEdition);
    if(Date.now()-lastAttempt>=(currentEdition?900000:60000))loadFeeds();
  };
  setInterval(tick,5000);
  document.addEventListener("visibilitychange",tick);
  document.body.classList.toggle("quiet",!state.imageAssist);
}
