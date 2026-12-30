"""Download only model data; never send audio or transcripts."""
import os, sys, subprocess, hashlib, importlib.util, urllib.request, shutil, time
from pathlib import Path

ROOT = Path(__file__).resolve().parent
CACHE = ROOT / "data"
sys.path.insert(0, str(CACHE / "deps"))
MT = CACHE / "mt"
ASR = CACHE / "stream"
ZIP_REV = "672fbf1b30579d6585301139bb363f42a0ad4a24"
ZIP_FILES = {
    "tokens.txt":"49e3c2646595fd907228b3c6787069658f67b17377c60aeb8619c4551b2316fb",
    "encoder-epoch-99-avg-1-chunk-16-left-128.int8.onnx":"563fde436d16cf7607cf408cd6b30909819d03162652ef389c2450ced3f45ac1",
    "decoder-epoch-99-avg-1-chunk-16-left-128.int8.onnx":"98da299f471e38bb4e1a8df579b8cc9122d6039576a77e357b3c60f17dd83b02",
    "joiner-epoch-99-avg-1-chunk-16-left-128.int8.onnx":"d944208d660d67c8d72cd2acaeac971fa5ceb8c80e76c1968148846fedd6e297",
}
REV = "c22547827b876e8ee939d6a9363965e5c9f769e1"
FILES = {
    "model.bin": "53a1d87fbcdfe1b95e51a8da90b673208895fc986507b68dcd4a8031ca54676c",
    "config.json": "4244772990e30069563e3ddfb4ad6dc95bdfd2ac3de667ea8858c9b0a8433fa8",
    "shared_vocabulary.json": "5f2a279e57b170f567fb605bd44fb40f8ed22f73a06648eefa9b877831e95a3e",
    "source.spm": "fdd9ab486ca8ea060967105e30db7d8928729c78a67448711d2dd7c3153b37cd",
    "target.spm": "fb8ad63c818f073c246952c91b2cb1f16aa30728bf51b5c179b8481bc0e20bb5",
}

def prepare():
    if not all(importlib.util.find_spec(n) for n in ('sherpa_onnx','ctranslate2','sentencepiece','websockets','numpy')):
        print("Đang chuẩn bị thư viện riêng cho Live Vietsub…")
        subprocess.run([sys.executable, "-m", "pip", "install", "--target", str(CACHE/"deps"),
                        "--upgrade","--only-binary=:all:", "-r", str(ROOT/"requirements.txt")],check=True)
        importlib.invalidate_caches()
    fetch(ASR, ZIP_FILES, "csukuangfj/sherpa-onnx-streaming-zipformer-en-2023-06-26", ZIP_REV)
    fetch(MT, FILES, "dekthedev/opus-mt-en-vi-ct2-int8", REV)

def fetch(folder,files,repo,revision):
    folder.mkdir(exist_ok=True, parents=True)
    def valid(p,digest):
        return p.is_file() and hashlib.sha256(p.read_bytes()).hexdigest()==digest
    for name,digest in files.items():
        p=folder/name
        if valid(p,digest):
            continue
        print("Đang tải mô hình", name)
        url=f"https://huggingface.co/{repo}/resolve/{revision}/{name}"
        temp=p.with_suffix(p.suffix+".part")
        for attempt in range(3):
            try:
                with urllib.request.urlopen(url,timeout=60) as r, temp.open("wb") as f:
                    shutil.copyfileobj(r,f)
                if not valid(temp,digest):
                    raise OSError("Tệp tải xuống không khớp mã kiểm tra.")
                temp.replace(p)
                break
            except OSError:
                if attempt==2: raise
                time.sleep(2)
