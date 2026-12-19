(()=>{
'use strict';
const $=id=>document.getElementById(id);
const glyph={
 qr:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h3v3h4v4M14 20v1M21 14v1',
 book:'M12 6Q8 3 2 5v14q6-2 10 1q4-3 10-1V5q-6-2-10 1v14',
 pin:'M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0M15 10a3 3 0 1 0-6 0a3 3 0 1 0 6 0',
 map:'M2 6l7-3 6 3 7-3v15l-7 3-6-3-7 3zM9 3v15M15 6v15',
 right:'M9 5l7 7-7 7',left:'M15 5l-7 7 7 7',down:'M5 9l7 7 7-7',up:'M12 20V4M5 11l7-7 7 7',
 play:'M7 4v16l13-8Z',pause:'M7 5h3v14H7zM14 5h3v14h-3z',x:'M5 5l14 14M5 19L19 5',
 mic:'M9 6a3 3 0 0 1 6 0v6a3 3 0 0 1-6 0ZM5 11v1a7 7 0 0 0 14 0v-1M12 19v3M9 22h6',
 grid:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
 replay:'M4 10a9 9 0 1 1 1 7M4 4v6h6',stop:'M5 5h14v14H5Z',volume:'M3 9h4l5-5v16l-5-5H3zM16 8q4 4 0 8M19 5q7 7 0 14',
 keyboard:'M2 5h20v14H2zM6 9h1M10 9h1M14 9h1M18 9h.1M6 12h1M10 12h1M14 12h1M18 12h.1M8 15h8'};
function icon(k){return '<svg aria-hidden="true" class="ico" viewBox="0 0 24 24" fill="'+(['play','pause','stop'].includes(k)?'currentColor':'none')+'" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+glyph[k]+'"/></svg>'}
document.querySelectorAll('[data-icon]').forEach(el=>el.innerHTML=icon(el.dataset.icon));
const {places,answer,suggestQuestions,sources,street,blockedQuestion}=window.tour;
const param=new URLSearchParams(location.search);
const shared=/^\?([ze])([0-9]{1,4})$/.exec(location.search);
let lang=(shared?shared[1]==='e':param.get('lang')==='en')?1:0,b=shared?places[Number(shared[2][0])]:places.find(x=>x.id===param.get('stop'))||places[0],history=[],done=new Set(),prior=[],urls=[],rate=1;
let plan=null,stops=shared?[...shared[2]].map(i=>places[i]):param.has('stop')?[b]:[];
let audio=$('audio'),synth=window.speechSynthesis,activeUtterance=null,kind='',voiceBtn=null,speechEpoch=0,listening=null,readyTrack='',offlineMode=false;
synth?.getVoices();
const narrow=()=>matchMedia('(max-width:780px)').matches;
const t=(zh,en)=>lang?en:zh,read=(f,l=lang)=>l?f.en:f.zh;
const src=f=>sources.find(s=>s.id===f.source);
const href=f=>src(f).url.includes('#')?src(f).url:src(f).url+'#:~:text='+encodeURIComponent(f.pin);
const two=n=>('0'+n).slice(-2),time=x=>Math.floor(x/60)+':'+two(Math.floor(x%60));
const recAPI=window.SpeechRecognition||window.webkitSpeechRecognition;
let localLangs=[];
let agentReady = false;
let currentRequest = null;
const indexedFacts = new Map();
for (const place of places) {
  for (const fact of place.facts) indexedFacts.set(place.id + ':' + fact.n, fact);
}
street.forEach((fact, i) => indexedFacts.set('street:' + i, fact));
const factCode = fact => fact.building ? fact.building + ':' + fact.n : 'street:' + street.indexOf(fact);
const voiceLocale=()=>lang?'en':'zh';
const canLocal=()=>localLangs.includes(voiceLocale())&&isSecureContext&&!!navigator.mediaDevices?.getUserMedia&&!!window.AudioContext;
async function localDictation(){
 const before=$('q').value,locale=voiceLocale(),abort=new AbortController();
 let media,ctx,node,mute,source,cutoff,cancelled=false,finishing=false;
 const parts=[];let count=0,last=0,heard=0;
 function release(){
  clearTimeout(cutoff);media?.getTracks().forEach(t=>t.stop());
  if(node){node.onaudioprocess=null;node.disconnect()}source?.disconnect();mute?.disconnect();
  if(ctx&&ctx.state!=='closed')ctx.close().catch(()=>{})
 }
 function cancel(){cancelled=true;abort.abort();release()}
 const handle={abort:cancel,stop:finish};
 listening=handle;renderMic();
 $('micnote').textContent=t('正在打开本机麦克风…','Starting local microphone…');
 function note(msg){
  if(listening!==handle||cancelled)return;
  listening=null;renderMic();$('micnote').textContent=msg
 }
 async function finish(){
  if(cancelled||finishing)return;
  finishing=true;release();
  if(count<4800||!heard){note(t('没听清，再说一遍或使用系统听写。','No speech detected. Try again.'));return}
  $('micnote').textContent=t('正在这台 Mac 上转成文字…','Transcribing on this Mac…');
  const raw=new Int16Array(count);let pos=0;for(let part of parts){raw.set(part,pos);pos+=part.length}
  const deadline=setTimeout(()=>abort.abort(),20000);
  try{
   const result=await fetch('dictate/'+locale,{method:'POST',headers:{'Content-Type':'application/octet-stream'},body:raw,signal:abort.signal});
   if(!result.ok)throw new Error('dictation failed');
   const words=(await result.json()).text;
   if(cancelled||listening!==handle)return;
   if(!words){note(t('未听清，请重试。','Please try again.'));return}
   $('q').value=(before+words).slice(0,180);
   note(t('已在本机转写，请核对后发送。','Transcribed locally. Review and send.'));$('q').focus()
  }catch{note(t('本机转写暂不可用，请用键盘听写。','Try keyboard dictation.'))}
  finally{clearTimeout(deadline)}
 }
 try{
  ctx=new AudioContext({sampleRate:16000});await ctx.resume();
  if(cancelled||finishing)return;
  media=await navigator.mediaDevices.getUserMedia({audio:{channelCount:1,echoCancellation:true,noiseSuppression:true,autoGainControl:true},video:false});
  if(cancelled||finishing){release();return}
  if(ctx.sampleRate!==16000)throw new Error('format');
  source=ctx.createMediaStreamSource(media);
  node=ctx.createScriptProcessor(2048,1,1);mute=ctx.createGain();mute.gain.value=0;
  node.onaudioprocess=e=>{
    if(finishing||cancelled)return;
    let data=e.inputBuffer.getChannelData(0);let out=new Int16Array(data.length),energy=0;
    for(let i=0;i<data.length;i++){out[i]=Math.max(-32768,Math.min(32767,Math.round(data[i]*32767)));energy+=data[i]*data[i]}
    parts.push(out);count+=data.length;
    if(Math.sqrt(energy/data.length)>.012){last=count;heard++}
    if((heard>1&&count-last>19000)||count>=16*16000)finish()
  };
  source.connect(node);node.connect(mute);mute.connect(ctx.destination);
  $('micnote').textContent=t('正在听 · 说完停一下，或点停止。','Listening · Pause or tap Stop to finish.');
  cutoff=setTimeout(finish,16500)
 }catch{release();note(t('未能打开麦克风，请检查浏览器权限，或用系统听写。','Check microphone permissions or use keyboard dictation.'))}
}
const direct=()=>canLocal()||!!recAPI&&window.isSecureContext&&!offlineMode;
const elem=(tag,cls,txt)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(txt!==undefined)e.textContent=txt;return e};
function btn(text,action,cls){const el=elem('button',cls,text);el.type='button';el.onclick=action;return el}
function sheet(heading){
 $('heading').textContent=heading;$('details').replaceChildren();
 if(!$('sheet').open)$('sheet').showModal();
 $('sheet').scrollTop=0;
 return $('details')
}
function openSource(f){
 const d=sheet(t('这句话的出处','Source for this statement')),s=src(f);
 d.append(elem('p','',read(f)),elem('small','',s.id+'  ·  '+s.org+'  ·  '+t('核对于 ','Checked ')+window.RECORDS.checked),elem('h3','','《'+s.title+'》'));
 const pos=s.id==='S01'?t('名录第 '+places.find(x=>x.entry===f.pin)?.row+' 项，','Register entry '+places.find(x=>x.entry===f.pin)?.row+' · '):'';
 d.append(elem('p','',pos+t('原文查找「'+f.pin+'」','Find “'+f.pin+'” in the Chinese original.')));
 const a=elem('a','',t('查看政府网站原文 ↗','Open government source ↗'));a.href=href(f);a.target='_blank';a.rel='noopener noreferrer';d.append(a)
}
function citation(f){let c=btn(f.source.slice(1),()=>openSource(f),'cite');c.title=src(f).title;c.setAttribute('aria-label',t('出处 ','Source ')+f.source+' '+src(f).title);return c}
function lines(node,facts,l=lang){
 for(let f of facts){const s=read(f,l),n=l?s.lastIndexOf(' '):s.length-4;const el=elem('span','',s.slice(0,n));const end=elem('span','refend',s.slice(n));end.append(citation(f));el.append(end,document.createTextNode(' '));node.append(el)}
}
function showAll(){
 let d=sheet(read(b));d.append(elem('small','',t('点击句末编号核实原文','Select a number for its source.')));
 b.facts.forEach(f=>{const p=elem('article');lines(p,[f]);d.append(p)})
}
function showPhone(){
 const d=sheet(t('手机接着听','Listen on your phone'));
 const online=urls[0].startsWith('https://');
 d.append(elem('p','',online?t('用手机相机扫码，在浏览器里继续听。手机使用移动网络也可以。','Scan with your phone camera to continue in your browser. Mobile data works too.'):t('手机和这台电脑连同一局域网，用系统相机扫码后在浏览器中打开。','Connect to the same local network and scan with your camera.')));
 const stop=!stops.length?'':(lang?'e':'z')+(preview?stops:stops.includes(b)?stops.slice(stops.indexOf(b)):[b]).map(x=>x.index).join('');
 const im=elem('img'),link=elem('a'),title=elem('h3','',(preview?document.querySelector('.trailhead span').textContent:stops.length?read(b):t('十栋建筑','Ten buildings'))+t(' · 中文',' · English'));
 im.alt=t('扫码打开','Scan to open ')+read(b);
 const network=i=>{
  im.src='phone.svg?'+stop+'-'+i;
  link.href=urls[i]+(stop?'?'+stop:'');link.textContent=link.href
 };
 network(0);
 d.append(title,im,link);
 if(urls.length>1){
  d.append(elem('p','',t('如果手机无法访问，切换电脑网络地址后重新扫码。','If unreachable, choose a different address and scan again.')));
  urls.forEach((url,i)=>d.append(btn(new URL(url).hostname,()=>network(i),'option')))
 }
 d.append(elem('p','',online?t('手机会打开同一栋建筑，沿用你选择的语言。提问记录留在各自的设备上。','The same building and language open on your phone. Your questions stay on each device.'):t('请保持启动窗口开启。若场地 Wi-Fi 隔离了设备，可改用同一热点，再重启导览。','Keep the host running. If Wi-Fi isolates devices, switch to a shared hotspot and restart.')))
}
function showTips(){
 const d=sheet(t('怎么用语音提问','Voice input'));
 for(let str of [
 t('先说出问题，看到文字后可以修改，再按箭头发送。回答以文字显示。想听时点“朗读”。','Dictate a question, review the text and tap the arrow. Answers appear as text. Tap Read aloud to listen.'),
 t('手机局域网模式下，点输入框，轻点系统键盘上的麦克风。若没看到麦克风，请在系统键盘中启用听写或语音输入。','On a phone, tap the text field and use the microphone on the system keyboard. Enable dictation in keyboard settings if needed.'),
 location.protocol==='https:'?t('电脑点击麦克风，允许浏览器使用语音输入。听写不可用时，可使用系统听写或打字。','On desktop, select the microphone and allow browser dictation. You can also use system dictation or type.'):t('电脑用 Chrome 打开启动器给出的 127.0.0.1 地址，允许麦克风。显示“本机离线听写”时，声音仅在这台 Mac 处理。也可用 Mac 键盘听写。','On the host Mac, use Chrome at the 127.0.0.1 address. Allow microphone access or use the Mac dictation shortcut.'),
 t('此浏览器会记住路线、当前站、语言、播放速度、讲稿展开状态和中文播放位置。在「•••」选「重新开始一个新的规划」即可清除。','This browser remembers your route, stop, language, speed, transcript view and Chinese playback position. Choose Start a new plan to clear them.'),
 t('开启智能检索时，发送的问题文字和资料编号会交给赛事模型匹配。浏览器或系统可能在线处理语音，请勿口述隐私。手机录音不会传到这台电脑。导览不保存录音和问题。后台只汇总匿名路线顺序、语言和资料编号。','With AI search, submitted text and reference IDs are sent to the competition model. Speech may be processed online by your browser or keyboard. Avoid personal information. Phone audio is not sent to the host Mac. The guide does not save recordings or questions. It counts anonymous route orders, languages and evidence IDs.')])d.append(elem('p','',str));
 if(recAPI&&isSecureContext&&offlineMode)d.append(btn(t('重试网页麦克风','Retry browser microphone'),()=>{offlineMode=false;renderMic();$('sheet').close();dictate()},'option'))
}
$('allfacts').onclick=showAll;$('phone').onclick=showPhone;$('tips').onclick=()=>{if(panel.isOpen())panel.close();showTips()};
$('pin').onclick=()=>openSource(b.facts[0]);$('close').onclick=()=>$('sheet').close();
$('sheet').addEventListener('click',e=>{if(e.target===$('sheet')){const r=e.target.getBoundingClientRect();if(e.clientY<r.top||e.clientY>r.bottom||e.clientX<r.left||e.clientX>r.right)e.target.close()}});
const panel=createInputPanel({doc:document,dialog:$('inputsheet'),slot:$('slot'),entry:$('entry'),input:$('q'),closeButton:$('inputclose'),onChange:on=>{if(!on)stopMic()}});
function renderMic(){
 $('mic').classList.toggle('listening',!!listening);
 $('mic').innerHTML=icon(listening?'stop':'mic');
 $('mic').title=listening?t('结束听写','Stop'):direct()?t('语音转文字','Dictate'):t('使用键盘麦克风','Use keyboard dictation');
 $('mic').setAttribute('aria-label',$('mic').title);
 $('tips').textContent=canLocal()?t('本机离线听写 · 只转文字，不自动发送 ⓘ','On-device dictation · Review before sending ⓘ'):direct()?t('语音转文字 · 浏览器可能联网处理语音 ⓘ','Dictate · Browser speech may use the network ⓘ'):t('点输入框，用键盘麦克风说话 ⓘ','Tap the field and use keyboard dictation ⓘ');
}
function stopMic(){
 const prev=listening;listening=null;
 if(prev)try{prev.abort()}catch{}
 renderMic()
}
function microphoneFallback(){
 offlineMode=true;stopMic();
 $('micnote').textContent=t('网页听写不可用。可用键盘麦克风或 Mac 系统听写，核对文字后发送。','Browser dictation unavailable. Use keyboard dictation and review the text.');
 $('q').focus()
}
function dictate(){
 $('samples').hidden=true;
 if(listening){try{listening.stop()}catch{stopMic()}return}
 stopSound();
 if(canLocal()){localDictation();return}
 if(!direct()){
   if(narrow()&&!panel.isOpen())panel.open();
   $('micnote').textContent=t('轻点系统键盘的麦克风说话，文字出现后按箭头。','Tap the microphone on your keyboard, then send the transcript.');
   $('q').focus();return
 }
 try{
   const rec=new recAPI(),before=$('q').value;
   listening=rec;rec.lang=lang?'en-US':'zh-CN';rec.interimResults=true;rec.continuous=false;rec.maxAlternatives=1;
   rec.onresult=e=>{
     if(rec!==listening)return;
     let str='';for(let i=0;i<e.results.length;i++)str+=e.results[i][0].transcript;
     $('q').value=(before+str).slice(0,180);
     $('micnote').textContent=t('核对文字，确认后按箭头。','Review and send the text.');
   };
   rec.onerror=e=>{if(rec!==listening)return;
     if(e.error==='no-speech'){$('micnote').textContent=t('没听清，请再试一次。','No speech detected. Try again.');return}
     microphoneFallback()
   };
   rec.onend=()=>{if(rec!==listening)return;listening=null;renderMic();$('micnote').textContent=$('q').value===before?t('未收到文字，请重试或用系统听写。','No transcript. Try keyboard dictation.'):t('文字可以修改，确认后按箭头。','Edit if needed, then send.');$('q').focus()};
   renderMic();$('micnote').textContent=t('正在听，请说话…','Listening…');rec.start();
 }catch{microphoneFallback()}
}
$('mic').onclick=dictate;$('q').addEventListener('input',()=>{if(listening)stopMic();$('micnote').textContent=''});
const storageKey='jiangAn.23.walk.v1';
const names=['巴公房子','平和打包厂','八七会议会址','詹天佑故居','中央机关旧址','英商电灯公司','汇丰银行','商业银行大楼','总工会旧址','大智门车站'];
let preview=false, welcomeNext=true;
const welcomeText='欢迎来到武汉江岸。放慢脚步，抬头看看街边的老房子。让我们一起，开始今天的旅程。';
const leads=['我们先来看第一站。','接下来，我们来看第二站。','沿着老街，我们来到第三站。','最后，我们来看第四站。'];
const ordinal=i=>t('第'+'一二三四'[i]+'站','Stop '+(i+1));
let bookmark=null, restoring=null, tracking=false, savedSecond=-1;
const sameRoute=()=>bookmark?.ids.join()===stops.map(x=>x.id).join();
function spokenStory(){
 const i=stops.indexOf(b);
 const intro=welcomeNext?t(welcomeText,'Welcome to Jiang’an, Wuhan. Slow down, look up, and let’s begin our walk together.'):'';
 const station=stops.length>1?t(leads[i],'Let’s visit stop '+(i+1)+'.'):'';
 return [intro,station,read(b)+'.',...b.story.map(f=>read(f))].join(' ')
}
function showRoute(nextPlan){
 saveWalk();tracking=false;cancelPending();stopMic();stopSound();panel.close({restoreFocus:false});
 if(nextPlan){
  plan=nextPlan;stops=plan.stops;
  if(stops.length>=2&&location.protocol.startsWith('http')){
   // Store only the ordered building IDs and language; never the visitor's prompt.
   fetch('route/record',{method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({stops:stops.map(x=>x.id),lang:lang?'en':'zh'}),keepalive:true})
    .catch(()=>{ /* The tour remains available if the server is offline. */ });
  }
 }
 const keep=sameRoute();
 b=keep?stops.find(x=>x.id===bookmark.id):stops[0];
 preview=true;history=[];prior=[];done.clear();$('story').open=false;
 $('q').value='';$('q').blur();$('micnote').textContent='';
 bookmark={...(keep?bookmark:{}),ids:stops.map(x=>x.id),id:b.id,lang,rate,preview:true,
  plan:plan&&{total:plan.total,walk:plan.walk,budget:plan.budget,themes:plan.chosen.map(a=>a[0])}};
 try{localStorage.setItem(storageKey,JSON.stringify(bookmark))}catch{}
 view();scrollTo(0,0)
}
$('previewMap').onclick=()=>showSlide(stops,plan,lang);
function readBookmark(){
 try{
  const r=JSON.parse(localStorage.getItem(storageKey));
  if(!r||!Array.isArray(r.ids)||!r.ids.length||r.ids.length>4||new Set(r.ids).size!==r.ids.length)return null;
  if(!r.ids.every(id=>places.some(x=>x.id===id))||!r.ids.includes(r.id))return null;
  return r
 }catch{return null}
}
function saveWalk(force=true){
 if(!tracking||!stops.includes(b)||bookmark?.ids.length>1&&stops.length===1)return;
 const state=player.getState();
 const second=Math.floor(state.currentTime);
 if(!force&&second===savedSecond&&bookmark?.phase===state.pack?.id)return;
 savedSecond=second;
 const start=state.pack?.start||0;
 const offset=state.status==='completed'?0:state.currentTime||(!audio.readyState?start:0);
 bookmark={phase:state.status==='completed'?null:state.pack?.id,ids:stops.map(x=>x.id),id:b.id,lang,rate,offset,
  story:state.pack?.id===b.id&&state.status!=='completed',open:$('story').open,
  plan:plan&&{total:plan.total,walk:plan.walk,budget:plan.budget,themes:plan.chosen.map(a=>a[0])}};
 try{localStorage.setItem(storageKey,JSON.stringify(bookmark))}
 catch{$('playernote').textContent=t('本机无法保存进度','Storage unavailable')}
}
function resumeWalk(r,enter=false){
 tracking=false;
 stops=r.ids.map(id=>places.find(x=>x.id===id));b=stops.find(x=>x.id===r.id);
 lang=r.lang===1?1:0;rate=[.8,1,1.25,1.5].includes(r.rate)?r.rate:1;
 const a=r.plan;
 plan=a&&[a.total,a.walk,a.budget].every(Number.isFinite)&&Array.isArray(a.themes)?
  {stops,total:a.total,walk:a.walk,budget:a.budget,chosen:walkThemes(a.themes),related:new Set()}:null;
 preview=!enter&&r.preview===true&&stops.length>1;
 welcomeNext=r.phase!=='lead';
 restoring={story:r.story===true,offset:Number.isFinite(r.offset)&&r.offset>0&&r.offset<300?r.offset:0};
 $('story').open=r.open===true;view();restoring=null;scrollTo(0,0)
}
$('resumeTrip').onclick=()=>{if(bookmark)resumeWalk(bookmark)};
$('restart').onclick=()=>{
 tracking=false;bookmark=null;preview=false;stops=[];trailY=0;rate=1;$('story').open=false;
 try{localStorage.removeItem(storageKey)}catch{}
 if(location.search)window.history.replaceState(null,'',location.pathname);
 $('backHome').click();$('samples').hidden=false
};
window.addEventListener('pagehide',()=>saveWalk());
document.addEventListener('visibilitychange',()=>{if(document.hidden)saveWalk()});
$('story').addEventListener('toggle',()=>saveWalk());
const player=createPlayer(audio,state=>{
 $('opening').hidden=!['welcome','lead'].includes(state.pack?.id)||!stops.length;
 if(!$('opening').hidden)$('opening').textContent=state.pack.id==='welcome'?'欢迎来到武汉江岸':ordinal(stops.indexOf(b));
 if(state.pack&&['playing','paused','completed'].includes(state.status))saveWalk(state.status!=='playing');
 if(state.status==='completed'&&audio.ended)queueMicrotask(()=>{if(audio.ended)advance()});
 if(readyTrack&&state.duration){$('seek').disabled=false;$('seek').value=Math.round(state.progress*1000);$('duration').textContent=time(state.currentTime)+' / '+time(state.duration)}
 if(readyTrack&&state.status==='error'){$('playernote').textContent=t('音频加载失败，点播放改用设备朗读。','Audio unavailable. Tap Play for device speech.');readyTrack='';kind='';$('seek').hidden=true;$('replay').hidden=true;$('duration').textContent='';$('credit').textContent=t('设备合成朗读 · 点句末数字查出处','Device speech · Tap numbers for sources');updateAudio()}
 if(['playing','loading'].includes(state.status)){kind='file';audio.playbackRate=rate}
 else if(kind==='file')kind='';
 if(state.status==='blocked')$('playernote').textContent=t('请再次点播放','Tap Play again.');
 updateAudio()
});
function updateAudio(){
 let on=kind==='file'||kind==='story';
 $('playicon').innerHTML=icon(on?kind==='file'?'pause':'stop':'play');
 $('playtext').textContent=on?(kind==='file'?t('暂停','Pause'):t('停止','Stop')):readyTrack&&(player.getState().status==='paused'||player.getState().status==='ready'&&(player.getState().pack?.start>0||player.getState().pack?.resume))?t('继续','Resume'):t('听故事','Listen');
 $('speed').textContent=rate+'×';
}
function cancelSpeech(){
 ++speechEpoch;if(activeUtterance&&synth)synth.cancel();activeUtterance=null;
 if(voiceBtn)voiceBtn.innerHTML=icon('volume')+t('朗读','Read aloud');
 voiceBtn=null;kind='';updateAudio()
}
function stopSound(){
 player.pause();cancelSpeech()
}
function narrate(content,l,el=null){
 stopSound();stopMic();const epoch=++speechEpoch;
 const note=msg=>{if(el)el.textContent=msg;else $('playernote').textContent=msg};
 if(!synth||!window.SpeechSynthesisUtterance){note(t('设备未提供语音','Device speech unavailable'));return}
 let utter=new SpeechSynthesisUtterance(content);
 utter.lang=l?'en-US':'zh-CN';
 const voice=synth.getVoices().filter(v=>v.lang.toLowerCase().replace('_','-').startsWith(l?'en':'zh')).sort((a,b)=>score(b)-score(a))[0];
 function score(v){return (v.localService?5:0)+(v.lang===utter.lang?4:0)+(/Tingting|Samantha|婷婷/.test(v.name)?2:0)}
 if(voice)utter.voice=voice;
 utter.rate=rate*.96;
 utter.onend=()=>{if(epoch===speechEpoch){activeUtterance=null;cancelSpeech();if(!el)advance()}};
 utter.onerror=()=>{if(epoch===speechEpoch){activeUtterance=null;cancelSpeech();note(t('设备朗读不可用，请检查系统语音。','Device speech unavailable. Check your system voices.'))}};
 activeUtterance=utter;kind=el?'answer':'story';voiceBtn=el;
 if(el)el.innerHTML=icon('stop')+t('停止','Stop');
 updateAudio();synth.speak(utter)
}
function initAudio(){
 tracking=false;
 stopSound();readyTrack='';player.stop();$('playernote').textContent='';
 const file=window.TRACKS[b.id+'-'+(lang?'en':'zh')];
 $('seek').value=0;$('seek').disabled=true;$('duration').textContent='';
 if(file&&stops.length&&!preview){
  readyTrack=file.path;
  const queue=[{id:b.id,audio:file.path}];
  if(!restoring?.story){
   if(stops.length>1)queue.unshift({id:'lead',audio:'audio/lead-s'+(stops.indexOf(b)+1)+'.mp3'});
   if(welcomeNext)queue.unshift({id:'welcome',audio:'audio/lead-welcome.mp3'});
  }
  queue[0].start=restoring?.offset||0;
  queue[0].resume=!!restoring;
  player.setQueue(queue,{autoplay:false});
  $('duration').textContent=time(queue[0].start)
 }
 tracking=!preview&&stops.includes(b);savedSecond=-1;
 if(!restoring)saveWalk();
 else if(stops.length)$('playtext').textContent=t('继续','Resume')
 $('credit').textContent=(file?file.engine:t('设备合成朗读','Device speech'))+'  ·  '+t('点句末数字查出处','Tap a number for its source');
 document.querySelector('.player').classList.toggle('live',!file);
 $('seek').hidden=!file;$('replay').hidden=!file;updateAudio()
}
$('play').onclick=()=>{
 $('playernote').textContent='';stopMic();
 if(kind==='story'||kind==='file'){stopSound();return}
 if(readyTrack){if(player.getState().status==='completed'){welcomeNext=true;initAudio()}cancelSpeech();player.play();audio.playbackRate=rate}
 else narrate(spokenStory(),lang)
};
$('replay').onclick=()=>{welcomeNext=true;initAudio();$('play').click()};
$('seek').oninput=()=>{if(readyTrack&&audio.duration){audio.currentTime=audio.duration*$('seek').value/1000;saveWalk()}};
$('speed').onclick=()=>{rate=({1:1.25,1.25:1.5,1.5:0.8,0.8:1})[rate];audio.playbackRate=rate;saveWalk();
 if(kind==='story')narrate(spokenStory(),lang);
 updateAudio()};
function prompts(){
 const node=$('prompts');node.replaceChildren();
 for(let {q,f} of suggestQuestions(b,done)){
  node.append(btn(q[lang],()=>add(q[lang],{b,facts:[f],type:'facts',eng:!!lang})))
 }
}
function agentNote() {
  const note = $('modelnote');
  note.hidden = true;
  note.replaceChildren();
  const example = btn(t('试试按兴趣找楼', 'Try a themed visit'), () => {
    if(currentRequest)return;
    $('q').value = t('我喜欢火车和铁路工程，想听两处相关的故事。推荐哪两栋？',
                     'I like trains and railway engineering. Which two places would you recommend?');
    $('q').focus();
  });
  const hint = agentReady
    ? t('自由提问的文字将交给赛事模型查找史实','Submitted text goes to the competition model for source matching.')
    : t('本地检索 · 可问铁路、贸易、亲子阅读','Local search · Try trains, trade or family reading');
  note.append( document.createTextNode(hint));
}
function displayFacts(block, facts, language) {
  const groups = new Map();
  for (const fact of facts) {
    const id = fact.building || 'street';
    if (!groups.has(id)) groups.set(id, []);
    groups.get(id).push(fact);
  }
  if (groups.size === 1) return lines(block, facts, language);
  for (const [id, group] of groups) {
    const item = places.find(x => x.id === id);
    const head = elem('div', 'place-choice');
    if (item) head.append(btn(read(item, language) + ' ↗', () => pick(item)));
    else head.textContent = language ? 'Lihuangpi Road' : '黎黄陂路';
    block.append(head);
    lines(block, group, language);
  }
}
function spokenAnswer(facts, language) {
  const multiple = new Set(facts.map(f => f.building)).size > 1;
  return facts.map((fact, index) => {
    const changed = !index || facts[index-1].building !== fact.building;
    if (!multiple || !changed) return read(fact, language);
    const place = places.find(x => x.id === fact.building);
    const name = place ? read(place, language) : language ? 'Lihuangpi Road' : '黎黄陂路';
    return name + (language ? '. ' : '。') + read(fact, language);
  }).join(' ');
}
function showHistory(){
 const h=$('history');h.replaceChildren();
 for(let msg of history){
   let {q,a,l}=msg,unknown=a.type==='unknown',choose=a.type==='choose';
   h.append(elem('div','ask',q));
   let block=elem('div','reply');block.lang=l?'en':'zh-CN';
   let named=unique(a.facts.map(f=>f.building)).map(id=>read(places.find(x=>x.id===id),l));
   if(named.length>1) named=[a.type==='recommend'?(l?'Suggested places':'按兴趣选楼'):(l?'Compare places':'对照两处资料')];
   block.append(elem('small','',named.join(' · ')||(a.facts.length?(l?'Lihuangpi Road':'黎黄陂路'):l?'Jiang’an guide':'江岸慢慢讲')));
   if(choose){
    block.append(elem('p','',l?'Which building do you mean?':'你想问哪一栋？'));
    for(let option of a.items)block.append(btn(read(option,l),()=>pick(option),'option'));
   }else{
    if(unknown)block.append(elem('p','',l?'No verified information is available. Try a question about the address, history or original use.':'暂无确切资料。可以换个问题，问问地址、用途或历史。'));
    else displayFacts(block,a.facts,l);
    if(a.label)block.append(elem('span','source-kind',a.label[l]));
    if(!unknown){
      const foot=elem('div','answerfoot'),label=elem('span','',a.type==='evidence'?t('点击编号查看原文','Tap source numbers'):t('点编号查证','Sources linked'));
      const askVoice=btn('',()=>{if(voiceBtn===askVoice){stopSound();return}narrate(spokenAnswer(a.facts,l),l,askVoice)});
      askVoice.innerHTML=icon('volume')+t('朗读','Read aloud');
      foot.append(label,askVoice);block.append(foot)
    }
   }
   h.append(block)
 }
 $('reset').hidden=!history.length
}
function add(q,a){
 if(preview){preview=false;welcomeNext=true;view()}
 $("samples").hidden=true;
 document.body.classList.remove('landing');
 cancelPending();
 panel.close({restoreFocus:false});stopMic();stopSound();$('micnote').textContent='';$('q').value='';$('q').blur();
 const l=a.eng?1:0;
 if(a.b!==b&&a.type!=='choose'&&a.type!=='unknown'){b=a.b;done.clear();view()}
 if(a.facts.length){prior=a.facts;a.facts.forEach(f=>done.add(f))}
 if(!stops.includes(b)){plan=null;stops=[b];view()}
 history.push({q,a,l});history=history.slice(-12);showHistory();prompts();
 requestAnimationFrame(()=>{const node=$('history').lastElementChild.previousElementSibling;
  if(node){let y=node.getBoundingClientRect().top+scrollY-96;window.scrollTo({top:y,behavior:'instant'})}})
}
function cancelPending() {
  if (!currentRequest) return;
  currentRequest.abort();
  currentRequest = null;
  $('q').readOnly = false;
  $('mic').disabled = false;
  $('send').disabled = false;
  $('micnote').textContent = '';
}

function readDecision(result, fallback) {
  if (result.mode === 'policy') return {...fallback, type:'unknown', facts:[], label:['史实保护','Evidence policy']};
  if (!['model','cache'].includes(result.mode)) {
    return {...fallback, label:['模型暂不可用 · 本地检索','Model unavailable · Local search']};
  }
  const label = result.mode === 'cache' ? ['复用已核结果','Verified result reused'] : ['模型选材 · 逐句可查','AI selection · Sources attached'];
  if (result.action === 'unknown') return {...fallback, facts:[], type:'unknown', label};
  const facts = result.ids.map(id => indexedFacts.get(id));
  if (!facts.length || facts.some(fact => !fact)) throw Error('Unknown reference');
  const firstPlace = places.find(place => place.id === facts[0].building);
  return {b: firstPlace || b, eng: fallback.eng, type:result.action, facts, label};
}

async function searchEvidence(question, fallback) {
  const request = new AbortController();
  currentRequest = request;
  $('mic').disabled = true;
  $('send').disabled = true;
  $('q').readOnly = true;
  $('micnote').textContent = t('正在查找史实和出处…','Checking the records…');
  const timeout = setTimeout(() => request.abort(), 11000);
  let result;
  try {
    const response = await fetch('agent/ask', {
      method:'POST', headers:{'Content-Type':'application/json'},
      body:JSON.stringify({question, focus:b.id, previous:prior.slice(0,4).map(factCode)}),
      signal:request.signal
    });
    if (!response.ok) throw Error('Unavailable');
    result = readDecision(await response.json(), fallback);
  } catch {
    result = readDecision({mode:'unavailable'}, fallback);
  } finally {
    clearTimeout(timeout);
  }
  if (request === currentRequest) add(question, result);
}

$('entry').onsubmit=e=>{
 e.preventDefault();const q=$('q').value.trim();if(!q||listening){if(listening)$('micnote').textContent=t('请先结束听写，核对文字再发。','Finish dictating before sending.');return}
 if(currentRequest)return;
 const proposed=planWalk(q,plan);
 if(proposed){
  if(!stops.length)trailY=scrollY;
  if(proposed.stops.length>1){showRoute(proposed);return}
  plan=proposed;stops=plan.stops;panel.close({restoreFocus:false});$('q').blur();pick(stops[0]);return
 }
 const a=answer(q,b,prior);
 if(!/[一-鿿a-z]/i.test(q))a.eng=!!lang;
 if(currentRequest)return;
 stopSound();
 if(agentReady && !blockedQuestion(q) && a.type!=='evidence') {
   searchEvidence(q,a);
 } else {
   if(blockedQuestion(q))a.label=['史实保护','Evidence policy'];
   add(q,a);
 }
};
$('reset').onclick=()=>{cancelPending();history=[];prior=[];done.clear();stopSound();showHistory();prompts();scrollTo(0,0)};
// Approximate building centres, local metres east/south of 114.29 E, 30.59 N.
const centres={station:[165,-730],library:[-93,552],bag:[402,174],ping:[203,580],aug:[427,108],power:[291,259],central:[279,-40],union:[-22,-386],zhan:[379,255],hsbc:[383,678]};
let trailY=0,geoRun=0;
function buildingGPS(){
 const [x,y]=centres[b.id];
 const value=(30.59-y/111000).toFixed(5)+'° N　'+(114.29+x/95800).toFixed(5)+'° E';
 $('coord').textContent=t('建筑 GPS ≈ ','Site GPS ≈ ')+value;
 if(!matchMedia('(prefers-reduced-motion: reduce)').matches)$('coord').animate([{opacity:.3,transform:'translateY(4px)'},{opacity:1,transform:'none'}],{duration:360})
}
function nearby(){
 stopSound();stopMic();$('samples').hidden=true;
 const d=sheet(t('附近听','Nearby'));
 const demo=btn(t('模拟到站 · 下一栋','Demo · Next building'),()=>{
  $('sheet').close();nextPlace(1)
 },'option');
 d.append(elem('p','',t('点建筑就能试听。图上数字是建筑参考坐标。','Tap to listen. The coordinates describe the building.')),demo);
 if(!isSecureContext||!navigator.geolocation){
  const a=elem('a','option',t('打开安全网址使用定位','Use HTTPS for location'));a.href='https://saig.lantian.online/23/';d.append(a);return
 }
 const status=elem('p','',t('在江岸？仅定位一次，约 55 米内可自动开讲。位置只在本页计算，不保存、不上传。','One location check. Within about 55 m, the nearest story can play. The guide never stores or sends your location.'));
 status.setAttribute('role','status');
 const locate=btn(t('用我的位置找楼','Check my location'),()=>{
  const run=++geoRun;
  const valid=()=>run===geoRun&&$('sheet').open&&status.isConnected&&!document.hidden;
  const fail=(zh,en)=>{if(valid()){locate.disabled=false;status.textContent=t(zh,en)}};
  locate.disabled=true;status.textContent=t('正在定位…','Locating…');
  try{navigator.geolocation.getCurrentPosition(({coords})=>{
   if(!valid())return;
   const {latitude,longitude,accuracy}=coords;
   if(![latitude,longitude,accuracy].every(Number.isFinite)||accuracy>35||accuracy<0)return fail('定位不准，请手选或模拟到站','Weak signal. Tap a building or use Demo.');
   const x=(longitude-114.29)*95800,y=(30.59-latitude)*111000;
   const ranked=places.map(place=>{const [u,v]=centres[place.id];return {place,d:Math.hypot(u-x,v-y)}}).sort((a,b)=>a.d-b.d);
   if(ranked[0].d>55)return fail('附近暂无本站建筑，可点模拟到站','No stop nearby. Try Demo.');
   if(ranked[1].d-ranked[0].d<Math.max(10,1.5*accuracy))return fail('两栋楼离得很近，请手选','Two close buildings. Please choose manually.');
   $('sheet').close();if(!stops.length)trailY=scrollY;pick(ranked[0].place)
  },()=>fail('未取得位置，可手选或模拟到站','No location. Tap a stop or use Demo.'),{enableHighAccuracy:true,maximumAge:0,timeout:9000})}
  catch{fail('定位不可用，请手选','Location unavailable. Tap a building.')}
 },'option');
 d.append(status,locate)
}
function nextPlace(delta){
 if(!stops.length){trailY=scrollY;pick(places[0]);return}
 const pool=stops.length>1?stops:places;
 pick(pool[(pool.indexOf(b)+delta+pool.length)%pool.length])
}
$('near').onclick=nearby;
document.addEventListener('visibilitychange',()=>{if(document.hidden){geoRun++;if($('sheet').open&&$('sheet').querySelector('.option:disabled'))$('sheet').close()}});
$('more').onclick=()=>$('extras').showModal();
$('extras').addEventListener('click',e=>{if(e.target.closest('button,a')||e.target===$('extras'))$('extras').close()},true);
$('info').onclick=showTips;
$('routes').onclick=()=>{$('samples').hidden=!$('samples').hidden};
$('q').addEventListener('focus',()=>{$('samples').hidden=true});
$('backHome').onclick=()=>{
 if(!preview&&stops.length>1){showRoute();return}
 preview=false;
 saveWalk();tracking=false;cancelPending();stopMic();stopSound();plan=null;stops=[];history=[];prior=[];done.clear();$('q').value='';$('micnote').textContent='';view();scrollTo(0,trailY)
};
function pick(place,withWelcome=!stops.includes(place)||stops.length===1||preview){
 preview=false;welcomeNext=withWelcome;

 cancelPending();
 if(!stops.includes(place)){plan=null;stops=[place]}
 $('story').open=false;
 stopMic();$('micnote').textContent='';$('q').value='';b=place;prior=[];history=[];done.clear();view();scrollTo(0,0);$("play").click()
}
$('street').onclick=()=>{add(t('讲讲黎黄陂路的故事','Tell me about Lihuangpi Road'),{b,facts:street,eng:!!lang,type:'street'})};
function advance(){
 const next=stops[stops.indexOf(b)+1];
 if(next&&!currentRequest&&!listening&&!$('q').value&&!panel.isOpen()&&!$('sheet').open&&!$('extras').open&&!$('mapDialog').open&&$('samples').hidden)pick(next)
}
$('prev').onclick=()=>nextPlace(-1);$('next').onclick=()=>nextPlace(1);
function itinerary(){
 const home=!stops.length||preview;
 document.body.classList.toggle('preview',preview);
 $('backHome').setAttribute('aria-label',t(stops.length>1&&!preview?'返回路线':'返回十栋建筑','Back'));
 $('previewMap').hidden=!preview;$('countLabel').hidden=preview;
 if(preview){
  const path=stops.map(x=>x.index).join('');
  const label=path==='9367'?['铁路','银行']:path==='715'?['亲子']:plan?.chosen?.map(x=>x[0])||[];
  const title=label.includes('亲子')?t('亲子探访','Family walk'):label.includes('铁路')&&label.includes('银行')?t('火车与银行','Rail & banks'):t('我的路线','My walk');
  document.querySelector('.trailhead span').textContent=title+' · '+t(stops.length+' 站',stops.length+' stops')
 }
 $('mapClose').textContent=preview?t('返回路线','Back to route'):t('返回讲解','Back');
 document.body.classList.toggle('landing',home);
 $('resumeTrip').hidden=!home||preview||!bookmark;
 if(bookmark)$('resumeTrip').textContent=t('接着听 · ','Resume · ')+(bookmark.ids.length>1?ordinal(bookmark.ids.indexOf(bookmark.id))+' ':'')+read(places.find(x=>x.id===bookmark.id));
 $('steps').hidden=preview||stops.length<2;
 $('walkHint').textContent=plan?t('含步行约 '+plan.walk+' 分钟 · 仅供参考','Includes ~'+plan.walk+' min walking'):t('点上方站名切换讲解','Tap a stop above');
 $('samples').hidden=true;$('samples').replaceChildren();
 for(const [label,sample] of [[t('火车与银行 · 半天','Railways & banks'),t('我喜欢火车和银行，今天只有半天','I like trains and banks, half a day')],[t('亲子探访 · 一小时','Family · One hour'),t('带孩子看老建筑，有一小时','One hour with kids')]]){
  $('samples').append(btn(label,()=>{$('q').value=sample;$('entry').requestSubmit()}))
 }
 const i=stops.indexOf(b);
 $('prev').hidden=home||stops.length>1&&i<=0;$('next').hidden=home||stops.length>1&&i>=stops.length-1;
 $('allfacts').hidden=home;$('trip').hidden=stops.length<2;$('routeList').open=false;
 $('summary').replaceChildren();$('steps').replaceChildren();
 if(stops.length>1&&new Set(stops).size===stops.length)$('summary').append(btn(t('路线图','Map'),()=>{stopSound();showSlide(stops,plan,lang)},'mapOpen'));
 $('routeTitle').textContent=t('第 '+(i+1)+' / '+stops.length+' 站','Stop '+(i+1)+' / '+stops.length)+(plan?t(' · 约 '+plan.total+' 分钟',' · ~'+plan.total+' min'):'');
 stops.forEach((x,k)=>{
  const el=btn('',()=>{
   if(x!==b)pick(x);
   else if(!kind)$('play').click()
  });el.append(elem('small','',ordinal(k)),elem('span','',t(names[x.index],x.en)));el.title=read(x);el.setAttribute('aria-current',String(x===b));$('steps').append(el)
 });

}
$('language').onclick=()=>{cancelPending();lang=1-lang;stopMic();$('micnote').textContent='';history.forEach(m=>m.l=lang);view()};
function view(){
 document.documentElement.lang=lang?'en':'zh-CN';document.querySelectorAll('[data-t]').forEach(el=>el.textContent=el.dataset.t.split('|')[lang]);
 $('language').textContent=t('EN','中文');
 $('stones').replaceChildren();
 for(const item of preview?stops:places){
  const resume=preview&&sameRoute()&&bookmark.id===item.id&&(bookmark.offset>0||bookmark.story)&&bookmark.lang===lang;
  const rock=btn('',()=>{
   if(resume){resumeWalk(bookmark,true);$('play').click();return}
   if(!preview)trailY=scrollY;pick(item,true)
  },'rock');
  if(resume)rock.dataset.resume='true';
  const art=elem('span','pebble');art.innerHTML=facade(item.index,true);
  const caption=elem('span','engrave',t(names[item.index],item.en));
  const play=elem('span','listen');play.innerHTML=icon('play');
  caption.prepend(elem('small','',preview?ordinal(stops.indexOf(item))+(resume?t(' · 继续',' · Resume'):''):two(item.index+1)+(lang?'':'　/　'+Math.round(TRACKS[item.id+'-zh'].duration)+'s')));
  rock.append(art,caption,play);rock.setAttribute('aria-label',t('播放 ','Play ')+read(item));$('stones').append(rock)
 }
 buildingGPS();
 $('drawing').innerHTML=facade(b.index);$('name').textContent=read(b);$('location').textContent=b.line[lang];
 $('pin').textContent=b.facts[0].source.slice(1);$('narration').replaceChildren();lines($('narration'),b.story);
 $('q').placeholder=t('问问这栋楼，或说出楼名…','Ask about this place…');
 itinerary();
 if(!stops.length||preview)$('q').placeholder=t('说说兴趣和时间…','Interests and time…');
 renderMic();initAudio();showHistory();prompts();agentNote()
}
async function hostInfo(retries){
 try{const data=await (await fetch('about.json')).json();urls=data.urls||[];$('phone').hidden=!urls.length;
 agentReady=data.agent===true;agentNote();
 localLangs=data.speech||[];if(!listening)renderMic();
 if(!localLangs.length&&retries&&location.hostname==='127.0.0.1')setTimeout(()=>hostInfo(retries-1),1800)
 }catch{}
}
if(location.protocol.startsWith('http'))hostInfo(10);
window.addEventListener('pagehide',()=>{cancelPending();stopSound();stopMic()});
bookmark=readBookmark();
if(shared&&stops.length>1&&new Set(stops).size===stops.length)preview=true;
const sameLink=bookmark&&lang===bookmark.lang&&stops.map(x=>x.id).join()===bookmark.ids.join();
if(bookmark&&(!stops.length&&!param.has('lang')||sameLink))resumeWalk(bookmark);
else view();
})()
