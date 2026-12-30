let current=null;
function stop(){
  const s=current;
  current=null;
  if(!s)return;
  s.ws?.close();
  s.stream?.getTracks().forEach(t=>t.stop());
  s.ctx?.close().catch(()=>{});
}
function notify(s,op,extra={}){
  if(s!==current)return;
  chrome.runtime.sendMessage({to:'worker',op,nonce:s.nonce,...extra}).catch(()=>stop());
}
async function open(m){
  stop();
  const s=current={nonce:m.nonce,gen:0};
  const ws=s.ws=new WebSocket('ws://127.0.0.1:17864/'+(m.sync?'sync':'live'));
  await new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>reject(Error('Không kết nối được. Hãy mở Bat Live Vietsub.cmd.')),3500);
    ws.onclose=()=>{clearTimeout(timer);reject(Error('Bộ dịch chưa bật hoặc đang bận.'))};
    ws.onmessage=e=>{if(e.data==='ready'){clearTimeout(timer);resolve()}};
  });
  const lose=()=>{notify(s,'lost',{error:'Mất kết nối âm thanh hoặc bộ dịch. Bấm bắt đầu để nối lại.'});stop()};
  ws.onclose=()=>{if(s===current)lose()};
  ws.onmessage=e=>{
    const data=JSON.parse(e.data);
    if(data.gen===s.gen)notify(s,'caption',{data});
  };
  const stream=await navigator.mediaDevices.getUserMedia({
    audio:{mandatory:{chromeMediaSource:'tab',chromeMediaSourceId:m.streamId}},video:false
  });
  if(current!==s){stream.getTracks().forEach(t=>t.stop());throw Error('Phiên đã đóng.')}
  s.stream=stream;
  stream.getAudioTracks()[0].onended=()=>{if(s===current)lose()};
  const ctx=s.ctx=new AudioContext({latencyHint:'interactive'});
  const source=ctx.createMediaStreamSource(stream);
  source.connect(ctx.destination);
  await ctx.audioWorklet.addModule('pcm.js');
  const tap=new AudioWorkletNode(ctx,'lv-pcm',{numberOfInputs:1,numberOfOutputs:1,outputChannelCount:[1]});
  tap.port.onmessage=({data})=>{
    if(ws.readyState===1&&ws.bufferedAmount<65536)ws.send(data);
  };
  source.connect(tap).connect(ctx.destination);
  await ctx.resume();
  if(ctx.state!=='running')throw Error('Chrome chưa cho phát âm thanh.');
}
chrome.runtime.onMessage.addListener((m,sender,reply)=>{
  if(m?.to!=='recorder'||sender.id!==chrome.runtime.id)return;
  if(m.op==='start'){
    open(m).then(()=>reply({ok:true})).catch(e=>{stop();reply({error:e.message})});
    return true;
  }
  if(m.op==='stop')stop();
  if(m.op==='reset'&&current?.ws.readyState===1){current.gen++;current.ws.send('reset')}
  reply({ok:true});
});
