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
    db.from("invoices").select("invoice_number,invoice_date,due_date,status,subtotal,vat_rate,vat_amount,total_amount,currency").gte("invoice_date",start).lte("invoice_date",end).limit(2000),
    db.from("driver_payroll").select("pay_period,net_payable,amount_paid").gte("pay_period",payrollStart).lte("pay_period",payrollEnd).limit(2000),
    db.from("staff_payroll").select("pay_period,net_payable,amount_paid").gte("pay_period",payrollStart).lte("pay_period",payrollEnd).limit(2000),
    db.from("finance_transactions").select("transaction_date,transaction_type,amount").gte("transaction_date",start).lte("transaction_date",end).limit(5000),
    db.from("expenses").select("expense_date,category,amount").gte("expense_date",start).lte("expense_date",end).limit(5000)
  ]);
  const failures=[invoices,driverPayroll,staffPayroll,transactions,expenses].filter(x=>x.error);
  if(failures.length){
    panel.innerHTML='<h3>Finance & Accounts Reports</h3><p class="message">Report could not load all sources: '+escapeText(failures.map(x=>x.error.message).join(" · "))+'</p>';
    return;
  }
  const allInvoices=invoices.data||[];
  const inv=allInvoices.filter(x=>!x.currency||["AED","UAE DIRHAM","DIRHAM","DHS","د.إ"].includes(String(x.currency).trim().toUpperCase()));
  const excludedCurrency=allInvoices.length-inv.length;
  const dp=driverPayroll.data||[],sp=staffPayroll.data||[];
  const today=yesbossReportToday();
  const invoiceTotal=inv.reduce((n,x)=>n+Number(x.total_amount||0),0);
  const invoicedVat=inv.reduce((n,x)=>n+Number(x.vat_amount||0),0);
  const paidInv=inv.filter(x=>x.status==="paid");
  const openInv=inv.filter(x=>["draft","sent"].includes(x.status));
  const paidVat=paidInv.reduce((n,x)=>n+Number(x.vat_amount||0),0);
  const openVat=openInv.reduce((n,x)=>n+Number(x.vat_amount||0),0);
  const receivable=openInv.reduce((n,x)=>n+Number(x.total_amount||0),0);
  const overdue=openInv.filter(x=>x.due_date&&x.due_date<today&&x.due_date!=="").reduce((n,x)=>n+Number(x.total_amount||0),0);
  const driverDue=dp.reduce((n,x)=>n+Math.max(0,Number(x.net_payable||0)-Number(x.amount_paid||0)),0);
  const staffDue=sp.reduce((n,x)=>n+Math.max(0,Number(x.net_payable||0)-Number(x.amount_paid||0)),0);
  const driverPaid=dp.reduce((n,x)=>n+Number(x.amount_paid||0),0);
  const staffPaid=sp.reduce((n,x)=>n+Number(x.amount_paid||0),0);
  const cashIncome=Number(document.getElementById("ledgerIncome")?.textContent||0);
  const cashOut=Number(document.getElementById("ledgerOutgoing")?.textContent||0);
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
    ["Net ledger cash movement",yesbossReportMoney(netCash)]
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
    '<p class="muted">Management report only. VAT figures are invoice summaries, not an FTA return or tax advice. Paid invoice receipts appear in ledger cash income; invoice totals and receivables are also shown separately for reconciliation. Payroll remains separate from cash ledger totals. Non-AED invoices are excluded from AED totals. Ageing includes overdue invoices only; future-due invoices are not overdue.</p>';
  document.getElementById("financeReportsExport")?.addEventListener("click",()=>{
    const rows=reportRows.map(x=>[x[0],Number(String(x[1]).replace(/,/g,""))]);
    rows.push(["Receivables ageing 0-30",aged[0]],["Receivables ageing 31-60",aged[1]],["Receivables ageing 61-90",aged[2]],["Receivables ageing over 90",aged[3]]);
    for(const [k,v] of categoryTotals)rows.push(["Expense: "+k,v]);
    yesbossExportExcel("YESBOSS-Finance-Management-Report-"+start+"-to-"+end+".xlsx","Management Report",["Metric","AED"],rows);
  });
}

// Finance report security and reporting rules validated in the dedicated report test suite.
