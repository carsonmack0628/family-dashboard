
const $=id=>document.getElementById(id);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const iso=d=>d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");
let db=null,data={events:[],reasons:[],chores:[],shop:[],ideas:[],settings:[]},rIdx=null;var pgK=null,wkOff=0;

// Display large clock digits with a compact AM/PM suffix when the locale uses one.
const clockFormatter=new Intl.DateTimeFormat([], {hour:"numeric",minute:"2-digit"});
function clockTimeHTML(n){
  return clockFormatter.formatToParts(n).map(p=>p.type==="dayPeriod"?'<span class="clock-period">'+esc(p.value)+'</span>':esc(p.value)).join("");
}
// Prefer the larger size, scaling down only if a long time would clip.
function fitClock(){
  const el=$("time");
  el.style.fontSize="";
  if(el.clientWidth>0&&el.scrollWidth>el.clientWidth){
    const size=parseFloat(getComputedStyle(el).fontSize);
    if(Number.isFinite(size))el.style.fontSize=(size*el.clientWidth/el.scrollWidth*.98)+"px";
  }
}
let renderedDay=null;
function tick(){const n=new Date();$("date").textContent=n.toLocaleDateString([], {weekday:"long",month:"short",day:"numeric"});$("time").innerHTML=clockTimeHTML(n);fitClock();if(renderedDay!==iso(n)){renderedDay=iso(n);rIdx=null;renderAll()}else if(pgK==="clock")drawPage()}


function fmtTime(t){if(!t)return"All day";const[h,m]=t.split(":").map(Number);return new Date(2000,0,1,h,m).toLocaleTimeString([], {hour:"numeric",minute:"2-digit"})}

function renderWeekGrid(){
  const now=new Date(),st=new Date(now.getFullYear(),now.getMonth(),now.getDate()-now.getDay()+7*wkOff),today=iso(now);
  let any=false,h='<div class="wk">';
  for(let i=0;i<7;i++){
    const d=new Date(st);d.setDate(st.getDate()+i);const k=iso(d);
    const evs=data.events.filter(e=>e.date===k).sort((a,b)=>(a.time||"").localeCompare(b.time||""));
    if(evs.length)any=true;
    h+='<div class="wc'+(evs.length?"":" empty")+(k===today?" today":"")+'"><div class="wch"><span class="wdw">'+d.toLocaleDateString([], {weekday:"short"})+'</span><span class="wdn">'+d.getDate()+'</span></div><div class="wcb">'+evs.map(e=>'<div class="wev'+(e.done?" done":"")+'" data-edit="events/'+e.id+'"><b>'+(e.time?fmtTime(e.time):"All day")+'</b><span>'+esc(e.title)+'</span><button class="x" data-del="events/'+e.id+'">×</button></div>').join("")+'</div></div>';
  }
  $("events").innerHTML=h+'</div>'+(any?"":'<div class="mut wkNone">'+(wkOff===0?"No events this week yet.":"No events scheduled.")+'</div>');
  const hh=document.querySelector(".grid>.card:first-child h2");
  if(hh){const e2=new Date(st);e2.setDate(st.getDate()+6);hh.textContent=wkOff===0?"This Week":wkOff===1?"Next Week":wkOff===-1?"Last Week":st.toLocaleDateString([], {month:"short",day:"numeric"})+" \u2013 "+e2.toLocaleDateString([], {month:"short",day:"numeric"})}
}
function renderEvents(){return renderWeekGrid()}
function calendarDefaultDate(){
  const now=new Date();
  return iso(new Date(now.getFullYear(),now.getMonth(),wkOff===0?now.getDate():now.getDate()-now.getDay()+7*wkOff));
}
function setCalendarWeek(offset){
  wkOff=offset;
  $("eDate").value=calendarDefaultDate();
  if(pgK==="events"){
    const field=$("pA1");if(field)field.value=calendarDefaultDate();
    drawPage();
  }
  renderEvents();
}
/* Horizontal calendar swipe. Keep vertical scrolling and ordinary taps intact. */
const calendarCard=$("calendarCard")||document.querySelector(".grid>.card:first-child");
let calendarGesture=null,calendarClickBlock=0;
function calendarSwipeAxis(g,x,y){
  const dx=x-g.x,dy=y-g.y;
  if(g.axis)return g.axis;
  if(Math.abs(dx)>12&&Math.abs(dx)>Math.abs(dy)*1.3)return "x";
  if(Math.abs(dy)>12&&Math.abs(dy)>Math.abs(dx)*1.3)return "y";
  return null;
}
calendarCard.addEventListener("pointerdown",e=>{
  if(e.isPrimary===false){
    calendarGesture=null;return;
  }
  calendarClickBlock=0;
  if(!db||e.button!==0||e.target.closest("button,input,select,textarea,.add")){calendarGesture=null;return}
  calendarGesture={id:e.pointerId,x:e.clientX,y:e.clientY,axis:null};
});
document.addEventListener("pointermove",e=>{
  const g=calendarGesture;
  if(!g||e.pointerId!==g.id)return;
  const axis=calendarSwipeAxis(g,e.clientX,e.clientY);
  if(axis==="x"&&g.axis!==axis){
    try{calendarCard.setPointerCapture(e.pointerId)}catch(x){}
  }
  g.axis=axis;
  if(axis==="x"&&e.cancelable)e.preventDefault();
},{passive:false});
function finishCalendarSwipe(e){
  const g=calendarGesture;
  if(!g||g.id!==e.pointerId)return;
  calendarGesture=null;
  if(e.type==="pointercancel"||!db)return;
  const dx=e.clientX-g.x,dy=e.clientY-g.y;
  const axis=calendarSwipeAxis(g,e.clientX,e.clientY);
  if(axis!=="x")return;
  calendarClickBlock=Date.now()+650;
  if(e.cancelable)e.preventDefault();
  if(Math.abs(dx)>=45&&Math.abs(dx)>Math.abs(dy)*1.15)setCalendarWeek(wkOff+(dx<0?1:-1));
}
document.addEventListener("pointerup",finishCalendarSwipe);
document.addEventListener("pointercancel",finishCalendarSwipe);

function renderList(id,coll,fn){
  $(id).innerHTML=data[coll].map(fn).join("")||'<li class="mut">Nothing here yet</li>';
}
function renderChores(){renderList("chores","chores",c=>'<li data-list="chores" data-id="'+c.id+'" class="'+(c.done?"done":"")+'"><input type="checkbox" data-tog="chores/'+c.id+'" '+(c.done?"checked":"")+'><span class="t" data-edit="chores/'+c.id+'">'+esc(c.text)+'</span><span class="who">'+esc(c.who||"Anyone")+'</span>'+dragHandle(c.text)+'<button class="x" data-del="chores/'+c.id+'">×</button></li>')}
// To-Do and Shopping share one tile; Activity Ideas have their own tile.
let activeList="chores";
try{
  if(localStorage.getItem("family-dashboard-todo-shopping-tab")==="shop")activeList="shop";
}catch(e){}
function isSimpleList(k){return k==="shop"||k==="ideas"}
function listPlaceholder(k){return k==="ideas"?"Add activity":"Add item"}
function renderSimpleList(k){
  renderList(k,k,c=>'<li data-list="'+k+'" data-id="'+c.id+'" class="'+(c.done?"done":"")+'"><input type="checkbox" data-tog="'+k+'/'+c.id+'" '+(c.done?"checked":"")+'><span class="t" data-edit="'+k+'/'+c.id+'">'+esc(c.text)+'</span>'+dragHandle(c.text)+'<button class="x" data-del="'+k+'/'+c.id+'">×</button></li>')
}
function setListTab(kind){
  if(kind!=="chores"&&kind!=="shop")return;
  if(kind!==activeList&&drag)cancelDrag();
  activeList=kind;
  $("choresTab").setAttribute("aria-pressed",String(kind==="chores"));
  $("shopTab").setAttribute("aria-pressed",String(kind==="shop"));
  $("choresPanel").hidden=kind!=="chores";
  $("shopPanel").hidden=kind!=="shop";
  try{localStorage.setItem("family-dashboard-todo-shopping-tab",kind)}catch(e){}
}
let listTapKind=null,listTapAt=0,listEditTimer=null;
function onListTabClick(kind){
  const now=Date.now();
  const wasActive=activeList===kind;
  setListTab(kind);
  // Preserve the original double-tap-to-edit behavior on the selected tab.
  if(wasActive&&listTapKind===kind&&now-listTapAt<600){
    listTapAt=0;
    const card=$("listCard");card.classList.toggle("edit");
    clearTimeout(listEditTimer);
    if(card.classList.contains("edit"))listEditTimer=setTimeout(()=>card.classList.remove("edit"),120000);
  }else{listTapKind=kind;listTapAt=now}
}
$("shopTab").onclick=()=>onListTabClick("shop");
$("choresTab").onclick=()=>onListTabClick("chores");
function shown(){const r=data.reasons,s=data.settings.find(x=>x.id==="home"),p=s&&r.find(x=>x.id===s.reasonId);return p||r[rIdx]}
function renderReason(){
  const r=data.reasons;if(!r.length){$("reason").textContent="Add your first reason below ♥";return}
  if(rIdx===null||rIdx>=r.length){const d=new Date();rIdx=(d.getFullYear()*366+d.getMonth()*31+d.getDate())%r.length}
  $("reason").textContent=shown().text;
}
function renderAll(){renderEvents();renderChores();renderSimpleList("shop");renderSimpleList("ideas");renderReason();if(pgK)drawPage()}

// database.js supplies the shared, authenticated database adapter.
function add(coll,obj){if(!db)return Promise.resolve(false);return db.collection(coll).add({...obj,created:Date.now()})}
document.addEventListener("click",e=>{
  const t=e.target;if(!db)return;
  if(t.dataset.del){delItem(t.dataset.del)}
});
document.addEventListener("change",e=>{
  const t=e.target;if(t.dataset&&t.dataset.tog&&db){db.doc(t.dataset.tog).update({done:t.checked})}
});
/* Secret: tap a tile's title twice to show or hide its add controls (reason tile: owner only) */
document.querySelectorAll(".card h2").forEach(h=>{
  let taps=0,tm=null,off=null;
  h.addEventListener("click",async()=>{
    taps++;clearTimeout(tm);tm=setTimeout(()=>taps=0,600);
    if(taps<2)return;taps=0;
    const card=h.closest(".card");
    if(h.id==="rH"&&!card.classList.contains("edit")){
      const own=await isOwner();
      if(!own)return;
    }
    card.classList.toggle("edit");
    clearTimeout(off);if(card.classList.contains("edit"))off=setTimeout(()=>card.classList.remove("edit"),120000);
  });
});
$("eDate").value=iso(new Date());
$("eAdd").onclick=async()=>{const title=$("eTitle").value.trim(),date=$("eDate").value;if(!title||!date)return;if(!await add("events",{title,date,time:$("eTime").value||""}))return;$("eTitle").value="";$("eTime").value=""};
$("rAdd").onclick=async()=>{const text=$("rText").value.trim();if(!text)return;if(!await add("reasons",{text}))return;$("rText").value=""};
$("rNext").onclick=()=>{if(data.reasons.length){rIdx=Math.floor(Math.random()*data.reasons.length);renderReason()}};
$("cAdd").onclick=async()=>{const text=$("cText").value.trim();if(!text)return;if(!await add("chores",{text,who:$("cWho").value,done:false}))return;$("cText").value=""};
$("cReset").onclick=()=>{data.chores.filter(c=>c.done).forEach(c=>db.doc("chores/"+c.id).update({done:false}))};
// Keep separate inputs and independent checked-item clearing.
for(const [kind,prefix] of [["shop","s"],["ideas","i"]]){
  $(prefix+"Add").onclick=async()=>{
    const field=$(prefix+"Text"),raw=field.value,text=raw.trim();
    if(text&&await add(kind,{text,done:false})&&field.value===raw)field.value="";
  };
  $(prefix+"Clear").onclick=()=>{
    if(!db)return;
    data[kind].filter(c=>c.done).forEach(c=>db.doc(kind+"/"+c.id).delete());
  };
}
["eTitle","rText","cText","sText","iText"].forEach(id=>$(id).addEventListener("keydown",e=>{if(e.key==="Enter")$({eTitle:"eAdd",rText:"rAdd",cText:"cAdd",sText:"sAdd",iText:"iAdd"}[id]).click()}));

function draw(w){
  const n=Number;
  $("wx").innerHTML='<div class="wx"><div class="big" aria-hidden="true"><span class="wx-icon">'+esc(w.emoji||"")+'</span></div><div><div class="tmp">'+esc(Math.round(n(w.temp)))+'°</div><div>'+esc(w.cond||"")+'</div><div class="mut">H '+esc(Math.round(n(w.hi)))+'° · L '+esc(Math.round(n(w.lo)))+'°</div></div></div>';
}
/* Undo toast + delete */
var toastT=null,undoFn=null;
function toast(msg,fn){undoFn=fn;$("toast").innerHTML=esc(msg)+' <button class="b" id="undoB">Undo</button>';$("toast").classList.add("show");clearTimeout(toastT);toastT=setTimeout(()=>$("toast").classList.remove("show"),6000)}
$("toast").addEventListener("click",e=>{if(e.target.id==="undoB"&&undoFn){undoFn();undoFn=null;$("toast").classList.remove("show")}});
async function delItem(path){
  if(!db)return false;const p=path.split("/"),it=(data[p[0]]||[]).find(x=>x.id===p[1]);
  if(!await db.doc(path).delete())return false;
  if(it){const o=Object.assign({},it);delete o.id;toast("Deleted",()=>db.doc(path).set(o))}
  return true;
}
/* Reorder home-page lists and the expanded To-Do List. */
var drag=null, reorderBusy=false;
const ordOf=x=>x.order==null?1e9:x.order;
const orderCompare=(a,b)=>ordOf(a)-ordOf(b)||(a.created||0)-(b.created||0)||a.id.localeCompare(b.id);
function dragHandle(text){
  return '<button type="button" class="hd" title="Drag to reorder; use up/down arrow keys" aria-label="Reorder '+esc(text)+'">≡</button>';
}
function listRows(ul){return Array.from(ul.children).filter(li=>li.dataset.id)}
function scrollParent(ul){
  for(let node=ul;node&&node!==document.body;node=node.parentElement){
    if(node.scrollHeight>node.clientHeight+2&&/(auto|scroll)/.test(getComputedStyle(node).overflowY))return node
  }
  return document.scrollingElement||ul;
}
function moveDrag(d){
  d.li.style.transform="translateY("+(d.y-d.y0+d.scroller.scrollTop-d.scroll0)+"px)";
}
function scrollDrag(){
  if(!drag)return;
  const d=drag,el=d.scroller;
  const rect=el===document.scrollingElement?{top:0,bottom:window.innerHeight}:el.getBoundingClientRect();
  const edge=32,max=el.scrollHeight-el.clientHeight;
  if(d.y<rect.top+edge&&el.scrollTop>0)el.scrollTop=Math.max(0,el.scrollTop-12);
  else if(d.y>rect.bottom-edge&&el.scrollTop<max)el.scrollTop=Math.min(max,el.scrollTop+12);
  moveDrag(d);
}
function cancelDrag(){
  if(!drag)return;
  const d=drag;drag=null;
  clearInterval(d.timer);d.li.classList.remove("drag");d.li.style.transform="";
}
document.addEventListener("pointerdown",e=>{
  const h=e.target.closest(".hd");if(!h||!db||drag||reorderBusy||e.button!==0)return;
  const li=h.closest("li"),kind=li?.dataset.list;
  if(!li||!["chores","shop","ideas"].includes(kind))return;
  const ul=li.parentNode,scroller=scrollParent(ul);
  drag={li,ul,kind,scroller,scroll0:scroller.scrollTop,y0:e.clientY,y:e.clientY,pointerId:e.pointerId};
  li.classList.add("drag");e.preventDefault();
  try{h.setPointerCapture(e.pointerId)}catch(x){}
  drag.timer=setInterval(scrollDrag,40);
});
document.addEventListener("pointermove",e=>{
  if(!drag||e.pointerId!==drag.pointerId)return;
  drag.y=e.clientY;moveDrag(drag)
});
/* Merge the visible reordered group into the shared collection's existing order.
   This keeps tasks in the other people's groups in their original relative positions. */
function mergedListOrder(kind,orderedIds){
  const all=data[kind].slice().sort(orderCompare),byId=new Set(all.map(x=>x.id));
  const visible=orderedIds.filter(id=>byId.has(id)),subset=new Set(visible);
  if(visible.length!==subset.size)return all.map(x=>x.id);
  let p=0;return all.map(x=>subset.has(x.id)?visible[p++]:x.id);
}
async function persistListOrder(kind,orderedIds){
  if(!db||reorderBusy||!["chores","shop","ideas"].includes(kind))return false;
  const all=data[kind].slice().sort(orderCompare);
  const ids=mergedListOrder(kind,orderedIds);
  if(ids.every((id,i)=>id===all[i].id))return true;
  const byId=new Map(all.map(x=>[x.id,x])),activeDb=db;
  reorderBusy=true;
  try{
    const writes=ids.map((id,i)=>({id,i,item:byId.get(id)}))
      .filter(x=>x.item&&x.item.order!==x.i)
      .map(x=>activeDb.doc(kind+"/"+x.id).update({order:x.i}));
    const results=await Promise.all(writes);
    return results.every(Boolean)
  }finally{reorderBusy=false}
}
function endDrag(e){
  if(!drag||e.pointerId!==drag.pointerId)return;
  const d=drag,kind=d.kind;
  if(e.type==="pointercancel"||!db){cancelDrag();return}
  d.y=e.clientY;moveDrag(d);
  const r=d.li.getBoundingClientRect(),mid=r.top+r.height/2;
  const others=listRows(d.ul).filter(x=>x!==d.li);
  let idx=others.length;
  for(let i=0;i<others.length;i++){const b=others[i].getBoundingClientRect();if(mid<b.top+b.height/2){idx=i;break}}
  const newIds=others.map(x=>x.dataset.id);newIds.splice(idx,0,d.li.dataset.id);
  const previousIds=listRows(d.ul).map(x=>x.dataset.id);
  cancelDrag();
  if(newIds.every((id,i)=>id===previousIds[i]))return;
  // Reposition the same DOM row immediately; waiting for sync would look jumpy.
  d.ul.insertBefore(d.li,others[idx]||null);
  persistListOrder(kind,newIds)
}
document.addEventListener("pointerup",endDrag);
document.addEventListener("pointercancel",endDrag);
// Arrow keys on the handle provide a keyboard alternative to dragging.
document.addEventListener("keydown",e=>{
  const h=e.target.closest?.(".hd");
  if(!h||!db||reorderBusy||drag||!["ArrowUp","ArrowDown"].includes(e.key))return;
  const li=h.closest("li"),kind=li?.dataset.list;
  if(!li||!["chores","shop","ideas"].includes(kind))return;
  e.preventDefault();
  const ul=li.parentNode,rows=listRows(ul),i=rows.indexOf(li),j=i+(e.key==="ArrowUp"?-1:1);
  if(j<0||j>=rows.length)return;
  const newIds=rows.map(x=>x.dataset.id);[newIds[i],newIds[j]]=[newIds[j],newIds[i]];
  ul.insertBefore(li,j<i?rows[j]:rows[j].nextSibling);
  h.focus();persistListOrder(kind,newIds)
});

/* Edit an item: tap it */
var edP=null,edArm=false;
function closeEd(){edP=null;edArm=false;$("edDel").textContent="Delete";$("ed").classList.remove("open")}
function openEd(path){
  const p=path.split("/"),c=p[0];if(c==="reasons"&&!ownC)return;const it=(data[c]||[]).find(x=>x.id===p[1]);if(!it)return;
  edP=path;edArm=false;$("edDel").textContent="Delete";let t,f;
  if(c==="events"){t="Edit Event";f='<input id="eF1" placeholder="Title" value="'+esc(it.title)+'"><input id="eF2" type="date" value="'+esc(it.date)+'"><input id="eF3" type="time" value="'+esc(it.time||"")+'"><button type="button" class="b g" id="edComplete" data-complete="'+(it.done?"false":"true")+'">'+(it.done?"Mark incomplete":"Mark complete")+'</button>'}
  else if(c==="chores"){t="Edit To-Do";const w=it.who==="Partner"?"Jamie":(it.who||"Anyone");f='<input id="eF1" value="'+esc(it.text)+'"><select id="eF2">'+["Carson","Jamie","Anyone"].map(o=>'<option'+(o===w?" selected":"")+'>'+o+'</option>').join("")+'</select>'}
  else if(isSimpleList(c)){t=c==="ideas"?"Edit Activity":"Edit Item";f='<input id="eF1" value="'+esc(it.text)+'">'}
  else{t="Edit Reason";const s=data.settings.find(x=>x.id==="home"),pn=s&&s.reasonId===it.id;f='<input id="eF1" value="'+esc(it.text)+'"><button class="b g" id="edPin">'+(pn?"Stop Showing on Home Page":"Show on Home Page")+'</button>'}
  $("edT").textContent=t;$("edF").innerHTML=f;$("ed").classList.add("open");
}
$("edSave").onclick=async()=>{
  if(!db||!edP)return;const c=edP.split("/")[0],v=i=>($("eF"+i)||{}).value||"";let o;
  if(c==="events"){if(!v(1).trim()||!v(2))return;o={title:v(1).trim(),date:v(2),time:v(3)}}
  else if(c==="chores"){if(!v(1).trim())return;o={text:v(1).trim(),who:v(2)}}
  else{if(!v(1).trim())return;o={text:v(1).trim()}}
  const path=edP;if(await db.doc(path).update(o)&&edP===path)closeEd();
};
$("edDel").onclick=async()=>{
  if(!db||!edP)return;
  if(!edArm){edArm=true;$("edDel").textContent="Tap again to delete";return}
  const path=edP;if(await delItem(path)&&edP===path)closeEd();
};
$("edCan").onclick=closeEd;
$("edF").addEventListener("click",async e=>{
  if(!db||!edP)return;
  if(e.target.id==="edComplete"&&edP.startsWith("events/")){
    const path=edP,btn=e.target,done=btn.dataset.complete==="true";
    if(btn.disabled)return;
    btn.disabled=true;
    try{if(await db.doc(path).update({done})&&edP===path)closeEd()}
    finally{btn.disabled=false}
    return;
  }
  if(e.target.id!=="edPin")return;
  const id=edP.split("/")[1],s=data.settings.find(x=>x.id==="home"),pn=s&&s.reasonId===id;
  const path=edP;if(await db.doc("settings/home").set({reasonId:pn?null:id})&&edP===path)closeEd();
});
$("ed").addEventListener("click",e=>{if(e.target.id==="ed")closeEd()});
$("edF").addEventListener("keydown",e=>{if(e.key==="Enter"&&e.target.tagName==="INPUT")$("edSave").click()});
document.addEventListener("click",e=>{
  if(Date.now()<calendarClickBlock&&calendarCard.contains(e.target)){
    calendarClickBlock=0;e.stopPropagation();e.preventDefault();return
  }
  const t=e.target.closest("[data-edit]");
  if(t&&!e.target.closest("button,input")){e.stopPropagation();openEd(t.dataset.edit)}
},true);

/* Full-page views: tap a tile */
let ownC=false;
async function isOwner(){return ownC}
const TT={events:"This Week",reason:"Reason I Like You",chores:"To-Do List",shop:"Shopping List",ideas:"Activity Ideas",clock:"Today"};
const srt=a=>a.slice().sort((x,y)=>(x.time||"").localeCompare(y.time||""));
const chips=l=>l.length?l.map(e=>'<div class="chip'+(e.done?" done":"")+'" data-edit="events/'+e.id+'"><b>'+fmtTime(e.time)+'</b> <span class="tt">'+esc(e.title)+'</span></div>').join(""):'<span class="mut">Nothing scheduled</span>';
const row=(c,k)=>'<li data-list="'+k+'" data-id="'+c.id+'" class="'+(c.done?"done":"")+'"><input type="checkbox" data-tog="'+k+'/'+c.id+'" '+(c.done?"checked":"")+'><span class="t" data-edit="'+k+'/'+c.id+'">'+esc(c.text)+'</span>'+(k==="chores"?dragHandle(c.text):"")+'<button class="x" data-del="'+k+'/'+c.id+'">×</button></li>';
async function drawPage(){
  const k=pgK;if(!k)return;let h="";
  const now=new Date(),today=iso(now);
  if(k==="events"){
    const st=new Date(now.getFullYear(),now.getMonth(),now.getDate()-now.getDay()+7*wkOff);
    const end=new Date(st);end.setDate(st.getDate()+6);
    h='<div class="week-nav"><button type="button" class="b g" id="prevWeek" aria-label="Previous week">‹</button><button type="button" class="b g" id="todayWeek">'+esc(st.toLocaleDateString([], {month:"short",day:"numeric"})+" – "+end.toLocaleDateString([], {month:"short",day:"numeric"}))+'</button><button type="button" class="b g" id="nextWeek" aria-label="Next week">›</button></div><div class="evp">';
    for(let i=0;i<7;i++){const d=new Date(st);d.setDate(st.getDate()+i);const id=iso(d);
      h+='<div class="er'+(id===today?" today":"")+'"><div class="eh"><div class="dn">'+d.toLocaleDateString([], {weekday:"long"})+'</div><div class="dt">'+d.toLocaleDateString([], {month:"short",day:"numeric"})+'</div></div><div class="eb">'+chips(srt(data.events.filter(e=>e.date===id)))+'</div></div>'}
    h+='</div>';
  }else if(k==="chores"){
    const g={Carson:[],Jamie:[],Anyone:[]};
    data.chores.forEach(c=>{const w=c.who==="Partner"?"Jamie":(g[c.who]?c.who:"Anyone");g[w].push(c)});
    h='<div class="cg">'+Object.keys(g).map(w=>{const a=g[w],n=a.filter(c=>c.done).length;
      return '<div class="cc"><div class="chh"><div class="dn">'+w+'</div><div class="dt">'+n+' of '+a.length+' done</div><div class="bar"><i style="width:'+(a.length?n/a.length*100:0)+'%"></i></div></div><ul>'+(a.map(c=>row(c,"chores")).join("")||'<li class="mut">Nothing here</li>')+'</ul></div>'}).join("")+'</div>';
  }else if(isSimpleList(k)){
    const a=data[k].filter(c=>!c.done).concat(data[k].filter(c=>c.done)),n=data[k].filter(c=>c.done).length;
    h='<div class="sp"><div class="sh"><div class="dn">'+(a.length-n)+(k==="ideas"?" to do":" to buy")+'</div><div class="dt">'+n+' checked off</div></div><ul>'+(a.map(c=>row(c,k)).join("")||'<li class="mut">Nothing here</li>')+'</ul></div>';
  }else if(k==="reason"){
    const r=data.reasons,t=r.length&&rIdx!==null&&shown()?shown().text:"Add your first reason \u2665";
    h='<div class="rp">'+esc(t)+'</div>';
    if(await isOwner()&&r.length)h+='<div class="rl"><div class="dn">All reasons</div>'+r.map(x=>'<div class="chip" data-edit="reasons/'+x.id+'">'+(((data.settings.find(s=>s.id==="home")||{}).reasonId)===x.id?"\ud83d\udccc ":"")+esc(x.text)+'</div>').join("")+'</div>';
  }else if(k==="clock"){
    h='<div class="cp"><div class="bt">'+now.toLocaleTimeString([], {hour:"numeric",minute:"2-digit"})+'</div><div class="bd">'+now.toLocaleDateString([], {weekday:"long",month:"short",day:"numeric"})+'</div><div class="rw">'+chips(srt(data.events.filter(e=>e.date===today)))+'</div></div>';
  }
  if(pgK!==k)return;
  $("pgTtl").textContent=k==="events"?(wkOff===0?"This Week":wkOff===1?"Next Week":wkOff===-1?"Last Week":"Calendar"):TT[k];$("pgBody").innerHTML=h;
}
$("pgBody").addEventListener("click",e=>{
  if(pgK!=="events")return;
  if(e.target.id==="prevWeek")setCalendarWeek(wkOff-1);
  else if(e.target.id==="nextWeek")setCalendarWeek(wkOff+1);
  else if(e.target.id==="todayWeek")setCalendarWeek(0);
});
function setAdd(k){
  let h="";
  if(k==="events")h='<input id="pA1" type="date" value="'+calendarDefaultDate()+'"><input id="pA2" type="time"><input id="pA3" placeholder="Appointment or event" style="flex:3"><button class="b" id="pAdd">Add</button>';
  else if(k==="chores")h='<input id="pA1" placeholder="New to-do" style="flex:3"><select id="pA2"><option>Carson</option><option>Jamie</option><option>Anyone</option></select><button class="b" id="pAdd">Add</button><button class="b g" id="pUnc">Uncheck all</button>';
  else if(isSimpleList(k))h='<input id="pA1" placeholder="'+listPlaceholder(k)+'" style="flex:3"><button class="b" id="pAdd">Add</button><button class="b g" id="pClr">Clear checked</button>';
  else if(k==="reason"){isOwner().then(o=>{if(o&&pgK==="reason")$("pgAdd").innerHTML='<input id="pA1" placeholder="Why I like you\u2026" style="flex:3"><button class="b" id="pAdd">Add</button>'})}
  $("pgAdd").innerHTML=h;
}
function openPg(k){pgK=k;$("accountButton").hidden=k!=="clock";$("pg").classList.remove("edit");setAdd(k);$("pg").classList.add("open");drawPage()}
$("pgBack").onclick=()=>{pgK=null;$("accountButton").hidden=true;$("pg").classList.remove("edit","open")};
$("pgAdd").addEventListener("click",async e=>{
  const t=e.target;if(!db)return;
  const v=i=>{const el=$("pA"+i);return el?el.value.trim():""};
  const startedPage=pgK;
  if(t.id==="pAdd"){
    if(pgK==="events"){if(!v(3)||!v(1))return;if(!await add("events",{title:v(3),date:v(1),time:v(2)})||pgK!==startedPage)return;$("pA3").value="";$("pA2").value=""}
    else if(pgK==="chores"){if(!v(1))return;if(!await add("chores",{text:v(1),who:$("pA2").value,done:false})||pgK!==startedPage)return;$("pA1").value=""}
    else if(isSimpleList(pgK)){if(!v(1))return;if(!await add(startedPage,{text:v(1),done:false})||pgK!==startedPage)return;$("pA1").value=""}
    else if(pgK==="reason"){if(!v(1))return;if(!await add("reasons",{text:v(1)})||pgK!==startedPage)return;$("pA1").value=""}
  }
  if(t.id==="pClr"&&isSimpleList(pgK)){const kind=pgK;data[kind].filter(c=>c.done).forEach(c=>db.doc(kind+"/"+c.id).delete())}
  if(t.id==="pUnc")data.chores.filter(c=>c.done).forEach(c=>db.doc("chores/"+c.id).update({done:false}));
});
$("pgAdd").addEventListener("keydown",e=>{if(e.key==="Enter"&&e.target.tagName==="INPUT"){const b=$("pAdd");if(b)b.click()}});
/* Secret: tap the page title twice to show or hide this page's add controls (reason page: owner only) */
let pt=0,ptm=null,poff=null;
$("pgTtl").addEventListener("click",async()=>{
  pt++;clearTimeout(ptm);ptm=setTimeout(()=>pt=0,600);if(pt<2)return;pt=0;
  const p=$("pg");
  if(pgK==="reason"&&!p.classList.contains("edit")&&!(await isOwner()))return;
  p.classList.toggle("edit");clearTimeout(poff);if(p.classList.contains("edit"))poff=setTimeout(()=>p.classList.remove("edit"),120000);
});
const PG={1:"events",3:"reason",4:"chores",5:"ideas",6:"clock"};
document.querySelector(".grid").addEventListener("click",e=>{
  if(e.target.closest("h2,button,input,select,.add,.x"))return;
  const c=e.target.closest(".card");if(!c)return;
  const i=Array.prototype.indexOf.call(c.parentNode.children,c)+1;
  if(PG[i])openPg(i===4?activeList:PG[i]);
});

/* Small full-screen button in the top-right corner of each tile (not the time) */
[["events",1],["weather",2],["reason",3],["chores",4],["ideas",5]].forEach(p=>{
  const c=document.querySelector(".grid>.card:nth-child("+p[1]+")");if(!c)return;
  const b=document.createElement("button");b.className="xp";b.setAttribute("aria-label","Open full screen");
  b.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M14 4h6v6M10 20H4v-6M20 4l-7 7M4 20l7-7"/></svg>';
  b.onclick=e=>{e.stopPropagation();if(p[0]==="weather"){$("wxPage").classList.add("open");weekly()}else openPg(p[0]==="chores"?activeList:p[0])};
  c.appendChild(b);
});

/* Weekly weather page: tap the weather tile */
function drawWeek(a){
  $("wxDays").innerHTML=a.map((d,i)=>'<div class="wd"><div class="wh"><div class="dn">'+(i===0?"Today":esc(d.d||""))+'</div><div class="dt">'+esc(d.date||"")+'</div></div><div class="em">'+esc(d.emoji||"")+'</div><div class="tp"><div class="hl">'+esc(Math.round(Number(d.hi)))+'°</div><div class="lo">'+esc(Math.round(Number(d.lo)))+'°</div></div><div class="ft"><div class="cd">'+esc(d.cond||"")+'</div><div class="rn">'+(d.rain!=null&&d.rain!==""?'💧 '+esc(Math.round(Number(d.rain)))+'%':"")+'</div></div></div>').join("");
}
$("wxCard").addEventListener("click",e=>{if(e.target.closest("h2,button"))return;$("wxPage").classList.add("open");weekly()});
$("wxBack").onclick=()=>$("wxPage").classList.remove("open");

setListTab(activeList);
tick();setInterval(tick,30000);
if(typeof ResizeObserver==="function"){
  const clockObserver=new ResizeObserver(fitClock);
  clockObserver.observe($("clockCard"));
}else window.addEventListener("resize",fitClock);
weather();setInterval(weather,30*60*1000);
if ("serviceWorker" in navigator && location.protocol !== "file:") {
  navigator.serviceWorker.register("./sw.js").catch(e=>console.warn("PWA registration unavailable",e));
}

