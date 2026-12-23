/* YESBOSS Stage 5: read-only finance reconciliation snapshot. */
(() => {
  "use strict";

  const PAGE_SIZE = 500;
  const MAX_ROWS = 10000;
  let observer = null;
  let activePanel = null;
  let refreshInFlight = false;

  function money(value) {
    const n = Number(value);
    return Number.isFinite(n)
      ? new Intl.NumberFormat("en-AE", { style: "currency", currency: "AED", minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n)
      : "AED 0.00";
  }

  function amount(value) {
    const n = Number(value);
    return Number.isFinite(n) ? n : 0;
  }

  function escape(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    }[char]));
  }

  function monthBounds(start, end) {
    const validDate = value => {
      const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value || "");
      if (!match) return false;
      const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
      return date.getUTCFullYear() === Number(match[1]) &&
        date.getUTCMonth() === Number(match[2]) - 1 &&
        date.getUTCDate() === Number(match[3]);
    };
    if (!validDate(start) || !validDate(end) || start > end) return null;
    const monthStart = start.slice(0, 7) + "-01";
    const [year, month] = end.slice(0, 7).split("-").map(Number);
    if (!year || month < 1 || month > 12) return null;
    const monthEnd = new Date(Date.UTC(year, month, 0)).toISOString().slice(0, 10);
    return { start: monthStart, end: monthEnd };
  }

  function summarize(rows, field) {
    return (rows || []).reduce((total, row) => total + amount(row?.[field]), 0);
  }

  async function fetchPages(table, columns, dateField, start, end) {
    const rows = [];
    for (let offset = 0; offset < MAX_ROWS; offset += PAGE_SIZE) {
      const { data, error } = await db.from(table).select(columns)
        .gte(dateField, start).lte(dateField, end)
        .order(dateField, { ascending: true }).order("id", { ascending: true })
        .range(offset, Math.min(offset + PAGE_SIZE - 1, MAX_ROWS - 1));
      if (error) return { rows: null, error, truncated: false };
      const page = data || [];
      rows.push(...page);
      if (page.length < PAGE_SIZE) return { rows, error: null, truncated: false };
    }
    const probe = await db.from(table).select("id")
      .gte(dateField, start).lte(dateField, end)
      .order(dateField, { ascending: true }).order("id", { ascending: true })
      .range(MAX_ROWS, MAX_ROWS);
    if (probe.error) return { rows: null, error: probe.error, truncated: false };
    return { rows, error: null, truncated: Boolean((probe.data || []).length) };
  }

  function ensurePanel() {
    const host = document.getElementById("financeManagement");
    if (!host || document.getElementById("financeOperationsSnapshot")) return;
    const panel = document.createElement("section");
    panel.className = "card";
    panel.id = "financeOperationsSnapshot";
    panel.style.marginTop = "18px";
    panel.innerHTML = `
      <div class="topline">
        <div><h3>Finance Reconciliation Snapshot</h3><p class="muted">Read-only overview of recorded income, expenses, fleet costs, invoices and payroll.</p></div>
        <button type="button" class="secondary" id="financeOpsRefresh">REFRESH SNAPSHOT</button>
      </div>
      <p class="muted" id="financeOpsRange"></p>
      <div class="stats" id="financeOpsStats" aria-live="polite">
        <div class="stat"><span>Recorded Income</span><strong>—</strong></div>
        <div class="stat"><span>Expenses</span><strong>—</strong></div>
        <div class="stat"><span>Fuel</span><strong>—</strong></div>
        <div class="stat"><span>Maintenance</span><strong>—</strong></div>
        <div class="stat"><span>Salik</span><strong>—</strong></div>
        <div class="stat"><span>Invoice Receivables</span><strong>—</strong></div>
        <div class="stat"><span>Driver Payroll Due</span><strong>—</strong></div>
        <div class="stat"><span>Staff Payroll Due</span><strong>—</strong></div>
      </div>
      <p class="muted" id="financeOpsNotice">Choose a date range and refresh to load the snapshot.</p>
      <div class="table-wrap"><table><thead><tr><th>Source</th><th>Records</th><th>Total (AED)</th><th>Result</th></tr></thead><tbody id="financeOpsSources"><tr><td colspan="4">Not loaded.</td></tr></tbody></table></div>
      <p class="muted">Important: source totals are kept separate to avoid double-counting entries that may also appear in the expenses ledger. This snapshot is an operational overview, not a tax filing or audited statement.</p>
    `;
    host.appendChild(panel);
    panel.querySelector("#financeOpsRefresh")?.addEventListener("click", refresh);
    activePanel = panel;
    refresh();
  }

  function showStatCards(stats) {
    const node = activePanel?.querySelector("#financeOpsStats");
    if (!node) return;
    const entries = [
      ["Manual Income", stats.income],
      ["Platform Net Revenue", stats.platformRevenue],
      ["Expenses", stats.expenses],
      ["Manual Fuel", stats.manualFuel],
      ["Imported Fuel", stats.importedFuel],
      ["Maintenance", stats.maintenance],
      ["Salik", stats.salik],
      ["Invoice Receivables", stats.receivables],
      ["Driver Payroll Due", stats.driverDue],
      ["Staff Payroll Due", stats.staffDue]
    ];
    node.innerHTML = entries.map(([label, value]) => {
      const display = value === null ? "Unavailable" : typeof value === "string" ? value : money(value);
      return '<div class="stat"><span>' + escape(label) + '</span><strong>' + escape(display) + '</strong></div>';
    }).join("");
  }

  async function refresh() {
    if (refreshInFlight || !activePanel || !db || !currentProfile ||
        !["admin", "manager"].includes(String(currentProfile.role || "").toLowerCase()) ||
        currentProfile.is_active !== true) return;
    const start = document.getElementById("expenseStartDate")?.value;
    const end = document.getElementById("expenseEndDate")?.value;
    const bounds = monthBounds(start, end);
    const notice = activePanel.querySelector("#financeOpsNotice");
    const sourceRows = activePanel.querySelector("#financeOpsSources");
    const range = activePanel.querySelector("#financeOpsRange");
    if (!bounds) {
      if (notice) notice.textContent = "Choose a valid date range in Finance & Expense Management first.";
      return;
    }
    refreshInFlight = true;
    const button = activePanel.querySelector("#financeOpsRefresh");
    if (button) button.disabled = true;
    if (notice) notice.textContent = "Loading finance records…";
    if (range) range.textContent = "Reporting period: " + start + " to " + end + " · Payroll period: " + bounds.start + " to " + bounds.end;
    const specs = [
      ["Income ledger", "finance_transactions", "id,transaction_date,transaction_type,amount", "transaction_date", start, end, "amount"],
      ["Platform trip settlements", "platform_trip_transactions", "id,transaction_date,net_amount,currency,platform", "transaction_date", start, end, "net_amount"],
      ["Expenses", "expenses", "id,expense_date,amount", "expense_date", start, end, "amount"],
      ["Manual fuel logs", "fuel_logs", "id,fuel_date,amount,quantity_liters", "fuel_date", start, end, "amount"],
      ["Imported fuel transactions", "fuel_transactions", "id,transaction_at,total_amount,litres", "transaction_at", start + "T00:00:00+04:00", end + "T23:59:59.999999+04:00", "total_amount"],
      ["Maintenance", "maintenance_records", "id,service_date,amount", "service_date", start, end, "amount"],
      ["Salik transactions", "salik_transactions", "id,transaction_at,amount", "transaction_at", start + "T00:00:00+04:00", end + "T23:59:59+04:00", "amount"],
      ["Invoices", "invoices", "id,invoice_date,status,total_amount", "invoice_date", start, end, "total_amount"],
      ["Driver payroll", "driver_payroll", "id,pay_period,net_payable,amount_paid", "pay_period", bounds.start, bounds.end, "net_payable"],
      ["Staff payroll", "staff_payroll", "id,pay_period,net_payable,amount_paid", "pay_period", bounds.start, bounds.end, "net_payable"]
    ];
    try {
      const results = await Promise.all(specs.map(spec => fetchPages(spec[1], spec[2], spec[3], spec[4], spec[5])));
      const byName = new Map();
      const rows = [];
      for (let i = 0; i < specs.length; i++) {
        const [label, table, , , , , field] = specs[i];
        const result = results[i];
        byName.set(table, result);
        if (result.error) {
          rows.push("<tr><td>" + escape(label) + "</td><td>—</td><td>—</td><td>Unavailable: " + escape(result.error.message || "query failed") + "</td></tr>");
        } else {
          rows.push("<tr><td>" + escape(label) + "</td><td>" + result.rows.length + "</td><td>" + escape(money(summarize(result.rows, field))) + "</td><td>" + (result.truncated ? "Limit reached — refine date range" : "Loaded") + "</td></tr>");
        }
      }
      if (sourceRows) sourceRows.innerHTML = rows.join("");
      const ok = table => byName.get(table)?.rows || [];
      const invoices = ok("invoices").filter(row => !["paid", "void", "cancelled", "refunded"].includes(String(row.status || "").toLowerCase()));
      const failed = table => Boolean(byName.get(table)?.error);
      const stats = {
        income: failed("finance_transactions") ? null : summarize(ok("finance_transactions").filter(row => ["income", "revenue", "payment_received"].includes(String(row.transaction_type || "").toLowerCase())), "amount"),
        platformRevenue: failed("platform_trip_transactions") ? null : summarize(ok("platform_trip_transactions").filter(row => !row.currency || String(row.currency).toUpperCase() === "AED"), "net_amount"),
        expenses: failed("expenses") ? null : summarize(ok("expenses"), "amount"),
        manualFuel: failed("fuel_logs") ? null : summarize(ok("fuel_logs"), "amount"),
        importedFuel: failed("fuel_transactions") ? null : summarize(ok("fuel_transactions"), "total_amount"),
        maintenance: failed("maintenance_records") ? null : summarize(ok("maintenance_records"), "amount"),
        salik: failed("salik_transactions") ? null : summarize(ok("salik_transactions"), "amount"),
        receivables: failed("invoices") ? null : summarize(invoices, "total_amount"),
        driverDue: failed("driver_payroll") ? null : ok("driver_payroll").reduce((sum, row) => sum + Math.max(0, amount(row.net_payable) - amount(row.amount_paid)), 0),
        staffDue: failed("staff_payroll") ? null : ok("staff_payroll").reduce((sum, row) => sum + Math.max(0, amount(row.net_payable) - amount(row.amount_paid)), 0)
      };
      showStatCards(stats);
      const failures = results.filter(result => result.error).length;
      const capped = results.filter(result => result.truncated).length;
      if (notice) notice.textContent = failures
        ? failures + " source(s) could not be read. Check the source status table; unavailable sources are not counted as zero."
        : capped
          ? capped + " source(s) reached the " + MAX_ROWS.toLocaleString() + "-row safety cap. Narrow the date range for a complete result."
          : "All available finance sources loaded. Fuel, manual income and platform settlements are shown separately; non-AED platform settlements are excluded from AED totals.";
    } catch (error) {
      if (notice) notice.textContent = "Snapshot failed safely: " + (error?.message || String(error));
      if (sourceRows) sourceRows.innerHTML = '<tr><td colspan="4">The snapshot could not be completed. No records were changed.</td></tr>';
    } finally {
      refreshInFlight = false;
      if (button) button.disabled = false;
    }
  }

  function canView() {
    return typeof currentProfile !== "undefined" && currentProfile?.is_active === true &&
      ["admin", "manager"].includes(String(currentProfile.role || "").toLowerCase());
  }

  function checkDashboard() {
    if (!canView()) return;
    ensurePanel();
  }

  document.addEventListener("DOMContentLoaded", () => {
    observer = new MutationObserver(checkDashboard);
    observer.observe(document.body, { childList: true, subtree: true });
    checkDashboard();
  });
})();
