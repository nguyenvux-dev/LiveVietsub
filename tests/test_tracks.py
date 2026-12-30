import sys,tempfile,unittest
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'engine'))
import tracks

class TestTracks(unittest.TestCase):
    def test_formats(self):
        self.assertEqual(tracks.clean(tracks.parse('WEBVTT\n\n00:01.000 --> 00:03.000\n<v Alex>Hello!'))[0][:5],[1000,3000,'','Hello!','Alex'])
        self.assertEqual(list(tracks.parse('1\n01:00:02,120 --> 01:00:04,250\nHi'))[0][:2],[3602120,3604250])
        self.assertEqual(list(tracks.parse('{"events":[{"tStartMs":90,"dDurationMs":100,"segs":[{"utf8":"OK"}]}]}')),[[90,190,'OK']])
    def test_native_and_fallback(self):
        self.assertEqual(tracks.extract({'native':[[0,2100,'-Ready?\n-Yes.']]})[0][1][4],'Lượt 2')
        self.assertEqual(tracks.extract({})[0],[])
        self.assertEqual(tracks.clean([[0,0,'skip'],[10,20,'♪']]),[])
    def test_cache(self):
        class Model:
            def infer(self,en,final):return {'vi':'Xin chào'}
        with tempfile.TemporaryDirectory() as tmp:
            old=tracks.ROOT
            try:
                tracks.ROOT=Path(tmp)
                (tracks.ROOT/'data').mkdir()
                rows=tracks.clean([[0,500,'Hello']])
                tracks.translate(Model(),rows)
                rows[0][2]=''
                tracks.translate(None,rows)
                self.assertEqual(rows[0][2],'Xin chào')
            finally:tracks.ROOT=old
if __name__=='__main__':unittest.main()
