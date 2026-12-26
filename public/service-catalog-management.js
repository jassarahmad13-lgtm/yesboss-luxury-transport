/* YESBOSS office manager for customer-facing ride services, packages and AED prices. */
(() => {
  "use strict";

  const allowed = () => {
    const role = String(currentProfile?.role || "").toLowerCase();
    return !!currentUser && ["admin", "manager", "office"].includes(role);
  };

  const byId = id => document.getElementById(id);
  const clean = value => String(value ?? "").trim();

  function syncPriceMode() {
    const mode = byId("yesbossCatalogPriceMode");
    const amount = byId("yesbossCatalogPriceAmount");
    if (!mode || !amount) return;
    const fixed = mode.value === "fixed";
    amount.disabled = !fixed;
    amount.required = fixed;
    if (!fixed) amount.value = "";
  }

  function setMessage(text, isError = false) {
    const target = byId("yesbossCatalogAdminMessage");
    if (!target) return;
    target.textContent = text;
    target.dataset.state = isError ? "error" : "success";
  }

  function renderRows(rows) {
    const target = byId("yesbossCatalogAdminList");
    if (!target) return;
    if (!rows.length) {
      target.innerHTML = '<p class="muted">No customer service items have been added yet.</p>';
      return;
    }
    target.innerHTML = '<div class="yb-catalog-admin-grid">' + rows.map(row => {
      const price = row.price_mode === "fixed" && row.price_amount !== null
        ? "AED " + Number(row.price_amount).toFixed(2)
        : "Price on request";
      const features = Array.isArray(row.features) ? row.features : [];
      return '<article class="yb-catalog-admin-item">' +
        '<div class="yb-catalog-admin-head"><span class="yb-catalog-type">' + escapeText(String(row.item_type).replaceAll("_"," ").toUpperCase()) + '</span>' +
        '<span class="yb-catalog-state ' + (row.active ? 'is-active' : 'is-inactive') + '">' + (row.active ? 'ACTIVE' : 'HIDDEN') + '</span></div>' +
        '<h4>' + escapeText(row.name) + '</h4><p class="yb-catalog-code">' + escapeText(row.code) + '</p>' +
        (row.description ? '<p>' + escapeText(row.description) + '</p>' : '') +
        '<strong class="yb-catalog-price">' + escapeText(price) + '</strong>' +
        (features.length ? '<ul>' + features.map(item => '<li>' + escapeText(item) + '</li>').join("") + '</ul>' : '') +
        '<button type="button" class="secondary" data-edit-catalog-id="' + escapeText(row.id) + '">EDIT ITEM</button></article>';
    }).join("") + '</div>';
    target.querySelectorAll("[data-edit-catalog-id]").forEach(button => {
      button.addEventListener("click", () => editYesbossServiceCatalogItem(button.dataset.editCatalogId));
    });
  }

  async function loadYesbossServiceCatalogAdmin() {
    if (!allowed()) {
      setMessage("Only active YESBOSS Office, Manager or Admin accounts can manage customer pricing.", true);
      return;
    }
    const target = byId("yesbossCatalogAdminList");
    if (target) target.innerHTML = '<p class="muted">Loading company service catalogue…</p>';
    try {
      const { data, error } = await db.from("yesboss_service_catalog")
        .select("id,item_type,code,name,description,features,price_amount,price_currency,price_mode,active,display_order,updated_at")
        .order("item_type", { ascending: true })
        .order("display_order", { ascending: true })
        .order("name", { ascending: true });
      if (error) throw error;
      window.yesbossServiceCatalogAdminRows = Array.isArray(data) ? data : [];
      renderRows(window.yesbossServiceCatalogAdminRows);
      setMessage(window.yesbossServiceCatalogAdminRows.length + " customer service item(s) loaded.");
      syncPriceMode();
    } catch (error) {
      console.error("YESBOSS service catalogue manager:", error);
      if (target) target.innerHTML = '<p class="muted">The customer service catalogue could not be loaded.</p>';
      setMessage(error?.message || "Could not load the service catalogue.", true);
    }
  }

  function editYesbossServiceCatalogItem(id) {
    if (!allowed()) return;
    const row = (window.yesbossServiceCatalogAdminRows || []).find(item => String(item.id) === String(id));
    if (!row) return;
    byId("yesbossCatalogItemId").value = row.id;
    byId("yesbossCatalogItemType").value = row.item_type;
    byId("yesbossCatalogCode").value = row.code;
    byId("yesbossCatalogName").value = row.name || "";
    byId("yesbossCatalogOrder").value = String(row.display_order ?? 100);
    byId("yesbossCatalogPriceMode").value = row.price_mode || "quote";
    byId("yesbossCatalogPriceAmount").value = row.price_amount === null ? "" : String(row.price_amount);
    byId("yesbossCatalogActive").value = String(!!row.active);
    byId("yesbossCatalogDescription").value = row.description || "";
    byId("yesbossCatalogFeatures").value = Array.isArray(row.features) ? row.features.join("\n") : "";
    byId("yesbossCatalogItemType").disabled = true;
    byId("yesbossCatalogCode").disabled = true;
    byId("yesbossCatalogFormTitle").textContent = "Edit " + row.name;
    byId("yesbossCatalogSaveButton").textContent = "SAVE CHANGES";
    syncPriceMode();
    byId("yesbossCatalogName")?.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  function resetYesbossServiceCatalogForm() {
    const form = byId("yesbossCatalogAdminForm");
    if (!form) return;
    form.reset();
    byId("yesbossCatalogItemId").value = "";
    byId("yesbossCatalogItemType").disabled = false;
    byId("yesbossCatalogCode").disabled = false;
    byId("yesbossCatalogOrder").value = "100";
    byId("yesbossCatalogPriceMode").value = "quote";
    byId("yesbossCatalogActive").value = "true";
    byId("yesbossCatalogFormTitle").textContent = "Add a Customer Service Item";
    byId("yesbossCatalogSaveButton").textContent = "SAVE CUSTOMER ITEM";
    syncPriceMode();
    setMessage("Ready to add a customer service item.");
  }

  async function saveYesbossServiceCatalogItem(event) {
    event.preventDefault();
    if (!allowed()) {
      setMessage("Only active YESBOSS Office, Manager or Admin accounts can manage customer pricing.", true);
      return;
    }
    const id = clean(byId("yesbossCatalogItemId").value);
    const itemType = byId("yesbossCatalogItemType").value;
    const code = clean(byId("yesbossCatalogCode").value).toLowerCase();
    const name = clean(byId("yesbossCatalogName").value);
    const priceMode = byId("yesbossCatalogPriceMode").value;
    const amountText = clean(byId("yesbossCatalogPriceAmount").value);
    const priceAmount = priceMode === "fixed" ? Number(amountText) : null;
    const displayOrder = Number(byId("yesbossCatalogOrder").value || 100);
    const features = byId("yesbossCatalogFeatures").value.split(/\r?\n/).map(clean).filter(Boolean).slice(0,30);
    if (!["service","package","extra"].includes(itemType) || !/^[a-z0-9_]{2,64}$/.test(code) || name.length < 2 || name.length > 80) {
      setMessage("Check the item category, system code and customer display name.", true);
      return;
    }
    if (!["fixed","quote"].includes(priceMode) || (priceMode === "fixed" && (!Number.isFinite(priceAmount) || priceAmount <= 0 || priceAmount > 1000000))) {
      setMessage("Enter a valid company-approved AED price, or choose Price on Request.", true);
      return;
    }
    if (!Number.isInteger(displayOrder) || displayOrder < 0 || displayOrder > 9999) {
      setMessage("Display order must be a whole number from 0 to 9999.", true);
      return;
    }
    const payload = {
      item_type: itemType,
      code,
      name,
      description: clean(byId("yesbossCatalogDescription").value) || null,
      features,
      price_mode: priceMode,
      price_amount: priceAmount,
      price_currency: "AED",
      active: byId("yesbossCatalogActive").value === "true",
      display_order: displayOrder
    };
    const button = byId("yesbossCatalogSaveButton");
    button.disabled = true;
    button.textContent = "SAVING…";
    setMessage("Saving company service settings…");
    try {
      const result = id
        ? await db.from("yesboss_service_catalog").update(payload).eq("id", id)
        : await db.from("yesboss_service_catalog").insert(payload);
      if (result.error) throw result.error;
      resetYesbossServiceCatalogForm();
      await loadYesbossServiceCatalogAdmin();
      setMessage("Customer service item saved. Customers will see the updated active catalogue.");
    } catch (error) {
      console.error("YESBOSS service catalogue save:", error);
      setMessage(error?.message || "Could not save this customer service item.", true);
    } finally {
      if (button?.isConnected) {
        button.disabled = false;
        button.textContent = byId("yesbossCatalogItemId")?.value ? "SAVE CHANGES" : "SAVE CUSTOMER ITEM";
      }
    }
  }

  window.loadYesbossServiceCatalogAdmin = loadYesbossServiceCatalogAdmin;
  window.editYesbossServiceCatalogItem = editYesbossServiceCatalogItem;
  window.resetYesbossServiceCatalogForm = resetYesbossServiceCatalogForm;
  window.saveYesbossServiceCatalogItem = saveYesbossServiceCatalogItem;
  document.addEventListener("change", event => {
    if (event.target?.id === "yesbossCatalogPriceMode") syncPriceMode();
  });
})();
