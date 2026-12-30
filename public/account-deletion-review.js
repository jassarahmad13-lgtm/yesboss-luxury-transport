/* YESBOSS Office customer-account deletion request review queue.
 * This records the Office review only; it never deletes Auth users or business records.
 */
(() => {
  const esc = value => String(value ?? "").replace(/[&<>"']/g, c => ({
    "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"
  }[c]));
  const allowed = new Set(["pending","under_review","approved","rejected"]);
  let loading = false;

  async function loadQueue(host) {
    if (loading) return;
    loading = true;
    const status = host.querySelector("#ybDeletionQueueStatus");
    const rows = host.querySelector("#ybDeletionQueueRows");
    if (status) status.textContent = "Loading deletion requests…";
    try {
      const { data, error } = await db.from("customer_account_deletion_requests")
        .select("id,user_id,email_snapshot,status,requested_at,reviewed_at,completed_at,office_notes")
        .order("requested_at", { ascending: false }).limit(200);
      if (error) throw error;
      rows.innerHTML = (data || []).length ? data.map(item => {
        const stamp = item.requested_at ? new Date(item.requested_at).toLocaleString() : "—";
        return '<tr data-request-id="' + esc(item.id) + '">' +
          '<td>' + esc(item.email_snapshot || "Email unavailable") + '<br><small>' + esc(item.user_id || "") + '</small></td>' +
          '<td>' + esc(item.status) + '</td><td>' + esc(stamp) + '</td>' +
          '<td><select class="yb-deletion-status" aria-label="Review status">' +
          [...allowed].map(value => '<option value="' + value + '"' + (value === item.status ? " selected" : "") + '>' + value.replace("_"," ") + '</option>').join("") +
          '</select><textarea class="yb-deletion-notes" rows="2" maxlength="2000" placeholder="Office review notes">' + esc(item.office_notes || "") + '</textarea>' +
          '<button type="button" class="secondary yb-deletion-save">SAVE REVIEW</button>' +
          (item.status === "approved" ? '<button type="button" class="yb-deletion-execute">EXECUTE DELETION</button>' : '') +
          '</td></tr>';
      }).join("") : '<tr><td colspan="4">No account deletion requests.</td></tr>';
      if (status) status.textContent = (data || []).length + " request(s) loaded. Approved requests can be executed here; the server finalizes completion.";
    } catch (error) {
      if (status) status.textContent = "Could not load requests: " + (error?.message || String(error));
      rows.innerHTML = '<tr><td colspan="4">Request queue unavailable.</td></tr>';
    } finally {
      loading = false;
    }
  }

  function install() {
    const account = window.YESBOSSGetAccount?.();
    const role = String(account?.profile?.role || "").toLowerCase();
    if (!["admin","manager"].includes(role)) return;
    const dashboard = document.getElementById("businessReports");
    if (!dashboard || document.getElementById("ybDeletionQueue")) return;
    const card = document.createElement("section");
    card.className = "card yb-dashboard-section";
    card.id = "ybDeletionQueue";
    card.innerHTML = '<div class="topline"><h3>Customer Account Deletion Requests</h3><button type="button" class="secondary" id="ybDeletionQueueRefresh">REFRESH QUEUE</button></div>' +
      '<p class="muted">Admin/Manager review only. Approve a request, then execute deletion using the protected server-side workflow. Required invoice and financial records are retained; active bookings must be completed or cancelled first.</p>' +
      '<p class="message" id="ybDeletionQueueStatus">Preparing queue…</p>' +
      '<div class="table-wrap"><table><thead><tr><th>Customer account</th><th>Status</th><th>Requested</th><th>Office review</th></tr></thead><tbody id="ybDeletionQueueRows"><tr><td colspan="4">Loading…</td></tr></tbody></table></div>';
    dashboard.insertAdjacentElement("afterend", card);
    card.querySelector("#ybDeletionQueueRefresh").addEventListener("click", () => loadQueue(card));
    card.querySelector("#ybDeletionQueueRows").addEventListener("click", async event => {
      const executeButton = event.target.closest(".yb-deletion-execute");
      if (executeButton) {
        const executeRow = executeButton.closest("tr[data-request-id]");
        if (!executeRow || !window.confirm("Permanently delete this approved Customer login, remove customer-owned uploads and chat messages, and de-identify the CRM profile? Required invoice and financial records will be retained. Upcoming or active bookings must be completed or cancelled first.")) return;
        executeButton.disabled = true;
        const status = card.querySelector("#ybDeletionQueueStatus");
        try {
          const { data, error } = await db.functions.invoke("yesboss-delete-customer-account", { body: { request_id: executeRow.dataset.requestId } });
          if (error) throw error;
          if (data?.error) throw new Error(data.error);
          if (status) status.textContent = data?.message || "Customer account deletion completed.";
          await loadQueue(card);
        } catch (error) {
          if (status) status.textContent = "Deletion did not complete: " + (error?.message || String(error));
          executeButton.disabled = false;
        }
        return;
      }
      const button = event.target.closest(".yb-deletion-save");
      if (!button) return;
      const tr = button.closest("tr[data-request-id]");
      const nextStatus = tr?.querySelector(".yb-deletion-status")?.value;
      if (nextStatus === "completed" && !window.confirm("Confirm that the account deletion/de-identification work was completed and verified outside this queue, and that required legal/tax records were retained?")) return;
      if (nextStatus === "approved" && !window.confirm("Approve this request for manual deletion/de-identification review? This does not delete the account.")) return;
      button.disabled = true;
      const status = card.querySelector("#ybDeletionQueueStatus");
      try {
        const { error } = await db.rpc("yesboss_review_account_deletion_request", {
          p_request_id: tr.dataset.requestId,
          p_status: nextStatus,
          p_office_notes: tr.querySelector(".yb-deletion-notes")?.value || null
        });
        if (error) throw error;
        if (status) status.textContent = nextStatus === "approved" ? "Request approved. Use EXECUTE DELETION to run the protected server-side workflow." : "Review saved. No account data was deleted.";
        await loadQueue(card);
      } catch (error) {
        if (status) status.textContent = "Could not save review: " + (error?.message || String(error));
        button.disabled = false;
      }
    });
    loadQueue(card);
  }

  const observer = new MutationObserver(install);
  document.addEventListener("DOMContentLoaded", () => {
    install();
    observer.observe(document.body, { childList: true, subtree: true });
  });
  window.addEventListener("load", install);
})();
