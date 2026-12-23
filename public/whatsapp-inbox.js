/* YESBOSS WhatsApp Inbox — authenticated Office / Admin / Manager message queue. */
(() => {
  "use strict";

  const esc = value => typeof escapeText === "function"
    ? escapeText(String(value ?? ""))
    : String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const allowedRoles = new Set(["admin","manager","staff"]);
  let loadVersion = 0;
  const updatingMessageIds = new Set();
  let filter = "pending";

  function canUseInbox() {
    return !!currentUser && !!currentProfile && currentProfile.is_active !== false &&
      allowedRoles.has(String(currentProfile.role || "").toLowerCase());
  }

  function install() {
    const importCard = document.getElementById("bulkBookingImport");
    if (!importCard || document.getElementById("ybWhatsAppInbox")) return false;
    const card = document.createElement("section");
    card.className = "card yb-wa-inbox";
    card.id = "ybWhatsAppInbox";
    card.innerHTML = `
      <div class="topline yb-wa-head">
        <div><p class="eyebrow">YESBOSS MESSAGE OPERATIONS</p><h3>WhatsApp Inbox</h3>
          <p class="muted">Incoming WhatsApp messages received through the verified company webhook.</p></div>
        <button type="button" class="secondary" id="ybWaRefresh">↻ REFRESH</button>
      </div>
      <div class="yb-wa-toolbar">
        <label for="ybWaFilter">MESSAGE STATUS</label>
        <select id="ybWaFilter">
          <option value="pending">Pending review</option>
          <option value="reviewed">Reviewed</option>
          <option value="converted">Converted</option>
          <option value="ignored">Ignored</option>
          <option value="failed">Failed</option>
          <option value="all">All messages</option>
        </select>
        <span id="ybWaCount" class="yb-wa-count">—</span>
      </div>
      <div id="ybWaRows" class="yb-wa-rows" aria-live="polite"><p class="muted">Loading WhatsApp messages…</p></div>
      <p id="ybWaMessage" class="message" role="status">Inbox is ready.</p>
    `;
    importCard.insertAdjacentElement("afterend", card);
    document.getElementById("ybWaRefresh").addEventListener("click", load);
    document.getElementById("ybWaRows").addEventListener("click", event => {
      const useButton = event.target.closest("[data-wa-use]");
      if (useButton) { useMessage(useButton.dataset.waUse); return; }
      const statusButton = event.target.closest("[data-wa-status]");
      if (statusButton) setStatus(statusButton.dataset.waId, statusButton.dataset.waStatus, statusButton);
    });
    document.getElementById("ybWaFilter").addEventListener("change", event => {
      filter = event.target.value;
      load();
    });
    if (canUseInbox()) load();
    else card.hidden = true;
    return true;
  }

  async function load() {
    if (!canUseInbox()) return;
    const requestVersion = ++loadVersion;
    const target = document.getElementById("ybWaRows");
    const message = document.getElementById("ybWaMessage");
    const count = document.getElementById("ybWaCount");
    if (!target) return;
    target.innerHTML = '<p class="muted">Loading secure inbox…</p>';
    if (message) message.textContent = "Refreshing inbox…";
    try {
      let query = db.from("whatsapp_inbox")
        .select("id, from_phone, contact_name, message_type, message_text, processing_status, received_at, booking_id")
        .order("received_at", { ascending: false })
        .limit(100);
      if (filter !== "all") query = query.eq("processing_status", filter);
      const { data, error } = await query;
      if (error) throw error;
      if (requestVersion !== loadVersion || !target.isConnected) return;
      const rows = data || [];
      if (count) count.textContent = rows.length + (rows.length === 1 ? " MESSAGE" : " MESSAGES");
      if (!rows.length) {
        target.innerHTML = '<div class="yb-wa-empty"><span>✦</span><h4>No messages in this view</h4><p>New webhook messages will appear here when customers contact the company WhatsApp number.</p></div>';
        if (message) message.textContent = "Inbox refreshed · no matching messages.";
        return;
      }
      target.innerHTML = rows.map(row => {
        const status = String(row.processing_status || "pending").toLowerCase();
        const date = row.received_at ? new Date(row.received_at).toLocaleString("en-AE", {timeZone:"Asia/Dubai"}) : "Time unavailable";
        const text = String(row.message_text || "");
        const staffOnly = String(currentProfile?.role || "").toLowerCase() === "staff";
        const actions = status === "converted"
          ? '<span class="yb-wa-linked">BOOKING LINKED</span>'
          : '<div class="yb-wa-actions">' +
            (!staffOnly && text ? '<button type="button" class="secondary" data-wa-use="' + esc(row.id) + '">ADD TO BULK IMPORT</button>' : '') +
            (status !== "reviewed" ? '<button type="button" class="secondary" data-wa-id="' + esc(row.id) + '" data-wa-status="reviewed">MARK REVIEWED</button>' : '') +
            (status !== "ignored" ? '<button type="button" class="quiet" data-wa-id="' + esc(row.id) + '" data-wa-status="ignored">IGNORE</button>' : '') +
            (status === "ignored" ? '<button type="button" class="secondary" data-wa-id="' + esc(row.id) + '" data-wa-status="pending">RESTORE</button>' : '') +
            '</div>';
        return '<article class="yb-wa-message" data-id="' + esc(row.id) + '" data-status="' + esc(status) + '">' +
          '<div class="yb-wa-message-head"><div><strong>' + esc(row.contact_name || "WhatsApp contact") + '</strong><span>' + esc(row.from_phone) + '</span></div>' +
          '<span class="yb-wa-status yb-wa-status-' + esc(status) + '">' + esc(status.replaceAll("_"," ").toUpperCase()) + '</span></div>' +
          '<div class="yb-wa-meta">' + esc(String(row.message_type || "message").toUpperCase()) + ' · ' + esc(date) + '</div>' +
          (text ? '<p class="yb-wa-text">' + esc(text) + '</p>' : '<p class="yb-wa-attachment">Media message received · no text caption was provided.</p>') +
          (row.booking_id ? '<p class="yb-wa-linked">Linked booking: ' + esc(row.booking_id) + '</p>' : '') +
          actions + '</article>';
      }).join("");
      if (message) message.textContent = "Inbox refreshed · newest 100 messages shown.";
    } catch (error) {
      if (requestVersion !== loadVersion || !target.isConnected) return;
      console.error("YESBOSS WhatsApp inbox:", error);
      target.innerHTML = '<div class="yb-wa-error">WhatsApp messages could not be loaded. Check your Office access and connection.</div>';
      if (message) message.textContent = "Inbox error: " + (error?.message || "Unknown error");
    }
  }

  async function setStatus(id, status, button) {
    const key = String(id || "");
    if (!canUseInbox() || !key || !["pending","reviewed","ignored"].includes(status) || updatingMessageIds.has(key)) return;
    updatingMessageIds.add(key);
    if (button) { button.disabled = true; button.setAttribute("aria-busy", "true"); }
    const message = document.getElementById("ybWaMessage");
    if (message) message.textContent = "Updating message…";
    try {
      const { error } = await db.from("whatsapp_inbox")
        .update({ processing_status: status, processed_at: status === "pending" ? null : new Date().toISOString() })
        .eq("id", id);
      if (error) throw error;
      if (message) message.textContent = "Message status updated.";
      await load();
    } catch (error) {
      console.error("YESBOSS WhatsApp status update:", error);
      if (message) message.textContent = "Could not update this message: " + (error?.message || "Unknown error");
    } finally {
      updatingMessageIds.delete(key);
      if (button?.isConnected) { button.disabled = false; button.removeAttribute("aria-busy"); }
    }
  }

  function useMessage(id) {
    if (!canUseInbox()) return;
    const row = [...document.querySelectorAll("#ybWhatsAppInbox .yb-wa-message")].find(item => item.dataset.id === String(id));
    const target = document.getElementById("bulkBookingText");
    const source = row?.querySelector(".yb-wa-text")?.textContent || "";
    if (!target || !source.trim()) return;
    target.value = target.value.trim() ? target.value.trim() + "\n\n" + source.trim() : source.trim();
    target.dispatchEvent(new Event("input", {bubbles:true}));
    document.getElementById("bulkBookingImport")?.scrollIntoView({behavior:"smooth",block:"start"});
    target.focus();
    // Transfer is a review action, not proof that a booking was created.
    // Keep the inbox status honest; only a verified booking link may be marked converted.
    void setStatus(id, "reviewed", null);
    const message = document.getElementById("ybWaMessage");
    if (message) message.textContent = "Message added to the bulk import editor. It is marked reviewed; check the preview and explicitly import the booking.";
  }


  function boot() {
    if (install()) return;
    const observer = new MutationObserver(() => { if (install()) observer.disconnect(); });
    observer.observe(document.body, {childList:true,subtree:true});
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot, {once:true});
  else boot();
})();
