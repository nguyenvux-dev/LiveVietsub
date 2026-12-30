// The original stereo signal goes directly to the output. This tap only sends mono PCM.
class PCM extends AudioWorkletProcessor{
  constructor(){
    super();
    this.phase=0; this.sum=0; this.count=0; this.i=0;
    this.buf=new Int16Array(2048);
  }
  process(inputs){
    const channels=inputs[0];
    if(!channels.length)return true;
    for(let i=0;i<channels[0].length;i++){
      for(const channel of channels)this.sum+=channel[i];
      this.count+=channels.length;
      this.phase+=16000;
      if(this.phase>=sampleRate){
        this.phase-=sampleRate;
        this.buf[this.i++]=Math.round(32767*Math.max(-1,Math.min(1,this.sum/this.count)));
        this.sum=0;this.count=0;
        if(this.i===2048){
          this.port.postMessage(this.buf.buffer,[this.buf.buffer]);
          this.buf=new Int16Array(2048);this.i=0;
        }
      }
    }
    return true;
  }
}
registerProcessor('lv-pcm',PCM);
