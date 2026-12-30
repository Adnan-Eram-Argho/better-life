/**
 * মিনি: three.js দিয়ে আঁকা 3D বিড়াল। `npm run mini` এটাকে একটা অফলাইন পাতা
 * বানিয়ে src/ui/cat/miniHtml.ts-এ রাখে; অ্যাপ সেটাই WebView-এ দেখায়।
 *
 * নতুন অভ্যাস যোগ করতে: ACT-এ লেখো, তারপর POOL-এ নাম দাও।
 *
 * অ্যাপ → মিনি: MINI.cmd({ mood, feed, run })
 * মিনি → অ্যাপ: { say: string|null } অথবা { pet: 1 }
 */
import * as THREE from 'three';
const V=(x,y,z)=>new THREE.Vector3(x,y,z), lerp=THREE.MathUtils.lerp, clamp=THREE.MathUtils.clamp;
const post=m=>{const t=JSON.stringify(m); if(window.ReactNativeWebView)window.ReactNativeWebView.postMessage(t); else if(parent!==window)parent.postMessage('mini:'+t,'*');};
const host=document.getElementById('cat'), say=document.getElementById('say'), nav=document.querySelector('nav');
const renderer=new THREE.WebGLRenderer({antialias:true,alpha:true});
renderer.setPixelRatio(Math.min(devicePixelRatio||1,2)); renderer.toneMapping=THREE.ACESFilmicToneMapping; renderer.toneMappingExposure=1.05;
host.append(renderer.domElement);
const scene=new THREE.Scene(), cam=new THREE.PerspectiveCamera(25.5,1,.1,50); cam.position.set(0,2.2,10.6); cam.lookAt(0,1.84,0);
scene.add(new THREE.HemisphereLight('#dfe6ff','#8a5a4a',2.2)); const key=new THREE.DirectionalLight('#fff0d8',3); key.position.set(-3,5,6); scene.add(key);
let SHELLS=19; const FURS=[]; const U={t:{value:0},touch:{value:V(0,-9,0)},vel:{value:V(0,0,0)},press:{value:0},mess:{value:0},fade:{value:0},blush:{value:0}};
// ---------- লোম: একই আকারের ২২টা স্তর, বাইরের দিকে চুল সরু হতে থাকে
const vert=`attribute float shell; uniform float t,len,press,mess,kind; uniform vec3 touch,vel; varying vec3 vP,vN,vW; varying float vS;
float h1(vec3 p){return fract(sin(dot(floor(p),vec3(12.9,78.2,37.7)))*43758.5);}
void main(){ vS=shell; vP=position; mat4 im=modelMatrix*instanceMatrix; vec3 n=normalize(mat3(im)*(normal)); vec4 w=im*vec4(position,1.);
 float d=distance(w.xyz,touch); float near=press*exp(-d*d*3.2);
 vec3 bend=vec3(0.,-.34,.05)+vel*near*1.6+vec3(sin(t*1.3+w.y*3.),0.,cos(t+w.x*3.))*.05;
 bend+=mess*(vec3(h1(position*9.),h1(position*9.+3.),h1(position*9.+7.))-.5)*1.7;
 float trim=1.; if(kind<.5&&position.z>0.){ vec2 e=vec2(abs(position.x)-.45,position.y+.02); trim=mix(.10,1.,smoothstep(.24,.46,length(e*vec2(1.,.92)))); trim=min(trim,mix(.25,1.,smoothstep(.22,.55,length(position.xy+vec2(0.,.34))))); }
 vec3 dir=normalize(n+bend*shell); w.xyz+=dir*len*trim*shell*(1.-near*.45)-n*near*.05;
 vN=n; vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`;
const frag=`uniform float kind,fade,blush,cut,tilt; uniform vec3 cA,cB,cC; varying vec3 vP,vN,vW; varying float vS;
vec3 h3(vec3 p){p=vec3(dot(p,vec3(127.1,311.7,74.7)),dot(p,vec3(269.5,183.3,246.1)),dot(p,vec3(113.5,271.9,124.6)));return fract(sin(p)*43758.5453);}
float ns(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);float r=0.;for(int k=0;k<8;k++){vec3 o=vec3(float(k&1),float((k>>1)&1),float((k>>2)&1));vec3 w=mix(1.-f,f,o);r+=w.x*w.y*w.z*h3(i+o).x;}return r;}
void main(){ if(cut>-5.){float x=vP.x/.54; if(vP.y<cut-x*tilt*.6+x*x*-.22) discard;} vec3 q=vP*DENS; q+=sin(q.yzx*.83)*.55+sin(q.zxy*.37)*.7; vec3 c=floor(q),h=h3(c); float d=length(fract(q)-.5-(h-.5)*.35);
 if(vS>.01 && d>(.86*(1.-vS*(.45+.55*h.y)))) discard;
 float n=ns(vP*5.)*.5+ns(vP*13.)*.25; vec3 col=mix(cA,cA*1.12,h.z); float s=0.,cr=0.;
 if(kind<.5){ // মাথা
  float x=abs(vP.x+ (n-.4)*.06);
  s=smoothstep(.055,.02,min(x,abs(x-.24-.10*(vP.y-.6))))*smoothstep(.42,.58,vP.y)*step(-.3,vP.z);
  s=max(s,smoothstep(.05,.02,abs(abs(vP.y+.08+ .25*(x-.8))-.12))*smoothstep(.70,.80,x)*smoothstep(1.02,.9,x));
  cr=smoothstep(.60,.40,length(vec2(vP.x*.9,(vP.y+.47)*1.12))+(n-.35)*.16)*step(0.,vP.z);
 } else if(kind<1.5){ // শরীর
  s=smoothstep(.1,.35,sin(vP.y*13.+n*5.)-.45)*smoothstep(.45,.75,abs(vP.x)+max(0.,-vP.z));
  cr=smoothstep(.62,.40,length(vec2(vP.x*1.15,(vP.y-.12)*.62))+(n-.35)*.07)*step(0.,vP.z);
 } else if(kind<2.5){ s=smoothstep(.15,.4,sin(vP.y*15.+n*4.)-.5); }
 else if(kind<3.5) cr=1.;
 col=mix(col,cB,s*.85); col=mix(col,cC*(.96+.08*h.z),cr);
 if(kind<.5) col=mix(col,vec3(1.,.42,.42),blush*.62*smoothstep(.27,.05,length((vec2(abs(vP.x),vP.y)-vec2(.80,-.34))*vec2(1.,1.35)))*step(0.,vP.z));
 vec3 L=normalize(vec3(-.45,.75,.75)),N=normalize(vN),E=normalize(cameraPosition-vW);
 float df=clamp(dot(N,L)*.6+.45,0.,1.),rim=pow(1.-max(dot(N,E),0.),2.6);
 float ao=mix(.70,1.06,pow(vS,.8)); vec3 lit=col*(vec3(.40,.40,.52)+vec3(.86,.78,.70)*df)*ao+vec3(1.,.85,.7)*rim*.30*vS;
 lit=mix(lit,vec3(dot(lit,vec3(.33)))*vec3(1.05,.98,.92),fade*.5);
 gl_FragColor=vec4(pow(lit,vec3(1./1.12)),1.); }`;
const C={A:new THREE.Color('#f79a3e').convertLinearToSRGB(),B:0,C:0}; const col=h=>{const c=new THREE.Color();c.setStyle(h,THREE.LinearSRGBColorSpace);return c};
function furMat(kind,len,dens){return new THREE.ShaderMaterial({vertexShader:vert,fragmentShader:frag.replaceAll('DENS',dens.toFixed(1)),uniforms:{t:U.t,touch:U.touch,vel:U.vel,press:U.press,mess:U.mess,fade:U.fade,blush:U.blush,cut:{value:-9},tilt:{value:0},kind:{value:kind},len:{value:len},cA:{value:col('#f7963f')},cB:{value:col('#cf6420')},cC:{value:col('#fbeedd')}}});}
function fur(geo,kind,len,dens=50,n=1){ const g=geo.clone(),m=new THREE.InstancedMesh(g,furMat(kind,len,dens),SHELLS*n),s=new Float32Array(SHELLS*n);
 for(let j=0;j<n;j++)for(let i=0;i<SHELLS;i++){s[j*SHELLS+i]=i/(SHELLS-1);m.setMatrixAt(j*SHELLS+i,new THREE.Matrix4());} g.setAttribute('shell',new THREE.InstancedBufferAttribute(s,1)); m.frustumCulled=false; FURS.push([m,s,n]); return m;}
// ধীর ফোনে লোমের স্তর কমে, আকার একই থাকে
function setShells(k){SHELLS=k;for(const [m,s,n] of FURS){for(let j=0;j<n;j++)for(let i=0;i<k;i++)s[j*k+i]=i/(k-1);m.count=k*n;m.geometry.attributes.shell.needsUpdate=true;}}
const shape=(fn,a=48,b=36)=>{const g=new THREE.SphereGeometry(1,a,b),p=g.attributes.position,v=V();for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i);fn(v);p.setXYZ(i,v.x,v.y,v.z);}g.computeVertexNormals();return g;};
const G=(p,x=0,y=0,z=0)=>{const g=new THREE.Group();g.position.set(x,y,z);p.add(g);return g;};
const put=(p,m,x=0,y=0,z=0)=>{m.position.set(x,y,z);p.add(m);return m;};
const gloss=(c,o={})=>new THREE.MeshPhysicalMaterial({color:c,roughness:.25,clearcoat:1,clearcoatRoughness:.08,...o});
const tube=(pts,r,mat)=>new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts),20,r,8),mat);
const ink=new THREE.MeshStandardMaterial({color:'#3b2130',roughness:.6});
// ---------- গঠন
const cat=G(scene), torso=G(cat,0,0,0), body=G(torso,0,.95,0);
put(body,fur(shape(v=>{const k=1-.30*clamp(v.y,-1,1);v.set(v.x*.80*k,v.y*1.0,v.z*.70*k)}),1,.13));
const hips=[-1,1].map(s=>put(torso,fur(shape(v=>v.set(v.x*.42,v.y*.50,v.z*.62),32,24),2,.11),s*.68,.46,.12));
const feet=[-1,1].map(s=>put(torso,fur(shape(v=>v.set(v.x*.24,v.y*.16,v.z*.34),28,20),3,.05,54),s*.74,.13,.66));
const arms=[-1,1].map(s=>{const a=G(torso,s*.30,1.12,.60); put(a,fur(shape(v=>v.set(v.x*.215,v.y*.56,v.z*.23),28,24),4,.07),0,-.48,.06); put(a,fur(shape(v=>v.set(v.x*.255,v.y*.19,v.z*.29),28,20),3,.05,54),0,-.94,.18); return a;});
const TN=15, tail=fur(new THREE.SphereGeometry(1,16,10),4,.75,8.5,TN); tail.material.uniforms.len.value=.10; cat.add(tail);
const neck=G(torso,0,1.72,.08), collar=put(neck,new THREE.Mesh(new THREE.TorusGeometry(.60,.06,14,56),gloss('#37b6e6')),0,-.13,.04); collar.rotation.x=1.40; collar.scale.y=.93;
const bell=put(neck,new THREE.Mesh(new THREE.SphereGeometry(.125,24,18),gloss('#ffc531',{metalness:.55})),0,-.30,.68); put(bell,new THREE.Mesh(new THREE.BoxGeometry(.03,.12,.04),ink),0,-.05,.11);
const head=G(neck,0,.20,.08), H=G(head,0,.72,0);
put(H,fur(shape(v=>{const ck=1+.10*Math.exp(-Math.pow((v.y+.25)*2.4,2));v.set(v.x*1.13*ck,v.y*.93,v.z*.90+(v.z>0?.05:0))},56,40),0,.115));
[-1,1].forEach(s=>put(H,fur(shape(v=>v.set(v.x*.215,v.y*.165,v.z*.16),28,20),3,.035,60),s*.145,-.345,.90)); put(H,fur(shape(v=>v.set(v.x*.17,v.y*.12,v.z*.13),24,16),3,.035,60),0,-.50,.84);
const pinkEar=new THREE.MeshStandardMaterial({color:'#ff9d9d',roughness:.9});
const ears=[-1,1].map(s=>{const e=G(H,s*.66,.62,.02); e.rotation.z=-s*.34; const g=shape(v=>{const k=1-.62*clamp((v.y+1)/2,0,1);v.set(v.x*.44*k,v.y*.46+.24,v.z*.17*k)},32,28); put(e,fur(g,4,.05)); const i=put(e,new THREE.Mesh(shape(v=>{const k=1-.66*clamp((v.y+1)/2,0,1);v.set(v.x*.27*k,v.y*.31+.20,v.z*.07*k)},24,20),pinkEar),0,.0,.20); i.rotation.x=-.10; return e;});
// চোখ
const eyeTex=(()=>{const c=document.createElement('canvas');c.width=c.height=512;const x=c.getContext('2d');x.fillStyle='#2a1520';x.fillRect(0,0,512,512);const g=x.createRadialGradient(256,300,60,256,256,236);g.addColorStop(0,'#ffd766');g.addColorStop(.55,'#8fc65a');g.addColorStop(.85,'#3f8a5a');g.addColorStop(1,'#20403a');x.fillStyle=g;x.beginPath();x.arc(256,256,236,0,7);x.fill();
 x.fillStyle='#160c16';x.beginPath();x.ellipse(256,250,158,176,0,0,7);x.fill(); const w=(a,b,r,o)=>{x.fillStyle=`rgba(255,255,255,${o})`;x.beginPath();x.arc(a,b,r,0,7);x.fill()}; w(186,170,60,1);w(330,336,32,.85);w(262,392,15,.6); const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;return t;})();
function eyeMat(s){const m=new THREE.MeshBasicMaterial({map:eyeTex});m.userData.u={lid:{value:0},tilt:{value:0},dil:{value:0}};
 m.onBeforeCompile=h=>{h.uniforms.lid=m.userData.u.lid;h.uniforms.tilt=m.userData.u.tilt;h.uniforms.dil=m.userData.u.dil;h.fragmentShader='uniform float lid,tilt,dil;float lidm;\n'+h.fragmentShader.replace('#include <map_fragment>',`vec2 pc=vMapUv-vec2(.5,.51); float pr=length(pc)/.46; diffuseColor*=texture2D(map,vec2(.5,.51)+pc*(pr<1.?pow(max(pr,.001),dil):1.));
  vec2 q=vMapUv-.5; float edge=.52-lid*1.04-q.x*tilt+q.x*q.x*-.45*(1.-lid); lidm=lid<.02?0.:smoothstep(edge-.01,edge+.01,q.y); float ln=lidm*(1.-smoothstep(edge+.02,edge+.06,q.y));
  vec3 lc=mix(vec3(.94,.33,.075)*(.80+.35*(q.y+.5)),vec3(.10,.03,.05),ln); diffuseColor.rgb=mix(diffuseColor.rgb*(1.-.35*smoothstep(.12,.5,q.y)),lc,lidm);`);};return m;}
const eyes=[-1,1].map(s=>{const e=G(H,s*.45,-.02,.875); e.rotation.y=s*.40; e.rotation.x=-.03; const ball=G(e); const m=new THREE.Mesh(shape(v=>v.set(v.x*.265,v.y*.295,v.z*.13),40,30),eyeMat(s));
 const p=m.geometry.attributes.position,uv=m.geometry.attributes.uv;for(let i=0;i<p.count;i++)uv.setXY(i,.5+p.getX(i)/.54,.5+p.getY(i)/.60); ball.add(m);
 const arc=tube([V(-.22,-.06,.085),V(-.12,.055,.115),V(0,.095,.125),V(.12,.055,.115),V(.22,-.06,.085)],.026,ink); arc.visible=false; e.add(arc);
 const arcS=tube([V(-.22,.02,.085),V(-.11,-.075,.115),V(0,-.105,.125),V(.11,-.075,.115),V(.22,.02,.085)],.026,ink); arcS.visible=false; e.add(arcS);
 const cover=fur(shape(v=>v.set(v.x*.29,v.y*.31,v.z*.085),36,24),4,.035,60); cover.visible=false; e.add(cover);
 return {e,ball,arc,arcS,cover,s,u:m.material.userData.u};});
const brows=[-1,1].map(s=>{const b=tube([V(-.13,0,0),V(0,.03,.02),V(.13,0,0)],.032,new THREE.MeshStandardMaterial({color:'#c9621c',roughness:1}));put(H,b,s*.42,.42,.97);return b;});
put(H,new THREE.Mesh(shape(v=>{v.x*=1+.35*v.y;v.set(v.x*.088,v.y*.062,v.z*.06)},24,18),gloss('#f0707f',{roughness:.35})),0,-.225,1.075);
const lip=(k)=>[-1,1].map(s=>tube([V(0,-.30,1.085),V(s*.07,-.30-.075*k,1.085),V(s*.17,-.30-.02*k,1.05)],.014,ink));
const smile=G(H);smile.add(...lip(1)); const frown=G(H);frown.add(tube([V(-.11,-.42,1.06),V(0,-.37,1.10),V(.11,-.42,1.06)],.016,ink));
const mouth=put(H,new THREE.Mesh(shape(v=>v.set(v.x*.085,v.y*.085,v.z*.05),24,18),new THREE.MeshStandardMaterial({color:'#a93a4c'})),0,-.43,1.02);
const tongue=put(mouth,new THREE.Mesh(shape(v=>v.set(v.x*.058,v.y*.042,v.z*.03),20,14),new THREE.MeshStandardMaterial({color:'#ff8fa0'})),0,-.03,.035);
const wm=new THREE.MeshBasicMaterial({color:'#fffaf0'}); const wh=[-1,1].map(s=>{const w=G(H,s*.24,-.33,1.0);[-1,0,1].forEach(k=>w.add(tube([V(0,k*.045,0),V(s*.38,k*.10+.02,.0),V(s*.78,k*.19-.04,-.16)],.0065,wm)));return w;});
// ছায়া, বাটি, মাছ, কম্বল
{const c=document.createElement('canvas');c.width=c.height=128;const x=c.getContext('2d'),g=x.createRadialGradient(64,64,8,64,64,64);g.addColorStop(0,'rgba(5,8,28,.6)');g.addColorStop(1,'rgba(5,8,28,0)');x.fillStyle=g;x.fillRect(0,0,128,128);const m=new THREE.Mesh(new THREE.PlaneGeometry(4.2,2.7),new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(c),transparent:true,depthWrite:false}));m.rotation.x=-Math.PI/2;m.position.set(0,.0,.2);scene.add(m);}
const bowl=G(scene,-1.42,0,.95); put(bowl,new THREE.Mesh(new THREE.LatheGeometry([[0,.02],[.40,.02],[.47,.10],[.40,.36],[.35,.36],[.32,.16],[0,.13]].map(p=>new THREE.Vector2(...p)),40),gloss('#7486f5',{side:2})));
const fish=G(bowl,0,.40,.02); fish.rotation.z=.12; const fm=gloss('#7fdcf4'); fish.add(new THREE.Mesh(shape(v=>v.set(v.x*.30,v.y*.15,v.z*.10),28,18),fm)); const ft=new THREE.Mesh(new THREE.ConeGeometry(.15,.2,20),fm);ft.scale.z=.4;ft.rotation.z=Math.PI/2;put(fish,ft,.34,0,0); put(fish,new THREE.Mesh(new THREE.SphereGeometry(.025,12,10),ink),-.18,.04,.085);
const blanket=put(cat,new THREE.Mesh(shape(v=>v.set(v.x*1.12,Math.max(v.y,-.1)*.98+Math.sin(v.x*9+v.z*4)*.025,v.z*.90),56,40),new THREE.MeshStandardMaterial({color:'#7f90ee',roughness:1})),0,.10,-.12); blanket.visible=false;
// ---------- অবস্থা: শুধু লক্ষ্যমান; নিচের spring সেদিকে নেয়
const M={happy:{n:'খেয়ে খুশি',s:'মিনিকে আঙুল দিয়ে আদর করো',ear:0,lid:0,brow:0,pitch:0,low:0,mess:0,fade:0,m:'open',fish:1,tail:1},
 hungry:{n:'ক্ষুধার্ত',s:'বাটিটা খালি… ২৫ মিনিট বসবে?',ear:.25,lid:0,brow:.32,pitch:-.10,low:0,mess:.1,fade:.05,m:'o',tail:.45},
 sad:{n:'মন খারাপ',s:'তোমাকে মিস করছি',ear:.95,lid:.24,brow:.42,pitch:.20,low:.10,mess:.55,fade:.3,m:'sad',tail:.15},
 weak:{n:'দুর্বল',s:'এসেছ? একটু বসো আমার সাথে',ear:1.15,lid:.44,brow:.42,pitch:.10,low:1,mess:.7,fade:.5,m:'sad',tail:.05,blanket:1},
 work:{n:'কাজ',s:'',ear:0,lid:.10,brow:0,pitch:.04,low:0,mess:0,fade:0,m:'smile',tail:.4},
 sleep:{n:'ঘুম',s:'শশশ, ঘুমাচ্ছে',ear:.30,lid:1,brow:0,pitch:.16,low:1,mess:0,fade:0,m:'smile',tail:.05}};
let mood='happy',paw=0,pawT=-9,eat=0,ate=false,yawn=0,yawnAt=9,slowB=0; const btn={};
const set=k=>{mood=k;eat=0;if(act)stop();ate=false;yawn=0;say.textContent=M[k].s;for(const j in btn)btn[j].className=j===k?'on':''}; if(!APP)for(const k in M){if(k==='work')continue;const b=document.createElement('button');b.textContent=M[k].n;b.onclick=()=>set(k);nav.append(b);btn[k]=b;}
const feed=()=>{ if(eat>0)return; if(mood==='sleep'){say.textContent='শশশ, উঠে খাবে';return;} eat=.001; yawn=0; if(act)stop(); say.textContent='মাছ! মাছ!'; };
if(!APP){const b=document.createElement('button');b.id='feed';b.textContent='মাছ দাও';b.onclick=feed;document.body.insertBefore(b,nav);}
const hearts=(x,y)=>{const s=document.createElement('span');s.className='h';s.textContent='\u2764\ufe0f';s.style.left=x-13+(Math.random()*24-12)+'px';s.style.top=y-34+'px';s.style.fontSize=16+Math.random()*16+'px';host.append(s);setTimeout(()=>s.remove(),1200);};
const S={}; const spring=(k,target,dt,f=70,z=11)=>{const s=S[k]||(S[k]={x:target,v:0});s.v+=((target-s.x)*f-s.v*z)*dt;s.x+=s.v*dt;return s.x;};
const kick=(k,v)=>{if(S[k])S[k].v+=v;};
// ---------- অভ্যাস: আসল বিড়াল যা যা করে। প্রতিটা শুধু ভঙ্গির লক্ষ্যমান (o) বদলায়; spring সেটাকে মসৃণ করে।
// t = শুরু থেকে সেকেন্ড, i = কোন পাশ (0 বাঁ, 1 ডান), s = -1/+1
const ss=x=>{x=clamp(x,0,1);return x*x*(3-2*x);}, win=(t,a,b,f=.3)=>ss((t-a)/f)*(1-ss((t-b)/f)), sin=Math.sin;
const butterfly=G(scene); butterfly.visible=false; {const w=new THREE.Shape();w.moveTo(0,0);w.bezierCurveTo(.05,.20,.30,.30,.31,.13);w.bezierCurveTo(.32,.02,.16,-.01,.14,-.02);w.bezierCurveTo(.26,-.06,.22,-.24,.11,-.20);w.bezierCurveTo(.04,-.17,.01,-.08,0,0); const wg=new THREE.ShapeGeometry(w,10),wmA=new THREE.MeshBasicMaterial({color:'#ff8ac2',side:2}),wmB=new THREE.MeshBasicMaterial({color:'#ffe27a',side:2});
 [-1,1].forEach(s=>{const h=G(butterfly);const a=new THREE.Mesh(wg,wmA),b=new THREE.Mesh(wg,wmB);a.scale.x=s;b.scale.set(s*.5,.5,1);b.position.set(s*.05,.02,.006);h.add(a,b);h.userData.s=s;}); butterfly.add(new THREE.Mesh(shape(v=>v.set(v.x*.018,v.y*.12,v.z*.018),10,8),ink));}
const ball=G(scene); ball.visible=false; {const ym=new THREE.MeshStandardMaterial({color:'#ff7f9d',roughness:.95}),yd=new THREE.MeshStandardMaterial({color:'#e65c80',roughness:.95});ball.add(new THREE.Mesh(new THREE.SphereGeometry(.29,28,20),ym));for(let k=0;k<9;k++){const r=new THREE.Mesh(new THREE.TorusGeometry(.288,.016,6,40),k%2?yd:ym);r.rotation.set(k*.75,k*1.3,k*.4);ball.add(r);}}
const lureM=(()=>{const c=document.createElement('canvas');c.width=c.height=64;const x=c.getContext('2d'),g=x.createRadialGradient(32,32,2,32,32,32);g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(.25,'rgba(255,236,150,.95)');g.addColorStop(1,'rgba(255,210,80,0)');x.fillStyle=g;x.fillRect(0,0,64,64);const s=new THREE.Sprite(new THREE.SpriteMaterial({map:new THREE.CanvasTexture(c),depthTest:false,transparent:true,toneMapped:false}));s.visible=false;scene.add(s);return s;})();
const newPose=()=>({yaw:0,pit:0,rol:0,up:0,sx:0,hz:0,jy:0,look:0,low:0,lean:0,flop:0,ear:0,lid:0,wink:-1,mk:'',tng:0,sw:0,dil:0,leg:0,legI:0,bowl:0,sq:0,yk:0,a:[0,1].map(()=>({x:0,z:0,dx:0,dy:0,dz:0}))});
// জিনিসটার দিকে মাথা আর চোখ
const watch=(o,p,k=1)=>{const dx=p.x-hw.x,dz=Math.max(.9,p.z+.5),dy=p.y-hw.y;o.look=1;o.yaw=clamp(Math.atan2(dx,dz)*.75,-.85,.85)*k;o.pit=clamp(-Math.atan2(dy,dz+.6)*.62,-.5,.55)*k;look.x=clamp(dx*.8,-1,1);look.y=clamp(dy*.6,-1,1);o.dil=.6;};
// থাবা p-এর দিকে
const swat=(o,i,p,k)=>{const s=i?1:-1;o.a[i].x=Math.acos(clamp((1.12-p.y)/.95,-.95,.95))*k;o.a[i].z=clamp((p.x-s*.31)*.75,-.9,.9)*k;o.a[i].dy=.12*k;};
const ACT={
 groom:{d:6.6,f(t,o,i,s){const l=win(t,.1,3),w=win(t,3.1,6.2),a=o.a[i];o.look=1; a.x=1.92*l+2.62*w;a.dx=-s*.20*l+s*.14*w;a.dy=.06*l+(.34+sin(t*5.2)*.20)*w;a.dz=.20*l+.10*w;a.z=-s*.12*w;
   o.pit=.20*l+sin(t*12)*.13*l+.22*w;o.yaw=s*.10*l+s*.16*w;o.rol=s*.10*l-s*(.24+sin(t*5.2)*.10)*w;o.tng=l*(sin(t*12)>-.3?1:.3);o.lid=.55*l+1*w;if(l>.3)o.mk='lick';}},
 butterfly:{d:9,f(t,o,i,s){const u=t/9,p=butterfly.position;butterfly.visible=true;butterfly.scale.setScalar(1.55); p.set(s*(2.7-ss(u*1.5)*3.0+sin(t*1.3)*.55)-(u>.68?s*(u-.68)*9:0),2.55+sin(t*2.1)*.42+(u>.68?(u-.68)*5:0)-win(t,3.6,5.6,.6)*.55,1.75+sin(t*.9)*.2);
   butterfly.rotation.set(-.35,sin(t*1.7)*.5,sin(t*2.6)*.3);butterfly.children.forEach(h=>{if(h.userData.s)h.rotation.y=-h.userData.s*(.25+.95*Math.abs(sin(t*13)));});
   watch(o,p);o.ear=-.18;const k=p.x<0?0:1;const w=win(t,4,4.45,.14)+win(t,4.8,5.25,.14);if(w)swat(o,k,p,w);if(hit(t,5.3))kick('hop',2.6);if(t>6.3){o.rol+=.12*s;}}},
 yarn:{d:8,f(t,o){const x=t<1.5?2.9-ss(t/1.5)*1.95:t<1.8?.95:t<4.3?.95+1.35*sin((t-1.8)/2.5*Math.PI):t<4.6?.95:.95+Math.pow(t-4.6,1.3)*1.5; ball.visible=x<3.4;ball.position.set(x,.29+(t>4.6?Math.abs(sin((t-4.6)*5))*.22*Math.exp(-(t-4.6)):0),1.42);ball.rotation.z=-x/.29;
   if(ball.visible)watch(o,ball.position);o.ear=-.18;const w=win(t,1.35,1.75,.16)+win(t,4.15,4.55,.16);o.a[1].x=1.15*w+.5*win(t,.9,1.3);o.a[1].z=.45*w;o.a[1].dz=.25*w;o.low=.16*win(t,.6,5);o.lean=-.05*w;if(t>5.8){o.rol=.22;o.pit=0;}}},
 stretch:{d:4.4,f(t,o){const w=win(t,.1,3.6,.7);o.low=.85*w;o.a.forEach((a,k)=>{a.x=.26*w;a.dz=.34*w;a.z=(k?1:-1)*.10*w;});o.pit=-.34*w;o.look=w;o.yk=win(t,.9,2.6,.5);o.lid=w>.5?1:0;o.sw=.5*w;o.ear=.35*w;if(hit(t,3.9))kick('squash',2);}},
 tilt:{d:2.6,f(t,o,i,s){const w=win(t,0,2.1,.15);o.rol=s*.36*w;o.look=w*.8;o.ear=-.22*w;o.dil=.5*w;o.up=.04*w;}},
 turn:{d:4.8,hold:1,f(t,o,i,s){spin=s*Math.PI*2*ss(t/3.9);const w=win(t,.1,3.6);o.look=.8;o.yaw=s*.45*w;o.pit=.12*w;o.low=.14*w;o.sq=sin(t*9)*.03*w;o.a.forEach((a,k)=>{a.x=Math.max(0,sin(t*9+k*Math.PI))*.55*w;});o.sw=.5*w;if(hit(t,4))kick('squash',-2.6);}},
 pounce:{d:3.6,f(t,o){const w=win(t,.1,1.95),j=win(t,2.05,2.5,.12);o.low=.55*w;o.lean=sin(t*17)*.055*win(t,.7,1.9);o.pit=-.05*w+.2*j;o.look=1;o.dil=.8*w;o.ear=-.15+.2*w;o.sw=.5*w;o.a.forEach(a=>{a.x=1.5*j;a.dz=.2*j;});o.hz=.4*j;if(hit(t,2.05))kick('hop',7.5);if(hit(t,2.75))kick('squash',-3.4);o.mk='smile';}},
 knead:{d:5.5,pet:1,f(t,o){const w=win(t,.1,5);o.a.forEach((a,k)=>{const q=Math.max(0,sin(t*5.2+k*Math.PI));a.x=.62*q*w;a.dy=.10*q*w;});o.lean=sin(t*5.2)*.03*w;o.lid=.95*w;o.pit=.10*w;o.look=w;o.low=.12*w;o.mk='smile';o.sw=.3;}},
 meow:{d:1.7,s:'মিঁয়াও!',f(t,o){const w=win(t,.15,1.1,.18);o.mk=w>.35?'open':'';o.yk=.42*w;o.pit=-.12*w;o.look=.7;}},
 bunt:{d:3,f(t,o,i,s){const w=win(t,.1,2.2,.45);o.hz=1.15*w;o.up=-.22*w;o.pit=.24*w;o.rol=s*sin(t*4.4)*.30*w;o.yaw=s*sin(t*4.4)*.22*w;o.look=1;o.lid=w>.5?1:0;o.ear=.25*w;o.mk='smile';o.sw=.6;if(hit(t,1.2))puff(4);}},
 back:{d:3.6,f(t,o){const w=win(t,.1,2.9);o.yaw=.88*w;o.pit=.12*w;o.rol=.10*w;o.look=1;o.lean=-.05*w;o.sw=.9;o.dil=.4;look.x=.9;}},
 scratch:{d:3.8,f(t,o,i,s){const w=win(t,.1,3.1,.35);o.leg=w;o.legI=i;o.rol=-s*.40*w;o.yaw=s*.12*w;o.pit=.12*w;o.sx=s*.12*w;o.up=-.12*w;o.lean=s*.10*w;o.look=1;o.lid=w>.5?1:0;o.jy=sin(t*34)*.018*w;o.mk='smile';}},
 lips:{d:1.7,f(t,o){const w=win(t,.1,1.3,.15);o.tng=w*(sin(t*9)>-.2?1:0);if(w>.2)o.mk='lick';o.pit=.03;}},
 shake:{d:1.1,f(t,o){const w=win(t,0,.8,.1);o.jy=sin(t*30)*.30*w;o.lid=w>.4?1:0;o.look=1;o.ear=sin(t*30)*.3*w;}},
 beg:{d:5.6,s:'মিঁয়াও… বাটিটা খালি',f(t,o){const l=win(t,.1,2.7),k=win(t,.7,2.5)*(.6+.4*sin(t*7)),u=win(t,3.2,5.1);o.look=1;o.yaw=-.62*l;o.pit=.36*l-.20*u;o.rol=.12*l+.20*u;o.lean=.10*l;o.a[0].z=-.95*win(t,.6,2.5);o.a[0].x=.30*k;o.bowl=.07*sin(t*7)*win(t,.8,2.4);o.dil=.75*u;look.x=l>.5?-1:0;look.y=l>.5?-.7:.3;if(u>.4&&t<4.2)o.mk='open';}},
 reach:{d:3.8,s:'একটু বসবে আমার সাথে?',f(t,o,i,s){const w=win(t,.2,2.9);o.a[i].x=(1.35+sin(t*6)*.18)*w;o.a[i].dx=-s*.08*w;o.pit=-.22*w;o.rol=s*.16*w;o.look=1;o.dil=.6*w;look.x=0;look.y=.3;}},
 away:{d:5,f(t,o,i,s){const w=win(t,.1,3.1,.7),g=win(t,3.5,4.6);o.look=1;o.yaw=s*.72*w;o.pit=.12*w-.08*g;look.x=w>.3?s*.8:-.1;look.y=0;o.lid=.12*w;o.dil=.4*g;}},
 sigh:{d:3,f(t,o){o.sq=.055*win(t,.1,.9,.6)-.05*win(t,1.3,2.2,.4);o.pit=.10*win(t,1.2,2.6);o.lid=.35*win(t,1.1,2.4);}},
 lift:{d:4.2,f(t,o,i,s){const w=win(t,.1,3,.6);o.look=1;o.pit=-.24*w;o.up=.12*w;o.rol=s*.10*w;o.lid=-.22*w;o.ear=-.5*w;o.dil=.5*w;look.x=0;look.y=.2;}},
 nod:{d:6,f(t,o){const w=ss(t/3.6)*(t<4?1:0),j=win(t,4,4.9,.1);o.look=1;o.pit=.42*w-.10*j;o.lid=t<4?ss(t/2.4):0;o.ear=.2*w-.25*j;o.dil=.5*j;if(hit(t,4)){kick('squash',1.6);kick('ear0',5);kick('ear1',5);}}},
 slow:{d:3.2,f(t,o){o.lid=win(t,.2,1.1,.5)+win(t,1.9,2.5,.35)*.9;o.look=.7;o.pit=.03;look.x=0;look.y=.1;o.mk='smile';}},
 twitch:{d:1.8,f(t,o,i){if(hit(t,.1))kick('ear'+i,9);if(hit(t,.45))kick('ear'+i,8);o.a[i].dz=.10*win(t,.7,.9,.08)+.08*win(t,1.15,1.3,.08);o.sw=.5*win(t,.5,1.3);}},
 dream:{d:4.2,f(t,o){const w=win(t,.2,3.5);o.a.forEach((a,k)=>{a.dz=.10*Math.max(0,sin(t*9+k*2.6))*w;a.x=.05*w*sin(t*9+k*2.6);});o.pit=sin(t*7)*.02*w;o.ear=sin(t*8)*.12*w;o.tng=sin(t*6)>.5?w:0;if(o.tng>.4)o.mk='lick';o.sw=.35*w;}},
 snug:{d:6,f(t,o,i,s){const w=win(t,.1,5,1);o.rol=s*.24*w;o.yaw=s*.24*w;o.sx=s*.10*w;o.sq=.05*win(t,.4,1.2,.5);}},
 peek:{d:3.4,f(t,o,i){const w=win(t,.2,2.4,.4);if(w>.1){o.wink=i;o.winkK=w;}o.ear=-.2*w;o.pit=-.05*w;}},
 flop:{d:6.2,pet:1,s:'পেটটা চুলকে দাও!',f(t,o){const w=win(t,.05,5.4,.5);o.flop=w;o.a.forEach((a,k)=>{a.x=(.95+sin(t*3.4+k*2)*.22)*w;});o.rol=.22*w+sin(t*2.2)*.12*w;o.pit=-.05;o.look=.8;o.dil=.5*w;o.mk='open';o.sw=.4;}},
 grab:{d:2.6,pet:1,s:'খপ! ধরেছি!',f(t,o){const w=win(t,0,2.1,.12);o.a.forEach((a,k)=>{a.x=(1.12+sin(t*22+k)*.05)*w;a.dx=-(k?1:-1)*.12*w;a.dz=.12*w;});o.pit=.30*w+sin(t*14)*.05*w;o.dil=.9*w;o.look=1;o.mk='open';o.ear=.35*w;}},
 greet:{d:3.4,s:'এসেছ!',f(t,o,i,s){const w=win(t,0,2.6,.2);if(hit(t,.12)||hit(t,.72))kick('hop',2.7);o.a[i].x=(2.0+sin(t*11)*.28)*win(t,1.1,2.5);o.a[i].z=s*.15*w;o.ear=-.22*w;o.sw=.8*w;o.dil=.6*w;o.look=1;o.pit=-.12*w;o.mk='open';look.x=0;look.y=.2;}},
};
// কোন মেজাজে কোনটা, কতক্ষণ পরপর; তালিকায় যেটা বেশিবার সেটা বেশি হয়
const POOL={happy:['groom','groom','butterfly','yarn','stretch','tilt','tilt','turn','pounce','knead','meow','bunt','back','scratch','slow'],hungry:['beg','beg','lips','tilt','meow','groom','back','reach','butterfly'],sad:['sigh','away','away','reach','lips','lift'],weak:['sigh','lift','lift','snug'],work:['slow','groom','nod','tilt','stretch','sigh'],sleep:['twitch','twitch','dream','snug','sigh','peek']};
const GAP={happy:[1.6,4],hungry:[2,4.5],sad:[3,6],weak:[4,8],work:[9,18],sleep:[4,8]};
let act=null,actEnd=0,actWait=2.5,lastAct='',spin=0,DT=.012,lure=false,lureT=0,lureAt=-9,lureHit=0,taps=[],bag=[];
const hit=(t,at)=>t>=at&&t-DT<at;
const start=(k,i=Math.random()<.5?0:1,quiet=false)=>{act={k,t:0,i,quiet};lastAct=k;if(ACT[k].s&&!quiet)say.textContent=ACT[k].s;};
const stop=()=>{act=null;butterfly.visible=ball.visible=false;actEnd=time;const g=GAP[mood];actWait=g[0]+Math.random()*(g[1]-g[0]);};
// থলে থেকে তোলা: সবগুলো একবার করে হওয়ার আগে একই জিনিস ফিরে আসে না
const pick=()=>{if(!bag.length||bag.mood!==mood){bag=[...POOL[mood]].sort(()=>Math.random()-.5);bag.mood=mood;}let k=bag.pop();if(k===lastAct&&bag.length){const q=bag.pop();bag.unshift(k);k=q;}return k;};
const puff=n=>{for(let i=0;i<n;i++)setTimeout(()=>hearts(host.clientWidth*(.35+Math.random()*.3),host.clientHeight*(.3+Math.random()*.15)),i*110);};
const zed=()=>{const s=document.createElement('span');s.className='h z';s.textContent='z';const v=T.set(.75,.75,.6);H.localToWorld(v).project(cam);s.style.left=(v.x+1)/2*host.clientWidth+'px';s.style.top=(1-v.y)/2*host.clientHeight-14+'px';s.style.fontSize=15+Math.random()*13+'px';host.append(s);setTimeout(()=>s.remove(),2600);};
// ---------- ছোঁয়া
const ray=new THREE.Raycaster(), ptr=new THREE.Vector2(9,9), hitObj=[]; const proxy=(p,r,x,y,z,name)=>{const m=new THREE.Mesh(new THREE.SphereGeometry(r,16,12),new THREE.MeshBasicMaterial({visible:false}));put(p,m,x,y,z);m.userData.z=name;hitObj.push(m);};
proxy(H,1.08,0,0,-.05,'head');proxy(H,.17,0,-.225,1.02,'nose');proxy(H,.36,0,-.62,.62,'chin');proxy(torso,.80,0,.85,.02,'belly');arms.forEach(a=>proxy(a,.36,0,-.88,.20,'paw'));ears.forEach(e=>proxy(e,.27,0,.42,.05,'ear'));[0,1,2].forEach(()=>proxy(cat,.30,1.4,1,-.4,'tail'));const tailHit=hitObj.slice(-3);
let down=false,zone=null,petT=0,lastPet=-9,love=0,lx=0,ly=0,lastHeart=0,time=0,look={x:0,y:0},blinkAt=2,blink=0,earAt=3,closeHold=0; const P=V(),T=V(),hw=V();
const loc=e=>{const r=renderer.domElement.getBoundingClientRect();ptr.set((e.clientX-r.left)/r.width*2-1,1-(e.clientY-r.top)/r.height*2);return r;};
const lines={head:'গরররর… আরেকটু!',chin:'থুতনির নিচে! একদম ঠিক জায়গা',belly:'হিহি, সুড়সুড়ি লাগে!',paw:'হাই ফাইভ!',nose:'হাঁচ্চো!',ear:'কানে না, কানে না!',tail:'এই! আমার লেজ!'};
function touch(e,first){ const r=loc(e); ray.setFromCamera(ptr,cam); const h=ray.intersectObjects(hitObj)[0]; const mv=Math.hypot(e.clientX-lx,e.clientY-ly);
 if(!h||eat>0){zone=null;if(eat<=0&&(first||lure))tease(first);return;} if(lure&&!first)return tease(false); let z=h.object.userData.z; if(z==='head'&&H.worldToLocal(T.copy(h.point)).y<-.48)z='chin'; const nose=ray.intersectObject(hitObj[1])[0]; if(first&&nose)z='nose'; else if(z==='nose')z='head';
 T.set((e.clientX-lx)/r.width*9,-(e.clientY-ly)/r.height*9,0); if(!first)U.vel.value.lerp(T.clampLength(0,1),.5); lx=e.clientX;ly=e.clientY; P.copy(h.point);
 if(act&&!ACT[act.k].pet&&!ACT[act.k].hold)stop();
 if(first){taps=taps.filter(q=>time-q<1.1);taps.push(time);if(taps.length>3&&mood!=='sleep'&&mood!=='weak'){taps=[];petT=0;start('shake');say.textContent='উফ, আস্তে!';lastPet=time;zone=null;down=false;return;}}
 if(first||zone!==z){ if(z==='ear')kick(P.x<hw.x?'ear0':'ear1',13); if(z==='tail')kick('sw',6); const pz=z==='chin'?'head':z; if(pz!==petZ){petT=0;petZ=pz;} if(z==='nose'){kick('squash',-5);kick('hp',-5);closeHold=.5;} if(z==='paw'){paw=h.point.x<0?0:1;pawT=time;}; if(z==='belly')kick('roll',2); }
 zone=z; lastPet=time; if(first||mv>1.5){petT+=.02;if(!act&&mood==='happy'){if(z==='belly'&&petT>.9){petT=0;start(Math.random()<.6?'flop':'grab',1);}else if((z==='head'||z==='chin')&&petT>1.8){petT=0;start('knead');}} love=Math.min(1,love+.05);}
 const low=mood==='hungry'||mood==='sad'||mood==='weak'; say.textContent=mood==='sleep'?'গরর… (ঘুমের মধ্যেই)':low&&z!=='nose'?'গরর… আদর ভালো, পেট কিন্তু খালি':act&&ACT[act.k].s?ACT[act.k].s:lines[z];
 if((first||mv>1.5)&&time-lastHeart>.17&&z!=='nose'&&z!=='ear'&&z!=='tail'){lastHeart=time;hearts(e.clientX-r.left,e.clientY-r.top);post({pet:1});} }
// ফাঁকা জায়গায় আঙুল: একটা আলোর ফোঁটা, মিনি সেটা ধরতে চায়
let petZ=''; const plane=new THREE.Plane(new THREE.Vector3(0,0,1),-1.5),lureP=V();
function tease(first){ if(mood==='sleep')return; ray.ray.intersectPlane(plane,lureP); lureP.y=Math.max(.15,lureP.y); if(first){lure=true;lureT=0;lureAt=time;if(act&&!ACT[act.k].hold)stop();} lastLure=time; }
let lastLure=-9;
const el=renderer.domElement; el.onpointerdown=e=>{down=true;try{el.setPointerCapture(e.pointerId)}catch{};lx=e.clientX;ly=e.clientY;touch(e,true)}; el.onpointermove=e=>{if(down)touch(e,false);else loc(e)}; el.onpointerup=el.onpointercancel=()=>{down=false;zone=null;lure=false}; el.onpointerleave=()=>{if(!down)ptr.set(9,9)};
// ---------- প্রতি ফ্রেম
let gazeAt=0,gx=0,gy=0,earI=0,earY=0,legI=0,winkI=-1,zAt=2,lipsAt=0,acting=true; const tp=V();
const mat=new THREE.Matrix4(),qt=new THREE.Quaternion();
function frame(dt){ time+=dt; DT=dt; const m=M[mood], o=newPose(); U.t.value=time;
 if(eat>0){ eat+=dt; if(eat>3.6){const back=mood!=='happy'; set('happy');ate=true;lipsAt=time+2.6;kick('hop',4.5);kick('squash',2.5);love=1;lastPet=-9; say.textContent=back?'ইয়াম! এখন ভালো লাগছে':'ইয়াম! পেট ভরে গেছে';M.happy.say=time; for(let i=0;i<5;i++)setTimeout(()=>hearts(host.clientWidth*(.35+Math.random()*.3),host.clientHeight*(.3+Math.random()*.15)),i*120);} }
 if(time>yawnAt){yawnAt=time+20+Math.random()*20; if(eat<=0&&!act&&!lure&&(mood==='happy'||mood==='hungry')&&time-lastPet>3)yawn=1.7;} yawn=Math.max(0,yawn-dt); let yk=yawn>0?Math.sin(clamp(1-yawn/1.7,0,1)*Math.PI):0, chew=eat>.75&&eat<3.3; const pet=eat<=0&&(time-lastPet<.55||(down&&zone))?1:0, asleep=mood==='sleep', awake=!asleep; love=Math.max(0,love-dt*.25);
 H.getWorldPosition(hw);
 if(act){ act.t+=dt; const c=ACT[act.k]; if(act.t>=c.d)stop(); else c.f(act.t,o,act.i,act.i?1:-1); }
 else if(!pet&&!lure&&eat<=0&&!yk&&!M.happy.say&&time-lastPet>1.4&&time-actEnd>actWait&&acting)start(pick(),undefined,Math.random()<.35);
 if(!act)spin+=(Math.round(spin/6.2832)*6.2832-spin)*Math.min(1,dt*7);
 lureM.visible=lure; if(lure){ lureT+=dt; const lk=mood==='weak'?.35:mood==='sad'?.6:1; lureM.position.copy(lureP);lureM.scale.setScalar(.55+sin(time*9)*.07); watch(o,lureP,lk); o.ear=-.2*lk; o.dil=.9*lk;
  if(lk===1){ o.low=.12; const i=lureP.x<0?0:1, sh=Math.hypot(lureP.x-(i?.31:-.31),lureP.y-1.1), c=(time-lureAt)%1.05; if(sh<1.75&&lureP.y<2.5&&c>.35){const k=win(c,.35,.75,.12);swat(o,i,lureP,k);if(k>.95&&sh<1.2&&time-lureHit>1.6){lureHit=time;kick('squash',1.5);post({pet:1});}} if(lureT>3.2&&time-lureAt>3.2){lureAt=time;kick('hop',6);kick('squash',-1);} o.lean=sin(time*17)*.04*(lureT>2.2&&lureT<3.2?1:0); o.sw=.6; }
  say.textContent=time-lureHit<1?'ধরে ফেলেছি!':'ওটা কী? ধরব!'; }
 yk=Math.max(yk,o.yk); if(asleep&&time>zAt){zAt=time+2.2+Math.random();if(acting&&!pet)zed();}
 U.touch.value.lerp(P,.5); U.press.value=spring('press',down&&zone?1:0,dt,90,16); U.vel.value.multiplyScalar(.9); U.mess.value=spring('mess',m.mess*(1-.5*love),dt,20,8); U.fade.value=spring('fade',m.fade,dt,20,8);
 const low=spring('low',Math.min(1.05,m.low+o.low),dt,40,11), breathe=Math.sin(time*(asleep?1.5:2.3)), purr=pet?Math.sin(time*85)*.006:0;
 // মাথা আঙুলের দিকে যায়, গা ঘষে
 let yaw=0,pit=m.pitch,rol=0,up=0,sx=0;
 if(pet&&zone!=='nose'){ const dx=clamp(P.x-hw.x,-1,1),dy=clamp(P.y-hw.y,-1,1); if(zone==='head'||(!zone&&P.y>hw.y-.7)){yaw=dx*.50;rol=-dx*.42;pit=-dy*.30-.05;up=.07;sx=dx*.17;} else if(zone==='chin'){pit=-.42;up=.10;rol=dx*.3;} else if(zone==='ear'){rol=dx*.5;yaw=dx*.25;} else if(zone==='tail'){yaw=.95;pit=.15;} else if(zone==='belly'){pit=.24;rol=Math.sin(time*13)*.10;yaw=dx*.3;} else {pit=.22;yaw=dx*.5;} rol+=Math.sin(time*4.2)*(zone==='paw'?.02:.07); }
 else if(awake){ if(Math.abs(ptr.x)<=1&&Math.abs(ptr.y)<=1){look.x=ptr.x;look.y=ptr.y;} else { if(time>gazeAt){gazeAt=time+.7+Math.random()*2.6;const c=Math.random()<.4;gx=c?0:(Math.random()*2-1)*.75;gy=c?.1:(Math.random()-.45)*.6;} if(!o.look){const q=Math.min(1,dt*16);look.x+=(gx-look.x)*q;look.y+=(gy-look.y)*q;} } const w=mood==='weak'?.3:1; yaw=look.x*.42*w;pit+=-look.y*.20*w;rol=-look.x*.08+(mood==='hungry'?Math.sin(time*.9)*.14:Math.sin(time*.7)*.04);
  const q=1-Math.min(1,o.look); yaw*=q;rol*=q;pit=m.pitch*(o.look?1-.6*Math.min(1,o.look):1)+(pit-m.pitch)*q; }
 yaw+=o.yaw;pit+=o.pit;rol+=o.rol;up+=o.up;sx+=o.sx;
 if(pet)yawn=0; if(yk){pit-=yk*.30;rol+=yk*.10;} if(eat>0){ if(eat<.6){yaw=-.55;pit=.05;rol=.12;sx=-.05;} else if(chew){yaw=-.62;pit=.62+Math.sin(time*15)*.05;rol=.16;sx=-.52;up=-.42*(1-m.low);} else {yaw=0;pit=-.1;} }
 const sq=spring('squash',0,dt,120,9)+breathe*(asleep?.024:.012)+spring('sq2',o.sq,dt,60,12);
 head.rotation.set(spring('hp',pit,dt,60,9),spring('hy',yaw,dt,60,9)+o.jy,spring('hr',rol,dt,60,9)); head.position.set(spring('hx',sx,dt),.20+spring('hu',up,dt)+breathe*.012+purr,.08+spring('hz',o.hz,dt,50,11));
 // নিচু হয়ে শোয়া
 body.scale.set(1+low*.22-sq*.4,1-low*.42+sq,1+low*.25); body.position.y=.95-low*.40; neck.position.set(0,1.72-low*1.13+sq*.7,.08+low*.72); collar.visible=bell.visible=low<.6; const fl=spring('flop',o.flop,dt,45,10); cat.rotation.set(0,spin,-1.46*fl); torso.rotation.z=spring('lean',o.lean,dt,140,13)+spring('roll',pet&&zone==='belly'?Math.sin(time*13)*.05:chew?.17*(1-m.low):0,dt,90,8); cat.position.y=Math.max(0,spring('hop',0,dt,90,9))+.74*fl; const lg=spring('leg',o.leg,dt,90,13); hips.forEach((h,i)=>{const s=i?1:-1,k=i===o.legI||!act?lg*(i===legI?1:0):0;h.scale.setScalar(1+low*.1);h.position.set(s*(.68+.10*k),.46+.42*k,.12+.16*k);h.rotation.z=s*.35*k;const w=sin(time*34)*.07*k;feet[i].position.set(s*(.74+.30*k),.13+1.42*k+w,.66-.16*k+w*.5);feet[i].rotation.set(-1.1*k,0,-s*.35*k);}); if(o.leg)legI=o.legI;
 cat.position.x=-1.42*fl+spring('cx',act&&act.k==='turn'?.34:0,dt,30,10); arms.forEach((a,i)=>{const s=i?1:-1; const q=o.a[i]; a.rotation.x=-low*1.35-spring('ax'+i,q.x,dt,130,15)-Math.max(0,spring('arm'+i,pet&&zone==='belly'?.35+Math.sin(time*13+i*3)*.3:paw===i&&time-pawT<(down&&zone==='paw'?9:.9)?2.0:0,dt,90,11))*(1-low*.75); a.position.set(s*(.31+low*.40)+spring('adx'+i,q.dx,dt,110,15),1.12-low*.86+spring('ady'+i,q.dy,dt,110,15),.60+low*.28+spring('adz'+i,q.dz,dt,110,15)); a.rotation.z=spring('az'+i,q.z,dt,130,15);});
 // কান
 if(time>earAt){kick(Math.random()<.5?'ear0':'ear1',7);earAt=time+1.5+Math.random()*4;earI=Math.random()<.5?0:1;earY=(Math.random()-.5)*1.1;} ears.forEach((e,i)=>{const s=i?1:-1,side=pet&&zone==='head'?clamp((P.x-hw.x)*s,0,1)*.7+.15:0; const d=spring('ear'+i,m.ear*(1-.35*love)+side+o.ear,dt,110,9); e.rotation.z=-s*(.34+d*.62); e.rotation.x=-d*.18;e.rotation.y=spring('ey'+i,look.x*.28+(i===earI?earY:0),dt,60,11); e.position.y=.62-d*.09;});
 // চোখ
 if(time>blinkAt){blink=1;blinkAt=time+2+Math.random()*3.5;} blink=Math.max(0,blink-dt*7); closeHold=Math.max(0,closeHold-dt); if(S.wasPet&&!pet&&awake)slowB=1.1; S.wasPet=pet; slowB=Math.max(0,slowB-dt); const shut=(pet&&mood!=='sleep'&&(zone!=='paw'))||closeHold>0||yk>.45||(slowB>0&&slowB<.6)||eat>3.3, bl=Math.sin(blink*Math.PI);
 const lid=spring('lid',shut?1:clamp(m.lid*(asleep?1:1-.4*love)+o.lid,0,1),dt,160,20), wk=spring('wink',o.winkK||0,dt,90,17), dl=spring('dil',o.dil+(asleep?0:-.16),dt,40,11); if(o.wink>=0)winkI=o.wink; eyes.forEach((o,i)=>{const ld=i===winkI?Math.max(0,lid-.62*wk):lid,k=Math.max(ld,bl),c=ld>.86; o.u.dil.value=dl; o.ball.visible=!c; o.cover.visible=k>.03; o.cover.scale.set(c?1:.97,c?1:.99,c?1:1.42); const cu=o.cover.material.uniforms; cu.cut.value=c?-9:(.52-k*1.04+.045)*.6; cu.tilt.value=o.u.tilt.value; o.arc.visible=c&&!asleep; o.arcS.visible=c&&asleep; o.u.lid.value=k; o.u.tilt.value=o.s*(mood==='sad'||mood==='weak'?.55:0)*(1-k); o.ball.position.x=clamp(look.x,-1,1)*.034;o.ball.position.y=clamp(look.y,-1,1)*.018;o.ball.scale.setScalar(1+(mood==='hungry'?.07:0));});
 const br=spring('brow',m.brow*(1-love*.5),dt,60,10); brows.forEach((b,i)=>{const s=i?1:-1;b.visible=br>.08;b.rotation.set(-.3,s*.35,-s*br*1.1);b.position.y=.40+br*.05;});
 const mk=o.mk==='lick'?'lick':act&&o.mk?o.mk:pet&&zone!=='nose'?(zone==='belly'?'open':'smile'):closeHold>0?'o':yk>.12?'open':eat>0?(chew?(Math.sin(time*15)>0?'open':'smile'):'open'):m.m; smile.visible=mk==='smile'||mk==='open';frown.visible=mk==='sad';mouth.visible=mk==='open'||mk==='o'||mk==='lick';tongue.visible=mk==='open'||mk==='lick'; const tg=spring('tng',mk==='lick'?o.tng:0,dt,260,24);tongue.position.set(0,-.03-.085*tg,.035+.05*tg);tongue.scale.set(1+.35*tg,1+1.15*tg,1+.5*tg); if(mk==='lick')smile.visible=true;mouth.scale.set(mk==='o'?.62:1.05,mk==='o'?.72:1+Math.sin(time*3)*.05+yk*.75,1); U.blush.value=spring('blush',pet?1:mood==='happy'?.6:.12,dt/2,30,10); wh.forEach((w,i)=>w.rotation.z=(i?1:-1)*(Math.sin(time*2.1)*.03+(pet?.10:0)-m.ear*.12)+purr*3);
 // লেজ
 const sw=spring('sw',(pet?1.15:m.tail)+o.sw,dt,30,9); for(let j=0;j<TN;j++){const u=j/(TN-1),a=u*2.5+Math.sin(time*(1.6+sw)-u*2.4)*.32*sw; const rise=clamp(sw*1.25,0,1)*(1-low*.9); if(j%5===4)tailHit[(j-4)/5].position.copy(tp); const x=.55+Math.sin(u*1.9)*.95+Math.sin(time*(1.7+sw*1.2)-u*2.6)*.20*sw*u-fl*(.45+u*.75), y=.20+rise*(Math.pow(u,1.25)*1.65), z=-.35+(1-rise)*u*1.15-rise*u*.05; const r=.185*(1-.22*u)*(j===TN-1?.92:1); tp.set(x,y,z);mat.compose(tp,qt.identity(),V(r,r,r)); for(let i=0;i<SHELLS;i++)tail.setMatrixAt(j*SHELLS+i,mat);} tail.instanceMatrix.needsUpdate=true;
 bowl.position.x=-1.42+o.bowl; bowl.visible=eat>0||(mood!=='sleep'&&mood!=='weak'); fish.visible=eat>0?eat<3.1:!!m.fish&&!ate; const fall=eat>0?clamp(1-eat/.45,0,1):0; fish.position.y=.40+fall*(2-fall)*1.7+Math.sin(time*2)*.01; fish.scale.setScalar(chew?clamp(1-(eat-.9)/2.2,.05,1):1); blanket.visible=!!m.blanket; blanket.position.set(0,.12,-.28); blanket.scale.set(1.46,1.30+breathe*.02,1.0);
 if(!pet&&say.dataset.p==='1'&&eat<=0&&!act&&!lure)say.textContent=m.s; if(M.happy.say&&time-M.happy.say>2.5){M.happy.say=0;if(!pet&&mood==='happy')say.textContent=m.s;} say.dataset.p=pet||lure||(act&&ACT[act.k].s)?'1':'0'; if(lipsAt&&time>lipsAt){lipsAt=0;if(!act&&!pet)start('lips');} }
let sent='',next=null,run=true,wake=0,seen=false;
const talk=()=>{const busy=(time-lastPet<.55||(down&&zone))||eat>0||M.happy.say||lure||(act&&ACT[act.k].s&&!act.quiet&&(mood!=='work')), t=busy?say.textContent:''; if(t!==sent){sent=t;post({say:t||null});}};
let gone=-1e9; const hello=()=>{if(eat>0||pokes()||(act&&ACT[act.k].hold))return; if(act)stop(); if(mood==='happy')start('greet');else if(mood==='hungry'||mood==='sad')start('reach');else if(mood==='weak')start('lift');else if(mood==='sleep')start('peek');}, pokes=()=>down||time-lastPet<2;
const cmd=c=>{ let hi=false; if('run' in c){ if(c.run&&!(run&&seen)&&performance.now()-gone>2e4)hi=true; if(!c.run&&run)gone=performance.now(); run=c.run;seen=true; } if(c.feed){if(mood==='sleep')set('happy');ate=false;feed();next=c.mood||next;}
 else if(c.mood&&c.mood!==mood){ if(eat>0||M.happy.say)next=c.mood; else set(c.mood);} wake=2; if(hi&&!c.feed)setTimeout(hello,500); };
function size(){const w=host.clientWidth,h=host.clientHeight;renderer.setSize(w,h);cam.aspect=w/h;cam.fov=w/h<1?25.5/(w/h):25.5;cam.updateProjectionMatrix();} addEventListener('resize',size); size(); set('happy');
// আদর বা খাওয়ার সময় পুরো গতি, বাকি সময় সেকেন্ডে ৩০ ছবি; থামতে বললে ব্যাটারি খরচ নেই
let prev=performance.now(),slow=12,acc=0,quality=0;
const step=()=>{ quality++; if(quality===1)renderer.setPixelRatio(Math.min(renderer.getPixelRatio(),1.5)); else if(quality===2)setShells(13); else if(quality===3)renderer.setPixelRatio(1); else setShells(9); size(); slow=12; };
const loop=n=>{ requestAnimationFrame(loop); const gap=(n-prev)/1000; prev=n; const busy=down||time-lastPet<1.5||eat>0||M.happy.say; acting=run;
 if(next&&eat<=0&&!M.happy.say){set(next);next=null;}
 if(!run&&!busy&&!act){ if(wake<=0){acc=0;return;} } wake-=gap;
 if(gap<.2&&!document.hidden){slow=slow*.95+gap*1000*.05; if(slow>24&&quality<4)step();}
 acc=Math.min(.1,acc+gap); if(!busy&&time>1&&acc<.030)return;
 const k=Math.ceil(acc/.012);for(let i=0;i<k;i++)frame(acc/k);acc=0;renderer.render(scene,cam);talk(); };
requestAnimationFrame(loop); addEventListener('message',e=>{if(typeof e.data==='string'&&e.data.startsWith('mini>'))cmd(JSON.parse(e.data.slice(5)))});
window.MINI={cmd,setShells,still:()=>{blinkAt=1e9;yawnAt=1e9;run=false;acting=false;gazeAt=earAt=zAt=1e9;gx=gy=0;},at:(i,dy=0)=>{const v=V(0,dy,0);hitObj[i].localToWorld(v).project(cam);return [(v.x+1)/2,(1-v.y)/2]},set,feed,act:(k,i=1)=>start(k,i),acts:Object.keys(ACT),yawn:()=>{yawn=1.7},step:(s)=>{for(let i=0;i<s/.012;i++)frame(.012);renderer.render(scene,cam)},hop:()=>kick('hop',5),info:()=>({act:act&&act.k,ms:slow,quality,mood,pr:renderer.getPixelRatio(),tri:renderer.info.render.triangles})};
post({ready:1});
