/* 台中建築島片頭樣本：外太空 → 地球 → 台灣 → 台中建築島，全程約 16 秒（台南 v3 約 8 秒的兩倍）
   地球：NASA Blue Marble（GIBS）真實衛星貼圖 + 雲層 + 大氣光暈 + 晝夜明暗；台灣：貼合球面的地形網格（真實高程）。
   音樂沿用台南開場的原創 WebAudio 交響樂，時間拉長為兩倍。 */
import * as THREE from './three.module.js';

const TOTAL = 16.0;          // 秒
const STAGE_S = 4.0;         // 每段 4 秒（原版 2 秒）
const STAGES = [['外太空','OUTER SPACE'],['地球','EARTH'],['台灣','TAIWAN'],['台中建築島','TAICHUNG ISLAND']];
const R = 100;
const D2R = Math.PI/180;
const TW = {lon0:118.5, lon1:123.5, lat0:21.3, lat1:26.0};   // 台灣高解析貼圖範圍
const TAICHUNG = {lat:24.15, lon:120.67};

const $ = id => document.getElementById(id);
const overlay=$('intro3d'), label=$('introLabel'), sub=$('introSub'), startBtn=$('introStart'),
      skipBtn=$('introSkip'), title=$('introTitle'), speedCv=$('speed'),
      islandWrap=$('islandWrap'), islandImg=$('islandImg'), flash=$('flash');
const Q = new URLSearchParams(location.search);
const portrait = innerHeight > innerWidth;
islandImg.src = portrait ? './assets/taichung_island_desktop.jpg' : './assets/taichung_island_desktop.jpg';

let finished=false, started=false, audioCtx=null, simT=null;
const timeline=[]; // 記錄階段切換時間
window.__intro = {ready:false, done:false, t:0, stage:-1, errors:[]};

/* ---------- 原創交響樂（台南版旋律，時間 ×2 → 約 16 秒，尾音到 19 秒） ---------- */
function symphony(){
 const AC=window.AudioContext||window.webkitAudioContext; if(!AC) return;
 try{ audioCtx=new AC(); }catch(e){ return; }
 const ctx=audioCtx, t0=ctx.currentTime+0.05, K=1.9;
 const master=ctx.createGain(); master.gain.setValueAtTime(0.0001,t0);
 master.gain.exponentialRampToValueAtTime(0.5,t0+6.5*K);
 master.gain.setValueAtTime(0.5,t0+15.2);
 master.gain.exponentialRampToValueAtTime(0.0001,t0+18.6);
 const comp=ctx.createDynamicsCompressor(); master.connect(comp); comp.connect(ctx.destination);
 const verb=ctx.createConvolver(); const len=Math.floor(ctx.sampleRate*2.6), imp=ctx.createBuffer(2,len,ctx.sampleRate);
 for(let c=0;c<2;c++){const d=imp.getChannelData(c); for(let i=0;i<len;i++) d[i]=(Math.random()*2-1)*Math.pow(1-i/len,2.6);}
 verb.buffer=imp; const wet=ctx.createGain(); wet.gain.value=0.35; verb.connect(wet); wet.connect(master);
 const bus=ctx.createGain(); bus.connect(master); bus.connect(verb);
 const F=m=>440*Math.pow(2,(m-69)/12);
 function tone(midi,start,dur,type,vol,attack=0.4,detune=0){
  start*=K; dur*=K; attack*=K;
  const o=ctx.createOscillator(), g=ctx.createGain(), f=ctx.createBiquadFilter();
  o.type=type; o.frequency.value=F(midi); o.detune.value=detune;
  f.type='lowpass'; f.frequency.setValueAtTime(type==='sawtooth'?900:2400,t0+start);
  f.frequency.linearRampToValueAtTime(type==='sawtooth'?2600:2400,t0+start+dur);
  g.gain.setValueAtTime(0.0001,t0+start); g.gain.exponentialRampToValueAtTime(vol,t0+start+attack);
  g.gain.setValueAtTime(vol,t0+start+Math.max(0.1,dur-0.4)); g.gain.exponentialRampToValueAtTime(0.0001,t0+start+dur);
  o.connect(f); f.connect(g); g.connect(bus); o.start(t0+start); o.stop(t0+start+dur+0.1);
 }
 const strings=(n,s,d,v)=>n.forEach(m=>{tone(m,s,d,'sawtooth',v,0.7,-6);tone(m,s,d,'sawtooth',v,0.7,6);tone(m+12,s,d,'triangle',v*0.5,0.9);});
 const brass=(n,s,d,v)=>n.forEach(m=>{tone(m,s,d,'sawtooth',v,0.18);tone(m,s,d,'square',v*0.35,0.18);});
 function timpani(start,vol,roll=false){
  start*=K; const hits=roll?18:1;
  for(let i=0;i<hits;i++){const s=start+i*0.11, v=vol*(roll?0.35+0.65*i/hits:1);
   const o=ctx.createOscillator(), g=ctx.createGain(); o.type='sine';
   o.frequency.setValueAtTime(98,t0+s); o.frequency.exponentialRampToValueAtTime(49,t0+s+0.4);
   g.gain.setValueAtTime(v,t0+s); g.gain.exponentialRampToValueAtTime(0.0001,t0+s+0.6);
   o.connect(g); g.connect(bus); o.start(t0+s); o.stop(t0+s+0.65);}
 }
 function cymbal(start,dur,vol){
  start*=K; dur*=K;
  const n=ctx.createBufferSource(), buf=ctx.createBuffer(1,Math.floor(ctx.sampleRate*dur),ctx.sampleRate), d=buf.getChannelData(0);
  for(let i=0;i<d.length;i++) d[i]=Math.random()*2-1;
  n.buffer=buf; const f=ctx.createBiquadFilter(); f.type='highpass'; f.frequency.value=6000;
  const g=ctx.createGain(); g.gain.setValueAtTime(0.0001,t0+start);
  g.gain.exponentialRampToValueAtTime(vol,t0+start+dur*0.8); g.gain.exponentialRampToValueAtTime(0.0001,t0+start+dur);
  n.connect(f); f.connect(g); g.connect(bus); n.start(t0+start);
 }
 strings([36,43,48],0,2.4,0.05); timpani(0,0.10);                         // 外太空
 strings([45,52,57],2,2.4,0.07); strings([41,48,53],3.2,2.2,0.07); timpani(2,0.14);   // 地球
 strings([48,55,60],4,2.4,0.08); brass([60],4.1,0.9,0.10); brass([64],4.9,0.9,0.11); brass([67],5.6,1.1,0.12); timpani(4,0.16,true); // 台灣
 strings([48,52,55,60,64],6,3.4,0.10); brass([60,64,67,72],6.05,3.2,0.13); brass([69],7.0,1.0,0.12); brass([67],7.7,1.6,0.13); // 台中
 timpani(6,0.30,true); timpani(8.0,0.34); cymbal(6,2.6,0.05); cymbal(8.0,2.2,0.07);
}
function hush(){ if(audioCtx){ try{ audioCtx.close(); }catch(e){} audioCtx=null; } }

/* ---------- 工具 ---------- */
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const lerp=(a,b,t)=>a+(b-a)*t;
const smooth=t=>{t=clamp(t,0,1); return t*t*(3-2*t);};
function geo(lat,lon,r){ const p=lat*D2R, l=lon*D2R; return new THREE.Vector3(r*Math.cos(p)*Math.cos(l), r*Math.sin(p), -r*Math.cos(p)*Math.sin(l)); }
// 關鍵影格內插（Catmull-Rom，時間參數）
function track(keys, t, idx){
 const n=keys.length; if(t<=keys[0][0]) return keys[0][idx]; if(t>=keys[n-1][0]) return keys[n-1][idx];
 let i=0; while(i<n-2 && t>keys[i+1][0]) i++;
 const k0=keys[Math.max(0,i-1)], k1=keys[i], k2=keys[i+1], k3=keys[Math.min(n-1,i+2)];
 const u=(t-k1[0])/(k2[0]-k1[0]);
 const p0=k0[idx], p1=k1[idx], p2=k2[idx], p3=k3[idx];
 // 轉為 0..1 參數的 Catmull-Rom，端點斜率按時間比例調整
 const dt1=k2[0]-k1[0], m1=(p2-p0)/(k2[0]-k0[0])*dt1, m2=(p3-p1)/(k3[0]-k1[0])*dt1;
 const u2=u*u, u3=u2*u;
 return (2*u3-3*u2+1)*p1 + (u3-2*u2+u)*m1 + (-2*u3+3*u2)*p2 + (u3-u2)*m2;
}

/* 鏡頭路徑：[t, camLat, camLon, camAlt(距地表，R=100), lookLat, lookLon, lookMix(0=看地心,1=看地表目標), upLonShift] */
const PATH = [
 [0.0,  6,  62, 560, 10,  80, 0.0],
 [2.0,  8,  70, 440, 12,  86, 0.0],
 [4.0, 10,  80, 290, 14,  92, 0.0],
 [6.0, 13,  92, 180, 17, 100, 0.05],
 [8.0, 16, 103, 100, 20, 108, 0.15],
 [9.6, 19, 111,  55, 22.5,115.5,0.5],
 [11.0,20.5,116.2, 30, 23.4,119.2,0.9],
 [12.0,20.6,117.4, 20, 23.7,120.1,1.0],
 [13.2,21.2,118.6, 12, 23.9,120.4,1.0],
 [14.3,22.2,119.5,  6.5, 24.05,120.55,1.0],
 [15.2,22.9,120.1,  3.4, 24.15,120.66,1.0],
 [16.0,23.4,120.4,  1.9, 24.15,120.67,1.0],
];

/* ---------- 場景 ---------- */
const renderer = new THREE.WebGLRenderer({canvas:$('gl'), antialias:true, logarithmicDepthBuffer:true});
renderer.setPixelRatio(Math.min(devicePixelRatio||1, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.NoToneMapping;
const scene = new THREE.Scene(); scene.background = new THREE.Color(0x01030a);
const camera = new THREE.PerspectiveCamera(42, 1, 0.02, 4000);
function resize(){ const w=innerWidth, h=innerHeight; renderer.setSize(w,h,false); camera.aspect=w/h;
 // 直式畫面：加大視角，讓地球完整入鏡
 camera.fov = camera.aspect<1 ? Math.min(78, 42 + (1-camera.aspect)*62) : 42;
 camera.updateProjectionMatrix(); speedCv.width=w; speedCv.height=h; }
resize(); addEventListener('resize', resize);

const loader = new THREE.TextureLoader();
const load = (url, srgb=true) => new Promise((res,rej)=>loader.load(url, t=>{ if(srgb) t.colorSpace=THREE.SRGBColorSpace; t.anisotropy=renderer.capabilities.getMaxAnisotropy(); res(t); }, undefined, rej));

function stars(count,rMin,rMax,size,color){
 const pos=new Float32Array(count*3);
 for(let i=0;i<count;i++){ const r=rMin+Math.random()*(rMax-rMin), th=Math.random()*Math.PI*2, ph=Math.acos(2*Math.random()-1);
  pos[i*3]=r*Math.sin(ph)*Math.cos(th); pos[i*3+1]=r*Math.cos(ph); pos[i*3+2]=r*Math.sin(ph)*Math.sin(th); }
 const g=new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos,3));
 const sc=document.createElement('canvas'); sc.width=sc.height=64; const sx=sc.getContext('2d');
 const sg=sx.createRadialGradient(32,32,0,32,32,32); sg.addColorStop(0,'rgba(255,255,255,1)'); sg.addColorStop(0.4,'rgba(255,255,255,0.7)'); sg.addColorStop(1,'rgba(255,255,255,0)');
 sx.fillStyle=sg; sx.fillRect(0,0,64,64);
 return new THREE.Points(g, new THREE.PointsMaterial({color,size,sizeAttenuation:true,transparent:true,opacity:0.95,map:new THREE.CanvasTexture(sc),depthWrite:false,blending:THREE.AdditiveBlending}));
}
const starLayers=[stars(5000,1800,3200,7,0xffffff), stars(1600,1700,3000,13,0xbfd9ff), stars(420,1600,2800,22,0xffe9b8)];
starLayers.forEach(s=>scene.add(s));
// 銀河淡淡光帶
{
 const c=document.createElement('canvas'); c.width=1024; c.height=512; const x=c.getContext('2d');
 for(let i=0;i<2600;i++){ const u=Math.random(), v=0.5+ (Math.random()-0.5)*0.16 + Math.sin(u*6.28)*0.08;
  const g=180+Math.random()*75; x.fillStyle=`rgba(${g},${g},${Math.min(255,g+20)},${0.05+Math.random()*0.18})`;
  x.beginPath(); x.arc(u*1024, v*512, Math.random()*1.6+0.3, 0, 6.29); x.fill(); }
 const tex=new THREE.CanvasTexture(c); tex.colorSpace=THREE.SRGBColorSpace;
 const mw=new THREE.Mesh(new THREE.SphereGeometry(3400,48,32), new THREE.MeshBasicMaterial({map:tex,side:THREE.BackSide,transparent:true,opacity:0.55,depthWrite:false}));
 mw.rotation.z=0.9; mw.rotation.x=0.4; scene.add(mw);
}

const SUN = geo(16, 128, 1).normalize();

async function build(){
 const [earthTex, cloudTex, specTex, twTex, twElev] = await Promise.all([
  load('./assets/earth_bm_4096.jpg'), load('./assets/clouds_4k.jpg', false), load('./assets/earth_specular_2048.jpg', false),
  load('./assets/taiwan_bm.jpg'), load('./assets/taiwan_elev_rg.png', false)]);

 /* 地球：晝夜明暗 + 海洋反光 + 大氣邊緣 */
 const earthMat = new THREE.ShaderMaterial({
  uniforms:{ dayMap:{value:earthTex}, specMap:{value:specTex}, sunDir:{value:SUN}, detail:{value:0} },
  vertexShader:`varying vec2 vUv; varying vec3 vN; varying vec3 vW;
   void main(){ vUv=uv; vN=normalize(mat3(modelMatrix)*normal); vec4 w=modelMatrix*vec4(position,1.0); vW=w.xyz;
   gl_Position=projectionMatrix*viewMatrix*w; }`,
  fragmentShader:`uniform sampler2D dayMap; uniform sampler2D specMap; uniform vec3 sunDir; uniform float detail;
   varying vec2 vUv; varying vec3 vN; varying vec3 vW;
   void main(){
    vec3 N=normalize(vN); vec3 V=normalize(cameraPosition - vW);
    vec3 col=texture2D(dayMap, vUv).rgb;
    float ndl=dot(N, sunDir);
    float day=smoothstep(-0.12, 0.22, ndl);
    float diff=clamp(ndl,0.0,1.0);
    vec3 lit=col*(0.18 + 0.95*pow(diff,0.8));
    vec3 night=col*vec3(0.05,0.07,0.14)+vec3(0.004,0.006,0.015);
    vec3 c=mix(night, lit, day);
    // 海洋陽光反射
    float spec=texture2D(specMap, vUv).r;
    vec3 Hv=normalize(sunDir+V); float s=pow(max(dot(N,Hv),0.0), 60.0)*spec*day;
    c+=vec3(1.0,0.96,0.86)*s*0.55;
    // 邊緣大氣散射（面向鏡頭的地表邊緣泛藍）
    float fres=pow(1.0-max(dot(N,V),0.0), 3.2);
    c+=vec3(0.30,0.55,1.0)*fres*(0.25+0.75*day)*0.9;
    // 接近地面時稍微提高對比，呈現地表細節
    c=mix(c, (c-0.5)*1.12+0.5, detail);
    gl_FragColor=vec4(c,1.0);
    #include <colorspace_fragment>
   }`
 });
 const earth = new THREE.Mesh(new THREE.SphereGeometry(R, 192, 128), earthMat);
 scene.add(earth);

 /* 雲層（獨立球殼，與地表有視差，緩慢漂移） */
 const cloudMat = new THREE.ShaderMaterial({
  uniforms:{ map:{value:cloudTex}, sunDir:{value:SUN}, opacity:{value:0.95}, camAlt:{value:500} },
  transparent:true, depthWrite:false,
  vertexShader:`varying vec2 vUv; varying vec3 vN; varying vec3 vW;
   void main(){ vUv=uv; vN=normalize(mat3(modelMatrix)*normal); vec4 w=modelMatrix*vec4(position,1.0); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
  fragmentShader:`uniform sampler2D map; uniform vec3 sunDir; uniform float opacity; uniform float camAlt; varying vec2 vUv; varying vec3 vN; varying vec3 vW;
   void main(){ vec4 t=texture2D(map, vUv); float a=t.r; vec3 N=normalize(vN);
    float day=smoothstep(-0.18,0.25,dot(N,sunDir)); float d=clamp(dot(N,sunDir),0.0,1.0);
    vec3 c=mix(vec3(0.10,0.12,0.20), vec3(1.0)*(0.55+0.5*d), day);
    vec3 V=normalize(cameraPosition-vW); float edge=smoothstep(0.0,0.25,abs(dot(N,V)));  // 掠射角雲變薄
    float nearFade=smoothstep(1.5, 7.0, camAlt);
    gl_FragColor=vec4(c, a*opacity*(0.35+0.65*edge)*nearFade);
    #include <colorspace_fragment>
   }`
 });
 const clouds = new THREE.Mesh(new THREE.SphereGeometry(R*1.012, 160, 96), cloudMat);
 scene.add(clouds);
 const clouds2 = new THREE.Mesh(new THREE.SphereGeometry(R*1.02, 120, 72), cloudMat.clone());
 clouds2.material.uniforms.opacity.value=0.22; clouds2.rotation.y=1.7; scene.add(clouds2);

 /* 大氣層：外層光暈（背面） */
 const atmoMat = new THREE.ShaderMaterial({
  uniforms:{ sunDir:{value:SUN} }, side:THREE.BackSide, blending:THREE.AdditiveBlending, transparent:true, depthWrite:false,
  vertexShader:`varying vec3 vN; varying vec3 vW; void main(){ vN=normalize(mat3(modelMatrix)*normal); vec4 w=modelMatrix*vec4(position,1.0); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
  fragmentShader:`uniform vec3 sunDir; varying vec3 vN; varying vec3 vW;
   void main(){ vec3 N=normalize(vN); vec3 V=normalize(cameraPosition-vW);
    float f=pow(clamp(dot(N,-V)+0.72,0.0,1.0), 4.5);  // 背面：邊緣最亮
    float sun=smoothstep(-0.45,0.35,dot(-N,sunDir));
    vec3 c=mix(vec3(0.10,0.22,0.55), vec3(0.36,0.66,1.0), sun);
    gl_FragColor=vec4(c*f*1.9*sun, 1.0); }`
 });
 const atmo = new THREE.Mesh(new THREE.SphereGeometry(R*1.075, 128, 80), atmoMat);
 scene.add(atmo);

 /* 台灣：貼合球面的地形網格，使用真實高程 */
 const NX=300, NY=282;
 const pos=[], uv=[], idx=[];
 const lonSpan=TW.lon1-TW.lon0, latSpan=TW.lat1-TW.lat0;
 for(let j=0;j<=NY;j++) for(let i=0;i<=NX;i++){
  const u=i/NX, v=j/NY; uv.push(u, 1-v);
  pos.push(0,0,0);
 }
 for(let j=0;j<NY;j++) for(let i=0;i<NX;i++){ const a=j*(NX+1)+i, b=a+NX+1; idx.push(a,b,a+1, b,b+1,a+1); }
 const twGeo=new THREE.BufferGeometry();
 twGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos,3));
 twGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uv,2));
 twGeo.setIndex(idx);
 // 讀高程
 const img=twElev.image; const cv=document.createElement('canvas'); cv.width=img.width; cv.height=img.height;
 const cx=cv.getContext('2d'); cx.drawImage(img,0,0); const px=cx.getImageData(0,0,cv.width,cv.height).data;
 const EXAG=9.0; // 地形誇張倍率，讓中央山脈在斜角鏡頭下有立體感
 const P=twGeo.attributes.position; const nrm=[];
 for(let j=0;j<=NY;j++) for(let i=0;i<=NX;i++){
  const u=i/NX, v=j/NY; const lon=TW.lon0+u*lonSpan, lat=TW.lat1-v*latSpan;
  const x=Math.min(cv.width-1, Math.round(u*(cv.width-1))), y=Math.min(cv.height-1, Math.round(v*(cv.height-1)));
  const o=(y*cv.width+x)*4; const e=(px[o]*256+px[o+1])-11000;
  const h=Math.max(0,e)/6371000*R*EXAG;
  // 邊緣稍微下沉，避免與球面出現縫隙
  const edge=Math.min(u,1-u,v,1-v); const sink=edge<0.02? -0.03*(1-edge/0.02) : 0.012;
  const p=geo(lat,lon,R+h+sink); const k=(j*(NX+1)+i)*3; P.array[k]=p.x; P.array[k+1]=p.y; P.array[k+2]=p.z;
 }
 P.needsUpdate=true; twGeo.computeVertexNormals();
 { const NA=twGeo.attributes.normal; let flip=0; for(let k=0;k<NA.count;k+=97){ if(NA.getX(k)*P.getX(k)+NA.getY(k)*P.getY(k)+NA.getZ(k)*P.getZ(k)<0) flip++; else flip--; }
   if(flip>0){ for(let k=0;k<NA.count;k++){ NA.setXYZ(k,-NA.getX(k),-NA.getY(k),-NA.getZ(k)); } } }
 const twMat=new THREE.ShaderMaterial({
  uniforms:{ map:{value:twTex}, sunDir:{value:SUN}, opacity:{value:0} }, transparent:true,
  vertexShader:`varying vec2 vUv; varying vec3 vN; varying vec3 vW; varying vec3 vP;
   void main(){ vUv=uv; vN=normalize(mat3(modelMatrix)*normal); vec4 w=modelMatrix*vec4(position,1.0); vW=w.xyz; vP=position; gl_Position=projectionMatrix*viewMatrix*w; }`,
  fragmentShader:`uniform sampler2D map; uniform vec3 sunDir; uniform float opacity; varying vec2 vUv; varying vec3 vN; varying vec3 vW; varying vec3 vP;
   void main(){
    vec3 col=texture2D(map, vUv).rgb; vec3 N=normalize(vN); vec3 sph=normalize(vP);
    // 以地形法線與球面法線的差，加強山脈的光影立體感
    float relief=clamp(dot(N,sunDir)-dot(sph,sunDir),-0.6,0.6);
    float day=smoothstep(-0.12,0.22,dot(sph,sunDir)); float diff=clamp(dot(sph,sunDir),0.0,1.0);
    vec3 c=col*(0.18 + 0.95*pow(diff,0.8));
    c*= 1.0 + relief*1.6*day; c=c*0.62+col*0.62*day;
    c=mix(col*vec3(0.06,0.08,0.15), c, day);
    vec3 V=normalize(cameraPosition - vW);
    float ocean=smoothstep(0.02,0.12, col.b-col.r)*smoothstep(0.05,0.2,col.b-col.g*0.6);
    vec3 Hv=normalize(sunDir+V); c+=vec3(1.0,0.96,0.86)*pow(max(dot(sph,Hv),0.0),60.0)*ocean*day*0.45;
    float fres=pow(1.0-max(dot(sph,V),0.0), 3.2);
    c+=vec3(0.30,0.55,1.0)*fres*(0.25+0.75*day)*0.9;
    // 邊緣羽化，融入全球貼圖
    vec2 e=min(vUv, 1.0-vUv); float land=smoothstep(-0.03,0.05,col.g-col.b); float a=smoothstep(0.0,0.10,min(e.x,e.y))*land*opacity;
    gl_FragColor=vec4(c,a);
    #include <colorspace_fragment>
   }`
 });
 const taiwan=new THREE.Mesh(twGeo, twMat); taiwan.renderOrder=0; scene.add(taiwan); clouds.renderOrder=2; clouds2.renderOrder=3;

 /* 台中位置標記（光點＋擴散圈），在台灣段後段出現 */
 const marker=new THREE.Group();
 const dot=new THREE.Mesh(new THREE.SphereGeometry(0.055,20,16), new THREE.MeshBasicMaterial({color:0xffd34d, transparent:true, opacity:0}));
 const ringM=new THREE.Mesh(new THREE.RingGeometry(0.09,0.115,48), new THREE.MeshBasicMaterial({color:0xffd34d, transparent:true, opacity:0, side:THREE.DoubleSide}));
 const surf=geo(TAICHUNG.lat, TAICHUNG.lon, R+0.03); marker.position.copy(surf);
 marker.lookAt(surf.clone().multiplyScalar(2)); marker.add(dot, ringM); scene.add(marker);

 return {earth, earthMat, clouds, clouds2, taiwan, twMat, marker, dot, ringM};
}

/* ---------- 速度線（飛入時的速度感） ---------- */
const sctx=speedCv.getContext('2d');
const streaks=Array.from({length:140},()=>({a:Math.random()*Math.PI*2, r:0.25+Math.random()*0.8, l:0.05+Math.random()*0.12, w:0.6+Math.random()*1.6}));
function drawSpeed(amount, t){
 const w=speedCv.width, h=speedCv.height; sctx.clearRect(0,0,w,h);
 speedCv.style.opacity = amount>0.01 ? 1 : 0; if(amount<=0.01) return;
 const cx=w/2, cy=h*0.47, m=Math.hypot(w,h)/2;
 for(const s of streaks){
  const ph=(s.r + t*0.55*(0.6+s.l*4))%1; const r0=0.18+ph*0.95, r1=r0 + s.l*(0.4+amount*1.6);
  const x0=cx+Math.cos(s.a)*r0*m, y0=cy+Math.sin(s.a)*r0*m, x1=cx+Math.cos(s.a)*r1*m, y1=cy+Math.sin(s.a)*r1*m;
  const g=sctx.createLinearGradient(x0,y0,x1,y1); g.addColorStop(0,'rgba(190,225,255,0)'); g.addColorStop(1,`rgba(220,240,255,${0.55*amount*Math.min(1,ph*2)})`);
  sctx.strokeStyle=g; sctx.lineWidth=s.w*(1+amount); sctx.beginPath(); sctx.moveTo(x0,y0); sctx.lineTo(x1,y1); sctx.stroke();
 }
}

/* ---------- 主程式 ---------- */
let S=null, tStart=0, raf=0, curStage=-1, idleT=0;
const camPos=new THREE.Vector3(), look=new THREE.Vector3(), up=new THREE.Vector3();

function placeCamera(t, idle){
 let clat, clon, alt, llat, llon, mix;
 if(idle){ clat=8+Math.sin(idle*0.1)*2; clon=70+idle*0.6; alt=560; llat=10; llon=clon+18; mix=0; }
 else { clat=track(PATH,t,1); clon=track(PATH,t,2); alt=track(PATH,t,3); llat=track(PATH,t,4); llon=track(PATH,t,5); mix=clamp(track(PATH,t,6),0,1); }
 camPos.copy(geo(clat, clon, R+Math.max(0.25,alt)));
 const tgt=geo(llat, llon, R);
 look.copy(tgt.multiplyScalar(mix)); // mix=0 → 地心
 camera.position.copy(camPos);
 // 上方向：地表法線與世界北極混合，讓畫面保持「北在上」又隨球面傾斜
 const radial=camPos.clone().normalize();
 const north=new THREE.Vector3(0,1,0);
 up.copy(north).lerp(radial, idle?0:smooth((t-7)/6)*0.92).normalize();
 camera.up.copy(up);
 camera.lookAt(look);
 // 輕微側傾（bank），增加繞球飛行感
 if(!idle){ const bank = Math.sin(clamp((t-3)/9,0,1)*Math.PI) * 0.12 - Math.sin(clamp((t-11)/5,0,1)*Math.PI)*0.06;
  camera.rotateZ(bank); }
 return alt;
}

function setStage(s){
 if(s===curStage) return; curStage=s; window.__intro.stage=s;
 label.textContent=STAGES[s][0]; sub.textContent=STAGES[s][1];
 label.classList.remove('pop'); void label.offsetWidth; label.classList.add('pop');
 timeline.push({stage:s, t:+window.__intro.t.toFixed(2)});
}

function renderAt(t, idle){
 window.__intro.t=t;
 const alt=placeCamera(t, idle);
 const stage=Math.min(3, Math.floor(t/STAGE_S));
 if(!idle) setStage(stage);
 // 雲層漂移（視差）
 S.clouds.rotation.y = 0.15 + t*0.006 + (idle? idleT*0.004:0);
 S.clouds2.rotation.y = 1.7 - t*0.004;
 S.clouds.material.uniforms.camAlt.value = alt; S.clouds2.material.uniforms.camAlt.value = alt;
 // 台灣地形在第 2 段後半浮現（貼在球面上）
 const twIn = idle?0:smooth((t-7.2)/2.2);
 S.twMat.uniforms.opacity.value = twIn;
 S.taiwan.visible = twIn>0.001;
 S.earthMat.uniforms.detail.value = idle?0:smooth((t-10)/4);
 // 台中標記
 const mk = idle?0:smooth((t-10.6)/1.0)*(1-smooth((t-14.6)/0.8));
 const md=camPos.distanceTo(S.marker.position); S.marker.scale.setScalar(Math.min(1, md/14));
 S.dot.material.opacity=mk; S.ringM.material.opacity=mk*(0.5+0.5*Math.sin(t*6));
 const rs=1+0.6*(0.5+0.5*Math.sin(t*4)); S.ringM.scale.setScalar(rs);
 // 速度感：第 2 段後半加速飛入、第 3 段前半
 let spd=0;
 if(!idle){ spd = smooth((t-6.2)/1.6)*(1-smooth((t-10.4)/1.4))*0.9 + smooth((t-1.0)/2.0)*(1-smooth((t-4.2)/1.2))*0.35; }
 drawSpeed(spd, t);
 // 轉場：15.0–16.0 由地表推近，白色大氣閃光後淡入台中建築島畫面
 const fl = idle?0:smooth((t-15.75)/0.45)*(1-smooth((t-16.25)/0.6));
 flash.style.opacity = (fl*0.96).toFixed(3);
 const isl = idle?0:smooth((t-16.05)/0.7);
 islandWrap.style.opacity = isl.toFixed(3);
 const sc = 1.22 - 0.22*smooth((t-15.55)/2.4);
 islandImg.style.transform = `translate(-50%,-50%) scale(${sc.toFixed(4)})`;
 const lab = idle?1:1 - smooth((t-15.3)/0.4);
 if(lab<0.999){ label.classList.remove('pop'); sub.classList.remove('pop'); }
 label.style.opacity = lab; sub.style.opacity = lab;
 if(!idle && t>=16.3) title.classList.add('show');
 renderer.render(scene, camera);
}

function finish(){
 if(finished) return; finished=true; cancelAnimationFrame(raf);
 overlay.classList.add('done');
 setTimeout(()=>{ overlay.remove(); window.__intro.done=true; }, 900);
}
skipBtn.onclick=()=>{ hush(); finish(); };

function loop(now){
 if(finished) return;
 let t = started ? (now-tStart)/1000 : 0;
 if(simT!==null) t=simT;
 if(!started){ idleT=now/1000; renderAt(0, true); raf=requestAnimationFrame(loop); return; }
 renderAt(Math.min(t, TOTAL+1.2), false);
 if(t > TOTAL+1.2 && Q.get('hold')!=='1'){ finish(); return; }
 raf=requestAnimationFrame(loop);
}

startBtn.onclick=()=>{
 if(started) return; started=true; startBtn.style.display='none'; skipBtn.style.display='block';
 symphony(); tStart=performance.now(); window.__intro.startedAt=Date.now();
};


build().then(s=>{ S=s; window.__intro.ready=true;
 if(Q.get('t')!==null){ simT=parseFloat(Q.get('t')); started=true; startBtn.style.display='none'; skipBtn.style.display='block'; }
 if(Q.get('autostart')==='1'){ startBtn.click(); }
 raf=requestAnimationFrame(loop);
}).catch(e=>{ window.__intro.errors.push(String(e)); console.error(e); });
