/* Soho Merch v2: connection to the backend (Supabase). Loaded on every page.
   The publishable key below is meant to be public: what each visitor can read or change is enforced by the database. */
(()=>{
const URL_='https://uywoanpikzbrkxxwiwzz.supabase.co',KEY='sb_publishable_K4MUcu9hen-qXqTYlAgURw_oCxGDfuE';
const FN=URL_+'/functions/v1/';
let sb=null,session=null,profile=null;const subs=new Set();
const lib=new Promise((res,rej)=>{if(window.supabase)return res();const s=document.createElement('script');s.src='https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.49.4/dist/umd/supabase.js';s.onload=res;s.onerror=()=>rej(new Error('Couldn’t reach our servers. Check your connection and try again.'));document.head.appendChild(s)});
const MIRROR='sohomerch-v2-user';
function mirror(){try{if(profile)localStorage.setItem(MIRROR,JSON.stringify({id:profile.id,name:profile.name,email:profile.email,company:profile.company,phone:profile.phone,role:profile.role,whatsapp_opt_in:profile.whatsapp_opt_in}));else localStorage.removeItem(MIRROR)}catch{}}
async function loadProfile(){if(!session){profile=null;mirror();return null}
 const{data}=await sb.from('profiles').select('*').eq('id',session.user.id).maybeSingle();profile=data||{id:session.user.id,email:session.user.email,name:'',company:'',role:'client'};mirror();return profile}
const ready=lib.then(async()=>{sb=window.supabase.createClient(URL_,KEY,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true,storageKey:'sohomerch-auth'}});
 const{data}=await sb.auth.getSession();session=data.session;await loadProfile();
 sb.auth.onAuthStateChange(async(ev,s)=>{const was=session?.user?.id;session=s;if(ev==='TOKEN_REFRESHED'&&was===s?.user?.id)return;await loadProfile();subs.forEach(f=>{try{f(profile)}catch(e){console.error(e)}});document.dispatchEvent(new CustomEvent('v2user'))});
 return sb});
const err=e=>{const m=e?.message||String(e||'');if(/Failed to fetch|NetworkError|Load failed/i.test(m))return new Error('Couldn’t reach our servers. Check your connection and try again.');if(/JWT|not allowed|permission denied|42501/i.test(m))return new Error('Please sign in again to do that.');return new Error(m.replace(/^.*?ERROR:\s*/,'')||'Something went wrong. Try again.')};
async function rpc(name,args){await ready;const{data,error}=await sb.rpc(name,args||{});if(error)throw err(error);return data}
function dataUrlToBlob(u){const[h,b]=u.split(',');const mime=(h.match(/data:([^;]+)/)||[])[1]||'image/png';const bin=atob(b);const a=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)a[i]=bin.charCodeAt(i);return new Blob([a],{type:mime})}
const extOf=t=>({'image/png':'png','image/jpeg':'jpg','image/webp':'webp','image/svg+xml':'svg','application/pdf':'pdf'})[t]||'bin';
/* upload a data URL, File or Blob; returns the storage path */
async function upload(src,bucket='uploads',folder){await ready;const blob=typeof src==='string'?dataUrlToBlob(src):src;
 const dir=folder||(bucket==='uploads'?'incoming':bucket==='designs'?session?.user?.id:'p');
 const path=`${dir}/${Date.now().toString(36)}-${crypto.getRandomValues(new Uint32Array(2)).join('').slice(0,12)}.${extOf(blob.type)}`;
 const{error}=await sb.storage.from(bucket).upload(path,blob,{contentType:blob.type,upsert:false});if(error)throw err(error);return path}
async function urls(bucket,paths,ttl=3600){await ready;const ps=[...new Set(paths.filter(Boolean))];if(!ps.length)return{};const{data,error}=await sb.storage.from(bucket).createSignedUrls(ps,ttl);if(error){console.warn(error.message);return{}}const o={};(data||[]).forEach(d=>{if(d.signedUrl)o[d.path]=d.signedUrl});return o}
async function fn(name,body){let r;try{r=await fetch(FN+name,{method:'POST',headers:{'content-type':'application/json',apikey:KEY,Authorization:'Bearer '+(session?.access_token||KEY)},body:JSON.stringify(body||{})})}catch{throw new Error('Couldn’t reach our servers. Check your connection and try again.')}
 const j=await r.json().catch(()=>({}));if(!r.ok){const e=new Error(j.message||'Something went wrong. Try again.');e.status=r.status;throw e}return j}
async function pay(paymentId){const j=await fn('checkout',{payment_id:paymentId,origin:location.origin});if(j.url)location.href=j.url;return j}
async function signIn(email,meta){await ready;const{error}=await sb.auth.signInWithOtp({email:email.trim().toLowerCase(),options:{shouldCreateUser:true,emailRedirectTo:location.origin+'/v2/portal',data:meta||{}}});if(error){if(/rate limit|security purposes/i.test(error.message))throw new Error('We just sent you an email. Wait a minute before asking for another.');throw err(error)}}
async function verify(email,token){await ready;const{data,error}=await sb.auth.verifyOtp({email:email.trim().toLowerCase(),token:token.trim(),type:'email'});if(error)throw new Error(/expired|invalid/i.test(error.message)?'That code didn’t work. Check it, or ask for a new one.':error.message);session=data.session;await loadProfile();document.dispatchEvent(new CustomEvent('v2user'));return profile}
async function signOut(){await ready;await sb.auth.signOut();session=null;profile=null;mirror()}
async function saveProfile(p){await ready;const{error}=await sb.from('profiles').update(p).eq('id',session.user.id);if(error)throw err(error);await loadProfile()}
window.DB={ready,get sb(){return sb},get session(){return session},get user(){return session?.user||null},get profile(){return profile},get isTeam(){return profile?.role==='team'},
 cached(){try{return JSON.parse(localStorage.getItem(MIRROR)||'null')}catch{return null}},
 onChange(f){subs.add(f);return()=>subs.delete(f)},rpc,upload,urls,fn,pay,signIn,verify,signOut,saveProfile,dataUrlToBlob,err};
})();
