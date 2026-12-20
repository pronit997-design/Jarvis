#!/usr/bin/env python3
"""Ultron engine: multi-provider AI with configured-provider failover."""
import json, os, secrets, subprocess, threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.request import Request, urlopen

TOKEN=os.getenv("ULTRON_TOKEN","")
PROVIDER=os.getenv("ULTRON_PROVIDER","anthropic").lower()
DEFAULT_MODELS={"anthropic":"claude-sonnet-4-5","openai":"gpt-4.1-mini","gemini":"gemini-2.5-flash","openrouter":"openai/gpt-4.1-mini","local":"local-model"}
MODEL=os.getenv("ULTRON_MODEL",DEFAULT_MODELS.get(PROVIDER,"local-model"))
LOCAL_URL=os.getenv("ULTRON_LOCAL_URL","http://127.0.0.1:8080/v1/chat/completions")
PROVIDER_ORDER=[p.strip().lower() for p in os.getenv("ULTRON_PROVIDER_ORDER","anthropic,openai,gemini,openrouter,local").split(",") if p.strip() and p.strip().lower() in DEFAULT_MODELS]
if PROVIDER not in DEFAULT_MODELS: raise RuntimeError("ULTRON_PROVIDER must be anthropic, openai, gemini, openrouter, or local")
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
    req=Request(url,data=json.dumps(body).encode(),headers={**(headers or {}),"Content-Type":"application/json"},method="POST")
    with urlopen(req,timeout=60) as response: return json.loads(response.read())

def call_provider(provider,prompt):
    model=os.getenv("ULTRON_MODEL_"+provider.upper(),MODEL if provider==PROVIDER else DEFAULT_MODELS.get(provider,""))
    messages=[{"role":"system","content":SYSTEM},{"role":"user","content":prompt}]
    if provider=="anthropic":
        key=os.getenv("ANTHROPIC_API_KEY","")
        if not key: raise RuntimeError("ANTHROPIC_API_KEY not configured")
        data=post_json("https://api.anthropic.com/v1/messages",{"model":model,"max_tokens":2048,"system":SYSTEM,"messages":[{"role":"user","content":prompt}]},{"x-api-key":key,"anthropic-version":"2023-06-01"})
        return "".join(x.get("text","") for x in data.get("content",[]) if x.get("type")=="text")
    if provider in ("openai","openrouter","local"):
        if provider=="openai":
            key=os.getenv("OPENAI_API_KEY","")
            if not key: raise RuntimeError("OPENAI_API_KEY not configured")
            url="https://api.openai.com/v1/chat/completions"; headers={"Authorization":"Bearer "+key}
        elif provider=="openrouter":
            key=os.getenv("OPENROUTER_API_KEY","")
            if not key: raise RuntimeError("OPENROUTER_API_KEY not configured")
            url="https://openrouter.ai/api/v1/chat/completions"; headers={"Authorization":"Bearer "+key}
        else: url=LOCAL_URL; headers={}
        data=post_json(url,{"model":model,"messages":messages},headers)
        return data["choices"][0]["message"]["content"]
    if provider=="gemini":
        key=os.getenv("GEMINI_API_KEY","")
        if not key: raise RuntimeError("GEMINI_API_KEY not configured")
        data=post_json(f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={key}",{"system_instruction":{"parts":[{"text":SYSTEM}]},"contents":[{"role":"user","parts":[{"text":prompt}]}]})
        return "".join(p.get("text","") for p in data["candidates"][0]["content"]["parts"])
    raise RuntimeError("Unsupported provider: "+provider)

def ask(prompt):
    order=[PROVIDER]+[p for p in PROVIDER_ORDER if p!=PROVIDER]
    failures=[]
    for provider in order:
        try:
            answer=call_provider(provider,prompt)
            if answer and answer.strip(): return answer
            raise RuntimeError("Provider returned an empty response")
        except Exception as exc:
            failures.append(provider+": "+str(exc)[:180])
    raise RuntimeError("All configured AI providers failed. "+" | ".join(failures))

class API(BaseHTTPRequestHandler):
    def log_message(self,*a): pass
    def reply(self,status,data):
        b=json.dumps(data).encode(); self.send_response(status); self.send_header("Content-Type","application/json")
        origin=self.headers.get("Origin",""); allowed={"https://pronit997-design.github.io","https://localhost","capacitor://localhost"}
        if origin in allowed: self.send_header("Access-Control-Allow-Origin",origin)
        self.send_header("Vary","Origin"); self.send_header("Access-Control-Allow-Headers","Content-Type, X-Jarvis-Token")
        self.send_header("Access-Control-Allow-Methods","GET, POST, OPTIONS"); self.send_header("Cache-Control","no-store")
        self.end_headers(); self.wfile.write(b)
    def do_OPTIONS(self): self.reply(200,{"ok":True})
    def auth(self): return bool(TOKEN) and secrets.compare_digest(self.headers.get("X-Jarvis-Token",""),TOKEN)
    def do_GET(self):
        if self.path!="/v1/status": return self.reply(404,{"ok":False,"error":"Not found"})
        if not self.auth(): return self.reply(401,{"ok":False,"error":"Unauthorized"})
        self.reply(200,{"ok":True,"engine":"Ultron","version":"0.4.0","provider":PROVIDER,"failover_order":[PROVIDER]+[p for p in PROVIDER_ORDER if p!=PROVIDER]})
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
                x=android(["termux-speech-to-text"],60); return self.reply(200,{"ok":x["ok"],"text":x.get("output",""),"error":x.get("error")})
            if self.path=="/v1/speak":
                q=str(d.get("text","")).strip()
                if not q or len(q)>1800: return self.reply(400,{"ok":False,"error":"Text must be 1–1800 characters"})
                rate=max(.7,min(1.2,float(d.get("rate",.88)))); pitch=max(.7,min(1.3,float(d.get("pitch",.92))))
                return self.reply(200,android(["termux-tts-speak","-r",str(rate),"-p",str(pitch),q],35))
            if self.path=="/v1/notify":
                return self.reply(200,android(["termux-notification","--title",str(d.get("title","Jarvis"))[:80],"--content",str(d.get("text",""))[:500]]))
            if self.path=="/v1/remind":
                title=str(d.get("title","Jarvis reminder")).strip()[:80]; message=str(d.get("text","")).strip()[:500]; delay=int(d.get("delay_seconds",0))
                if not message or delay<1 or delay>2592000: return self.reply(400,{"ok":False,"error":"Reminder needs text and a delay between 1 second and 30 days"})
                timer=threading.Timer(delay,android,args=(["termux-notification","--title",title,"--content",message],)); timer.daemon=True; timer.start()
                return self.reply(200,{"ok":True,"scheduled_in_seconds":delay})
            if self.path=="/v1/open":
                target=str(d.get("url","")).strip()
                if not target.startswith(("https://","http://")) or len(target)>2000: return self.reply(400,{"ok":False,"error":"Only valid HTTP or HTTPS URLs can be opened"})
                return self.reply(200,android(["termux-open",target],20))
            return self.reply(404,{"ok":False,"error":"Not found"})
        except Exception as e: return self.reply(502,{"ok":False,"error":str(e)[:400]})

if __name__=="__main__":
    if len(TOKEN)<24: raise SystemExit("Set ULTRON_TOKEN to a private random value of at least 24 characters")
    print("Ultron listening on 127.0.0.1:8765")
    ThreadingHTTPServer(("127.0.0.1",8765),API).serve_forever()
