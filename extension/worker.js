importScripts('auto.js');
const session=chrome.storage.session;
const get=async()=> (await session.get('current')).current;
const send=(tabId,data,frameId=0)=>chrome.tabs.sendMessage(tabId,{channel:'lv',...data},{frameId}).catch(()=>null);
const recorder=(op,args={})=>chrome.runtime.sendMessage({to:'recorder',op,...args});
async function hasDoc(){
  return (await chrome.runtime.getContexts({contextTypes:['OFFSCREEN_DOCUMENT']})).length>0;
}
async function end(reason=''){
  autoSocket?.close();autoSocket=null;
  const cur=await get();
  await session.remove('current');
  if(cur) await send(cur.tabId,{op:'end'},cur.frameId);
  if(await hasDoc()){
    await recorder('stop').catch(()=>{});
    await chrome.offscreen.closeDocument().catch(()=>{});
  }
  await session.set({reason});
  await chrome.action.setBadgeText({text:reason?'!':''});
}
async function capture(tabId,nonce,sync=false){
  await chrome.offscreen.createDocument({url:'listen.html',reasons:['USER_MEDIA'],justification:'Nghe âm thanh của tab bạn chọn để tạo Vietsub trên máy.'});
  const streamId=await chrome.tabCapture.getMediaStreamId({targetTabId:tabId});
  const result=await recorder('start',{streamId,nonce,sync});
  if(!result?.ok) throw Error(result?.error||'Không mở được âm thanh. Hãy thử lại.');
}
async function start(tabId,prefs){
  await end();
  const tab=await chrome.tabs.get(tabId);
  if(!/^https?:/.test(tab.url||'')) throw Error('Hãy mở tiện ích từ tab đang chiếu phim.');
  await chrome.scripting.executeScript({target:{tabId},files:['overlay.js']});
  const nonce=crypto.randomUUID();
  await session.set({current:{tabId,nonce},reason:''});
  await capture(tabId,nonce);
  if(!await send(tabId,{op:'start',prefs})) throw Error('Không gắn được phụ đề. Hãy tải lại tab.');
  await chrome.action.setBadgeBackgroundColor({color:'#0b7464'});
  await chrome.action.setBadgeText({text:'VI'});
}
async function syncAudio(cur,on,reason=''){
  const nonce=on?crypto.randomUUID():null;
  try{
    if(on)await capture(cur.tabId,nonce,true);
  }catch(e){
    if(await hasDoc())await chrome.offscreen.closeDocument();
    throw e;
  }
  if(!on&&await hasDoc()){
    await recorder('stop').catch(()=>{});
    await chrome.offscreen.closeDocument();
  }
  await session.set({current:{...cur,nonce,sync:on},reason});
  await send(cur.tabId,{op:'sync',on},cur.frameId);
}
async function prepared(tabId,prefs){
  const tab=await chrome.tabs.get(tabId);
  const url=new URL(tab.url);
  if(!['we123movies.com','123movieshd.life','cinesrc.st'].includes(url.hostname)||!url.pathname.includes('1003596'))
    throw Error('Bản dịch này dành cho tab Avengers: Doomsday.');
  const data=await (await fetch(chrome.runtime.getURL('dialogue.json'),{cache:'no-store'})).json();
  if(!data.length)throw Error('Chưa có bản dịch.');
  const frames=await chrome.scripting.executeScript({target:{tabId,allFrames:true},func:()=>{
    if(location.hostname!=='cinesrc.st'||!location.pathname.includes('1003596'))return false;
    return [...document.querySelectorAll('video')].some(v=>Math.abs(v.duration-8499)<3);
  }});
  const hit=frames.find(f=>f.result);
  if(!hit)throw Error('Chưa tìm thấy video 2:21:39. Hãy mở phim, chờ tải rồi thử lại.');
  await end();
  const frameId=hit.frameId;
  await chrome.scripting.executeScript({target:{tabId,frameIds:[frameId]},files:['overlay.js']});
  await session.set({current:{tabId,frameId,mode:'prepared',count:data.length},reason:''});
  if(!await send(tabId,{op:'start',prefs,track:data},frameId)){
    await end();
    throw Error('Không gắn được bản dịch vào video.');
  }
  await chrome.action.setBadgeBackgroundColor({color:'#146350'});
  await chrome.action.setBadgeText({text:'SRT'});
}
let chain=Promise.resolve();
function queue(job){
  const next=chain.then(job);
  chain=next.catch(()=>{});
  return next;
}
async function handle(m,sender){
  if(sender.tab){
    const cur=await get();
    if(m.op==='reset'&&cur?.tabId===sender.tab.id&&cur.nonce) await recorder('reset');
    return {};
  }
  if(m.op==='state'){
    const cur=await get();
    if(cur&&(cur.mode==='prepared'?!await send(cur.tabId,{op:'alive'},cur.frameId):!await hasDoc())) await end('Phiên đã dừng. Bấm bắt đầu để thử lại.');
    return session.get(['current','reason']);
  }
  if(m.op==='auto'){
    try{await automatic(m.tabId,m.prefs)}catch(e){await end(e.message);throw e}
  }
  if(m.op==='start'){
    try{await start(m.tabId,m.prefs)}catch(e){await end(e.message);throw e}
  }
  if(m.op==='prepared') await prepared(m.tabId,m.prefs);
  if(m.op==='sync'){
    const cur=await get();
    if(cur?.mode==='prepared'&&cur.tabId===m.tabId&&!!cur.sync!==m.on)await syncAudio(cur,m.on);
  }
  if(m.op==='stop') await end();
  if(m.op==='prefs'){
    const cur=await get();
    if(cur) await send(cur.tabId,{op:'prefs',prefs:m.prefs},cur.frameId);
  }
  if(m.op==='caption'||m.op==='lost'){
    const cur=await get();
    if(cur?.nonce&&m.nonce===cur.nonce){
      if(m.op==='lost'&&cur.sync)await syncAudio(cur,false,m.error);
      else if(m.op==='lost') await end(m.error);
      else await send(cur.tabId,{op:cur.sync?'anchor':'caption',data:m.data},cur.frameId);
    }
  }
  return {ok:true};
}
chrome.runtime.onMessage.addListener((m,sender,reply)=>{
  if(m?.to!=='worker'||sender.id!==chrome.runtime.id) return;
  queue(()=>handle(m,sender)).then(reply,e=>reply({error:e.message}));
  return true;
});
function stopTab(id){
  queue(async()=>{if((await get())?.tabId===id) await end()});
}
chrome.tabs.onRemoved.addListener(stopTab);
chrome.tabs.onUpdated.addListener((id,change)=>{if(change.status==='loading')stopTab(id)});
