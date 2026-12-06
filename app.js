const $=s=>document.querySelector(s),$$=s=>document.querySelectorAll(s);
const KEY="ap-motion-projects-v2";let projects=load(),photo=null,photoUrl=null,animationFrame=null,activeStream=null,activeRecorder=null,lastVideoUrl=null,generationMode="ai",voiceBlob=null,micRecorder=null,micStream=null,micChunks=[];
function load(){try{return JSON.parse(localStorage.getItem(KEY)||"[]")}catch{return[]}}
function save(){localStorage.setItem(KEY,JSON.stringify(projects));counts()}
function counts(){$("#projectCount").textContent=projects.length;$("#librarySummary").textContent=projects.length+" saved video"+(projects.length===1?"":"s")}
function toast(m){const t=$("#toast");t.textContent=m;t.classList.add("show");clearTimeout(window.toastTimer);window.toastTimer=setTimeout(()=>t.classList.remove("show"),3000)}
function nav(p){$$(".page").forEach(x=>x.classList.remove("active-page"));$("#"+p+"Page").classList.add("active-page");$$(".nav-item").forEach(x=>x.classList.toggle("active",x.dataset.page===p));$("#crumb").textContent=p==="create"?"Create video":p==="library"?"My videos":"Settings";$("#sidebar").classList.remove("open");if(p==="library")renderProjects();window.scrollTo({top:0,behavior:"smooth"})}
$$(".nav-item").forEach(b=>b.addEventListener("click",()=>nav(b.dataset.page)));$("#menuBtn").addEventListener("click",()=>$("#sidebar").classList.toggle("open"));
$("#imageInput").addEventListener("change",e=>{const f=e.target.files[0];if(!f)return;if(!/^image\/(png|jpeg|webp)$/.test(f.type)||f.size>4*1024*1024){toast("Choose a JPG, PNG or WEBP image under 4 MB.");return}const reader=new FileReader();reader.onload=()=>{photo=new Image();photo.onload=()=>{photoUrl=reader.result;$("#previewImg").src=photoUrl;$("#imageName").textContent=f.name;$("#imageSize").textContent=(f.size/1048576).toFixed(1)+" MB";$("#imagePreview").classList.remove("hidden");$("#uploadBtn").classList.add("hidden");$("#previewPlaceholder").classList.add("hidden");drawStill()};photo.src=reader.result};reader.readAsDataURL(f)});
$("#uploadBtn").addEventListener("click",()=>$("#imageInput").click());
$("#removeImage").addEventListener("click",()=>{photo=null;photoUrl=null;$("#imageInput").value="";$("#imagePreview").classList.add("hidden");$("#uploadBtn").classList.remove("hidden");$("#previewPlaceholder").classList.remove("hidden");const c=$("#videoCanvas");c.dataset.ready="false";c.getContext("2d").clearRect(0,0,c.width,c.height)});
document.querySelectorAll(".mode-tab").forEach(b=>b.addEventListener("click",()=>{generationMode=b.dataset.mode;document.querySelectorAll(".mode-tab").forEach(x=>x.classList.toggle("selected",x===b));$("#uploadBlock").classList.remove("hidden");$("#generateBtn").innerHTML=generationMode==="ai"?"Generate free AI video <span>↗</span>":"Create local video <span>↗</span>";toast(generationMode==="ai"?"LTX-2.3 free image-to-video selected.":"Local photo motion selected.")}));
$("#ideaBtn")?.addEventListener("click",()=>{const sample="A cinematic scene at sunset, warm golden light across a quiet coastal town, slow camera movement, realistic atmosphere.";if(generationMode==="seedance")$("#prompt").value=sample;else $("#imagePrompt").value="Slow cinematic push-in toward the front entrance, gentle side-to-side camera drift, subtle sunlight moving across the walls, natural realistic atmosphere.";toast("Example prompt added.")});
$("#ratio").addEventListener("change",()=>{const r=$("#ratio").value;$("#frameRatio").textContent=r;const c=$("#videoCanvas");c.width=r==="9:16"?720:r==="1:1"?720:r==="4:3"?960:1280;c.height=r==="9:16"?1280:r==="1:1"?720:r==="4:3"?720:720;drawStill()});
function cover(ctx,img,w,h,zoom=1,pan=0){const s=Math.max(w/img.width,h/img.height)*zoom,iw=img.width*s,ih=img.height*s;ctx.drawImage(img,(w-iw)/2+pan*(w-iw)*.35,(h-ih)/2,iw,ih)}
function drawStill(){if(!photo)return;const c=$("#videoCanvas"),ctx=c.getContext("2d");ctx.clearRect(0,0,c.width,c.height);cover(ctx,photo,c.width,c.height,1);c.dataset.ready="true"}
$("#generateBtn").addEventListener("click",async()=>{const prompt=$("#imagePrompt").value.trim();if(!photo){toast("Upload your photo first.");return}if(!prompt){toast("Describe the movement first.");return}if(generationMode==="ai"){await generateAiVideo(prompt);return}if(!window.MediaRecorder||!HTMLCanvasElement.prototype.captureStream){toast("Your browser does not support local video recording. Try Chrome.");return}await renderVideo(prompt)});

function findGeneratedVideo(value){
 if(!value)return null;
 if(typeof value==="string")return value;
 if(Array.isArray(value)){for(const item of value){const found=findGeneratedVideo(item);if(found)return found}return null}
 if(typeof value==="object"){for(const key of ["url","video","path","value","data"]){if(value[key]){const found=findGeneratedVideo(value[key]);if(found)return found}}}
 return null;
}
async function publishAiVideo(videoUrl,prompt,durationSeconds,modelName){
 let finalUrl=videoUrl;
 if(voiceBlob){$("#renderStatus").textContent="Adding your uploaded voice track…";const mixedBlob=await muxVideoWithAudio(videoUrl,voiceBlob);finalUrl=URL.createObjectURL(mixedBlob);}
 let video=$("#aiResultVideo");if(!video){video=document.createElement("video");video.id="aiResultVideo";video.controls=true;video.playsInline=true;video.style.cssText="position:absolute;inset:0;width:100%;height:100%;object-fit:contain;background:#05070b;z-index:2";$("#previewFrame").appendChild(video)}
 video.src=finalUrl;video.classList.remove("hidden");$("#previewPlaceholder").classList.add("hidden");
 const link=$("#downloadLink");link.href=finalUrl;link.download="ap-ai-video-with-audio.mp4";link.classList.remove("hidden");
 $("#renderStatus").textContent=modelName+" · video and synchronized audio ready";$("#renderPercent").textContent="Ready";$("#progressBar").style.width="100%";
 projects.unshift({id:Date.now(),title:prompt.slice(0,60),prompt,seconds:durationSeconds,ratio:$("#ratio").value,language:voiceBlob?"AI video + uploaded voice":"AI video · generated synchronized audio",style:modelName,date:new Date().toISOString()});projects=projects.slice(0,50);save();toast(modelName+" generated your "+durationSeconds+" second video with audio.");
}
async function runHfProvider(space,endpoint,args,label){
 const {Client}=await import("https://cdn.jsdelivr.net/npm/@gradio/client/dist/index.min.js");
 const hfToken=($("#hfTokenInput")?.value||"").trim();
 if(hfToken&&!hfToken.startsWith("hf_"))throw new Error("Hugging Face token must start with hf_. Check the token and try again.");
 const options={events:["status","data"]};
 if(hfToken)options.token=hfToken;
 const client=await Client.connect(space,options);
 const job=client.submit(endpoint,args);
 let result=null,lastStatus="";
 for await(const message of job){
  if(message.type==="status"){
   const stage=message.stage||"";
   const position=Number.isFinite(message.position)?" · queue position "+message.position:"";
   lastStatus=label+" "+stage+(position?position:"")+(message.message?": "+message.message:"");
   $("#renderStatus").textContent=lastStatus+"…";
   $("#renderPercent").textContent=stage==="error"?"Failed":"Working";
   if(stage==="error")throw new Error(lastStatus);
  }
  if(message.type==="data"&&message.data!=null)result=message.data;
 }
 if(!result)throw new Error(label+" queue ended without returning a video. "+(lastStatus||"The Space sent no result event."));
 return result;
}
function resolveHfVideo(value,space){
 let url=findGeneratedVideo(value);
 if(!url)throw new Error("The Space returned no video file.");
 if(/^data:video\//i.test(url)||/^https?:\/\//i.test(url)||/^blob:/i.test(url))return url;
 return "https://"+space.replace("/","-").toLowerCase()+".hf.space/gradio_api/file="+url;
}
async function publishAiVideo(videoUrl,prompt,durationSeconds,modelName){
 let finalUrl=videoUrl;
 if(/^data:video\//i.test(finalUrl)){const blob=await (await fetch(finalUrl)).blob();finalUrl=URL.createObjectURL(blob);}
 if(voiceBlob){$("#renderStatus").textContent="Adding your uploaded voice track…";const mixedBlob=await muxVideoWithAudio(finalUrl,voiceBlob);finalUrl=URL.createObjectURL(mixedBlob);}
 let video=$("#aiResultVideo");if(!video){video=document.createElement("video");video.id="aiResultVideo";video.controls=true;video.playsInline=true;video.style.cssText="position:absolute;inset:0;width:100%;height:100%;object-fit:contain;background:#05070b;z-index:2";$("#previewFrame").appendChild(video)}
 video.src=finalUrl;video.classList.remove("hidden");$("#previewPlaceholder").classList.add("hidden");
 const link=$("#downloadLink");link.href=finalUrl;link.download="ap-ai-video-with-audio.mp4";link.classList.remove("hidden");
 $("#renderStatus").textContent=modelName+" · video + synchronized audio ready";$("#renderPercent").textContent="Ready";$("#progressBar").style.width="100%";
 projects.unshift({id:Date.now(),title:prompt.slice(0,60),prompt,seconds:durationSeconds,ratio:$("#ratio").value,language:voiceBlob?"AI video + uploaded voice":"AI video · generated synchronized audio",style:modelName,date:new Date().toISOString()});projects=projects.slice(0,50);save();toast(modelName+" generated your "+durationSeconds+" second video with audio.");
}
async function runProviderWithTimeout(provider,timeoutMs){
 let timer;
 try{return await Promise.race([provider.run(),new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error("Connection/generation timed out after "+Math.ceil(timeoutMs/1000)+" seconds. Skipping this engine.")),timeoutMs)})])}
 finally{if(timer)clearTimeout(timer)}
}
async function generateAiVideo(prompt){
 const generationDeadline=Date.now()+5*60*1000;
 const button=$("#generateBtn"),durationSeconds=Math.min(10,Math.max(1,Number($("#duration").value)||10));
 button.disabled=true;button.textContent="Connecting to Hugging Face…";$("#renderProgress").classList.remove("hidden");$("#downloadLink").classList.add("hidden");$("#renderStatus").textContent="Connecting to Hugging Face AI providers…";$("#renderPercent").textContent="Starting";$("#progressBar").style.width="3%";
 const file=$("#imageInput").files?.[0],failures=[];
 if(!file){button.disabled=false;button.innerHTML="Generate AI video <span>↗</span>";throw new Error("Please reselect your image and try again.");}
 const seed=Math.floor(Math.random()*2147483647),ratio=photo.width/photo.height;
 const canvas=ratio>1.55?"960x544 · 16:9 fast":ratio>1.12?"768x576 · 4:3 fast":ratio<0.62?"544x960 · 9:16 fast":ratio<0.86?"576x768 · 3:4 fast":"544x544 · 1:1 fast";
 const styledPrompt=prompt+"\nVisual direction: "+$("#style").value+". Preserve the main subject and create smooth, physically plausible cinematic motion. Audio: generate synchronized stereo sound throughout the scene, including natural ambience, sound effects, and dialogue if requested. Do not return silent video.";
 const {handle_file}=await import("https://cdn.jsdelivr.net/npm/@gradio/client/dist/index.min.js");
 const image=handle_file(file);
 const ltx25Dims=ratio>1.2?[832,1472]:ratio<0.85?[1472,832]:[1024,1024];
 const providers=[
  {name:"LTX-2.3 Official · Audio/Video",timeout:60*1000,run:async()=>{
   const out=await runHfProvider("Lightricks/LTX-2-3","/generate_video",[image,styledPrompt,durationSeconds,false,seed,true,ratio>1.2?512:768,ratio>1.2?768:512],"LTX-2.3 Official");
   return {url:resolveHfVideo(Array.isArray(out)?out[0]:out,"Lightricks/LTX-2-3"),duration:durationSeconds};
  }},
  {name:"LTX-2.5 Official · Audio/Video",timeout:60*1000,run:async()=>{
   const clipDuration=Math.min(5,durationSeconds),[height,width]=ltx25Dims;
   const out=await runHfProvider("Lightricks/LTX-2.5","/run",[styledPrompt,image,height,width,clipDuration,seed,"conv",false,true,false],"LTX-2.5 Official");
   return {url:resolveHfVideo(Array.isArray(out)?out[0]:out,"Lightricks/LTX-2-5"),duration:clipDuration};
  }},
  {name:"MiniMax H3 · Official Community Space",timeout:60*1000,run:async()=>{
   const out=await runHfProvider("multimodalart/minimax-h3","/generate",[styledPrompt,image,null,canvas,durationSeconds,28,seed,false],"MiniMax H3");
   return {url:resolveHfVideo(Array.isArray(out)?out[0]:out,"multimodalart/minimax-h3"),duration:durationSeconds};
  }},
  {name:"MiniMax H3 · Independent Space",timeout:60*1000,run:async()=>{
   const out=await runHfProvider("ks2047/minimax-h3","/generate",[styledPrompt,image,null,canvas,durationSeconds,28,seed],"MiniMax H3 Independent");
   return {url:resolveHfVideo(Array.isArray(out)?out[0]:out,"ks2047/minimax-h3"),duration:durationSeconds};
  }},
  {name:"MiniMax H3 · Reference Space",timeout:60*1000,run:async()=>{
   const out=await runHfProvider("multimodalart/minimax-h3-reference","/generate",[styledPrompt,image,null,null,canvas,null,null,null,null,null,null,null,null,null,null,true,durationSeconds,28,seed,false],"MiniMax H3 Reference");
   return {url:resolveHfVideo(Array.isArray(out)?out[0]:out,"multimodalart/minimax-h3-reference"),duration:durationSeconds};
  }}
 ];
 try{
  for(let i=0;i<providers.length;i++){
   const remaining=generationDeadline-Date.now();
   if(remaining<=0){failures.push("Overall 5-minute generation limit reached.");break;}
   const provider=providers[i];
   $("#renderStatus").textContent="Trying "+provider.name+" ("+(i+1)+"/"+providers.length+")…";
   $("#renderPercent").textContent="Engine "+(i+1)+"/"+providers.length;
   $("#progressBar").style.width=(5+i*(85/providers.length))+"%";
   try{
    const generated=await runProviderWithTimeout(provider,Math.min(provider.timeout,remaining));
    await publishAiVideo(generated.url,prompt,generated.duration,provider.name);
    return;
   }catch(error){
    const message=error?.message||String(error)||"Unknown provider error";
    failures.push(provider.name+": "+message);
    console.warn("[AP Studio] Provider failed:",provider.name,message);
    if(/zero.?gpu quota|exceeded.*quota|quota.*exceeded|requested vs.*left|more quota/i.test(message)){
     const tokenAdded=Boolean(($("#hfTokenInput")?.value||"").trim());
     const help=tokenAdded
      ?"Your Hugging Face account quota is also exhausted. Wait for its daily reset; other Spaces use the same account quota."
      :"Add your own Hugging Face read token above. Anonymous GPU quota is smaller; a free signed-in account may have a larger daily allowance.";
     $("#renderStatus").textContent="Hugging Face daily GPU quota is too low for this request. "+help;
     $("#renderPercent").textContent="Quota limit";
     $("#progressBar").style.width="100%";
     toast("Generation stopped to avoid wasting your remaining GPU quota. "+help);
     return;
    }
   }
  }
  const details=failures.join(" | ");
  $("#renderStatus").textContent="No free AI engine completed within 5 minutes. Details: "+details.slice(0,300);
  $("#renderPercent").textContent="Retry";$("#progressBar").style.width="100%";
  toast("All free AI engines failed. "+details.slice(0,420));console.error("[AP Studio] All provider attempts failed",failures);
 }finally{
  button.disabled=false;button.innerHTML="Generate AI video <span>↗</span>";
 }
}
async function muxVideoWithAudio(sourceUrl,audioBlob){
 const response=await fetch(sourceUrl.startsWith("blob:")||sourceUrl.startsWith("data:")?sourceUrl:"/api/video?url="+encodeURIComponent(sourceUrl));
 if(!response.ok)throw new Error("Could not prepare the AI video for audio mixing ("+response.status+"). Please retry.");
 const videoBlob=await response.blob(),videoUrl=URL.createObjectURL(videoBlob),audioUrl=URL.createObjectURL(audioBlob);
 const video=document.createElement("video");video.src=videoUrl;video.muted=true;video.playsInline=true;video.preload="auto";
 await new Promise((resolve,reject)=>{video.onloadedmetadata=resolve;video.onerror=()=>reject(new Error("Could not read the generated video."))});
 const canvas=document.createElement("canvas");canvas.width=Math.min(video.videoWidth||1280,1280);canvas.height=Math.round(canvas.width*(video.videoHeight||720)/(video.videoWidth||1280));
 const ctx=canvas.getContext("2d"),stream=canvas.captureStream(24),AC=window.AudioContext||window.webkitAudioContext;
 if(!AC)throw new Error("Audio mixing is not supported in this browser.");
 const ac=new AC(),audio=document.createElement("audio");audio.src=audioUrl;audio.preload="auto";
 const source=ac.createMediaElementSource(audio),gain=ac.createGain(),dest=ac.createMediaStreamDestination();gain.gain.value=.95;source.connect(gain);gain.connect(dest);gain.connect(ac.destination);
 dest.stream.getAudioTracks().forEach(track=>stream.addTrack(track));
 const mime=["video/webm;codecs=vp9,opus","video/webm;codecs=vp8,opus","video/webm"].find(x=>MediaRecorder.isTypeSupported(x));
 if(!mime)throw new Error("This browser cannot export a video with audio. Please use Chrome.");
 const chunks=[],recorder=new MediaRecorder(stream,{mimeType:mime,videoBitsPerSecond:3500000});
 const finished=new Promise((resolve,reject)=>{recorder.onstop=resolve;recorder.onerror=()=>reject(new Error("Audio/video export failed."))});
 let raf=0;const draw=()=>{if(video.readyState>=2){ctx.drawImage(video,0,0,canvas.width,canvas.height)}if(!video.ended)raf=requestAnimationFrame(draw)};
 recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};
 await ac.resume();draw();recorder.start(250);await Promise.all([video.play(),audio.play()]);
 await new Promise(resolve=>{video.onended=resolve;video.onerror=resolve});
 if(recorder.state!=="inactive")recorder.stop();await finished;
 cancelAnimationFrame(raf);stream.getTracks().forEach(t=>t.stop());await ac.close();URL.revokeObjectURL(videoUrl);URL.revokeObjectURL(audioUrl);
 return new Blob(chunks,{type:mime});
}
function setupVoiceRecording(){
 const input=$("#voiceInput"),record=$("#recordVoiceBtn"),status=$("#voiceStatus");
 input?.addEventListener("change",e=>{const f=e.target.files?.[0];if(!f)return;if(!f.type.startsWith("audio/")){toast("Choose an audio file.");return}voiceBlob=f;status.textContent="Voice audio ready: "+f.name;});
 record?.addEventListener("click",async()=>{
  if(micRecorder&&micRecorder.state==="recording"){micRecorder.stop();record.textContent="Record Tamil voice";record.classList.remove("recording");status.textContent="Saving your recording…";return}
  if(!navigator.mediaDevices?.getUserMedia||!window.MediaRecorder){toast("Microphone recording is not supported. Upload an audio file instead.");return}
  try{micStream=await navigator.mediaDevices.getUserMedia({audio:true});micChunks=[];micRecorder=new MediaRecorder(micStream);micRecorder.ondataavailable=e=>{if(e.data.size)micChunks.push(e.data)};micRecorder.onstop=()=>{voiceBlob=new Blob(micChunks,{type:micRecorder.mimeType||"audio/webm"});micStream.getTracks().forEach(t=>t.stop());micStream=null;status.textContent="Your voice recording is ready to add.";};micRecorder.start();record.textContent="Stop recording";record.classList.add("recording");status.textContent="Recording… speak in Tamil now."; }catch{toast("Please allow microphone access, or upload a voice recording.");}
 });
}
// Legacy microphone recorder is intentionally no longer initialized.\n
function makeAudio(){const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return null;const ac=new AC(),dest=ac.createMediaStreamDestination(),master=ac.createGain();master.gain.value=.11;master.connect(dest);master.connect(ac.destination);let oscillators=[];if($("#musicToggle").checked){[110,164.81,220].forEach((hz,i)=>{const o=ac.createOscillator(),g=ac.createGain();o.type="sine";o.frequency.value=hz;g.gain.value=i===0?.13:.045;o.connect(g);g.connect(master);o.start();oscillators.push(o)})}let sfxTimer=null;if($("#sfxToggle").checked){const tick=()=>{const o=ac.createOscillator(),g=ac.createGain();o.type="sine";o.frequency.setValueAtTime(620,ac.currentTime);o.frequency.exponentialRampToValueAtTime(240,ac.currentTime+.18);g.gain.setValueAtTime(.0001,ac.currentTime);g.gain.exponentialRampToValueAtTime(.17,ac.currentTime+.02);g.gain.exponentialRampToValueAtTime(.0001,ac.currentTime+.22);o.connect(g);g.connect(master);o.start();o.stop(ac.currentTime+.23)};sfxTimer=setInterval(tick,3600)}return{ac,stream:dest.stream,stop(){oscillators.forEach(o=>{try{o.stop()}catch{}});if(sfxTimer)clearInterval(sfxTimer);ac.close()}}}
function getNarrationText(prompt){const match=prompt.match(/(?:narration|voiceover|voice over)\\s*:\\s*([\\s\\S]+)/i);return (match?match[1]:prompt).trim().slice(0,1800)}
function speak(text,lang){if(!text||!window.speechSynthesis)throw new Error("Speech generation is not supported in this browser.");window.speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(text);u.lang=lang;u.rate=0.96;u.pitch=1;const voices=speechSynthesis.getVoices();const base=lang.split("-")[0];u.voice=voices.find(v=>v.lang.toLowerCase()===lang.toLowerCase())||voices.find(v=>v.lang.toLowerCase().startsWith(base));u.onstart=()=>$("#voiceStatus").textContent="Speaking your prompt with the selected device voice…";u.onend=()=>$("#voiceStatus").textContent="Voice preview finished. Note: the downloaded AI video does not contain this audio.";u.onerror=()=>$("#voiceStatus").textContent="Could not play this voice. Check whether your device has this language voice installed.";speechSynthesis.speak(u)}
function previewPromptVoice(){const prompt=$("#imagePrompt").value.trim();if(!prompt){toast("Enter your prompt first.");return}try{speak(getNarrationText(prompt),$("#language").value)}catch(e){toast(e.message)}}
$("#previewVoiceBtn")?.addEventListener("click",previewPromptVoice);
async function renderVideo(prompt,isFallback=false){const c=$("#videoCanvas"),ctx=c.getContext("2d"),seconds=Number($("#duration").value),fps=24,stream=c.captureStream(fps),audio=makeAudio();if(audio){audio.ac.resume().catch(()=>{});audio.stream.getAudioTracks().forEach(t=>stream.addTrack(t));}let mime=["video/webm;codecs=vp9,opus","video/webm;codecs=vp8,opus","video/webm"].find(x=>MediaRecorder.isTypeSupported(x));if(!mime){toast("WebM export is not supported by this browser.");if(audio)audio.stop();return}const chunks=[];const recorder=new MediaRecorder(stream,{mimeType:mime,videoBitsPerSecond:4500000});activeRecorder=recorder;activeStream=stream;recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};const done=new Promise(resolve=>recorder.onstop=resolve);$("#renderProgress").classList.remove("hidden");$("#downloadLink").classList.add("hidden");$("#generateBtn").disabled=true;$("#renderStatus").textContent=isFallback?"Creating fallback photo-motion video with audio…":"Animating your photo…";recorder.start(250);const start=performance.now();function frame(now){const elapsed=(now-start)/1000,t=Math.min(elapsed/seconds,1),zoom=1+0.14*t,pan=Math.sin(t*Math.PI*2)*.07;ctx.clearRect(0,0,c.width,c.height);cover(ctx,photo,c.width,c.height,zoom,pan);const shade=ctx.createLinearGradient(0,c.height*.55,0,c.height);shade.addColorStop(0,"transparent");shade.addColorStop(1,"rgba(0,0,0,.30)");ctx.fillStyle=shade;ctx.fillRect(0,0,c.width,c.height);$("#renderPercent").textContent=Math.round(t*100)+"%";$("#progressBar").style.width=(t*100)+"%";if(t<1){animationFrame=requestAnimationFrame(frame)}else{recorder.stop()}}animationFrame=requestAnimationFrame(frame);await done;if(audio)audio.stop();stream.getTracks().forEach(t=>t.stop());activeRecorder=null;activeStream=null;$("#generateBtn").disabled=false;const blob=new Blob(chunks,{type:mime}),url=URL.createObjectURL(blob);if(lastVideoUrl)URL.revokeObjectURL(lastVideoUrl);lastVideoUrl=url;const a=$("#downloadLink");a.href=url;a.download="ap-video-"+Date.now()+".webm";a.classList.remove("hidden");$("#renderStatus").textContent="Your video is ready";$("#renderPercent").textContent="100%";const item={id:Date.now(),title:prompt.slice(0,60),prompt,seconds,ratio:$("#ratio").value,language:$("#language").value,style:isFallback?"Local fallback · photo motion + ambient audio":"Photo animation",date:new Date().toISOString(),size:blob.size};projects.unshift(item);projects=projects.slice(0,50);save();toast(isFallback?"Backup video ready with ambient audio. Tap Download to save it.":"Video ready. Tap Download to save it.");}
function renderProjects(){counts();const grid=$("#projectGrid");if(!projects.length){grid.innerHTML='<div class="empty-state"><div>▤</div><h3>No videos yet</h3><p>Your created videos will be listed here after rendering.</p><button class="generate-btn" id="emptyCreateBtn">Create your first video ↗</button></div>';$("#emptyCreateBtn").onclick=()=>nav("create");return}grid.innerHTML=projects.map(p=>'<article class="project-card"><div class="project-thumb">▶</div><h3>'+esc(p.title)+'</h3><p>'+esc(p.prompt)+'</p><div class="project-meta"><span>'+p.seconds+'s · '+p.ratio+' · '+esc(p.language||"")+'</span><span>'+new Date(p.date).toLocaleDateString()+'</span></div></article>').join("")}
function esc(s){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
$("#newProjectBtn").onclick=()=>nav("create");$("#emptyCreateBtn")?.addEventListener("click",()=>nav("create"));$("#clearProjectsBtn").onclick=()=>{if(confirm("Clear saved video history? Downloaded videos are not affected.")){projects=[];save();renderProjects();toast("History cleared.")}};$("#helpBtn").onclick=()=>toast("LTX-2.3 is the free AI image-to-video engine. Local mode creates a browser animation.");setupVoiceRecording();counts();drawStill();
