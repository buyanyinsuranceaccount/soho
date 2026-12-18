/* Soho Merch v2: the chat bubble (Michael, 18 Dec). People can ask anything, upload a logo, and order by typing,
   e.g. "20 black hoodies with my logo on the chest". It uses /api/assistant (Claude) when the server has a key,
   and a built-in helper otherwise. Orders always show a mockup and wait for "Add to quote". */
(()=>{
const V=window.V2,E=window.ENG;if(!V||!E||document.getElementById('ast'))return;
const {$,$$,esc,aed,cap,addLine,bump,openDrawer,blankShot,CARDC,splitQ}=V,{P,COL,AREA_N,M,tierIdx,art,getUp}=E;
const ready=src=>new Promise(r=>{const im=getUp(src);if(im.complete&&im.naturalWidth)r();else{im.addEventListener('load',()=>r(),{once:true});setTimeout(r,3000)}});
const studio=document.body.dataset.chrome==='min';
document.body.insertAdjacentHTML('beforeend',`<button class="ast-b${studio?' left':''}" id="astB" aria-expanded="false" aria-controls="ast"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M4 5h16v11H9l-5 4z"/><path d="M8 9.5h8M8 12.5h5"/></svg><span>Ask Soho</span></button>
<section class="ast${studio?' left':''}" id="ast" role="dialog" aria-label="Soho Merch assistant" hidden>
 <header><div><b>Soho assistant</b><span id="astMode">Orders, prices, samples and design</span></div><button class="x" id="astX" aria-label="Close the assistant"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M5 5l14 14M19 5 5 19"/></svg></button></header>
 <div class="ast-m" id="astM" aria-live="polite"></div>
 <form class="ast-f" id="astF"><label class="ast-up" title="Upload your logo"><input type="file" accept="image/*" class="sr" id="astFile"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M21 12.5 12.5 21a5.5 5.5 0 0 1-8-8L13 4.5a3.7 3.7 0 0 1 5.3 5.3l-8.4 8.4a1.8 1.8 0 0 1-2.6-2.6L15 8"/></svg><span class="sr">Upload your logo</span></label><input id="astI" autocomplete="off" placeholder="Ask anything, or “20 black hoodies with my logo”" aria-label="Message"><button class="btn sm" aria-label="Send">Send</button></form>
</section>`);
const st=document.createElement('style');st.textContent=`
.ast-b{position:fixed;right:20px;bottom:20px;z-index:55;display:flex;align-items:center;gap:8px;height:52px;padding:0 20px 0 16px;border-radius:999px;border:0;background:var(--ink);color:var(--marble);font-weight:500;font-size:15px;cursor:pointer;box-shadow:0 10px 30px rgba(20,17,20,.22)}
.ast-b:hover{background:var(--rubber)}.ast-b.left{right:auto;left:20px}
.ast{position:fixed;right:20px;bottom:84px;z-index:56;width:min(400px,calc(100vw - 24px));height:min(600px,calc(100vh - 110px));background:var(--paper);border-radius:14px;box-shadow:0 24px 60px rgba(20,17,20,.25);display:flex;flex-direction:column;overflow:hidden}
.ast.left{right:auto;left:20px}
.ast[hidden]{display:none}
.ast header{display:flex;justify-content:space-between;align-items:center;padding:14px 16px;background:var(--ink);color:var(--marble)}
.ast header b{display:block;font-size:15.5px}.ast header span{font-size:12.5px;color:var(--sand)}
.ast header .x{border-color:rgba(241,237,230,.3);color:var(--marble);width:34px;height:34px}
.ast-m{flex:1;overflow:auto;padding:14px;display:grid;gap:10px;align-content:start}
.am{max-width:88%;font-size:14.5px;line-height:1.45}
.am p{background:#fff;border-radius:12px;padding:10px 13px;white-space:pre-line}
.am.me{justify-self:end}.am.me p{background:var(--ink);color:var(--marble)}
.am img.lg{max-width:140px;border-radius:8px;background:#fff;border:1px solid var(--line);padding:6px}
.qr{display:flex;flex-wrap:wrap;gap:6px;margin-top:6px}
.qr button{border:1px solid var(--line2);background:#fff;border-radius:999px;padding:7px 12px;font-size:13.5px;cursor:pointer}
.qr button:hover{border-color:var(--ink)}
.oc{background:#fff;border-radius:12px;overflow:hidden;border:1px solid var(--line)}
.oc img{width:100%;aspect-ratio:1;object-fit:contain;background:var(--stone)}
.oc div{padding:10px 12px;display:grid;gap:4px;font-size:14px}
.oc b{font-weight:600}
.oc .row{display:flex;gap:6px;flex-wrap:wrap;margin-top:6px}
.typing{display:inline-flex;gap:4px;background:#fff;border-radius:12px;padding:12px 14px}
.typing i{width:6px;height:6px;border-radius:50%;background:var(--sand);animation:tp 1s infinite}
.typing i:nth-child(2){animation-delay:.15s}.typing i:nth-child(3){animation-delay:.3s}
@keyframes tp{50%{opacity:.3}}
.ast-f{display:flex;gap:6px;padding:10px;border-top:1px solid var(--line);align-items:center}
.ast-f input#astI{flex:1;min-width:0;border:1px solid var(--line2);border-radius:999px;height:42px;padding:0 14px;background:#fff;font-size:14.5px}
.ast-up{width:42px;height:42px;border-radius:50%;display:grid;place-items:center;cursor:pointer;flex:none}
.ast-up:hover{background:var(--stone)}
@media(max-width:560px){.ast{right:12px;left:12px;width:auto;bottom:80px}.ast-b span{display:none}.ast-b{padding:0 16px}}`;document.head.appendChild(st);

let LOGO=null,AI=null,HIST=[];const MS=$('#astM');
const UK='sohomerch-v2-uploads';
function remember(src){try{const u=JSON.parse(sessionStorage.getItem(UK)||'[]');if(!u.includes(src)){u.unshift(src);sessionStorage.setItem(UK,JSON.stringify(u.slice(0,6)))}}catch{}}
function say(html,me,extra=''){MS.insertAdjacentHTML('beforeend',`<div class="am${me?' me':''}">${html?`<p>${html}</p>`:''}${extra}</div>`);MS.scrollTop=MS.scrollHeight}
const qr=opts=>`<div class="qr">${opts.map(o=>`<button type="button" data-q="${esc(o)}">${esc(o)}</button>`).join('')}</div>`;
function typing(on){$('#astTy')?.remove();if(on){MS.insertAdjacentHTML('beforeend','<div class="am" id="astTy"><span class="typing"><i></i><i></i><i></i></span></div>');MS.scrollTop=MS.scrollHeight}}
function open(){$('#ast').hidden=false;$('#astB').setAttribute('aria-expanded','true');if(!MS.children.length)hello();setTimeout(()=>$('#astI').focus(),30)}
function close(){$('#ast').hidden=true;$('#astB').setAttribute('aria-expanded','false');$('#astB').focus()}
$('#astB').onclick=()=>$('#ast').hidden?open():close();$('#astX').onclick=close;
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('#ast').hidden)close()});
function hello(){say(`Hi, I’m the Soho assistant. Tell me what you need and I’ll set it up, for example “20 black hoodies with our logo on the chest”. You can upload your logo with the clip.`,0,qr(['Order apparel for my team','Upload my logo','Prices and delivery','Samples','Talk to a person']))}
fetch('/api/assistant').then(r=>r.ok?r.json():null).then(j=>{AI=!!j?.ai}).catch(()=>{AI=false});

/* ---- understanding a request (built-in helper) ---- */
const KW=[['zip','zip'],['zip hoodie','zip'],['hoodie','sohood'],['hood','sohood'],['crewneck','clique'],['crew neck','clique'],['sweatshirt','clique'],['sweater','clique'],['polo','club'],['crop','crop'],['long sleeve','long'],['longsleeve','long'],['oversized','ohso'],['street','ohso'],['cap','snap'],['snapback','snap'],['hat','snap'],['t-shirt','allday'],['tshirt','allday'],['tee','allday'],['shirt','allday']];
const AREAK=[['left chest','chest'],['chest','chest'],['pocket','chest'],['right chest','side'],['back','back'],['left sleeve','lsl'],['right sleeve','rsl'],['sleeve','lsl'],['arm','lsl'],['front','front']];
function parse(t){t=t.toLowerCase();const r={};
 for(const[w,k]of KW)if(t.includes(w)){r.k=k;break}
 const n=t.match(/(\d{1,4})\s*(x|pcs|pieces|units)?/);if(n)r.qty=+n[1];
 if(r.k){const cols=P[r.k].cols.slice().sort((a,b)=>b.length-a.length);r.colour=cols.find(c=>t.includes(c))||cols.find(c=>t.includes(c.split(' ').at(-1)));if(!r.colour){const any=Object.keys(COL).find(c=>t.includes(c));if(any)r.missing=any}}
 for(const[w,a]of AREAK)if(t.includes(w)){r.area=a;break}
 if(/no print|plain|blank|without (a )?(logo|print)/.test(t))r.plain=true;
 if(/logo|print|brand/.test(t)&&!r.plain)r.logo=true;
 return r}
let draft=null;
async function propose(o){const p=P[o.k];o.colour=o.colour&&p.cols.includes(o.colour)?o.colour:(CARDC[o.k]&&p.cols.includes(CARDC[o.k])?CARDC[o.k]:p.cols[0]);o.qty=Math.max(1,Math.min(5000,o.qty||20));
 if(!o.plain&&o.area&&!p.a[o.area])o.area=p.a.chest?'chest':'front';if(!o.plain&&!o.area)o.area=p.a.chest?'chest':'front';
 draft=o;const unit=p.t[tierIdx(o.qty)],pr=o.plain?0:M.dtf.unit;
 const areas=!o.plain&&LOGO?{[o.area]:art({kind:'upload',img:LOGO,ink:'#111111'})}:null;
 say(`Here’s your ${esc(p.name)}:`,0,`<div class="oc"><img alt="Mockup of ${esc(p.name)} in ${esc(o.colour)}" id="ocImg"><div><b>${o.qty} × ${esc(p.name)}, ${esc(o.colour)}</b><span>${o.plain?'No print':LOGO?`Your logo on the ${AREA_N[o.area].toLowerCase()}`:`Logo on the ${AREA_N[o.area].toLowerCase()}, file to follow`}</span><span>About ${aed(unit+pr)} each, ${aed((unit+pr)*o.qty)} before VAT${o.plain?'':' (print confirmed with your mockup)'}</span><div class="row"><button class="btn sm" type="button" data-act="add">Add to quote</button><button class="btn sm ghost" type="button" data-act="studio">Edit in the studio</button></div></div></div>`+qr(['Change the colour','Change the quantity',o.plain?'Add my logo':'Put it on the back']));
 const im=$('#ocImg');im.removeAttribute('id');if(areas)await ready(LOGO);blankShot(o.k,o.colour,p.a[o.area]?.[0]==='back'&&!o.plain?'back':'front',480,areas||undefined,'dtf').then(u=>{if(u)im.src=u})}
function addDraft(go){const o=draft;if(!o)return;const p=P[o.k];
 const areas=!o.plain&&LOGO?{[o.area]:art({kind:'upload',img:LOGO,ink:'#111111'})}:null;
 const l=addLine({k:o.k,colour:o.colour,qty:o.qty,sizes:p.one?null:splitQ(o.qty),design:o.plain?'plain':areas?'diy':'artwork',areas});
 if(areas)ready(LOGO).then(()=>blankShot(o.k,o.colour,p.a[o.area][0]==='back'?'back':'front',360,areas,'dtf')).then(u=>{l.thumb=u;V.save()});
 if(!o.plain&&!areas)l.notes=`Logo on the ${AREA_N[o.area].toLowerCase()}`;V.save();bump();draft=null;
 if(go==='studio'){location.href='/v2/studio?line='+l.id;return}
 say('Added to your quote.',0,qr(['View my quote','Add another piece','Request a sample']))}
const FAQ=[
 [/price|cost|how much|cheap/,()=>`Prices start from 1 piece and drop at 10, 20 and 50. For example a Soho All Day tee is ${aed(P.allday.t[0])} for 1–9 and ${aed(P.allday.t[3])} from 50. Printing is from ${aed(M.dtf.unit)} a piece per area. Tell me what you need and I’ll work it out.`],
 [/deliver|shipping|how long|lead time|when/,()=>`Delivery is free over AED 1,000, otherwise AED 50, anywhere in the UAE, or collect from our Dubai studio. Orders are ready 7 to 10 working days after you approve the design.`],
 [/sample/,()=>`Yes. We send one sample of each item. You pay the item’s single-piece price plus AED 50 delivery as a deposit, and we refund it when you return the sample. You can ask for samples when you request your quote.`],
 [/pay|deposit|payment/,()=>`Nothing is paid when you ask for a quote. Once you approve the design or samples you pay 70%, and the last 30% on delivery. Plain apparel with no print can be paid straight away.`],
 [/minimum|moq|one piece|single/,()=>`There’s no minimum. You can order from 1 piece; it gets cheaper at 10, 20 and 50.`],
 [/design|designer|custom/,()=>`Three ways: upload your logo and we place it for free, design it yourself in our studio, or ask our designer for a custom design (2 rounds of changes, first version in 3 working days, quoted separately).`],
 [/method|embroid|screen|dtf|puff/,()=>`We do screen print, DTF transfer, embroidery, puff print and direct to garment. Not sure? Choose “Soho Merch recommends” in the studio and we pick the best one for your artwork and quantity.`],
 [/person|human|call|whatsapp|talk/,()=>`Of course. WhatsApp us on <a href="https://wa.me/971556699113">+971 55 669 9113</a> or email <a href="mailto:GetMerched@sohomerch.com">GetMerched@sohomerch.com</a>.`]];
function local(t){const low=t.toLowerCase();
 if(/view my quote/.test(low)){openDrawer();return}
 if(/upload my logo|add my logo/.test(low)){$('#astFile').click();return}
 if(/request a sample/.test(low)){say(FAQ[2][1]());return}
 if(/add another piece|order apparel/.test(low)){say('What would you like? For example: “30 white tees, logo on the front” or “10 caps, plain”.',0,qr(['Hoodies','T-shirts','Polos','Caps','Sweatshirts']));return}
 if(draft&&/change the colour/.test(low)){say(`Which colour? ${P[draft.k].cols.map(cap).join(', ')}.`,0,qr(P[draft.k].cols.map(cap)));return}
 if(draft&&/change the quantity/.test(low)){say('How many pieces?',0,qr(['10','20','50','100']));return}
 if(draft&&/put it on the back/.test(low)){if(P[draft.k].a.back){draft.area='back';propose(draft)}else say('This piece has no back print area. Try the front or a sleeve.');return}
 const r=parse(t);
 if(draft&&!r.k&&(r.qty||r.colour||r.area||P[draft.k].cols.includes(low.trim())||r.plain)){const c=P[draft.k].cols.find(c=>low.includes(c));propose({...draft,...(r.qty?{qty:r.qty}:{}),...(c?{colour:c}:{}),...(r.area?{area:r.area}:{}),...(r.plain?{plain:true}:{})});return}
 if(r.k){if(r.missing)say(`${esc(P[r.k].name)} doesn’t come in ${esc(r.missing)}. It comes in ${P[r.k].cols.join(', ')}, so here it is in ${esc(P[r.k].cols.includes(CARDC[r.k])?CARDC[r.k]:P[r.k].cols[0])}.`);propose({k:r.k,qty:r.qty,colour:r.colour,area:r.area,plain:r.plain||(!r.logo&&!LOGO&&/plain/.test(low))});return}
 for(const[re,f]of FAQ)if(re.test(low)){say(f());return}
 say('I can set up an order, answer questions about prices, samples, delivery and payment, or pass you to the team. What do you need?',0,qr(['Order apparel for my team','Prices and delivery','Samples','Talk to a person']))}
/* Claude, when the server has a key: it answers and may propose an order, which we show the same way */
async function ai(t){typing(true);HIST.push({role:'user',content:t+(LOGO?' [The customer has uploaded a logo.]':'')});
 try{const r=await fetch('/api/assistant',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({messages:HIST.slice(-12)})});const j=await r.json();typing(false);
  if(!r.ok)throw 0;HIST.push({role:'assistant',content:j.reply||''});if(j.reply)say(esc(j.reply).replace(/\n/g,'<br>'),0,j.chips?.length?qr(j.chips.slice(0,4)):'');
  if(j.order&&P[j.order.k])propose({k:j.order.k,qty:j.order.qty,colour:j.order.colour,area:j.order.area,plain:!!j.order.plain})}
 catch{typing(false);AI=false;local(t)}}
function send(t){t=t.trim();if(!t)return;say(esc(t),1);$('#astI').value='';
 if(/^(view my quote|upload my logo|add my logo|change the colour|change the quantity|put it on the back)$/i.test(t)||!AI){setTimeout(()=>local(t),250);return}ai(t)}
$('#astF').onsubmit=e=>{e.preventDefault();send($('#astI').value)};
MS.addEventListener('click',e=>{const q=e.target.closest('[data-q]');if(q){const v=q.dataset.q;if(/^(Hoodies|T-shirts|Polos|Caps|Sweatshirts)$/.test(v)){send(`20 ${v.toLowerCase()}${LOGO?' with my logo':''}`);return}send(v);return}
 const a=e.target.closest('[data-act]');if(a)addDraft(a.dataset.act)});
$('#astFile').onchange=e=>{const f=e.target.files[0];e.target.value='';if(!f)return;if(!/^image\//.test(f.type)){say('Please upload a PNG or JPG. For PDF or AI files, use “Add my logo” on the product page.');return}
 V.readLogo(f).then(src=>{if(!src)return;LOGO=src;remember(src);say('',1,`<img class="lg" src="${src}" alt="Your logo">`);
  if(draft&&!draft.plain){say('Got it. Here it is on your piece:');propose(draft)}else say('Got your logo. What should we put it on?',0,qr(['Hoodies','T-shirts','Polos','Caps','Sweatshirts']))})};
})();
