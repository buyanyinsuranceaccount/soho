/* Soho Merch v2: catalogue + photoreal garment renderer (shared with v1) */
window.ENG={};
(()=>{
const lumH=h=>{const n=parseInt(h.slice(1),16);return(.299*(n>>16)+.587*(n>>8&255)+.114*(n&255))/255};
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const COL={'white':'#f1ede6','black':'#19191c','burgundy':'#5f1f2b','olive green':'#5f6448','navy blue':'#1f2a44','heather grey':'#a6a7a9','dark green':'#23392c','sand':'#c8b391','blush':'#e6c2bb','beige':'#d6c6a6','pink':'#e9b3c2'};
/* Real fabric colours, sampled from Soho Merch's own photos so renders match them.
   PSW = what the swatch shows (the photo colour); PCOL = the value the renderer needs to reproduce it. */
const PSW={allday:{black:'#1b191a',white:'#dee2ea',burgundy:'#5c2a30','olive green':'#a2b6a1'},ohso:{black:'#1e1e1e','heather grey':'#ced0d2','dark green':'#4e553f',sand:'#e2dfd2',white:'#e3e7ed'},crop:{white:'#e6e6e6',blush:'#d2c5db','olive green':'#a6b9a5',black:'#262324'},long:{sand:'#ddd5ca',white:'#e9e9f4',black:'#1f1f25'},club:{'navy blue':'#2a3043',black:'#1a191a'},clique:{'heather grey':'#ced4d9',white:'#e7f0f9',black:'#101216'},sohood:{black:'#1d1d1d',white:'#e6e8ec','heather grey':'#d0d6dc'},zip:{black:'#131314','navy blue':'#313445'},snap:{'dark green':'#3c5132',black:'#1e201e',beige:'#deccb9',pink:'#c5b5cc'}};
const PCOL={'allday':{'black':'#080607','white':'#dce0e9','burgundy':'#561e26','olive green':'#a0b49f'},'ohso':{'black':'#0c0c0c','heather grey':'#cccfd1','dark green':'#495139','sand':'#e1ded1','white':'#e1e6ec'},'crop':{'white':'#dbdbdb','blush':'#c7bbd0','olive green':'#9daf9c','black':'#0d0a0b'},'long':{'sand':'#dad2c8','white':'#e5e6f1','black':'#0b0c14'},'club':{'navy blue':'#1d253b','black':'#060406'},'clique':{'heather grey':'#ccd1d5','white':'#e4edf5','black':'#010103'},'sohood':{'black':'#080808','white':'#e1e3e8','heather grey':'#ccd2d8'},'zip':{'black':'#010101','navy blue':'#24273b'},'snap':{'dark green':'#354c2a','black':'#0c0f0c','beige':'#deccb9','pink':'#c5b5cb'}};
const hex=(k,c)=>PCOL[k]?.[c]||PSW[k]?.[c]||COL[c]||'#ffffff',swatch=(k,c)=>PSW[k]?.[c]||COL[c]||'#ffffff';
const MED={zip_s:.878,zip_sr:.878,zip_b:.882,snap_s:.863,snap_sr:.863,snap_b:.886,tee_s:.871,tee_sr:.871,longsleeve_s:.922,longsleeve_sr:.922,hoodie_s:.89,hoodie_sr:.89,crew_s:.871,crew_sr:.871,polo_s:.855,polo_sr:.855,crop_s:.847,crop_sr:.847,tee_f:.841,tee_b:.848,crop_f:.847,crop_b:.859,longsleeve_f:.834,longsleeve_b:.847,polo_f:.859,polo_b:.874,crew_f:.853,crew_b:.873,hoodie_f:.841,hoodie_b:.854,zip_f:.862,snap_f:.881};
const ALL=['screen','dtg','emb','puff','dtf'];
const P={
 allday:{name:'Soho All Day',kind:'Regular fit tee, premium stitch',gsm:200,fit:'Regular',t:[58,55,52,49],cols:['black','white','burgundy','olive green','navy blue'],v:{front:'tee_f',back:'tee_b'},m:ALL,a:{front:['front',.5,.38,.30],chest:['front',.61,.29,.10],back:['back',.5,.33,.34]}},
 ohso:{name:'Soho Street',kind:'Oversized drop-shoulder tee',gsm:250,fit:'Oversized',t:[68,65,61,58],cols:['black','heather grey','dark green','sand','white'],v:{front:'tee_f',back:'tee_b'},m:ALL,a:{front:['front',.5,.38,.30],chest:['front',.61,.29,.10],back:['back',.5,.33,.34]}},
 crop:{name:'Core Crop',kind:"Oversized women's crop top",gsm:240,fit:'Oversized',t:[55,52,49,46],cols:['white','blush','olive green','black'],v:{front:'crop_f',back:'crop_b'},m:ALL,a:{front:['front',.5,.45,.28],chest:['front',.6,.37,.09],back:['back',.5,.43,.32]}},
 long:{name:'Soho All Day Long',kind:'Relaxed long sleeve tee',gsm:240,fit:'Relaxed',t:[76,72,68,64],cols:['sand','white','black'],v:{front:'longsleeve_f',back:'longsleeve_b'},m:ALL,a:{front:['front',.5,.36,.27],chest:['front',.6,.27,.09],back:['back',.5,.32,.30]}},
 club:{name:'Soho Club',kind:'Classic polo',gsm:200,fit:'Regular',t:[72,69,65,62],cols:['navy blue','black'],v:{front:'polo_f',back:'polo_b'},m:['emb','dtf','screen','dtg'],a:{chest:['front',.6,.33,.09],front:['front',.5,.5,.22],back:['back',.5,.33,.3]}},
 clique:{name:'The Clique',kind:'Brushed-fleece sweatshirt',gsm:300,fit:'Slightly oversized',t:[101,96,91,86],cols:['heather grey','white','black'],v:{front:'crew_f',back:'crew_b'},m:ALL,a:{front:['front',.5,.34,.32],chest:['front',.61,.26,.10],back:['back',.5,.31,.36]}},
 sohood:{name:'The Hood',kind:'Brushed-fleece hoodie',gsm:350,fit:'Slightly oversized',t:[110,105,99,94],cols:['black','white','heather grey'],v:{front:'hoodie_f',back:'hoodie_b'},m:ALL,a:{front:['front',.5,.45,.25],chest:['front',.6,.34,.09],back:['back',.5,.42,.32]}},
 zip:{name:'Zip Code',kind:'Zip hoodie',gsm:250,fit:'Regular',t:[105,100,95,89],cols:['black','navy blue'],v:{front:'zip_f',back:'zip_b'},m:['emb','dtf','dtg','screen'],a:{chest:['front',.61,.37,.09],side:['front',.39,.37,.09],back:['back',.5,.55,.26]}},
 snap:{name:'Soho Snapback',kind:'Structured snapback cap',gsm:0,fit:'One size',t:[39,37,35,33],cols:['dark green','black','beige','pink'],v:{front:'snap_f',back:'snap_b'},m:['emb','puff','dtf'],one:true,a:{front:['front',.5,.33,.27],back:['back',.5,.42,.2]}}
};
const AREA_N={front:'Front',chest:'Left chest',back:'Back',side:'Right chest',lsl:'Left sleeve',rsl:'Right sleeve'};
const AREA_F={front:1,chest:.6,back:1.1,side:.6,lsl:.5,rsl:.5};
const SLV={tee_f:[.165,.385,.075,.45],crop_f:[.15,.5,.075,.35],longsleeve_f:[.175,.4,.075,.1],polo_f:[.16,.37,.075,.45],crew_f:[.165,.42,.075,.1],hoodie_f:[.19,.47,.08,.1],zip_f:[.19,.47,.08,.1]};
/* sleeves have their own side-view photos (left sleeve facing the camera; the right is the mirror), like MondayMerch.
   SIDE: print band on the left-sleeve photo [centre x, centre y, width, height]; SDEF: where a print starts [x, y, width]. */
const SIDEK={tee_f:'tee_s',polo_f:'polo_s',crop_f:'crop_s',longsleeve_f:'longsleeve_s',hoodie_f:'hoodie_s',crew_f:'crew_s',zip_f:'zip_s',snap_f:'snap_s'};
const SIDE={tee_s:[.515,.27,.15,.17],polo_s:[.5,.27,.14,.17],crop_s:[.66,.34,.2,.2],longsleeve_s:[.525,.52,.13,.7],hoodie_s:[.565,.53,.13,.66],crew_s:[.545,.54,.14,.68],zip_s:[.52,.53,.13,.66],snap_s:[.66,.42,.22,.16]};
const SDEF={tee_s:[.515,.26,.11],polo_s:[.5,.27,.1],crop_s:[.66,.33,.14],longsleeve_s:[.525,.3,.1],hoodie_s:[.565,.32,.1],crew_s:[.545,.32,.1],zip_s:[.52,.32,.1],snap_s:[.66,.42,.14]};
for(const p of Object.values(P)){const sk=SIDEK[p.v.front];if(sk){const d=SDEF[sk];p.v.lsl=sk;p.v.rsl=sk+'r';p.a.lsl=['lsl',d[0],d[1],d[2],0];p.a.rsl=['rsl',1-d[0],d[1],d[2],0]}}
const LIB={ydh1:'Your Design Here · block',ydh2:'Your Design Here · curated',ydh3:'Your Design Here · box',ydh4:'Your Design Here · varsity',ydh5:'Your Design Here · bubble',ydh6:'Your Design Here · script',allday:'Soho All Day',street:'Soho Street',clique:'The Clique',hood:'The Hood',mark:'sohomerch. wordmark',star:'Soho star'};
const libSrc=(k,dark)=>'/img/prints/'+(LIB[k]?k:'ydh1')+(dark?'-d':'')+'.webp';
const INKS=[['Marble','#f1ede6'],['Black','#111111'],['White','#ffffff'],['Signal red','#e0402b'],['Cobalt','#2f45ff'],['Gold','#c9a24a']];
const M={
 screen:{name:'Screen print',unit:9,setup:180,moq:25,days:7,best:'Bold logos in solid colours',look:'Crisp, opaque ink'},
 dtg:{name:'Direct to garment',unit:16,setup:0,moq:1,days:4,best:'Photos, gradients, small runs',look:'Soft, ink sits in the fibres'},
 emb:{name:'Embroidery',unit:21,setup:120,moq:6,days:8,best:'Chest logos, caps, polos',look:'Raised thread with sheen'},
 puff:{name:'Puff print',unit:14,setup:220,moq:24,days:8,best:'Statement wordmarks',look:'Ink that rises off the fabric'},
 dtf:{name:'DTF transfer',unit:11,setup:0,moq:1,days:4,best:'Full colour on any fabric',look:'Smooth film, light sheen'}
};
const TB=[1,10,20,50];const SIZES=['S','M','L','XL','XXL'];
const FUL={one:{n:'Delivery in Dubai',d:'Booked courier, acceptance confirmed on arrival'},pick:{n:'Collect from the studio',d:'Pick up from Soho Merch in Dubai'}};
const CT={sme:{n:'SME / creator',pay:'A deposit by payment link confirms the order; the balance is paid when you accept the goods.',docs:'Quote PDF, payment link, VAT invoice'},corp:{n:'Corporate',pay:'Raise a PO; we acknowledge it and invoice on credit terms once you accept delivery.',docs:'Formal quote, PO match, VAT invoice, delivery note'},gov:{n:'Government',pay:'PO with compliant documents, invoiced on credit terms after acceptance.',docs:'Formal quote, PO match, VAT invoice, delivery note'}};
const DP={visual:{n:'Use my artwork',d:'We prepare the print-ready file from your artwork; a founder checks it.',tier:''},adapt:{n:'Adapt my logo',d:'Our designer adapts your artwork (Adaptation tier).',tier:'Adaptation'},new:{n:'Design it for me',d:'New artwork from our designer (New design tier).',tier:'New'}};
const DEPOSIT=.1;
const art=o=>Object.assign({kind:'none',logo:'ydh1',text:'SOHO',font:'sans',ink:'#f1ede6',scale:1,rot:0,pos:null,img:null},o);
const blankAreas=()=>({front:art(),chest:art(),back:art(),side:art(),lsl:art(),rsl:art()});
const DEF=()=>({product:'sohood',colour:'black',method:'screen',area:'front',brand:'YOUR BRAND',fulfil:'one',view:'front',path:'visual',areas:blankAreas(),sizes:{S:4,M:8,L:8,XL:4,XXL:1},one:25});
let S=DEF();

/* ---------- pricing ---------- */
const qtyOf=s=>P[s.product].one?(+s.one||0):SIZES.reduce((a,k)=>a+(+s.sizes[k]||0),0);
const printed=s=>Object.keys(P[s.product].a).filter(a=>{const x=s.areas[a];return x&&x.kind!=='none'&&!(x.kind==='upload'&&!x.img)});
const tierIdx=q=>q>=50?3:q>=20?2:q>=10?1:0;
function price(s,qo){const p=P[s.product],m=M[s.method],q=qo??qtyOf(s),areas=printed(s),ti=tierIdx(q),blank=p.t[ti];
 const deco=areas.reduce((a,k)=>a+m.unit*AREA_F[k],0),unit=blank+deco,setup=m.setup*areas.length,goods=unit*q+setup;
 const ful=s.fulfil==='one'?(goods>=2500?0:45):0,sub=goods+ful,vat=sub*.05,total=sub+vat;
 const nx=ti<3&&q>0?{need:TB[ti+1]-q,save:blank-p.t[ti+1],at:TB[ti+1]}:null;
 const days=(areas.length?m.days:2)+(q>250?3:q>100?1:0);
 return{q,areas,blank,deco,unit,setup,goods,ful,sub,vat,total,per:q?total/q:0,ti,next:nx,moq:areas.length>0&&q<m.moq,days,ship:s.fulfil==='pick'?0:2}}
const aed=(v,d=2)=>'AED '+v.toLocaleString('en-US',{minimumFractionDigits:d,maximumFractionDigits:d});
function addBiz(d,n){const x=new Date(d);while(n>0){x.setDate(x.getDate()+1);const w=x.getDay();if(w!==0&&w!==6)n--}return x}
const fmtD=d=>d.toLocaleDateString('en-GB',{weekday:'short',day:'numeric',month:'short'});

/* ---------- artwork ---------- */
const FONTS={sans:['600','"Schibsted Grotesk", Inter, sans-serif'],serif:['500','"Libre Caslon Condensed", Georgia, serif'],block:['400','"Archivo Black", Impact, sans-serif'],script:['700','Caveat, cursive'],mono:['700','"Space Mono", monospace']};
const fnt=(k,s)=>`${FONTS[k][0]} ${s}px ${FONTS[k][1]}`;
const inits=b=>(b||'S').trim().split(/\s+/).map(w=>w[0]).join('').slice(0,2).toUpperCase()||'S';
const imgCache=new Map();
function getUp(src){if(imgCache.has(src))return imgCache.get(src);const im=new Image();im.onload=()=>{artCache.clear();ENG.onImg&&ENG.onImg()};im.src=src;imgCache.set(src,im);return im}
function star(c,cx,cy,r,n,inn){c.beginPath();for(let i=0;i<n*2;i++){const a=-Math.PI/2+i*Math.PI/n,rr=i%2?r*inn:r;c.lineTo(cx+Math.cos(a)*rr,cy+Math.sin(a)*rr)}c.closePath();c.fill()}
function arcText(c,txt,cx,cy,r,mid,step,flip){const ch=[...txt],tot=step*(ch.length-1);ch.forEach((ch1,i)=>{const a=flip?mid+tot/2-i*step:mid-tot/2+i*step;c.save();c.translate(cx+Math.cos(a)*r,cy+Math.sin(a)*r);c.rotate(a+(flip?-Math.PI/2:Math.PI/2));c.fillText(ch1,0,0);c.restore()})}
function drawLogo(c,kind,ink,brand){const B=(brand||'SOHO').toUpperCase().slice(0,22);c.fillStyle=ink;c.strokeStyle=ink;c.textAlign='center';c.textBaseline='middle';
 if(kind==='badge'){c.lineWidth=22;c.beginPath();c.arc(512,512,470,0,7);c.stroke();c.lineWidth=6;c.beginPath();c.arc(512,512,392,0,7);c.stroke();c.font=fnt('sans',58);arcText(c,B,512,512,432,-Math.PI/2,Math.min(.17,2.6/Math.max(B.length,1)),false);c.font=fnt('sans',44);arcText(c,'MADE WITH CARE',512,512,432,Math.PI/2,.12,true);star(c,80,512,26,5,.45);star(c,944,512,26,5,.45);c.font=`italic 300 ${inits(B).length>1?300:360}px "Libre Caslon Condensed", Georgia, serif`;c.fillText(inits(B),512,530)}
 else if(kind==='stack'){const ws=B.split(/\s+/).slice(0,3);c.font=fnt('block',200);const mw=Math.max(...ws.map(w=>c.measureText(w).width));const s=Math.min(260,900*200/mw);c.font=fnt('block',s);const lh=s*.92,h=ws.length*lh,y0=512-h/2+lh/2;ws.forEach((w,i)=>c.fillText(w,512,y0+i*lh));c.fillRect(62,y0-lh/2-46,900,16);c.fillRect(62,y0+h-lh/2+30,900,16)}
 else if(kind==='star'){star(c,512,512,500,14,.8);c.globalCompositeOperation='destination-out';c.font=fnt('block',300);c.fillText(inits(B),512,530);c.globalCompositeOperation='source-over'}
 else if(kind==='script'){const w=B.charAt(0)+B.slice(1).toLowerCase();c.font=fnt('script',200);const s=Math.min(300,900*200/c.measureText(w).width);c.font=fnt('script',s);c.fillText(w,512,470);c.lineWidth=18;c.lineCap='round';c.beginPath();c.moveTo(150,470+s*.5);c.bezierCurveTo(400,470+s*.75,640,470+s*.3,880,470+s*.45);c.stroke()}}
const artCache=new Map();
function drawArt(a,method,brand){const key=JSON.stringify([a.kind,a.logo,a.text,a.font,a.ink,a.kind==='upload'?(a.img||'').length:0,method,brand]);if(artCache.has(key))return artCache.get(key);
 const c=document.createElement('canvas'),x=c.getContext('2d');
 if(a.kind==='text'){const L=(a.text||' ').split('\n').slice(0,3).map(l=>l||' ');x.font=fnt(a.font,200);const mw=Math.max(...L.map(l=>x.measureText(l).width),1);const s=Math.min(240,980*200/mw),lh=s*1.06;c.width=1024;c.height=Math.ceil(L.length*lh+s*.3);x.font=fnt(a.font,s);x.fillStyle=a.ink;x.textAlign='center';x.textBaseline='middle';L.forEach((l,i)=>x.fillText(l,512,s*.15+lh*(i+.5)))}
 else if(a.kind==='logo'){const im=getUp(libSrc(a.logo,lumH(a.ink||'#111111')>.5));if(!im.complete||!im.naturalWidth)return null;const r=im.naturalHeight/im.naturalWidth;c.width=1024;c.height=Math.max(64,Math.round(1024*Math.min(r,1.6)));const sc=Math.min(c.width/im.naturalWidth,c.height/im.naturalHeight),w=im.naturalWidth*sc,h=im.naturalHeight*sc;x.drawImage(im,(c.width-w)/2,(c.height-h)/2,w,h)}
 else if(a.kind==='upload'&&a.img){const im=getUp(a.img);if(!im.complete||!im.naturalWidth)return null;const r=im.naturalHeight/im.naturalWidth;c.width=1024;c.height=Math.max(64,Math.round(1024*Math.min(r,1.6)));const sc=Math.min(c.width/im.naturalWidth,c.height/im.naturalHeight),w=im.naturalWidth*sc,h=im.naturalHeight*sc;x.drawImage(im,(c.width-w)/2,(c.height-h)/2,w,h)}
 else return null;
 if(method==='emb'){x.globalCompositeOperation='source-atop';x.lineWidth=3;for(let i=-c.height;i<c.width;i+=7){x.strokeStyle='rgba(255,255,255,.22)';x.beginPath();x.moveTo(i,0);x.lineTo(i+c.height*.55,c.height);x.stroke();x.strokeStyle='rgba(0,0,0,.2)';x.beginPath();x.moveTo(i+3,0);x.lineTo(i+3+c.height*.55,c.height);x.stroke()}x.globalCompositeOperation='source-over'}
 if(artCache.size>40)artCache.delete(artCache.keys().next().value);artCache.set(key,c);return c}

/* ---------- photoreal mockup renderer ---------- */
const N=900,toLin=new Float32Array(256),toSrgb=new Uint8ClampedArray(4097);
for(let i=0;i<256;i++){const v=i/255;toLin[i]=v<=.04045?v/12.92:((v+.055)/1.055)**2.4}
for(let i=0;i<=4096;i++){const v=i/4096;toSrgb[i]=Math.round(255*(v<=.0031308?v*12.92:1.055*v**(1/2.4)-.055))}

const RAW={tee_f:'123234_fdc9f370-67ec-459e-9cb3-eb98b760c0d2',polo_f:'123236_a07ff9e9-8439-47b7-99dd-6ef8ab751de5',crop_f:'123237_6aa4df8f-d981-4490-a91b-779bb64ce45b',longsleeve_f:'123236_121ec2f8-8f63-496a-a18d-e41e35a0ca78',hoodie_f:'122711_f2e0af29-f47e-4f21-ac30-b8323948cc20',crew_f:'122711_642af42c-1480-4b04-89fe-80f66b16d866',tee_b:'123321_08b65f62-6436-4ac4-93b2-b6e82a8cee9f',hoodie_b:'123324_e461cce3-d2b2-44ae-b6fb-16d66912f5a1',crew_b:'123322_cc826b2e-7fb8-4170-99e6-c20b8042de70',zip_f:'123323_71ca9479-2e0f-41dc-bf06-54e28643402a',snap_f:'123439_03cb1c9f-9156-46d3-a9d8-dbb90253b7ef',polo_b:'123444_8964669b-44c6-4c9b-8db9-2345f7b38108',crop_b:'123441_8564d7cc-5149-49eb-aef4-ca4f620a239a',longsleeve_b:'123440_c4f087e3-8eed-416a-a59e-4208dbcab2ed'};
const rawUrl=k=>'https://d8j0ntlcm91z4.cloudfront.net/user_3Di5qPzoAHKv5CR6Y1cNTvrEu5O/hf_20261207_'+RAW[k]+'.png';
const imgLoad=(src,cors)=>new Promise((res,rej)=>{const im=new Image();if(cors)im.crossOrigin='anonymous';im.onload=()=>res(im);im.onerror=rej;im.src=src});
function fromCut(im,med){const c=document.createElement('canvas');c.width=c.height=N;const x=c.getContext('2d',{willReadFrequently:true});x.drawImage(im,0,0,N,N);const d=x.getImageData(0,0,N,N).data;const s=new Float32Array(N*N),A=new Float32Array(N*N);for(let i=0;i<N*N;i++){A[i]=d[i*4+3]/255;s[i]=d[i*4]/255/med}return{s,A}}
/* cut a ghost-mannequin photo shot on black into a centred grey garment with alpha (same steps as the asset pipeline) */
function cutRaw(im){const W=im.naturalWidth,H=im.naturalHeight,c=document.createElement('canvas');c.width=W;c.height=H;const x=c.getContext('2d',{willReadFrequently:true});x.drawImage(im,0,0);const d=x.getImageData(0,0,W,H).data,n=W*H,L=new Float32Array(n),bg=new Uint8Array(n),st=new Int32Array(n);let sp=0;
 for(let i=0;i<n;i++)L[i]=(.2126*d[i*4]+.7152*d[i*4+1]+.0722*d[i*4+2])/255;
 const push=i=>{if(!bg[i]&&L[i]<.075){bg[i]=1;st[sp++]=i}};for(let i=0;i<W;i++){push(i);push(n-W+i)}for(let j=0;j<H;j++){push(j*W);push(j*W+W-1)}
 while(sp){const i=st[--sp],xx=i%W;if(xx>0)push(i-1);if(xx<W-1)push(i+1);if(i>=W)push(i-W);if(i<n-W)push(i+W)}
 let a=new Float32Array(n);for(let i=0;i<n;i++)a[i]=bg[i]?0:1;
 for(let pass=0;pass<2;pass++){const b=new Float32Array(n);for(let j=1;j<H-1;j++)for(let i=1;i<W-1;i++){const k=j*W+i;b[k]=(a[k]*4+a[k-1]+a[k+1]+a[k-W]+a[k+W])/8}a=b}
 let x0=W,y0=H,x1=0,y1=0;const hist=new Uint32Array(256);let cnt=0;
 for(let j=0;j<H;j++)for(let i=0;i<W;i++){const k=j*W+i;let v=a[k];if(v>0&&v<1)v=Math.min(1,Math.max(v*.6,(L[k]-.04)/.5));a[k]=v;if(v>.5){if(i<x0)x0=i;if(i>x1)x1=i;if(j<y0)y0=j;if(j>y1)y1=j}if(v>.9){hist[Math.min(255,L[k]*255|0)]++;cnt++}}
 let acc=0,med=.85;for(let i=0;i<256;i++){acc+=hist[i];if(acc>=cnt/2){med=i/255;break}}
 const o=x.createImageData(W,H);for(let k=0;k<n;k++){const g=L[k]*255;o.data[k*4]=o.data[k*4+1]=o.data[k*4+2]=g;o.data[k*4+3]=a[k]*255}x.putImageData(o,0,0);
 const out=document.createElement('canvas');out.width=out.height=N;const w=x1-x0+1,h=y1-y0+1,sc=N*.92/Math.max(w,h),dw=Math.round(w*sc),dh=Math.round(h*sc);const ox=out.getContext('2d');ox.imageSmoothingQuality='high';ox.drawImage(c,x0,y0,w,h,(N-dw)>>1,(N-dh)>>1,dw,dh);return{cv:out,med}}
const G={};
function loadG(k){if(G[k])return G[k];return G[k]=(async()=>{
 try{const im=await imgLoad('/img/'+k+'.webp');return fromCut(im,MED[k]||.85)}catch(e){}
 let im=null;for(const src of ['/_vercel/image?url='+encodeURIComponent(rawUrl(k))+'&w=1080&q=85',rawUrl(k)]){try{im=await imgLoad(src,!src.startsWith('/'));break}catch(e){}}
 if(!im)throw new Error('image unavailable');const r=cutRaw(im);return fromCut(r.cv,r.med)})()}
const hexLin=h=>{const n=parseInt(h.slice(1),16);return[toLin[n>>16],toLin[n>>8&255],toLin[n&255]]};
const layer=document.createElement('canvas');layer.width=layer.height=N;const lx=layer.getContext('2d',{willReadFrequently:true});
function areaRect(st,ak){const p=P[st.product],d=p.a[ak],a=st.areas[ak],art1=drawArt(a,st.method,st.brand);if(!art1)return null;const w=d[3]*N*a.scale,h=w*art1.height/art1.width;const pos=a.pos||[d[1],d[2]];return{cx:pos[0]*N,cy:pos[1]*N,w,h,rot:a.rot+(d[4]||0),art:art1,view:d[0]}}
async function render(st,view,cv){
 const p=P[st.product],k=p.v[view]||p.v.front;let g;try{g=await loadG(k)}catch(e){return false}
 const x=cv.getContext('2d'),out=x.createImageData(N,N),d=out.data,C=hexLin(hex(st.product,st.colour));
 const lum=.2126*C[0]+.7152*C[1]+.0722*C[2],dark=1-Math.sqrt(lum);
 const R=new Float32Array(N*N*3);
 for(let i=0;i<N*N;i++){const a=g.A[i];if(a<=0)continue;const s=g.s[i];const sh=Math.pow(Math.min(s,1.12),1.8);const add=Math.max(s-1,0)*.08+Math.pow(Math.min(s,1.2),6)*.012*dark;R[i*3]=C[0]*sh+add;R[i*3+1]=C[1]*sh+add;R[i*3+2]=C[2]*sh+add}
 // prints
 for(const ak of printed(st)){const r=areaRect(st,ak);if(!r||r.view!==(p.v[view]?view:'front'))continue;
  lx.setTransform(1,0,0,1,0,0);lx.clearRect(0,0,N,N);lx.translate(r.cx,r.cy);lx.rotate(r.rot);lx.drawImage(r.art,-r.w/2,-r.h/2,r.w,r.h);
  const ext=Math.ceil(Math.hypot(r.w,r.h)/2)+4,x0=Math.max(0,Math.floor(r.cx-ext)),y0=Math.max(2,Math.floor(r.cy-ext)),x1=Math.min(N,Math.ceil(r.cx+ext)),y1=Math.min(N-3,Math.ceil(r.cy+ext));if(x1<=x0||y1<=y0)continue;
  const L=lx.getImageData(0,0,N,N).data,m=st.method;
  const kS=m==='dtf'?.7:m==='dtg'?1.5:m==='screen'?1.1:1.2,op=m==='dtg'?.9:1,emb=m==='emb'?.45:m==='puff'?.9:0;
  for(let y=y0;y<y1;y++)for(let xx=x0;xx<x1;xx++){const i=y*N+xx;const ga=g.A[i];if(ga<.5)continue;const s=g.s[i];const dy=Math.round((s-1)*7);const sy=Math.min(N-3,Math.max(2,y-dy));const j=(sy*N+xx)*4;const la=L[j+3]/255*op;if(la<=0.01)continue;
   const grad=emb?((L[j+3-N*8]||0)-(L[j+3+N*8]||0))/255:0;let f=Math.pow(Math.min(s,1.15),kS)*(1+grad*emb);if(m==='puff')f*=1.06;
   let ir=toLin[L[j]]*f,ig=toLin[L[j+1]]*f,ib=toLin[L[j+2]]*f;if(m==='dtf'){const gl=Math.max(s-1,0)*.25+.012;ir+=gl;ig+=gl;ib+=gl}
   const o=i*3;R[o]=R[o]*(1-la)+ir*la;R[o+1]=R[o+1]*(1-la)+ig*la;R[o+2]=R[o+2]*(1-la)+ib*la}
  if(m==='puff'||m==='emb'){/* soft cast shadow under raised ink */for(let y=y0;y<y1;y++)for(let xx=x0;xx<x1-3;xx++){const i=y*N+xx,j=((y-4)*N+xx-3)*4;const sa=(L[j+3]||0)/255,la=L[i*4+3]/255;if(sa>.3&&la<.3&&g.A[i]>.5){const k2=1-(m==='puff'?.3:.18)*sa;R[i*3]*=k2;R[i*3+1]*=k2;R[i*3+2]*=k2}}}
 }
 for(let i=0;i<N*N;i++){const a=g.A[i];const o=i*4;if(a<=0){d[o+3]=0;continue}d[o]=toSrgb[Math.min(4096,R[i*3]*4096|0)];d[o+1]=toSrgb[Math.min(4096,R[i*3+1]*4096|0)];d[o+2]=toSrgb[Math.min(4096,R[i*3+2]*4096|0)];d[o+3]=a*255}
 x.putImageData(out,0,0);return true}
const areaName=(k,a)=>P[k]?.one&&(a==='lsl'||a==='rsl')?(a==='lsl'?'Left side':'Right side'):AREA_N[a];
Object.assign(ENG,{SIDE,areaName,COL,PCOL,PSW,hex,swatch,MED,ALL,P,AREA_N,AREA_F,SLV,LIB,libSrc,INKS,M,TB,SIZES,art,blankAreas,DEF,price,qtyOf,printed,tierIdx,aed,drawArt,render,loadG,areaRect,N,lumH,artCache,getUp});
})();
