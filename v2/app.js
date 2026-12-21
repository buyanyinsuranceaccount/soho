/* Soho Merch v2: shared data, header, footer and quote basket. Needs engine.js first. */
(()=>{
const {P,COL,M,AREA_N,AREA_F,SIZES,tierIdx,render,N}=ENG;
const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)];
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const aed=(v,d=0)=>'AED '+Number(v).toLocaleString('en-US',{minimumFractionDigits:d,maximumFractionDigits:d});
const cap=s=>s.replace(/^./,c=>c.toUpperCase());
const SPR='/v2/sprite.svg';
const ico=(id,cls='')=>`<svg class="${cls}" aria-hidden="true"><use href="${SPR}#${id}"/></svg>`;

/* ---------- catalogue copy ---------- */
const DESC={
 allday:'Our everyday tee. A 200 GSM regular fit with a premium stitch that keeps its shape, and takes a clean print on the front, back and sleeves.',
 ohso:'A heavier 250 GSM tee with dropped shoulders and a boxy, oversized cut. Made for streetwear drops, event crews and anything with a big back print.',
 crop:"An oversized women's crop in 240 GSM. Cropped at the waist and roomy through the body. Works with a small chest logo or a bold front.",
 long:'A relaxed long sleeve in 240 GSM. The sleeves add two more print areas for a name, a date or a second logo.',
 club:'A classic 200 GSM polo with a clean collar, made for embroidery. The smart choice for front-of-house, reception and client-facing teams.',
 clique:'A 300 GSM brushed-fleece crewneck, soft inside and slightly oversized. Takes embroidery and puff print well.',
 sohood:'Our heaviest piece: a 350 GSM brushed-fleece hoodie with a slightly oversized fit. Front, back, chest and both sleeves can be printed.',
 zip:'A 250 GSM zip hoodie with a regular fit. Best with an embroidered logo on either side of the zip.',
 snap:'A structured snapback in one size. Embroidery or puff print on the front panel.'};
const CAT={tees:{n:'T-shirts',k:['allday','ohso','crop','long']},sweats:{n:'Sweatshirts and hoodies',k:['clique','sohood','zip']},polos:{n:'Polos',k:['club']},caps:{n:'Caps',k:['snap']}};
const catOf=k=>Object.keys(CAT).find(c=>CAT[c].k.includes(k));

/* ---------- Soho Merch's own photoshoot, served from sohomerch.com ---------- */
const MB='https://www.sohomerch.com/wp-content/uploads/';
const R=(p,a,b,f='07')=>Array.from({length:b-a+1},(_,i)=>`2026/${f}/${p}${a+i}.jpg`);
const MP={
 allday:{burgundy:['2026/07/Color-Change-Design-21.jpg','2026/07/Color-Change-Design-22.jpg','2026/07/Partial-Color-Change-Fashion-Diffusion.jpg','2026/07/Color-Change-Design-23.jpg'],'olive green':['2026/07/over-gr-th1.jpg','2026/07/Color-Change-Design-26.jpg','2026/07/Color-Change-Design-16.jpg'],white:['2026/07/UNHG9VIVH2_1.jpg','2026/07/UNHG9VIVH2_2.jpg','2026/07/UNHG9VIVH2_3.jpg'],black:['2026/07/Color-Change-Design-18.jpg','2026/07/Color-Change-Design-19.jpg','2026/07/Color-Change-Design-20.jpg']},
 ohso:{black:R('ob',1,4),'dark green':R('og',1,4),'heather grey':R('ohg',1,4),sand:R('os',1,4),white:R('owh',1,4)},
 crop:{white:R('ccw',1,3),blush:R('ccb',1,3),black:R('ccbl',1,3),'olive green':R('ccg',1,3)},
 long:{sand:R('lss',1,4),white:R('lswh',1,4),black:R('lsb',1,4)},
 club:{'navy blue':R('polonb',1,4),black:R('polobl',1,4)},
 clique:{'heather grey':['2026/09/UTICCCZKF4_1.jpg','2026/09/UTICCCZKF4_2.jpg'],white:R('sw',1,4,'06'),black:R('sbl',1,4,'06')},
 sohood:{black:R('hb',1,4),white:R('hw',1,4),'heather grey':['2026/07/hg2.jpg','2026/07/hg3.jpg','2026/07/hg7.jpg','2026/07/hg8.jpg']},
 zip:{black:R('zipbl',1,4),'navy blue':R('zipnb',1,4)},
 snap:{'dark green':R('cgreen',1,3),black:R('cblack',1,4),beige:R('cbeige',1,4),pink:R('cpink',1,2)}};
const CARDC={allday:'white',ohso:'sand',crop:'blush',long:'black',club:'navy blue',clique:'heather grey',sohood:'black',zip:'black',snap:'dark green'};
const photos=(k,c)=>{const p=MP[k]||{};return c?(p[c]||[]):(p[CARDC[k]]||Object.values(p)[0]||[])};
const PJ=[
 {n:'Higher Colleges of Technology',t:'Heritage, Future and Basic collections across five styles',c:'2026/07/image_1.png',h:'2026/07/im3.webp',u:'higher-colleges-of-technology'},
 {n:'Project Chaiwala',t:'“Dubai Runs on Karak” tees and sweatshirts',c:'2026/09/Rectangle-279.jpg',h:'2026/09/Rectangle-281.png',u:'project-chaiwala'},
 {n:'House of Habanero',t:'A collaboration collection',c:'2026/09/HOH.png',h:'2026/09/2-2.png',u:'house-of-habanero'}
];
/* load a sohomerch.com photo: Vercel image optimiser, then the /media rewrite, then the origin */
function mimg(img,u,w=800,fail,ok){w=[320,640,1080,1600].find(x=>x>=w)||1600;const L=[`/_vercel/image?url=${encodeURIComponent(MB+u)}&w=${w}&q=78`,'/media/'+u,MB+u];let i=0;img.decoding='async';
 img.onload=()=>{img.classList.add('ok');ok&&ok()};img.onerror=()=>{if(++i<L.length)img.src=L[i];else{img.classList.add('gone');fail?fail():img.remove()}};img.src=L[0]}

/* ---------- blank garments recoloured by the photoreal engine (one at a time, cached) ---------- */
const shots=new Map();let chain=Promise.resolve();
function blankShot(k,colour,view='front',px=640,areas,method){
 const key=[k,colour,view,px].join('|');if(!areas&&shots.has(key))return shots.get(key);
 if(!areas){try{const s=sessionStorage.getItem('v2c|'+key);if(s){const pr=Promise.resolve(s);shots.set(key,pr);return pr}}catch{}}
 const job=chain.then(async()=>{const cv=document.createElement('canvas');cv.width=cv.height=N;
  const st={...ENG.DEF(),product:k,colour,areas:Object.assign(ENG.blankAreas(),areas||{}),method:method||'dtf'};
  const ok=await render(st,view,cv);if(!ok)return '';
  const o=document.createElement('canvas');o.width=o.height=px;const x=o.getContext('2d');x.imageSmoothingQuality='high';x.drawImage(cv,0,0,px,px);
  const url=o.toDataURL('image/webp',.86);if(!areas)try{sessionStorage.setItem('v2c|'+key,url)}catch{}return url});
 chain=job.catch(()=>{});if(!areas)shots.set(key,job);return job}
function fillBlank(img,k,colour,view,px){blankShot(k,colour,view,px).then(u=>{if(u){img.src=u}})}

/* ---------- quote basket ---------- */
/* Michael, 15 Dec review: no minimum (prices from 1 piece), free delivery from AED 1,000,
   70% before delivery and 30% on delivery, 7 to 10 working days, samples at the 1-piece price + AED 50 delivery */
const MIN=1,FREE_DEL=1000,DEL_FEE=50,SAMPLE_DEL=50,PAY1=.7,LEAD='7 to 10 working days';
const QK='sohomerch-v2-quote';
let Q=[];try{Q=JSON.parse(localStorage.getItem(QK)||'[]')}catch{Q=[]}
const save=()=>{try{localStorage.setItem(QK,JSON.stringify(Q))}catch{Q.forEach(l=>{if(l.thumb&&l.thumb.length>90000)l.thumb=''});try{localStorage.setItem(QK,JSON.stringify(Q))}catch{}}paintCount()};
const W=[.15,.3,.3,.17,.08];
function splitQ(q){const o={};SIZES.forEach((z,i)=>o[z]=Math.floor(q*W[i]));let r=q-Object.values(o).reduce((a,b)=>a+b,0);const ord=['M','L','S','XL','XXL'];for(let i=0;r>0;i++,r--)o[ord[i%5]]++;return o}
const sizeSum=l=>SIZES.reduce((a,z)=>a+(+l.sizes?.[z]||0),0);
const printedAreas=l=>Object.keys(l.areas||{}).filter(a=>{const x=l.areas[a];return x&&x.kind!=='none'&&!(x.kind==='upload'&&!x.img)&&P[l.k].a[a]});
function cost(l){const p=P[l.k],q=Math.max(0,l.qty|0),g=p.t[tierIdx(q)];let per=0,setup=0,est=false;
 if(l.design==='diy'){const m=M[l.method]||M.dtf;const ar=printedAreas(l);per=ar.reduce((a,k)=>a+m.unit*AREA_F[k],0);setup=m.setup*ar.length}
 else if(l.design==='artwork'||l.design==='custom'){per=M.dtf.unit;est=true}
 return{q,g,per,setup,est,goods:(g+per)*q+setup}}
function totals(){const goods=Q.reduce((a,l)=>a+cost(l).goods,0),del=Q.length?(goods>=FREE_DEL?0:DEL_FEE):0,vat=(goods+del)*.05;return{goods,del,vat,total:goods+del+vat,est:Q.some(l=>cost(l).est),custom:Q.some(l=>l.design==='custom')}}
function addLine(o){const p=P[o.k];const l={id:Date.now().toString(36)+Math.random().toString(36).slice(2,5),k:o.k,colour:o.colour||p.cols[0],qty:o.qty||20,sizes:p.one?null:(o.sizes||splitQ(o.qty||20)),design:o.design||null,method:o.method||'dtf',areas:o.areas||null,thumb:o.thumb||'',art:null,notes:''};Q.push(l);save();return l}
const getLine=id=>Q.find(l=>l.id===id);
function setQty(l,q){l.qty=Math.max(MIN,Math.min(5000,q|0));if(!P[l.k].one)l.sizes=splitQ(l.qty);save()}
const DOPT={artwork:['Add my logo','Upload it, we place it free'],diy:['Design it yourself','In our studio, free'],custom:['Custom design','By our designer, quoted'],plain:['Just the apparel','No print']};

/* ---------- header, footer, drawer ---------- */
function chrome(){
 const here=location.pathname.replace(/\.html$/,'');
 const min=document.body.dataset.chrome==='min';
 if(!min){
  document.body.insertAdjacentHTML('afterbegin',`<a class="sr" href="#main">Skip to content</a><div class="strip"><span>Prices from 1 piece</span><span>Free delivery over AED 1,000</span><span>Printed in Dubai</span></div>
  <header class="hdr"><div class="wrap"><a class="logo" href="/v2/" aria-label="Soho Merch home"><svg viewBox="0 0 363.6 40" role="img" aria-label="sohomerch."><use href="${SPR}#lg-soho"/></svg></a>
  <nav class="nav" id="nav" aria-label="Main"><a href="/v2/#apparel">Collection</a><a href="/v2/studio"${here==='/v2/studio'?' aria-current="page"':''}>Design studio</a><a href="/v2/brief"${here==='/v2/brief'?' aria-current="page"':''}>Custom design</a><a href="/v2/#work">Portfolio</a><a href="/v2/#how">How it works</a><a href="/v2/#contact">Contact</a></nav>
  <button class="acct" id="acct" type="button"></button><button class="qbtn" id="qOpen" aria-label="Open your quote"><span>Quote</span><b id="qN">0</b></button><button class="burger" id="burger" aria-label="Menu" aria-expanded="false" aria-controls="nav"><i></i><i></i><i></i></button></div></header>`);
  document.body.insertAdjacentHTML('beforeend',`<footer class="ftr"><div class="wrap"><div class="ftr-cols">
   <div><p style="font-family:var(--serif);font-size:34px;line-height:1;max-width:16ch">Merch people actually want to wear.</p><p class="small" style="color:var(--sand);margin-top:14px;max-width:44ch">Premium apparel and in-house printing for teams, brands and events, from our studio in Dubai.</p></div>
   <div><h4>Shop</h4><ul><li><a href="/v2/#apparel">Full collection</a></li>${Object.entries(CAT).map(([c,v])=>`<li><a href="/v2/?cat=${c}#apparel">${v.n}</a></li>`).join('')}</ul></div>
   <div><h4>Soho Merch</h4><ul><li><a href="/v2/studio">Design studio</a></li><li><a href="/v2/brief">Custom design brief</a></li><li><a href="/v2/#work">Portfolio</a></li><li><a href="/v2/#how">How it works</a></li><li><a href="/v2/portal">Client portal</a></li></ul></div>
   <div><h4>Talk to us</h4><ul><li><a href="https://wa.me/971556699113">WhatsApp +971 55 669 9113</a></li><li><a href="mailto:GetMerched@sohomerch.com">GetMerched@sohomerch.com</a></li><li>Dubai, UAE</li></ul></div></div>
   <div class="ftr-mark" aria-hidden="true"><svg viewBox="0 0 363.6 40"><use href="${SPR}#lg-soho"/></svg></div>
   <div class="ftr-legal"><span>© 2026 Soho Merch. Prototype: prices are sample figures until we load the price list.</span><a href="/">See the previous version</a></div></div></footer>`);
  $('#burger').onclick=()=>{const o=$('#nav').classList.toggle('open');$('#burger').setAttribute('aria-expanded',o)};
  $('#nav').onclick=e=>{if(e.target.closest('a'))$('#nav').classList.remove('open')};
  $('#qOpen').onclick=()=>openDrawer();
  paintAcct();$('#acct').onclick=()=>user()?location.href=(user().role==='team'?'/v2/team':'/v2/portal'):openAuth('in');window.DB?.ready.then(paintAcct).catch(()=>{});
 }
 document.body.insertAdjacentHTML('beforeend',`<div class="scrim" id="scrim"></div><aside class="drawer" id="drawer" role="dialog" aria-modal="true" aria-labelledby="drH" aria-hidden="true">
  <div class="dr-h"><h2 id="drH">Your quote</h2><button class="x" id="drX" aria-label="Close"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M5 5l14 14M19 5 5 19"/></svg></button></div>
  <div class="dr-b" id="drB"></div><div class="dr-f" id="drF"></div></aside>`);
 $('#scrim').onclick=closeDrawer;$('#drX').onclick=closeDrawer;
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&$('#drawer').classList.contains('on'))closeDrawer()});
 paintCount();
}
/* sign in / create account: email code or link (Supabase), no password */
const user=()=>window.DB?.profile||window.DB?.cached()||null;
function paintAcct(){const b=$('#acct');if(!b)return;const u=user();b.innerHTML=u?`<i aria-hidden="true">${esc((u.name||u.email||'?').split(/[\s@]/).filter(Boolean).slice(0,2).map(w=>w[0].toUpperCase()).join(''))}</i><span>${u.role==='team'?'Team view':'My account'}</span>`:'<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/></svg><span>Sign in</span>';b.setAttribute('aria-label',u?(u.role==='team'?'Open the team view':'My account, open the client portal'):'Sign in or create an account')}
document.addEventListener('v2user',paintAcct);
let AUTH_NEXT=null;
function openAuth(mode,next){AUTH_NEXT=next||null;let m=$('#auth');if(!m){document.body.insertAdjacentHTML('beforeend',`<div class="auth" id="auth" role="dialog" aria-modal="true" aria-labelledby="authH"><div class="auth-c"><button class="x" id="authX" aria-label="Close"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M5 5l14 14M19 5 5 19"/></svg></button><div class="atabs" role="tablist"><button role="tab" data-m="in">Sign in</button><button role="tab" data-m="up">Create account</button></div><h2 id="authH"></h2><p class="muted small" id="authP"></p><form id="authF" novalidate></form></div></div>`);m=$('#auth');
  $('#authX').onclick=()=>m.hidden=true;m.onclick=e=>{if(e.target===m)m.hidden=true};$('.atabs',m).onclick=e=>{const b=e.target.closest('[data-m]');if(b)paintAuth(b.dataset.m)};
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!m.hidden)m.hidden=true})}
 m.hidden=false;paintAuth(mode)}
function paintAuth(mode,sentTo){const tabs=$('#auth .atabs');tabs.hidden=!!sentTo;$$('button',tabs).forEach(b=>b.setAttribute('aria-selected',b.dataset.m===mode));
 if(sentTo){$('#authH').textContent='Check your email.';$('#authP').innerHTML=`We sent a sign-in link and a 6-digit code to <b>${esc(sentTo)}</b>. Click the link, or type the code here.`;
  $('#authF').innerHTML='<label class="fld">6-digit code<input name="code" inputmode="numeric" autocomplete="one-time-code" maxlength="8" required></label><p class="err" id="authE" role="alert" style="color:var(--brick);font-size:14px;margin:0"></p><button class="btn wide">Sign in</button><button type="button" class="link" id="authBack" style="justify-self:start">Use a different email</button>';
  $('#authBack').onclick=()=>paintAuth(mode);
  $('#authF').onsubmit=async e=>{e.preventDefault();const c=e.target.code.value.replace(/\s/g,'');if(c.length<6){$('#authE').textContent='Enter the code from the email.';return}const btn=$('#authF .btn');btn.disabled=true;btn.textContent='Signing in…';
   try{const p=await DB.verify(sentTo,c);$('#auth').hidden=true;paintAcct();if(AUTH_NEXT)AUTH_NEXT(p)}catch(x){$('#authE').textContent=x.message;btn.disabled=false;btn.textContent='Sign in'}};
  setTimeout(()=>$('#authF input').focus(),30);return}
 $('#authH').textContent=mode==='in'?'Welcome back.':'Create your account.';
 $('#authP').textContent=mode==='in'?'Enter your email and we’ll send you a sign-in link and code. No password to remember.':'Save your quotes and designs, approve mockups and track every order in your client portal.';
 $('#authF').innerHTML=(mode==='up'?'<label class="fld">Full name<input name="name" autocomplete="name" required></label><label class="fld">Company<input name="company" autocomplete="organization"></label>':'')+'<label class="fld">Work email<input name="email" type="email" autocomplete="email" required></label><p class="err" id="authE" role="alert" style="color:var(--brick);font-size:14px;margin:0"></p><button class="btn wide">'+(mode==='in'?'Email me a sign-in code':'Create my account')+'</button>';
 $('#authF').onsubmit=async e=>{e.preventDefault();const d=Object.fromEntries(new FormData(e.target));if(!/^\S+@\S+\.\S+$/.test(d.email||'')){$('#authE').textContent='Enter a work email.';return}if(mode==='up'&&!d.name.trim()){$('#authE').textContent='Add your name.';return}
  const btn=$('#authF .btn');btn.disabled=true;btn.textContent='Sending…';
  try{await DB.signIn(d.email,mode==='up'?{name:d.name.trim(),company:(d.company||'').trim()}:{});paintAuth(mode,d.email.trim().toLowerCase())}catch(x){$('#authE').textContent=x.message;btn.disabled=false;btn.textContent=mode==='in'?'Email me a sign-in code':'Create my account'}};
 setTimeout(()=>$('#authF input').focus(),30)}
function paintCount(){const n=Q.length,b=$('#qN');if(!b)return;b.textContent=n;$('#qOpen').classList.toggle('has',n>0)}
function bump(){const b=$('#qOpen');if(!b)return;b.classList.remove('bump');void b.offsetWidth;b.classList.add('bump')}
let lastFocus=null;
function openDrawer(focusId){lastFocus=document.activeElement;paintDrawer(focusId);$('#drawer').classList.add('on');$('#drawer').setAttribute('aria-hidden','false');$('#scrim').classList.add('on');document.body.classList.add('lock');setTimeout(()=>{(focusId&&$(`[data-l="${focusId}"] .opt`))?$(`[data-l="${focusId}"]`).scrollIntoView({block:'nearest'}):0;$('#drX').focus()},60)}
function closeDrawer(){$('#drawer').classList.remove('on');$('#drawer').setAttribute('aria-hidden','true');$('#scrim').classList.remove('on');document.body.classList.remove('lock');lastFocus&&lastFocus.focus&&lastFocus.focus()}

function designDetail(l){
 if(l.design==='diy'){const ar=printedAreas(l);return ar.length?`<p class="small"><b>Your design:</b> ${ar.map(a=>ENG.areaName(l.k,a)).join(', ')}. Method: ${l.rec?'Soho Merch recommends, ':''}${(M[l.method]||M.dtf).name}. <a href="/v2/studio?line=${l.id}">Edit in the studio</a></p>`:`<a class="btn sm" href="/v2/studio?line=${l.id}">Open the design studio</a><p class="note">Place your logo or text on the front, back, chest or sleeves.</p>`}
 if(l.design==='artwork')return`<div class="up"><label class="btn sm ghost" style="cursor:pointer">${l.art?'Replace file':'Upload your logo'}<input type="file" accept="image/*,.pdf,.ai,.svg" class="sr" data-up></label>${l.art?.src?`<img src="${l.art.src}" alt="Your logo">`:''}<span class="small">${l.art?esc(l.art.name):'PNG, SVG, PDF or AI'}</span></div>
  <label class="fld">Where should it go?<textarea data-notes placeholder="For example: small on the left chest, team name on the back">${esc(l.notes)}</textarea></label>
  <p class="note">We place your logo and send a mockup, free. Need a small change, like a colour or layout? Say so above: our AI adapts it and a designer checks it. Printing from AED ${M.dtf.unit} a piece, confirmed with the mockup.</p>`;
 if(l.design==='custom')return`<div class="up"><label class="btn sm ghost" style="cursor:pointer">${l.art?'Replace file':'Add your logo or references'}<input type="file" accept="image/*,.pdf,.ai,.svg" class="sr" data-up></label>${l.art?.src?`<img src="${l.art.src}" alt="Your file">`:''}<span class="small">${l.art?esc(l.art.name):'Optional'}</span></div>
  <label class="fld">Your idea<textarea data-notes placeholder="What should it say about your brand? Any styles or references you like?">${esc(l.notes)}</textarea></label>
  <p class="note">Our designer creates it with you: 2 rounds of changes, first version in 3 working days. The design fee comes with your quote. For a bigger project, <a href="/v2/brief">send a full brief</a>.</p>`;
 if(l.design==='plain')return`<p class="note">No print. You get the garment as it is, ready to wear.</p>`;
 return`<p class="note">Choose one to continue. You can change it until you request the quote.</p>`}
function lineHTML(l){const p=P[l.k],c=cost(l),bad=!p.one&&sizeSum(l)!==l.qty;
 return`<div class="ln" data-l="${l.id}"><div class="ln-top"><a class="ph" href="/v2/product?p=${l.k}&c=${encodeURIComponent(l.colour)}"><img alt="${esc(p.name)} in ${esc(l.colour)}" ${l.thumb?`src="${l.thumb}"`:'data-blank'}></a>
  <div><div class="ln-name">${esc(p.name)}</div><div class="ln-meta">${cap(l.colour)}${p.one?', one size':', '+SIZES.filter(z=>l.sizes?.[z]).map(z=>l.sizes[z]+' '+z).join(', ')}</div></div>
  <div class="ln-price">${aed(c.goods)}<small>${aed(c.g+c.per,2)} each${c.est?' (est.)':''}</small></div></div>
  <div class="ln-ctl"><span class="step"><button data-q="-1" aria-label="Fewer">−</button><input data-qty inputmode="numeric" value="${l.qty}" aria-label="Quantity, minimum ${MIN}"><button data-q="1" aria-label="More">+</button></span>${p.one?'':`<button class="pill${bad?' warn':''}" data-sz aria-expanded="false">${bad?'Check sizes':'Sizes'}</button>`}<button class="del" data-del>Remove</button></div>
  ${p.one?'':`<div class="szg" data-szg hidden>${SIZES.map(z=>`<label>${z}<input inputmode="numeric" data-z="${z}" value="${l.sizes?.[z]||0}"></label>`).join('')}</div>`}
  <div class="dz"><div class="dz-t">How should we design it?</div><div class="opts" role="group" aria-label="Design option">${Object.entries(DOPT).map(([k,[n,d]])=>`<button class="opt" data-d="${k}" aria-pressed="${l.design===k}"><b>${n}</b><span>${d}</span></button>`).join('')}</div><div data-dd>${designDetail(l)}</div></div></div>`}
function paintDrawer(){const b=$('#drB'),f=$('#drF');if(!b)return;
 if(!Q.length){b.innerHTML=`<div class="empty"><p style="font-family:var(--serif);font-size:30px">Your quote is empty.</p><p class="muted">Pick a piece, choose the colour, quantity and sizes, and add it here.</p><a class="btn" href="/v2/#apparel">Browse the collection</a></div>`;f.innerHTML='';return}
 b.innerHTML=Q.map(lineHTML).join('')+`<p style="padding-top:18px"><a class="link" href="/v2/#apparel">Add another product</a></p>`;
 $$('img[data-blank]',b).forEach(im=>{const l=getLine(im.closest('[data-l]').dataset.l);fillBlank(im,l.k,l.colour,'front',240)});
 paintFoot()}
function paintFoot(){const f=$('#drF');if(!Q.length){f.innerHTML='';return}const t=totals(),need=Q.filter(l=>!l.design).length;
 f.innerHTML=`<div class="tot"><span>Apparel and printing${t.est?' (estimate)':''}</span><span>${aed(t.goods)}</span></div><div class="tot"><span>Logo placement and mockups</span><span>Free</span></div>${t.custom?'<div class="tot"><span>Custom design</span><span>Quoted</span></div>':''}<div class="tot"><span>Delivery${t.del?` (free over ${aed(FREE_DEL)})`:''}</span><span>${t.del?aed(t.del):'Free'}</span></div><div class="tot"><span>VAT 5%</span><span>${aed(t.vat)}</span></div><div class="tot big"><span>Total estimate</span><span>${aed(t.total)}</span></div>
 ${need?`<p class="note" style="color:var(--brick)">Choose how to design ${need===1?'1 product':need+' products'} above.</p>`:''}${!need&&Q.every(l=>l.design==='plain')?`<a class="btn wide" href="/v2/quote?pay=1">Pay now</a><a class="btn wide ghost" href="/v2/quote">Request a quote instead</a><p class="note" style="text-align:center">Plain apparel only, so you can pay now. Ready in ${LEAD}.</p>`:`<a class="btn wide" href="/v2/quote" ${need?'aria-disabled="true" data-block':''}>Request quote</a><p class="note" style="text-align:center">Nothing to pay now. You can ask for samples on the next step.</p>`}`;
 const a=$('[data-block]',f);if(a)a.onclick=e=>{e.preventDefault();const l=Q.find(x=>!x.design);$(`[data-l="${l.id}"] .dz`).scrollIntoView({behavior:'smooth',block:'center'})}}
function lineRefresh(l){const el=$(`[data-l="${l.id}"]`);if(!el)return;const open=!$('[data-szg]',el)?.hidden;el.outerHTML=lineHTML(l);const n=$(`[data-l="${l.id}"]`);const im=$('img[data-blank]',n);if(im)fillBlank(im,l.k,l.colour,'front',240);if(open&&$('[data-szg]',n)){$('[data-szg]',n).hidden=false;$('[data-sz]',n).setAttribute('aria-expanded','true')}paintFoot()}
document.addEventListener('click',e=>{const el=e.target.closest('#drB [data-l]');if(!el)return;const l=getLine(el.dataset.l);if(!l)return;
 const qb=e.target.closest('[data-q]');if(qb){setQty(l,l.qty+(+qb.dataset.q));lineRefresh(l);return}
 if(e.target.closest('[data-sz]')){const g=$('[data-szg]',el);g.hidden=!g.hidden;e.target.closest('[data-sz]').setAttribute('aria-expanded',!g.hidden);return}
 if(e.target.closest('[data-del]')){Q=Q.filter(x=>x!==l);save();paintDrawer();return}
 const d=e.target.closest('[data-d]');if(d){l.design=d.dataset.d;save();lineRefresh(l);const n=$(`[data-l="${l.id}"]`);$(`[data-d="${l.design}"]`,n).focus();if(l.design==='diy'&&!printedAreas(l).length){/* stay: the studio button is now visible */}}});
document.addEventListener('change',e=>{const el=e.target.closest('#drB [data-l]');if(!el)return;const l=getLine(el.dataset.l);if(!l)return;
 if(e.target.matches('[data-qty]')){setQty(l,+e.target.value||1);lineRefresh(l)}
 if(e.target.matches('[data-z]')){l.sizes[e.target.dataset.z]=Math.max(0,+e.target.value|0);if(sizeSum(l)<MIN){l.qty=MIN;l.sizes=splitQ(MIN)}else l.qty=sizeSum(l);save();lineRefresh(l)}
 if(e.target.matches('[data-notes]')){l.notes=e.target.value;save()}
 if(e.target.matches('[data-up]')){const f=e.target.files[0];if(!f)return;readLogo(f).then(src=>{l.art={name:f.name,src};save();lineRefresh(l)})}});
function readLogo(f){return new Promise(res=>{if(!/^image\//.test(f.type)||/svg/.test(f.type)&&false){res('');return}const r=new FileReader();r.onload=()=>{const im=new Image();im.onload=()=>{const s=Math.min(1,480/Math.max(im.width,im.height)),c=document.createElement('canvas');c.width=Math.round(im.width*s);c.height=Math.round(im.height*s);c.getContext('2d').drawImage(im,0,0,c.width,c.height);res(c.toDataURL('image/png'))};im.onerror=()=>res('');im.src=r.result};r.readAsDataURL(f)})}

/* product card used on the homepage and product page */
function card(k,i=0){const p=P[k],ph=photos(k);
 return`<a class="pc" href="/v2/product?p=${k}" data-k="${k}"><div class="ph"><img class="blank" alt="" data-b="${k}"><img class="m" alt="${esc(p.name)} on a model" data-m="${ph[0]||''}"><img class="m2" alt="" data-m="${ph[1]||''}"><button class="qadd" data-quick="${k}" aria-label="Quick add ${esc(p.name)} to your quote">Quick add</button></div>
 <div class="info"><h3>${esc(p.name)}</h3><span class="muted small">${esc(p.kind)}${p.gsm?', '+p.gsm+' GSM':''}</span><span class="row"><span>From <b>${aed(p.t[3])}</b></span><span class="dots">${p.cols.map(c=>`<i style="background:${ENG.swatch(k,c)}" title="${cap(c)}"></i>`).join('')}</span></span></div></a>`}
function hydrate(root=document){$$('img[data-b]',root).forEach(im=>{if(im.dataset.done)return;im.dataset.done=1;fillBlank(im,im.dataset.b,im.dataset.c||CARDC[im.dataset.b],'front',560)});$$('img[data-m]',root).forEach(im=>{if(im.dataset.done)return;im.dataset.done=1;im.dataset.m?mimg(im,im.dataset.m,800):im.remove()})}
document.addEventListener('click',e=>{const b=e.target.closest('[data-quick]');if(!b)return;e.preventDefault();const k=b.dataset.quick;const l=addLine({k,colour:CARDC[k],qty:20});bump();openDrawer(l.id)});

window.V2={user,openAuth,MIN,FREE_DEL,DEL_FEE,SAMPLE_DEL,PAY1,LEAD,$,$$,esc,aed,cap,ico,SPR,DESC,CAT,catOf,MP,CARDC,photos,PJ,MB,mimg,blankShot,fillBlank,splitQ,sizeSum,printedAreas,cost,totals,addLine,getLine,save,get Q(){return Q},set Q(v){Q=v;save()},openDrawer,closeDrawer,paintDrawer,bump,card,hydrate,DOPT,readLogo};
const boot=()=>{chrome();if(!/\/v2\/portal/.test(location.pathname)){const sc=document.createElement('script');sc.src='/v2/assistant.js';sc.defer=true;document.body.appendChild(sc)}if(new URLSearchParams(location.search).has('basket'))openDrawer(new URLSearchParams(location.search).get('basket'))};
if(document.body)boot();else document.addEventListener('DOMContentLoaded',boot);
})();
