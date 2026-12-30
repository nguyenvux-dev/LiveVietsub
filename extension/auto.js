async function inspectPlayer(){
  const videos=[...document.querySelectorAll('video')];
  const area=v=>v.clientWidth*v.clientHeight;
  const v=videos.filter(v=>v.duration>0).sort((a,b)=>area(b)-area(a))[0];
  if(!v)return null;
  const tracks=[...v.textTracks].filter(t=>/^(en|eng)(-|$)/i.test(t.language)||/english/i.test(t.label));
  const urls=new Set();
  for(const el of v.querySelectorAll('track[src]'))if(tracks.includes(el.track))urls.add(el.src);
  const resources=performance.getEntriesByType('resource').reverse();
  for(const r of resources){
    const u=new URL(r.name);
    if(!/^https?:$/.test(u.protocol))continue;
    if(/(?:\.vtt|\.srt|timedtext|subtitle|caption)/i.test(u.pathname)&&
      /(?:[./_-](?:en|eng|english)[./_-]|[?&](?:lang|language|srclang)=en(?:&|$|-))/i.test(u.href)&&
      !u.searchParams.has('tlang'))urls.add(u.href);
  }
  const bodies=[];
  await Promise.all([...urls].slice(0,4).map(async(url,index)=>{
    try{
      const res=await fetch(url,{signal:AbortSignal.timeout(2500),credentials:'omit',referrerPolicy:'no-referrer',redirect:'error'});
      if(!res.ok||Number(res.headers.get('content-length'))>750000)return;
      const reader=res.body.getReader(),decoder=new TextDecoder();
      let text='';
      while(text.length<750000){
        const {done,value}=await reader.read();
        if(done){bodies[index]=text+decoder.decode();return}
        text+=decoder.decode(value,{stream:true});
      }
      await reader.cancel();
    }catch{}
  }));
  let native=[];
  for(const t of tracks){
    const mode=t.mode;
    try{
      if(mode==='disabled')t.mode='hidden';
      for(let i=0;i<12&&!t.cues?.length;i++)await new Promise(r=>setTimeout(r,80));
      native=Array.from(t.cues||[]).slice(0,8000).map(c=>[Math.round(c.startTime*1000),Math.round(c.endTime*1000),c.text||'']);
      if(native.length)break;
    }finally{if(mode==='disabled'&&t.mode==='hidden')t.mode=mode}
  }
  return {area:area(v),index:videos.indexOf(v),at:v.currentTime*1000,bodies:bodies.filter(Boolean),native};
}
let autoSocket;
async function automatic(tabId,prefs){
  const tab=await chrome.tabs.get(tabId);
  if(!/^https?:/.test(tab.url||''))throw Error('Hãy mở một trang video.');
  const frames=await chrome.scripting.executeScript({target:{tabId,allFrames:true},func:inspectPlayer});
  const hit=frames.filter(f=>f.result).sort((a,b)=>b.result.area-a.result.area)[0];
  if(!hit||(!hit.result.bodies.length&&!hit.result.native.length))return start(tabId,prefs);
  const {frameId,result}=hit;
  await end();
  const ws=autoSocket=new WebSocket('ws://127.0.0.1:17864/auto');
  const rows=[];
  let active=false,flow=Promise.resolve(),done=0;
  await new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>{ws.close();reject(Error('Quá thời gian đọc phụ đề.'))},18000);
    ws.onopen=()=>ws.send(JSON.stringify(result));
    ws.onmessage=e=>{
      flow=flow.then(async()=>{
        if(autoSocket!==ws)return;
        const part=JSON.parse(e.data);
        if(!part){
          clearTimeout(timer);autoSocket=null;
          await start(tabId,prefs);resolve();return;
        }
        for(const [i,row] of part.items)rows[i]=row;
        const track=rows.filter(Boolean);
        done=track.length;
        if(!active){
          await chrome.scripting.executeScript({target:{tabId,frameIds:[frameId]},files:['overlay.js']});
          if(!await send(tabId,{op:'start',prefs,track,index:result.index},frameId))throw Error('Không gắn được phụ đề.');
          const cur={tabId,frameId,mode:'prepared',source:part.source,count:part.count,done};
          await session.set({current:cur,reason:''});
          await chrome.action.setBadgeText({text:'SUB'});
          active=true;clearTimeout(timer);resolve();
        }else{
          const cur=await get();
          if(cur?.tabId!==tabId||!cur.source||autoSocket!==ws)return;
          await send(tabId,{op:'batch',items:part.items},frameId);
          await session.set({current:{...cur,done}});
        }
      }).catch(err=>{clearTimeout(timer);ws.close();reject(err)});
    };
    ws.onclose=()=>flow.then(async()=>{
      clearTimeout(timer);
      if(autoSocket!==ws)return;
      autoSocket=null;
      if(!active)reject(Error('Hãy mở bộ dịch phiên bản 1.5.'));
      else if((await get())?.count>done)await session.set({reason:'Dịch bị ngắt. Dừng rồi bật lại để tiếp tục.'});
    });
  });
}
