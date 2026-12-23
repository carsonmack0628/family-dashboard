// Shared Supabase data adapter. App UI never receives an administrative key.
(() => {
  const COLLECTIONS=["events","reasons","chores","shop","ideas","settings"];
  const cfg=window.FAMILY_CONFIG;
  const ACCOUNT=$("accountButton"), AUTH=$("authScreen"), FORM=$("loginForm"), DIALOG=$("accountDialog");
  let client, activeUser=null, generation=0, initialized=false, channel=null;
  let syncing=false, pendingSync=false, timer=null, pollTimer=null, realtime=false;
  let lastSync=0, previousRows="", noticeTimer=null, writeQueue=Promise.resolve();

  function showAuth(message, {login=false,retry=false,signout=false}={}) {
    AUTH.hidden=false; $("dashboard").inert=true; $("dashboard").setAttribute("aria-hidden","true");
    $("authMessage").textContent=message;
    FORM.hidden=!login; $("authRetry").hidden=!retry; $("authSignOut").hidden=!signout;
  }
  function showDashboard(){
    AUTH.hidden=true; $("dashboard").inert=false; $("dashboard").removeAttribute("aria-hidden");
  }
  function status(text,offline=false){
    $("accountStatus").textContent=text; ACCOUNT.dataset.state=offline?"offline":"online";
    ACCOUNT.title=text;
  }
  function notice(message, persistent=false){
    clearTimeout(noticeTimer);
    $("syncNotice").textContent=message; $("syncNotice").hidden=false;
    if(!persistent)noticeTimer=setTimeout(()=>$("syncNotice").hidden=true,6500);
  }
  function connected(){
    lastSync=Date.now();
    status("Synced "+new Date(lastSync).toLocaleTimeString([], {hour:"numeric",minute:"2-digit"}));
    if($("syncNotice").textContent.startsWith("Offline")||$("syncNotice").textContent.startsWith("Sync unavailable"))$("syncNotice").hidden=true;
  }
  function disconnected(){
    status("Offline / unable to sync",true);
    notice("Offline or unable to sync. Changes need an internet connection.",true);
  }
  function clearUI(){
    data=Object.fromEntries(COLLECTIONS.map(k=>[k,[]])); cancelDrag(); rIdx=null; ownC=false; wkOff=0; db=null; pgK=null;
    ACCOUNT.hidden=true; $("pg").classList.remove("open","edit"); $("wxPage").classList.remove("open"); closeEd();
    $("toast").classList.remove("show"); undoFn=null;
    document.querySelectorAll(".card.edit").forEach(c=>c.classList.remove("edit"));
    ["eTitle","eTime","rText","cText","sText","iText","pA1","pA2","pA3"].forEach(id=>{const x=$(id);if(x&&x.tagName==="INPUT")x.value=""});
    $("pgBody").innerHTML=""; $("pgAdd").innerHTML=""; $("edF").innerHTML="";
    $("syncNotice").hidden=true; if(DIALOG.open)DIALOG.close();
    renderAll();
  }
  function stop(){
    generation++; clearTimeout(timer); clearInterval(pollTimer); timer=pollTimer=null;
    if(channel&&client)client.removeChannel(channel);channel=null;realtime=false;
    activeUser=null;initialized=false;previousRows="";lastSync=0;pendingSync=false;
    clearUI();
  }
  async function membership(uid){
    const {data,error}=await client.from("family_members").select("role").eq("user_id",uid).maybeSingle();
    if(error)throw error;
    return data?.role??null;
  }
  function translate(row) {
    return {id:row.id,created:row.created,title:row.title,date:row.event_date,time:row.event_time?.slice(0,5)||"",
      text:row.text,who:row.who,done:row.done,order:row.sort_order,reasonId:row.reason_id};
  }
  function encode(obj) {
    const m={created:"created",title:"title",date:"event_date",time:"event_time",text:"text",who:"who",done:"done",order:"sort_order",reasonId:"reason_id"};
    const out={};
    for(const [key,value] of Object.entries(obj))if(m[key])out[m[key]]=key==="time"&&!value?null:value;
    return out;
  }
  async function readRows(){
    const rows=[];
    // Keep the full shared lists even beyond Supabase's usual 1,000-row response cap.
    for(let start=0;;start+=500){
      const {data,error}=await client.from("family_items").select("*").order("id").range(start,start+499);
      if(error)throw error;
      rows.push(...data);if(data.length<500)break;
    }
    return rows;
  }
  async function refresh(){
    if(!activeUser)return false;
    if(syncing){pendingSync=true;return false}
    syncing=true;
    const g=generation, uid=activeUser.id;
    try{
      const role=await membership(uid);
      if(g!==generation)return false;
      if(!role) {
        stop();showAuth("This account is not authorized for the family dashboard. Ask the project owner to add it.",{signout:true});return false;
      }
      const beforeOwner=ownC;ownC=role==="owner";
      const rows=await readRows();
      if(g!==generation)return false;
      const serialized=JSON.stringify(rows);
      if(serialized!==previousRows||beforeOwner!==ownC||!initialized){
        const next=Object.fromEntries(COLLECTIONS.map(k=>[k,[]]));
        for(const r of rows)if(next[r.kind])next[r.kind].push(translate(r));
        for(const c of COLLECTIONS)next[c].sort((a,b)=>((c==="chores"||c==="shop"||c==="ideas")?orderCompare(a,b):((a.created||0)-(b.created||0)||a.id.localeCompare(b.id))));
        data=next;previousRows=(drag||reorderBusy)?"":serialized;
        // Avoid rerendering a list while a pointer drag is in flight.
        if(!drag&&!reorderBusy)renderAll();else pendingSync=true;
        if(beforeOwner&&!ownC){closeEd();$("rH").closest(".card").classList.remove("edit");if(pgK==="reason")setAdd("reason")}
      }
      if(!initialized){initialized=true;db=adapter;showDashboard()}
      connected();return true;
    }catch(e){
      if(g!==generation)return false;
      console.warn("Dashboard sync failed",e);
      if(!initialized)showAuth("Could not connect. Check your connection and Supabase setup.",{retry:true,signout:true});
      else disconnected();
      return false;
    }finally{
      syncing=false;
      if(pendingSync&&activeUser){pendingSync=false;scheduleSync(200)}
    }
  }
  function scheduleSync(delay=200){
    clearTimeout(timer);timer=setTimeout(()=>{
      if(drag||reorderBusy){scheduleSync(300);return}
      refresh();
    },delay);
  }
  function write(build){
    const g=generation;
    const run=async()=>{
      if(!activeUser||!initialized||g!==generation)return false;
      try{
        const {data:result,error}=await build();
        if(error)throw error;
        if(!result||result.length!==1)throw new Error("The item no longer exists, or your account does not have permission.");
        if(g!==generation)return false;
        scheduleSync(0);
        return true;
      }catch(e){
        if(g!==generation)return false;
        console.warn("Write failed",e);
        notice("Could not save your change. Check your connection and permissions.");
        previousRows="";
        scheduleSync(0);return false;
      }
    };
    const result=writeQueue.then(run,run);writeQueue=result.catch(()=>{});return result;
  }
  function pathOf(path){
    const [kind,id]=path.split("/");
    if(!COLLECTIONS.includes(kind)||!id)throw new Error("Invalid dashboard item");
    return {kind,id};
  }
  const adapter={
    collection(kind){return {add(obj){
      return write(()=>client.from("family_items").insert({kind,id:crypto.randomUUID(),...encode(obj)}).select("id"));
    }}},
    doc(path){
      const {kind,id}=pathOf(path);
      return {
        update(obj){return write(()=>client.from("family_items").update(encode(obj)).eq("kind",kind).eq("id",id).select("id"))},
        delete(){return write(()=>client.from("family_items").delete().eq("kind",kind).eq("id",id).select("id"))},
        set(obj){return write(()=>client.from("family_items").upsert({id,kind,...encode(obj)},{onConflict:"id"}).select("id"))}
      };
    }
  };
  async function begin(session) {
    if(!session?.user){stop();showAuth("Sign in to see your shared dashboard.",{login:true});return}
    if(activeUser?.id===session.user.id)return;
    stop();activeUser=session.user;
    $("accountEmail").textContent=session.user.email||"Signed in";
    showAuth("Loading your dashboard…",{signout:true});
    const g=generation;
    await refresh();
    if(g!==generation||!activeUser)return;
    // Postgres Changes sends an invalidation signal; a timed read also covers
    // dropped connections, sleeping devices and any missed realtime events.
    channel=client.channel("family-items-live").on("postgres_changes",{event:"*",schema:"public",table:"family_items"},()=>scheduleSync())
      .subscribe(state=>{if(g!==generation)return;realtime=state==="SUBSCRIBED";if(realtime)scheduleSync(0)});
    pollTimer=setInterval(()=>{
      if(document.hidden||!activeUser)return;
      if(!realtime||Date.now()-lastSync>=60000)scheduleSync(0);
    },12000);
  }
  FORM.addEventListener("submit",async e=>{
    e.preventDefault();$("signIn").disabled=true;$("authMessage").textContent="Signing in…";
    try{
      const {error}=await client.auth.signInWithPassword({email:$("email").value.trim(),password:$("password").value});
      if(error)throw error;
      $("password").value="";
    }catch(e){$("authMessage").textContent="Sign-in failed. Check your email, password and internet connection."}
    finally{$("signIn").disabled=false}
  });
  async function signout(){
    stop();showAuth("Signing out…");
    try {const {error}=await client.auth.signOut({scope:"local"});if(error)throw error;showAuth("Sign in to see your shared dashboard.",{login:true})}
    catch(e){showAuth("Could not finish signing out. Reconnect and retry.",{signout:true})}
  }
  $("authSignOut").onclick=signout;$("signOut").onclick=signout;
  $("authRetry").onclick=()=>activeUser?refresh():location.reload();
  ACCOUNT.onclick=()=>DIALOG.showModal();
  $("accountClose").onclick=()=>DIALOG.close();
  $("syncNow").onclick=()=>{if(activeUser){status("Syncing…");scheduleSync(0)}};
  window.addEventListener("online",()=>{if(activeUser)scheduleSync(0);weather()});
  window.addEventListener("offline",()=>{if(initialized)disconnected()});
  document.addEventListener("visibilitychange",()=>{if(!document.hidden&&activeUser){scheduleSync(0);weather()}});

  if(!cfg||!/^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/i.test(cfg.supabaseUrl)||cfg.supabaseUrl.includes("YOUR-")||!cfg.supabaseKey||cfg.supabaseKey.startsWith("YOUR-")||cfg.supabaseKey.startsWith("sb_secret_")){
    showAuth("Setup required. Follow the README to connect your Supabase project.");return;
  }
  if(!window.supabase?.createClient){
    showAuth("Could not load the Supabase client. Connect to the internet and retry.",{retry:true});return;
  }
  try{
    client=window.supabase.createClient(cfg.supabaseUrl,cfg.supabaseKey,{
      auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:false}
    });
    client.auth.onAuthStateChange((_event,session)=>{setTimeout(()=>begin(session),0)});
  }catch(e){showAuth("Could not start the dashboard. Check config.js.",{retry:true})}
})();
