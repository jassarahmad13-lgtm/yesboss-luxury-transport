/* YESBOSS Stage 5: office-only Customer CRM and booking history. */
(() => {
  "use strict";

  const PAGE_SIZE = 500;
  const MAX_CUSTOMERS = 5000;
  let customers = [];
  let customerAccounts = [];
  let selectedCustomer = null;
  let panel = null;
  let observer = null;
  let loading = false;

  const roleAllowed = () => typeof currentProfile !== "undefined" &&
    currentProfile?.is_active === true &&
    ["admin", "manager"].includes(String(currentProfile.role || "").toLowerCase());

  function esc(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    }[char]));
  }

  function csvCell(value) {
    let text = String(value ?? "");
    if (/^[\s\u0000-\u001f]*[=+@-]/.test(text)) text = "'" + text;
    return '"' + text.replace(/"/g, '""') + '"';
  }

  function ensurePanel() {
    const host = document.getElementById("financeManagement");
    if (!host || document.getElementById("customerCRMWorkspace") || !roleAllowed()) return;
    panel = document.createElement("section");
    panel.className = "card";
    panel.id = "customerCRMWorkspace";
    panel.style.marginTop = "18px";
    panel.innerHTML = `
      <div class="topline">
        <div><p class="eyebrow">CUSTOMER RELATIONSHIP MANAGEMENT</p><h3>Customer CRM & Booking History</h3><p class="muted">Private, corporate, hotel and travel-agent customer records.</p></div>
        <div><button type="button" class="secondary" id="crmRefresh">REFRESH</button> <button type="button" class="secondary" id="crmExport">EXPORT CSV</button></div>
      </div>
      <div class="stats" id="crmStats">
        <div class="stat"><span>Active Customers</span><strong>—</strong></div>
        <div class="stat"><span>Corporate / Partners</span><strong>—</strong></div>
        <div class="stat"><span>Archived</span><strong>—</strong></div>
      </div>
      <p class="message" id="crmMessage">Loading customer records…</p>
      <div class="form-grid">
        <div><label for="crmSearch">Search customers</label><input id="crmSearch" type="search" placeholder="Name, phone, email or company"></div>
        <div><label for="crmStatusFilter">Status</label><select id="crmStatusFilter"><option value="active">Active</option><option value="archived">Archived</option><option value="all">All customers</option></select></div>
      </div>
      <form id="customerCRMForm" class="card" style="padding:14px;margin:14px 0">
        <h3 id="crmFormTitle">Add Customer</h3>
        <input id="crmCustomerId" type="hidden">
        <div class="form-grid">
          <div><label for="crmFullName">Customer name *</label><input id="crmFullName" required maxlength="140"></div>
          <div><label for="crmPhone">Mobile / WhatsApp *</label><input id="crmPhone" required type="tel" maxlength="40" placeholder="+971 5X XXX XXXX"></div>
          <div><label for="crmEmail">Email</label><input id="crmEmail" type="email" maxlength="180"></div>
          <div><label for="crmCompany">Company / Hotel / Agency</label><input id="crmCompany" maxlength="160"></div>
          <div><label for="crmType">Customer type</label><select id="crmType"><option value="individual">Individual</option><option value="corporate">Corporate</option><option value="travel_agent">Travel Agent</option><option value="hotel_partner">Hotel Partner</option></select></div>
          <div><label for="crmLanguage">Preferred language</label><select id="crmLanguage"><option>English</option><option>Arabic</option><option>Urdu</option><option>Russian</option><option>Hindi</option><option>Other</option></select></div>
        </div>
        <label for="crmNotes">Private customer notes</label>
        <textarea id="crmNotes" rows="2" maxlength="2000"></textarea>
        <div class="topline"><button type="submit" id="crmSaveButton">SAVE CUSTOMER</button><button type="button" class="secondary" id="crmClear">CLEAR FORM</button></div>
      </form>
      <div class="table-wrap"><table><thead><tr><th>Customer</th><th>Phone</th><th>Company / Type</th><th>Language</th><th>Status</th><th>Actions</th></tr></thead><tbody id="crmCustomerRows"><tr><td colspan="6">Loading…</td></tr></tbody></table></div>
      <section class="card" id="crmHistoryPanel" style="display:none;margin-top:14px"></section>
      <section class="card" id="crmCorporateRequests" style="margin-top:16px">
        <div class="topline"><div><p class="eyebrow">BUSINESS ACCOUNTS</p><h3>Corporate Account Applications</h3><p class="muted">Review customer-submitted business account requests. Approval status does not itself create credit terms.</p></div><button type="button" class="secondary" id="crmCorporateRefresh">REFRESH</button></div>
        <div class="form-grid"><div><label for="crmCorporateStatus">Application status</label><select id="crmCorporateStatus"><option value="pending">Pending</option><option value="under_review">Under review</option><option value="approved">Approved</option><option value="declined">Declined</option><option value="all">All statuses</option></select></div></div>
        <label for="crmCorporateReviewNote">Review note (used for the selected application)</label><textarea id="crmCorporateReviewNote" maxlength="1500" rows="2" placeholder="Optional note for the customer"></textarea>
        <p class="message" id="crmCorporateMessage" role="status">Loading corporate applications…</p>
        <div class="table-wrap"><table><thead><tr><th>Company / Contact</th><th>Business details</th><th>Expected use</th><th>Status</th><th>Actions</th></tr></thead><tbody id="crmCorporateRows"><tr><td colspan="5">Loading…</td></tr></tbody></table></div>
      </section>
    `;
    host.insertAdjacentElement("afterend", panel);
    panel.querySelector("#crmRefresh")?.addEventListener("click", load);
    panel.querySelector("#crmExport")?.addEventListener("click", exportCSV);
    panel.querySelector("#crmClear")?.addEventListener("click", resetForm);
    panel.querySelector("#crmStatusFilter")?.addEventListener("change", render);
    panel.querySelector("#crmSearch")?.addEventListener("input", render);
    panel.querySelector("#customerCRMForm")?.addEventListener("submit", save);
    panel.querySelector("#crmCustomerRows")?.addEventListener("click", onTableAction);
    panel.querySelector("#crmCorporateRefresh")?.addEventListener("click", loadCorporateRequests);
    panel.querySelector("#crmCorporateRows")?.addEventListener("click", onCorporateActivation);
    panel.querySelector("#crmCorporateStatus")?.addEventListener("change", loadCorporateRequests);
    panel.querySelector("#crmCorporateRows")?.addEventListener("click", onCorporateAction);
    load();
    loadCorporateRequests();
  }

  function resetForm() {
    const form = panel?.querySelector("#customerCRMForm");
    form?.reset();
    if (panel) {
      panel.querySelector("#crmCustomerId").value = "";
      panel.querySelector("#crmFormTitle").textContent = "Add Customer";
      panel.querySelector("#crmSaveButton").textContent = "SAVE CUSTOMER";
    }
  }

  async function fetchCustomers() {
    const rows = [];
    for (let offset = 0; offset < MAX_CUSTOMERS; offset += PAGE_SIZE) {
      const { data, error } = await db.from("customers")
        .select("id,full_name,phone,email,company_name,customer_type,preferred_language,notes,status,linked_user_id,created_at,updated_at")
        .order("updated_at", { ascending: false }).order("id", { ascending: true })
        .range(offset, Math.min(offset + PAGE_SIZE - 1, MAX_CUSTOMERS - 1));
      if (error) return { rows: null, error, truncated: false };
      const page = data || [];
      rows.push(...page);
      if (page.length < PAGE_SIZE) return { rows, error: null, truncated: false };
    }
    const probe = await db.from("customers").select("id")
      .order("updated_at", { ascending: false }).order("id", { ascending: true })
      .range(MAX_CUSTOMERS, MAX_CUSTOMERS);
    if (probe.error) return { rows: null, error: probe.error, truncated: false };
    return { rows, error: null, truncated: Boolean((probe.data || []).length) };
  }

  async function load() {
    if (!roleAllowed() || !panel || loading || !db) return;
    loading = true;
    const message = panel.querySelector("#crmMessage");
    const rowsNode = panel.querySelector("#crmCustomerRows");
    if (message) message.textContent = "Loading customer records…";
    if (rowsNode) rowsNode.innerHTML = '<tr><td colspan="6">Loading customers…</td></tr>';
    try {
      const result = await fetchCustomers();
      if (result.error) {
        if (message) message.textContent = "Customer CRM unavailable: " + result.error.message;
        if (rowsNode) rowsNode.innerHTML = '<tr><td colspan="6">Customer records could not be loaded.</td></tr>';
        return;
      }
      customers = result.rows || [];
      const accountResult = await db.from("profiles")
        .select("id,full_name,email,mobile").eq("role", "customer").eq("is_active", true)
        .order("full_name", { ascending: true }).limit(1000);
      if (accountResult.error) throw accountResult.error;
      customerAccounts = accountResult.data || [];
      updateStats();
      render();
      if (message) message.textContent = customers.length + " customer record(s) loaded." +
        (result.truncated ? " The 5,000-record safety cap was reached; narrow the search or archive old records." : "");
    } catch (error) {
      if (message) message.textContent = "Customer CRM failed safely: " + (error?.message || String(error));
      if (rowsNode) rowsNode.innerHTML = '<tr><td colspan="6">No customer records were changed.</td></tr>';
    } finally {
      loading = false;
    }
  }

  function updateStats() {
    if (!panel) return;
    const active = customers.filter(row => row.status === "active").length;
    const archived = customers.length - active;
    const partners = customers.filter(row => row.status === "active" &&
      ["corporate", "travel_agent", "hotel_partner"].includes(row.customer_type)).length;
    panel.querySelector("#crmStats").innerHTML = [
      ["Active Customers", active], ["Corporate / Partners", partners], ["Archived", archived]
    ].map(([label, value]) => '<div class="stat"><span>' + esc(label) + '</span><strong>' + value + '</strong></div>').join("");
  }

  function render() {
    if (!panel) return;
    const term = String(panel.querySelector("#crmSearch")?.value || "").trim().toLowerCase();
    const status = panel.querySelector("#crmStatusFilter")?.value || "active";
    const visible = customers.filter(row => {
      if (status !== "all" && row.status !== status) return false;
      const haystack = [row.full_name, row.phone, row.email, row.company_name, row.customer_type].join(" ").toLowerCase();
      return !term || haystack.includes(term);
    });
    const target = panel.querySelector("#crmCustomerRows");
    if (!target) return;
    target.innerHTML = visible.length ? visible.map(row =>
      '<tr><td>' + esc(row.full_name) + '<br><small class="muted">' +
      (row.linked_user_id ? 'LOGIN LINKED: ' + esc(customerAccounts.find(account => account.id === row.linked_user_id)?.email || 'Customer account') : 'NO LOGIN LINKED') +
      '</small></td><td>' + esc(row.phone) + '</td><td>' +
      esc(row.company_name || "—") + '<br><small>' + esc(row.customer_type || "individual") + '</small></td><td>' +
      esc(row.preferred_language || "English") + '</td><td>' + esc(row.status) + '</td><td>' +
      '<button type="button" class="secondary" data-crm-action="edit" data-id="' + esc(row.id) + '">EDIT</button> ' +
      '<button type="button" class="secondary" data-crm-action="history" data-id="' + esc(row.id) + '">HISTORY</button> ' +
      (roleAllowed() ? '<button type="button" class="secondary" data-crm-action="link" data-id="' + esc(row.id) + '">LINK LOGIN</button> ' : '') +
      '<button type="button" class="secondary" data-crm-action="toggle" data-id="' + esc(row.id) + '">' +
      (row.status === "active" ? "ARCHIVE" : "RESTORE") + '</button></td></tr>'
    ).join("") : '<tr><td colspan="6">No customers match this filter.</td></tr>';
  }

  function onTableAction(event) {
    const button = event.target.closest("[data-crm-action]");
    if (!button || !roleAllowed()) return;
    const row = customers.find(item => item.id === button.dataset.id);
    if (!row) return;
    if (button.dataset.crmAction === "edit") {
      panel.querySelector("#crmCustomerId").value = row.id;
      panel.querySelector("#crmFullName").value = row.full_name || "";
      panel.querySelector("#crmPhone").value = row.phone || "";
      panel.querySelector("#crmEmail").value = row.email || "";
      panel.querySelector("#crmCompany").value = row.company_name || "";
      panel.querySelector("#crmType").value = row.customer_type || "individual";
      panel.querySelector("#crmLanguage").value = row.preferred_language || "English";
      panel.querySelector("#crmNotes").value = row.notes || "";
      panel.querySelector("#crmFormTitle").textContent = "Edit Customer";
      panel.querySelector("#crmSaveButton").textContent = "UPDATE CUSTOMER";
      panel.querySelector("#customerCRMForm").scrollIntoView({ behavior: "smooth", block: "start" });
    } else if (button.dataset.crmAction === "history") {
      loadHistory(row);
    } else if (button.dataset.crmAction === "link") {
      linkCustomerAccount(row);
    } else if (button.dataset.crmAction === "toggle") {
      toggleStatus(row);
    }
  }

  async function linkCustomerAccount(row) {
    if (!roleAllowed() || !row || row.status !== "active") return;
    if (!customerAccounts.length) {
      const message = panel.querySelector("#crmMessage");
      if (message) message.textContent = "No active Customer login accounts are available.";
      return;
    }
    const options = customerAccounts.map((account, index) =>
      (index + 1) + ". " + (account.full_name || "Customer") + " · " +
      (account.email || "No email") + " · " + (account.mobile || "No mobile") +
      (account.id === row.linked_user_id ? " [CURRENT LINK]" : "")
    );
    options.unshift("0. Unlink this CRM customer");
    const currentIndex = customerAccounts.findIndex(account => account.id === row.linked_user_id);
    const answer = window.prompt(
      "Select the verified Customer login for " + row.full_name +
      ".\nOnly link after checking the customer's identity.\n\n" + options.join("\n"),
      currentIndex >= 0 ? String(currentIndex + 1) : ""
    );
    if (answer === null) return;
    const selected = Number(answer);
    if (!Number.isInteger(selected) || selected < 0 || selected > customerAccounts.length) {
      const message = panel.querySelector("#crmMessage");
      if (message) message.textContent = "Invalid customer account selection.";
      return;
    }
    const accountId = selected === 0 ? null : customerAccounts[selected - 1].id;
    if (accountId === row.linked_user_id) return;
    if (!window.confirm((accountId ? "Link this verified login to " : "Remove the login link from ") + row.full_name + "?")) return;
    const message = panel.querySelector("#crmMessage");
    try {
      const { error } = await db.rpc("yesboss_link_customer_account", {
        p_customer_id: row.id,
        p_customer_user_id: accountId
      });
      if (error) throw error;
      if (message) message.textContent = accountId
        ? "Customer login linked. Invoice access is now tied to this authenticated account."
        : "Customer login link removed.";
      await load();
    } catch (error) {
      if (message) message.textContent = "Customer account link failed: " + (error?.message || String(error));
    }
  }

  async function save(event) {
    event.preventDefault();
    if (!roleAllowed() || !currentUser) return;
    const message = panel.querySelector("#crmMessage");
    const button = panel.querySelector("#crmSaveButton");
    const id = panel.querySelector("#crmCustomerId").value;
    const fullName = panel.querySelector("#crmFullName").value.trim();
    const phone = panel.querySelector("#crmPhone").value.trim();
    const email = panel.querySelector("#crmEmail").value.trim();
    const company = panel.querySelector("#crmCompany").value.trim();
    const notes = panel.querySelector("#crmNotes").value.trim();
    const type = panel.querySelector("#crmType").value;
    const language = panel.querySelector("#crmLanguage").value;
    if (fullName.length < 2 || fullName.length > 140 || phone.length < 5 || phone.length > 40) {
      if (message) message.textContent = "Enter a valid customer name and phone number.";
      return;
    }
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      if (message) message.textContent = "Enter a valid email address or leave it blank.";
      return;
    }
    if (!["individual", "corporate", "travel_agent", "hotel_partner"].includes(type)) {
      if (message) message.textContent = "Choose a valid customer type.";
      return;
    }
    const payload = {
      full_name: fullName, phone, email: email || null,
      company_name: company || null, customer_type: type,
      preferred_language: language, notes: notes || null,
      updated_at: new Date().toISOString()
    };
    if (!id) payload.created_by = currentUser.id;
    button.disabled = true;
    button.textContent = id ? "UPDATING…" : "SAVING…";
    try {
      const result = id
        ? await db.from("customers").update(payload).eq("id", id).select("id").maybeSingle()
        : await db.from("customers").insert(payload).select("id").maybeSingle();
      if (result.error) throw result.error;
      if (!result.data?.id) throw new Error("The customer record was not confirmed by the database.");
      resetForm();
      if (message) message.textContent = id ? "Customer updated." : "Customer saved.";
      await load();
    } catch (error) {
      if (message) message.textContent = "Could not save customer: " + (error?.message || String(error));
    } finally {
      button.disabled = false;
      button.textContent = panel.querySelector("#crmCustomerId").value ? "UPDATE CUSTOMER" : "SAVE CUSTOMER";
    }
  }

  async function toggleStatus(row) {
    if (!roleAllowed()) return;
    const next = row.status === "active" ? "archived" : "active";
    const message = panel.querySelector("#crmMessage");
    const confirmed = window.confirm((next === "archived" ? "Archive " : "Restore ") + row.full_name + "? Booking history will be preserved.");
    if (!confirmed) return;
    const { data, error } = await db.from("customers").update({ status: next, updated_at: new Date().toISOString() }).eq("id", row.id).select("id").maybeSingle();
    if (error || !data?.id) {
      if (message) message.textContent = "Could not confirm customer status update: " + (error?.message || "No matching customer row was updated.");
      return;
    }
    if (message) message.textContent = next === "archived" ? "Customer archived. Booking history preserved." : "Customer restored.";
    await load();
  }

  async function loadHistory(row) {
    if (!roleAllowed()) return;
    const target = panel.querySelector("#crmHistoryPanel");
    if (!target) return;
    selectedCustomer = row;
    target.style.display = "block";
    target.innerHTML = "<h3>Booking History · " + esc(row.full_name) + "</h3><p class=\"muted\">Loading booking history…</p>";
    const { data, error } = await db.from("bookings")
      .select("id,booking_reference,booking_date,pickup_time,status,pickup_location,dropoff_location")
      .eq("customer_id", row.id).order("booking_date", { ascending: false }).limit(100);
    if (error) {
      target.innerHTML = "<h3>Booking History · " + esc(row.full_name) + "</h3><p class=\"message\">History unavailable: " + esc(error.message) + "</p>";
      return;
    }
    target.innerHTML = "<div class=\"topline\"><h3>Booking History · " + esc(row.full_name) + "</h3><button type=\"button\" class=\"secondary\" id=\"crmHistoryClose\">CLOSE</button></div>" +
      (data?.length ? '<div class="table-wrap"><table><thead><tr><th>Reference</th><th>Date / Time</th><th>Route</th><th>Status</th></tr></thead><tbody>' +
      data.map(item => '<tr><td>' + esc(item.booking_reference || "—") + '</td><td>' + esc(item.booking_date) + ' ' + esc(item.pickup_time || "") +
      '</td><td>' + esc(item.pickup_location) + ' → ' + esc(item.dropoff_location) + '</td><td>' + esc(item.status) + '</td></tr>').join("") +
      '</tbody></table></div>' : '<p class="muted">No booking history is linked to this customer yet.</p>');
    target.querySelector("#crmHistoryClose")?.addEventListener("click", () => { target.style.display = "none"; });
    target.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  function exportCSV() {
    if (!roleAllowed() || !customers.length) {
      const message = panel?.querySelector("#crmMessage");
      if (message) message.textContent = "No customer records are loaded for export.";
      return;
    }
    const header = ["Customer Name", "Phone", "Email", "Company", "Type", "Language", "Status", "Notes"];
    const lines = [header.map(csvCell).join(",")].concat(customers.map(row =>
      [row.full_name, row.phone, row.email, row.company_name, row.customer_type, row.preferred_language, row.status, row.notes]
        .map(csvCell).join(",")
    ));
    const blob = new Blob(["\uFEFF" + lines.join("\r\n")], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "YESBOSS-Customer-CRM.csv";
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }


  async function loadCorporateRequests() {
    if (!roleAllowed()) return;
    const target=panel?.querySelector("#crmCorporateRows");
    const message=panel?.querySelector("#crmCorporateMessage");
    if (!target) return;
    target.innerHTML='<tr><td colspan="5">Loading applications…</td></tr>';
    const filter=panel.querySelector("#crmCorporateStatus")?.value || "pending";
    let query=db.from("customer_corporate_account_requests")
      .select("id,customer_user_id,company_name,contact_person,business_email,business_phone,trade_license_number,estimated_monthly_rides,billing_address,additional_notes,status,created_at,review_notes")
      .order("created_at",{ascending:false}).limit(200);
    if(filter!=="all") query=query.eq("status",filter);
    try {
      const {data,error}=await query;
      if(error) throw error;
      const rows=Array.isArray(data)?data:[];
      if(!rows.length) { target.innerHTML='<tr><td colspan="5">No applications in this category.</td></tr>'; if(message) message.textContent="No matching applications."; return; }
      target.innerHTML=rows.map(row=>{
        const details='<strong>'+esc(row.company_name)+'</strong><br>'+esc(row.contact_person)+'<br>'+esc(row.business_email)+'<br>'+esc(row.business_phone);
        const business='Trade licence: '+esc(row.trade_license_number||"Not supplied")+'<br>Billing: '+esc(row.billing_address||"Not supplied");
        const use='Monthly rides: '+esc(row.estimated_monthly_rides)+'<br>'+esc(row.additional_notes||"No additional requirements");
        const status=esc(String(row.status||"pending").replace(/_/g," ").toUpperCase());
        const activateButton=row.status==="approved"?'<button type="button" class="secondary" data-corporate-activate data-id="'+esc(row.id)+'">ACTIVATE ACCOUNT</button>':"";
        return '<tr data-corporate-request-row="'+esc(row.id)+'" data-current-status="'+esc(row.status||"pending")+'"><td>'+details+'</td><td>'+business+'</td><td>'+use+'</td><td>'+status+(row.review_notes?'<br><small>Note: '+esc(row.review_notes)+'</small>':"")+'</td><td><div class="yb-corporate-review-actions"><button type="button" class="secondary" data-corporate-status="under_review" data-id="'+esc(row.id)+'">REVIEW</button><button type="button" data-corporate-status="approved" data-id="'+esc(row.id)+'">APPROVE</button><button type="button" class="secondary" data-corporate-status="declined" data-id="'+esc(row.id)+'">DECLINE</button>'+activateButton+'</div></td></tr>';
      }).join("");
      if(message) message.textContent=rows.length+" application(s) loaded. Select a review action to update status.";
    } catch(error) {
      console.error("YESBOSS corporate application inbox:",error);
      target.innerHTML='<tr><td colspan="5">Applications could not be loaded.</td></tr>';
      if(message) message.textContent="Could not load corporate applications. Check office permissions and retry.";
    }
  }

  async function onCorporateActivation(event) {
    if(!roleAllowed()) return;
    const button=event.target.closest("[data-corporate-activate]");
    if(!button||button.disabled) return;
    const id=button.dataset.id;
    const row=button.closest("[data-corporate-request-row]");
    const message=panel?.querySelector("#crmCorporateMessage");
    if(!id||row?.dataset.currentStatus!=="approved") return;
    if(!window.confirm("Activate the approved company account and make this applicant its first Company Admin?")) return;
    button.disabled=true;
    button.setAttribute("aria-busy","true");
    const original=button.textContent;
    button.textContent="ACTIVATING…";
    try {
      const {data,error}=await db.rpc("yesboss_activate_corporate_account",{p_request_id:id});
      if(error) throw error;
      const result=Array.isArray(data)?data[0]:data;
      if(!result?.account_id||result.account_status!=="active") throw new Error("The database did not confirm an active corporate account.");
      if(message) message.textContent=result.already_active?"Corporate account is already active and the Company Admin membership was verified.":"Corporate account activated and the applicant was added as its first Company Admin.";
      await loadCorporateRequests();
    } catch(error) {
      console.error("YESBOSS corporate account activation:",error);
      if(message) message.textContent="Could not activate corporate account: "+(error?.message||String(error));
      if(button.isConnected) { button.disabled=false; button.removeAttribute("aria-busy"); button.textContent=original; }
    }
  }

  async function onCorporateAction(event) {
    if(!roleAllowed()) return;
    const button=event.target.closest("[data-corporate-status]");
    if(!button||button.disabled) return;
    const id=button.dataset.id;
    const status=button.dataset.corporateStatus;
    if(!["under_review","approved","declined"].includes(status)) return;
    const row=button.closest("[data-corporate-request-row]");
    const currentStatus=String(row?.dataset.currentStatus||"");
    if(!row||!["pending","under_review","approved","declined"].includes(currentStatus)) return;
    const rowButtons=[...row.querySelectorAll("[data-corporate-status]")];
    const message=panel?.querySelector("#crmCorporateMessage");
    const note=String(panel?.querySelector("#crmCorporateReviewNote")?.value||"").trim();
    const labels={under_review:"mark this application under review",approved:"approve this application",declined:"decline this application"};
    if(!window.confirm("Are you sure you want to "+labels[status]+"?")) return;
    rowButtons.forEach(actionButton=>{actionButton.disabled=true;actionButton.setAttribute("aria-busy","true");});
    try {
      const {data,error}=await db.from("customer_corporate_account_requests")
        .update({status,reviewed_by:currentUser.id,reviewed_at:new Date().toISOString(),review_notes:note||null,updated_at:new Date().toISOString()})
        .eq("id",id).eq("status",currentStatus).select("id").maybeSingle();
      if(error) throw error;
      if(!data?.id) throw new Error("No application was updated. Check staff permissions.");
      if(message) message.textContent="Application status updated to "+status.replace(/_/g," ")+".";
      const noteField=panel?.querySelector("#crmCorporateReviewNote"); if(noteField) noteField.value="";
      await loadCorporateRequests();
    } catch(error) {
      console.error("YESBOSS corporate application review:",error);
      if(message) message.textContent="Could not update application: "+(error?.message||String(error));
      if(row.isConnected) rowButtons.forEach(actionButton=>{actionButton.disabled=false;actionButton.removeAttribute("aria-busy");});
    }
  }

  function checkDashboard() {
    if (roleAllowed()) ensurePanel();
  }

  document.addEventListener("DOMContentLoaded", () => {
    observer = new MutationObserver(checkDashboard);
    observer.observe(document.body, { childList: true, subtree: true });
    checkDashboard();
  });
})();
