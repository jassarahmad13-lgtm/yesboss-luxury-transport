/* YESBOSS Stage 5: Admin/Manager invoice register, VAT and payment lifecycle. */
(() => {
  "use strict";

  const PAGE_SIZE = 500;
  const MAX_INVOICES = 5000;
  let panel = null;
  let invoices = [];
  let customers = [];
  let bookings = [];
  let billing = null;
  let busy = false;
  let promoPreviewKey = null;

  const allowed = () => typeof currentProfile !== "undefined" &&
    currentProfile?.is_active === true &&
    ["admin", "manager"].includes(String(currentProfile.role || "").toLowerCase());
  const isAdmin = () => allowed() && String(currentProfile.role || "").toLowerCase() === "admin";

  function esc(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    }[char]));
  }
  function money(value) {
    return Number(value || 0).toLocaleString("en-AE", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }
  function csvCell(value) {
    let text = String(value ?? "");
    if (/^[\s\u0000-\u001f]*[=+@-]/.test(text)) text = "'" + text;
    return '"' + text.replace(/"/g, '""') + '"';
  }
  function validDate(value) {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value || "");
    if (!match) return false;
    const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
    return date.getUTCFullYear() === Number(match[1]) &&
      date.getUTCMonth() === Number(match[2]) - 1 &&
      date.getUTCDate() === Number(match[3]);
  }
  function todayDubai() {
    return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Dubai", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  }
  function nextInvoiceNumber() {
    const date = todayDubai().replace(/-/g, "");
    const bytes = new Uint8Array(4);
    if (window.crypto?.getRandomValues) window.crypto.getRandomValues(bytes);
    else for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
    const suffix = Array.from(bytes).map(value => value.toString(16).padStart(2, "0")).join("").toUpperCase().slice(0, 6);
    return "YB-" + date + "-" + suffix;
  }

  function ensurePanel() {
    if (!allowed() || document.getElementById("invoiceManagementWorkspace")) return;
    const anchor = document.getElementById("customerCRMWorkspace") || document.getElementById("financeManagement");
    if (!anchor) return;
    panel = document.createElement("section");
    panel.className = "card";
    panel.id = "invoiceManagementWorkspace";
    panel.style.marginTop = "18px";
    panel.innerHTML = `
      <div class="topline"><div><p class="eyebrow">FINANCE · BILLING & VAT</p><h3>Invoices & VAT Billing</h3><p class="muted">Create invoices, record payments and keep a permanent invoice audit trail.</p></div>
        <div><button type="button" class="secondary" id="invoiceRefresh">REFRESH</button> <button type="button" class="secondary" id="invoiceExport">EXPORT CSV</button></div>
      </div>
      <div class="stats" id="invoiceStats">
        <div class="stat"><span>Invoices</span><strong>—</strong></div><div class="stat"><span>Paid (AED)</span><strong>—</strong></div><div class="stat"><span>Outstanding (AED)</span><strong>—</strong></div>
      </div>
      <p class="message" id="invoiceMessage">Invoice register ready.</p>
      <details class="card" style="padding:14px;margin:12px 0" open>
        <summary><strong>Company Billing Identity & UAE VAT Settings</strong></summary>
        <p class="muted">Admin can edit supplier identity. Each invoice stores a snapshot of these details.</p>
        <form id="companyBillingForm">
          <div class="form-grid">
            <div><label for="companyLegalName">Legal company name *</label><input id="companyLegalName" required maxlength="180"></div>
            <div><label for="companyTRN">UAE Tax Registration Number (TRN)</label><input id="companyTRN" maxlength="40"></div>
            <div><label for="companyPhone">Company phone</label><input id="companyPhone" type="tel" maxlength="40"></div>
            <div><label for="companyEmail">Billing email</label><input id="companyEmail" type="email" maxlength="180"></div>
            <div><label for="companyWebsite">Website</label><input id="companyWebsite" type="url" maxlength="180"></div>
            <div><label for="companyDefaultVatRate">Default VAT rate (%)</label><input id="companyDefaultVatRate" type="number" min="0" max="100" step="0.01"></div>
          </div>
          <label for="companyAddress">Registered business address</label><textarea id="companyAddress" rows="2" maxlength="1000"></textarea>
          <button type="submit" id="companyBillingSaveButton">SAVE COMPANY SETTINGS</button>
          <span class="muted" id="companyBillingMessage"></span>
        </form>
      </details>
      <form id="invoiceForm" class="card" style="padding:14px;margin:12px 0">
        <h3 id="invoiceFormTitle">Create Invoice</h3>
        <input id="invoiceRecordId" type="hidden">
        <div class="form-grid">
          <div><label for="invoiceNumber">Invoice number</label><input id="invoiceNumber" readonly></div>
          <div><label for="invoiceDate">Invoice date *</label><input id="invoiceDate" type="date" required></div>
          <div><label for="invoiceDueDate">Due date</label><input id="invoiceDueDate" type="date"></div>
          <div><label for="invoiceBooking">Related booking</label><select id="invoiceBooking"><option value="">No linked booking</option></select></div>
          <div><label for="invoiceCustomer">CRM customer</label><select id="invoiceCustomer"><option value="">Walk-in / Other</option></select></div>
          <div><label for="invoiceCustomerName">Customer name *</label><input id="invoiceCustomerName" required maxlength="160"></div>
          <div><label for="invoiceCustomerPhone">Customer phone</label><input id="invoiceCustomerPhone" type="tel" maxlength="40"></div>
          <div><label for="invoiceCompany">Billing company</label><input id="invoiceCompany" maxlength="180"></div>
          <div><label for="invoiceSubtotal">Fare before discount (AED) *</label><input id="invoiceSubtotal" type="number" min="0.01" max="999999999.99" step="0.01" required></div>
          <div><label for="invoicePromoCode">Approved promo code</label><div class="yb-invoice-promo-entry"><input id="invoicePromoCode" maxlength="32" placeholder="CODE"><button type="button" class="secondary" id="invoicePromoApply">VERIFY</button></div><small id="invoicePromoMessage" class="muted">Select the linked booking and verify its approved promo code.</small></div>
          <div><label for="invoiceDiscountAmount">Promo discount (AED)</label><input id="invoiceDiscountAmount" type="number" readonly value="0.00"></div>
          <div><label for="invoiceVatRate">VAT rate (%)</label><input id="invoiceVatRate" type="number" min="0" max="100" step="0.01" value="5"></div>
          <div><label for="invoiceVatAmount">VAT amount (AED)</label><input id="invoiceVatAmount" readonly></div>
          <div><label for="invoiceTotalAmount">Total (AED)</label><input id="invoiceTotalAmount" readonly></div>
        </div>
        <label for="invoiceDescription">Service / trip description *</label><textarea id="invoiceDescription" rows="2" required maxlength="2000"></textarea>
        <label for="invoiceNotes">Internal notes</label><textarea id="invoiceNotes" rows="2" maxlength="2000"></textarea>
        <div class="topline"><button type="submit" id="invoiceSaveButton">SAVE DRAFT</button><button type="button" class="secondary" id="invoiceClear">CLEAR FORM</button></div>
      </form>
      <div class="form-grid">
        <div><label for="invoiceSearch">Search invoice</label><input id="invoiceSearch" type="search" placeholder="Invoice number, customer or phone"></div>
        <div><label for="invoiceFilterStatus">Status</label><select id="invoiceFilterStatus"><option value="all">All statuses</option><option value="draft">Draft</option><option value="sent">Sent</option><option value="paid">Paid</option><option value="void">Void</option></select></div>
        <div><label for="invoiceSettlementMethod">Payment method for settlement</label><select id="invoiceSettlementMethod"><option>Bank Transfer</option><option>Cash</option><option>Card</option><option>Online Payment</option><option>Other</option></select></div>
        <div><label for="invoiceSettlementReference">Payment reference</label><input id="invoiceSettlementReference" maxlength="120"></div>
      </div>
      <div class="table-wrap"><table><thead><tr><th>Invoice</th><th>Customer</th><th>Date / Due</th><th>Total (AED)</th><th>Status</th><th>Actions</th></tr></thead><tbody id="invoiceRows"><tr><td colspan="6">Loading invoices…</td></tr></tbody></table></div>
      <section class="card" id="invoiceHistoryPanel" style="display:none;margin-top:14px"></section>
    `;
    anchor.insertAdjacentElement("afterend", panel);
    panel.querySelector("#invoiceRefresh")?.addEventListener("click", loadAll);
    panel.querySelector("#invoiceExport")?.addEventListener("click", exportCSV);
    panel.querySelector("#invoiceClear")?.addEventListener("click", resetForm);
    panel.querySelector("#invoiceForm")?.addEventListener("submit", saveDraft);
    panel.querySelector("#companyBillingForm")?.addEventListener("submit", saveBilling);
    panel.querySelector("#invoiceCustomer")?.addEventListener("change", fillCustomer);
    panel.querySelector("#invoiceBooking")?.addEventListener("change", fillBooking);
    panel.querySelector("#invoiceSubtotal")?.addEventListener("input", () => { clearInvoicePromoPreview(); updateTotals(); });
    panel.querySelector("#invoiceBooking")?.addEventListener("change", () => { clearInvoicePromoPreview(); });
    panel.querySelector("#invoicePromoCode")?.addEventListener("input", clearInvoicePromoPreview);
    panel.querySelector("#invoicePromoApply")?.addEventListener("click", applyInvoicePromoPreview);
    panel.querySelector("#invoiceVatRate")?.addEventListener("input", updateTotals);
    panel.querySelector("#invoiceFilterStatus")?.addEventListener("change", render);
    panel.querySelector("#invoiceSearch")?.addEventListener("input", render);
    panel.querySelector("#invoiceRows")?.addEventListener("click", onAction);
    resetForm();
    loadAll();
  }

  function updateTotals() {
    const grossSubtotal = Number(panel?.querySelector("#invoiceSubtotal")?.value || 0);
    const discountAmount = Number(panel?.querySelector("#invoiceDiscountAmount")?.value || 0);
    const subtotal = Math.max(0, Math.round((grossSubtotal - discountAmount) * 100) / 100);
    const rate = Number(panel?.querySelector("#invoiceVatRate")?.value || 0);
    const vat = Math.round(subtotal * rate) / 100;
    const total = Math.round((subtotal + vat) * 100) / 100;
    if (panel) {
      panel.querySelector("#invoiceVatAmount").value = Number.isFinite(vat) ? vat.toFixed(2) : "0.00";
      panel.querySelector("#invoiceTotalAmount").value = Number.isFinite(total) ? total.toFixed(2) : "0.00";
    }
    return { grossSubtotal: Math.round(grossSubtotal * 100) / 100, discountAmount: Math.round(discountAmount * 100) / 100, subtotal, rate, vat: Math.round(vat * 100) / 100, total };
  }

  function resetForm() {
    if (!panel) return;
    const form = panel.querySelector("#invoiceForm");
    form?.reset();
    panel.querySelector("#invoiceRecordId").value = "";
    panel.querySelector("#invoiceNumber").value = nextInvoiceNumber();
    panel.querySelector("#invoiceDate").value = todayDubai();
    panel.querySelector("#invoiceVatRate").value = String(billing?.default_vat_rate ?? 5);
    panel.querySelector("#invoiceFormTitle").textContent = "Create Invoice";
    panel.querySelector("#invoiceSaveButton").textContent = "SAVE DRAFT";
    promoPreviewKey = null;
    panel.querySelector("#invoicePromoCode").value = "";
    panel.querySelector("#invoiceDiscountAmount").value = "0.00";
    panel.querySelector("#invoicePromoMessage").textContent = "Select the linked booking and verify its approved promo code.";
    updateTotals();
  }

  async function loadAll() {
    if (!allowed() || !panel || busy || !db) return;
    busy = true;
    const message = panel.querySelector("#invoiceMessage");
    const rowsNode = panel.querySelector("#invoiceRows");
    if (message) message.textContent = "Loading invoice register…";
    try {
      const [invoiceResult, customerResult, billingResult, bookingResult] = await Promise.all([
        fetchInvoices(),
        db.from("customers").select("id,full_name,phone,company_name").eq("status", "active").order("full_name").limit(2000),
        db.from("company_settings").select("id,legal_name,trn,registered_address,phone,email,website,default_vat_rate").eq("id", 1).maybeSingle(),
        db.from("bookings").select("id,booking_reference,booking_date,pickup_time,guest_name,guest_phone,pickup_location,dropoff_location,customer_id").order("booking_date", { ascending: false }).limit(2000)
      ]);
      if (invoiceResult.error) throw invoiceResult.error;
      invoices = invoiceResult.rows || [];
      customers = customerResult.error ? [] : (customerResult.data || []);
      bookings = bookingResult.error ? [] : (bookingResult.data || []);
      if (billingResult.error) throw billingResult.error;
      billing = billingResult.data || {
        legal_name: "YESBOSS Luxury Transport LLC", trn: null, registered_address: null,
        phone: null, email: null, website: null, default_vat_rate: 5
      };
      fillBilling();
      fillCustomers();
      fillBookings();
      render();
      updateStats();
      if (message) message.textContent = invoices.length + " invoice record(s) loaded." +
        (invoiceResult.truncated ? " The 5,000-record cap was reached; use the status/search filters." : "");
      if (!panel.querySelector("#invoiceRecordId").value) panel.querySelector("#invoiceVatRate").value = String(billing.default_vat_rate ?? 5);
      updateTotals();
    } catch (error) {
      if (message) message.textContent = "Invoice register unavailable: " + (error?.message || String(error));
      if (rowsNode) rowsNode.innerHTML = '<tr><td colspan="6">Invoice records could not be loaded.</td></tr>';
    } finally {
      busy = false;
    }
  }

  async function fetchInvoices() {
    const rows = [];
    for (let offset = 0; offset < MAX_INVOICES; offset += PAGE_SIZE) {
      const { data, error } = await db.from("invoices")
        .select("id,invoice_number,invoice_date,due_date,customer_id,booking_id,customer_name,customer_phone,billing_company,description,subtotal,gross_subtotal,discount_code,discount_amount,vat_rate,vat_amount,total_amount,currency,status,payment_method,payment_reference,paid_at,notes,supplier_legal_name,supplier_trn,supplier_address,supplier_phone,supplier_email,created_at")
        .order("invoice_date", { ascending: false }).order("id", { ascending: true })
        .range(offset, Math.min(offset + PAGE_SIZE - 1, MAX_INVOICES - 1));
      if (error) return { rows: null, error, truncated: false };
      const page = data || [];
      rows.push(...page);
      if (page.length < PAGE_SIZE) return { rows, error: null, truncated: false };
    }
    const probe = await db.from("invoices").select("id").order("invoice_date", { ascending: false }).order("id", { ascending: true }).range(MAX_INVOICES, MAX_INVOICES);
    if (probe.error) return { rows: null, error: probe.error, truncated: false };
    return { rows, error: null, truncated: Boolean((probe.data || []).length) };
  }

  function fillBilling() {
    if (!panel || !billing) return;
    const values = {
      companyLegalName: billing.legal_name || "YESBOSS Luxury Transport LLC",
      companyTRN: billing.trn || "",
      companyAddress: billing.registered_address || "",
      companyPhone: billing.phone || "",
      companyEmail: billing.email || "",
      companyWebsite: billing.website || "",
      companyDefaultVatRate: billing.default_vat_rate ?? 5
    };
    Object.entries(values).forEach(([id, value]) => {
      const node = panel.querySelector("#" + id);
      if (node) node.value = value;
    });
    const editable = isAdmin();
    ["companyLegalName","companyTRN","companyAddress","companyPhone","companyEmail","companyWebsite","companyDefaultVatRate"].forEach(id => {
      const node = panel.querySelector("#" + id);
      if (node) node.disabled = !editable;
    });
    const save = panel.querySelector("#companyBillingSaveButton");
    if (save) save.disabled = !editable;
    const note = panel.querySelector("#companyBillingMessage");
    if (note) note.textContent = editable ? "Admin-only editing. Details are copied onto each new invoice." : "Read-only company billing identity.";
  }

  async function saveBilling(event) {
    event.preventDefault();
    if (!isAdmin() || !currentUser) return;
    const message = panel.querySelector("#companyBillingMessage");
    const payload = {
      id: 1,
      legal_name: panel.querySelector("#companyLegalName").value.trim(),
      trn: panel.querySelector("#companyTRN").value.trim() || null,
      registered_address: panel.querySelector("#companyAddress").value.trim() || null,
      phone: panel.querySelector("#companyPhone").value.trim() || null,
      email: panel.querySelector("#companyEmail").value.trim() || null,
      website: panel.querySelector("#companyWebsite").value.trim() || null,
      default_vat_rate: Number(panel.querySelector("#companyDefaultVatRate").value),
      updated_by: currentUser.id,
      updated_at: new Date().toISOString()
    };
    if (payload.legal_name.length < 2 || !Number.isFinite(payload.default_vat_rate) || payload.default_vat_rate < 0 || payload.default_vat_rate > 100) {
      if (message) message.textContent = "Enter a valid legal company name and VAT rate (0–100%).";
      return;
    }
    const { data, error } = await db.from("company_settings").upsert(payload, { onConflict: "id" }).select("id").maybeSingle();
    if (error || !data?.id) {
      if (message) message.textContent = "Could not save company settings: " + (error?.message || "No saved row was confirmed.");
      return;
    }
    billing = payload;
    if (message) message.textContent = "Company billing settings saved.";
    fillBilling();
    if (!panel.querySelector("#invoiceRecordId").value) {
      panel.querySelector("#invoiceVatRate").value = String(billing.default_vat_rate);
      updateTotals();
    }
  }

  function fillCustomers() {
    if (!panel) return;
    const select = panel.querySelector("#invoiceCustomer");
    const previous = select.value;
    select.innerHTML = '<option value="">Walk-in / Other</option>' + customers.map(customer =>
      '<option value="' + esc(customer.id) + '">' + esc(customer.full_name) + ' · ' + esc(customer.phone) + '</option>'
    ).join("");
    if (previous && customers.some(customer => customer.id === previous)) select.value = previous;
  }

  function fillBookings() {
    if (!panel) return;
    const select = panel.querySelector("#invoiceBooking");
    const previous = select.value;
    select.innerHTML = '<option value="">No linked booking</option>' + bookings.map(booking =>
      '<option value="' + esc(booking.id) + '">' + esc(booking.booking_reference || booking.id) + ' · ' +
      esc(booking.booking_date) + ' · ' + esc(booking.guest_name || "Guest") + ' · ' +
      esc(booking.pickup_location || "") + ' → ' + esc(booking.dropoff_location || "") + '</option>'
    ).join("");
    if (previous && bookings.some(booking => booking.id === previous)) select.value = previous;
  }

  function fillBooking() {
    const booking = bookings.find(row => row.id === panel.querySelector("#invoiceBooking").value);
    if (!booking) return;
    if (booking.customer_id && customers.some(customer => customer.id === booking.customer_id)) {
      panel.querySelector("#invoiceCustomer").value = booking.customer_id;
    }
    panel.querySelector("#invoiceCustomerName").value = booking.guest_name || "";
    panel.querySelector("#invoiceCustomerPhone").value = booking.guest_phone || "";
    panel.querySelector("#invoiceDescription").value =
      "Chauffeur transfer: " + (booking.pickup_location || "Pickup") + " to " +
      (booking.dropoff_location || "Destination") + " · Booking " + (booking.booking_reference || "");
  }

  function fillCustomer() {
    const id = panel.querySelector("#invoiceCustomer").value;
    const customer = customers.find(row => row.id === id);
    if (!customer) return;
    panel.querySelector("#invoiceCustomerName").value = customer.full_name || "";
    panel.querySelector("#invoiceCustomerPhone").value = customer.phone || "";
    panel.querySelector("#invoiceCompany").value = customer.company_name || "";
  }

  function render() {
    if (!panel) return;
    const status = panel.querySelector("#invoiceFilterStatus").value;
    const term = panel.querySelector("#invoiceSearch").value.trim().toLowerCase();
    const visible = invoices.filter(row => (status === "all" || row.status === status) &&
      (!term || [row.invoice_number,row.customer_name,row.customer_phone,row.billing_company].join(" ").toLowerCase().includes(term)));
    const target = panel.querySelector("#invoiceRows");
    target.innerHTML = visible.length ? visible.map(row => {
      const actions = [];
      if (row.status === "draft") actions.push('<button type="button" class="secondary" data-invoice-action="edit" data-id="' + esc(row.id) + '">EDIT</button>');
      if (row.status === "draft") actions.push('<button type="button" class="secondary" data-invoice-action="send" data-id="' + esc(row.id) + '">ISSUE</button>');
      if (row.status === "sent") actions.push('<button type="button" class="secondary" data-invoice-action="paid" data-id="' + esc(row.id) + '">MARK PAID</button>');
      if (["draft","sent"].includes(row.status)) actions.push('<button type="button" class="secondary" data-invoice-action="void" data-id="' + esc(row.id) + '">VOID</button>');
      actions.push('<button type="button" class="secondary" data-invoice-action="history" data-id="' + esc(row.id) + '">HISTORY</button>');
      return '<tr><td><strong>' + esc(row.invoice_number) + '</strong></td><td>' + esc(row.customer_name) + '<br><small>' + esc(row.customer_phone || "") + '</small></td><td>' + esc(row.invoice_date) + '<br><small>Due: ' + esc(row.due_date || "—") + '</small></td><td>' + money(row.total_amount) + (Number(row.discount_amount||0)>0?'<br><small>'+esc(row.discount_code||"PROMO")+' · −'+money(row.discount_amount)+'</small>':"") + '</td><td>' + esc(row.status) + '</td><td>' + actions.join(" ") + '</td></tr>';
    }).join("") : '<tr><td colspan="6">No invoices match this filter.</td></tr>';
    updateStats();
  }

  function updateStats() {
    if (!panel) return;
    const paid = invoices.filter(row => row.status === "paid" && row.currency === "AED").reduce((sum, row) => sum + Number(row.total_amount || 0), 0);
    const outstanding = invoices.filter(row => ["draft","sent"].includes(row.status) && row.currency === "AED").reduce((sum, row) => sum + Number(row.total_amount || 0), 0);
    panel.querySelector("#invoiceStats").innerHTML = [
      ["Invoices", invoices.length], ["Paid (AED)", money(paid)], ["Outstanding (AED)", money(outstanding)]
    ].map(([label, value]) => '<div class="stat"><span>' + esc(label) + '</span><strong>' + esc(value) + '</strong></div>').join("");
  }

  function clearInvoicePromoPreview() {
    if (!panel) return;
    promoPreviewKey = null;
    const discount = panel.querySelector("#invoiceDiscountAmount");
    if (discount) discount.value = "0.00";
    const note = panel.querySelector("#invoicePromoMessage");
    if (note) note.textContent = "Verify the approved code again after changing the booking, fare or code.";
    updateTotals();
  }

  async function applyInvoicePromoPreview() {
    if (!allowed() || !panel) return;
    const code = panel.querySelector("#invoicePromoCode").value.trim().toUpperCase();
    const bookingId = panel.querySelector("#invoiceBooking").value;
    const gross = Number(panel.querySelector("#invoiceSubtotal").value);
    const note = panel.querySelector("#invoicePromoMessage");
    const button = panel.querySelector("#invoicePromoApply");
    if (!code || !bookingId || !Number.isFinite(gross) || gross < 0) {
      if (note) note.textContent = "Choose the linked booking, enter its approved promo code and a valid fare.";
      return;
    }
    if (button) button.disabled = true;
    if (note) note.textContent = "Verifying approved promo…";
    try {
      const {data,error}=await db.rpc("yesboss_preview_customer_promo_discount",{
        p_code:code,p_booking_id:bookingId,p_gross_subtotal:gross,
        p_invoice_id:panel.querySelector("#invoiceRecordId").value || null
      });
      if(error) throw error;
      const promo=Array.isArray(data)?data[0]:data;
      if(!promo?.code) throw new Error("No approved promo discount was returned.");
      panel.querySelector("#invoicePromoCode").value=promo.code;
      panel.querySelector("#invoiceDiscountAmount").value=Number(promo.discount_amount).toFixed(2);
      promoPreviewKey=[promo.code,bookingId,gross.toFixed(2)].join("|");
      if(note) note.textContent=promo.code+" verified · Discount AED "+Number(promo.discount_amount).toFixed(2)+" · Net fare AED "+Number(promo.net_subtotal).toFixed(2)+". Database will recheck this when the draft is saved.";
      updateTotals();
    } catch(error) {
      clearInvoicePromoPreview();
      if(note) note.textContent=error?.message||"Promo could not be verified.";
    } finally { if(button) button.disabled=false; }
  }

  async function saveDraft(event) {
    event.preventDefault();
    if (!allowed() || !currentUser) return;
    const message = panel.querySelector("#invoiceMessage");
    const button = panel.querySelector("#invoiceSaveButton");
    const id = panel.querySelector("#invoiceRecordId").value;
    const totals = updateTotals();
    const invoiceDate = panel.querySelector("#invoiceDate").value;
    const dueDate = panel.querySelector("#invoiceDueDate").value || null;
    const customerName = panel.querySelector("#invoiceCustomerName").value.trim();
    const description = panel.querySelector("#invoiceDescription").value.trim();
    const promoCode = panel.querySelector("#invoicePromoCode").value.trim().toUpperCase();
    const expectedPromoKey = [promoCode,panel.querySelector("#invoiceBooking").value,totals.grossSubtotal.toFixed(2)].join("|");
    if (promoCode && promoPreviewKey !== expectedPromoKey) { if(message) message.textContent="Verify the approved promo code again before saving this invoice."; return; }
    if (!validDate(invoiceDate) || (dueDate && (!validDate(dueDate) || dueDate < invoiceDate))) {
      if (message) message.textContent = "Choose valid invoice and due dates; due date cannot be before invoice date.";
      return;
    }
    if (customerName.length < 2 || customerName.length > 160 || description.length < 3 || description.length > 2000 ||
        !Number.isFinite(totals.grossSubtotal) || totals.grossSubtotal <= 0 || totals.grossSubtotal > 999999999.99 || !Number.isFinite(totals.discountAmount) || totals.discountAmount < 0 || totals.discountAmount > totals.grossSubtotal || !Number.isFinite(totals.subtotal) || totals.subtotal < 0 ||
        !Number.isFinite(totals.rate) || totals.rate < 0 || totals.rate > 100) {
      if (message) message.textContent = "Enter a valid customer name, description, subtotal and VAT rate.";
      return;
    }
    const payload = {
      invoice_number: panel.querySelector("#invoiceNumber").value.trim() || nextInvoiceNumber(),
      invoice_date: invoiceDate, due_date: dueDate,
      customer_id: panel.querySelector("#invoiceCustomer").value || null,
      booking_id: panel.querySelector("#invoiceBooking").value || null,
      customer_name: customerName,
      customer_phone: panel.querySelector("#invoiceCustomerPhone").value.trim() || null,
      billing_company: panel.querySelector("#invoiceCompany").value.trim() || null,
      description,
      subtotal: totals.subtotal, gross_subtotal: totals.grossSubtotal, discount_code: panel.querySelector("#invoicePromoCode").value.trim().toUpperCase() || null, discount_amount: totals.discountAmount, vat_rate: totals.rate, vat_amount: totals.vat, total_amount: totals.total,
      currency: "AED", status: "draft",
      notes: panel.querySelector("#invoiceNotes").value.trim() || null,
      supplier_legal_name: billing?.legal_name || "YESBOSS Luxury Transport LLC",
      supplier_trn: billing?.trn || null,
      supplier_address: billing?.registered_address || null,
      supplier_phone: billing?.phone || null,
      supplier_email: billing?.email || null,
      updated_at: new Date().toISOString()
    };
    if (!id) payload.created_by = currentUser.id;
    button.disabled = true;
    button.textContent = id ? "UPDATING…" : "SAVING…";
    try {
      const result = id
        ? await db.from("invoices").update(payload).eq("id", id).eq("status", "draft").select("id").maybeSingle()
        : await db.from("invoices").insert(payload).select("id").maybeSingle();
      if (result.error) throw result.error;
      if (!result.data?.id) throw new Error("The draft invoice was not confirmed. It may have changed status in another session.");
      if (message) message.textContent = id ? "Draft invoice updated." : "Draft invoice saved.";
      resetForm();
      await loadAll();
    } catch (error) {
      if (message) message.textContent = "Could not save invoice: " + (error?.message || String(error));
    } finally {
      button.disabled = false;
      button.textContent = "SAVE DRAFT";
    }
  }

  async function transition(row, next) {
    if (!allowed()) return;
    const message = panel.querySelector("#invoiceMessage");
    if (next === "sent" && !window.confirm("Issue invoice " + row.invoice_number + "? Its financial details will become locked.")) return;
    if (next === "void" && !window.confirm("Void invoice " + row.invoice_number + "? This cannot be reversed.")) return;
    const payload = { status: next };
    if (next === "paid") {
      payload.payment_method = panel.querySelector("#invoiceSettlementMethod").value;
      payload.payment_reference = panel.querySelector("#invoiceSettlementReference").value.trim() || null;
      if (!payload.payment_method) {
        if (message) message.textContent = "Select a payment method before marking an invoice paid.";
        return;
      }
    }
    const { data, error } = await db.from("invoices").update(payload).eq("id", row.id).eq("status", row.status).select("id,status").maybeSingle();
    if (error || !data?.id) {
      if (message) message.textContent = "Invoice status was not changed: " + (error?.message || "The invoice changed in another session.");
      return;
    }
    if (message) message.textContent = "Invoice " + row.invoice_number + " updated to " + next + ".";
    await loadAll();
  }

  function onAction(event) {
    const button = event.target.closest("[data-invoice-action]");
    if (!button || !allowed()) return;
    const row = invoices.find(item => item.id === button.dataset.id);
    if (!row) return;
    const action = button.dataset.invoiceAction;
    if (action === "edit" && row.status === "draft") {
      panel.querySelector("#invoiceRecordId").value = row.id;
      panel.querySelector("#invoiceNumber").value = row.invoice_number;
      panel.querySelector("#invoiceDate").value = row.invoice_date;
      panel.querySelector("#invoiceDueDate").value = row.due_date || "";
      panel.querySelector("#invoiceBooking").value = row.booking_id || "";
      panel.querySelector("#invoiceCustomer").value = row.customer_id || "";
      panel.querySelector("#invoiceCustomerName").value = row.customer_name || "";
      panel.querySelector("#invoiceCustomerPhone").value = row.customer_phone || "";
      panel.querySelector("#invoiceCompany").value = row.billing_company || "";
      panel.querySelector("#invoiceSubtotal").value = Number(row.gross_subtotal ?? (Number(row.subtotal || 0) + Number(row.discount_amount || 0))).toFixed(2);
      panel.querySelector("#invoicePromoCode").value = row.discount_code || "";
      panel.querySelector("#invoiceDiscountAmount").value = Number(row.discount_amount || 0).toFixed(2);
      promoPreviewKey = row.discount_code ? [row.discount_code,row.booking_id,Number(panel.querySelector("#invoiceSubtotal").value).toFixed(2)].join("|") : null;
      panel.querySelector("#invoiceVatRate").value = String(row.vat_rate);
      panel.querySelector("#invoiceDescription").value = row.description || "";
      panel.querySelector("#invoiceNotes").value = row.notes || "";
      panel.querySelector("#invoiceFormTitle").textContent = "Edit Draft · " + row.invoice_number;
      panel.querySelector("#invoiceSaveButton").textContent = "UPDATE DRAFT";
      updateTotals();
      panel.querySelector("#invoiceForm").scrollIntoView({ behavior: "smooth", block: "start" });
    } else if (action === "send" && row.status === "draft") {
      transition(row, "sent");
    } else if (action === "paid" && row.status === "sent") {
      transition(row, "paid");
    } else if (action === "void" && ["draft","sent"].includes(row.status)) {
      transition(row, "void");
    } else if (action === "history") {
      loadHistory(row);
    }
  }

  async function loadHistory(row) {
    const target = panel.querySelector("#invoiceHistoryPanel");
    if (!target || !allowed()) return;
    target.style.display = "block";
    target.innerHTML = "<h3>Invoice History · " + esc(row.invoice_number) + "</h3><p class=\"muted\">Loading audit events…</p>";
    const { data, error } = await db.from("invoice_events")
      .select("event_type,previous_status,new_status,details,created_at")
      .eq("invoice_id", row.id).order("created_at", { ascending: false }).limit(100);
    if (error) {
      target.innerHTML = "<h3>Invoice History · " + esc(row.invoice_number) + "</h3><p class=\"message\">Audit history unavailable: " + esc(error.message) + "</p>";
      return;
    }
    target.innerHTML = "<div class=\"topline\"><h3>Invoice History · " + esc(row.invoice_number) + "</h3><button type=\"button\" class=\"secondary\" id=\"invoiceHistoryClose\">CLOSE</button></div>" +
      (data?.length ? '<div class="table-wrap"><table><thead><tr><th>Date</th><th>Event</th><th>Previous</th><th>New</th></tr></thead><tbody>' +
      data.map(item => '<tr><td>' + esc(item.created_at) + '</td><td>' + esc(item.event_type) + '</td><td>' + esc(item.previous_status || "—") + '</td><td>' + esc(item.new_status || "—") + '</td></tr>').join("") +
      '</tbody></table></div>' : '<p class="muted">No invoice audit events found.</p>');
    target.querySelector("#invoiceHistoryClose")?.addEventListener("click", () => { target.style.display = "none"; });
    target.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  function exportCSV() {
    if (!allowed() || !invoices.length) {
      const message = panel?.querySelector("#invoiceMessage");
      if (message) message.textContent = "No invoice records are loaded for export.";
      return;
    }
    const headers = ["Invoice Number","Invoice Date","Due Date","Customer","Phone","Company","Gross Subtotal","Promo Code","Discount","Net Subtotal","VAT Rate","VAT Amount","Total","Currency","Status","Payment Method","Payment Reference"];
    const lines = [headers.map(csvCell).join(",")].concat(invoices.map(row =>
      [row.invoice_number,row.invoice_date,row.due_date,row.customer_name,row.customer_phone,row.billing_company,row.gross_subtotal??row.subtotal,row.discount_code,row.discount_amount,row.subtotal,row.vat_rate,row.vat_amount,row.total_amount,row.currency,row.status,row.payment_method,row.payment_reference]
        .map(csvCell).join(",")
    ));
    const blob = new Blob(["\uFEFF" + lines.join("\r\n")], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url; link.download = "YESBOSS-Invoice-Register.csv";
    document.body.appendChild(link); link.click(); link.remove(); URL.revokeObjectURL(url);
  }

  function checkDashboard() {
    if (allowed()) ensurePanel();
  }
  document.addEventListener("DOMContentLoaded", () => {
    const observer = new MutationObserver(checkDashboard);
    observer.observe(document.body, { childList: true, subtree: true });
    checkDashboard();
  });
})();
