/* YESBOSS Finance & Accounts management reports. AED reporting only; not a tax filing. */
function yesbossReportMoney(value){
  return Number(value||0).toLocaleString("en-AE",{minimumFractionDigits:2,maximumFractionDigits:2});
}
function yesbossReportToday(){
  return new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Dubai"}).format(new Date());
}
function yesbossReportMonthEnd(value){
  const match=String(value||"").slice(0,7).match(/^(\d{4})-(\d{2})$/);
  if(!match)return "";
  const year=Number(match[1]),month=Number(match[2]);
  if(month<1||month>12)return "";
  return new Date(Date.UTC(year,month,0)).toISOString().slice(0,10);
}
function yesbossReportDaysBetween(a,b){
  const start=new Date(String(a).slice(0,10)+"T00:00:00Z");
  const end=new Date(String(b).slice(0,10)+"T00:00:00Z");
  return Math.floor((end-start)/86400000);
}
/* Finance report pagination: stable keys + an explicit cap, never silently accept API truncation. */
async function yesbossFetchFinanceReportPages(buildPage, maxRows = 20000, pageSize = 1000) {
  const rows = [];
  for (let offset = 0; offset < maxRows; offset += pageSize) {
    const { data, error } = await buildPage(offset, Math.min(offset + pageSize - 1, maxRows - 1));
    if (error) return { data: null, error, truncated: false };
    const page = data || [];
    rows.push(...page);
    if (page.length < Math.min(pageSize, maxRows - offset)) return { data: rows, error: null, truncated: false };
  }
  const probe = await buildPage(maxRows, maxRows);
  if (probe.error) return { data: null, error: probe.error, truncated: false };
  return { data: rows, error: null, truncated: Boolean((probe.data || []).length) };
}
function yesbossReportNumber(value) {
  if (typeof value === "number") return Number.isFinite(value) ? value : 0;
  let raw = String(value ?? "").trim();
  if (!raw) return 0;
  const negative = raw.startsWith("(") && raw.endsWith(")");
  raw = raw.replace(/[()]/g, "").replace(/(?:AED|د\.إ)/gi, "").replace(/[\s,\u00a0]/g, "");
  const parsed = Number(raw);
  return Number.isFinite(parsed) ? (negative ? -Math.abs(parsed) : parsed) : 0;
}

async function loadFinanceReports(start,end){
  if(typeof isYesbossInvoiceManager!=="function"||!isYesbossInvoiceManager())return;
  const ledger=document.getElementById("ledgerRows");
  if(!ledger)return;
  let panel=document.getElementById("financeReportsPanel");
  if(!panel){
    panel=document.createElement("section");
    panel.id="financeReportsPanel";
    panel.className="card";
    panel.style.marginTop="16px";
    ledger.closest(".table-wrap")?.insertAdjacentElement("afterend",panel);
  }
  if(!panel)return;
  panel.innerHTML='<h3>Finance & Accounts Reports</h3><p class="muted">Preparing management summaries…</p>';
  const payrollStart=start.slice(0,7)+"-01";
  const payrollEnd=yesbossReportMonthEnd(end);
  if(!payrollEnd){panel.innerHTML='<h3>Finance & Accounts Reports</h3><p class="message">Invalid payroll reporting month.</p>';return;}
  const [invoices,driverPayroll,staffPayroll,transactions,expenses]=await Promise.all([
    yesbossFetchFinanceReportPages((from,to)=>db.from("invoices").select("invoice_number,invoice_date,due_date,status,subtotal,vat_rate,vat_amount,total_amount,currency").gte("invoice_date",start).lte("invoice_date",end).order("invoice_date").order("invoice_number").range(from,to)),
    yesbossFetchFinanceReportPages((from,to)=>db.from("driver_payroll").select("driver_id,pay_period,net_payable,amount_paid").gte("pay_period",payrollStart).lte("pay_period",payrollEnd).order("pay_period").order("driver_id").range(from,to)),
    yesbossFetchFinanceReportPages((from,to)=>db.from("staff_payroll").select("staff_id,pay_period,net_payable,amount_paid").gte("pay_period",payrollStart).lte("pay_period",payrollEnd).order("pay_period").order("staff_id").range(from,to)),
    yesbossFetchFinanceReportPages((from,to)=>db.from("finance_transactions").select("id,transaction_date,transaction_type,amount").gte("transaction_date",start).lte("transaction_date",end).order("transaction_date").order("id").range(from,to)),
    yesbossFetchFinanceReportPages((from,to)=>db.from("expenses").select("id,expense_date,category,amount").gte("expense_date",start).lte("expense_date",end).order("expense_date").order("id").range(from,to))
  ]);
  const failures=[invoices,driverPayroll,staffPayroll,transactions,expenses].filter(x=>x.error);
  if(failures.length){
    panel.innerHTML='<h3>Finance & Accounts Reports</h3><p class="message">Report could not load all sources: '+escapeText(failures.map(x=>x.error.message).join(" · "))+'</p>';
    return;
  }
  const truncatedSources=[invoices,driverPayroll,staffPayroll,transactions,expenses].filter(x=>x.truncated);
  const allInvoices=invoices.data||[];
  const inv=allInvoices.filter(x=>!x.currency||["AED","UAE DIRHAM","DIRHAM","DHS","د.إ"].includes(String(x.currency).trim().toUpperCase()));
  const excludedCurrency=allInvoices.length-inv.length;
  const dp=driverPayroll.data||[],sp=staffPayroll.data||[];
  const today=yesbossReportToday();
  const invoiceTotal=inv.reduce((n,x)=>n+Number(x.total_amount||0),0);
  const invoicedVat=inv.reduce((n,x)=>n+Number(x.vat_amount||0),0);
  const paidInv=inv.filter(x=>String(x.status||"").toLowerCase()==="paid");
  const openInv=inv.filter(x=>!["paid","void","cancelled","refunded"].includes(String(x.status||"").toLowerCase()));
  const paidVat=paidInv.reduce((n,x)=>n+Number(x.vat_amount||0),0);
  const openVat=openInv.reduce((n,x)=>n+Number(x.vat_amount||0),0);
  const receivable=openInv.reduce((n,x)=>n+Number(x.total_amount||0),0);
  const overdue=openInv.filter(x=>x.due_date&&x.due_date<today&&x.due_date!=="").reduce((n,x)=>n+Number(x.total_amount||0),0);
  const driverDue=dp.reduce((n,x)=>n+Math.max(0,Number(x.net_payable||0)-Number(x.amount_paid||0)),0);
  const staffDue=sp.reduce((n,x)=>n+Math.max(0,Number(x.net_payable||0)-Number(x.amount_paid||0)),0);
  const driverPaid=dp.reduce((n,x)=>n+Number(x.amount_paid||0),0);
  const staffPaid=sp.reduce((n,x)=>n+Number(x.amount_paid||0),0);
  const cashIncome=yesbossReportNumber(document.getElementById("ledgerIncome")?.textContent);
  const cashOut=yesbossReportNumber(document.getElementById("ledgerOutgoing")?.textContent);
  const netCash=cashIncome-cashOut;
  const aged=[0,0,0,0];
  for(const x of openInv){
    if(!x.due_date||x.due_date>=today)continue;
    const days=yesbossReportDaysBetween(x.due_date,today);
    aged[days<=30?0:days<=60?1:days<=90?2:3]+=Number(x.total_amount||0);
  }
  const categoryTotals=new Map();
  for(const x of (expenses.data||[])){
    const key=x.category||"Uncategorised";
    categoryTotals.set(key,(categoryTotals.get(key)||0)+Number(x.amount||0));
  }
  const expenseRows=[...categoryTotals.entries()].sort((a,b)=>b[1]-a[1]).map(([k,v])=>'<tr><td>'+escapeText(k)+'</td><td>'+yesbossReportMoney(v)+'</td></tr>').join("");
  const reportRows=[
    ["Invoices issued",yesbossReportMoney(invoiceTotal)],
    ["Invoices paid",yesbossReportMoney(paidInv.reduce((n,x)=>n+Number(x.total_amount||0),0))],
    ["Accounts receivable",yesbossReportMoney(receivable)],
    ["Overdue receivables",yesbossReportMoney(overdue)],
    ["VAT on invoices (not a filed return)",yesbossReportMoney(invoicedVat)],
    ["VAT on paid invoices",yesbossReportMoney(paidVat)],
    ["VAT on unpaid invoices",yesbossReportMoney(openVat)],
    ["Driver payroll paid",yesbossReportMoney(driverPaid)],
    ["Driver payroll outstanding",yesbossReportMoney(driverDue)],
    ["Staff payroll paid",yesbossReportMoney(staffPaid)],
    ["Staff payroll outstanding",yesbossReportMoney(staffDue)],
    ["Ledger cash income",yesbossReportMoney(cashIncome)],
    ["Ledger cash outflow",yesbossReportMoney(cashOut)],
    ["Net ledger cash movement",yesbossReportMoney(netCash)],
    ["Recorded finance-entry income",yesbossReportMoney((transactions.data||[]).filter(x=>x.transaction_type==="income").reduce((n,x)=>n+Number(x.amount||0),0))],
    ["Recorded finance-entry outflow",yesbossReportMoney((transactions.data||[]).filter(x=>["bill","driver_payout","other","expense"].includes(x.transaction_type)).reduce((n,x)=>n+Number(x.amount||0),0))],
    ["Recorded finance-entry refunds",yesbossReportMoney((transactions.data||[]).filter(x=>x.transaction_type==="refund").reduce((n,x)=>n+Number(x.amount||0),0))]
  ];
  panel.innerHTML='<div class="topline"><div><h3>Finance & Accounts Reports</h3><p class="muted">Period: '+escapeText(start)+' to '+escapeText(end)+' · AED</p></div><button type="button" class="secondary" id="financeReportsExport">EXPORT REPORT</button></div>'+
    '<div class="stats">'+
    '<div class="stat"><span>Receivables</span><strong>'+yesbossReportMoney(receivable)+'</strong></div>'+
    '<div class="stat"><span>Overdue invoices</span><strong>'+yesbossReportMoney(overdue)+'</strong></div>'+
    '<div class="stat"><span>Net ledger cash</span><strong>'+yesbossReportMoney(netCash)+'</strong></div>'+
    '<div class="stat"><span>Payroll outstanding</span><strong>'+yesbossReportMoney(driverDue+staffDue)+'</strong></div></div>'+
    '<div class="form-grid"><div><h4>Management Summary</h4><div class="table-wrap"><table><tbody>'+reportRows.map(x=>'<tr><td>'+escapeText(x[0])+'</td><td>'+x[1]+'</td></tr>').join("")+'</tbody></table></div></div>'+
    '<div><h4>Receivables Ageing</h4><div class="table-wrap"><table><thead><tr><th>Due age</th><th>Amount AED</th></tr></thead><tbody>'+
    ['0–30 days','31–60 days','61–90 days','Over 90 days'].map((x,i)=>'<tr><td>'+x+'</td><td>'+yesbossReportMoney(aged[i])+'</td></tr>').join("")+
    '</tbody></table></div><h4>Expense by Category</h4><div class="table-wrap"><table><thead><tr><th>Category</th><th>Amount AED</th></tr></thead><tbody>'+ (expenseRows||'<tr><td colspan="2">No expenses.</td></tr>')+'</tbody></table></div></div></div>'+
    '<p class="muted">Management report only. VAT figures are invoice summaries, not an FTA return or tax advice. Paid invoice receipts appear in ledger cash income; invoice totals and receivables are also shown separately for reconciliation. Payroll remains separate from cash ledger totals. Non-AED invoices are excluded from AED totals. Ageing includes overdue invoices only; future-due invoices are not overdue.'+
    (truncatedSources.length ? ' Warning: one or more report sources exceeded 20,000 rows. Narrow the date range; figures may be incomplete.' : '')+'</p>';
  document.getElementById("financeReportsExport")?.addEventListener("click",()=>{
    const rows=reportRows.map(x=>[x[0],Number(String(x[1]).replace(/,/g,""))]);
    rows.push(["Receivables ageing 0-30",aged[0]],["Receivables ageing 31-60",aged[1]],["Receivables ageing 61-90",aged[2]],["Receivables ageing over 90",aged[3]]);
    for(const [k,v] of categoryTotals)rows.push(["Expense: "+k,v]);
    yesbossExportExcel("YESBOSS-Finance-Management-Report-"+start+"-to-"+end+".xlsx","Management Report",["Metric","AED"],rows);
  });
}

// Finance report security and reporting rules validated in the dedicated report test suite.
