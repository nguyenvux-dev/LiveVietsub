import asyncio, json, re, time
from collections import deque
from prepare import MT, ASR, prepare

prepare()
import numpy as np
import ctranslate2
import sentencepiece as sp
import sherpa_onnx
import voices, tracks
from websockets.asyncio.server import serve
from websockets.exceptions import ConnectionClosed

ORIGIN = "chrome-extension://cncapjlldkkkonlphieimonpfdnpbdol"
PORT = 17864
FRAME = 2048  # 128 ms of mono PCM at 16 kHz

class Engine:
    def __init__(self):
        print("Đang mở Zipformer và bộ dịch tiếng Việt…")
        paths={part:str(next(ASR.glob(part+"*.onnx"))) for part in ("encoder","decoder","joiner")}
        self.asr=sherpa_onnx.OnlineRecognizer.from_transducer(
            tokens=str(ASR/"tokens.txt"), **paths, num_threads=2,
            enable_endpoint_detection=True, rule1_min_trailing_silence=1.6,
            rule2_min_trailing_silence=.28, rule3_min_utterance_length=4.5)
        try:
            self.voice_model=voices.load()
        except Exception as e:
            print("Không bật được nhãn giọng:",type(e).__name__)
            self.voice_model=None
        self.src=sp.SentencePieceProcessor(model_file=str(MT/"source.spm"))
        self.tgt=sp.SentencePieceProcessor(model_file=str(MT/"target.spm"))
        self.mt=ctranslate2.Translator(str(MT),device="cpu",compute_type="int8",intra_threads=4)
        self.infer("Hello",False)  # Warm up the translator before accepting audio.

    def infer(self,en,final):
        tokens=self.src.encode(en,out_type=str)+["</s>"]
        pred=self.mt.translate_batch([tokens],beam_size=2,
            max_decoding_length=min(74,len(tokens)*3+8),no_repeat_ngram_size=4)
        vi=" ".join(self.tgt.decode(pred[0].hypotheses[0]).replace("♪","").split())
        return {"en":en,"vi":vi or en}


class Detector:
    """Feed each audio frame to the streaming recognizer only once."""
    def __init__(self,recognizer):
        self.r=recognizer
        self.stream=recognizer.create_stream()
        self.seq=0
        self.previous=""
        self.audio=deque(maxlen=16)
        self.elapsed=0
        self.age_ms=None

    def step(self,samples):
        self.elapsed+=len(samples)
        self.audio.append(samples)
        self.stream.accept_waveform(16000,samples)
        if not self.r.is_ready(self.stream): return
        while self.r.is_ready(self.stream):
            self.r.decode_stream(self.stream)
        raw=self.r.get_result(self.stream).strip()
        final=self.r.is_endpoint(self.stream)
        item=None
        if raw and (final or raw!=self.previous):
            phrase=re.sub(r"\bi\b","I",raw.capitalize())
            phrase=re.sub(r"^(Wait|Hey|Look|Well|Listen|Yeah|No|Yes) (what|how|where|when|why|who|can|do|is|are|did|I|you|we)\b",r"\1, \2",phrase)
            if phrase[-1].isalnum():
                question=re.search(r"(?:^|, )(who|what|where|when|why|how|are you|is it|can you|do you|did you)\b",phrase,re.I)
                phrase+="?" if question else "."
            # Avoid unstable one-character fragments without delaying normal phrases.
            if final or len(raw)>=4 or raw.lower() in ('no','go','yes','hey','why','ok'):
                item=(self.seq,final,phrase,tuple(self.audio))
            self.previous=raw
        if final:
            self.age_ms=None
            if item:
                info=json.loads(self.r.get_result_as_json_string(self.stream))
                if info['timestamps']:
                    onset=info['start_time']+info['timestamps'][0]
                    self.age_ms=round(self.elapsed/16-onset*1000)
            self.audio.clear()
            self.r.reset(self.stream)
            self.previous=""
            self.seq+=1
        return item

class Turns:
    """Keep the latest revision of each turn, including short completed replies."""
    def __init__(self):
        self.items=deque(maxlen=4)
        self.ready=asyncio.Event()

    def put(self,gen,seq,final,phrase,audio):
        if self.items and self.items[-1][1:3]==(gen,seq):
            self.items.pop()
        self.items.append((time.monotonic(),gen,seq,final,phrase,audio))
        self.ready.set()

    async def get(self):
        await self.ready.wait()
        item=self.items.popleft()
        if not self.items:self.ready.clear()
        return item

    def revised(self,gen,seq):
        return any(x[1:3]==(gen,seq) for x in self.items)


def make_handler(engine):
    lock=asyncio.Lock()
    async def handle(ws):
        handle.last=time.monotonic()
        if ws.request.path=="/ping":
            await ws.send("ready")
            return
        if ws.request.path=="/auto":return await tracks.run(ws,engine)
        sync=ws.request.path=="/sync"
        if ws.request.path not in ("/live","/sync") or lock.locked():
            return await ws.close(code=4001,reason="Busy")
        async with lock:
            q=Turns()
            detector=Detector(engine.asr)
            generation=0
            async def decode():
                last=None
                labels=None
                while True:
                    born,gen,seq,final,phrase,audio=await q.get()
                    if gen!=generation or time.monotonic()-born>.65: continue
                    if last is None or last[0]!=gen:
                        labels=voices.Voices(engine.voice_model)
                    if last!=(gen,seq):
                        last=(gen,seq)
                        speaker=''
                        attempted=False
                    try:
                        job=asyncio.create_task(asyncio.to_thread(engine.infer,phrase,final))
                        if (final or (not attempted and len(audio)>=10 and labels.centers)) and labels.model is not None:
                            attempted=True
                            try:
                                wave=np.concatenate(audio)
                                if final and len(audio)>=8:wave=wave[:-2*FRAME]
                                speaker=await asyncio.to_thread(labels.label,wave,final)
                            except Exception:
                                labels.model=None
                        result=await job
                    except Exception as e:
                        print("Lỗi xử lý:",type(e).__name__)
                        await ws.close(4010,"Inference failed")
                        return
                    if result and gen==generation and time.monotonic()-born<.9 and (final or not q.revised(gen,seq)):
                        await ws.send(json.dumps(dict(result,seq=seq,final=final,gen=gen,speaker=speaker),ensure_ascii=False))
            task=asyncio.create_task(decode())
            try:
                await ws.send("ready")
                async for frame in ws:
                    handle.last=time.monotonic()
                    if frame=="reset":
                        generation+=1
                        detector=Detector(engine.asr)
                        continue
                    if not isinstance(frame,bytes) or len(frame)!=FRAME*2:
                        await ws.close(1003,"PCM expected")
                        break
                    item=detector.step(np.frombuffer(frame,dtype="<i2").astype(np.float32)/32768)
                    if item and sync:
                        if item[1] and detector.age_ms is not None:
                            await ws.send(json.dumps(dict(gen=generation,en=item[2],age=detector.age_ms)))
                    elif item:
                        q.put(generation,*item)
            except ConnectionClosed:
                pass
            finally:
                task.cancel()
                await asyncio.gather(task,return_exceptions=True)
    handle.last=time.monotonic()
    return handle

async def main():
    engine=Engine()
    handler=make_handler(engine)
    async with serve(handler,"127.0.0.1",PORT,origins=[ORIGIN],
                     max_size=5_000_000,max_queue=16,compression=None,open_timeout=4):
        print("Sẵn sàng • Bật Live Vietsub trong tab phim. Giữ cửa sổ này mở. Ctrl+C để thoát.")
        while time.monotonic()-handler.last < 2700:
            await asyncio.sleep(30)

if __name__=="__main__":
    try: asyncio.run(main())
    except KeyboardInterrupt: pass
    except OSError as e:
        if getattr(e,"winerror",None)==10048 or e.errno in (10048,98):
            print("Cổng 17864 đang được dùng. Hãy kiểm tra cửa sổ Live Vietsub đã mở.")
            input("Enter để đóng.")
        else: raise
