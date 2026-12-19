#!/usr/bin/env python3
"""Jiang'an walking guide. Python 3.9+, standard library."""
import argparse
import platform
import ipaddress
import json
import os
import pathlib
import re
import socket
import subprocess
import sys
import threading
import urllib.parse
import webbrowser
from .agent import StoryAgent
from database.store import GuideStore
import sqlite3
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

BACKEND=pathlib.Path(__file__).resolve().parent
ROOT=BACKEND.parent/'frontend'
VERSION = (BACKEND.parent / 'VERSION').read_text(encoding='utf-8').strip()
BUILD = 'jiang-an-23-v' + VERSION
ASSETS={'index.html','styles.css','records.js','illustration.js','player.js','guide.js','app.js','tracks.js','route.js','streets.js','slide.js','出处清单.html','favicon.svg','theme.js','theme.css'}
def local_networks():
    found=[]
    if sys.platform=='darwin':
        raw=subprocess.check_output(['/sbin/ifconfig','-a'],text=True)
        for group in re.split(r'(?m)^(?=\S)',raw):
            if not re.match(r'(?:en\d+|bridge\d+):',group) or 'status: inactive' in group:continue
            for addr,mask in re.findall(r'\binet ([\d.]+) netmask (0x[\da-fA-F]+)',group):
                found.append(ipaddress.IPv4Interface(addr+'/'+str(bin(int(mask,16)).count('1'))))
    else:
        for item in socket.getaddrinfo(socket.gethostname(),None,socket.AF_INET):
            found.append(ipaddress.IPv4Interface(item[4][0]+'/24'))
    return list(dict.fromkeys(i for i in found if any(i.ip in ipaddress.ip_network(net) for net in ('10.0.0.0/8','172.16.0.0/12','192.168.0.0/16'))))

# A small standalone QR encoder for the short ASCII LAN URL, versions 2-L and 3-L, mask 0.
def qr(url):
    if len(url) > 53:
        raise ValueError("URL too long")
    size, capacity, parity = (25, 34, 10) if len(url) <= 32 else (29, 55, 15)
    def mul(a,b):
        r=0
        while b:
            if b&1:r^=a
            b>>=1
            a=(a<<1)^(0x11d if a>=128 else 0)
        return r
    poly=[1];root=1
    for _ in range(parity):
        p=poly+[0]
        for j,v in enumerate(poly):p[j+1]^=mul(v,root)
        poly=p;root=mul(root,2)
    bits='0100'+format(len(url),'08b')+''.join(format(x,'08b') for x in url.encode('ascii'))+'0000'
    data=[int(bits[j:j+8],2) for j in range(0,len(bits),8)]
    data+=( [236,17]*28 )[:capacity-len(data)]
    ecc=[0]*parity
    for x in data:
        f=x^ecc[0]
        ecc=[a^mul(f,b) for a,b in zip(ecc[1:]+[0],poly[1:])]
    stream=iter(''.join(format(x,'08b') for x in data+ecc)+'0000000')
    m=[[None]*size for _ in range(size)]
    for i in range(size):m[6][i]=m[i][6]=i%2==0
    for x,y,n in [(3,3,4),(size-4,3,4),(3,size-4,4),(size-7,size-7,2)]:
        for yy in range(max(0,y-n),min(size,y+n+1)):
            for xx in range(max(0,x-n),min(size,x+n+1)):
                k=max(abs(x-xx),abs(y-yy))
                m[yy][xx]=k not in (2,4) if n==4 else k!=1
    for i in range(15):
        bit=(0x77c4>>i)&1
        if i<6:m[i][8]=bit
        elif i<8:m[i+1][8]=bit
        elif i==8:m[8][7]=bit
        else:m[8][14-i]=bit
        if i<8:m[8][size-1-i]=bit
        else:m[size-15+i][8]=bit
    m[size-8][8]=True
    for j,x in enumerate(list(range(size-1,7,-2))+[5,3,1]):
        for y in (range(size) if j%2 else range(size-1,-1,-1)):
            for xx in (x,x-1):
                if m[y][xx] is None:m[y][xx]=int(next(stream))^int((xx+y)%2==0)
    assert next(stream,None) is None
    path=''.join('M%d %dh1v1h-1z'%(x+4,y+4) for y,row in enumerate(m) for x,t in enumerate(row) if t)
    svg = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {size+8} {size+8}" '
           'shape-rendering="crispEdges"><rect width="100%" height="100%" fill="white"/>'
           f'<path fill="#123b35" d="{path}"/></svg>')
    return svg.encode()

# Optional offline recognition runs only on the host and uses preinstalled models.
speech_cmd=[]
speech_langs=[]
speech_lock=threading.BoundedSemaphore(1)
def detect_speech():
    global speech_cmd,speech_langs
    if sys.platform!='darwin' or int(platform.mac_ver()[0].split('.')[0])<26:return
    base=pathlib.Path('/Library/Developer/CommandLineTools/SDKs/MacOSX26.sdk')
    if not base.exists() and not pathlib.Path('/Applications/Xcode.app').exists():return
    swift=['/usr/bin/swift']+(['-sdk',str(base)] if base.exists() else [])
    cmd=swift+[str(BACKEND/'local-speech.swift')]
    try:
        result=subprocess.run(cmd+['check'],stdout=subprocess.PIPE,stderr=subprocess.DEVNULL,timeout=28,check=True)
        speech_cmd=cmd
        speech_langs=[v for v in result.stdout.decode().strip().split(',') if v in ('en','zh')]
    except (subprocess.SubprocessError,OSError):pass

class Host(ThreadingHTTPServer):
    daemon_threads=True
    def verify_request(self,request,addr):
        return ipaddress.ip_address(addr[0]) in self.network

class Guide(SimpleHTTPRequestHandler):
    def log_message(self,*args):pass
    def setup(self):
        super().setup()
        self.connection.settimeout(12)
    def end_headers(self):
        self.send_header('X-Content-Type-Options','nosniff')
        self.send_header('Cache-Control','no-store')
        self.send_header('Referrer-Policy','no-referrer')
        self.send_header('X-Frame-Options','DENY')
        geo='(self)' if self.path.partition('?')[0] in ('/','/index.html') else '()'
        self.send_header('Permissions-Policy',f'camera=(), geolocation={geo}, microphone=(self)')
        super().end_headers()
    def custom(self,kind,body,status=200):
        self.send_response(status)
        self.send_header('Content-Type',kind)
        self.send_header('Content-Length',str(len(body)))
        self.end_headers()
        if self.command!='HEAD':self.wfile.write(body)
    def local_console(self):
        return (self.server.public_base is None and self.server.server_address[0] == '127.0.0.1'
                and self.headers.get('Host') in ('127.0.0.1:' + str(self.server.server_port),
                                                'localhost:' + str(self.server.server_port)))

    def json_request(self):
        host = self.headers.get('Host', '')
        if self.server.public_base:
            origin = 'https://' + urllib.parse.urlsplit(self.server.public_base).netloc
            client = self.headers.get('X-Real-IP', self.client_address[0])
        else:
            valid = [self.server.server_address[0]]
            if self.local_console():
                valid.append('localhost')
            if host not in [name + ':' + str(self.server.server_port) for name in valid]:
                return self.custom('text/plain', b'Wrong host', 400)
            origin = 'http://' + host
            client = self.client_address[0]
        if self.headers.get('Origin') != origin:
            return self.custom('text/plain', b'Wrong origin', 403)
        length = self.headers.get('Content-Length', '')
        if (self.headers.get_content_type() != 'application/json' or
                self.headers.get('Transfer-Encoding') or not re.fullmatch('[0-9]{1,4}', length)
                or not 1 <= int(length) <= 2048):
            return self.custom('text/plain', b'Invalid body', 400)
        try:
            body = json.loads(self.rfile.read(int(length)))
            if self.path == '/route/record':
                result = self.record_route(body)
            else:
                result = self.server.agent.ask(body, client)
                # Only validated modes, actions and internal IDs. No IP or prompt.
                print('[问答] 方式={} 结果={} 史料={}'.format(
                    result['mode'], result.get('action') or '-',
                    ','.join(result.get('ids', [])) or '-'), flush=True)
        except (ValueError, RecursionError):
            return self.custom('text/plain', b'Invalid question', 400)
        except sqlite3.Error:
            return self.custom('text/plain', b'Database unavailable', 503)
        self.custom('application/json', json.dumps(result).encode())

    def record_route(self, body):
        if not isinstance(body, dict) or set(body) != {"stops", "lang"}:
            raise ValueError("Invalid route")
        stops, lang = body["stops"], body["lang"]
        if (not isinstance(stops, list) or not 2 <= len(stops) <= 4
                or any(not isinstance(i, str) or i == "street" or i not in self.server.agent.names for i in stops)
                or len(set(stops)) != len(stops) or lang not in ("zh", "en")):
            raise ValueError("Invalid route")
        self.server.agent.store.save_route(stops, lang)
        print('[路线] SQLite 已写入', lang, ' → '.join(stops), flush=True)
        return {"saved": True}

    def do_POST(self):
        if self.path in ('/agent/ask', '/route/record'):
            return self.json_request()
        if self.server.public_base:
            return self.custom('text/plain', b'Not found', 404)
        host=self.headers.get('Host','')
        ok=(self.server.server_address[0]=='127.0.0.1' and
            host in ['127.0.0.1:'+str(self.server.server_port),'localhost:'+str(self.server.server_port)]
            and self.headers.get('Origin')=='http://'+host)
        lang=self.path.rsplit('/',1)[-1]
        if not ok or lang not in speech_langs or self.path!='/dictate/'+lang:
            return self.custom('text/plain',b'Not found',404)
        if self.headers.get('Content-Type')!='application/octet-stream' or self.headers.get('Transfer-Encoding'):
            return self.custom('text/plain',b'PCM only',415)
        n=self.headers.get('Content-Length','')
        if not re.fullmatch(r'[0-9]{1,6}',n) or not 6400<=int(n)<=576000 or int(n)%2:
            return self.custom('text/plain',b'Invalid length',413)
        if not speech_lock.acquire(False):return self.custom('text/plain',b'Busy',429)
        try:
            body=self.rfile.read(int(n))
            if len(body)!=int(n):return self.custom('text/plain',b'Incomplete',400)
            try:
                result=subprocess.run(speech_cmd+[lang],input=body,stdout=subprocess.PIPE,stderr=subprocess.DEVNULL,timeout=18,check=True)
                words=result.stdout.decode('utf-8').strip()[:180]
            except (subprocess.SubprocessError,OSError,ValueError):return self.custom('text/plain',b'Unavailable',503)
            return self.custom('application/json',json.dumps({'text':words}).encode())
        finally:speech_lock.release()
    def do_GET(self):
        path=urllib.parse.unquote(self.path.split('?')[0])
        if self.headers.get('Host','').split(':')[0] not in (self.server.server_address[0],'localhost','127.0.0.1'):
            return self.custom('text/plain',b'Wrong host',400)
        if path in ('/console', '/console.json') and self.local_console():
            if path == '/console.json':
                return self.custom('application/json', json.dumps(dict(self.server.agent.snapshot(), version=VERSION)).encode())
            return self.custom('text/html; charset=utf-8', (BACKEND / 'console.html').read_bytes())
        if path=='/about.json':
            return self.custom('application/json',json.dumps({'urls':self.server.urls,'speech':speech_langs if self.server.server_address[0]=='127.0.0.1' else [],'build':BUILD,'agent':self.server.agent.configured()}).encode())
        if path=='/phone.svg' and self.server.urls:
            # Two characters preserve the language and stop within the QR size limit.
            token=self.path.partition('?')[2]
            if not token:return self.custom('image/svg+xml',qr(self.server.urls[0]))
            opt=re.fullmatch(r'([ez][0-9]{1,4}|)-([0-9]{1,3})',token)
            if not opt or int(opt[2])>=len(self.server.urls):
                return self.custom('text/plain',b'Unknown stop',404)
            return self.custom('image/svg+xml',qr(self.server.urls[int(opt[2])]+(('?'+opt[1]) if opt[1] else '')))
        name='index.html' if path=='/' else path[1:]
        if not path.startswith('/') or not (name in ASSETS or re.fullmatch(r'audio/[a-z0-9_-]{1,48}\.mp3',name)):
            return self.custom('text/plain',b'Not found',404)
        file=ROOT/name
        if not file.is_file() or file.is_symlink() or ROOT not in file.resolve().parents:
            return self.custom('text/plain',b'Not found',404)
        if not name.endswith('.mp3'):
            self.path='/'+urllib.parse.quote(name)
            return super().do_HEAD() if self.command=='HEAD' else super().do_GET()
        total=file.stat().st_size
        a,z=0,total-1
        span=self.headers.get('Range','')
        if span:
            parts=re.fullmatch(r'bytes=(\d{0,12})-(\d{0,12})',span)
            if not parts or not any(parts.groups()):return self.custom('text/plain',b'Range',416)
            if parts[1]:
                a=int(parts[1])
                if parts[2]:z=min(z,int(parts[2]))
            else:a=max(0,total-int(parts[2]))
            if a>z:return self.custom('text/plain',b'Range',416)
        self.send_response(206 if span else 200)
        self.send_header('Content-Type','audio/mpeg')
        self.send_header('Accept-Ranges','bytes')
        if span:self.send_header('Content-Range','bytes %s-%s/%s'%(a,z,total))
        self.send_header('Content-Length',str(z+1-a))
        self.end_headers()
        if self.command=='GET':
            with file.open('rb') as f:
                f.seek(a)
                self.wfile.write(f.read(z+1-a))
    do_HEAD=do_GET
def launch():
    parser=argparse.ArgumentParser()
    parser.add_argument('--no-open',action='store_true')
    parser.add_argument('--port',type=int,default=8723)
    parser.add_argument('--local',action='store_true')
    parser.add_argument('--public-base', choices=['https://saig.lantian.online/23/'])
    opts=parser.parse_args()
    if opts.public_base and not (opts.local and opts.no_open):
        parser.error('Public mode requires --local --no-open')
    store = GuideStore()
    agent = StoryAgent(store)
    print(f'江岸慢慢讲 v{VERSION} · SQLite {sqlite3.sqlite_version} 已连接 · route_plans / evidence_events', flush=True)
    if not 1024<=opts.port<=65535:parser.error('port range 1024–65535')
    nets=[] if opts.local else local_networks()
    hosts=[]
    for i in [ipaddress.ip_interface('127.0.0.1/8'),*nets]:
        try:h=Host((str(i.ip),opts.port),partial(Guide,directory=str(ROOT)))
        except OSError as exc:
            print('未能监听',i.ip,exc)
            if i.ip.is_loopback:sys.exit('端口已占用。如果服务已运行，请返回原窗口。也可用 --port 另选端口。')
            continue
        h.network=i.network
        hosts.append(h)
    urls=['http://%s:%d/'%h.server_address for h in hosts[1:]]
    if opts.public_base:
        urls = [opts.public_base]
    local='http://127.0.0.1:%d/'%opts.port
    print('游客导览', urls[0] if opts.public_base else local)
    if not opts.public_base:
        print('本机核验', local + 'console')
    if urls and not opts.public_base:
        print('同一局域网的手机用系统浏览器打开', *urls)
    print('只分享导览。保持窗口开启，按 Control+C 停止。切换网络后请重启。',flush=True)
    if not opts.public_base:
        threading.Thread(target=detect_speech,daemon=True).start()
    for h in hosts:
        h.agent = agent
        h.public_base = opts.public_base
        h.urls=urls if h is hosts[0] else ['http://%s:%d/'%h.server_address]
        threading.Thread(target=h.serve_forever,daemon=True).start()
    if not opts.no_open:webbrowser.open(local)
    try:threading.Event().wait()
    except KeyboardInterrupt:pass
    finally:
        for h in hosts:h.shutdown();h.server_close()
if __name__=='__main__':launch()
