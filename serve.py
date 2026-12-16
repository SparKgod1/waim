"""Local-only static preview with byte ranges for instant video seeking."""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import argparse, os, re, time

class Handler(SimpleHTTPRequestHandler):
    disable_nagle_algorithm = True
    protocol_version = 'HTTP/1.1'
    def end_headers(self):
        self.send_header('Connection', 'close')
        self.send_header('Cache-Control', 'private, max-age=300' if '.mp4' in self.path else 'no-cache')
        super().end_headers()
    def send_head(self):
        self.remaining=None
        raw=self.headers.get('Range')
        p=self.translate_path(self.path)
        if not raw or not os.path.isfile(p):
            return super().send_head()
        size=os.path.getsize(p)
        match=re.fullmatch(r'bytes=(\d*)-(\d*)',raw.strip())
        if not match:
            self.send_error(416); return None
        a,b=match.groups()
        if not a:
            start=max(0,size-int(b or 0)); end=size-1
        else:
            start=int(a); end=min(size-1,int(b) if b else size-1)
        if start>end or start>=size:
            self.send_response(416); self.send_header('Content-Range',f'bytes */{size}'); self.send_header('Content-Length','0'); self.end_headers(); return None
        f=open(p,'rb'); f.seek(start); self.remaining=end-start+1
        self.send_response(206)
        self.send_header('Content-Type',self.guess_type(p))
        self.send_header('Last-Modified',self.date_time_string(os.path.getmtime(p)))
        self.send_header('ETag',f'"{os.stat(p).st_mtime_ns:x}-{size:x}"')
        self.send_header('Accept-Ranges','bytes')
        self.send_header('Content-Range',f'bytes {start}-{end}/{size}')
        self.send_header('Content-Length',str(self.remaining))
        self.end_headers()
        self.wfile.flush()
        # Send the range response header separately from the first media block.
        time.sleep(.032)
        return f
    def copyfile(self,source,output):
        try:
            if self.remaining is None: return super().copyfile(source,output)
            while self.remaining>0:
                data=source.read(min(65536,self.remaining))
                if not data: break
                output.write(data); self.remaining-=len(data)
        except ConnectionError: self.close_connection = True
    def log_message(self,*args): pass

if __name__=='__main__':
    p=argparse.ArgumentParser(); p.add_argument('--port',type=int,default=8791); args=p.parse_args()
    os.chdir(Path(__file__).resolve().parent)
    print(f'WAIM local preview: http://127.0.0.1:{args.port}',flush=True)
    ThreadingHTTPServer(('127.0.0.1',args.port),Handler).serve_forever()
