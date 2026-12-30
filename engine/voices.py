"""Short-lived, anonymous turn labels. No recorded audio or identity database."""
from pathlib import Path
import hashlib, urllib.request, time
import numpy as np
import sherpa_onnx as sherpa

NAME='wespeaker_en_voxceleb_resnet34_LM.onnx'
DIGEST='ce2c5db3fb2c438f1d58de35577c951bc27ea0d41ef74968de4a480a1a59e39b'
URL='https://github.com/k2-fsa/sherpa-onnx/releases/download/speaker-recongition-models/'+NAME

def load():
    path=Path(__file__).resolve().parent/'data'/NAME
    if not path.exists() or hashlib.sha256(path.read_bytes()).hexdigest()!=DIGEST:
        print('Đang tải mô hình phân biệt giọng nói…')
        with urllib.request.urlopen(URL,timeout=20) as r:
            data=r.read(27000000)
        if hashlib.sha256(data).hexdigest()!=DIGEST: raise ValueError('Sai mã kiểm tra mô hình')
        path.write_bytes(data)
    cfg=sherpa.SpeakerEmbeddingExtractorConfig(model=str(path),num_threads=2,debug=False,provider='cpu')
    return sherpa.SpeakerEmbeddingExtractor(cfg)

class Voices:
    def __init__(self,model):
        self.model=model
        self.centers={}
        self.last=0
    def label(self,wave,final=True):
        if self.model is None or len(wave)<12000:return ''
        stream=self.model.create_stream()
        stream.accept_waveform(16000,wave)
        stream.input_finished()
        if not self.model.is_ready(stream):return ''
        x=np.asarray(self.model.compute(stream),dtype=np.float32)
        x/=np.linalg.norm(x)+1e-8
        now=time.monotonic()
        if now-self.last>22:self.centers.clear()
        self.last=now
        best,key=max(((float(x@v[0]),k) for k,v in self.centers.items()),default=(-1,''))
        if not final:
            # A short prefix can match a familiar voice but should never create a new one.
            return 'Giọng '+key if best>.48 else ''
        if best<.34:
            if best>.23:return ''
            if len(self.centers)>=6:
                key=min(self.centers,key=lambda k:self.centers[k][1])
            else:key='ABCDEF'[len(self.centers)]
        elif best>.44:
            x=self.centers[key][0]*.75+x*.25
            x/=np.linalg.norm(x)+1e-8
        else:x=self.centers[key][0]
        self.centers[key]=(x,now)
        return 'Giọng '+key
