#!/usr/bin/env python3
"""Ultron engine: private loopback bridge for Android Termux + multi-provider AI."""
import json, os, secrets, subprocess, threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.request import Request, urlopen

TOKEN=os.getenv("ULTRON_TOKEN","")
PROVIDER=os.getenv("ULTRON_PROVIDER","local").lower()
MODEL=os.getenv("ULTRON_MODEL","local-model")
LOCAL_URL=os.getenv("ULTRON_LOCAL_URL","http://127.0.0.1:8080/v1/chat/completions")
SYSTEM=("You are Jarvis, a calm, precise, courteous personal assistant. "
       "Speak naturally and concisely with a composed, lightly witty tone. "
       "Never claim an action succeeded unless a tool confirms it. "
       "Ask before sending, deleting, spending, or making commitments.")

def android(args, timeout=30):
    try:
        p=subprocess.run(args,capture_output=True,text=True,timeout=timeout)
        return {"ok":p.returncode==0,"output":p.stdout.strip(),"error":p.stderr.strip()[:400]}
    except Exception as e: return {"ok":False,"error":str(e)[:400]}

def post_json(url, body, headers=None):
    req=Request(url,data=json.dumps(body).encode(),
                headers={**(headers or {}),"Content-Type":"application/json"},method="POST")
    with urlopen(req,timeout=60) as response:
        return json.loads(response.read())

def ask(prompt):
    messages=[{"role":"system","content":SYSTEM},{"role":"user","content":prompt}]
    if PROVIDER=="anthropic":
        key=os.getenv("ANTHROPIC_API_KEY","")
        if not key: raise RuntimeError("ANTHROPIC_API_KEY is missing; add it privately to the Ultron bridge environment")
        data=post_json("https://api.anthropic.com/v1/messages",
            {"model":MODEL,"max_tokens":2048,"system":SYSTEM,
             "messages":[{"role":"user","content":prompt}]},
            {"x-api-key":key,"anthropic-version":"2023-06-01"})
        return "".join(x.get("text","") for x in data.get("content",[]) if x.get("type")=="text")
    if PROVIDER in ("openai","openrouter","local"):
        if PROVIDER=="openai":
            key=os.getenv("OPENAI_API_KEY","")
            if not key: raise RuntimeError("OPENAI_API_KEY is missing; add it privately to the Ultron bridge environment")
            url="https://api.openai.com/v1/chat/completions"
            headers={"Authorization":"Bearer "+key}
        elif PROVIDER=="openrouter":
            key=os.getenv("OPENROUTER_API_KEY","")
            if not key: raise RuntimeError("OPENROUTER_API_KEY is missing; add it privately to the Ultron bridge environment")
            url="https://openrouter.ai/api/v1/chat/completions"
            headers={"Authorization":"Bearer "+key}
        else:
            url=LOCAL_URL
            headers={}
        data=post_json(url,{"model":MODEL,"messages":messages},headers)
        return data["choices"][0]["message"]["content"]
    if PROVIDER=="gemini":
        key=os.getenv("GEMINI_API_KEY","")
        if not key: raise RuntimeError("GEMINI_API_KEY is missing; add it privately to the Ultron bridge environment")
        data=post_json(f"https://generativelanguage.googleapis.com/v1beta/models/{MODEL}:generateContent?key={key}",
            {"system_instruction":{"parts":[{"text":SYSTEM}]},
             "contents":[{"role":"user","parts":[{"text":prompt}]}]})
        return "".join(p.get("text","") for p in data["candidates"][0]["content"]["parts"])
    raise RuntimeError("Unsupported ULTRON_PROVIDER. Choose anthropic, openai, gemini, openrouter, or local.")

class API(BaseHTTPRequestHandler):
    def log_message(self,*a): pass
    def reply(self,status,data):
        b=json.dumps(data).encode(); self.send_response(status)
        self.send_header("Content-Type","application/json")
        origin=self.headers.get("Origin","")
        allowed={"https://pronit997-design.github.io","https://localhost","capacitor://localhost"}
        if origin in allowed: self.send_header("Access-Control-Allow-Origin",origin)
        self.send_header("Vary","Origin")
        self.send_header("Access-Control-Allow-Headers","Content-Type, X-Jarvis-Token")
        self.send_header("Access-Control-Allow-Methods","GET, POST, OPTIONS")
        self.send_header("Cache-Control","no-store"); self.end_headers(); self.wfile.write(b)
    def do_OPTIONS(self): self.reply(200,{"ok":True})
    def auth(self): return bool(TOKEN) and secrets.compare_digest(self.headers.get("X-Jarvis-Token",""),TOKEN)
    def do_GET(self):
        if self.path!="/v1/status": return self.reply(404,{"ok":False,"error":"Not found"})
        if not self.auth(): return self.reply(401,{"ok":False,"error":"Unauthorized"})
        self.reply(200,{"ok":True,"engine":"Ultron","version":"0.2.0","provider":PROVIDER,"model":MODEL})
    def do_POST(self):
        if not self.auth(): return self.reply(401,{"ok":False,"error":"Unauthorized"})
        try:
            n=int(self.headers.get("Content-Length","0"))
            if n>10000: return self.reply(413,{"ok":False,"error":"Payload too large"})
            d=json.loads(self.rfile.read(n) or b"{}")
            if self.path=="/v1/ask":
                q=str(d.get("text","")).strip()
                if not q or len(q)>4000: return self.reply(400,{"ok":False,"error":"Prompt must be 1–4000 characters"})
                return self.reply(200,{"ok":True,"reply":ask(q)})
            if self.path=="/v1/listen":
                x=android(["termux-speech-to-text"],60)
                return self.reply(200,{"ok":x["ok"],"text":x.get("output",""),"error":x.get("error")})
            if self.path=="/v1/speak":
                q=str(d.get("text","")).strip()
                if not q or len(q)>1800: return self.reply(400,{"ok":False,"error":"Text must be 1–1800 characters"})
                rate=max(.7,min(1.2,float(d.get("rate",.88))))
                pitch=max(.7,min(1.3,float(d.get("pitch",.92))))
                return self.reply(200,android(["termux-tts-speak","-r",str(rate),"-p",str(pitch),q],35))
            if self.path=="/v1/notify":
                return self.reply(200,android(["termux-notification","--title",str(d.get("title","Jarvis"))[:80],"--content",str(d.get("text",""))[:500]]))
            if self.path=="/v1/remind":
                title=str(d.get("title","Jarvis reminder")).strip()[:80]
                message=str(d.get("text","")).strip()[:500]
                delay=int(d.get("delay_seconds",0))
                if not message or delay<1 or delay>2592000:
                    return self.reply(400,{"ok":False,"error":"Reminder needs text and a delay between 1 second and 30 days"})
                timer=threading.Timer(delay,android,args=(["termux-notification","--title",title,"--content",message],))
                timer.daemon=True
                timer.start()
                return self.reply(200,{"ok":True,"scheduled_in_seconds":delay})
            if self.path=="/v1/open":
                target=str(d.get("url","")).strip()
                if not target.startswith(("https://","http://")) or len(target)>2000:
                    return self.reply(400,{"ok":False,"error":"Only valid HTTP or HTTPS URLs can be opened"})
                return self.reply(200,android(["termux-open",target],20))
            return self.reply(404,{"ok":False,"error":"Not found"})
        except Exception as e: return self.reply(502,{"ok":False,"error":str(e)[:400]})

if __name__=="__main__":
    if len(TOKEN)<24: raise SystemExit("Set ULTRON_TOKEN to a private random value of at least 24 characters")
    print("Ultron listening on 127.0.0.1:8765")
    ThreadingHTTPServer(("127.0.0.1",8765),API).serve_forever()
