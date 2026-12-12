import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js";
import { FilesetResolver, HandLandmarker } from "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14";

const $ = (id) => document.getElementById(id);
const video = $("cameraVideo"), handCanvas = $("handCanvas"), handCtx = handCanvas.getContext("2d");
let handLandmarker = null, cameraStream = null, lastVideoTime = -1, cameraOn = false;
let voiceOn = true, paused = false, lastGesture = "", lastGestureAt = 0, lastSwipeAt = 0, pinchWasDown = false;
let apiConfig = { endpoint: "", model: "", key: "" }, chatHistory = [];
let toastTimer;

function toast(message) {
  const el = $("toast"); el.textContent = message; el.classList.add("show");
  clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove("show"), 2600);
}
function setStatus(message) { $("systemStatus").textContent = message; }
function clock() { $("clock").textContent = new Date().toLocaleTimeString([], {hour12:false}); }
setInterval(clock, 1000); clock();

function addMessage(role, message) {
  const wrap = document.createElement("div"); wrap.className = `chat-message ${role}`;
  const meta = document.createElement("small"); meta.textContent = `${role === "user" ? "YOU" : "J.A.R.V.I.S."} / ${new Date().toLocaleTimeString([], {hour12:false})}`;
  const p = document.createElement("p"); p.textContent = message;
  wrap.append(meta, p); $("chatLog").append(wrap); $("chatLog").scrollTop = $("chatLog").scrollHeight;
}
function speak(text) {
  if (!voiceOn || !("speechSynthesis" in window)) return;
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.rate = 0.96; utterance.pitch = 0.88;
  const voices = speechSynthesis.getVoices();
  const preferred = voices.find(v => /en-GB/i.test(v.lang)) || voices.find(v => /en/i.test(v.lang));
  if (preferred) utterance.voice = preferred;
  speechSynthesis.speak(utterance);
}
function localReply(message) {
  const m = message.toLowerCase();
  if (/hello|hi jarvis|hey jarvis/.test(m)) return "At your service. All browser systems are standing by.";
  if (/time/.test(m)) return `The current time is ${new Date().toLocaleTimeString()}.`;
  if (/date|day/.test(m)) return `Today is ${new Date().toLocaleDateString(undefined,{weekday:"long",year:"numeric",month:"long",day:"numeric"})}.`;
  if (/status|system report/.test(m)) return `System report: interface operational. Camera ${cameraOn ? "online" : "offline"}. Hand tracking ${handLandmarker && cameraOn ? "ready" : "standby"}. AI connection ${apiConfig.key ? "configured" : "local fallback"}.`;
  if (/capabilit|what can you do/.test(m)) return "I can respond to chat, speak replies, listen for voice commands, and use your camera for hand tracking. Pinch to select, point to move the cursor, open your palm to wake the interface, and make a fist to pause tracking.";
  if (/thank/.test(m)) return "You're welcome. Always a pleasure.";
  return "I am running in local assistant mode. Open Settings to connect an OpenAI-compatible AI endpoint for more capable responses.";
}
async function askJarvis(message) {
  if (!message.trim()) return;
  addMessage("user", message); chatHistory.push({role:"user",content:message});
  $("assistantState").textContent = "Thinking...";
  let answer;
  if (apiConfig.endpoint && apiConfig.model && apiConfig.key) {
    try {
      const response = await fetch(apiConfig.endpoint, {
        method:"POST", headers:{"Content-Type":"application/json","Authorization":`Bearer ${apiConfig.key}`},
        body:JSON.stringify({model:apiConfig.model,messages:[{role:"system",content:"You are JARVIS, a concise, helpful, sophisticated personal AI assistant. Keep replies clear and friendly."},...chatHistory.slice(-12)]})
      });
      if (!response.ok) throw new Error(`AI provider returned ${response.status}`);
      const data = await response.json();
      answer = data.choices?.[0]?.message?.content || data.output_text || "I received an empty response.";
    } catch (err) { answer = `I couldn't reach the AI service: ${err.message}. Check your endpoint, key, and provider CORS settings.`; }
  } else answer = localReply(message);
  chatHistory.push({role:"assistant",content:answer});
  addMessage("jarvis", answer); $("assistantState").textContent = "Ready when you are.";
  $("coreMessage").textContent = "RESPONSE COMPLETE"; speak(answer);
}
$("chatForm").addEventListener("submit", e => { e.preventDefault(); const input=$("chatInput"); const value=input.value; input.value=""; askJarvis(value); });
document.querySelectorAll("[data-prompt]").forEach(b => b.addEventListener("click",()=>askJarvis(b.dataset.prompt)));
$("voiceToggle").addEventListener("click",()=>{voiceOn=!voiceOn;$("voiceToggle").innerHTML=voiceOn?"◖ VOICE ON":"◖ VOICE OFF";if(!voiceOn&&"speechSynthesis"in window)speechSynthesis.cancel();toast(`Voice output ${voiceOn?"enabled":"disabled"}.`);});

function setupReactor() {
  const canvas=$("reactor"), renderer=new THREE.WebGLRenderer({canvas,alpha:true,antialias:true});
  renderer.setPixelRatio(Math.min(devicePixelRatio,2));
  const scene=new THREE.Scene(), camera=new THREE.PerspectiveCamera(38,1,.1,100);camera.position.z=8;
  const group=new THREE.Group();scene.add(group);
  const blue=new THREE.MeshBasicMaterial({color:0x27dfff,wireframe:true,transparent:true,opacity:.8});
  const coreMat=new THREE.MeshBasicMaterial({color:0x9cf7ff,transparent:true,opacity:.85});
  const ringMat=new THREE.MeshBasicMaterial({color:0x149dff,transparent:true,opacity:.65});
  const sphere=new THREE.Mesh(new THREE.IcosahedronGeometry(1.25,2),blue);group.add(sphere);
  const inner=new THREE.Mesh(new THREE.IcosahedronGeometry(.66,1),coreMat);group.add(inner);
  for(let i=0;i<4;i++){const ring=new THREE.Mesh(new THREE.TorusGeometry(1.7+i*.22,.009,8,180),ringMat);ring.rotation.set(i*.7,i*.42,i*.3);group.add(ring);}
  const particles=new THREE.BufferGeometry(), count=900, positions=new Float32Array(count*3);
  for(let i=0;i<count;i++){const r=2.1+Math.random()*1.1,a=Math.random()*Math.PI*2,b=Math.acos(2*Math.random()-1);positions[i*3]=r*Math.sin(b)*Math.cos(a);positions[i*3+1]=r*Math.sin(b)*Math.sin(a);positions[i*3+2]=r*Math.cos(b);}
  particles.setAttribute("position",new THREE.BufferAttribute(positions,3));
  const points=new THREE.Points(particles,new THREE.PointsMaterial({color:0x42cfff,size:.018,transparent:true,opacity:.8}));group.add(points);
  const resize=()=>{const w=canvas.clientWidth||400,h=canvas.clientHeight||400;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();};new ResizeObserver(resize).observe(canvas);resize();
  function animate(t){requestAnimationFrame(animate);group.rotation.y=t*.00012;group.rotation.x=Math.sin(t*.0002)*.12;sphere.rotation.y=-t*.0002;inner.rotation.x=t*.0003;points.rotation.y=-t*.00004;renderer.render(scene,camera);}
  requestAnimationFrame(animate);
}
setupReactor();

async function initHandTracking() {
  if (handLandmarker) return;
  $("trackingValue").textContent="LOADING"; $("trackingMeter").style.width="45%";
  try {
    const vision=await FilesetResolver.forVisionTasks("https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm");
    handLandmarker=await HandLandmarker.createFromOptions(vision,{baseOptions:{modelAssetPath:"https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task",delegate:"GPU"},runningMode:"VIDEO",numHands:1});
    $("trackingValue").textContent="READY"; $("trackingMeter").style.width="100%";
  } catch(err) {
    handLandmarker=null; $("trackingValue").textContent="ERROR"; $("trackingMeter").style.width="0%";
    throw new Error("Hand tracking could not load. Check your internet connection and reload.");
  }
}
async function startCamera() {
  if (!navigator.mediaDevices?.getUserMedia) { toast("Camera access requires HTTPS or localhost in a supported browser."); return; }
  $("cameraStart").disabled=true;
  try {
    await initHandTracking();
    cameraStream=await navigator.mediaDevices.getUserMedia({video:{facingMode:"user",width:{ideal:640},height:{ideal:480}},audio:false});
    video.srcObject=cameraStream; await video.play(); cameraOn=true;
    $("cameraPlaceholder").style.display="none"; $("cameraValue").textContent="ONLINE"; $("cameraMeter").style.width="100%";
    $("cameraHint").textContent="LIVE / ON-DEVICE"; $("cameraStart").textContent="◎ CAMERA ENABLED"; $("cameraStart").disabled=false;
    $("trackingValue").textContent="ACTIVE"; $("coreMessage").textContent="GESTURE CONTROL ACTIVE"; $("assistantState").textContent="Watching for gestures.";
    setStatus("CAMERA LINK ACTIVE"); toast("Camera enabled. Show one hand to the camera."); detectLoop();
  } catch(err) {
    $("cameraStart").disabled=false; $("cameraStart").textContent="◎ ENABLE CAMERA";
    toast(err.message || "Camera permission was not granted.");
  }
}
$("cameraStart").addEventListener("click",startCamera);

function distance(a,b){return Math.hypot(a.x-b.x,a.y-b.y);}
function fingerUp(lm,tip,pip){return lm[tip].y<lm[pip].y;}
function classify(lm){
  const index=fingerUp(lm,8,6), middle=fingerUp(lm,12,10), ring=fingerUp(lm,16,14), pinky=fingerUp(lm,20,18);
  const pinch=distance(lm[4],lm[8])<.055;
  if(pinch)return "PINCH";
  if(index&&middle&&ring&&pinky)return "OPEN PALM";
  if(index&&!middle&&!ring&&!pinky)return "POINT";
  if(!index&&!middle&&!ring&&!pinky)return "FIST";
  return "TRACKING";
}
function drawHand(lm){
  const w=handCanvas.width,h=handCanvas.height;handCtx.clearRect(0,0,w,h);
  const links=[[0,1],[1,2],[2,3],[3,4],[0,5],[5,6],[6,7],[7,8],[5,9],[9,10],[10,11],[11,12],[9,13],[13,14],[14,15],[15,16],[13,17],[17,18],[18,19],[19,20],[0,17]];
  handCtx.strokeStyle="#4deaff";handCtx.lineWidth=3;handCtx.shadowColor="#4deaff";handCtx.shadowBlur=8;
  for(const [a,b] of links){handCtx.beginPath();handCtx.moveTo(lm[a].x*w,lm[a].y*h);handCtx.lineTo(lm[b].x*w,lm[b].y*h);handCtx.stroke();}
  handCtx.fillStyle="#e7ffff";for(const p of lm){handCtx.beginPath();handCtx.arc(p.x*w,p.y*h,3.2,0,Math.PI*2);handCtx.fill();}
}
function gestureAction(gesture,lm){
  const now=Date.now();
  if(gesture==="POINT"){
    const x=(1-lm[8].x)*100,y=lm[8].y*100;
    $("handCursor").style.display="block";$("handCursor").style.left=`${x}%`;$("handCursor").style.top=`${y}%`;
  }else $("handCursor").style.display="none";
  if(gesture==="OPEN PALM" && lastGesture!=="OPEN PALM" && now-lastGestureAt>1100){
    paused=false;$("coreMessage").textContent="INTERFACE AWAKE";$("assistantState").textContent="Gesture interface active.";toast("Interface activated.");
    lastGestureAt=now;
  }
  if(gesture==="FIST" && lastGesture!=="FIST" && now-lastGestureAt>1100){
    paused=true;$("coreMessage").textContent="GESTURE PAUSED";$("assistantState").textContent="Gesture control paused.";toast("Gesture control paused. Open your palm to resume.");lastGestureAt=now;
  }
  const pinch=gesture==="PINCH";
  if(pinch&&!pinchWasDown&&now-lastGestureAt>500){
    const x=1-lm[8].x,y=lm[8].y;
    const target=document.elementFromPoint(x*window.innerWidth,y*window.innerHeight);
    if(target){const clickable=target.closest("button");if(clickable&&!clickable.disabled)clickable.click();}
    else toast("Pinch detected.");
    lastGestureAt=now;
  }
  pinchWasDown=pinch;
  if(gesture==="TRACKING"&&lastGesture==="TRACKING"){}
  lastGesture=gesture;
  $("coreMessage").textContent=paused?"GESTURE PAUSED":gesture;
}
function detectLoop(){
  if(!cameraOn)return;
  if(video.readyState>=2&&video.currentTime!==lastVideoTime){
    lastVideoTime=video.currentTime;
    handCanvas.width=video.videoWidth;handCanvas.height=video.videoHeight;
    const result=handLandmarker.detectForVideo(video,performance.now());
    if(result.landmarks?.length){
      const lm=result.landmarks[0];drawHand(lm);
      const gesture=classify(lm);
      if(!paused)gestureAction(gesture,lm);
      else if(gesture==="OPEN PALM")gestureAction(gesture,lm);
      $("trackingValue").textContent=paused?"PAUSED":gesture;
    }else{handCtx.clearRect(0,0,handCanvas.width,handCanvas.height);$("handCursor").style.display="none";$("trackingValue").textContent="SEARCHING";}
  }
  requestAnimationFrame(detectLoop);
}

const SpeechRecognition=window.SpeechRecognition||window.webkitSpeechRecognition;
let recognition=null, listening=false;
function startListening(){
  if(!SpeechRecognition){toast("Voice recognition is not supported in this browser. Try Chrome.");return;}
  if(listening){recognition.stop();return;}
  recognition=new SpeechRecognition();recognition.lang="en-US";recognition.interimResults=false;recognition.continuous=false;
  recognition.onstart=()=>{listening=true;$("assistantState").textContent="Listening...";toast("Listening for your command.");};
  recognition.onresult=e=>{const text=e.results[0][0].transcript;$("chatInput").value=text;askJarvis(text);};
  recognition.onerror=e=>toast(`Voice input: ${e.error}`);
  recognition.onend=()=>{listening=false;$("assistantState").textContent="Ready when you are.";};
  recognition.start();
}
$("coreMessage").addEventListener("click",()=>{});
document.addEventListener("keydown",e=>{if(e.code==="Space"&&e.target.tagName!=="INPUT"&&e.target.tagName!=="TEXTAREA"){e.preventDefault();startListening();}});
$("settingsOpen").addEventListener("click",()=>$("settingsModal").hidden=false);
$("settingsClose").addEventListener("click",()=>$("settingsModal").hidden=true);
$("settingsModal").addEventListener("click",e=>{if(e.target===$("settingsModal"))$("settingsModal").hidden=true;});
$("saveSettings").addEventListener("click",()=>{
  apiConfig={endpoint:$("apiEndpoint").value.trim(),model:$("apiModel").value.trim(),key:$("apiKey").value.trim()};
  $("aiValue").textContent=apiConfig.key?"CONNECTED":"LOCAL MODE";$("aiMeter").style.width=apiConfig.key?"100%":"20%";
  $("settingsModal").hidden=true;toast(apiConfig.key?"AI settings active for this session.":"Local assistant mode selected.");
});
$("clearApi").addEventListener("click",()=>{$("apiEndpoint").value="";$("apiModel").value="";$("apiKey").value="";apiConfig={endpoint:"",model:"",key:""};$("aiValue").textContent="LOCAL MODE";$("aiMeter").style.width="20%";toast("API settings cleared.");});
$("togglePanels").addEventListener("click",()=>document.body.classList.toggle("panels-hidden"));
$("fullscreenBtn").addEventListener("click",async()=>{try{if(!document.fullscreenElement)await document.documentElement.requestFullscreen();else await document.exitFullscreen();}catch{toast("Fullscreen is unavailable in this browser.");}});
if("serviceWorker"in navigator && location.protocol.startsWith("http")) window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(()=>{}));
