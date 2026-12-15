import {initializeApp,initializeFirestore,persistentLocalCache,persistentMultipleTabManager,collection,doc,onSnapshot,setDoc,deleteDoc,updateDoc,FieldPath,deleteField} from './firebase.js';
import {firebaseConfig,VAPID_PUBLIC_KEY} from './config.js';
{
const PROFILES=[
 {id:'franco',name:'Franco',color:'#06b6d4'},
 {id:'macarena',name:'Macarena',color:'#f43f7a'},
 {id:'pareja',name:'Pareja',color:'#7c5cff',icon:'heart-handshake'}];
const AXES=[
 {id:'personal',name:'Personal',icon:'sparkles'},
 {id:'profesional',name:'Profesional',icon:'briefcase-business'},
 {id:'academico',name:'Académico',icon:'graduation-cap'},
 {id:'salud',name:'Salud',icon:'heart-pulse'}];
const ICONS=['target','scissors','book-open','dumbbell','bike','footprints','apple','droplet','moon','brain','languages','code','briefcase','graduation-cap','pen-line','palette','guitar','camera','piggy-bank','wallet','plane','utensils','coffee','sprout','flower-2','house','heart','users','sun','flame','trophy','star'];
const WD=['Dom','Lun','Mar','Mié','Jue','Vie','Sáb'];
const WDL=['Domingo','Lunes','Martes','Miércoles','Jueves','Viernes','Sábado'];
const ORDER=[1,2,3,4,5,6,0];
const MONTHS=['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
const MEDAL={gold:{n:'Oro',c:'#e9a800'},silver:{n:'Plata',c:'#9aa6b8'},bronze:{n:'Bronce',c:'#c0763a'}};
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pad=n=>String(n).padStart(2,'0');
const key=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const parse=s=>{const[y,m,d]=String(s).split('-').map(Number);return new Date(y,m-1,d)};
const addDays=(d,n)=>{const x=new Date(d.getFullYear(),d.getMonth(),d.getDate());x.setDate(x.getDate()+n);return x};
const addMonths=(d,n)=>{const x=new Date(d.getFullYear(),d.getMonth(),d.getDate());x.setMonth(x.getMonth()+n);return x};
const monday=d=>addDays(d,-((d.getDay()+6)%7));
const todayK=()=>key(new Date());
const fmt=s=>{const d=parse(s);return d.getDate()+'/'+pad(d.getMonth()+1)+'/'+d.getFullYear()};
const fmtShort=d=>d.getDate()+' '+MONTHS[d.getMonth()].slice(0,3);
const axis=id=>AXES.find(a=>a.id===id)||AXES[0];
const prof=id=>PROFILES.find(p=>p.id===id);
const ic=n=>`<i data-lucide="${esc(n)}"></i>`;
const icons=()=>{try{window.lucide&&lucide.createIcons()}catch(e){}};
const ls={get(k){try{return JSON.parse(localStorage.getItem(k))}catch(e){return null}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}};
const plural=(n,s,p)=>n+' '+(n===1?s:p);

let goals={},mode='loading',readOnly=false;
let me=ls.get('metas.profile');
let weekStart=monday(new Date());
let monthD=new Date(new Date().getFullYear(),new Date().getMonth(),1);
let view='semana';

/* ---------- theme ---------- */
function applyTheme(){
  const t=ls.get('metas.theme')||'auto';
  if(t==='auto')document.documentElement.removeAttribute('data-theme');else document.documentElement.setAttribute('data-theme',t);
  document.querySelectorAll('#themeOpts .chip').forEach(b=>{b.classList.toggle('on',b.dataset.t===t);b.setAttribute('aria-pressed',b.dataset.t===t)});
}
applyTheme();
$('themeOpts').addEventListener('click',e=>{const b=e.target.closest('[data-t]');if(b){ls.set('metas.theme',b.dataset.t);applyTheme()}});
$('setBtn').onclick=()=>{$('settings').hidden=false;applyTheme();installUI();notifUI();icons()};
$('setX').onclick=()=>$('settings').hidden=true;
$('settings').addEventListener('click',e=>{if(e.target.id==='settings')$('settings').hidden=true});
$('setProf').onclick=()=>{$('settings').hidden=true;showPick()};
addEventListener('keydown',e=>{if(e.key==='Escape')$('settings').hidden=true});

/* ---------- data (Firebase) ---------- */
const cache=ls.get('metas.cache');
if(cache&&typeof cache==='object')goals=cache;
const persistLocal=()=>ls.set('metas.cache',goals);
function sync(msg,dot){$('sync').textContent=msg;$('sync').style.setProperty('--dot',dot||'#8d98b2')}
let house=ls.get('metas.house'),fs=null,unsub=null;
const gref=id=>doc(fs,'households',house,'goals',id);

async function hashCode(code){
  const b=await crypto.subtle.digest('SHA-256',new TextEncoder().encode('nuestras-metas:'+code.trim().toLowerCase()));
  return [...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('');
}
function connect(){
  if(unsub){unsub();unsub=null}
  if(!firebaseConfig||!firebaseConfig.projectId){mode='local';sync('Falta configurar Firebase: por ahora los cambios quedan solo en este celular.','#f5b700');return}
  if(!house)return;
  if(!fs){
    const app=initializeApp(firebaseConfig);
    try{fs=initializeFirestore(app,{localCache:persistentLocalCache({tabManager:persistentMultipleTabManager()})})}
    catch(e){fs=initializeFirestore(app,{})}
  }
  mode='db';
  const timer=setTimeout(()=>sync('Sin conexión: mostrando lo último guardado. Lo que marques se sube cuando vuelva internet.','#f5b700'),10000);
  unsub=onSnapshot(collection(fs,'households',house,'goals'),{includeMetadataChanges:true},snap=>{
    const next={};
    snap.docs.forEach(d=>{const x=d.data();if(x&&x.title)next[d.id]={...x,id:d.id}});
    goals=next;persistLocal();
    if(!snap.metadata.fromCache){clearTimeout(timer);sync(snap.metadata.hasPendingWrites?'Guardando…':'Sincronizado: lo que marques se ve al instante en el otro celular.',snap.metadata.hasPendingWrites?'#f5b700':'#1fbf86')}
    render();
  },e=>{clearTimeout(timer);writeFail(e)});
}
async function run(p){
  if(mode!=='db')return;
  try{await p()}catch(e){writeFail(e)}
}
function writeGoal(g){
  goals[g.id]=g;persistLocal();render();
  const {id,...body}=g;
  run(()=>setDoc(gref(id),body));
}
function removeGoal(id){
  delete goals[id];persistLocal();render();
  run(()=>deleteDoc(gref(id)));
}
function writeCheck(g,k,v){
  const checks={...(g.checks||{})};
  if(v)checks[k]=v;else delete checks[k];
  goals[g.id]={...g,checks};persistLocal();render();
  run(()=>updateDoc(gref(g.id),new FieldPath('checks',k),v||deleteField()));
}
function writeTask(g,done){
  const doneAt=done?todayK():null;
  goals[g.id]={...g,done,doneAt};persistLocal();render();
  run(()=>updateDoc(gref(g.id),{done,doneAt}));
}
function writeFail(e){
  if(e&&e.code==='permission-denied')sync('Firebase rechazó el cambio: revisá las reglas de seguridad de Firestore.','#ff4d5e');
  else if(e&&e.code==='not-found')sync('Ese elemento ya no existe; actualizando…','#f5b700');
  else sync('No se pudo guardar el último cambio. Revisá la conexión.','#ff4d5e');
}

/* ---------- código de pareja ---------- */
function showCode(){$('code').hidden=false;$('pick').hidden=true;icons();setTimeout(()=>$('codeIn').focus(),50)}
$('codeForm').addEventListener('submit',async e=>{
  e.preventDefault();
  const v=$('codeIn').value;
  if(v.trim().length<8){$('codeErr').textContent='Usá al menos 8 caracteres.';return}
  const h=await hashCode(v);
  if(h!==house){goals={};persistLocal()}
  house=h;ls.set('metas.house',house);$('code').hidden=true;$('codeIn').value='';
  connect();render();
});
$('codeChange').onclick=()=>{$('settings').hidden=true;showCode()};

/* ---------- instalar ---------- */
const isIOS=/iphone|ipad|ipod/i.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
const standalone=()=>matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
let deferred=null;
addEventListener('beforeinstallprompt',e=>{e.preventDefault();deferred=e;installUI()});
function installUI(){
  if(standalone()){$('installBox').hidden=true;return}
  $('installBtn').hidden=!deferred;
  $('installTip').textContent=deferred?'Se agrega a la pantalla de inicio como una app.':isIOS?'En Safari tocá el botón Compartir y después "Agregar a inicio". En iPhone los avisos solo funcionan con la app agregada así.':'En el menú del navegador elegí "Instalar app" o "Agregar a la pantalla de inicio".';
}
$('installBtn').onclick=async()=>{if(!deferred)return;deferred.prompt();await deferred.userChoice;deferred=null;installUI()};
if('serviceWorker' in navigator)navigator.serviceWorker.register('/sw.js').catch(()=>{});

/* ---------- notificaciones ---------- */
const hours=[...Array(24)].map((_,h)=>h);
$('nMorning').innerHTML=hours.map(h=>`<option value="${h}">${pad(h)}:00</option>`).join('');
$('nEvening').innerHTML=$('nMorning').innerHTML;
const nPref=()=>ls.get('metas.notif')||{profiles:null,morning:9,evening:21,on:false};
function notifUI(){
  const p=nPref(),profs=p.profiles||(me==='pareja'?['pareja']:[me||'franco','pareja']);
  PROFILES.forEach(x=>$('nP-'+x.id).checked=profs.includes(x.id));
  $('nMorning').value=p.morning;$('nEvening').value=p.evening;
  const supported='serviceWorker' in navigator&&'PushManager' in window&&'Notification' in window;
  let st='';
  if(!supported)st=isIOS&&!standalone()?'Primero agregá la app a la pantalla de inicio (ver arriba) y abrila desde ahí.':'Este navegador no permite notificaciones.';
  else if(!VAPID_PUBLIC_KEY)st='Los avisos todavía no están configurados en el servidor.';
  else if(Notification.permission==='denied')st='Bloqueaste las notificaciones para esta app: habilitalas desde los ajustes del celular.';
  else if(p.on)st=`Activadas: aviso a las ${pad(p.morning)}:00 con lo que te toca y a las ${pad(p.evening)}:00 con lo que quedó en rojo.`;
  else st='Elegí de qué perfiles querés avisos y a qué hora.';
  $('notifState').textContent=st;
  $('notifOn').hidden=!supported||!VAPID_PUBLIC_KEY;
  $('notifOn').querySelector('span').textContent=p.on?'Guardar cambios':'Activar avisos';
  $('notifOff').hidden=!p.on;
}
const b64=s=>{const p='='.repeat((4-s.length%4)%4);const r=atob((s+p).replace(/-/g,'+').replace(/_/g,'/'));return Uint8Array.from([...r].map(c=>c.charCodeAt(0)))};
async function subId(endpoint){return (await hashCode(endpoint)).slice(0,40)}
$('notifOn').onclick=async()=>{
  try{
    if(mode!=='db'||!house){$('notifState').textContent='Necesitás estar conectado a Firebase para activar avisos.';return}
    const perm=await Notification.requestPermission();
    if(perm!=='granted'){notifUI();return}
    const reg=await navigator.serviceWorker.ready;
    let sub=await reg.pushManager.getSubscription();
    if(!sub)sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:b64(VAPID_PUBLIC_KEY)});
    const profiles=PROFILES.map(x=>x.id).filter(id=>$('nP-'+id).checked);
    const pref={profiles,morning:+$('nMorning').value,evening:+$('nEvening').value,on:true};
    await setDoc(doc(fs,'households',house,'subs',await subId(sub.endpoint)),{sub:JSON.parse(JSON.stringify(sub)),profiles,morning:pref.morning,evening:pref.evening,tz:Intl.DateTimeFormat().resolvedOptions().timeZone||'America/Argentina/Buenos_Aires',updated:Date.now()});
    ls.set('metas.notif',pref);notifUI();toast('Avisos activados');
  }catch(e){$('notifState').textContent='No se pudieron activar los avisos ('+(e&&e.message||e)+').'}
};
$('notifOff').onclick=async()=>{
  try{
    const reg=await navigator.serviceWorker.ready,sub=await reg.pushManager.getSubscription();
    if(sub){if(fs&&house)await deleteDoc(doc(fs,'households',house,'subs',await subId(sub.endpoint)));await sub.unsubscribe()}
  }catch(e){}
  ls.set('metas.notif',{...nPref(),on:false});notifUI();
};

/* ---------- logic ---------- */
const mineAll=()=>Object.values(goals).filter(g=>g.owner===me).sort((a,b)=>(a.created||0)-(b.created||0));
const isTask=g=>g.kind==='task';
const mine=()=>mineAll().filter(g=>!isTask(g));
const myTasks=()=>mineAll().filter(isTask);
const sched=(g,k)=>!isTask(g)&&k>=g.start&&k<=g.end&&(g.days||[]).includes(parse(k).getDay());
const isOk=(g,k)=>(g.checks||{})[k]==='ok';
// días programados: hasta hoy cuentan; un día pasado sin verde es rojo. Hoy cuenta solo si ya está verde.
function stats(g,from=g.start,to=g.end){
  const t=todayK();let total=0,done=0,miss=0,past=0,cur=0,best=0;
  const a=from>g.start?from:g.start,b=to<g.end?to:g.end;
  for(let d=parse(a);key(d)<=b;d=addDays(d,1)){
    const k=key(d);if(!sched(g,k))continue;
    total++;
    if(isOk(g,k)){done++;past++;cur++;best=Math.max(best,cur)}
    else if(k<t){miss++;past++;cur=0}
  }
  return{total,done,miss,past,left:total-done,pct:past?Math.round(done/past*100):null,streak:cur,best};
}
// racha actual desde el inicio de la meta (no del mes)
const streakOf=g=>stats(g,g.start,todayK()).streak;
function timePct(g){const s=parse(g.start),e=parse(g.end),n=new Date();const tot=Math.round((e-s)/864e5)+1;const el=Math.min(tot,Math.max(0,Math.floor((n-s)/864e5)+1));return Math.round(el/tot*100)}
function statusOf(st,g){
  const t=todayK();
  if(t<g.start)return{t:'Empieza el '+fmt(g.start),c:'var(--mute)',i:'calendar-days'};
  if(st.pct===null)return{t:'Hoy es el primer día, ¡a marcarlo!',c:'var(--acc)',i:'rocket'};
  if(t>g.end)return st.pct>=80?{t:'Meta terminada, ¡excelente!',c:'var(--ok)',i:'trophy'}:{t:'Meta terminada',c:'var(--mute)',i:'flag'};
  if(st.pct>=80)return{t:'Vas muy bien',c:'var(--ok)',i:'trending-up'};
  if(st.pct>=50)return{t:'Vas bien, se puede más',c:'var(--gold)',i:'activity'};
  return{t:'A recuperar el ritmo',c:'var(--no)',i:'trending-down'};
}
const pctColor=p=>p===null?'var(--mute)':p>=80?'var(--ok)':p>=50?'var(--gold)':'var(--no)';
const medalOf=p=>p===null?null:p>=100?'gold':p>=80?'silver':p>=60?'bronze':null;
function monthAgg(gs,tasks,y,m){
  const a=key(new Date(y,m,1)),b=key(new Date(y,m+1,0));let D=0,P=0,T=0;
  const rows=gs.map(g=>[g,stats(g,a,b)]).filter(([,s])=>s.total);
  rows.forEach(([,s])=>{D+=s.done;P+=s.past;T+=s.total});
  const tk=tasks.filter(x=>x.due>=a&&x.due<=b),t=todayK();
  tk.forEach(x=>{if(x.done){D++;P++}else if(x.due<t)P++;T++});
  return{rows,tk,D,P,T,pct:P?Math.round(D/P*100):null};
}

/* ---------- render ---------- */
function render(){
  if(!house){showCode();return}
  if(!me||!prof(me)){showPick();return}
  const p=prof(me);
  document.documentElement.style.setProperty('--acc',p.color);
  $('whoAv').style.background=p.color;
  $('whoAv').innerHTML=p.icon?ic(p.icon):esc(p.name[0]);
  $('whoName').textContent=p.name;
  renderHero();
  if(view==='semana')renderWeek();
  if(view==='metas')renderList();
  if(view==='metricas')renderMetrics();
  icons();
}
function renderHero(){
  const p=prof(me),gs=mine(),t=todayK(),d=new Date();
  const due=gs.filter(g=>sched(g,t)),dueDone=due.filter(g=>isOk(g,t)).length;
  const best=gs.reduce((m,g)=>Math.max(m,g.start<=t?streakOf(g):0),0);
  const open=myTasks().filter(x=>!x.done).length;
  $('heroT').textContent=me==='pareja'?'Metas de los dos':'Hola, '+p.name;
  $('heroS').textContent=`${WDL[d.getDay()]} ${d.getDate()} de ${MONTHS[d.getMonth()]} · `+(due.length?`hoy te ${due.length>1?'tocan':'toca'} ${plural(due.length,'meta','metas')}`:'hoy no tenés metas programadas');
  $('heroK').innerHTML=`<div class="kpi"><b>${dueDone}/${due.length}</b><span>hechas hoy</span></div><div class="kpi"><b><span class="fl">${ic('flame')}</span>${best}</b><span>mejor racha</span></div><div class="kpi"><b>${open}</b><span>tareas pendientes</span></div>`;
}
function taskRow(x){
  const t=todayK(),late=!x.done&&x.due<=t;
  return `<div class="trow ${x.done?'done':''}" style="--c:var(--${esc(x.axis)})"><div class="gic">${ic(x.icon)}</div><div><h4 style="margin:0">${esc(x.title)}</h4><small class="${late?'':'muted'}" style="${late?'color:var(--no)':''}">${x.done?'Hecha el '+fmt(x.doneAt||x.due):(x.due<t?'Vencida el ':x.due===t?'Para hoy, ':'Para el ')+fmt(x.due)} · ${axis(x.axis).name}</small></div><button class="tchk ${x.done?'ok':late?'no':''}" data-task="${esc(x.id)}" aria-label="${esc(x.title)}: ${x.done?'hecha':'pendiente'}">${x.done?ic('check'):late?ic('x'):''}</button></div>`;
}
function renderWeek(){
  const t=todayK(),days=[...Array(7)].map((_,i)=>addDays(weekStart,i)),ks=days.map(key);
  $('wkT').textContent=`Semana del ${fmtShort(days[0])} al ${fmtShort(days[6])}`;
  const gs=mine(),tk=myTasks();
  const due=gs.filter(g=>sched(g,t));
  $('today').innerHTML=`<b>Hoy</b>`+(due.length?due.map(g=>{const v=isOk(g,t);return `<span class="pill ${v?'ok':''}">${ic(v?'circle-check':g.icon)} ${esc(g.title)}</span>`}).join(''):`<span class="muted">No hay metas programadas para hoy.</span>`);
  // tareas: pendientes vencidas o de esta semana, y hechas de esta semana
  const wt=tk.filter(x=>(x.due>=ks[0]&&x.due<=ks[6])||(!x.done&&x.due<ks[0])).sort((a,b)=>(a.done-b.done)||a.due.localeCompare(b.due));
  $('tasks').innerHTML=wt.length?`<div class="axis tasks" style="--c:var(--acc)"><div class="axh"><div class="axi">${ic('list-todo')}</div><h3>Tareas</h3><span class="muted">${plural(wt.filter(x=>!x.done).length,'pendiente','pendientes')}</span></div>${wt.map(taskRow).join('')}</div>`:'';
  if(!gs.length&&!tk.length){
    $('board').innerHTML=`<div class="empty"><h3>Todavía no hay metas${me==='pareja'?' de pareja':''}</h3><p class="muted">Creá la primera: elegí un eje, un ícono, las fechas y los días que te tocan.</p><a class="btn pri" href="#metas">${ic('plus')}Crear una meta</a></div>`;return}
  const head=`<div class="days-head"><div></div>${days.map((d,i)=>`<div class="${ks[i]===t?'td':''}">${WD[d.getDay()]}<br>${d.getDate()}</div>`).join('')}</div>`;
  $('board').innerHTML=AXES.map(a=>{
    const list=gs.filter(g=>g.axis===a.id);if(!list.length)return'';
    return `<div class="axis" style="--c:var(--${a.id})"><div class="axh"><div class="axi">${ic(a.icon)}</div><h3>${a.name}</h3><span class="muted">${plural(list.length,'meta','metas')}</span></div>${head}`+
    list.map(g=>{const sk=g.start<=t?streakOf(g):0;return `<div class="row"><div class="gi"><div class="gic">${ic(g.icon)}</div><div><h4>${esc(g.title)}${sk?`<span class="streak" title="Racha de días seguidos cumplidos">${ic('flame')}${sk}</span>`:''}</h4><small>${fmt(g.start)} → ${fmt(g.end)} · ${ORDER.filter(x=>g.days.includes(x)).map(x=>WD[x]).join(', ')}</small></div></div>`+
      ks.map((k,i)=>{
        const dn=`<span class="dn">${WD[days[i].getDay()].slice(0,2)} ${days[i].getDate()}</span>`;
        if(!sched(g,k))return `<div class="cell off" aria-hidden="true">${dn}</div>`;
        const tc=k===t?' today':'';
        if(k>t)return `<div class="cell fut" title="Todavía no llegó">${dn}</div>`;
        const v=isOk(g,k);
        return `<button class="cell ${v?'ok':'no'}${tc}" data-g="${esc(g.id)}" data-k="${k}" aria-pressed="${v}" aria-label="${esc(g.title)}, ${WDL[days[i].getDay()]} ${days[i].getDate()}: ${v?'cumplido':'no cumplido'}">${dn}${v?ic('check'):ic('x')}</button>`;
      }).join('')+`</div>`}).join('')+`</div>`;
  }).join('');
}
function renderList(){
  const gs=mine(),tk=myTasks();
  $('lT').textContent=me==='pareja'?'De la pareja':'De '+prof(me).name;
  const item=g=>`<div class="it" style="--c:var(--${esc(g.axis)})"><div class="gic">${ic(g.icon)}</div><div><span class="tag">${axis(g.axis).name}</span><h4>${esc(g.title)}</h4><small class="muted">${isTask(g)?(g.done?'Hecha':'Para el '+fmt(g.due)):`${fmt(g.start)} → ${fmt(g.end)} · ${ORDER.filter(x=>g.days.includes(x)).map(x=>WD[x]).join(', ')}`}</small></div><button class="btn icon" data-edit="${esc(g.id)}" aria-label="Editar ${esc(g.title)}">${ic('pencil')}</button><button class="btn icon" data-del="${esc(g.id)}" aria-label="Borrar ${esc(g.title)}">${ic('trash')}</button></div>`;
  $('glist').innerHTML=(gs.length?`<h3>Metas</h3>`+AXES.map(a=>gs.filter(g=>g.axis===a.id).map(item).join('')).join(''):`<p class="muted">Todavía no hay metas en este perfil.</p>`)+(tk.length?`<h3>Tareas</h3>`+tk.map(item).join(''):'');
}
function renderMetrics(){
  const gs=mine(),tk=myTasks(),t=todayK();
  let D=0,P=0,left=0,best=0;
  const per=gs.map(g=>{const s=stats(g);D+=s.done;P+=s.past;left+=s.left;best=Math.max(best,s.streak);return[g,s]});
  const pct=P?Math.round(D/P*100):null,td=tk.filter(x=>x.done).length;
  $('mk').innerHTML=`<div class="big"><b>${pct===null?'—':pct+'%'}</b><span>cumplimiento general</span></div><div><b>${D}</b><span>días cumplidos · ${left} por delante</span></div><div><b><span style="color:var(--gold)">${ic('flame')}</span>${best}</b><span>mejor racha actual</span></div><div><b>${td}/${tk.length}</b><span>tareas hechas</span></div>`;
  if(me==='pareja'){
    $('couple').innerHTML=`<h2 class="sec">Cómo viene cada perfil</h2><div class="card">`+PROFILES.map(p=>{
      let d=0,q=0;Object.values(goals).filter(g=>g.owner===p.id&&!isTask(g)).forEach(g=>{const s=stats(g);d+=s.done;q+=s.past});
      const v=q?Math.round(d/q*100):null;
      return `<div class="hbar"><span>${esc(p.name)}</span><div class="track"><i style="width:${v||0}%;background:${p.color}"></i></div><b>${v===null?'—':v+'%'}</b></div>`}).join('')+`</div>`;
  }else $('couple').innerHTML='';
  $('gcards').innerHTML=per.length?per.map(([g,s])=>{
    const st=statusOf(s,g),tp=timePct(g);
    return `<div class="gc" style="--c:var(--${esc(g.axis)})"><div class="gi"><div class="gic">${ic(g.icon)}</div><div><h4>${esc(g.title)}</h4><small>${axis(g.axis).name} · ${fmt(g.start)} → ${fmt(g.end)}</small></div></div>
    <div class="status" style="color:${st.c}">${ic(st.i)}${st.t}</div>
    <div><div class="lbl"><span>Días cumplidos</span><span>${s.done} de ${s.total}</span></div><div class="track"><i style="width:${s.total?s.done/s.total*100:0}%;background:var(--ok)"></i><i style="width:${s.total?s.miss/s.total*100:0}%;background:var(--no)"></i></div></div>
    <div><div class="lbl"><span>Tiempo transcurrido</span><span>${tp}%</span></div><div class="track"><i style="width:${tp}%;background:var(--c)"></i></div></div>
    <div class="nums"><div><b style="color:${pctColor(s.pct)}">${s.pct===null?'—':s.pct+'%'}</b><span>cumplimiento</span></div><div><b>${s.left}</b><span>días que faltan</span></div><div><b><span style="color:var(--gold)">${ic('flame')}</span>${s.streak}</b><span>racha · mejor ${s.best}</span></div></div></div>`}).join(''):`<p class="muted">Cuando crees metas y marques días, acá vas a ver tu avance.</p>`;
  $('axbars').innerHTML=AXES.map(a=>{
    let d=0,p=0,n=0;per.forEach(([g,s])=>{if(g.axis===a.id){d+=s.done;p+=s.past;n++}});
    const v=p?Math.round(d/p*100):null;
    return `<div class="hbar" style="--c:var(--${a.id})"><span style="display:flex;gap:8px;align-items:center;color:var(--c);font-weight:600">${ic(a.icon)}<span style="color:var(--ink)">${a.name}</span></span><div class="track"><i style="width:${v||0}%;background:var(--c)"></i></div><b>${v===null?'—':v+'%'}</b></div>`}).join('');
  renderMonth(gs,tk);
  // logros: últimos 6 meses
  const n=new Date();let tr='';
  for(let i=5;i>=0;i--){const d=new Date(n.getFullYear(),n.getMonth()-i,1),ag=monthAgg(gs,tk,d.getFullYear(),d.getMonth()),md=medalOf(ag.pct);
    tr+=`<div class="tro"><div class="m" style="${md?'background:'+MEDAL[md].c:''}">${ic(md?'medal':'minus')}</div><b>${MONTHS[d.getMonth()].slice(0,3)}</b><span class="muted">${ag.pct===null?'sin datos':ag.pct+'%'+(md?' · '+MEDAL[md].n:'')}</span></div>`}
  $('trophies').innerHTML=tr;
}
function renderMonth(gs,tk){
  const y=monthD.getFullYear(),m=monthD.getMonth(),t=todayK(),last=new Date(y,m+1,0),first=new Date(y,m,1);
  $('mT').textContent='Balance de '+MONTHS[m]+' '+y;
  const ag=monthAgg(gs,tk,y,m),md=medalOf(ag.pct);
  $('medal').innerHTML=`<div class="m" style="background:${md?MEDAL[md].c:'var(--soft)'};color:${md?'#fff':'var(--mute)'}">${ic(md?'medal':'target')}</div><div><h3>${ag.pct===null?'Sin datos todavía':ag.pct+'% del mes'}</h3><span class="muted">${md?'Medalla de '+MEDAL[md].n.toLowerCase():ag.pct===null?'Marcá días para ver el balance':'Con 60% ganás bronce'}</span></div>`;
  const rows=ag.rows;
  $('mTable').innerHTML=rows.length||ag.tk.length?`<table class="mtable"><thead><tr><th>Meta</th><th class="n">Verdes</th><th class="n">Rojos</th><th class="n">Prog.</th><th class="n">%</th></tr></thead><tbody>`+
    rows.map(([g,s])=>{const mm=medalOf(s.pct);return `<tr><td><span style="color:var(--${esc(g.axis)})">${ic(g.icon)}</span> ${esc(g.title)} ${mm?`<span style="color:${MEDAL[mm].c}" title="Medalla de ${MEDAL[mm].n}">${ic('medal')}</span>`:''}</td><td class="n" style="color:var(--ok);font-weight:600">${s.done}</td><td class="n" style="color:var(--no)">${s.miss}</td><td class="n">${s.total}</td><td class="n" style="font-weight:700;color:${pctColor(s.pct)}">${s.pct===null?'—':s.pct+'%'}</td></tr>`}).join('')+
    (ag.tk.length?`<tr><td>${ic('list-todo')} Tareas del mes</td><td class="n" style="color:var(--ok);font-weight:600">${ag.tk.filter(x=>x.done).length}</td><td class="n" style="color:var(--no)">${ag.tk.filter(x=>!x.done&&x.due<t).length}</td><td class="n">${ag.tk.length}</td><td class="n"></td></tr>`:'')+
    `</tbody></table>`:`<p class="muted">No hay nada programado en ${MONTHS[m]}.</p>`;
  let cal=['Lun','Mar','Mié','Jue','Vie','Sáb','Dom'].map(x=>`<div class="h">${x}</div>`).join('');
  cal+='<div></div>'.repeat((first.getDay()+6)%7);
  for(let d=1;d<=last.getDate();d++){
    const k=key(new Date(y,m,d));let n=0,ok=0;
    gs.forEach(g=>{if(sched(g,k)){n++;if(isOk(g,k))ok++}});
    let bg='';const tl=`${d} de ${MONTHS[m]}: ${n?ok+' de '+n+' cumplidas':'sin metas'}`;
    if(n&&(k<t||(k===t&&ok)))bg=ok===n?'var(--ok)':ok>0?'var(--gold)':'var(--no)';
    cal+=`<div class="d ${bg?'has':''} ${k===t?'t':''}" style="${bg?'background:'+bg:''}" title="${tl}" aria-label="${tl}">${d}</div>`;
  }
  $('cal').innerHTML=cal;
}

/* ---------- profiles ---------- */
function showPick(){
  $('profs').innerHTML=PROFILES.map(p=>`<button class="prof" data-p="${p.id}" style="--pc:${p.color}88"><span class="pa" style="background:${p.color}">${p.icon?ic(p.icon):p.name[0]}</span>${p.name}</button>`).join('');
  $('pick').hidden=false;icons();
}
$('profs').addEventListener('click',e=>{const b=e.target.closest('[data-p]');if(!b)return;me=b.dataset.p;ls.set('metas.profile',me);$('pick').hidden=true;resetForm();render()});
$('whoBtn').addEventListener('click',showPick);

/* ---------- views ---------- */
function route(){
  const h=location.hash.slice(1);view=['semana','metas','metricas'].includes(h)?h:'semana';
  for(const v of ['semana','metas','metricas'])$('v-'+v).hidden=v!==view;
  document.querySelectorAll('nav.tabs a').forEach(a=>a.classList.toggle('on',a.dataset.v===view));
  render();
}
addEventListener('hashchange',route);
$('wkPrev').onclick=()=>{weekStart=addDays(weekStart,-7);render()};
$('wkNext').onclick=()=>{weekStart=addDays(weekStart,7);render()};
$('wkNow').onclick=()=>{weekStart=monday(new Date());render()};
$('mPrev').onclick=()=>{monthD=new Date(monthD.getFullYear(),monthD.getMonth()-1,1);render()};
$('mNext').onclick=()=>{monthD=new Date(monthD.getFullYear(),monthD.getMonth()+1,1);render()};
$('mNow').onclick=()=>{const n=new Date();monthD=new Date(n.getFullYear(),n.getMonth(),1);render()};

$('board').addEventListener('click',e=>{
  const c=e.target.closest('button.cell');if(!c||readOnly)return;
  const g=goals[c.dataset.g];if(!g)return;
  writeCheck(g,c.dataset.k,isOk(g,c.dataset.k)?null:'ok');
});
$('tasks').addEventListener('click',e=>{
  const c=e.target.closest('[data-task]');if(!c||readOnly)return;
  const g=goals[c.dataset.task];if(g)writeTask(g,!g.done);
});

/* ---------- form ---------- */
let fKind='goal',fAxis='personal',fIcon='target',fDays=[2,5],editing=null;
function drawForm(){
  document.querySelectorAll('#fKind button').forEach(b=>{b.classList.toggle('on',b.dataset.k===fKind);b.setAttribute('aria-pressed',b.dataset.k===fKind)});
  $('fGoal').hidden=fKind!=='goal';$('fTask').hidden=fKind!=='task';
  if(!editing)$('fT').textContent=fKind==='goal'?'Nueva meta':'Nueva tarea';
  $('fTitle').placeholder=fKind==='goal'?'Por ejemplo: aprender costura':'Por ejemplo: sacar turno con el dentista';
  $('fAxes').innerHTML=AXES.map(a=>`<button type="button" class="axb ${a.id===fAxis?'on':''}" style="--c:var(--${a.id})" data-a="${a.id}" aria-pressed="${a.id===fAxis}">${ic(a.icon)}<span>${a.name}</span></button>`).join('');
  $('fIcons').innerHTML=ICONS.map(n=>`<button type="button" class="icb ${n===fIcon?'on':''}" data-i="${n}" aria-label="Ícono ${n}" aria-pressed="${n===fIcon}">${ic(n)}</button>`).join('');
  $('fDays').innerHTML=ORDER.map(d=>`<button type="button" class="chip ${fDays.includes(d)?'on':''}" data-d="${d}" aria-pressed="${fDays.includes(d)}">${WD[d]}</button>`).join('');
  info();icons();
}
function info(){
  const s=$('fStart').value,e=$('fEnd').value;
  $('fInfo').textContent=fKind==='goal'&&s&&e&&e>=s&&fDays.length?`Son ${plural(stats({start:s,end:e,days:fDays,checks:{}}).total,'día','días')} programados entre el ${fmt(s)} y el ${fmt(e)}.`:'';
}
function resetForm(){
  editing=null;fKind='goal';fAxis='personal';fIcon='target';fDays=[2,5];
  const t=new Date();$('fTitle').value='';$('fStart').value=key(t);$('fEnd').value=key(addDays(addMonths(t,1),-1));$('fDue').value=key(t);
  $('fSave').querySelector('span').textContent='Crear';$('fCancel').hidden=true;$('fErr').textContent='';
  drawForm();
}
$('fKind').addEventListener('click',e=>{const b=e.target.closest('[data-k]');if(b&&!editing){fKind=b.dataset.k;drawForm()}});
$('fAxes').addEventListener('click',e=>{const b=e.target.closest('[data-a]');if(b){fAxis=b.dataset.a;drawForm()}});
$('fIcons').addEventListener('click',e=>{const b=e.target.closest('[data-i]');if(b){fIcon=b.dataset.i;drawForm()}});
$('fDays').addEventListener('click',e=>{const b=e.target.closest('[data-d]');if(!b)return;const d=+b.dataset.d;fDays=fDays.includes(d)?fDays.filter(x=>x!==d):[...fDays,d];drawForm()});
$('fPresets').addEventListener('click',e=>{const b=e.target.closest('[data-p]');if(b){fDays=b.dataset.p.split(',').map(Number);drawForm()}});
$('fQuick').addEventListener('click',e=>{const b=e.target.closest('[data-m]');if(!b)return;const s=$('fStart').value?parse($('fStart').value):new Date();$('fStart').value=key(s);$('fEnd').value=key(addDays(addMonths(s,+b.dataset.m),-1));info()});
$('fStart').addEventListener('input',info);$('fEnd').addEventListener('input',info);
$('fCancel').onclick=resetForm;
$('form').addEventListener('submit',e=>{
  e.preventDefault();
  const title=$('fTitle').value.trim(),s=$('fStart').value,en=$('fEnd').value,due=$('fDue').value;
  let err=!title?'Escribí un nombre.':readOnly?'Estás en modo solo lectura.':'';
  if(!err&&fKind==='goal')err=!s||!en?'Elegí las fechas de inicio y fin.':en<s?'La fecha de fin tiene que ser después del inicio.':!fDays.length?'Elegí al menos un día de la semana.':'';
  if(!err&&fKind==='task'&&!due)err='Elegí para qué día es la tarea.';
  $('fErr').textContent=err;if(err)return;
  const base=editing&&goals[editing]?goals[editing]:{id:'g'+Date.now().toString(36)+Math.random().toString(36).slice(2,6),owner:me,created:Date.now(),checks:{},done:false};
  const g=fKind==='goal'?{...base,kind:'goal',title,axis:fAxis,icon:fIcon,start:s,end:en,days:[...fDays]}:{...base,kind:'task',title,axis:fAxis,icon:fIcon,due};
  writeGoal(g);
  toast(editing?'Cambios guardados':fKind==='goal'?'Meta creada':'Tarea creada');
  resetForm();
});
$('glist').addEventListener('click',e=>{
  const ed=e.target.closest('[data-edit]'),dl=e.target.closest('[data-del]');
  if(ed){const g=goals[ed.dataset.edit];if(!g)return;editing=g.id;fKind=isTask(g)?'task':'goal';fAxis=g.axis;fIcon=g.icon;$('fTitle').value=g.title;
    if(isTask(g))$('fDue').value=g.due;else{fDays=[...g.days];$('fStart').value=g.start;$('fEnd').value=g.end}
    $('fT').textContent=isTask(g)?'Editar tarea':'Editar meta';$('fSave').querySelector('span').textContent='Guardar cambios';$('fCancel').hidden=false;drawForm();
    $('form').scrollIntoView({behavior:'smooth',block:'start'});$('fTitle').focus({preventScroll:true})}
  if(dl&&!readOnly){const g=goals[dl.dataset.del];if(!g)return;removeGoal(g.id);toast(`Borraste "${g.title}"`,()=>writeGoal(g))}
});

let tt;
function toast(msg,undo){
  $('toastT').textContent=msg;$('toastB').hidden=!undo;$('toast').hidden=false;
  $('toastB').onclick=()=>{undo&&undo();$('toast').hidden=true};
  clearTimeout(tt);tt=setTimeout(()=>$('toast').hidden=true,undo?7000:2500);
}

resetForm();
connect();
route();
}
