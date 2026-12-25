/* YESBOSS customer-driver private chat. Messages are persisted in Postgres and streamed through Supabase Realtime. */
let yesbossChatChannel = null;
let yesbossChatActiveThread = null;
let yesbossChatRole = null;

function yesbossChatSafe(value) {
  return typeof escapeText === "function" ? escapeText(value ?? "") : String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
}
function yesbossChatTime(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("en-AE",{timeZone:"Asia/Dubai",dateStyle:"medium",timeStyle:"short"}).format(date);
}
function yesbossChatStatus(status) {
  return ["assigned","accepted","arrived","guest_received","completed"].includes(String(status||"").toLowerCase());
}

async function yesbossChatLoadThreads(role) {
  const target = document.getElementById(role==="customer" ? "ybCustomerChatThreads" : "ybDriverChatThreads");
  if (!target || !currentUser) return;
  target.innerHTML='<p class="muted">Loading secure conversations…</p>';
  try {
    const {data,error}=await db.rpc("yesboss_my_customer_driver_chats");
    if(error) throw error;
    const rows=Array.isArray(data)?data:[];
    if(!rows.length) {
      target.innerHTML='<div class="yb-chat-empty"><strong>No driver chat available yet</strong><p>Chat appears after YESBOSS confirms your request and assigns an active driver to the journey.</p></div>';
      return;
    }
    target.innerHTML=rows.map(row=>'<button type="button" class="yb-chat-thread-card" data-yb-chat-thread="'+yesbossChatSafe(row.thread_id)+'">'+
      '<span class="yb-chat-thread-icon">✉</span><span class="yb-chat-thread-copy"><strong>'+yesbossChatSafe(row.other_party_role==="driver"?"Driver · "+row.other_party_name:"Customer · "+row.other_party_name)+'</strong>'+
      '<small>'+yesbossChatSafe(row.booking_reference||"YESBOSS Journey")+" · "+yesbossChatSafe(row.booking_date||"")+'</small>'+
      '<small>'+yesbossChatSafe(row.pickup_location||"Pickup")+" → "+yesbossChatSafe(row.dropoff_location||"Drop-off")+'</small>'+
      (row.last_message_preview?'<small class="yb-chat-preview">'+yesbossChatSafe(row.last_message_preview)+'</small>':'<small>Start a conversation about this journey</small>')+
      '</span><span class="yb-chat-thread-arrow">›</span></button>').join("");
    target.querySelectorAll("[data-yb-chat-thread]").forEach(button=>button.addEventListener("click",()=>void yesbossChatOpenThread(button.dataset.ybChatThread,role)));
  } catch(error) {
    console.error("YESBOSS chat inbox:",error);
    target.innerHTML='<p class="message">Chat could not be loaded. Please refresh or contact the YESBOSS office.</p>';
  }
}

async function yesbossChatOpenThread(threadId,role) {
  yesbossChatActiveThread=threadId;
  yesbossChatRole=role;
  const panel=document.getElementById(role==="customer"?"ybCustomerChatPanel":"ybDriverChatPanel");
  const list=document.getElementById(role==="customer"?"ybCustomerChatThreads":"ybDriverChatThreads");
  const conversation=document.getElementById(role==="customer"?"ybCustomerChatConversation":"ybDriverChatConversation");
  if(!panel||!conversation) return;
  panel.querySelector(".yb-chat-thread-list")?.setAttribute("hidden","");
  conversation.hidden=false;
  const title=conversation.querySelector("[data-yb-chat-title]");
  if(title) title.textContent="YESBOSS Journey Chat";
  const back=conversation.querySelector("[data-yb-chat-back]");
  back?.addEventListener("click",()=>{
    yesbossChatActiveThread=null;
    if(yesbossChatChannel){void db.removeChannel(yesbossChatChannel);yesbossChatChannel=null;}
    conversation.hidden=true;
    list?.removeAttribute("hidden");
  },{once:true});
  await yesbossChatLoadMessages(threadId,role);
  if(yesbossChatChannel){void db.removeChannel(yesbossChatChannel);yesbossChatChannel=null;}
  yesbossChatChannel=db.channel("yesboss-chat-"+threadId)
    .on("postgres_changes",{event:"INSERT",schema:"public",table:"customer_driver_chat_messages",filter:"thread_id=eq."+threadId},()=>void yesbossChatLoadMessages(threadId,role))
    .subscribe(status=>{
      if(status==="SUBSCRIBED") void yesbossChatLoadMessages(threadId,role);
    });
  const form=conversation.querySelector("form");
  if(form && !form.dataset.bound){
    form.dataset.bound="1";
    form.addEventListener("submit",event=>void yesbossChatSendMessage(event,role));
  }
}

async function yesbossChatLoadMessages(threadId,role) {
  const target=document.getElementById(role==="customer"?"ybCustomerChatMessages":"ybDriverChatMessages");
  if(!target||!currentUser||threadId!==yesbossChatActiveThread) return;
  const {data,error}=await db.from("customer_driver_chat_messages")
    .select("id,thread_id,sender_user_id,body,created_at")
    .eq("thread_id",threadId).order("created_at",{ascending:false}).limit(100);
  if(error){target.innerHTML='<p class="message">Messages could not be refreshed. Check your connection.</p>';return;}
  const rows=(Array.isArray(data)?data:[]).reverse();
  target.innerHTML=rows.length?rows.map(row=>{
    const own=row.sender_user_id===currentUser.id;
    return '<article class="yb-chat-message '+(own?"is-own":"")+'"><p>'+yesbossChatSafe(row.body)+'</p><time>'+yesbossChatSafe(yesbossChatTime(row.created_at))+'</time></article>';
  }).join(""):'<div class="yb-chat-empty"><strong>Start the conversation</strong><p>Send a message about pickup details, your journey or any update.</p></div>';
  target.scrollTop=target.scrollHeight;
}

async function yesbossChatSendMessage(event,role) {
  event.preventDefault();
  const form=event.currentTarget;
  const input=form.querySelector("textarea");
  const button=form.querySelector("button[type=submit]");
  const body=String(input?.value||"").trim();
  if(!body||!yesbossChatActiveThread||!currentUser) return;
  if(body.length>2000){input.setCustomValidity("Messages must be 2,000 characters or fewer.");input.reportValidity();return;}
  input.setCustomValidity("");
  if(button) button.disabled=true;
  try{
    const {error}=await db.from("customer_driver_chat_messages").insert({thread_id:yesbossChatActiveThread,sender_user_id:currentUser.id,body});
    if(error) throw error;
    input.value="";
    await yesbossChatLoadMessages(yesbossChatActiveThread,role);
  }catch(error){
    console.error("YESBOSS chat send:",error);
    const status=form.querySelector("[role=status]");
    if(status) status.textContent="Message not sent. Please try again.";
  }finally{if(button)button.disabled=false;}
}

function yesbossInstallCustomerChatUI() {
  if(String(currentProfile?.role||"")!=="customer"||document.getElementById("ybCustomerChatPanel")) return;
  const hub=document.getElementById("customerCategoryHub");
  const grid=hub?.querySelector(".yb-customer-service-grid");
  if(!hub||!grid) return;
  const tile=document.createElement("button");
  tile.type="button";tile.className="yb-customer-service-card";tile.dataset.categoryArt="chat";
  tile.innerHTML='<span class="yb-customer-service-icon">✉</span><strong>Driver Chat</strong><small>Message your assigned chauffeur</small><span class="yb-card-open">OPEN CHAT ↗</span>';
  grid.appendChild(tile);
  const panel=document.createElement("section");
  panel.id="ybCustomerChatPanel";panel.className="yb-customer-account-panel yb-customer-chat-panel";panel.hidden=true;
  panel.innerHTML='<div class="yb-customer-heading"><div><p class="yb-customer-eyebrow">PRIVATE JOURNEY MESSAGING</p><h3>Customer–Driver Chat</h3></div><button type="button" class="secondary" id="ybCustomerChatRefresh">REFRESH</button></div><p class="muted">Chat privately with the driver assigned to your confirmed YESBOSS journey. Messages are visible only to the customer and currently assigned driver.</p><div class="yb-chat-thread-list" id="ybCustomerChatThreads"></div><div class="yb-chat-conversation" id="ybCustomerChatConversation" hidden><div class="yb-chat-conversation-head"><button type="button" class="secondary" data-yb-chat-back>← CONVERSATIONS</button><strong data-yb-chat-title>Journey Chat</strong></div><div class="yb-chat-messages" id="ybCustomerChatMessages" aria-live="polite"></div><form class="yb-chat-compose"><textarea rows="2" maxlength="2000" required placeholder="Write a message…"></textarea><button type="submit">SEND MESSAGE</button><p class="message" role="status"></p></form></div><button type="button" class="secondary yb-chat-back-home" id="ybCustomerChatHome">BACK TO CATEGORIES</button>';
  hub.appendChild(panel);
  const toggle=async()=>{
    document.getElementById("customerRideSection")?.setAttribute("hidden","");
    document.getElementById("customerRequestsSection")?.setAttribute("hidden","");
    hub.querySelectorAll(".yb-customer-profile,.yb-customer-account-panel").forEach(node=>{if(node!==panel)node.hidden=true;});
    grid.hidden=true;panel.hidden=false;
    await yesbossChatLoadThreads("customer");
    panel.scrollIntoView({behavior:"smooth",block:"start"});
  };
  tile.addEventListener("click",()=>void toggle());
  document.getElementById("ybCustomerChatRefresh")?.addEventListener("click",()=>void yesbossChatLoadThreads("customer"));
  document.getElementById("ybCustomerChatHome")?.addEventListener("click",()=>{
    if(yesbossChatChannel){void db.removeChannel(yesbossChatChannel);yesbossChatChannel=null;}
    yesbossChatActiveThread=null;document.getElementById("ybCustomerChatConversation").hidden=true;document.getElementById("ybCustomerChatThreads")?.removeAttribute("hidden");panel.hidden=true;grid.hidden=false;hub.scrollIntoView({behavior:"smooth",block:"start"});
  });
}

function yesbossInstallDriverChatUI() {
  if(String(currentProfile?.role||"")!=="driver"||document.getElementById("ybDriverChatPanel")) return;
  const hub=document.getElementById("driverCategoryHub");
  const grid=hub?.querySelector(".yb-category-grid");
  if(!hub||!grid) return;
  const tile=document.createElement("button");
  tile.type="button";tile.className="yb-category-tile";tile.dataset.categoryArt="chat";
  tile.innerHTML='<span class="yb-category-icon">✉</span><span class="yb-category-title">Customer Chat</span><span class="yb-category-subtitle">Message customers on your assigned journeys.</span><span class="yb-category-open">OPEN CHAT →</span>';
  grid.appendChild(tile);
  const panel=document.createElement("section");
  panel.id="ybDriverChatPanel";panel.className="card yb-driver-chat-panel";panel.hidden=true;
  panel.innerHTML='<div class="topline"><div><p class="eyebrow">PRIVATE JOURNEY MESSAGING</p><h3>Customer Chat</h3></div><button type="button" class="secondary" id="ybDriverChatRefresh">REFRESH</button></div><p class="muted">Message only customers linked to your currently assigned YESBOSS journeys.</p><div class="yb-chat-thread-list" id="ybDriverChatThreads"></div><div class="yb-chat-conversation" id="ybDriverChatConversation" hidden><div class="yb-chat-conversation-head"><button type="button" class="secondary" data-yb-chat-back>← CONVERSATIONS</button><strong data-yb-chat-title>Journey Chat</strong></div><div class="yb-chat-messages" id="ybDriverChatMessages" aria-live="polite"></div><form class="yb-chat-compose"><textarea rows="2" maxlength="2000" required placeholder="Write a message…"></textarea><button type="submit">SEND MESSAGE</button><p class="message" role="status"></p></form></div><button type="button" class="secondary yb-chat-back-home" id="ybDriverChatHome">BACK TO DASHBOARD</button>';
  hub.insertAdjacentElement("afterend",panel);
  const open=async()=>{
    document.getElementById("driverTripsSection")?.setAttribute("hidden","");
    document.getElementById("driverToolsSection")?.setAttribute("hidden","");
    panel.hidden=false;await yesbossChatLoadThreads("driver");
    panel.scrollIntoView({behavior:"smooth",block:"start"});
  };
  tile.addEventListener("click",()=>void open());
  document.getElementById("ybDriverChatRefresh")?.addEventListener("click",()=>void yesbossChatLoadThreads("driver"));
  document.getElementById("ybDriverChatHome")?.addEventListener("click",()=>{
    if(yesbossChatChannel){void db.removeChannel(yesbossChatChannel);yesbossChatChannel=null;}
    yesbossChatActiveThread=null;document.getElementById("ybDriverChatConversation").hidden=true;document.getElementById("ybDriverChatThreads")?.removeAttribute("hidden");panel.hidden=true;hub.scrollIntoView({behavior:"smooth",block:"start"});
  });
}

if(typeof window!=="undefined"){
  if(typeof window.showCustomerDashboard==="function"){
    const original=window.showCustomerDashboard;
    window.showCustomerDashboard=async function(profile){await original.call(this,profile);yesbossInstallCustomerChatUI();};
  }
  if(typeof window.showDriverDashboard==="function"){
    const original=window.showDriverDashboard;
    window.showDriverDashboard=async function(profile){await original.call(this,profile);yesbossInstallDriverChatUI();};
  }
}
