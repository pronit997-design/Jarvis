(()=>{'use strict';
const $=id=>document.getElementById(id);
const KEY='jarvis-ultron-config-v1',MEM='jarvis-memory-v1',CHAT='jarvis-conversation-v1';
let config={url:'http://127.0.0.1:8765',token:''},history=[],recognition=null;
try{config={...config,...JSON.parse(localStorage.getItem(KEY)||'{}')};}catch(_){}
try{history=JSON.parse(localStorage.getItem(CHAT)||'[]').slice(-40);}catch(_){history=[];}
$('ultronUrl').value=config.url;$('ultronToken').value=config.token;
$('jarvisMemory').value=localStorage.getItem(MEM)||'';
const status=t=>$('jarvisStatus').textContent=t;
const setState=(t,ok)=>{const e=$('ultronState');e.textContent=t;e.classList.toggle('sent',!!ok);};
function render(){const box=$('jarvisChat');box.replaceChildren();if(!history.length){const p=document.createElement('p');p.className='intro';p.textContent='Your conversation is stored on this device.';box.append(p);}
 history.forEach(m=>{const b=document.createElement('div');b.className='chat-bubble '+(m.role==='user'?'user':'jarvis');const meta=document.createElement('div');meta.className='chat-meta';meta.textContent=m.role==='user'?'YOU':'JARVIS';const body=document.createElement('div');body.textContent=m.content;b.append(meta,body);box.append(b);});box.scrollTop=box.scrollHeight;}
function saveChat(){localStorage.setItem(CHAT,JSON.stringify(history.slice(-40)));render();}
function endpoint(path){return config.url.replace(/\/$/,'')+path;}
async function request(path,body){const opts={method:body?'POST':'GET',headers:{'X-Jarvis-Token':config.token}};if(body){opts.headers['Content-Type']='application/json';opts.body=JSON.stringify(body);}const res=await fetch(endpoint(path),opts);const data=await res.json();if(!res.ok||data.ok===false)throw Error(data.error||'Ultron request failed ('+res.status+')');return data;}
function readConfig(){const url=$('ultronUrl').value.trim().replace(/\/$/,'');const token=$('ultronToken').value.trim();if(!/^https?:\/\//i.test(url)||!token)throw Error('Enter a valid bridge address and private token.');return {url,token};}
$('saveUltron').onclick=()=>{try{config=readConfig();localStorage.setItem(KEY,JSON.stringify(config));status('Bridge settings saved on this device.');setState('Bridge configured · not tested',false);}catch(e){status(e.message);}};
$('testUltron').onclick=async()=>{try{config=readConfig();const d=await request('/v1/status');localStorage.setItem(KEY,JSON.stringify(config));setState('Ultron connected · '+d.provider,true);status('Bridge connection confirmed. Failover: '+(d.failover_order||[]).join(' then '));}catch(e){setState('Bridge unavailable',false);status(e.message+' On Android, 127.0.0.1 means this phone; a bridge running only on your Mac is not reachable at that address.');}};
$('jarvisMemory').onchange=()=>{localStorage.setItem(MEM,$('jarvisMemory').value);status('Memory saved on this device.');};
$('clearJarvisChat').onclick=()=>{if(!confirm('Clear the conversation saved on this device?'))return;history=[];saveChat();status('Conversation cleared.');};
$('jarvisOpenUrl').onsubmit=async e=>{e.preventDefault();if(!config.token){status('Connect Ultron before opening a URL on the phone.');return;}const url=$('jarvisUrl').value.trim();if(!/^https?:\/\//i.test(url)){status('Only HTTP or HTTPS links are allowed.');return;}try{const d=await request('/v1/open',{url});if(d.ok)status('URL handed to Android.');else throw Error(d.error||'Android could not open the URL.');}catch(err){status('Could not open URL: '+err.message);}};
$('jarvisReminder').onsubmit=async e=>{e.preventDefault();if(!config.token){status('Connect Ultron before scheduling a phone notification.');return;}const text=$('reminderText').value.trim(),minutes=Number($('reminderDelay').value);if(!text||!Number.isInteger(minutes)||minutes<1||minutes>43200){status('Enter reminder text and a delay from 1 minute to 30 days.');return;}try{const d=await request('/v1/remind',{title:'Jarvis reminder',text,delay_seconds:minutes*60});status('Reminder scheduled for '+minutes+' minute(s) from now.');}catch(err){status('Could not schedule reminder: '+err.message);}};
$('jarvisChatForm').onsubmit=async e=>{e.preventDefault();const prompt=$('jarvisPrompt').value.trim();if(!prompt)return;if(!config.token){status('Set your Ultron bridge token and test the connection first.');return;}
 $('jarvisPrompt').value='';history.push({role:'user',content:prompt});saveChat();$('jarvisChatForm').querySelector('button[type=submit]').disabled=true;setState('Thinking…',false);$('miniRonitFace').classList.add('mini-speaking');status('Sending to your local Ultron model…');
 try{const memory=$('jarvisMemory').value.trim();const context=(memory?'\n\nUser-approved memory:\n'+memory:'')+'\n\nRecent conversation:\n'+history.slice(-12,-1).map(x=>x.role+': '+x.content).join('\n');const d=await request('/v1/ask',{text:context+'\n\nUser: '+prompt});const answer=d.reply||'The model returned an empty response.';history.push({role:'assistant',content:answer});saveChat();setState('Ultron connected',true);status('Reply received from Ultron.');if($('jarvisAutoSpeak')?.checked)await speakText(answer);}
 catch(err){history.push({role:'assistant',content:'I could not reach Ultron: '+err.message+'\nCheck that the Termux server is running, the token matches, and Android permits the local connection.'});saveChat();setState('Bridge unavailable',false);status('No AI response was generated. '+err.message);}
 finally{$('jarvisChatForm').querySelector('button[type=submit]').disabled=false;$('miniRonitFace').classList.remove('mini-speaking');}};
$('jarvisStop').onclick=()=>{recognition?.abort();if('speechSynthesis'in window)speechSynthesis.cancel();status('Voice stopped.');};
$('jarvisMic').onclick=async()=>{if(config.token){try{status('Listening through Android speech service…');const d=await request('/v1/listen');if(!d.text)throw Error(d.error||'No speech was recognized.');$('jarvisPrompt').value=d.text;status('Speech captured. Tap Send to ask Jarvis.');return;}catch(err){status('Android speech bridge unavailable: '+err.message);}}const SR=window.SpeechRecognition||window.webkitSpeechRecognition;if(!SR){status('Speech recognition is unavailable here. Use the keyboard microphone or type.');return;}try{recognition=new SR();recognition.lang='en-IN';recognition.continuous=false;recognition.interimResults=false;recognition.onresult=e=>{const transcript=String(e.results?.[0]?.[0]?.transcript||'').trim();if(!transcript){status('I did not catch that. Tap the microphone and try again.');return;}$('jarvisPrompt').value=transcript;status('Heard: '+transcript+' · Sending to Jarvis…');$('jarvisChatForm').requestSubmit();};recognition.onerror=()=>status('Microphone unavailable or permission denied.');recognition.onend=()=>{recognition=null;};recognition.start();}catch(err){status(err.message);}};
const dbOpen=()=>new Promise((resolve,reject)=>{const q=indexedDB.open('JarvisPrivateMedia',1);q.onupgradeneeded=()=>q.result.createObjectStore('avatar');q.onsuccess=()=>resolve(q.result);q.onerror=()=>reject(q.error);});
async function avatarSave(blob){const db=await dbOpen();await new Promise((resolve,reject)=>{const tx=db.transaction('avatar','readwrite');tx.objectStore('avatar').put(blob,'mini-ronit');tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);});db.close();}
async function avatarLoad(){try{const db=await dbOpen();const blob=await new Promise((resolve,reject)=>{const q=db.transaction('avatar').objectStore('avatar').get('mini-ronit');q.onsuccess=()=>resolve(q.result);q.onerror=()=>reject(q.error);});db.close();if(blob){const img=$('miniRonitFace');const heroImg=$('heroMiniRonitFace');const url=URL.createObjectURL(blob);img.src=url;img.classList.remove('off');if(heroImg){heroImg.src=url;heroImg.classList.remove('off');}$('publicPet')?.classList.add('off');$('pet').style.backgroundImage='none';}}catch(_){}}
async function avatarGet(){const db=await dbOpen();const blob=await new Promise((resolve,reject)=>{const q=db.transaction('avatar').objectStore('avatar').get('mini-ronit');q.onsuccess=()=>resolve(q.result);q.onerror=()=>reject(q.error);});db.close();return blob||null;}
function fileData(blob){return new Promise((resolve,reject)=>{const f=new FileReader();f.onload=()=>resolve(f.result);f.onerror=()=>reject(f.error);f.readAsDataURL(blob);});}
$('exportJarvisBackup').onclick=async()=>{try{const avatar=await avatarGet();const data={format:'jarvis-private-backup-v1',createdAt:new Date().toISOString(),memory:$('jarvisMemory').value,history,avatar:avatar?await fileData(avatar):null};const url=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='jarvis-private-backup.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1500);status('Backup exported. Transfer this file privately to your other device.');}catch(err){status('Backup export failed: '+err.message);}};
$('importJarvisBackup').onchange=async e=>{const file=e.target.files?.[0];if(!file)return;try{if(file.size>15*1024*1024)throw Error('Backup is larger than 15 MB.');const data=JSON.parse(await file.text());if(data.format!=='jarvis-private-backup-v1'||!Array.isArray(data.history)||typeof data.memory!=='string')throw Error('This is not a supported Jarvis backup.');history=data.history.filter(x=>x&&['user','assistant'].includes(x.role)&&typeof x.content==='string').slice(-40);$('jarvisMemory').value=data.memory.slice(0,3000);localStorage.setItem(MEM,$('jarvisMemory').value);saveChat();if(typeof data.avatar==='string'&&data.avatar.startsWith('data:image/')){const blob=await (await fetch(data.avatar)).blob();if(blob.size<=8*1024*1024)await avatarSave(blob);await avatarLoad();}status('Backup imported on this device.');}catch(err){status('Backup import failed: '+err.message);}finally{e.target.value='';}};
$('miniPhoto').onchange=async e=>{const file=e.target.files?.[0];if(!file)return;if(!file.type.startsWith('image/')){status('Choose an image file.');return;}if(file.size>8*1024*1024){status('Choose an image smaller than 8 MB.');return;}try{await avatarSave(file);await avatarLoad();status('Mini Ronit photo saved privately on this device.');}catch(err){status('Could not save photo: '+err.message);}};
$('removeMiniPhoto').onclick=async()=>{try{const db=await dbOpen();await new Promise(resolve=>{const tx=db.transaction('avatar','readwrite');tx.objectStore('avatar').delete('mini-ronit');tx.oncomplete=resolve;});db.close();$('miniRonitFace').classList.add('off');$('miniRonitFace').removeAttribute('src');const heroImg=$('heroMiniRonitFace');if(heroImg){heroImg.classList.add('off');heroImg.removeAttribute('src');}$('pet').style.backgroundImage='';$('publicPet')?.classList.remove('off');status('Mini Ronit photo removed from this device.');}catch(e){status('Could not remove avatar.');}};
const VOICE_KEY='jarvis-voice-settings-v1';let voiceSettings={auto:true,voice:'',rate:.9};try{voiceSettings={...voiceSettings,...JSON.parse(localStorage.getItem(VOICE_KEY)||'{}')};}catch(_){}
function voiceStatus(t){const e=$('jarvisVoiceStatus');if(e)e.textContent=t;}
function saveVoiceSettings(){voiceSettings={auto:!!$('jarvisAutoSpeak')?.checked,voice:$('jarvisVoice')?.value||'',rate:Number($('jarvisRate')?.value||.88)};localStorage.setItem(VOICE_KEY,JSON.stringify(voiceSettings));}
function populateVoices(){const select=$('jarvisVoice');if(!select||!('speechSynthesis'in window))return;const previous=voiceSettings.voice||select.value;const voices=speechSynthesis.getVoices();const english=voices.filter(v=>/^en(-|_)/i.test(v.lang));const others=voices.filter(v=>!/^en(-|_)/i.test(v.lang));const preferred=english.filter(v=>/en-GB|en_GB/i.test(v.lang)&&/daniel|george|ryan|oliver|arthur|male/i.test(v.name));const ordered=[...preferred,...english.filter(v=>!preferred.includes(v)),...others];select.replaceChildren(new Option('Auto · best available voice',''));ordered.forEach(v=>select.add(new Option(v.name+' ('+v.lang+')',v.name)));const fallback=preferred[0]?.name||english.find(v=>/en-GB|en_GB/i.test(v.lang))?.name||'';select.value=[...select.options].some(o=>o.value===previous)?previous:fallback;voiceSettings.voice=select.value;}
async function speakText(text){if(window.Capacitor?.Plugins?.JarvisVoice){try{await window.Capacitor.Plugins.JarvisVoice.speak({text:String(text).slice(0,1800)});voiceStatus('Spoken with Android English voice.');return true;}catch(_){}}const clean=String(text||'').trim().slice(0,1800);if(!clean)return false;const rate=Number($('jarvisRate')?.value||voiceSettings.rate||.88);if(config.token && !('speechSynthesis' in window)){try{const d=await request('/v1/speak',{text:clean,rate,pitch:.82});if(d.ok){voiceStatus('Speaking through Android text-to-speech.');return true;}throw Error(d.error||'Android TTS failed');}catch(e){voiceStatus('Android TTS unavailable; trying browser voice. '+e.message);}}
 if(!('speechSynthesis'in window)||!('SpeechSynthesisUtterance'in window)){voiceStatus('No speech output engine is available on this device.');return false;}return new Promise(resolve=>{try{speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(clean);u.lang='en-GB';u.rate=rate;u.pitch=.9;const british=speechSynthesis.getVoices().filter(v=>/^en[-_]GB/i.test(v.lang));if(british.length)u.voice=british.find(v=>/Daniel|George|Ryan|Oliver|Arthur|Male/i.test(v.name))||british[0];const selected=$('jarvisVoice')?.value;if(selected){const v=speechSynthesis.getVoices().find(x=>x.name===selected);if(v)u.voice=v;}u.onend=()=>{voiceStatus('Speech finished.');resolve(true);};u.onerror=e=>{voiceStatus('Browser speech failed: '+(e.error||'unknown error'));resolve(false);};speechSynthesis.speak(u);voiceStatus('Speaking with browser voice: '+(u.voice?.name||'system default')+'.');}catch(e){voiceStatus('Speech failed: '+e.message);resolve(false);}});}
$('jarvisAutoSpeak').checked=voiceSettings.auto;$('jarvisRate').value=String(voiceSettings.rate);if('speechSynthesis'in window){populateVoices();speechSynthesis.onvoiceschanged=populateVoices;}
$('jarvisVoice').value=voiceSettings.voice;$('jarvisAutoSpeak').onchange=saveVoiceSettings;$('jarvisVoice').onchange=saveVoiceSettings;$('jarvisRate').oninput=saveVoiceSettings;
$('jarvisTestVoice').onclick=()=>speakText('Hello Ronit. Jarvis voice module is ready. How may I assist you?');
avatarLoad();render();if(config.token)setState('Bridge configured · not tested',false);
})();

// Native Gmail and interactive voice controls.
(()=>{
 const panel=document.getElementById('assistant'); if(!panel)return;
 const section=document.createElement('div');section.className='section';
 section.innerHTML='<h2>Gmail &amp; voice controls</h2><p class="intro">Connect Gmail on Android. Automatic replies require trusted sender addresses and Google consent.</p><label>Routine reply template<select id="jgTemplate"><option value="hr-general">HR general</option><option value="hr-follow-up">HR follow-up</option><option value="mini-ronit">Mini Ronit</option></select></label><label>Browse all HR templates<select id="jgLibrary"></select></label><textarea id="jgPreview" readonly aria-label="Template preview"></textarea><label>Trusted recruiter emails, comma separated<input id="jgSenders" placeholder="recruiter@example.com"></label><div class="actions flex"><button class="btn" id="jgConnect">Connect Gmail</button><button class="btn" id="jgCheck">Check inbox</button><button class="btn" id="jgEnable">Enable auto replies</button><button class="btn" id="jgDisable">Stop auto replies</button></div><p id="jgStatus" role="status">Gmail not checked.</p><div class="actions flex"><button class="btn" id="jgTalk">Start voice conversation</button><button class="btn" id="jgStop">Stop listening</button></div><p id="jgVoice" role="status">Voice idle · British English preferred</p>';
 panel.append(section);
 const el=id=>document.getElementById(id), report=t=>el('jgStatus').textContent=t;
 const native=()=>window.Capacitor?.Plugins?.JarvisGmail;
 const run=async(method,data={})=>{const plugin=native();if(!plugin)throw Error('Native Gmail is available in the Android APK.');return plugin[method](data);};
 el('jgConnect').onclick=async()=>{try{await run('connect');report('Google authorization completed.');}catch(e){report(e.message);}};
 el('jgCheck').onclick=async()=>{try{report((await run('check')).summary);}catch(e){report(e.message);}};
 el('jgEnable').onclick=async()=>{const senders=el('jgSenders').value.trim();if(!senders)return report('Enter trusted recruiter email addresses first.');if(!confirm('Enable automatic acknowledgments to these trusted senders?'))return;try{await run('configure',{senders,enabled:true,template:el('jgTemplate').value});report('Automatic replies enabled. Android checks periodically.');}catch(e){report(e.message);}};
 el('jgDisable').onclick=async()=>{try{await run('configure',{senders:el('jgSenders').value,enabled:false});report('Automatic replies stopped.');}catch(e){report(e.message);}};
 run('templates').then(d=>{
   const select=el('jgLibrary'),items=d.items||{};
   Object.keys(items).forEach(k=>select.add(new Option(k,k)));
   const preview=()=>el('jgPreview').value=items[select.value]||'';
   select.onchange=preview;preview();
 }).catch(()=>{});
 run('status').then(d=>report((d.enabled?'Monitoring enabled. ':'Monitoring disabled. ')+d.last)).catch(()=>{});
 let rec=null,active=false,restart=false;
 const stop=()=>{active=false;restart=false;window.Capacitor?.Plugins?.JarvisVoice?.stop().catch(()=>{});if(rec)rec.abort();el('jgVoice').textContent='Voice stopped.';};
 const listen=()=>{
   const voice=window.Capacitor?.Plugins?.JarvisVoice;
   if(voice){
     if(!active)return;
     el('jgVoice').textContent='● Listening with Android speech recognition…';
     voice.listen().then(async d=>{
       if(!active)return;
       const t=String(d.text||'').trim();
       if(/^(jarvis )?(stop listening|stop voice|goodbye)$/i.test(t)){stop();return;}
       el('jgVoice').textContent='Heard: '+t;
       if(/^(jarvis )?(check|read) (my )?(gmail|inbox)$/i.test(t)){
         try{report((await run('check')).summary);}catch(e){report(e.message);}
         if(active)setTimeout(listen,800);return;
       }
       const input=el('jarvisPrompt'),form=el('jarvisChatForm');
       if(input&&form){input.value=t;form.requestSubmit();}
       const resume=()=>{if(!active)return;if(form?.querySelector('button[type=submit]')?.disabled || window.speechSynthesis?.speaking){setTimeout(resume,600);return;}setTimeout(listen,800);};
       setTimeout(resume,1000);
     }).catch(e=>{active=false;el('jgVoice').textContent=e.message||'Listening stopped.';});
     return;
   }
   const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
   if(!SR){el('jgVoice').textContent='Speech recognition unavailable on this device.';active=false;return;}
   if(!active)return;
   rec=new SR();rec.lang='en-GB';rec.continuous=false;rec.interimResults=false;
   rec.onstart=()=>el('jgVoice').textContent='● Listening…';
   rec.onerror=e=>{active=false;restart=false;el('jgVoice').textContent='Voice unavailable: '+e.error;};
   rec.onresult=async e=>{
     const t=String(e.results[0][0].transcript||'').trim();restart=false;
     if(/^(jarvis )?(stop listening|stop voice|goodbye)$/i.test(t)){stop();return;}
     el('jgVoice').textContent='Heard: '+t;
     if(/^(jarvis )?(check|read) (my )?(gmail|inbox)$/i.test(t)){
       try{report((await run('check')).summary);}catch(err){report(err.message);}
       restart=active; if(restart)setTimeout(listen,800);return;
     }
     const input=el('jarvisPrompt'),form=el('jarvisChatForm');
     if(input&&form){input.value=t;form.requestSubmit();}
     // Wait for the chat request and speech output before listening again.
     const resume=()=>{if(!active)return;const busy=form?.querySelector('button[type=submit]')?.disabled;
       if(busy||window.speechSynthesis?.speaking){setTimeout(resume,600);return;}listen();};
     setTimeout(resume,1000);
   };
   rec.onend=()=>{rec=null;};
   try{rec.start();}catch(e){active=false;el('jgVoice').textContent=e.message;}
 };
 el('jgTalk').onclick=()=>{if(active)return;active=true;listen();};
 el('jgStop').onclick=stop;
})();
