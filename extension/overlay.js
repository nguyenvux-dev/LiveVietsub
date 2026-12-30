(()=>{
  if(globalThis.liveVietsubInstalled)return;
  globalThis.liveVietsubInstalled=true;
  let host,box,sub,eng,prefs,active=false,hideTimer,watch,frame,seq=-1;
  let previous,previousTimer,lastUpdate=0;
  const pending=new Set();
  let videoIndex,track,clock,video,hint,hintTimer,hiddenTracks=[];
  let frameToken,priorIndex=-1,liveLabel='',liveGeneration=0,lastFrame=-Infinity;
  let syncing=false,anchors=[],drift=0,goal=0,at=null;
  const words=s=>s.toLowerCase().replace(/['’]/g,'').match(/[a-z0-9]+/g)||[];
  let observer,dirty=false,reference=null,hiddenLine=null,localShift=null,lastScan=null;
  const normalized=s=>words(s).join(' ');
  function restoreLine(){
    if(hiddenLine){
      const {el,value,priority}=hiddenLine;
      if(el.style.getPropertyValue('opacity')==='0'){
        if(value)el.style.setProperty('opacity',value,priority);
        else el.style.removeProperty('opacity');
      }
    }
    hiddenLine=null;
  }
  function watchEnglish(){
    if(typeof MutationObserver==='undefined')return;
    reference=track.map(row=>normalized(row[3]));
    dirty=true;
    observer=new MutationObserver(()=>{dirty=true});
    observer.observe(document.body,{childList:true,subtree:true,characterData:true});
  }
  function readEnglish(ms){
    if(!observer||!dirty)return;
    dirty=false;
    let best=null;
    const scope=videoIndex==null?document.body:video.closest('[role="region"],[aria-label*="video player" i]')||video.parentElement;
    if(!scope)return;
    const walker=document.createTreeWalker(scope,NodeFilter.SHOW_TEXT);
    const candidates=new Set();
    for(let node=walker.nextNode();node;node=walker.nextNode()){
      if(!/[a-z]/i.test(node.nodeValue))continue;
      const el=node.parentElement;
      if(!el||el.closest('script,style,button,input,select,textarea,a,svg,[role=menu],[role=dialog],[hidden]'))continue;
      for(let p=el,n=0;p&&n<3&&p!==scope&&p!==document.body;n++,p=p.parentElement){
        if(p.textContent.length>200||p.contains(video)||p.querySelector('button,input,a,video'))break;
        candidates.add(p);
      }
    }
    let lo=0;
    while(lo<track.length&&track[lo][0]<ms-35000)lo++;
    for(const el of candidates){
      const key=normalized(el.textContent);
      if(!key||key.length<2)continue;
      for(let i=lo;i<track.length&&track[i][0]<ms+35000;i++){
        const row=track[i],full=reference[i];
        const k=(' '+full+' ').indexOf(' '+key+' ');
        if(k<0&&full+' '+reference[i+1]!==key)continue;
        if(key!==full&&key.length<10)continue;
        const start=row[0]+Math.max(0,k)/full.length*(row[1]-row[0]);
        const delta=ms-start,dist=Math.abs(delta-(localShift??0));
        if(key.split(' ').length<3&&dist>3500)continue;
        const score=key.length-dist/5000;
        if(best&&score<=best.score)continue;
        const rect=el.getBoundingClientRect();
        if(!rect.width||!rect.height||rect.height>innerHeight*.38||rect.bottom<innerHeight*.35||
          rect.top>innerHeight||getComputedStyle(el).visibility==='hidden')continue;
        best={el,key,delta,score,i};
      }
    }
    if(hiddenLine?.el!==best?.el)restoreLine();
    if(!best){lastScan=null;return}
    const {el,key,delta,i}=best;
    if(!hiddenLine){
      hiddenLine={el,value:el.style.getPropertyValue('opacity'),priority:el.style.getPropertyPriority('opacity')};
      el.style.setProperty('opacity','0','important');
    }
    if(videoIndex!=null||lastScan===key)return;
    lastScan=key;
    // A seek may land mid-sentence. Refine the estimate on the next transition.
    if(localShift===null||Math.abs(delta-localShift)>1400){
      localShift=delta;
    }else if(!track[i][5]&&reference[i]===key){
      localShift=localShift*.3+delta*.7;
    }
    drift=goal=localShift;
  }
  function resetDrift(){
    anchors=[];drift=goal=0;at=null;localShift=null;lastScan=null;dirty=true;restoreLine();
  }
  function anchor(data){
    if(!syncing||data.gen!==liveGeneration||!video||video.paused||video.seeking||
       !(data.age>0&&data.age<6000))return;
    const rate=video.playbackRate;
    if(rate<.75||rate>1.3)return;
    const heard=words(data.en);
    if(heard.length<3)return;
    const now=video.currentTime*1000, onset=now-rate*data.age;
    // Only accept a unique match starting at a known cue boundary.
    let match=null;
    for(const row of track){
      if(row[0]>onset+35000)break;
      if(row[0]<onset-35000||row[5])continue;
      const expected=words(row[3]);
      const n=Math.min(heard.length,expected.length,6);
      if(n<3||heard.slice(0,n).join(' ')!==expected.slice(0,n).join(' '))continue;
      if(match)return;
      match=row;
    }
    if(!match||anchors.some(a=>a.cue===match[0]))return;
    anchors=anchors.filter(a=>now-a.time<40000).slice(-4);
    anchors.push({time:now,cue:match[0],delta:onset-match[0]});
    const sorted=anchors.map(a=>a.delta).sort((a,b)=>a-b);
    const middle=sorted[Math.floor(sorted.length/2)];
    const cluster=sorted.filter(x=>Math.abs(x-middle)<450);
    if(cluster.length>=2&&cluster.length>sorted.length/2){
      const estimated=Math.round(cluster.reduce((a,b)=>a+b,0)/cluster.length);
      if(localShift!=null&&Math.abs(estimated-localShift)>1500)return;
      goal=estimated;
      if(Math.abs(goal-drift)>2200)drift=goal;
      if(Math.abs(goal)<100)goal=0;
    }
  }
  function label(el,name=''){
    el.setAttribute('data-name',name);
    let hash=0;
    for(const ch of name)hash=(hash*31+ch.codePointAt(0))>>>0;
    el.style.setProperty('--accent',['#93f6ee','#ffd592','#a7d5ff','#ffbad9','#c7f59c','#d3c1ff'][hash%6]);
  }
  function detachVideo(){
    for(const t of hiddenTracks)if(t.mode==='hidden')t.mode='showing';
    hiddenTracks=[];
    if(frameToken!=null)video?.cancelVideoFrameCallback?.(frameToken);
    lastFrame=-Infinity;frameToken=null;video=null;seq=priorIndex=-1;
    if(box)box.hidden=true;
  }
  function follow(el){
    if(!el?.requestVideoFrameCallback)return;
    frameToken=el.requestVideoFrameCallback((now,meta)=>{
      if(!active||video!==el||!el.isConnected)return;
      if(!el.seeking&&!el.paused){lastFrame=now;paint(meta.mediaTime)}
      follow(el);
    });
  }
  function shortcut(event){
    if(!track||!event.isTrusted||event.altKey||event.ctrlKey||event.metaKey||event.shiftKey||
      event.target?.isContentEditable||event.target?.closest?.('input,textarea,select,[role=textbox]'))return;
    const delta={BracketLeft:-100,BracketRight:100,Backslash:0}[event.code];
    if(delta===undefined)return;
    event.preventDefault();event.stopImmediatePropagation();
    const offset=delta?Math.min(100000,Math.max(-100000,(prefs.offset??0)+delta)):0;
    prefs={...prefs,offset};
    updateTrack();
    chrome.storage.local.set({prefs}).catch(()=>{});
    hint.textContent=offset?'Vietsub · '+(offset<0?'Sớm ':'Muộn ')+(Math.abs(offset)/1000).toFixed(1).replace('.',',')+' giây':'Vietsub · Đúng mốc';
    hint.hidden=false;clearTimeout(hintTimer);hintTimer=setTimeout(()=>{if(hint)hint.hidden=true},1200);
  }
  function updateTrack(fallback=false){
    if(!active||!track)return;
    if(!chrome.runtime.id)return end();
    if(!video?.isConnected||videoIndex==null&&!(Math.abs(video.duration-8499)<3)){
      detachVideo();
      video=videoIndex!=null?document.querySelectorAll('video')[videoIndex]:[...document.querySelectorAll('video')].find(v=>Math.abs(v.duration-8499)<3);
      if(videoIndex!=null&&video){
        hiddenTracks=Array.from(video.textTracks||[]).filter(t=>t.mode==='showing'&&/^(en|eng)(-|$)/i.test(t.language));
        for(const t of hiddenTracks)t.mode='hidden';
      }
      follow(video);
    }
    if(!video||!Number.isFinite(video.currentTime)||video.seeking){
      box.hidden=true;return;
    }
    if(fallback&&frameToken!=null&&!video.paused&&performance.now()-lastFrame<100)return;
    paint(video.currentTime);
  }
  function paint(seconds){
    const ms=Math.round(seconds*1000);
    readEnglish(ms);
    if(syncing&&at!=null){
      const step=Math.min(50,Math.max(0,ms-at)*.18);
      drift+=Math.max(-step,Math.min(step,goal-drift));
    }
    at=ms;
    const t=ms-(prefs.offset??0)-drift;
    let lo=0,hi=track.length;
    while(lo<hi){const mid=(lo+hi)>>1;if(track[mid][0]<=t)lo=mid+1;else hi=mid}
    let i=lo-1;
    while(i>=0&&t>=track[i][1]&&t-track[i][0]<7000)i--;
    const row=track[i];
    if(!row||t>=row[1]){
      if(seq!==-1){box.hidden=true;seq=priorIndex=-1;dropPrevious()}
      return;
    }
    if(seq!==i||box.hidden){
      priorIndex=(seq===i-1&&!box.hidden)?seq:-1;
      seq=i;sub.textContent=row[2];label(sub,row[4]);eng.textContent=row[3];box.hidden=false;place();
    }
    const prior=track[i-1];
    const simultaneous=prior&&t<prior[1];
    const keep=!!(prior&&!prefs.dual&&(simultaneous||
      (priorIndex===i-1&&row[0]-prior[1]<150&&t-row[0]<prefs.hold))&&
      sub.offsetHeight<=parseFloat(box.style.fontSize)*2.8);
    if(keep&&previous.cue!==prior){previous.cue=prior;previous.textContent=prior[2];label(previous,prior[4])}
    previous.style.display=keep?'-webkit-box':'none';
  }
  function build(){
    host=document.createElement('div');
    host.setAttribute('popover','manual');
    host.style.cssText='all:initial!important;position:fixed!important;inset:auto!important;pointer-events:none!important;z-index:2147483647!important;background:transparent!important;border:0!important;padding:0!important;margin:0!important;overflow:visible!important;height:auto!important;';
    const root=host.attachShadow({mode:'closed'});
    box=document.createElement('div');sub=document.createElement('div');eng=document.createElement('div');
    box.style.cssText='margin:auto;width:fit-content;max-width:100%;text-align:center;line-height:1.29;white-space:normal;text-wrap:balance;overflow-wrap:anywhere;color:white;font-family:"Segoe UI",Arial,sans-serif;font-weight:700;border-radius:.4em;padding:.19em .5em;text-shadow:0 2px 4px black,0 0 2px black;box-sizing:border-box;';
    eng.style.cssText='font-size:.71em;font-weight:500;color:#def9f3;margin-top:.12em';
    previous=document.createElement('div');
    previous.style.cssText='font-size:.79em;font-weight:550;color:#d2dbe5;line-height:1.24;margin-bottom:.2em;overflow:hidden;text-wrap:balance;-webkit-line-clamp:2;-webkit-box-orient:vertical;display:none';
    sub.style.whiteSpace='pre-line';
    box.append(previous,sub,eng);root.append(box);
    const style=document.createElement('style');
    style.textContent='[data-name]:not([data-name=""])::before{content:attr(data-name) "  ·  ";white-space:pre;font-size:.78em;font-weight:700;color:var(--accent)}';
    root.appendChild(style);
    box.hidden=true;
    hint=document.createElement('div');hint.hidden=true;
    hint.style.cssText='position:fixed;top:10%;left:50%;transform:translateX(-50%);color:#adffe9;background:#081722eb;padding:9px 15px;border-radius:8px;font:600 16px Segoe UI,sans-serif';
    root.appendChild(hint);
    document.documentElement.append(host);
    topLayer();
  }
  function topLayer(){
    if(!host)return;
    try{
      if(host.matches(':popover-open'))host.hidePopover();
      host.showPopover();
    }catch{}
    place();
  }
  function place(){
    if(!host)return;
    const W=innerWidth,H=innerHeight;
    let best=0,r=null;
    for(const el of document.querySelectorAll('video,iframe')){
      const b=el.getBoundingClientRect();
      const left=Math.max(0,b.left),right=Math.min(W,b.right),top=Math.max(0,b.top),bottom=Math.min(H,b.bottom);
      if(right-left<230||bottom-top<135)continue;
      const area=(right-left)*(bottom-top);
      if(area>best){r={left,width:right-left,bottom,height:bottom-top};best=area}
    }
    if(document.fullscreenElement||!r)r={left:0,width:W,bottom:H,height:H};
    const css=(name,value)=>host.style.setProperty(name,value+'px','important');
    css('width',r.width*.90);css('left',r.left+r.width*.05);
    css('bottom',H-r.bottom+r.height*prefs.pos/100);
    box.style.backgroundColor='rgba(5,10,18,'+prefs.shade/100+')';
    box.style.fontSize=Math.max(13,Math.min(prefs.size,r.width/17))+'px';
    eng.hidden=!prefs.dual||!eng.textContent;
    if(!prefs.hold||prefs.dual||sub.offsetHeight>parseFloat(box.style.fontSize)*2.8)previous.style.display='none';
  }
  function dropPrevious(){
    clearTimeout(previousTimer);
    if(previous){previous.style.display='none';previous.textContent='';previous.cue=null}
  }
  function clear(){
    dropPrevious();lastUpdate=0;liveLabel='';priorIndex=-1;
    pending.forEach(id=>clearTimeout(id));pending.clear();clearTimeout(hideTimer);
    if(box)box.hidden=true;
    seq=-1;
  }
  function display(data){
    if(!active||data.seq<seq)return;
    const now=performance.now();
    if(data.seq!==seq){
      dropPrevious();
      if(seq>=0&&!box.hidden&&prefs.hold&&!prefs.dual&&now-lastUpdate<5000){
        previous.textContent=sub.textContent;
        label(previous,liveLabel);
        previous.style.display='-webkit-box';
        previousTimer=setTimeout(dropPrevious,prefs.hold);
      }
    }
    lastUpdate=now;
    seq=data.seq;
    liveLabel=data.speaker||'';
    label(sub,liveLabel);
    sub.textContent=data.vi;
    eng.textContent=data.en||'';
    box.hidden=false;place();
    clearTimeout(hideTimer);
    const lifetime=seq<0?1700:Math.min(7500,Math.max(4800,data.vi.length*79));
    hideTimer=setTimeout(()=>{dropPrevious();if(box)box.hidden=true},lifetime);
  }
  function reset(e){
    if(track){
      if(e.target===video){
        lastFrame=-Infinity;clear();resetDrift();updateTrack();
        if(syncing){
          liveGeneration++;
          chrome.runtime.sendMessage({to:'worker',op:'reset'}).catch(()=>{});
        }
      }
      return;
    }
    if(!active||!(e.target instanceof HTMLMediaElement))return;
    clear();
    liveGeneration++;
    chrome.runtime.sendMessage({to:'worker',op:'reset'}).catch(()=>{});
  }
  function end(){
    window.removeEventListener('keydown',shortcut,true);clearTimeout(hintTimer);hint=null;
    clearInterval(clock);detachVideo();track=null;liveGeneration=0;
    observer?.disconnect();observer=reference=null;syncing=false;resetDrift();
    active=false;clear();clearInterval(watch);cancelAnimationFrame(frame);
    document.removeEventListener('fullscreenchange',topLayer);
    document.removeEventListener('seeking',reset,true);
    document.removeEventListener('scroll',onScroll,true);
    window.removeEventListener('resize',place);
    host?.remove();host=box=sub=eng=previous=null;
  }
  function onScroll(){cancelAnimationFrame(frame);frame=requestAnimationFrame(place)}
  chrome.runtime.onMessage.addListener((m,sender,respond)=>{
    if(m?.channel!=='lv'||sender.id!==chrome.runtime.id)return;
    if(m.op==='alive'){respond(active&&!!track&&!!video?.isConnected);return}
    if(m.op==='start'){
      end();prefs=m.prefs;active=true;build();
      document.addEventListener('fullscreenchange',topLayer);
      document.addEventListener('seeking',reset,true);
      document.addEventListener('scroll',onScroll,true);
      window.addEventListener('resize',place);
      watch=setInterval(()=>{if(!chrome.runtime.id)end();else if(box&&!box.hidden)place()},900);
      if(m.track){videoIndex=m.index;track=m.track;watchEnglish();window.addEventListener('keydown',shortcut,true);updateTrack();clock=setInterval(()=>updateTrack(true),40)}
      else display({vi:'Live Vietsub  •  Đang nghe tiếng Anh',seq:-1});
    }else if(m.op==='prefs'&&active){if(prefs.hold!==m.prefs.hold)dropPrevious();prefs=m.prefs;place();updateTrack()}
    else if(m.op==='batch'&&active&&track){
      const current=track[seq];
      track.push(...m.items.map(pair=>pair[1]));
      track.sort((a,b)=>a[0]-b[0]);
      reference=track.map(row=>normalized(row[3]));dirty=true;
      seq=track.indexOf(current);priorIndex=seq-1;updateTrack();
    }
    else if(m.op==='sync'&&active&&track){
      syncing=m.on;liveGeneration=0;resetDrift();updateTrack();
    }
    else if(m.op==='anchor'&&active&&track)anchor(m.data);
    else if(m.op==='caption'&&active&&!track){
      if(m.data.gen!=null&&m.data.gen!==liveGeneration)return respond(true);
      if(!prefs.delay)display(m.data);
      else{
        const id=setTimeout(()=>{pending.delete(id);display(m.data)},prefs.delay);
        pending.add(id);
      }
    }else if(m.op==='end')end();
    respond(true);
  });
})();
