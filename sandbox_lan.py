"""Sandbox LAN transport — Python 3.10+, stdlib only. Trusted private LAN, never port-forward."""
import argparse, copy, hashlib, hmac, ipaddress, json, mimetypes, os, re, secrets, socket, threading, time
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit, unquote, parse_qs, quote
from urllib.request import urlopen
ROOT=Path(__file__).resolve().parent
MAX_BODY=20*1024*1024
MAX_STATE=64*1024*1024
MAX_GIS=16*1024*1024
KEY=re.compile(r"^[A-Za-z0-9_.:-]{1,128}$")
BAD={"__proto__","constructor","prototype"}
def stamp(): return int(time.time()*1000)
def parts(path):
    if not isinstance(path,str) or len(path)>1024: raise ValueError("Invalid path")
    p=path.split("/") if path else []
    if len(p)>12 or any(not KEY.fullmatch(k) or k in BAD for k in p): raise ValueError("Invalid path")
    return p
def get(tree,p):
    for k in p:
        if not isinstance(tree,dict): return None
        tree=tree.get(k)
    return tree
def put(tree,p,value):
    if not p: raise ValueError("Root replacement prohibited")
    cur=tree
    for k in p[:-1]:
        if not isinstance(cur.get(k),dict): cur[k]={}
        cur=cur[k]
    if value is None: cur.pop(p[-1],None)
    else: cur[p[-1]]=value
def cow(tree,p,value):
    if not p: raise ValueError("Root replacement prohibited")
    out=dict(tree);cur=out
    for k in p[:-1]:
        old=cur.get(k);cur[k]=dict(old) if isinstance(old,dict) else {};cur=cur[k]
    if value is None:cur.pop(p[-1],None)
    else:cur[p[-1]]=value
    return out
def world_change(old,new,base,digest):
    if not isinstance(old,dict) or not isinstance(new,dict) or any(old.get(k)!=new.get(k) for k in ("epoch","phase","mapId","wire")):return {"hash":digest,"value":new}
    patch={}
    groups=("players","items","fxEvents")
    for k in old.keys()|new.keys():
        if k not in groups and old.get(k)!=new.get(k):patch[k]=new.get(k)
    for k in groups:
        a=old.get(k) or {};b=new.get(k) or {}
        for id in a.keys()|b.keys():
            if a.get(id)!=b.get(id):patch[k+"/"+id]=b.get(id)
    return {"hash":digest,"base":base,"patch":patch} if len(encoded(patch))<len(encoded(new)) else {"hash":digest,"value":new}
def resolve(v,now):
    if isinstance(v,dict):
        if v=={".sv":"timestamp"}: return now
        return {k:resolve(x,now) for k,x in v.items()}
    if isinstance(v,list): return [resolve(x,now) for x in v]
    return v
def encoded(v): return json.dumps(v,separators=(",",":"),ensure_ascii=False,allow_nan=False).encode("utf-8")
class Denied(Exception): pass
class State:
    def __init__(self,code):
        self.code=code; self.lock=threading.RLock(); self.tree={}; self.sessions={}; self.gis={}; self.last_sweep=0; self.size=2; self.revision=0
    def login(self,code):
        if not isinstance(code,str) or len(code)!=len(self.code) or not hmac.compare_digest(code,self.code): raise Denied("Incorrect LAN access code")
        with self.lock:
            self.sweep()
            if len(self.sessions)>=24: raise Denied("LAN session limit reached")
            token=secrets.token_hex(32); uid="lan_"+secrets.token_hex(12)
            self.sessions[token]={"uid":uid,"last":time.monotonic(),"cleanup":[],"seen":{}}
            return {"token":token,"uid":uid,"now":stamp()}
    def auth(self,token):
        s=self.sessions.get(token)
        if not s: raise Denied("LAN session expired; exit and reconnect")
        s["last"]=time.monotonic();return s
    def host(self,uid,r): return get(self.tree,["lobbies",r,"host"])==uid
    def member(self,uid,r): return get(self.tree,["lobbies",r,"members",uid]) is not None
    def allowed(self,uid,p,v):
        if not p: return False
        k=p[0]; r=p[1] if len(p)>1 else ""
        if k in ("profiles","presence","seats"): return r==uid
        if k=="admins" or k in ("settings","maps"): return False
        if k=="lobbies" and r:
            if self.host(uid,r): return not (len(p)==3 and p[2]=="host" and v!=uid) and not (len(p)==2 and v is not None and (not isinstance(v,dict) or v.get("host")!=uid))
            if len(p)==2 and isinstance(v,dict) and get(self.tree,p) is None: return v.get("host")==uid and set(v.get("members",{}))=={uid} and v.get("phase")=="waiting"
            return len(p)==5 and p[2:]==["members",uid,"ready"] and self.member(uid,r) and isinstance(v,bool) and get(self.tree,["lobbies",r,"phase"])=="waiting"
        if k=="matches" and r: return self.host(uid,r)
        if k in ("inputs","requests","ready") and r and len(p)>=3:
            if self.host(uid,r): return k=="requests" or p[2]==uid
            if p[2]!=uid: return False
            if k=="requests": return v is None or isinstance(v,dict) and (v.get("kind")=="join" and get(self.tree,["lobbies",r,"phase"])=="waiting" or self.member(uid,r))
            return v is None or self.member(uid,r)
        if k=="messages" and len(p)==3: return self.member(uid,r) and isinstance(v,dict) and v.get("uid")==uid and len(str(v.get("text","")))<=180
        if k=="lobbyChat" and len(p)==2: return isinstance(v,dict) and v.get("uid")==uid and len(str(v.get("text","")))<=180
        if k=="invites" and len(p)==3: return (r==uid and v is None) or (self.member(uid,p[2]) and isinstance(v,dict) and v.get("from")==uid)
        if k=="results" and len(p)==2: return isinstance(v,dict) and self.host(uid,str(v.get("room","")))
        return False
    def read(self,path,limit=None):
        p=parts(path)
        if not p: raise Denied("Root read disabled")
        if p[0]==".info": return True if p==[".info","connected"] else 0
        v=get(self.tree,p)
        if type(limit) is int and 0<limit<=100 and isinstance(v,dict): v=dict(sorted(v.items())[-limit:])
        return v
    def disconnect(self,token):
        s=self.sessions.pop(token,None)
        if not s:return
        uid=s["uid"]
        for p in s["cleanup"]: put(self.tree,p,None)
        for k in ("presence","seats","profiles","invites"): put(self.tree,[k,uid],None)
        for r,m in list((self.tree.get("lobbies") or {}).items()):
            if m.get("host")==uid:
                for k in ("lobbies","matches","requests","ready","inputs","messages"): put(self.tree,[k,r],None)
            else:
                for k in ("inputs","ready","requests"): put(self.tree,[k,r,uid],None)
                put(self.tree,["lobbies",r,"members",uid],None)
        # Host runtime observes membership changes and removes departed actors.
    def sweep(self):
        now=time.monotonic()
        if now-self.last_sweep<1:return
        self.last_sweep=now
        for token,s in list(self.sessions.items()):
            if now-s["last"]>35:self.disconnect(token)
        for r,m in list((self.tree.get("lobbies") or {}).items()):
            if m.get("phase")=="closed":
                for k in ("lobbies","matches","requests","ready","inputs","messages"):put(self.tree,[k,r],None)
        for k in ("lobbyChat","results"):
            rows=self.tree.get(k)
            if isinstance(rows,dict):
                for id in sorted(rows)[:-100]:rows.pop(id,None)
        for rows in (self.tree.get("messages") or {}).values():
            if isinstance(rows,dict):
                for id in sorted(rows)[:-100]:rows.pop(id,None)
        self.size=len(encoded(self.tree))
    def rpc(self,token,q):
        with self.lock:
            self.sweep();s=self.auth(token);uid=s["uid"];op=q.get("op")
            if op=="disconnect":self.disconnect(token);return {"ok":True}
            if op=="get":return {"value":self.read(q.get("path"),q.get("limit"))}
            if op=="poll":
                subs=q.get("subs")
                if not isinstance(subs,list) or len(subs)>64:raise ValueError("Subscription limit")
                changes=[];seen={}
                for sub in subs:
                    path=sub["path"];sid=sub["id"]
                    if type(sid) is not int:raise ValueError("Invalid subscription")
                    v=self.read(path,sub.get("limit"));prev=s["seen"].get(sid)
                    fast=sub.get("delta") is True and re.fullmatch(r"matches/[^/]+/world",path)
                    if fast:
                        if prev and prev[0]==path and prev[2] is v:digest=prev[1]
                        else:self.revision+=1;digest="d"+str(self.revision)
                        seen[sid]=(path,digest,v)
                        if digest!=sub.get("hash"):
                            change=world_change(prev[2],v,prev[1],digest) if prev and prev[0]==path and prev[1]==sub.get("hash") else {"hash":digest,"value":v}
                            changes.append({"id":sid,**change})
                    else:
                        digest=hashlib.sha256(encoded(v)).hexdigest()
                        if digest!=sub.get("hash"):changes.append({"id":sid,"hash":digest,"value":v})
                s["seen"]=seen
                return {"changes":changes,"now":stamp()}
            if op=="onDisconnect":
                p=parts(q.get("path")); 
                if not self.allowed(uid,p,None):raise Denied("Cleanup denied")
                if p not in s["cleanup"] and len(s["cleanup"])<32:s["cleanup"].append(p)
                return {"ok":True}
            p=parts(q.get("path"));v=q.get("value")
            if op=="cas" and get(self.tree,p)!=q.get("expected"):return {"committed":False,"value":get(self.tree,p)}
            if op not in ("set","update","cas"):raise ValueError("Unknown operation")
            if op=="update":
                if not isinstance(v,dict) or len(v)>1024:raise ValueError("Invalid update")
                writes=[(p+parts(k),x) for k,x in v.items()]
            else:writes=[(p,v)]
            if any(not self.allowed(uid,path,x) for path,x in writes):raise Denied("LAN write denied")
            # Atomic update: validate all paths against prior tree, then commit together.
            nxt=self.tree;size=self.size
            for path,x in writes:
                old=get(nxt,path);value=resolve(x,stamp())
                size+=len(encoded(value))-(len(encoded(old)) if old is not None else 0)+sum(len(k.encode()) for k in path)+len(path)*8+16
                nxt=cow(nxt,path,value)
            if size>MAX_STATE:
                size=len(encoded(nxt))
                if size>MAX_STATE:raise ValueError("LAN state limit exceeded")
            self.tree=nxt;self.size=size
            return {"committed":True,"value":get(self.tree,p) if op=="cas" else None}
    def share(self,token,digest,raw):
        with self.lock:
            self.auth(token)
            if len(raw)>MAX_GIS or hashlib.sha256(raw).hexdigest()!=digest:raise ValueError("GIS hash or size invalid")
            if digest not in self.gis and sum(map(len,self.gis.values()))+len(raw)>MAX_STATE:raise ValueError("LAN GIS cache full")
            self.gis[digest]=raw
class Handler(SimpleHTTPRequestHandler):
    protocol_version="HTTP/1.0"
    def __init__(self,*args,**kw):super().__init__(*args,directory=str(ROOT),**kw)
    def log_message(self,*args):pass
    def reply(self,status,value,ctype="application/json"):
        raw=value if isinstance(value,bytes) else encoded(value)
        self.send_response(status);self.send_header("Content-Type",ctype);self.send_header("Content-Length",str(len(raw)));self.send_header("Cache-Control","no-store");self.send_header("X-Content-Type-Options","nosniff");self.end_headers()
        try:self.wfile.write(raw)
        except (BrokenPipeError,ConnectionResetError):pass
    def private(self):
        ip=ipaddress.ip_address(self.client_address[0]);return ip.is_loopback or ip.is_private or ip.is_link_local
    def token(self):return self.headers.get("Authorization","").removeprefix("Bearer ")
    def body(self):
        n=int(self.headers.get("Content-Length","0"))
        if not 0<n<=MAX_BODY:raise ValueError("Request too large or empty")
        return self.rfile.read(n)
    def do_POST(self):
        try:
            if not self.private():raise Denied("Private LAN only")
            origin=self.headers.get("Origin")
            if origin and origin!="http://"+self.headers.get("Host",""):raise Denied("Same-origin only")
            p=urlsplit(self.path).path
            if p=="/lan-api/login":out=self.server.state.login(json.loads(self.body()).get("code"))
            elif p=="/lan-api/rpc":out=self.server.state.rpc(self.token(),json.loads(self.body()))
            elif p=="/lan-api/hash":
                raw=self.body()
                if len(raw)>MAX_GIS:raise ValueError("Hash size limit")
                out={"hash":hashlib.sha256(raw).hexdigest()}
            elif re.fullmatch(r"/lan-api/gis/[a-f0-9]{64}",p):
                self.server.state.share(self.token(),p.rsplit("/",1)[1],self.body());out={"ok":True}
            else:return self.reply(404,{"error":"Not found"})
            self.reply(200,out)
        except Denied as e:self.reply(403,{"error":str(e)})
        except (ValueError,TypeError,KeyError,AttributeError) as e:self.reply(400,{"error":str(e)})
        except Exception:self.reply(500,{"error":"LAN server error"})
    def do_GET(self):
        p=unquote(urlsplit(self.path).path)
        if not self.private():return self.reply(403,{"error":"Private LAN only"})
        if p=="/lan-api/status":return self.reply(200,{"service":"sandbox-lan","version":1})
        if re.fullmatch(r"/lan-api/gis/[a-f0-9]{64}",p):
            with self.server.state.lock:raw=self.server.state.gis.get(p.rsplit("/",1)[1])
            return self.reply(200,raw) if raw is not None else self.reply(404,{"error":"GIS dataset unavailable"})
        # Restrict static serving to game files; no source-control, credentials or directory listings.
        rel=p.lstrip("/") or "index.html";target=(ROOT/rel).resolve()
        allowed=rel in ("index.html","playground.js","asset-inventory.json") or rel.startswith(("arena/","assets/","gis-data/","maps/"))
        if not allowed or ROOT not in target.parents or any(x.startswith(".") for x in Path(rel).parts):return self.send_error(404)
        if rel=="index.html":
            raw=target.read_text(encoding="utf-8").replace("https://cdn.jsdelivr.net/npm/three@0.180.0/","/lan-vendor/three/")
            return self.reply(200,raw.encode(),"text/html; charset=utf-8")
        if rel.startswith("assets/"):
            sha=parse_qs(urlsplit(self.path).query).get("rb",[""])[0]
            if sha and re.fullmatch(r"[a-f0-9]{40}",sha):
                def blobhash(data):return hashlib.sha1(("blob "+str(len(data))+"\0").encode()+data).hexdigest()
                if target.is_file() and blobhash(target.read_bytes())==sha:return super().do_GET()
                try:
                    data=self.cached_remote("asset-"+sha,"https://raw.githubusercontent.com/mawasetiawan/palyground-sandbox/main/"+quote(rel,safe="/"),64*1024*1024)
                    if blobhash(data)!=sha:raise ValueError("Asset revision mismatch")
                    return self.reply(200,data,mimetypes.guess_type(rel)[0] or "application/octet-stream")
                except Exception:return self.send_error(503,"Asset revision not available; sync repository")
            if not target.is_file():
                try:return self.reply(200,self.cached_remote("asset-"+hashlib.sha256(rel.encode()).hexdigest(),"https://raw.githubusercontent.com/mawasetiawan/palyground-sandbox/main/"+quote(rel,safe="/"),64*1024*1024),mimetypes.guess_type(rel)[0] or "application/octet-stream")
                except Exception:return self.send_error(404)
        if not target.is_file():return self.send_error(404)
        return super().do_GET()
    def cached_remote(self,key,url,limit):
        cache=self.server.cache/key
        if cache.is_file():return cache.read_bytes()
        with urlopen(url,timeout=15) as r:raw=r.read(limit+1)
        if len(raw)>limit:raise ValueError("File too large")
        tmp=cache.with_name(cache.name+"."+secrets.token_hex(4));tmp.write_bytes(raw);os.replace(tmp,cache);return raw
    def list_directory(self,path):return self.send_error(404)
    def end_headers(self):
        super().end_headers()
class Server(ThreadingHTTPServer):
    daemon_threads=True
    allow_reuse_address=True
# The index uses same-origin pinned Three.js dependencies. Lazy cache requires internet once.
_original_get=Handler.do_GET
def serve(self):
    p=unquote(urlsplit(self.path).path)
    if p.startswith("/lan-vendor/three/"):
        rel=p[len("/lan-vendor/three/"):]
        if not self.private() or not re.fullmatch(r"(?:build|examples/jsm)/[A-Za-z0-9_./-]+\.js",rel) or ".." in rel.split("/"):return self.send_error(404)
        try:return self.reply(200,self.cached_remote("three-"+hashlib.sha256(rel.encode()).hexdigest(),"https://cdn.jsdelivr.net/npm/three@0.180.0/"+rel,8*1024*1024),"text/javascript; charset=utf-8")
        except Exception:return self.send_error(503,"Three.js cache missing; internet required on first use")
    return _original_get(self)
Handler.do_GET=serve
def main():
    parser=argparse.ArgumentParser();parser.add_argument("--port",type=int,default=8090);parser.add_argument("--bind",default="0.0.0.0");args=parser.parse_args()
    code=secrets.token_hex(3).upper();server=Server((args.bind,args.port),Handler);server.state=State(code);server.cache=Path.home()/".playground-sandbox-lan"/"cache";server.cache.mkdir(parents=True,exist_ok=True)
    print("Playground Sandbox LAN | code:",code,flush=True);print("Host: http://localhost:"+str(args.port),flush=True)
    try:
        with socket.socket(socket.AF_INET,socket.SOCK_DGRAM) as s:s.connect(("192.0.2.1",9));print("Other players: http://"+s.getsockname()[0]+":"+str(args.port),flush=True)
    except OSError:print("Other players: http://<IPv4 from ipconfig>:"+str(args.port),flush=True)
    print("Trusted LAN only; allow private firewall access; never port-forward. Ctrl+C to stop.",flush=True)
    try:server.serve_forever()
    except KeyboardInterrupt:pass
    finally:server.server_close()
if __name__=="__main__":main()
