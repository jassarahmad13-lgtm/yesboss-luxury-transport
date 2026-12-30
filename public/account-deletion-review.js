/* YESBOSS Office customer-account deletion request review queue.
 * This records the Office review only; it never deletes Auth users or business records.
 */
(() => {
  const esc = value => String(value ?? "").replace(/[&<>"']/g, c => ({
    "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"
  }[c]));
  const allowed = new Set(["pending","under_review","approved","completed","rejected"]);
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
          '<button type="button" class="secondary yb-deletion-save">SAVE REVIEW</button></td></tr>';
      }).join("") : '<tr><td colspan="4">No account deletion requests.</td></tr>';
      if (status) status.textContent = (data || []).length + " request(s) loaded. Status changes are review records only.";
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
      '<p class="muted">Admin/Manager review only. Approving a request does not delete data. Complete the approved identity, retention and deletion/de-identification procedure outside this queue first. Mark COMPLETED only after that work is verified.</p>' +
      '<p class="message" id="ybDeletionQueueStatus">Preparing queue…</p>' +
      '<div class="table-wrap"><table><thead><tr><th>Customer account</th><th>Status</th><th>Requested</th><th>Office review</th></tr></thead><tbody id="ybDeletionQueueRows"><tr><td colspan="4">Loading…</td></tr></tbody></table></div>';
    dashboard.insertAdjacentElement("afterend", card);
    card.querySelector("#ybDeletionQueueRefresh").addEventListener("click", () => loadQueue(card));
    card.querySelector("#ybDeletionQueueRows").addEventListener("click", async event => {
      const button = event.target.closest(".yb-deletion-save");
      if (!button) return;
      const tr = button.closest("tr[data-request-id]");
      const nextStatus = tr?.querySelector(".yb-deletion-status")?.value;
      if (!tr || !allowed.has(nextStatus)) return;
      if (nextStatus === "completed" && !window.confirm("Confirm that the account deletion/de-identification work was completed and verified outside this queue, and that required legal/tax records were retained?")) return;
      if (nextStatus === "approved" && !window.confirm("Approve this request for manual deletion/de-identification review? This does not delete the account.")) return;
      button.disabled = true;
      const status = card.querySelector("#ybDeletionQueueStatus");
      try {
        const now = new Date().toISOString();
        const payload = {
          status: nextStatus,
          office_notes: tr.querySelector(".yb-deletion-notes")?.value || null,
          reviewed_by: account.profile.id,
          reviewed_at: now,
          ...(nextStatus === "completed" ? { completed_at: now } : {})
        };
        const { error } = await db.from("customer_account_deletion_requests")
          .update(payload).eq("id", tr.dataset.requestId);
        if (error) throw error;
        if (status) status.textContent = "Review saved. No account or business data was automatically deleted.";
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
