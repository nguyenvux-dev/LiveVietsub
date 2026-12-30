const $=id=>document.getElementById(id);
const defaults={dual:false,size:29,pos:13,shade:65,delay:0,hold:3500,offset:0};
const call=(op,extra={})=>chrome.runtime.sendMessage({to:'worker',op,...extra});
let movie=false,prefs,tabId,running=false,busy=false,interval;
function render(){
  $('offset').value=prefs.offset;
  $('offset').style.setProperty('--pct',(50+prefs.offset/2000)+'%');
  $('syncVal').textContent=prefs.offset?(prefs.offset<0?'Sớm ':'Muộn ')+(Math.abs(prefs.offset)/1000).toFixed(1).replace('.',',')+' giây':'Đúng mốc';
  $('offset').setAttribute('aria-valuetext',$('syncVal').textContent);
  for(const k of ['size','pos','shade','delay']){
    const el=$(k);el.value=prefs[k];
    el.style.setProperty('--pct',100*(el.value-el.min)/(el.max-el.min)+'%');
    $(k+'Val').textContent=k==='delay'?(prefs[k]/1000).toFixed(1).replace('.',',')+' giây':prefs[k]+(k==='size'?' px':'%');
  }
  $('dual').checked=prefs.dual;
  $('hold').value=prefs.hold;
  $('hold').disabled=prefs.dual;
  $('holdLabel').textContent=prefs.dual?'Câu trước ẩn khi song ngữ':'Giữ câu trước';
  $('sampleEn').hidden=!prefs.dual;
  $('sample').style.cssText='bottom:'+Math.min(prefs.pos,46)+'%;font-size:'+(9+prefs.size*.28)+'px;background:rgba(5,10,18,'+prefs.shade/100+')';
}
function save(){
  render();chrome.storage.local.set({prefs});call('prefs',{prefs}).catch(()=>{});
}
function ping(){
  return new Promise(resolve=>{
    const ws=new WebSocket('ws://127.0.0.1:17864/ping');
    const done=val=>{clearTimeout(timer);ws.close();resolve(val)};
    const timer=setTimeout(()=>done(false),1200);
    ws.onmessage=e=>done(e.data==='ready');ws.onerror=()=>done(false);ws.onclose=()=>{clearTimeout(timer);resolve(false)};
  });
}
function note(msg,warn=false){$('note').textContent=msg;$('note').classList.toggle('warn',warn)}
async function status(){
  const state=await call('state');
  running=!!state.current;
  const ready=running||await ping();
  if(busy)return;
  const prepared=state.current?.mode==='prepared';
  $('sync').hidden=!prepared||state.current.tabId!==tabId;
  $('sync').textContent=state.current?.sync?'Tắt căn theo âm thanh':'Căn tự động bằng âm thanh tab';
  $('sync').onclick=async()=>{
    if(busy)return;
    busy=true;
    try{
      if(!state.current.sync&&!await ping())throw Error('Mở Bat Live Vietsub.cmd rồi thử lại.');
      const result=await call('sync',{tabId,on:!state.current.sync});
      if(result?.error)throw Error(result.error);
      busy=false;await status();
    }catch(e){busy=false;note(e.message,true)}
  };
  $('trackSync').hidden=running&&!prepared;
  $('audioSync').hidden=!$('trackSync').hidden;
  $('auto').hidden=running;
  $('auto').disabled=!ready;
  $('prepared').hidden=running||!movie;
  $('prepared').disabled=false;
  $('prepared').disabled=false;
  $('status').textContent=prepared?'Theo video':running?'Đang dịch':ready?'Sẵn sàng':'Dịch trước';
  $('status').classList.toggle('ok',ready);
  $('toggle').textContent=running?(state.current.tabId===tabId?'Dừng dịch':'Dừng dịch ở tab khác'):'Bắt đầu dịch tab này';
  $('toggle').classList.toggle('stop',running);
  $('toggle').disabled=!ready;
  if(state.current?.source)note(state.reason||state.current.source+' · Đã dịch '+state.current.done+'/'+state.current.count+' câu');
  else if(prepared)note(state.reason||(state.current.sync?'Đang so lời tiếng Anh với mốc thoại trên máy.':state.current.count.toLocaleString('vi-VN')+' lượt thoại · Bám theo video.'));
  else if(!ready)note('Mở Bat Live Vietsub.cmd để tự dịch phim mới.');
  else if(state.reason)note(state.reason,true);
  else if(!running)note('Tự tìm phụ đề Anh. Nếu thiếu, tiện ích sẽ nghe âm thanh tab trên máy.');
  else note(running?'Đóng bảng này để tiếp tục xem.':'Tắt phụ đề khác để tránh hiện hai bản cùng lúc.');
  clearInterval(interval);
  if(!ready||running)interval=setInterval(status,2500);
}
$('auto').onclick=async()=>{
  if(busy||running)return;
  busy=true;clearInterval(interval);$('auto').disabled=true;
  note('Đang tìm lời thoại tiếng Anh…');
  try{
    const r=await call('auto',{tabId,prefs});
    if(r?.error)throw Error(r.error);
    busy=false;await status();
  }catch(e){busy=false;$('auto').disabled=false;note(e.message,true)}
};
$('prepared').onclick=async()=>{
  if(busy||running)return;
  busy=true;clearInterval(interval);$('toggle').disabled=$('prepared').disabled=true;
  try{
    const allowed=await chrome.permissions.request({origins:['https://cinesrc.st/*']});
    if(!allowed)throw Error('Cần quyền đọc thời gian video trên cinesrc.st.');
    const result=await call('prepared',{tabId,prefs});
    if(result?.error)throw Error(result.error);
    busy=false;await status();
  }catch(e){busy=false;await status();note(e.message,true)}
};
$('toggle').onclick=async()=>{
  if(busy)return;
  busy=true;clearInterval(interval);$('toggle').disabled=true;
  $('toggle').textContent=running?'Đang dừng…':'Đang mở âm thanh…';
  try{
    const r=await call(running?'stop':'start',{tabId,prefs});
    busy=false;await status();if(r?.error)note(r.error,true);
  }catch(e){busy=false;note(e.message,true);$('toggle').disabled=false}
};
$('restore').onclick=()=>{prefs={...defaults};save()};
(async()=>{
  const saved=(await chrome.storage.local.get('prefs')).prefs||{};
  prefs={...defaults,...saved,offset:saved.offset??-500};
  if(saved.offset==null)await chrome.storage.local.set({prefs});
  for(const [id,delta] of [['early',-100],['late',100],['zero',0]]){
    $(id).onclick=()=>{prefs.offset=delta?Math.max(-100000,Math.min(100000,prefs.offset+delta)):0;save()};
  }
  render();
  for(const key of Object.keys(prefs)){
    $(key).oninput=()=>{prefs[key]=key==='dual'?$(key).checked:Number($(key).value);save()};
  }
  const tab=(await chrome.tabs.query({active:true,currentWindow:true}))[0];
  tabId=tab.id;movie=!!tab.url?.includes('1003596')&&await fetch(chrome.runtime.getURL('dialogue.json')).then(r=>r.ok).catch(()=>false);
  await status();
})();
