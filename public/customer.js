/* YESBOSS customer self-service portal and office request inbox. */
function yesbossCustomerDubaiToday() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone:"Asia/Dubai", year:"numeric", month:"2-digit", day:"2-digit"
  }).format(new Date());
}

async function showCustomerDashboard(profile) {
  document.body.innerHTML = `
    ${appHeader()}
    <main class="container">
      <section class="card customer-portal-hero">
        <div class="topline"><div><p class="eyebrow">YESBOSS CUSTOMER PORTAL</p><h2>Welcome, ${escapeText(profile.full_name || "Customer")}</h2><p class="muted">Request a private chauffeur transfer and follow its progress.</p></div><button class="secondary" onclick="logoutUser()">LOG OUT</button></div>
      </section>
      <section class="card customer-form-card" id="customerRideSection">
        <h3>Request a Ride</h3>
        <form id="customerRideForm">
          <label>Your Name *</label><input id="customerRideName" required maxlength="100" autocomplete="name" value="${escapeText(profile.full_name || "")}">
          <label>Mobile / WhatsApp *</label><input id="customerRidePhone" required type="tel" inputmode="tel" autocomplete="tel" maxlength="30" value="${escapeText(profile.mobile || profile.phone || profile.phone_number || "")}" placeholder="+971 5X XXX XXXX">
          <label>Service Type *</label><select id="customerRideService"><option value="">Loading services...</option></select>
          <label>Pickup Location *</label><input id="customerRidePickup" required maxlength="300" autocomplete="street-address" placeholder="Hotel, airport or address">
          <label>Drop-off Location *</label><input id="customerRideDropoff" required maxlength="300" placeholder="Destination">
          <div class="form-grid">
            <div><label>Pickup Date *</label><input id="customerRideDate" required type="date"></div>
            <div><label>Pickup Time *</label><input id="customerRideTime" required type="time"></div>
          </div>
          <div class="form-grid">
            <div><label>Passengers</label><input id="customerRidePassengers" type="number" min="1" max="20" value="1"></div>
            <div><label>Vehicle Class</label><select id="customerRideVehicle"><option value="Sedan">Premium Sedan</option><option value="SUV">Luxury SUV</option><option value="Van">Family Van</option></select></div>
          </div>
          <div class="form-grid" id="customerHourlyFields" hidden>
            <div><label>Chauffeur Hours</label><select id="customerRideHours"><option value="2">2 hours</option><option value="3">3 hours</option><option value="4">4 hours</option><option value="5">5 hours</option><option value="6">6 hours</option><option value="8">8 hours</option><option value="10">10 hours</option><option value="12">12 hours</option></select></div>
          </div>
          <div class="form-grid" id="customerReturnFields" hidden>
            <div><label>Return Date (optional)</label><input id="customerRideReturnDate" type="date"></div>
            <div><label>Return Pickup Time</label><input id="customerRideReturnTime" type="time"></div>
            <div><label>Flight Number (if airport)</label><input id="customerRideFlight" maxlength="30" placeholder="e.g. EK 502"></div>
          </div>
          <label>Additional Stops (optional)</label><textarea id="customerRideStops" maxlength="1000" placeholder="Add one stop per line"></textarea>
          <label>Choose a specific company vehicle (optional)</label>
          <select id="customerRidePreferredVehicle"><option value="">Any available vehicle in this class</option></select>
          <section class="yb-customer-fleet-picker" aria-labelledby="ybCustomerFleetTitle">
            <div class="yb-package-heading"><p class="yb-customer-eyebrow">THE YESBOSS FLEET</p><h3 id="ybCustomerFleetTitle">Available vehicles</h3><p>Only active vehicles registered by YESBOSS are shown. Your final vehicle is subject to availability.</p></div>
            <div id="ybCustomerFleetCards"><p class="muted">Loading company fleet…</p></div>
          </section>
          <section class="yb-ride-package-picker" aria-labelledby="ybRidePackageTitle">
            <div class="yb-package-heading"><p class="yb-customer-eyebrow">CHOOSE YOUR EXPERIENCE</p><h3 id="ybRidePackageTitle">YESBOSS Service Packages</h3><p>Packages, inclusions and prices are managed by YESBOSS.</p></div>
            <div class="yb-package-grid" id="ybCustomerPackageOptions"><p class="muted">Loading available packages...</p></div>
            <p class="yb-package-disclaimer">A displayed price is the company-set package price only. Extras, route surcharges, waiting time and final fare are confirmed by YESBOSS before booking acceptance. If no price is set, the option is quote-only.</p>
          </section>
          <fieldset class="yb-ride-extras"><legend>Optional extras</legend><div id="ybCustomerExtraOptions"><p class="muted">Loading available extras...</p></div></fieldset>
          <section class="yb-customer-price-summary" aria-live="polite"><h3>Estimated Price</h3><div id="ybCustomerPriceSummary">Prices are loading...</div><p class="muted">This is an estimate from company-set catalogue prices. Any quote-only item requires an office quotation; final fare is confirmed by YESBOSS.</p></section>
          <section class="yb-customer-promo-box"><p class="yb-customer-eyebrow">SPECIAL OFFER</p><label for="customerRidePromoCode">Promo code</label><div class="yb-promo-entry"><input id="customerRidePromoCode" maxlength="32" autocomplete="off" placeholder="ENTER PROMO CODE"><button type="button" class="secondary" id="customerRidePromoApply">CHECK CODE</button></div><p class="message" id="customerRidePromoMessage" role="status">Check your code here. YESBOSS office approval is required before any discount is applied to the final fare.</p></section>
          <p class="muted">Your preferred model is subject to fleet availability. The YESBOSS office will confirm the vehicle and final fare.</p>
          <label>Additional Details</label><textarea id="customerRideNotes" maxlength="1000" placeholder="Flight number, luggage or special requests"></textarea>
          <button type="submit" id="customerRideSubmit">SEND RIDE REQUEST</button>
          <p class="message" id="customerRideMessage"></p>
        </form>
      </section>
      <section class="card" id="customerRequestsSection">
        <div class="topline"><h3>My Ride Requests</h3><button class="secondary" onclick="loadMyCustomerRequests()">REFRESH</button></div>
        <div id="myCustomerRequests">Loading...</div>
      </section>
    </main>`;
  const form = document.getElementById("customerRideForm");
  const dateInput = document.getElementById("customerRideDate");
  if (dateInput) {
    const today = yesbossCustomerDubaiToday();
    dateInput.min = today;
    dateInput.value = today;
  }
  const timeInput = document.getElementById("customerRideTime");
  if (timeInput) timeInput.value = "09:00";
  const serviceInput = document.getElementById("customerRideService");
  const updateServiceFields = () => {
    const service = serviceInput?.value || "Point-to-point";
    const hourly = document.getElementById("customerHourlyFields");
    const returning = document.getElementById("customerReturnFields");
    if (hourly) hourly.hidden = service !== "hourly_chauffeur";
    if (returning) returning.hidden = !["airport_transfer","point_to_point"].includes(service);
    const returnDate = document.getElementById("customerRideReturnDate");
    if (returnDate) returnDate.min = dateInput?.value || yesbossCustomerDubaiToday();
  };
  serviceInput?.addEventListener("change", updateServiceFields);
  dateInput?.addEventListener("change", updateServiceFields);
  updateServiceFields();
  await loadYesbossCustomerServiceCatalog();
  await loadYesbossCustomerFleet();
  document.getElementById("customerRidePromoApply")?.addEventListener("click", validateCustomerPromoCode);
  document.getElementById("customerRidePromoCode")?.addEventListener("input", () => { window.yesbossValidatedCustomerPromo = null; const note=document.getElementById("customerRidePromoMessage"); if(note) note.textContent="Check the code again after making changes."; });
  form.addEventListener("submit", submitCustomerRideRequest);
  buildCustomerCategoryTiles();
  await loadMyCustomerRequests();
  startCustomerAutoRefresh();
  if (typeof yesbossInstallCustomerChatUI === "function") yesbossInstallCustomerChatUI();
}

function buildCustomerCategoryTiles() {
  const main = document.querySelector("main.container");
  const hero = main?.querySelector(".customer-portal-hero");
  if (!main || !hero || document.getElementById("customerCategoryHub")) return;
  const hub = document.createElement("section");
  hub.id = "customerCategoryHub";
  hub.className = "yb-customer-hub";
  const fullName = String(currentProfile?.full_name || "Customer").trim();
  const firstName = fullName.split(/\s+/)[0] || "Customer";
  const phone = currentProfile?.mobile || currentProfile?.phone || currentProfile?.phone_number || "Not provided";
  hub.innerHTML = `
    <div class="yb-customer-welcome"><div class="yb-customer-welcome-copy"><p class="yb-customer-eyebrow">THE YESBOSS EXPERIENCE</p><h2>Welcome back, ${escapeText(firstName)}</h2><p>Your journey, elevated.</p></div><div class="yb-customer-monogram" aria-label="YESBOSS">YB</div></div>
    <button type="button" class="yb-customer-book-cta" data-customer-view="book"><span class="yb-customer-cta-icon" aria-hidden="true">✦</span><span><strong>Book your next ride</strong><small>Arrange a premium chauffeur journey</small></span><span class="yb-customer-cta-arrow" aria-hidden="true">→</span></button>
    <div class="yb-customer-heading"><div><p class="yb-customer-eyebrow">YOUR SERVICES</p><h3>Explore YESBOSS services</h3><p class="yb-customer-section-note">Choose a category to open its dedicated services and tools.</p></div></div>
    <div class="yb-customer-service-grid">
      <button type="button" class="yb-customer-service-card" data-customer-view="book" data-category-art="car"><span class="yb-customer-service-icon">✦</span><strong>Book a Ride</strong><small>Private chauffeur journeys</small><span class="yb-card-open">EXPLORE ↗</span></button>
      <button type="button" class="yb-customer-service-card" data-customer-view="airport" data-category-art="plane"><span class="yb-customer-service-icon">✈</span><strong>Airport Transfer</strong><small>Airport pickups and drop-offs</small><span class="yb-card-open">EXPLORE ↗</span></button>
      <button type="button" class="yb-customer-service-card" data-customer-view="packages" data-category-art="luxury"><span class="yb-customer-service-icon">◇</span><strong>Packages &amp; Extras</strong><small>Choose your travel experience</small><span class="yb-card-open">EXPLORE ↗</span></button>
      <button type="button" class="yb-customer-service-card" data-customer-view="trips" data-category-art="journey"><span class="yb-customer-service-icon">⌖</span><strong>My Journeys &amp; Tracking</strong><small>Trip status and shared location</small><span class="yb-card-open">EXPLORE ↗</span></button>
      <button type="button" class="yb-customer-service-card" data-customer-view="billing" data-category-art="billing"><span class="yb-customer-service-icon">▤</span><strong>Billing &amp; Receipts</strong><small>Invoices and paid receipts</small><span class="yb-card-open">EXPLORE ↗</span></button>
      <button type="button" class="yb-customer-service-card" data-customer-view="corporate" data-category-art="office"><span class="yb-customer-service-icon">▦</span><strong>Corporate Travel</strong><small>Business rides and account request</small><span class="yb-card-open">EXPLORE ↗</span></button>
      <button type="button" class="yb-customer-service-card" data-customer-view="saved" data-category-art="location"><span class="yb-customer-service-icon">⌂</span><strong>Saved Places</strong><small>Home, office and favourite locations</small><span class="yb-card-open">EXPLORE ↗</span></button>
      <button type="button" class="yb-customer-service-card" data-customer-view="preferences" data-category-art="comfort"><span class="yb-customer-service-icon">⚙</span><strong>Ride Preferences</strong><small>Your language and ride settings</small><span class="yb-card-open">EXPLORE ↗</span></button>
      <button type="button" class="yb-customer-service-card" data-customer-view="support" data-category-art="support"><span class="yb-customer-service-icon">✉</span><strong>Help &amp; Support</strong><small>Contact the YESBOSS office</small><span class="yb-card-open">EXPLORE ↗</span></button>
      <button type="button" class="yb-customer-service-card" data-customer-view="reviews" data-category-art="review"><span class="yb-customer-service-icon">★</span><strong>Reviews &amp; Ratings</strong><small>Rate your completed journeys</small><span class="yb-card-open">EXPLORE ↗</span></button>
      <button type="button" class="yb-customer-service-card" data-customer-view="rewards" data-category-art="rewards"><span class="yb-customer-service-icon">✧</span><strong>Loyalty &amp; Rewards</strong><small>Points wallet and redemption requests</small><span class="yb-card-open">EXPLORE ↗</span></button>
      <button type="button" class="yb-customer-service-card" data-customer-view="lostfound" data-category-art="lostfound"><span class="yb-customer-service-icon">⌕</span><strong>Lost &amp; Found</strong><small>Report a missing or found item</small><span class="yb-card-open">EXPLORE ↗</span></button>
    </div>
    <section class="yb-customer-profile" id="ybCustomerProfile" hidden><div class="yb-customer-heading"><div><p class="yb-customer-eyebrow">YOUR ACCOUNT</p><h3>Personal details</h3></div></div>
    <div class="yb-customer-profile-row"><span>Full name</span><strong>${escapeText(fullName)}</strong></div>
    <div class="yb-customer-profile-row"><span>Mobile</span><strong>${escapeText(phone)}</strong></div>
    <div class="yb-customer-profile-row"><span>Email</span><strong>${escapeText(currentUser?.email || "Not provided")}</strong></div><p class="yb-customer-profile-note">For changes to your registered name or mobile number, please contact the YESBOSS office.</p><div class="yb-customer-profile-note"><strong>Privacy &amp; account control</strong><p>Read the privacy information or request deletion of your Customer account.</p><a class="secondary" href="/account-deletion.html" target="_blank" rel="noopener">REQUEST ACCOUNT DELETION</a></div>
    <div class="yb-customer-preferences"><div class="yb-customer-heading"><div><p class="yb-customer-eyebrow">YOUR EXPERIENCE</p><h3>Ride preferences</h3></div></div><form id="ybCustomerPreferencesForm"><label for="ybCustomerLanguage">Preferred language</label><select id="ybCustomerLanguage"><option value="English">English</option><option value="Arabic">Arabic</option></select><label for="ybCustomerVehicle">Default vehicle class</label><select id="ybCustomerVehicle"><option value="Any">Any available</option><option value="Sedan">Premium Sedan</option><option value="SUV">Luxury SUV</option><option value="Van">Family Van</option></select><label for="ybCustomerPassengers">Default passengers</label><input id="ybCustomerPassengers" type="number" min="1" max="20" value="1"><label for="ybCustomerTravelNotes">Travel notes (optional)</label><textarea id="ybCustomerTravelNotes" maxlength="1000" placeholder="Luggage, accessibility or other preferences"></textarea><button type="submit" id="ybCustomerPreferencesSave">SAVE PREFERENCES</button><p class="message" id="ybCustomerPreferencesMessage" role="status"></p></form></div>
    <div class="yb-customer-saved-places"><div class="yb-customer-heading"><div><p class="yb-customer-eyebrow">QUICK BOOKING</p><h3>Saved places</h3></div></div><form id="ybCustomerPlaceForm"><label for="ybCustomerPlaceLabel">Place name</label><input id="ybCustomerPlaceLabel" required maxlength="40" placeholder="Home, Office, Hotel"><label for="ybCustomerPlaceAddress">Full address</label><textarea id="ybCustomerPlaceAddress" required maxlength="300" placeholder="Building, street, area, Dubai"></textarea><button type="submit" id="ybCustomerPlaceSave">ADD SAVED PLACE</button><p class="message" id="ybCustomerPlacesMessage" role="status"></p></form><div id="ybCustomerSavedPlacesRows"><p class="muted">Your saved places will appear here.</p></div></div></section>
    <section class="yb-customer-account-panel" id="ybCustomerBilling" hidden><div class="yb-customer-heading"><div><p class="yb-customer-eyebrow">YOUR ACCOUNT</p><h3>Billing &amp; Receipts</h3></div><button type="button" class="secondary" id="ybCustomerBillingRefresh">REFRESH</button></div><p class="muted">Only invoices linked to your verified customer account are shown. Paid invoices can be printed or saved as PDF receipts.</p><div id="ybCustomerBillingRows"><p class="muted">Open this section to load your invoices.</p></div><p class="message" id="ybCustomerBillingMessage" role="status"></p></section>
    <section class="yb-customer-account-panel" id="ybCustomerSupport" hidden><div class="yb-customer-heading"><div><p class="yb-customer-eyebrow">PERSONAL ASSISTANCE</p><h3>Contact YESBOSS</h3></div><button type="button" class="secondary" id="ybCustomerSupportRefresh">REFRESH</button></div><div id="ybCustomerSupportDetails"><p class="muted">Open this section to load office contact details.</p></div><p class="message" id="ybCustomerSupportMessage" role="status"></p></section>
    <section class="yb-customer-account-panel" id="ybCustomerCorporate" hidden><div class="yb-customer-heading"><div><p class="yb-customer-eyebrow">BUSINESS TRAVEL SOLUTIONS</p><h3>Corporate Account Application</h3></div><button type="button" class="secondary" id="ybCustomerCorporateRefresh">REFRESH</button></div><p class="muted">Request a business account for staff transport, airport transfers and recurring chauffeur bookings. Submission is a request only; credit terms and account activation require YESBOSS office approval.</p><form id="ybCustomerCorporateForm"><label for="ybCorporateCompany">Company legal name *</label><input id="ybCorporateCompany" required minlength="2" maxlength="160" autocomplete="organization"><label for="ybCorporateContact">Contact person *</label><input id="ybCorporateContact" required minlength="2" maxlength="120"><label for="ybCorporateEmail">Business email *</label><input id="ybCorporateEmail" required type="email" maxlength="254" autocomplete="email"><label for="ybCorporatePhone">Business phone *</label><input id="ybCorporatePhone" required type="tel" maxlength="40" autocomplete="tel"><label for="ybCorporateLicense">Trade licence number (optional)</label><input id="ybCorporateLicense" maxlength="80"><label for="ybCorporateRides">Estimated monthly rides</label><input id="ybCorporateRides" type="number" min="1" max="5000" value="10"><label for="ybCorporateAddress">Billing address (optional)</label><textarea id="ybCorporateAddress" maxlength="500"></textarea><label for="ybCorporateNotes">Additional requirements</label><textarea id="ybCorporateNotes" maxlength="1500" placeholder="Staff transport, monthly airport trips, invoicing requirements…"></textarea><button type="submit" id="ybCustomerCorporateSubmit">SUBMIT CORPORATE REQUEST</button><p class="message" id="ybCustomerCorporateMessage" role="status"></p></form><div id="ybCustomerCorporateWorkspace" class="yb-customer-empty-state" hidden></div><div class="yb-customer-heading"><div><p class="yb-customer-eyebrow">APPLICATION HISTORY</p><h3>Your requests</h3></div></div><div id="ybCustomerCorporateRows"><p class="muted">Open this section to load your application history.</p></div></section>
    <section class="yb-customer-account-panel yb-customer-reviews-panel" id="ybCustomerReviews" hidden><div class="yb-customer-heading"><div><p class="yb-customer-eyebrow">YOUR FEEDBACK</p><h3>Reviews &amp; Ratings</h3></div><button type="button" class="secondary" id="ybCustomerReviewsRefresh">REFRESH</button></div><p class="muted">You can rate a journey after YESBOSS marks it completed. One review is allowed per completed booking.</p><div id="ybCustomerReviewRows"><p class="muted">Open this section to load your completed journeys.</p></div><p class="message" id="ybCustomerReviewsMessage" role="status"></p></section>
    <section class="yb-customer-account-panel yb-customer-rewards-panel" id="ybCustomerRewards" hidden><div class="yb-customer-heading"><div><p class="yb-customer-eyebrow">YESBOSS PRIVILEGE PROGRAMME</p><h3>Loyalty &amp; Rewards Wallet</h3></div><button type="button" class="secondary" id="ybCustomerRewardsRefresh">REFRESH</button></div><div id="ybCustomerRewardsSummary"><p class="muted">Open this section to load your points wallet.</p></div><form id="ybCustomerRewardsForm"><label for="ybCustomerRedeemPoints">Points to redeem</label><input id="ybCustomerRedeemPoints" type="number" min="1" step="1" required placeholder="Enter points"><p id="ybCustomerRewardsEstimate" class="muted">Redemption value will appear when the programme is enabled.</p><button type="submit" id="ybCustomerRewardsSubmit">REQUEST REDEMPTION</button><p class="message" id="ybCustomerRewardsMessage" role="status"></p></form><div class="yb-customer-heading"><div><p class="yb-customer-eyebrow">YOUR ACTIVITY</p><h3>Points history</h3></div></div><div id="ybCustomerRewardsHistory"><p class="muted">Your points activity will appear here.</p></div><div class="yb-customer-heading"><div><p class="yb-customer-eyebrow">REDEMPTION REQUESTS</p><h3>Request history</h3></div></div><div id="ybCustomerRewardsRequests"><p class="muted">Your redemption requests will appear here.</p></div><p class="muted">Points are earned only on eligible paid invoices when YESBOSS enables the programme. Redemption requests require office approval; an approved request is handled by the office and is not an automatic card refund.</p></section>
    <section class="yb-customer-account-panel yb-customer-lostfound-panel" id="ybCustomerLostFound" hidden>
      <div class="yb-customer-heading"><div><p class="yb-customer-eyebrow">PERSONAL ASSISTANCE</p><h3>Lost &amp; Found</h3></div><button type="button" class="secondary" id="ybCustomerLostFoundRefresh">REFRESH</button></div>
      <p class="muted">Report an item lost during a YESBOSS journey or let us know if you found something. The office will review your report and contact you.</p>
      <form id="ybCustomerLostFoundForm">
        <label for="ybLostFoundType">Report type *</label><select id="ybLostFoundType" required><option value="lost">I lost an item</option><option value="found">I found an item</option></select>
        <label for="ybLostFoundCategory">Item category *</label><select id="ybLostFoundCategory" required><option value="electronics">Phone / electronics</option><option value="bag_luggage">Bag / luggage</option><option value="documents">Documents / passport</option><option value="clothing">Clothing</option><option value="jewellery">Jewellery / accessories</option><option value="personal_item">Personal item</option><option value="other">Other</option></select>
        <label for="ybLostFoundDescription">Describe the item *</label><textarea id="ybLostFoundDescription" required minlength="10" maxlength="2000" rows="3" placeholder="Colour, brand, identifying details…"></textarea>
        <label for="ybLostFoundWhen">Date and time last seen (optional)</label><input id="ybLostFoundWhen" type="datetime-local">
        <label for="ybLostFoundLocation">Where was it last seen / found? *</label><input id="ybLostFoundLocation" required minlength="2" maxlength="300" placeholder="Vehicle, hotel, airport or location">
        <label for="ybLostFoundBooking">Related YESBOSS journey (optional)</label><select id="ybLostFoundBooking"><option value="">Not linked to a specific journey</option></select>
        <label for="ybLostFoundPhone">Contact phone *</label><input id="ybLostFoundPhone" type="tel" required minlength="5" maxlength="40" autocomplete="tel" value="${escapeText(profile.phone || "")}">
        <label for="ybLostFoundPhoto">Item photo (optional · JPG, PNG or WEBP · max 5 MB)</label><input id="ybLostFoundPhoto" type="file" accept="image/jpeg,image/png,image/webp">
        <button type="submit" id="ybCustomerLostFoundSubmit">SEND LOST &amp; FOUND REPORT</button><p class="message" id="ybCustomerLostFoundMessage" role="status"></p>
      </form>
      <div class="yb-customer-heading"><div><p class="yb-customer-eyebrow">YOUR CASES</p><h3>Report history</h3></div></div>
      <div id="ybCustomerLostFoundRows"><p class="muted">Your reports will appear here.</p></div>
    </section>
    <div class="yb-customer-assurance"><span>✧</span><div><strong>Premium travel. Personal service.</strong><small>Your ride requests and journey updates are available securely in your account.</small></div></div>
    <nav class="yb-customer-bottom-nav" aria-label="Customer navigation"><button type="button" class="is-active" data-customer-view="home"><span>⌂</span><small>Home</small></button><button type="button" data-customer-view="book"><span>＋</span><small>Book</small></button><button type="button" data-customer-view="trips"><span>▤</span><small>Trips</small></button><button type="button" data-customer-view="billing"><span>▧</span><small>Billing</small></button><button type="button" data-customer-view="support"><span>✉</span><small>Help</small></button><button type="button" data-customer-view="profile"><span>♙</span><small>Profile</small></button></nav>`;
  hero.insertAdjacentElement("afterend", hub);
  const ride = document.getElementById("customerRideSection");
  const trips = document.getElementById("customerRequestsSection");
  const profile = document.getElementById("ybCustomerProfile");
  const billingPanel = document.getElementById("ybCustomerBilling");
  const supportPanel = document.getElementById("ybCustomerSupport");
  const corporatePanel = document.getElementById("ybCustomerCorporate");
  const reviewsPanel = document.getElementById("ybCustomerReviews");
  const rewardsPanel = document.getElementById("ybCustomerRewards");
  const lostFoundPanel = document.getElementById("ybCustomerLostFound");
  [ride, trips, profile, billingPanel, supportPanel, corporatePanel, reviewsPanel, rewardsPanel, lostFoundPanel].filter(Boolean).forEach(section => section.hidden = true);
  const views = {home:null, book:ride, airport:ride, packages:ride, trips, profile, saved:profile, preferences:profile, billing:billingPanel, support:supportPanel, corporate:corporatePanel, reviews:reviewsPanel, rewards:rewardsPanel, lostfound:lostFoundPanel};
  const showView = view => {
    [ride, trips, profile, billingPanel, supportPanel, corporatePanel, reviewsPanel, rewardsPanel, lostFoundPanel].filter(Boolean).forEach(section => section.hidden = views[view] !== section);
    const selectedPanel = views[view];
    if (selectedPanel) {
      selectedPanel.classList.add("yb-customer-view-panel");
      selectedPanel.dataset.customerViewPanel = view;
    }
    hub.querySelectorAll("[data-customer-view]").forEach(button => {
      const active = button.dataset.customerView === view;
      button.classList.toggle("is-active", active);
      if (button.closest(".yb-customer-bottom-nav")) button.setAttribute("aria-current", active ? "page" : "false");
    });
    if (view === "airport") { const airportService = document.getElementById("customerRideService"); if (airportService) { airportService.value = "airport_transfer"; airportService.dispatchEvent(new Event("change")); } document.getElementById("customerRideSection")?.scrollIntoView({behavior:"smooth",block:"start"}); }
    else if (view === "packages") document.querySelector(".yb-ride-package-picker")?.scrollIntoView({behavior:"smooth",block:"start"});
    else if (view === "saved") document.querySelector(".yb-customer-saved-places")?.scrollIntoView({behavior:"smooth",block:"start"});
    else if (view === "preferences") document.querySelector(".yb-customer-preferences")?.scrollIntoView({behavior:"smooth",block:"start"});
    else if (view !== "home" && views[view]) views[view].scrollIntoView({behavior:"smooth",block:"start"});
    else hub.scrollIntoView({behavior:"smooth",block:"start"});
    if (view === "profile") void loadCustomerProfileTools();
    if (view === "billing") void loadCustomerBilling();
    if (view === "support") void loadCustomerSupport();
    if (view === "corporate") void loadCustomerCorporateRequests();
    if (view === "reviews") void loadCustomerReviews();
    if (view === "rewards") void loadCustomerRewards();
    if (view === "lostfound") { void loadCustomerLostFoundBookings(); void loadCustomerLostFoundReports(); }
  };
  hub.querySelector("#ybCustomerPreferencesForm")?.addEventListener("submit", saveCustomerPreferences);
  hub.querySelector("#ybCustomerPlaceForm")?.addEventListener("submit", saveCustomerSavedPlace);
  hub.querySelector("#ybCustomerSavedPlacesRows")?.addEventListener("click", handleCustomerSavedPlaceAction);
  hub.querySelector("#ybCustomerBillingRefresh")?.addEventListener("click", () => void loadCustomerBilling());
  hub.querySelector("#ybCustomerSupportRefresh")?.addEventListener("click", () => void loadCustomerSupport());
  hub.querySelector("#ybCustomerCorporateForm")?.addEventListener("submit", submitCustomerCorporateRequest);
  hub.querySelector("#ybCustomerCorporateRefresh")?.addEventListener("click", () => void loadCustomerCorporateRequests());
  hub.querySelector("#ybCustomerReviewsRefresh")?.addEventListener("click", () => void loadCustomerReviews());
  hub.querySelector("#ybCustomerRewardsRefresh")?.addEventListener("click", () => void loadCustomerRewards());
  hub.querySelector("#ybCustomerRewardsForm")?.addEventListener("submit", submitCustomerRewardsRedemption);
  hub.querySelector("#ybCustomerRedeemPoints")?.addEventListener("input", updateCustomerRewardsEstimate);
  hub.querySelector("#ybCustomerLostFoundRefresh")?.addEventListener("click", () => { void loadCustomerLostFoundBookings(); void loadCustomerLostFoundReports(); });
  hub.querySelector("#ybCustomerLostFoundForm")?.addEventListener("submit", submitCustomerLostFoundReport);
  hub.querySelector("#ybCustomerReviews")?.addEventListener("click", handleCustomerReviewAction);
  hub.querySelector("#ybCustomerBilling")?.addEventListener("click", printCustomerInvoiceFromEvent);
  hub.querySelectorAll("[data-customer-view]").forEach(button => button.addEventListener("click", () => showView(button.dataset.customerView)));
}



// Customer-owned preferences and saved places. Row-level security limits every query to auth.uid().
let yesbossCustomerPlacesLoadVersion = 0;
async function loadCustomerProfileTools() {
  if (!currentUser || String(currentProfile?.role || "") !== "customer") return;
  const preferenceMessage = document.getElementById("ybCustomerPreferencesMessage");
  try {
    const {data,error} = await db.from("customer_portal_preferences").select("preferred_language,preferred_vehicle,default_passengers,travel_notes").eq("user_id",currentUser.id).maybeSingle();
    if (error) throw error;
    const language=document.getElementById("ybCustomerLanguage");
    const vehicle=document.getElementById("ybCustomerVehicle");
    const passengers=document.getElementById("ybCustomerPassengers");
    const notes=document.getElementById("ybCustomerTravelNotes");
    if(language) language.value=data?.preferred_language || "English";
    if(vehicle) vehicle.value=data?.preferred_vehicle || "Any";
    if(passengers) passengers.value=String(data?.default_passengers || 1);
    const bookingPassengers=document.getElementById("customerRidePassengers");
    const bookingVehicle=document.getElementById("customerRideVehicle");
    if(bookingPassengers) bookingPassengers.value=String(data?.default_passengers || 1);
    if(bookingVehicle && ["Sedan","SUV","Van"].includes(data?.preferred_vehicle)) bookingVehicle.value=data.preferred_vehicle;
    if(notes) notes.value=data?.travel_notes || "";
    if(preferenceMessage) preferenceMessage.textContent="Your saved preferences are ready.";
  } catch(error) {
    console.error("YESBOSS customer preferences:",error);
    if(preferenceMessage) preferenceMessage.textContent="Preferences could not be loaded. Please refresh and retry.";
  }
  await loadCustomerSavedPlaces();
}
async function saveCustomerPreferences(event) {
  event.preventDefault();
  if(!currentUser || String(currentProfile?.role || "") !== "customer") return;
  const button=document.getElementById("ybCustomerPreferencesSave");
  const message=document.getElementById("ybCustomerPreferencesMessage");
  const passengers=Number(document.getElementById("ybCustomerPassengers")?.value || 1);
  if(!Number.isInteger(passengers)||passengers<1||passengers>20) { if(message) message.textContent="Passengers must be between 1 and 20."; return; }
  if(button) { button.disabled=true; button.textContent="SAVING..."; }
  try {
    const payload={user_id:currentUser.id,preferred_language:document.getElementById("ybCustomerLanguage")?.value || "English",preferred_vehicle:document.getElementById("ybCustomerVehicle")?.value || "Any",default_passengers:passengers,travel_notes:String(document.getElementById("ybCustomerTravelNotes")?.value || "").trim(),updated_at:new Date().toISOString()};
    const {error}=await db.from("customer_portal_preferences").upsert(payload,{onConflict:"user_id"});
    if(error) throw error;
    if(message) message.textContent="Your ride preferences have been saved.";
  } catch(error) {
    console.error("YESBOSS save customer preferences:",error);
    if(message) message.textContent="Could not save preferences. Check your connection and retry.";
  } finally {
    if(button?.isConnected) { button.disabled=false; button.textContent="SAVE PREFERENCES"; }
  }
}
async function loadCustomerSavedPlaces() {
  const target=document.getElementById("ybCustomerSavedPlacesRows");
  const message=document.getElementById("ybCustomerPlacesMessage");
  if(!target||!currentUser||String(currentProfile?.role || "")!=="customer") return;
  const version=++yesbossCustomerPlacesLoadVersion;
  target.innerHTML='<p class="muted">Loading saved places…</p>';
  try {
    const {data,error}=await db.from("customer_saved_places").select("id,label,address,created_at").eq("user_id",currentUser.id).order("created_at",{ascending:false}).limit(20);
    if(version!==yesbossCustomerPlacesLoadVersion||!target.isConnected) return;
    if(error) throw error;
    const places=Array.isArray(data)?data:[];
    if(!places.length) { target.innerHTML='<div class="yb-customer-empty-state"><strong>No saved places yet</strong><p>Add your home, office or hotel to speed up future bookings.</p></div>'; return; }
    target.innerHTML='<div class="yb-customer-place-list">'+places.map(place=>'<article class="yb-customer-place-card"><div><strong>'+yesbossCustomerEscape(place.label)+'</strong><p>'+yesbossCustomerEscape(place.address)+'</p></div><div class="yb-customer-place-actions"><button type="button" class="secondary" data-customer-place-use="pickup" data-place-id="'+yesbossCustomerEscape(place.id)+'">USE AS PICKUP</button><button type="button" class="secondary" data-customer-place-use="dropoff" data-place-id="'+yesbossCustomerEscape(place.id)+'">USE AS DROP-OFF</button><button type="button" class="secondary" data-customer-place-delete="'+yesbossCustomerEscape(place.id)+'">DELETE</button></div></article>').join("")+'</div>';
    if(message) message.textContent=places.length+" saved place(s).";
  } catch(error) {
    if(version!==yesbossCustomerPlacesLoadVersion||!target.isConnected) return;
    console.error("YESBOSS customer saved places:",error);
    target.innerHTML='<div class="yb-customer-empty-state"><strong>Saved places unavailable</strong><p>Please refresh and try again.</p></div>';
    if(message) message.textContent="Could not load saved places.";
  }
}
async function saveCustomerSavedPlace(event) {
  event.preventDefault();
  if(!currentUser||String(currentProfile?.role || "")!=="customer") return;
  const label=String(document.getElementById("ybCustomerPlaceLabel")?.value || "").trim();
  const address=String(document.getElementById("ybCustomerPlaceAddress")?.value || "").trim();
  const message=document.getElementById("ybCustomerPlacesMessage");
  const button=document.getElementById("ybCustomerPlaceSave");
  if(label.length<2||label.length>40||address.length<3||address.length>300) { if(message) message.textContent="Enter a place name and a valid address."; return; }
  if(button) { button.disabled=true; button.textContent="ADDING..."; }
  try {
    const {error}=await db.from("customer_saved_places").insert({user_id:currentUser.id,label,address});
    if(error) throw error;
    document.getElementById("ybCustomerPlaceForm")?.reset();
    if(message) message.textContent="Saved place added.";
    await loadCustomerSavedPlaces();
  } catch(error) {
    console.error("YESBOSS add customer saved place:",error);
    if(message) message.textContent="Could not add this place. Check your connection and retry.";
  } finally {
    if(button?.isConnected) { button.disabled=false; button.textContent="ADD SAVED PLACE"; }
  }
}
async function handleCustomerSavedPlaceAction(event) {
  const remove=event.target.closest("[data-customer-place-delete]");
  if(remove) {
    if(!currentUser||String(currentProfile?.role || "")!=="customer"||remove.disabled) return;
    const id=remove.dataset.customerPlaceDelete;
    remove.disabled=true;
    try {
      const {error}=await db.from("customer_saved_places").delete().eq("id",id).eq("user_id",currentUser.id);
      if(error) throw error;
      const message=document.getElementById("ybCustomerPlacesMessage");
      if(message) message.textContent="Saved place deleted.";
      await loadCustomerSavedPlaces();
    } catch(error) {
      console.error("YESBOSS delete customer saved place:",error);
      const message=document.getElementById("ybCustomerPlacesMessage");
      if(message) message.textContent="Could not delete this place. Please retry.";
      if(remove.isConnected) remove.disabled=false;
    }
    return;
  }
  const use=event.target.closest("[data-customer-place-use]");
  if(!use||!currentUser||String(currentProfile?.role || "")!=="customer") return;
  const card=use.closest(".yb-customer-place-card");
  const address=card?.querySelector("p")?.textContent || "";
  const fieldId=use.dataset.customerPlaceUse==="pickup"?"customerRidePickup":"customerRideDropoff";
  const field=document.getElementById(fieldId);
  if(field) field.value=address;
  document.querySelector('[data-customer-view="book"]')?.click();
}

let yesbossCustomerInvoices = [];
let yesbossCustomerBillingLoadVersion = 0;
let yesbossCustomerSupportLoadVersion = 0;
function yesbossCustomerEscape(value) {
  return String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
}
async function loadCustomerBilling() {
  const target=document.getElementById("ybCustomerBillingRows"), message=document.getElementById("ybCustomerBillingMessage");
  if(!target||!currentUser||String(currentProfile?.role||"")!=="customer")return;
  const version=++yesbossCustomerBillingLoadVersion; target.innerHTML='<p class="muted">Loading your invoices…</p>';
  try {
    const {data,error}=await db.rpc("yesboss_customer_portal_invoices");
    if(version!==yesbossCustomerBillingLoadVersion||!target.isConnected)return;
    if(error)throw error; yesbossCustomerInvoices=Array.isArray(data)?data:[];
    if(!yesbossCustomerInvoices.length){target.innerHTML='<div class="yb-customer-empty-state"><strong>No invoices available yet</strong><p>Invoices appear here after the YESBOSS office issues them and links them to your verified customer account.</p></div>';if(message)message.textContent="No issued invoices were found for this account.";return;}
    target.innerHTML='<div class="yb-customer-invoice-list">'+yesbossCustomerInvoices.map(row=>{
      const paid=row.status==="paid";
      return '<article class="yb-customer-invoice-card"><div class="yb-customer-invoice-top"><div><strong>'+yesbossCustomerEscape(row.invoice_number)+'</strong><small>'+yesbossCustomerEscape(row.invoice_date)+'</small></div><span class="yb-customer-invoice-status '+(paid?"is-paid":"is-due")+'">'+(paid?"PAID":"ISSUED")+'</span></div><p>'+yesbossCustomerEscape(row.description)+'</p>'+(Number(row.discount_amount||0)>0?'<small class="yb-customer-invoice-discount">Promo '+yesbossCustomerEscape(row.discount_code||"")+' · Saved AED '+Number(row.discount_amount).toFixed(2)+'</small>':"")+'<div class="yb-customer-invoice-total"><span>Total · '+yesbossCustomerEscape(row.currency||"AED")+'</span><strong>'+Number(row.total_amount||0).toLocaleString("en-AE",{minimumFractionDigits:2,maximumFractionDigits:2})+'</strong></div>'+(row.due_date&&!paid?'<small class="muted">Due: '+yesbossCustomerEscape(row.due_date)+'</small>':"")+'<button type="button" class="secondary full" data-customer-invoice-print="'+yesbossCustomerEscape(row.id)+'">'+(paid?"PRINT / SAVE RECEIPT":"VIEW / PRINT INVOICE")+'</button></article>';
    }).join("")+'</div>'; if(message)message.textContent=yesbossCustomerInvoices.length+" issued invoice(s) loaded.";
  } catch(error){if(version!==yesbossCustomerBillingLoadVersion||!target.isConnected)return;console.error("YESBOSS customer billing:",error);target.innerHTML='<div class="yb-customer-empty-state"><strong>Billing is temporarily unavailable</strong><p>Please refresh when your connection is available.</p></div>';if(message)message.textContent="Could not load your billing records.";}
}
function printCustomerInvoiceFromEvent(event) {
  const button=event.target.closest("[data-customer-invoice-print]"); if(!button)return;
  const row=yesbossCustomerInvoices.find(item=>item.id===button.dataset.customerInvoicePrint);
  if(!row||!["sent","paid"].includes(row.status))return;
  const popup=window.open("","_blank"); if(!popup){const m=document.getElementById("ybCustomerBillingMessage");if(m)m.textContent="Allow pop-ups to print or save this invoice.";return;}
  const money=v=>Number(v||0).toLocaleString("en-AE",{minimumFractionDigits:2,maximumFractionDigits:2});
  const title=row.status==="paid"?"PAYMENT RECEIPT":"TAX INVOICE";
  const payment=row.status==="paid"?'<section><h3>Payment details</h3><p>Method: '+yesbossCustomerEscape(row.payment_method||"Recorded by YESBOSS")+'</p><p>Reference: '+yesbossCustomerEscape(row.payment_reference||"—")+'</p><p>Paid at: '+yesbossCustomerEscape(row.paid_at||"—")+'</p></section>':'<p class="notice">Payment has not been recorded as received. This is an issued invoice, not a payment receipt.</p>';
  const html='<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+title+' · '+yesbossCustomerEscape(row.invoice_number)+'</title><style>body{font:14px Arial,sans-serif;color:#17212a;margin:32px;line-height:1.5}header{display:flex;justify-content:space-between;border-bottom:2px solid #b8944e;padding-bottom:16px}h1{font-size:24px;color:#8b6b2f}h2{font-size:18px}h3{font-size:15px}.muted{color:#5b6872}.total{font-size:20px;font-weight:bold;border-top:1px solid #aaa;padding-top:12px}.notice{padding:12px;background:#fff5dc;border:1px solid #e2c77f}section{margin-top:24px}.line{display:flex;justify-content:space-between;border-bottom:1px solid #ddd;padding:8px 0}@media print{body{margin:15mm}}</style></head><body><header><div><h1>'+yesbossCustomerEscape(row.supplier_legal_name||"YESBOSS Luxury Transport LLC")+'</h1><p>'+yesbossCustomerEscape(row.supplier_address||"")+'</p><p>'+yesbossCustomerEscape(row.supplier_phone||"")+' · '+yesbossCustomerEscape(row.supplier_email||"")+'</p>'+(row.supplier_trn?'<p>TRN: '+yesbossCustomerEscape(row.supplier_trn)+'</p>':"")+'</div><div><h2>'+title+'</h2><strong>'+yesbossCustomerEscape(row.invoice_number)+'</strong><p>Date: '+yesbossCustomerEscape(row.invoice_date)+'</p><p>Due: '+yesbossCustomerEscape(row.due_date||"—")+'</p></div></header><section><h3>Bill to</h3><p><strong>'+yesbossCustomerEscape(row.customer_name)+'</strong></p><p>'+yesbossCustomerEscape(row.billing_company||"")+'</p></section><section><h3>Service description</h3><p>'+yesbossCustomerEscape(row.description)+'</p></section><section><div class="line"><span>Fare before discount</span><strong>AED '+money(row.gross_subtotal??(Number(row.subtotal||0)+Number(row.discount_amount||0)))+'</strong></div>'+(Number(row.discount_amount||0)>0?'<div class="line"><span>Promo discount · '+yesbossCustomerEscape(row.discount_code||"")+'</span><strong>− AED '+money(row.discount_amount)+'</strong></div>':"")+'<div class="line"><span>Subtotal after discount</span><strong>AED '+money(row.subtotal)+'</strong></div><div class="line"><span>VAT ('+yesbossCustomerEscape(row.vat_rate)+'%)</span><strong>AED '+money(row.vat_amount)+'</strong></div><div class="line total"><span>Total</span><strong>'+yesbossCustomerEscape(row.currency||"AED")+' '+money(row.total_amount)+'</strong></div></section>'+payment+'<p class="muted">This document reflects the invoice and payment status recorded by YESBOSS.</p><script>window.onload=function(){window.focus();window.print();};<\/script></body></html>';
  popup.document.open();popup.document.write(html);popup.document.close();
}

const yesbossCorporateRequestStatuses = {
  pending:"Submitted — awaiting review",
  under_review:"Under review by YESBOSS",
  approved:"Application approved — setup pending",
  declined:"Not approved — contact YESBOSS"
};
async function loadCustomerCorporateRequests() {
  await acceptCustomerCorporateInvitationFromUrl();
  const target=document.getElementById("ybCustomerCorporateRows");
  const message=document.getElementById("ybCustomerCorporateMessage");
  if(!target||!currentUser||String(currentProfile?.role||"")!=="customer") return;
  target.innerHTML='<p class="muted">Loading your corporate requests…</p>';
  try {
    const {data,error}=await db.from("customer_corporate_account_requests")
      .select("id,company_name,status,estimated_monthly_rides,created_at,reviewed_at,review_notes")
      .eq("customer_user_id",currentUser.id).order("created_at",{ascending:false}).limit(20);
    if(error) throw error;
    const rows=Array.isArray(data)?data:[];
    let activeCorporateAccounts=[];
    const workspace=document.getElementById("ybCustomerCorporateWorkspace");
    if(workspace) {
      try {
        const {data:members,error:memberError}=await db.from("corporate_account_members")
          .select("member_role,status,corporate_accounts(id,company_name,status,activated_at)")
          .eq("user_id",currentUser.id).eq("status","active").limit(5);
        if(memberError) throw memberError;
        activeCorporateAccounts=(Array.isArray(members)?members:[])
          .filter(member=>member.corporate_accounts?.status==="active")
          .map(member=>({id:member.corporate_accounts.id,company_name:member.corporate_accounts.company_name,member_role:member.member_role}));
        workspace.hidden=!activeCorporateAccounts.length;
        if(activeCorporateAccounts.length) {
          const companyPanels=await Promise.all(activeCorporateAccounts.map(async account=>{
            const [bookingResult,requestResult]=await Promise.all([
              db.from("bookings")
                .select("id,booking_reference,booking_date,pickup_time,pickup_location,dropoff_location,status")
                .eq("corporate_account_id",account.id)
                .order("booking_date",{ascending:false}).limit(25),
              db.from("customer_booking_requests")
                .select("id,customer_name,booking_date,pickup_time,pickup_location,dropoff_location,status,passenger_count,vehicle_type,linked_booking_id")
                .eq("corporate_account_id",account.id)
                .order("created_at",{ascending:false}).limit(25)
            ]);
            if(bookingResult.error) throw bookingResult.error;
            if(requestResult.error) throw requestResult.error;
            const bookingRows=Array.isArray(bookingResult.data)?bookingResult.data:[];
            const requestRows=Array.isArray(requestResult.data)?requestResult.data:[];
            const tripRows=bookingRows.length?bookingRows.map(booking=>{
              const date=booking.booking_date?new Date(booking.booking_date).toLocaleDateString():"—";
              return '<tr><td><strong>'+yesbossCustomerEscape(booking.booking_reference||"YESBOSS Trip")+'</strong><small>'+yesbossCustomerEscape(date)+' · '+yesbossCustomerEscape(booking.pickup_time||"")+'</small></td><td>'+yesbossCustomerEscape(booking.pickup_location||"—")+' → '+yesbossCustomerEscape(booking.dropoff_location||"—")+'</td><td>'+yesbossCustomerEscape(String(booking.status||"pending").replace(/_/g," "))+'</td></tr>';
            }).join(""):'<tr><td colspan="3">No confirmed company journeys yet.</td></tr>';
            const requestRowsHtml=requestRows.length?requestRows.map(request=>{
              const date=request.booking_date?new Date(request.booking_date).toLocaleDateString():"—";
              return '<tr><td><strong>'+yesbossCustomerEscape(date)+' · '+yesbossCustomerEscape(request.pickup_time||"")+'</strong><small>'+yesbossCustomerEscape(request.customer_name||"Company traveller")+'</small></td><td>'+yesbossCustomerEscape(request.pickup_location||"—")+' → '+yesbossCustomerEscape(request.dropoff_location||"—")+'</td><td>'+yesbossCustomerEscape(String(request.status||"pending").replace(/_/g," "))+'</td></tr>';
            }).join(""):'<tr><td colspan="3">No company booking requests yet.</td></tr>';
            const canBook=["company_admin","booker"].includes(String(account.member_role||""));
            const isCompanyAdmin=String(account.member_role||"")==="company_admin";
            let teamPanel="";
            if(isCompanyAdmin){
              const teamResult=await db.rpc("yesboss_corporate_team_list",{p_account_id:account.id});
              if(teamResult.error)throw teamResult.error;
              const team=Array.isArray(teamResult.data)?teamResult.data:[];
              const teamRows=team.length?team.map(member=>{
                const isSelf=member.user_id===currentUser?.id;
                return '<tr><td><strong>'+yesbossCustomerEscape(member.full_name||"YESBOSS Customer")+'</strong><small>'+yesbossCustomerEscape(member.email||"")+'</small></td><td><select data-team-role '+(isSelf?'disabled':'')+'><option value="company_admin" '+(member.member_role==="company_admin"?"selected":"")+'>Company Admin</option><option value="booker" '+(member.member_role==="booker"?"selected":"")+'>Booker</option><option value="viewer" '+(member.member_role==="viewer"?"selected":"")+'>Viewer</option></select></td><td><select data-team-status '+(isSelf?'disabled':'')+'><option value="active" '+(member.member_status==="active"?"selected":"")+'>Active</option><option value="suspended" '+(member.member_status==="suspended"?"selected":"")+'>Suspended</option></select></td><td><button type="button" class="secondary" data-team-update data-account-id="'+yesbossCustomerEscape(account.id)+'" data-member-id="'+yesbossCustomerEscape(member.member_id)+'" '+(isSelf?'disabled':'')+'>SAVE</button></td></tr>';
              }).join(""):'<tr><td colspan="4">No company members found.</td></tr>';
              teamPanel='<section class="yb-customer-corporate-card"><h4>Company team</h4><p class="muted">Add an existing YESBOSS customer by registered email, or send a secure invitation to a new colleague.</p><form data-team-add data-account-id="'+yesbossCustomerEscape(account.id)+'"><div class="form-grid"><div><label>Registered customer email *</label><input name="member_email" type="email" required maxlength="254" placeholder="name@company.com"></div><div><label>Company role</label><select name="member_role"><option value="booker">Booker</option><option value="viewer">Viewer</option><option value="company_admin">Company Admin</option></select></div></div><button type="submit">ADD EXISTING CUSTOMER</button><p class="message" data-team-message role="status"></p></form><form data-team-invite data-account-id="'+yesbossCustomerEscape(account.id)+'"><h5>Invite a new colleague</h5><div class="form-grid"><div><label>Full name *</label><input name="invite_full_name" required minlength="2" maxlength="100" autocomplete="name" placeholder="Colleague full name"></div><div><label>Work email *</label><input name="invite_email" type="email" required maxlength="254" placeholder="colleague@company.com"></div></div><div class="form-grid"><div><label>Mobile number (international format) *</label><input name="invite_mobile" type="tel" required pattern="\\+[1-9][0-9]{7,14}" maxlength="16" placeholder="+9715XXXXXXXX"></div><div><label>Company role</label><select name="invite_role"><option value="booker">Booker</option><option value="viewer">Viewer</option><option value="company_admin">Company Admin</option></select></div></div><button type="submit">SEND EMAIL INVITATION</button><p class="message" data-invite-message role="status"></p></form><div class="table-wrap"><table><thead><tr><th>Team member</th><th>Role</th><th>Status</th><th>Action</th></tr></thead><tbody>'+teamRows+'</tbody></table></div><p class="muted">At least one active Company Admin must remain. Your own administrator access cannot be changed here.</p></section>';
            }
            const today=yesbossCustomerDubaiToday();
            const customerPhone=currentProfile?.mobile||currentProfile?.phone||currentProfile?.phone_number||"";
            const bookingForm=canBook
              ?'<form class="yb-customer-corporate-booking-form" data-corporate-booking-form data-account-id="'+yesbossCustomerEscape(account.id)+'"><h4>Request a company journey</h4><div class="form-grid"><div><label>Booked by *</label><input name="customer_name" required minlength="2" maxlength="100" value="'+yesbossCustomerEscape(currentProfile?.full_name||"")+'"></div><div><label>Contact number *</label><input name="customer_phone" required type="tel" minlength="5" maxlength="30" value="'+yesbossCustomerEscape(customerPhone)+'"></div></div><label>Pickup location *</label><input name="pickup_location" required minlength="2" maxlength="300" placeholder="Airport, hotel or address"><label>Drop-off location *</label><input name="dropoff_location" required minlength="2" maxlength="300" placeholder="Destination"><div class="form-grid"><div><label>Pickup date *</label><input name="booking_date" required type="date" min="'+today+'" value="'+today+'"></div><div><label>Pickup time *</label><input name="pickup_time" required type="time" value="09:00"></div></div><div class="form-grid"><div><label>Passengers</label><input name="passenger_count" type="number" min="1" max="20" value="1"></div><div><label>Vehicle class</label><select name="vehicle_type"><option value="Sedan">Premium Sedan</option><option value="SUV">Luxury SUV</option><option value="Van">Family Van</option></select></div></div><label>Journey notes (optional)</label><textarea name="notes" maxlength="1000" placeholder="Flight number, luggage or guest details"></textarea><button type="submit">SUBMIT COMPANY BOOKING REQUEST</button><p class="message" data-corporate-booking-message role="status"></p></form>'
              :'<p class="muted">Your company role is view-only. Ask a Company Admin to arrange a booking or update your access.</p>';
            return '<section class="yb-customer-corporate-card"><div class="yb-customer-corporate-top"><strong>'+yesbossCustomerEscape(account.company_name)+'</strong><span class="yb-customer-status yb-customer-status-approved">ACTIVE</span></div><p class="muted">Your company role: '+yesbossCustomerEscape(String(account.member_role||"member").replace(/_/g," "))+'</p><div class="yb-customer-corporate-summary"><strong>'+requestRows.length+'</strong><span>Company booking requests</span></div><h4>Company booking requests</h4><div class="table-wrap"><table><thead><tr><th>Pickup</th><th>Route</th><th>Status</th></tr></thead><tbody>'+requestRowsHtml+'</tbody></table></div><h4>Confirmed company journeys</h4><div class="table-wrap"><table><thead><tr><th>Journey</th><th>Route</th><th>Status</th></tr></thead><tbody>'+tripRows+'</tbody></table></div>'+bookingForm+teamPanel+'<p class="muted">Company booking requests are reviewed by YESBOSS before becoming confirmed journeys.</p></section>';
          }));
          workspace.innerHTML='<div class="yb-customer-heading"><div><p class="yb-customer-eyebrow">BUSINESS TRAVEL</p><h3>Corporate workspace</h3></div></div>'+companyPanels.join("");
          workspace.onsubmit=event=>{
            if(event.target.closest("[data-team-add]")) return submitCustomerCorporateTeamMember(event);
            if(event.target.closest("[data-team-invite]")) return submitCustomerCorporateTeamInvitation(event);
            return submitCustomerCorporateBookingRequest(event);
          };
          workspace.onclick=handleCustomerCorporateTeamAction;
        } else {
          workspace.innerHTML="";
        }
      } catch(memberError) {
        workspace.hidden=true;
        workspace.innerHTML="";
        if(memberError?.code!=="42P01" && !/corporate_account_members|does not exist/i.test(memberError?.message||"")) console.warn("YESBOSS corporate membership:",memberError);
      }
    }
    if(!rows.length) { target.innerHTML='<div class="yb-customer-empty-state"><strong>No corporate applications yet</strong><p>Submit the form above to request a business account.</p></div>'; return; }
    target.innerHTML='<div class="yb-customer-corporate-list">'+rows.map(row=>{
      const status=String(row.status||"pending");
      const hasActiveAccount=activeCorporateAccounts.some(account=>account.company_name===row.company_name);
      const activationNote=status==="approved"&&!hasActiveAccount?'<p class="yb-customer-review-note">Your application has been approved. Corporate booking access is not active yet; YESBOSS will confirm company setup with you.</p>':"";
      return '<article class="yb-customer-corporate-card"><div class="yb-customer-corporate-top"><strong>'+yesbossCustomerEscape(row.company_name)+'</strong><span class="yb-customer-status yb-customer-status-'+yesbossCustomerEscape(status)+'">'+yesbossCustomerEscape(yesbossCorporateRequestStatuses[status]||"Status unavailable")+'</span></div><p>Estimated monthly rides: '+yesbossCustomerEscape(row.estimated_monthly_rides)+'</p><small>Submitted: '+yesbossCustomerEscape(new Date(row.created_at).toLocaleDateString())+'</small>'+activationNote+(row.review_notes?'<p class="yb-customer-review-note">Office note: '+yesbossCustomerEscape(row.review_notes)+'</p>':'')+'</article>';
    }).join("")+'</div>';
  } catch(error) {
    console.error("YESBOSS corporate account requests:",error);
    target.innerHTML='<div class="yb-customer-empty-state"><strong>Applications unavailable</strong><p>Please refresh and try again.</p></div>';
    if(message) message.textContent="Could not load your applications.";
  }
}
async function submitCustomerCorporateTeamMember(event) {
  const form=event.target.closest("[data-team-add]");
  if(!form)return;
  event.preventDefault();
  const accountId=String(form.dataset.accountId||"");
  const email=String(form.elements.namedItem("member_email")?.value||"").trim().toLowerCase();
  const role=String(form.elements.namedItem("member_role")?.value||"booker");
  const message=form.querySelector("[data-team-message]");
  const button=form.querySelector('button[type="submit"]');
  if(!accountId||email.length<5||email.length>254||!email.includes("@")||
     !["company_admin","booker","viewer"].includes(role)){
    if(message)message.textContent="Enter a valid registered customer email and company role.";
    return;
  }
  if(button){button.disabled=true;button.textContent="ADDING MEMBER…";}
  if(message)message.textContent="Checking the customer account and company permissions…";
  try{
    const {error}=await db.rpc("yesboss_corporate_team_add",{
      p_account_id:accountId,p_member_email:email,p_member_role:role
    });
    if(error)throw error;
    await loadCustomerCorporateRequests();
  }catch(error){
    console.error("YESBOSS corporate team add:",error);
    if(message)message.textContent=error?.message||"The team member could not be added.";
    if(button?.isConnected){button.disabled=false;button.textContent="ADD COMPANY MEMBER";}
  }
}

async function submitCustomerCorporateTeamInvitation(event) {
  const form=event.target.closest("[data-team-invite]");
  if(!form)return;
  event.preventDefault();
  const accountId=String(form.dataset.accountId||"");
  const email=String(form.elements.namedItem("invite_email")?.value||"").trim().toLowerCase();
  const role=String(form.elements.namedItem("invite_role")?.value||"booker");
  const fullName=String(form.elements.namedItem("invite_full_name")?.value||"").trim();
  const mobile=String(form.elements.namedItem("invite_mobile")?.value||"").trim();
  const message=form.querySelector("[data-invite-message]");
  const button=form.querySelector('button[type="submit"]');
  if(!accountId||! /^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(email)||email.length>254||
     fullName.length<2||fullName.length>100||!/^\\+[1-9][0-9]{7,14}$/.test(mobile)||
     !["company_admin","booker","viewer"].includes(role)){
    if(message)message.textContent="Enter a valid email address and company role.";
    return;
  }
  if(button){button.disabled=true;button.textContent="SENDING INVITATION…";}
  if(message)message.textContent="Checking company permissions and sending the secure invitation…";
  try{
    const {data,error}=await db.functions.invoke("yesboss-corporate-invitations",{
      body:{action:"create",account_id:accountId,email,member_role:role,full_name:fullName,mobile}
    });
    if(error)throw error;
    if(data?.error)throw new Error(data.error);
    if(message)message.textContent="Invitation email sent. The invitation expires in one hour and must be accepted using this email address.";
    form.reset();
    await loadCustomerCorporateRequests();
  }catch(error){
    console.error("YESBOSS corporate invitation:",error);
    if(message)message.textContent=error?.message||"The invitation could not be sent. Check Auth email configuration.";
  }finally{
    if(button?.isConnected){button.disabled=false;button.textContent="SEND EMAIL INVITATION";}
  }
}

async function acceptCustomerCorporateInvitationFromUrl() {
  if(!currentUser||String(currentProfile?.role||"")!=="customer")return;
  let token="";
  try{token=new URL(window.location.href).searchParams.get("corporate_invite")||"";}catch{return;}
  if(!token)return;
  const url=new URL(window.location.href);
  url.searchParams.delete("corporate_invite");
  window.history.replaceState({},document.title,url.toString());
  if(!/^[0-9a-f]{64}$/i.test(token)) {
    window.alert("This YESBOSS company invitation link is invalid.");
    return;
  }
  try{
    const {data,error}=await db.functions.invoke("yesboss-corporate-invitations",{
      body:{action:"accept",token}
    });
    if(error)throw error;
    if(data?.error)throw new Error(data.error);
    window.alert("Your YESBOSS corporate invitation has been accepted. Company access is now active.");
  }catch(error){
    console.error("YESBOSS corporate invitation acceptance:",error);
    window.alert(error?.message||"The company invitation could not be accepted. Sign in with the invited email and try again.");
  }
}

async function handleCustomerCorporateTeamAction(event) {
  const button=event.target.closest("[data-team-update]");
  if(!button)return;
  const accountId=String(button.dataset.accountId||"");
  const memberId=String(button.dataset.memberId||"");
  const row=button.closest("tr");
  const role=row?.querySelector("[data-team-role]")?.value;
  const status=row?.querySelector("[data-team-status]")?.value;
  if(!accountId||!memberId||!["company_admin","booker","viewer"].includes(role)||
     !["active","suspended"].includes(status))return;
  button.disabled=true;
  button.textContent="SAVING…";
  try{
    const {error}=await db.rpc("yesboss_corporate_team_update_member",{
      p_account_id:accountId,p_member_id:memberId,p_member_role:role,p_member_status:status
    });
    if(error)throw error;
    await loadCustomerCorporateRequests();
  }catch(error){
    console.error("YESBOSS corporate team update:",error);
    button.disabled=false;
    button.textContent="SAVE";
    window.alert(error?.message||"The company member could not be updated.");
  }
}

async function submitCustomerCorporateBookingRequest(event) {
  const form=event.target.closest("[data-corporate-booking-form]");
  if(!form)return;
  event.preventDefault();
  if(!currentUser||String(currentProfile?.role||"")!=="customer")return;
  const field=name=>String(form.elements.namedItem(name)?.value||"").trim();
  const accountId=String(form.dataset.accountId||"");
  const payload={
    customer_user_id:currentUser.id,
    customer_name:field("customer_name"),
    customer_phone:field("customer_phone"),
    pickup_location:field("pickup_location"),
    dropoff_location:field("dropoff_location"),
    booking_date:field("booking_date"),
    pickup_time:field("pickup_time"),
    passenger_count:Number(field("passenger_count")||1),
    vehicle_type:field("vehicle_type"),
    notes:field("notes")||null,
    corporate_account_id:accountId,
    status:"pending",
    reviewed_by:null,
    reviewed_at:null,
    linked_booking_id:null
  };
  const message=form.querySelector("[data-corporate-booking-message]");
  const button=form.querySelector('button[type="submit"]');
  const requestedPickup=new Date(payload.booking_date+"T"+payload.pickup_time+":00+04:00");
  if(!accountId||payload.customer_name.length<2||payload.customer_name.length>100||payload.customer_phone.length<5||payload.customer_phone.length>30||
     payload.pickup_location.length<2||payload.pickup_location.length>300||payload.dropoff_location.length<2||payload.dropoff_location.length>300||
     !payload.booking_date||!payload.pickup_time||!Number.isInteger(payload.passenger_count)||payload.passenger_count<1||payload.passenger_count>20||
     !["Sedan","SUV","Van"].includes(payload.vehicle_type)||payload.notes?.length>1000) {
    if(message)message.textContent="Please complete the company journey details correctly.";
    return;
  }
  if(payload.booking_date<yesbossCustomerDubaiToday()||!Number.isFinite(requestedPickup.getTime())||requestedPickup.getTime()<=Date.now()) {
    if(message)message.textContent="Choose a future pickup date and time in Dubai.";
    return;
  }
  if(button){button.disabled=true;button.textContent="SUBMITTING…";}
  if(message)message.textContent="Sending the company booking request securely to YESBOSS…";
  try{
    const {error}=await db.from("customer_booking_requests").insert(payload).select("id").single();
    if(error)throw error;
    if(message)message.textContent="Company booking request submitted. YESBOSS office will review and confirm it.";
    await Promise.all([loadMyCustomerRequests(),loadCustomerCorporateRequests()]);
  }catch(error){
    console.error("YESBOSS corporate booking request:",error);
    if(message)message.textContent=error?.message||"Could not submit the company booking request. Please retry.";
    if(button?.isConnected){button.disabled=false;button.textContent="SUBMIT COMPANY BOOKING REQUEST";}
  }
}

async function submitCustomerCorporateRequest(event) {
  event.preventDefault();
  if(!currentUser||String(currentProfile?.role||"")!=="customer") return;
  const form=event.currentTarget;
  const button=document.getElementById("ybCustomerCorporateSubmit");
  const message=document.getElementById("ybCustomerCorporateMessage");
  const email=String(document.getElementById("ybCorporateEmail")?.value||"").trim();
  const monthly=Number(document.getElementById("ybCorporateRides")?.value||10);
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { if(message) message.textContent="Enter a valid business email address."; return; }
  if(!Number.isInteger(monthly)||monthly<1||monthly>5000) { if(message) message.textContent="Monthly rides must be between 1 and 5,000."; return; }
  const payload={
    customer_user_id:currentUser.id,
    company_name:String(document.getElementById("ybCorporateCompany")?.value||"").trim(),
    contact_person:String(document.getElementById("ybCorporateContact")?.value||"").trim(),
    business_email:email,
    business_phone:String(document.getElementById("ybCorporatePhone")?.value||"").trim(),
    trade_license_number:String(document.getElementById("ybCorporateLicense")?.value||"").trim()||null,
    estimated_monthly_rides:monthly,
    billing_address:String(document.getElementById("ybCorporateAddress")?.value||"").trim()||null,
    additional_notes:String(document.getElementById("ybCorporateNotes")?.value||"").trim(),
    status:"pending"
  };
  if(payload.company_name.length<2||payload.contact_person.length<2||payload.business_phone.length<5) { if(message) message.textContent="Complete the required company and contact details."; return; }
  if(button) { button.disabled=true; button.textContent="SUBMITTING…"; }
  try {
    const {error}=await db.from("customer_corporate_account_requests").insert(payload);
    if(error) throw error;
    form.reset();
    const rides=document.getElementById("ybCorporateRides"); if(rides) rides.value="10";
    if(message) message.textContent="Your request was submitted. YESBOSS office approval is required before account activation.";
    await loadCustomerCorporateRequests();
  } catch(error) {
    console.error("YESBOSS submit corporate request:",error);
    if(message) message.textContent="Could not submit your request. Please check your connection and retry.";
  } finally {
    if(button?.isConnected) { button.disabled=false; button.textContent="SUBMIT CORPORATE REQUEST"; }
  }
}

async function loadCustomerSupport() {
  const target=document.getElementById("ybCustomerSupportDetails"),message=document.getElementById("ybCustomerSupportMessage");
  if(!target||!currentUser||String(currentProfile?.role||"")!=="customer")return;
  const version=++yesbossCustomerSupportLoadVersion;target.innerHTML='<p class="muted">Loading YESBOSS office contact details…</p>';
  try {
    const {data,error}=await db.rpc("yesboss_customer_support_contact");
    if(version!==yesbossCustomerSupportLoadVersion||!target.isConnected)return;if(error)throw error;
    const c=Array.isArray(data)?data[0]:data;
    if(!c){target.innerHTML='<div class="yb-customer-empty-state"><strong>Contact details are not configured</strong><p>Please use the contact details provided with your booking confirmation.</p></div>';if(message)message.textContent="No public office contact details are configured yet.";return;}
    const phone=String(c.phone||"").trim(),email=String(c.email||"").trim(),website=String(c.website||"").trim(),phoneHref=phone.replace(/[^+\d]/g,"");
    target.innerHTML='<div class="yb-customer-support-card"><p><strong>'+yesbossCustomerEscape(c.legal_name||"YESBOSS Luxury Transport LLC")+'</strong></p>'+(phone?'<p>Office phone<br><a href="tel:'+yesbossCustomerEscape(phoneHref)+'">'+yesbossCustomerEscape(phone)+'</a></p>':"")+(email?'<p>Office email<br><a href="mailto:'+yesbossCustomerEscape(email)+'">'+yesbossCustomerEscape(email)+'</a></p>':"")+(website&&/^https:\/\//i.test(website)?'<p><a href="'+yesbossCustomerEscape(website)+'" target="_blank" rel="noopener noreferrer">YESBOSS website</a></p>':"")+(!phone&&!email&&!website?'<p class="muted">Office contact details have not been added yet. Please use the details on your booking confirmation.</p>':"")+'</div>';
    if(message)message.textContent="Official office contact details loaded.";
  }catch(error){if(version!==yesbossCustomerSupportLoadVersion||!target.isConnected)return;console.error("YESBOSS customer support:",error);target.innerHTML='<div class="yb-customer-empty-state"><strong>Contact details are temporarily unavailable</strong><p>Please refresh when your connection is available.</p></div>';if(message)message.textContent="Could not load YESBOSS contact details.";}
}

window.yesbossCustomerCatalog = [];

function yesbossFormatCatalogPrice(row) {
  return row.price_mode === "fixed" && row.price_amount !== null
    ? String(row.price_currency || "AED") + " " + Number(row.price_amount).toFixed(2)
    : "Price on request";
}

function updateYesbossCustomerPriceSummary() {
  const target=document.getElementById("ybCustomerPriceSummary");
  if(!target)return;
  const catalog=window.yesbossCustomerCatalog||[];
  const serviceCode=document.getElementById("customerRideService")?.value||"";
  const service=catalog.find(row=>row.item_type==="service"&&row.code===serviceCode);
  const packageId=document.querySelector('input[name="customerRidePackage"]:checked')?.value||"";
  const packageRow=catalog.find(row=>row.item_type==="package"&&row.id===packageId);
  const extraIds=Array.from(document.querySelectorAll('input[name="customerRideExtra"]:checked')).map(input=>input.value);
  const extras=extraIds.map(id=>catalog.find(row=>row.item_type==="extra"&&row.id===id)).filter(Boolean);
  if(!service||!packageRow){target.textContent="Select a service and package to see the price.";return;}
  const hourly=serviceCode==="hourly_chauffeur";
  const duration=Number(document.getElementById("customerRideHours")?.value||0);
  const validDuration=[2,3,4,5,6,8,10,12].includes(duration);
  const rows=[{row:service,label:hourly?"Chauffeur hourly rate":"Service"} ,{row:packageRow,label:"Selected package"},...extras.map(row=>({row,label:row.name}))];
  const quoteItems=rows.filter(item=>item.row.price_mode!=="fixed"||item.row.price_amount===null);
  const fixedRows=rows.filter(item=>item.row.price_mode==="fixed"&&item.row.price_amount!==null);
  const lines=fixedRows.map(item=>{
    const rate=Number(item.row.price_amount);
    const multiplier=hourly&&item.row===service&&validDuration?duration:1;
    const amount=rate*multiplier;
    const detail=hourly&&item.row===service?(validDuration?" · "+duration+" hours × AED "+rate.toFixed(2):" · choose a valid duration"):"";
    return '<div class="yb-price-line"><span>'+escapeText(item.label)+detail+'</span><strong>'+escapeText(String(item.row.price_currency||"AED"))+' '+amount.toFixed(2)+'</strong></div>';
  });
  if(hourly&&!validDuration){
    target.innerHTML='<strong>Choose chauffeur duration</strong><p class="muted">Select a valid hourly package duration to calculate the estimate.</p>';
    return;
  }
  const total=fixedRows.reduce((sum,item)=>sum+Number(item.row.price_amount||0)*(hourly&&item.row===service?duration:1),0);
  const currency=String(service.price_currency||"AED");
  const quoteNote=quoteItems.length?'<p class="yb-price-quote-note"><strong>Quotation required:</strong> '+quoteItems.map(item=>escapeText(item.row.name)).join(", ")+'</p>':"";
  const returnDate=document.getElementById("customerRideReturnDate")?.value||"";
  const returnNote=returnDate?'<p class="yb-price-quote-note">Return journey requested. The return fare is not included in this estimate and will be confirmed by YESBOSS.</p>':"";
  const breakdown=lines.length?'<div class="yb-price-breakdown">'+lines.join("")+'</div>':"";
  const totalLabel=quoteItems.length?"Fixed-price items subtotal":"Estimated total";
  target.innerHTML=breakdown+(fixedRows.length?'<div class="yb-price-total"><span>'+totalLabel+'</span><strong>'+escapeText(currency)+' '+total.toFixed(2)+'</strong></div>':"")+
    (quoteItems.length?'<strong>Additional quotation required</strong>':"")+
    quoteNote+returnNote+
    '<p class="muted">Estimate based on active YESBOSS catalogue prices. Final fare and vehicle availability are confirmed by the YESBOSS office.</p>';
}

async function loadYesbossCustomerServiceCatalog() {
  const packages = document.getElementById("ybCustomerPackageOptions");
  const extras = document.getElementById("ybCustomerExtraOptions");
  if (!packages || !extras) return;
  try {
    const { data, error } = await db.from("yesboss_service_catalog")
      .select("id,item_type,code,name,description,features,price_amount,price_currency,price_mode,active,display_order")
      .eq("active", true).order("display_order", { ascending: true }).order("name", { ascending: true });
    if (error) throw error;
    window.yesbossCustomerCatalog = Array.isArray(data) ? data : [];
    const serviceRows = window.yesbossCustomerCatalog.filter(row => row.item_type === "service");
    const packageRows = window.yesbossCustomerCatalog.filter(row => row.item_type === "package");
    const extraRows = window.yesbossCustomerCatalog.filter(row => row.item_type === "extra");
    const serviceSelect = document.getElementById("customerRideService");
    if (serviceSelect) {
      serviceSelect.innerHTML = serviceRows.length ? serviceRows.map(row => '<option value="' + escapeText(row.code) + '">' + escapeText(row.name) + ' — ' + escapeText(yesbossFormatCatalogPrice(row)) + '</option>').join("") : '<option value="">No booking services available</option>';
      serviceSelect.dispatchEvent(new Event("change"));
    }
    packages.innerHTML = packageRows.length ? packageRows.map((row,index) =>
      '<label class="yb-package-option"><input type="radio" name="customerRidePackage" value="' + escapeText(row.id) + '"' + (index===0?' checked':'') + '><span class="yb-package-card"><strong>' + escapeText(row.name) + '</strong><small class="yb-package-tag">' + escapeText(row.description || "YESBOSS service package") + '</small><span class="yb-package-price">' + escapeText(yesbossFormatCatalogPrice(row)) + '</span>' +
      (Array.isArray(row.features)?row.features:[]).map(feature=>'<span class="yb-package-feature">' + escapeText(feature) + '</span>').join("") + '</span></label>'
    ).join("") : '<p class="muted">No service packages are currently available. Please contact YESBOSS.</p>';
    extras.innerHTML = extraRows.length ? extraRows.map(row =>
      '<label><input type="checkbox" name="customerRideExtra" value="' + escapeText(row.id) + '"> ' + escapeText(row.name) + ' — ' + escapeText(yesbossFormatCatalogPrice(row)) + (row.description?' <small>('+escapeText(row.description)+')</small>':'') + '</label>'
    ).join("") : '<p class="muted">No optional extras are currently offered.</p>';
    document.querySelectorAll('input[name="customerRidePackage"],input[name="customerRideExtra"]').forEach(input=>input.addEventListener("change",updateYesbossCustomerPriceSummary));
    serviceSelect?.addEventListener("change",updateYesbossCustomerPriceSummary);
    document.getElementById("customerRideHours")?.addEventListener("change",updateYesbossCustomerPriceSummary);
    document.getElementById("customerRideReturnDate")?.addEventListener("change",updateYesbossCustomerPriceSummary);
    updateYesbossCustomerPriceSummary();
  } catch (error) {
    console.error("YESBOSS service catalogue:", error);
    window.yesbossCustomerCatalog = [];
    packages.innerHTML = '<p class="muted">Service packages could not be loaded. Please refresh or contact YESBOSS.</p>';
    extras.innerHTML = '<p class="muted">Optional extras are temporarily unavailable.</p>';
  }
}


async function loadYesbossCustomerFleet() {
  const select = document.getElementById("customerRidePreferredVehicle");
  const cards = document.getElementById("ybCustomerFleetCards");
  const classSelect = document.getElementById("customerRideVehicle");
  if (!select || !cards) return;
  const render = () => {
    const currentClass = classSelect?.value || "Sedan";
    const rows = (window.yesbossCustomerFleet || []).filter(row => String(row.vehicle_type || "").toLowerCase() === currentClass.toLowerCase());
    const previous = select.value;
    select.innerHTML = '<option value="">Any available vehicle in this class</option>' + rows.map(row =>
      '<option value="' + escapeText(row.id) + '">' + escapeText(String(row.make_model || "YESBOSS vehicle").replace(/\\s*\\|\\s*/g," ")) +
      (row.color ? ' · ' + escapeText(row.color) : '') + '</option>'
    ).join("");
    if (rows.some(row => row.id === previous)) select.value = previous;
    cards.innerHTML = rows.length ? '<div class="yb-customer-fleet-grid">' + rows.map(row => {
      const image = typeof safeVehicleImageUrl === "function" ? safeVehicleImageUrl(row.image_url) : "";
      const name = String(row.make_model || "YESBOSS vehicle").replace(/\\s*\\|\\s*/g," ");
      return '<button type="button" class="yb-customer-fleet-card' + (select.value === row.id ? ' is-selected' : '') + '" data-customer-fleet-id="' + escapeText(row.id) + '">' +
        (image ? '<img src="' + escapeText(image) + '" alt="' + escapeText(name) + '" loading="lazy" referrerpolicy="no-referrer">' : '<span class="yb-customer-fleet-no-photo">YESBOSS</span>') +
        '<strong>' + escapeText(name) + '</strong><small>' + escapeText(row.color || row.vehicle_type || "Company vehicle") + '</small><span>SELECT VEHICLE</span></button>';
    }).join("") + '</div>' : '<p class="muted yb-customer-fleet-empty">No active ' + escapeText(currentClass) + ' vehicles are currently listed. Choose “Any available vehicle” and YESBOSS will confirm the model.</p>';
    cards.querySelectorAll("[data-customer-fleet-id]").forEach(card => card.addEventListener("click", () => {
      select.value = card.dataset.customerFleetId || "";
      cards.querySelectorAll(".yb-customer-fleet-card").forEach(item => item.classList.toggle("is-selected", item === card));
    }));
  };
  try {
    const { data, error } = await db.rpc("yesboss_customer_available_vehicles");
    if (error) throw error;
    window.yesbossCustomerFleet = Array.isArray(data) ? data : [];
    render();
    classSelect?.addEventListener("change", render);
  } catch (error) {
    console.error("YESBOSS customer fleet:", error);
    window.yesbossCustomerFleet = [];
    select.innerHTML = '<option value="">Any available vehicle in this class</option>';
    cards.innerHTML = '<p class="muted">Company vehicle details are temporarily unavailable. YESBOSS will confirm your vehicle.</p>';
  }
}



let yesbossCustomerRewardsWallet = null;
let yesbossCustomerRewardsLoadVersion = 0;
function updateCustomerRewardsEstimate() {
  const input=document.getElementById("ybCustomerRedeemPoints");
  const target=document.getElementById("ybCustomerRewardsEstimate");
  if(!target)return;
  const points=Number(input?.value||0), wallet=yesbossCustomerRewardsWallet;
  if(!wallet?.program_active || Number(wallet.redemption_aed_per_point)<=0) {
    target.textContent="Redemption is not currently enabled by YESBOSS.";
    return;
  }
  if(!Number.isInteger(points)||points<=0) { target.textContent="Enter the points you would like to redeem."; return; }
  target.textContent="Estimated value: AED "+(points*Number(wallet.redemption_aed_per_point)).toFixed(2)+" · subject to office approval.";
}
async function loadCustomerRewards() {
  if(!currentUser||String(currentProfile?.role||"")!=="customer")return;
  const summary=document.getElementById("ybCustomerRewardsSummary");
  const history=document.getElementById("ybCustomerRewardsHistory");
  const requests=document.getElementById("ybCustomerRewardsRequests");
  const message=document.getElementById("ybCustomerRewardsMessage");
  if(!summary||!history||!requests)return;
  const version=++yesbossCustomerRewardsLoadVersion;
  summary.innerHTML='<p class="muted">Loading your rewards wallet…</p>';
  try {
    const [walletResult,ledgerResult,requestResult]=await Promise.all([
      db.rpc("yesboss_customer_loyalty_wallet"),
      db.from("customer_loyalty_ledger").select("id,points_delta,event_type,description,created_at").eq("customer_user_id",currentUser.id).order("created_at",{ascending:false}).limit(50),
      db.from("customer_loyalty_redemption_requests").select("id,points_requested,estimated_aed_value,status,review_notes,created_at").eq("customer_user_id",currentUser.id).order("created_at",{ascending:false}).limit(30)
    ]);
    if(version!==yesbossCustomerRewardsLoadVersion||!summary.isConnected)return;
    if(walletResult.error)throw walletResult.error;
    if(ledgerResult.error)throw ledgerResult.error;
    if(requestResult.error)throw requestResult.error;
    yesbossCustomerRewardsWallet=Array.isArray(walletResult.data)?walletResult.data[0]:walletResult.data;
    const wallet=yesbossCustomerRewardsWallet||{};
    summary.innerHTML='<div class="yb-rewards-balance"><div><small>AVAILABLE POINTS</small><strong>'+Number(wallet.points_balance||0).toLocaleString("en-AE")+'</strong><span>points</span></div><div><small>LIFETIME EARNED</small><strong>'+Number(wallet.lifetime_earned||0).toLocaleString("en-AE")+'</strong><span>points</span></div></div><p class="yb-rewards-program-state">'+(wallet.program_active?"Rewards programme active":"Rewards programme not yet activated by YESBOSS")+'</p>'+(wallet.program_active?'<p class="muted">Earn rate: '+Number(wallet.points_per_aed||0)+' point(s) per AED 1 · Redemption value: AED '+Number(wallet.redemption_aed_per_point||0).toFixed(4)+' per point · Minimum: '+Number(wallet.minimum_redemption_points||0)+' points</p>':'<p class="muted">Your wallet is ready. Points will begin accruing on eligible paid invoices after the company activates and configures the programme.</p>');
    const ledger=ledgerResult.data||[];
    history.innerHTML=ledger.length?'<div class="yb-rewards-history">'+ledger.map(row=>'<article><div><strong>'+yesbossCustomerEscape(row.event_type.replaceAll("_"," ").toUpperCase())+'</strong><small>'+yesbossCustomerEscape(row.description||"Rewards activity")+' · '+yesbossCustomerEscape(new Date(row.created_at).toLocaleDateString())+'</small></div><b class="'+(Number(row.points_delta)>0?"is-positive":"is-negative")+'">'+(Number(row.points_delta)>0?"+":"")+Number(row.points_delta).toLocaleString("en-AE")+'</b></article>').join("")+'</div>':'<p class="muted">No points activity yet.</p>';
    const rows=requestResult.data||[];
    requests.innerHTML=rows.length?'<div class="yb-rewards-history">'+rows.map(row=>'<article><div><strong>'+Number(row.points_requested).toLocaleString("en-AE")+' points · AED '+Number(row.estimated_aed_value).toFixed(2)+'</strong><small>'+yesbossCustomerEscape(new Date(row.created_at).toLocaleDateString())+(row.review_notes?' · '+yesbossCustomerEscape(row.review_notes):"")+'</small></div><span class="yb-rewards-request-state">'+yesbossCustomerEscape(row.status.toUpperCase())+'</span></article>').join("")+'</div>':'<p class="muted">No redemption requests yet.</p>';
    const submit=document.getElementById("ybCustomerRewardsSubmit");
    if(submit)submit.disabled=!wallet.program_active||Number(wallet.redemption_aed_per_point)<=0;
    const pointsInput=document.getElementById("ybCustomerRedeemPoints");
    if(pointsInput){pointsInput.max=String(Math.max(0,Number(wallet.points_balance||0)));pointsInput.min=String(Math.max(1,Number(wallet.minimum_redemption_points||1)));}
    updateCustomerRewardsEstimate();
    if(message)message.textContent="Rewards wallet updated.";
  } catch(error) {
    if(version!==yesbossCustomerRewardsLoadVersion||!summary.isConnected)return;
    console.error("YESBOSS customer rewards:",error);
    summary.innerHTML='<div class="yb-customer-empty-state"><strong>Rewards wallet unavailable</strong><p>Please refresh or contact YESBOSS if the issue continues.</p></div>';
    history.textContent="Points history could not be loaded.";
    requests.textContent="Redemption requests could not be loaded.";
    if(message)message.textContent=error?.message||"Could not load your rewards wallet.";
  }
}
async function submitCustomerRewardsRedemption(event) {
  event.preventDefault();
  if(!currentUser||String(currentProfile?.role||"")!=="customer")return;
  const input=document.getElementById("ybCustomerRedeemPoints");
  const button=document.getElementById("ybCustomerRewardsSubmit");
  const message=document.getElementById("ybCustomerRewardsMessage");
  const points=Number(input?.value||0);
  if(!Number.isInteger(points)||points<=0){if(message)message.textContent="Enter a valid whole number of points.";return;}
  if(button){button.disabled=true;button.textContent="SUBMITTING…";}
  try {
    const {data,error}=await db.rpc("yesboss_customer_request_loyalty_redemption",{p_points:points});
    if(error)throw error;
    if(input)input.value="";
    if(message)message.textContent="Your redemption request was sent to YESBOSS for review. Points are deducted only if the office approves it.";
    await loadCustomerRewards();
  } catch(error) {
    if(message)message.textContent=error?.message||"Could not submit your redemption request.";
  } finally {
    if(button?.isConnected){button.disabled=!yesbossCustomerRewardsWallet?.program_active;button.textContent="REQUEST REDEMPTION";}
  }
}



let yesbossLostFoundLoadVersion=0;
async function loadCustomerLostFoundBookings() {
  if(!currentUser||String(currentProfile?.role||"")!=="customer")return;
  const select=document.getElementById("ybLostFoundBooking");if(!select)return;
  try{
    const {data,error}=await db.from("customer_booking_requests")
      .select("id,booking_date,pickup_location,dropoff_location,linked_booking_id")
      .eq("customer_user_id",currentUser.id).order("booking_date",{ascending:false}).limit(100);
    if(error)throw error;
    const previous=select.value;
    select.innerHTML='<option value="">Not linked to a specific journey</option>'+(data||[]).map(r=>'<option value="'+yesbossCustomerEscape(r.id)+'">'+yesbossCustomerEscape(r.booking_date+' · '+r.pickup_location+' → '+r.dropoff_location)+'</option>').join("");
    if(previous&&Array.from(select.options).some(o=>o.value===previous))select.value=previous;
  }catch(error){console.warn("YESBOSS Lost & Found journey list:",error);}
}
async function loadCustomerLostFoundReports() {
  if(!currentUser||String(currentProfile?.role||"")!=="customer")return;
  const target=document.getElementById("ybCustomerLostFoundRows");if(!target)return;
  const version=++yesbossLostFoundLoadVersion;
  target.innerHTML='<p class="muted">Loading your reports…</p>';
  try{
    const {data,error}=await db.from("customer_lost_found_reports")
      .select("id,report_type,item_category,item_description,last_seen_at,location_description,photo_path,status,office_notes,created_at")
      .eq("customer_user_id",currentUser.id).order("created_at",{ascending:false}).limit(50);
    if(error)throw error;if(version!==yesbossLostFoundLoadVersion||!target.isConnected)return;
    const rows=data||[];
    const cards=await Promise.all(rows.map(async row=>{
      let photo="";
      if(row.photo_path){const signed=await db.storage.from("customer-lost-found").createSignedUrl(row.photo_path,900);if(!signed.error&&signed.data?.signedUrl)photo='<a class="yb-lostfound-photo-link" href="'+yesbossCustomerEscape(signed.data.signedUrl)+'" target="_blank" rel="noopener">VIEW ATTACHED PHOTO</a>';}
      return '<article class="yb-lostfound-report"><div class="yb-lostfound-report-head"><strong>'+(row.report_type==="lost"?"ITEM LOST":"ITEM FOUND")+'</strong><span class="yb-lostfound-status status-'+yesbossCustomerEscape(row.status)+'">'+yesbossCustomerEscape(row.status.replaceAll("_"," ").toUpperCase())+'</span></div><p>'+yesbossCustomerEscape(row.item_description)+'</p><small>'+yesbossCustomerEscape(row.item_category.replaceAll("_"," "))+' · '+yesbossCustomerEscape(row.location_description)+' · '+yesbossCustomerEscape(new Date(row.created_at).toLocaleDateString())+'</small>'+photo+(row.office_notes?'<div class="yb-lostfound-office-note"><strong>YESBOSS update</strong><p>'+yesbossCustomerEscape(row.office_notes)+'</p></div>':"")+'</article>';
    }));
    if(version!==yesbossLostFoundLoadVersion||!target.isConnected)return;
    target.innerHTML=cards.length?cards.join(""):'<div class="yb-customer-empty-state"><strong>No reports yet</strong><p>Use the form above to submit a Lost &amp; Found report.</p></div>';
  }catch(error){
    if(version!==yesbossLostFoundLoadVersion||!target.isConnected)return;
    console.error("YESBOSS Lost & Found reports:",error);
    target.innerHTML='<div class="yb-customer-empty-state"><strong>Reports unavailable</strong><p>Please refresh or contact the YESBOSS office.</p></div>';
  }
}
async function submitCustomerLostFoundReport(event) {
  event.preventDefault();
  if(!currentUser||String(currentProfile?.role||"")!=="customer")return;
  const form=document.getElementById("ybCustomerLostFoundForm"),button=document.getElementById("ybCustomerLostFoundSubmit"),message=document.getElementById("ybCustomerLostFoundMessage");
  const file=document.getElementById("ybLostFoundPhoto")?.files?.[0];
  const reportType=document.getElementById("ybLostFoundType")?.value;
  const itemCategory=document.getElementById("ybLostFoundCategory")?.value;
  const description=String(document.getElementById("ybLostFoundDescription")?.value||"").trim();
  const location=String(document.getElementById("ybLostFoundLocation")?.value||"").trim();
  const phone=String(document.getElementById("ybLostFoundPhone")?.value||"").trim();
  const bookingRequestId=document.getElementById("ybLostFoundBooking")?.value||null;
  const lastSeen=document.getElementById("ybLostFoundWhen")?.value;
  const allowedTypes=["image/jpeg","image/png","image/webp"];
  if(!["lost","found"].includes(reportType)||!["electronics","bag_luggage","documents","clothing","jewellery","personal_item","other"].includes(itemCategory)||description.length<10||description.length>2000||location.length<2||location.length>300||phone.length<5||phone.length>40){if(message)message.textContent="Please complete the required details correctly.";return;}
  if(file&&(!allowedTypes.includes(file.type)||file.size>5*1024*1024)){if(message)message.textContent="Choose a JPG, PNG or WEBP image up to 5 MB.";return;}
  if(button){button.disabled=true;button.textContent="SENDING REPORT…";}
  if(message)message.textContent="Submitting your report securely to YESBOSS…";
  let uploadedPath=null;
  try{
    if(file){
      const extension=file.type==="image/jpeg"?"jpg":file.type==="image/png"?"png":"webp";
      uploadedPath=currentUser.id+"/"+crypto.randomUUID()+"."+extension;
      const upload=await db.storage.from("customer-lost-found").upload(uploadedPath,file,{contentType:file.type,upsert:false});
      if(upload.error)throw upload.error;
    }
    const payload={
      customer_user_id:currentUser.id,customer_booking_request_id:bookingRequestId,
      report_type:reportType,item_category:itemCategory,item_description:description,
      last_seen_at:lastSeen?new Date(lastSeen).toISOString():null,
      location_description:location,contact_phone:phone,photo_path:uploadedPath
    };
    const {error}=await db.from("customer_lost_found_reports").insert(payload);
    if(error)throw error;
    form.reset();
    const phoneInput=document.getElementById("ybLostFoundPhone");if(phoneInput)phoneInput.value=currentProfile?.phone||"";
    if(message)message.textContent="Your Lost & Found report has been submitted. YESBOSS office will review it and contact you.";
    await loadCustomerLostFoundReports();await loadCustomerLostFoundBookings();
  }catch(error){
    if(uploadedPath){try{await db.storage.from("customer-lost-found").remove([uploadedPath]);}catch(cleanupError){console.warn("Lost & Found photo cleanup:",cleanupError);}}
    console.error("YESBOSS Lost & Found submission:",error);
    if(message)message.textContent=error?.message||"Your report could not be submitted. Please try again.";
  }finally{if(button?.isConnected){button.disabled=false;button.textContent="SEND LOST & FOUND REPORT";}}
}


function ensureYesbossOfficeLostFoundManager() {
  if(typeof isYesbossOffice!=="function"||!isYesbossOffice()||document.getElementById("yesbossOfficeLostFound"))return;
  const host=document.getElementById("yesbossLoyaltyManager")||document.getElementById("yesbossPromoCodeManager")||document.getElementById("customerRequestRows")?.closest(".card");
  if(!host?.parentElement)return;
  const panel=document.createElement("section");panel.className="card yb-office-lostfound-panel";panel.id="yesbossOfficeLostFound";
  panel.innerHTML='<div class="topline"><div><p class="eyebrow">CUSTOMER ASSISTANCE</p><h3>Lost &amp; Found Reports</h3><p class="muted">Review customer reports, contact details and any securely attached photos.</p></div><button type="button" class="secondary" id="ybOfficeLostFoundRefresh">REFRESH</button></div><p class="message" id="ybOfficeLostFoundMessage">Loading reports…</p><div id="ybOfficeLostFoundRows" class="yb-office-lostfound-list">Loading reports…</div>';
  host.insertAdjacentElement("afterend",panel);
  panel.querySelector("#ybOfficeLostFoundRefresh")?.addEventListener("click",loadYesbossOfficeLostFound);
  panel.addEventListener("click",handleYesbossOfficeLostFoundAction);
  void loadYesbossOfficeLostFound();
}
async function loadYesbossOfficeLostFound() {
  if(typeof isYesbossOffice!=="function"||!isYesbossOffice())return;
  const target=document.getElementById("ybOfficeLostFoundRows"),message=document.getElementById("ybOfficeLostFoundMessage");if(!target||!message)return;
  target.textContent="Loading reports…";
  try{
    const {data,error}=await db.rpc("yesboss_office_customer_lost_found_reports");if(error)throw error;
    const rows=Array.isArray(data)?data:[];
    if(!rows.length){target.innerHTML='<p class="muted">No Lost &amp; Found reports have been submitted.</p>';message.textContent="No reports yet.";return;}
    const cards=await Promise.all(rows.map(async r=>{
      let photo="";
      if(r.photo_path){const signed=await db.storage.from("customer-lost-found").createSignedUrl(r.photo_path,900);if(!signed.error&&signed.data?.signedUrl)photo='<a href="'+escapeText(signed.data.signedUrl)+'" target="_blank" rel="noopener">VIEW PRIVATE PHOTO</a>';}
      const route=r.booking_date?'<p><strong>Journey:</strong> '+escapeText(r.booking_date)+' · '+escapeText(r.pickup_location||"Pickup")+' → '+escapeText(r.dropoff_location||"Drop-off")+(r.booking_reference?' · '+escapeText(r.booking_reference):"")+'</p>':"";
      return '<article class="yb-office-lostfound-card" data-lostfound-card="'+escapeText(r.report_id)+'"><div class="yb-office-lostfound-head"><div><strong>'+escapeText(r.report_type.toUpperCase())+' · '+escapeText(r.item_category.replaceAll("_"," "))+'</strong><small>'+escapeText(r.customer_name)+' · '+escapeText(new Date(r.created_at).toLocaleString())+'</small></div><span>'+escapeText(r.status.replaceAll("_"," ").toUpperCase())+'</span></div><p>'+escapeText(r.item_description)+'</p><p><strong>Last seen / found:</strong> '+escapeText(r.location_description)+(r.last_seen_at?' · '+escapeText(new Date(r.last_seen_at).toLocaleString()):"")+'</p>'+route+'<p><strong>Contact:</strong> <a href="tel:'+escapeText(r.contact_phone)+'">'+escapeText(r.contact_phone)+'</a></p>'+photo+'<label>Office status</label><select data-lostfound-status><option value="reviewing"'+(r.status==="reviewing"?' selected':"")+'>Reviewing</option><option value="item_located"'+(r.status==="item_located"?' selected':"")+'>Item located</option><option value="resolved"'+(r.status==="resolved"?' selected':"")+'>Resolved</option><option value="closed"'+(r.status==="closed"?' selected':"")+'>Closed</option></select><label>Office update / notes</label><textarea data-lostfound-notes maxlength="1500" rows="2" placeholder="Add an update for the customer">'+escapeText(r.office_notes||"")+'</textarea><button type="button" data-lostfound-save="'+escapeText(r.report_id)+'">SAVE UPDATE</button></article>';
    }));
    target.innerHTML=cards.join("");message.textContent=rows.length+" Lost &amp; Found report(s).";
  }catch(error){console.error("YESBOSS office Lost & Found:",error);target.textContent="Could not load reports. Check migration and staff permissions.";message.textContent=error?.message||"Lost & Found inbox unavailable.";}
}
async function handleYesbossOfficeLostFoundAction(event) {
  const button=event.target.closest("[data-lostfound-save]");if(!button||typeof isYesbossOffice!=="function"||!isYesbossOffice())return;
  const card=button.closest("[data-lostfound-card]"),id=button.dataset.lostfoundSave,status=card?.querySelector("[data-lostfound-status]")?.value,notes=card?.querySelector("[data-lostfound-notes]")?.value||"";
  if(!id||!["reviewing","item_located","resolved","closed"].includes(status)||notes.length>1500)return;
  button.disabled=true;button.textContent="SAVING…";
  try{const {error}=await db.rpc("yesboss_review_customer_lost_found",{p_report_id:id,p_status:status,p_office_notes:notes});if(error)throw error;await loadYesbossOfficeLostFound();}
  catch(error){const message=document.getElementById("ybOfficeLostFoundMessage");if(message)message.textContent=error?.message||"Could not save report update.";button.disabled=false;button.textContent="SAVE UPDATE";}
}

function ensureYesbossLoyaltyManager() {
  if(typeof isYesbossOffice!=="function"||!isYesbossOffice()||document.getElementById("yesbossLoyaltyManager"))return;
  const host=document.getElementById("yesbossPromoCodeManager")||document.getElementById("yesbossServiceCatalogManager")||document.getElementById("customerRequestRows")?.closest(".card");
  if(!host?.parentElement)return;
  const panel=document.createElement("section");
  panel.className="card yb-office-loyalty-manager";panel.id="yesbossLoyaltyManager";
  panel.innerHTML='<div class="topline"><div><p class="eyebrow">CUSTOMER RETENTION</p><h3>Loyalty &amp; Rewards Settings</h3><p class="muted">Set company-approved earn and redemption rates. The programme stays off until you activate it.</p></div><button type="button" class="secondary" id="ybLoyaltyRefresh">REFRESH</button></div><form id="ybLoyaltySettingsForm"><div class="form-grid"><div><label>Points earned per AED 1 paid</label><input id="ybLoyaltyEarnRate" type="number" min="0" max="10000" step="0.01" value="0" required></div><div><label>Redemption value per point (AED)</label><input id="ybLoyaltyPointValue" type="number" min="0" max="100" step="0.0001" value="0" required></div><div><label>Minimum points to redeem</label><input id="ybLoyaltyMinimum" type="number" min="0" step="1" value="0" required></div></div><label><input id="ybLoyaltyActive" type="checkbox"> Activate loyalty programme</label><button type="submit" id="ybLoyaltySave">SAVE REWARDS SETTINGS</button><p class="message" id="ybLoyaltyMessage" role="status"></p></form><h4>Customer redemption requests</h4><div id="ybLoyaltyRequests" class="table-wrap">Loading requests…</div>';
  host.insertAdjacentElement("afterend",panel);
  panel.querySelector("#ybLoyaltySettingsForm")?.addEventListener("submit",saveYesbossLoyaltySettings);
  panel.querySelector("#ybLoyaltyRefresh")?.addEventListener("click",loadYesbossLoyaltyManager);
  panel.addEventListener("click",handleYesbossLoyaltyReview);
  void loadYesbossLoyaltyManager();
}
async function loadYesbossLoyaltyManager() {
  if(typeof isYesbossOffice!=="function"||!isYesbossOffice())return;
  const rows=document.getElementById("ybLoyaltyRequests"),message=document.getElementById("ybLoyaltyMessage");
  try {
    const [settingsResult,requestsResult]=await Promise.all([
      db.from("customer_loyalty_settings").select("active,points_per_aed,redemption_aed_per_point,minimum_redemption_points").eq("id",true).maybeSingle(),
      db.rpc("yesboss_office_customer_loyalty_redemptions")
    ]);
    if(settingsResult.error)throw settingsResult.error;if(requestsResult.error)throw requestsResult.error;
    const s=settingsResult.data||{};
    const earn=document.getElementById("ybLoyaltyEarnRate"),value=document.getElementById("ybLoyaltyPointValue"),min=document.getElementById("ybLoyaltyMinimum"),active=document.getElementById("ybLoyaltyActive");
    if(earn)earn.value=String(s.points_per_aed??0);if(value)value.value=String(s.redemption_aed_per_point??0);if(min)min.value=String(s.minimum_redemption_points??0);if(active)active.checked=!!s.active;
    const data=requestsResult.data||[];
    if(rows)rows.innerHTML=data.length?'<table><thead><tr><th>Customer</th><th>Points / Value</th><th>Status</th><th>Review</th></tr></thead><tbody>'+data.map(r=>'<tr><td>'+escapeText(r.customer_name||"Customer")+'<br><small>'+escapeText(new Date(r.created_at).toLocaleDateString())+'</small></td><td>'+Number(r.points_requested).toLocaleString("en-AE")+' pts<br>AED '+Number(r.estimated_aed_value).toFixed(2)+'</td><td>'+escapeText(r.status.toUpperCase())+(r.review_notes?'<br><small>'+escapeText(r.review_notes)+'</small>':"")+'</td><td>'+(r.status==="pending"?'<button type="button" data-loyalty-review="approved" data-loyalty-id="'+escapeText(r.request_id)+'">APPROVE</button> <button type="button" class="secondary" data-loyalty-review="declined" data-loyalty-id="'+escapeText(r.request_id)+'">DECLINE</button>':"—")+'</td></tr>').join("")+'</tbody></table>':'<p>No rewards redemption requests yet.</p>';
    if(message)message.textContent="Company rewards settings loaded.";
  }catch(error){console.error("YESBOSS loyalty manager:",error);if(rows)rows.textContent="Could not load rewards requests. Check migration and staff permissions.";if(message)message.textContent=error?.message||"Rewards settings unavailable.";}
}
async function saveYesbossLoyaltySettings(event) {
  event.preventDefault();if(typeof isYesbossOffice!=="function"||!isYesbossOffice()||!currentUser)return;
  const earn=Number(document.getElementById("ybLoyaltyEarnRate")?.value),value=Number(document.getElementById("ybLoyaltyPointValue")?.value),minimum=Number(document.getElementById("ybLoyaltyMinimum")?.value),active=!!document.getElementById("ybLoyaltyActive")?.checked;
  const message=document.getElementById("ybLoyaltyMessage"),button=document.getElementById("ybLoyaltySave");
  if(!Number.isFinite(earn)||earn<0||earn>10000||!Number.isFinite(value)||value<0||value>100||!Number.isInteger(minimum)||minimum<0){if(message)message.textContent="Enter valid earn, redemption and minimum values.";return;}
  if(active&&(earn<=0||value<=0)){if(message)message.textContent="Set both an earn rate and redemption value before activating the programme.";return;}
  if(button){button.disabled=true;button.textContent="SAVING…";}
  try{
    const {error}=await db.from("customer_loyalty_settings").upsert({id:true,active,points_per_aed:earn,redemption_aed_per_point:value,minimum_redemption_points:minimum,updated_by:currentUser.id,updated_at:new Date().toISOString()},{onConflict:"id"});
    if(error)throw error;if(message)message.textContent="Rewards settings saved. New eligible paid invoices will follow these company-set rates.";
    await loadYesbossLoyaltyManager();
  }catch(error){if(message)message.textContent=error?.message||"Could not save rewards settings.";}
  finally{if(button){button.disabled=false;button.textContent="SAVE REWARDS SETTINGS";}}
}
async function handleYesbossLoyaltyReview(event) {
  const button=event.target.closest("[data-loyalty-review]");if(!button||typeof isYesbossOffice!=="function"||!isYesbossOffice())return;
  const status=button.dataset.loyaltyReview,id=button.dataset.loyaltyId;
  if(!["approved","declined"].includes(status)||!id)return;
  button.disabled=true;
  try{
    const {error}=await db.rpc("yesboss_review_customer_loyalty_redemption",{p_request_id:id,p_status:status,p_review_notes:null});
    if(error)throw error;await loadYesbossLoyaltyManager();
  }catch(error){const m=document.getElementById("ybLoyaltyMessage");if(m)m.textContent=error?.message||"Could not review redemption request.";button.disabled=false;}
}

function ensureYesbossPromoCodeManager() {
  if (typeof isYesbossOffice !== "function" || !isYesbossOffice()) return;
  if (document.getElementById("yesbossPromoCodeManager")) return;
  const host = document.getElementById("yesbossServiceCatalogManager") || document.getElementById("customerRequestRows")?.closest(".card");
  if (!host?.parentElement) return;
  const panel = document.createElement("section");
  panel.className = "card yb-office-promo-manager";
  panel.id = "yesbossPromoCodeManager";
  panel.innerHTML = '<div class="topline"><div><p class="eyebrow">CUSTOMER OFFERS</p><h3>Promo Codes & Discounts</h3><p class="muted">Create limited-use percentage or AED offers. Customer requests are pending until reviewed.</p></div><button type="button" class="secondary" id="ybPromoRefresh">REFRESH</button></div>' +
    '<form id="ybPromoForm"><input type="hidden" id="ybPromoId"><div class="form-grid"><div><label>Promo code *</label><input id="ybPromoCode" required maxlength="32" pattern="[A-Za-z0-9_-]{3,32}" placeholder="WELCOME10"></div><div><label>Description</label><input id="ybPromoDescription" maxlength="180" placeholder="New customer offer"></div><div><label>Discount type</label><select id="ybPromoType"><option value="percentage">Percentage (%)</option><option value="fixed">Fixed AED</option></select></div><div><label>Discount value *</label><input id="ybPromoValue" type="number" min="0.01" step="0.01" required></div><div><label>Maximum discount (AED)</label><input id="ybPromoMax" type="number" min="0.01" step="0.01"></div><div><label>Minimum fare (AED)</label><input id="ybPromoMinimum" type="number" min="0" step="0.01" value="0"></div><div><label>Total usage limit</label><input id="ybPromoLimit" type="number" min="1" step="1" placeholder="Unlimited"></div><div><label>Uses per customer</label><input id="ybPromoPerCustomer" type="number" min="1" step="1" value="1" required></div><div><label>Starts</label><input id="ybPromoStarts" type="datetime-local"></div><div><label>Expires</label><input id="ybPromoExpires" type="datetime-local"></div></div><label><input id="ybPromoActive" type="checkbox" checked> Active</label><div class="topline"><button type="submit" id="ybPromoSave">SAVE PROMO CODE</button><button type="button" class="secondary" id="ybPromoClear">CLEAR</button></div><p class="message" id="ybPromoMessage" role="status"></p></form><h4>Company promo codes</h4><div class="table-wrap" id="ybPromoCodeRows">Loading promo codes…</div><h4>Customer promo requests</h4><div class="table-wrap" id="ybPromoApplicationRows">Loading promo applications…</div>';
  host.insertAdjacentElement("afterend",panel);
  panel.querySelector("#ybPromoRefresh")?.addEventListener("click",loadYesbossPromoCodeManager);
  panel.querySelector("#ybPromoClear")?.addEventListener("click",resetYesbossPromoForm);
  panel.querySelector("#ybPromoForm")?.addEventListener("submit",saveYesbossPromoCode);
  panel.addEventListener("click",handleYesbossPromoManagerAction);
  void loadYesbossPromoCodeManager();
}
function resetYesbossPromoForm() {
  const form=document.getElementById("ybPromoForm"); if(form) form.reset();
  const id=document.getElementById("ybPromoId"); if(id) id.value="";
  const active=document.getElementById("ybPromoActive"); if(active) active.checked=true;
  const per=document.getElementById("ybPromoPerCustomer"); if(per) per.value="1";
  const save=document.getElementById("ybPromoSave"); if(save) save.textContent="SAVE PROMO CODE";
}
function yesbossDateTimeLocal(value) {
  if(!value) return "";
  const date=new Date(value);
  if(!Number.isFinite(date.getTime())) return "";
  const local=new Date(date.getTime()-date.getTimezoneOffset()*60000);
  return local.toISOString().slice(0,16);
}
async function loadYesbossPromoCodeManager() {
  if(typeof isYesbossOffice!=="function"||!isYesbossOffice()) return;
  const codesNode=document.getElementById("ybPromoCodeRows");
  const appsNode=document.getElementById("ybPromoApplicationRows");
  if(!codesNode||!appsNode) return;
  codesNode.textContent="Loading promo codes…"; appsNode.textContent="Loading customer promo requests…";
  try {
    const [codesResult,appsResult]=await Promise.all([
      db.from("customer_promo_codes").select("*").order("created_at",{ascending:false}).limit(300),
      db.rpc("yesboss_office_customer_promo_applications")
    ]);
    if(codesResult.error) throw codesResult.error;
    if(appsResult.error) throw appsResult.error;
    const codes=codesResult.data||[], apps=appsResult.data||[];
    codesNode.innerHTML=codes.length?'<table><thead><tr><th>Code</th><th>Offer</th><th>Validity / Limit</th><th>Status</th><th>Action</th></tr></thead><tbody>'+codes.map(row=>'<tr><td><strong>'+escapeText(row.code)+'</strong><br><small>'+escapeText(row.description||"")+'</small></td><td>'+escapeText(row.discount_type==="percentage"?Number(row.discount_value)+"%":"AED "+Number(row.discount_value).toFixed(2))+(row.max_discount_amount?" · cap AED "+Number(row.max_discount_amount).toFixed(2):"")+'<br><small>Min AED '+Number(row.minimum_subtotal||0).toFixed(2)+'</small></td><td><small>'+escapeText(row.starts_at||"")+' → '+escapeText(row.expires_at||"No expiry")+'</small><br><small>Limit '+escapeText(row.usage_limit??"Unlimited")+' · each '+Number(row.per_customer_limit)+'</small></td><td>'+ (row.active?"ACTIVE":"INACTIVE")+'</td><td><button type="button" class="secondary" data-promo-edit="'+escapeText(row.id)+'">EDIT</button></td></tr>').join("")+'</tbody></table>':'<p>No promo codes yet.</p>';
    appsNode.innerHTML=apps.length?'<table><thead><tr><th>Customer / Request</th><th>Code</th><th>Offer</th><th>Status</th><th>Review</th></tr></thead><tbody>'+apps.map(row=>'<tr><td>'+escapeText(row.customer_name)+'<br><small>'+escapeText(row.booking_date)+' · '+escapeText(row.pickup_location)+' → '+escapeText(row.dropoff_location)+'</small></td><td><strong>'+escapeText(row.code)+'</strong></td><td>'+escapeText(row.discount_type==="percentage"?Number(row.discount_value)+"%":"AED "+Number(row.discount_value).toFixed(2))+'</td><td>'+escapeText(String(row.status).toUpperCase())+(row.review_notes?'<br><small>'+escapeText(row.review_notes)+'</small>':"")+'</td><td>'+(row.status==="pending"?'<button type="button" data-promo-review="approved" data-promo-id="'+escapeText(row.application_id)+'">APPROVE</button> <button type="button" class="secondary" data-promo-review="declined" data-promo-id="'+escapeText(row.application_id)+'">DECLINE</button>':"—")+'</td></tr>').join("")+'</tbody></table>':'<p>No customer promo requests yet.</p>';
  } catch(error) {
    console.error("YESBOSS promo manager:",error);
    codesNode.textContent="Promo code manager could not load. Check staff permissions and migration status.";
    appsNode.textContent=error?.message||"Promo requests could not load.";
  }
}
async function saveYesbossPromoCode(event) {
  event.preventDefault();
  if(typeof isYesbossOffice!=="function"||!isYesbossOffice()||!currentUser) return;
  const message=document.getElementById("ybPromoMessage"),button=document.getElementById("ybPromoSave");
  const id=document.getElementById("ybPromoId")?.value||null;
  const type=document.getElementById("ybPromoType")?.value;
  const value=Number(document.getElementById("ybPromoValue")?.value);
  const maxText=document.getElementById("ybPromoMax")?.value.trim();
  const min=Number(document.getElementById("ybPromoMinimum")?.value||0);
  const limitText=document.getElementById("ybPromoLimit")?.value.trim();
  const per=Number(document.getElementById("ybPromoPerCustomer")?.value||1);
  const starts=document.getElementById("ybPromoStarts")?.value;
  const expires=document.getElementById("ybPromoExpires")?.value;
  if(!["percentage","fixed"].includes(type)||!Number.isFinite(value)||value<=0||(type==="percentage"&&value>100)||!Number.isFinite(min)||min<0||!Number.isInteger(per)||per<1) {
    if(message) message.textContent="Enter a valid discount, minimum fare and per-customer limit.";
    return;
  }
  const payload={
    code:String(document.getElementById("ybPromoCode")?.value||"").trim().toUpperCase(),
    description:String(document.getElementById("ybPromoDescription")?.value||"").trim(),
    discount_type:type,discount_value:value,max_discount_amount:maxText?Number(maxText):null,
    minimum_subtotal:min,usage_limit:limitText?Number(limitText):null,per_customer_limit:per,
    starts_at:starts?new Date(starts).toISOString():new Date().toISOString(),
    expires_at:expires?new Date(expires).toISOString():null,
    active:!!document.getElementById("ybPromoActive")?.checked,updated_by:currentUser.id,updated_at:new Date().toISOString()
  };
  if(!/^[A-Z0-9][A-Z0-9_-]{2,31}$/.test(payload.code)|| (payload.max_discount_amount!==null&&(!Number.isFinite(payload.max_discount_amount)||payload.max_discount_amount<=0)) || (payload.usage_limit!==null&&(!Number.isInteger(payload.usage_limit)||payload.usage_limit<1)) || (payload.expires_at&&payload.expires_at<=payload.starts_at)) {
    if(message) message.textContent="Check the promo code format, limits and expiry date.";
    return;
  }
  if(id) payload.id=id; else payload.created_by=currentUser.id;
  if(button) button.disabled=true;
  try {
    const {data,error}=await db.from("customer_promo_codes").upsert(payload,{onConflict:"id"}).select("id").maybeSingle();
    if(error) throw error;
    if(!data?.id) throw new Error("Promo code save was not confirmed.");
    if(message) message.textContent=id?"Promo code updated.":"Promo code created.";
    resetYesbossPromoForm();
    await loadYesbossPromoCodeManager();
  } catch(error) {
    if(message) message.textContent="Could not save promo code: "+(error?.message||String(error));
  } finally { if(button) button.disabled=false; }
}
async function handleYesbossPromoManagerAction(event) {
  const edit=event.target.closest("[data-promo-edit]");
  if(edit) {
    const {data,error}=await db.from("customer_promo_codes").select("*").eq("id",edit.dataset.promoEdit).maybeSingle();
    if(error||!data) return;
    document.getElementById("ybPromoId").value=data.id;
    document.getElementById("ybPromoCode").value=data.code;
    document.getElementById("ybPromoDescription").value=data.description||"";
    document.getElementById("ybPromoType").value=data.discount_type;
    document.getElementById("ybPromoValue").value=data.discount_value;
    document.getElementById("ybPromoMax").value=data.max_discount_amount??"";
    document.getElementById("ybPromoMinimum").value=data.minimum_subtotal||0;
    document.getElementById("ybPromoLimit").value=data.usage_limit??"";
    document.getElementById("ybPromoPerCustomer").value=data.per_customer_limit||1;
    document.getElementById("ybPromoStarts").value=yesbossDateTimeLocal(data.starts_at);
    document.getElementById("ybPromoExpires").value=yesbossDateTimeLocal(data.expires_at);
    document.getElementById("ybPromoActive").checked=!!data.active;
    document.getElementById("ybPromoSave").textContent="UPDATE PROMO CODE";
    document.getElementById("ybPromoForm").scrollIntoView({behavior:"smooth",block:"start"});
    return;
  }
  const review=event.target.closest("[data-promo-review]");
  if(!review||!isYesbossOffice()) return;
  const action=review.dataset.promoReview;
  const notes=window.prompt("Optional note for the customer:");
  if(notes===null) return;
  review.disabled=true;
  try {
    const {error}=await db.rpc("yesboss_review_customer_promo_application",{p_application_id:review.dataset.promoId,p_status:action,p_review_notes:notes});
    if(error) throw error;
    await loadYesbossPromoCodeManager();
  } catch(error) {
    review.disabled=false;
    window.alert("Could not review promo request: "+(error?.message||String(error)));
  }
}

function ensureYesbossServiceCatalogManager() {
  if (typeof isYesbossOffice !== "function" || !isYesbossOffice()) return;
  const requestRows = document.getElementById("customerRequestRows");
  const host = requestRows?.closest(".card");
  if (!host || document.getElementById("yesbossServiceCatalogManager")) return;
  const panel = document.createElement("section");
  panel.className = "card";
  panel.id = "yesbossServiceCatalogManager";
  panel.innerHTML = '<div class="topline"><div><p class="eyebrow">COMPANY BOOKING SETTINGS</p><h3>Booking Services, Packages & Pricing</h3><p class="muted">Add, edit, price, hide or restore service types, packages and extras.</p></div><button type="button" class="secondary" id="ybCatalogRefresh">REFRESH</button></div>' +
    '<form id="ybCatalogForm"><input type="hidden" id="ybCatalogId"><div class="form-grid"><div><label>Option type</label><select id="ybCatalogKind"><option value="service">Booking service type</option><option value="package">Booking package</option><option value="extra">Optional extra</option></select></div><div><label>Display name *</label><input id="ybCatalogName" required maxlength="80"></div></div>' +
    '<label>Description</label><input id="ybCatalogDescription" maxlength="180" placeholder="Short customer-facing description">' +
    '<label>Included features (one per line)</label><textarea id="ybCatalogFeatures" maxlength="1200" rows="3" placeholder="Professional chauffeur&#10;Premium vehicle"></textarea>' +
    '<div class="form-grid"><div><label>Pricing</label><select id="ybCatalogPriceMode"><option value="quote">Price on request (no amount shown)</option><option value="fixed">Set fixed price</option></select></div><div id="ybCatalogAmountWrap"><label>Price (AED)</label><input id="ybCatalogAmount" type="number" min="0" max="1000000" step="0.01" placeholder="e.g. 250.00"></div></div>' +
    '<label><input id="ybCatalogActive" type="checkbox" checked> Show to customers</label><button type="submit" id="ybCatalogSave">SAVE OPTION</button> <button type="button" class="secondary" id="ybCatalogReset">CLEAR</button><p class="message" id="ybCatalogMessage" role="status"></p></form><div id="ybCatalogRows" class="table-wrap"></div>';
  host.insertAdjacentElement("afterend", panel);
  const mode = panel.querySelector("#ybCatalogPriceMode");
  const amountWrap = panel.querySelector("#ybCatalogAmountWrap");
  mode.addEventListener("change",()=>{amountWrap.hidden=mode.value!=="fixed";});
  mode.dispatchEvent(new Event("change"));
  panel.querySelector("#ybCatalogReset").addEventListener("click",()=>resetYesbossCatalogForm());
  panel.querySelector("#ybCatalogRefresh").addEventListener("click",()=>loadYesbossServiceCatalogManager());
  panel.querySelector("#ybCatalogForm").addEventListener("submit",saveYesbossCatalogItem);
  loadYesbossServiceCatalogManager();
}

function resetYesbossCatalogForm() {
  const form=document.getElementById("ybCatalogForm"); if(form)form.reset();
  const id=document.getElementById("ybCatalogId"); if(id)id.value="";
  const save=document.getElementById("ybCatalogSave"); if(save)save.textContent="SAVE OPTION";
  const mode=document.getElementById("ybCatalogPriceMode"); if(mode){mode.value="quote";mode.dispatchEvent(new Event("change"));}
  const active=document.getElementById("ybCatalogActive"); if(active)active.checked=true;
}

async function loadYesbossServiceCatalogManager() {
  if(typeof isYesbossOffice!=="function"||!isYesbossOffice())return;
  const rows=document.getElementById("ybCatalogRows"),message=document.getElementById("ybCatalogMessage");
  if(!rows)return;
  rows.textContent="Loading service options...";
  try{
    const {data,error}=await db.from("yesboss_service_catalog").select("*").order("item_type").order("display_order").order("name");
    if(error)throw error;
    rows.innerHTML='<table><thead><tr><th>Type / Name</th><th>Features</th><th>Price</th><th>Status</th><th>Action</th></tr></thead><tbody>'+(data||[]).map(row=>'<tr><td>'+escapeText(String(row.item_type).toUpperCase())+'<br><strong>'+escapeText(row.name)+'</strong><br><small>'+escapeText(row.description||"")+'</small></td><td>'+escapeText((row.features||[]).join(" · ")||"—")+'</td><td>'+escapeText(yesbossFormatCatalogPrice(row))+'</td><td>'+ (row.active?"ACTIVE":"HIDDEN")+'</td><td><button type="button" class="secondary" data-yb-catalog-edit="'+escapeText(row.id)+'">EDIT</button></td></tr>').join("")+'</tbody></table>';
    rows.querySelectorAll("[data-yb-catalog-edit]").forEach(button=>button.addEventListener("click",()=>{
      const row=(data||[]).find(item=>item.id===button.dataset.ybCatalogEdit);if(!row)return;
      document.getElementById("ybCatalogId").value=row.id;document.getElementById("ybCatalogKind").value=row.item_type;
      document.getElementById("ybCatalogName").value=row.name;document.getElementById("ybCatalogDescription").value=row.description||"";
      document.getElementById("ybCatalogFeatures").value=(row.features||[]).join("\n");
      document.getElementById("ybCatalogPriceMode").value=row.price_mode;document.getElementById("ybCatalogPriceMode").dispatchEvent(new Event("change"));
      document.getElementById("ybCatalogAmount").value=row.price_amount??"";document.getElementById("ybCatalogActive").checked=!!row.active;
      document.getElementById("ybCatalogSave").textContent="UPDATE OPTION";
      document.getElementById("ybCatalogForm").scrollIntoView({behavior:"smooth",block:"start"});
    }));
    if(message)message.textContent=(data||[]).length+" catalogue option(s).";
  }catch(error){console.error("YESBOSS service catalogue manager:",error);rows.textContent="Could not load service options. Check permissions or migration status.";}
}

async function saveYesbossCatalogItem(event) {
  event.preventDefault();
  if(typeof isYesbossOffice!=="function"||!isYesbossOffice()||!currentUser)return;
  const message=document.getElementById("ybCatalogMessage"),button=document.getElementById("ybCatalogSave");
  const id=document.getElementById("ybCatalogId").value||null;
  const name=document.getElementById("ybCatalogName").value.trim();
  const kind=document.getElementById("ybCatalogKind").value;
  const mode=document.getElementById("ybCatalogPriceMode").value;
  const amountText=document.getElementById("ybCatalogAmount").value.trim();
  const amount=mode==="fixed"&&amountText!==""?Number(amountText):null;
  if(name.length<2||!["service","package","extra"].includes(kind)||!["quote","fixed"].includes(mode)||(mode==="fixed"&&(!Number.isFinite(amount)||amount<0||amount>1000000))){
    if(message)message.textContent="Enter a valid name and price, or choose Price on request.";return;
  }
  const payload={item_type:kind,name,description:document.getElementById("ybCatalogDescription").value.trim()||null,
    features:document.getElementById("ybCatalogFeatures").value.split("\n").map(x=>x.trim()).filter(Boolean).slice(0,12),
    price_mode:mode,price_amount:mode==="fixed"?amount:null,price_currency:"AED",active:document.getElementById("ybCatalogActive").checked,updated_at:new Date().toISOString()};
  button.disabled=true;
  try{
    const result=id?await db.from("yesboss_service_catalog").update(payload).eq("id",id):await db.from("yesboss_service_catalog").insert({...payload,code:"custom-"+crypto.randomUUID()});
    if(result.error)throw result.error;
    if(message)message.textContent="Service option saved.";
    resetYesbossCatalogForm();await loadYesbossServiceCatalogManager();
  }catch(error){console.error("YESBOSS service catalogue save:",error);if(message)message.textContent="Could not save option: "+(error.message||"check company permissions and retry.");}
  finally{button.disabled=false;}
}


async function validateCustomerPromoCode() {
  if (!currentUser || String(currentProfile?.role || "") !== "customer") return false;
  const input = document.getElementById("customerRidePromoCode");
  const message = document.getElementById("customerRidePromoMessage");
  const button = document.getElementById("customerRidePromoApply");
  const code = String(input?.value || "").trim().toUpperCase();
  if (!code) { if(message) message.textContent="Enter a promo code first."; return false; }
  if(button) button.disabled = true;
  if(message) message.textContent="Checking promo code…";
  try {
    const {data,error} = await db.rpc("yesboss_validate_customer_promo_code",{p_code:code});
    if(error) throw error;
    const promo = Array.isArray(data) ? data[0] : data;
    if(!promo?.code) throw new Error("The promo code could not be verified.");
    window.yesbossValidatedCustomerPromo = promo;
    if(message) message.textContent = "Code accepted for review: " + promo.code + " · " +
      (promo.discount_type === "percentage" ? Number(promo.discount_value) + "% off" : "AED " + Number(promo.discount_value).toFixed(2) + " off") +
      ". The YESBOSS office will verify it and apply any approved discount to the final confirmed fare.";
    return true;
  } catch(error) {
    window.yesbossValidatedCustomerPromo = null;
    if(message) message.textContent = error?.message || "This promo code could not be checked. Please try again.";
    return false;
  } finally {
    if(button) button.disabled = false;
  }
}

async function submitCustomerRideRequest(event) {
  event.preventDefault();
  const button = document.getElementById("customerRideSubmit");
  const message = document.getElementById("customerRideMessage");
  if (!currentUser || String(currentProfile?.role || "") !== "customer") return;
  const preferredVehicleId = document.getElementById("customerRidePreferredVehicle")?.value || "";
  const preferredVehicleRow = (window.yesbossCustomerFleet || []).find(row => row.id === preferredVehicleId);
  const preferredVehicle = preferredVehicleRow ? [preferredVehicleRow.make_model, preferredVehicleRow.color].filter(Boolean).join(" · ") : "";
  const selectedPackage = document.querySelector('input[name="customerRidePackage"]:checked')?.value || "";
  const selectedPackageRow = (window.yesbossCustomerCatalog || []).find(row => row.id === selectedPackage && row.item_type === "package");
  const selectedExtras = Array.from(document.querySelectorAll('input[name="customerRideExtra"]:checked')).map(input => input.value);
  const allowedExtras = (window.yesbossCustomerCatalog || []).filter(row => row.item_type === "extra" && row.active).map(row => row.id);
  const serviceCode = document.getElementById("customerRideService")?.value || "";
  const serviceTypeRow = (window.yesbossCustomerCatalog || []).find(row => row.item_type === "service" && row.code === serviceCode);
  const serviceType = serviceTypeRow?.name || "";
  const returnDate = document.getElementById("customerRideReturnDate")?.value || "";
  const returnTime = document.getElementById("customerRideReturnTime")?.value || "";
  const flightNumber = document.getElementById("customerRideFlight")?.value.trim() || "";
  const stops = document.getElementById("customerRideStops")?.value.trim() || "";
  const additionalNotes = document.getElementById("customerRideNotes").value.trim();
  const promoCode = String(document.getElementById("customerRidePromoCode")?.value || "").trim().toUpperCase();
  if (promoCode && window.yesbossValidatedCustomerPromo?.code !== promoCode && !(await validateCustomerPromoCode())) return;
  const combinedNotes = [
    "Service type: " + serviceType,
    serviceTypeRow ? "Service price: " + (serviceTypeRow.price_mode === "fixed" && serviceTypeRow.price_amount !== null ? serviceTypeRow.price_currency + " " + Number(serviceTypeRow.price_amount).toFixed(2) : "Quote required") : "",
    serviceCode === "hourly_chauffeur" ? "Requested chauffeur duration: " + document.getElementById("customerRideHours").value + " hours" : "",
    returnDate ? "Return date: " + returnDate : "",
    returnTime ? "Return pickup time: " + returnTime : "",
    flightNumber ? "Flight number: " + flightNumber : "",
    stops ? "Additional stops:\n" + stops : "",
    "YESBOSS service package: " + (selectedPackageRow?.name || "Not selected"),
    selectedPackageRow ? "Package price: " + (selectedPackageRow.price_mode === "fixed" && selectedPackageRow.price_amount !== null ? selectedPackageRow.price_currency + " " + Number(selectedPackageRow.price_amount).toFixed(2) : "Quote required") : "",
    selectedExtras.length ? "Requested extras: " + selectedExtras.map(id => (window.yesbossCustomerCatalog || []).find(row => row.id === id)?.name || "Extra").join(", ") : "",
    selectedExtras.length ? "Extra pricing: " + selectedExtras.map(id => { const row=(window.yesbossCustomerCatalog||[]).find(item=>item.id===id); return row ? row.name + " — " + (row.price_mode==="fixed" && row.price_amount!==null ? row.price_currency+" "+Number(row.price_amount).toFixed(2) : "quote required") : ""; }).join("; ") : "",
    preferredVehicle ? "Preferred vehicle: " + preferredVehicle : "",
    promoCode ? "Promo code requested: " + promoCode : "",
    additionalNotes
  ].filter(Boolean).join("\n");
  const payload = {
    customer_user_id: currentUser.id,
    customer_name: document.getElementById("customerRideName").value.trim(),
    customer_phone: document.getElementById("customerRidePhone").value.trim(),
    pickup_location: document.getElementById("customerRidePickup").value.trim(),
    dropoff_location: document.getElementById("customerRideDropoff").value.trim(),
    booking_date: document.getElementById("customerRideDate").value,
    pickup_time: document.getElementById("customerRideTime").value,
    passenger_count: Number(document.getElementById("customerRidePassengers").value || 1),
    vehicle_type: document.getElementById("customerRideVehicle").value,
    notes: combinedNotes || null
  };
  if (payload.customer_name.length < 2 || payload.customer_name.length > 100 ||
      payload.customer_phone.length < 5 || payload.customer_phone.length > 30 ||
      payload.pickup_location.length < 2 || payload.pickup_location.length > 300 ||
      payload.dropoff_location.length < 2 || payload.dropoff_location.length > 300 ||
      !payload.booking_date || !payload.pickup_time) {
    message.textContent = "Please complete all required fields with valid lengths.";
    return;
  }
  if (returnDate && returnDate < payload.booking_date) {
    message.textContent = "Return date cannot be earlier than the pickup date.";
    return;
  }
  if (returnDate && !returnTime) {
    message.textContent = "Please enter the return pickup time.";
    return;
  }
  if (returnDate === payload.booking_date && returnTime && returnTime <= payload.pickup_time) {
    message.textContent = "Return time must be later than the first pickup time.";
    return;
  }
  if (!serviceTypeRow) {
    message.textContent = "Choose a booking service currently offered by YESBOSS.";
    return;
  }
  if (serviceCode === "hourly_chauffeur" && ![2,3,4,5,6,8,10,12].includes(Number(document.getElementById("customerRideHours").value))) {
    message.textContent = "Choose a valid chauffeur duration.";
    return;
  }
  if (!Number.isInteger(payload.passenger_count) || payload.passenger_count < 1 || payload.passenger_count > 20) {
    message.textContent = "Passenger count must be a whole number from 1 to 20.";
    return;
  }
  if (!["Sedan","SUV","Van"].includes(payload.vehicle_type)) {
    message.textContent = "Choose a valid vehicle class.";
    return;
  }
  if (!selectedPackageRow || selectedExtras.some(extra => !allowedExtras.includes(extra))) {
    message.textContent = "Please choose a valid YESBOSS service package and ride extras.";
    return;
  }
  const dubaiToday = yesbossCustomerDubaiToday();
  const requestedPickup = new Date(payload.booking_date + "T" + payload.pickup_time + ":00+04:00");
  if (payload.booking_date < dubaiToday || !Number.isFinite(requestedPickup.getTime()) || requestedPickup.getTime() <= Date.now()) {
    message.textContent = "Choose a future pickup date and time in Dubai.";
    return;
  }
  button.disabled = true;
  button.textContent = "SENDING REQUEST...";
  message.textContent = "Sending your request securely to YESBOSS...";
  let error = null;
  let promoApplicationError = null;
  try {
    const result = await db.from("customer_booking_requests").insert(payload).select("id").single();
    error = result.error || null;
    if (!error && promoCode && result.data?.id) {
      const promoResult = await db.rpc("yesboss_apply_customer_promo_code",{p_request_id:result.data.id,p_code:promoCode});
      if (promoResult.error) promoApplicationError = promoResult.error.message || "Promo code could not be attached.";
    }
  } catch (requestError) {
    console.error("YESBOSS customer ride request failed:", requestError);
    message.textContent = "Connection problem. Your request was not confirmed. Please retry when online.";
    return;
  } finally {
    button.disabled = false;
    button.textContent = "SEND RIDE REQUEST";
  }
  if (error) {
    message.textContent = error.code === "23505"
      ? "You already have an active request for this same journey and time. Check My Ride Requests."
      : "Could not send request: " + error.message;
    return;
  }
  message.textContent = promoCode ? "Your ride request and promo code were sent. YESBOSS office approval is required before the discount is applied." : "Your ride request was sent to YESBOSS. The office will contact you.";
  document.getElementById("customerRideForm").reset();
  document.getElementById("customerRideName").value = currentProfile?.full_name || payload.customer_name;
  document.getElementById("customerRideDate").min = yesbossCustomerDubaiToday();
  document.getElementById("customerRideDate").value = yesbossCustomerDubaiToday();
  document.getElementById("customerRideTime").value = "09:00";
  await loadMyCustomerRequests();
}

function yesbossCustomerTripProgress(status) {
  const stages = [
    { key:"assigned", label:"Driver assigned" },
    { key:"accepted", label:"Driver accepted" },
    { key:"arrived", label:"Driver arrived" },
    { key:"guest_received", label:"Guest onboard" },
    { key:"completed", label:"Trip completed" }
  ];
  const normalized = String(status || "").toLowerCase();
  return {
    stages,
    activeIndex: stages.findIndex(stage => stage.key === normalized),
    completed: normalized === "completed",
    cancelled: ["cancelled","rejected"].includes(normalized)
  };
}

let yesbossCustomerRequestLoadVersion = 0;
let yesbossCustomerAutoRefreshTimer = null;

function stopCustomerAutoRefresh() {
  if (yesbossCustomerAutoRefreshTimer !== null) {
    window.clearInterval(yesbossCustomerAutoRefreshTimer);
    yesbossCustomerAutoRefreshTimer = null;
  }
}

function refreshCustomerIfVisible() {
  if (document.hidden) return;
  const target = document.getElementById("myCustomerRequests");
  if (!target || !currentUser || String(currentProfile?.role || "") !== "customer") {
    stopCustomerAutoRefresh();
    return;
  }
  void loadMyCustomerRequests();
}

function startCustomerAutoRefresh() {
  if (yesbossCustomerAutoRefreshTimer !== null) return;
  yesbossCustomerAutoRefreshTimer = window.setInterval(refreshCustomerIfVisible, 30000);
  document.addEventListener("visibilitychange", refreshCustomerIfVisible);
  window.addEventListener("pagehide", stopCustomerAutoRefresh, {once:true});
}

async function loadMyCustomerRequests() {
  const loadVersion = ++yesbossCustomerRequestLoadVersion;
  const target = document.getElementById("myCustomerRequests");
  if (!target || !currentUser) return;
  target.innerHTML = '<div class="customer-request-loading">Loading your journey updates…</div>';
  let requestResult;
  try {
    requestResult = await db.from("customer_booking_requests")
      .select("id, customer_name, pickup_location, dropoff_location, booking_date, pickup_time, passenger_count, vehicle_type, status, linked_booking_id, notes, created_at")
      .eq("customer_user_id", currentUser.id)
      .order("created_at", { ascending: false }).limit(100);
  } catch (loadError) {
    console.error("YESBOSS customer request history failed:", loadError);
    if (loadVersion === yesbossCustomerRequestLoadVersion && target.isConnected) {
      target.innerHTML = '<p class="customer-request-error">Connection problem. Pull to refresh or try again when online.</p>';
    }
    return;
  }
  if (loadVersion !== yesbossCustomerRequestLoadVersion || !target.isConnected) return;
  const { data, error } = requestResult;
  if (error) {
    target.innerHTML = '<p class="customer-request-error">Could not load requests: ' + escapeText(error.message) + '</p>';
    return;
  }
  if (!data?.length) {
    target.innerHTML = '<div class="customer-request-empty"><span>✦</span><h3>Your next journey starts here</h3><p>When you send a ride request, its confirmation and trip updates will appear in this space.</p></div>';
    return;
  }
  let trackingResult = { data: [], error: null };
  try {
    trackingResult = await db.rpc("yesboss_get_my_customer_bookings");
  } catch (trackingLoadError) {
    trackingResult = { data: [], error: trackingLoadError };
  }
  if (loadVersion !== yesbossCustomerRequestLoadVersion || !target.isConnected) return;
  const { data: linkedBookings, error: trackingError } = trackingResult;
  const bookingById = new Map((linkedBookings || []).map(booking => [booking.booking_id, booking]));
  let changeRequests = [];
  try {
    const changeResult = await db.from("customer_booking_change_requests")
      .select("id,booking_id,request_type,requested_booking_date,requested_pickup_time,reason,status,review_notes,created_at")
      .eq("customer_user_id", currentUser.id).order("created_at", { ascending: false }).limit(100);
    if (!changeResult.error) changeRequests = changeResult.data || [];
  } catch (changeLoadError) {
    console.warn("YESBOSS change request history unavailable:", changeLoadError);
  }
  const changeByBooking = new Map();
  for (const change of changeRequests) if (!changeByBooking.has(change.booking_id)) changeByBooking.set(change.booking_id, change);
  let promoApplications = [];
  try {
    const promoResult = await db.from("customer_promo_applications")
      .select("request_id,code_snapshot,status,review_notes")
      .eq("customer_user_id", currentUser.id).limit(100);
    if (!promoResult.error) promoApplications = promoResult.data || [];
  } catch (promoLoadError) {
    console.warn("Customer promo application history unavailable:", promoLoadError);
  }
  const promoByRequest = new Map(promoApplications.map(item => [item.request_id,item]));

  const today = yesbossCustomerDubaiToday();
  const activeTripStatuses = new Set(["accepted","arrived","guest_received"]);
  const terminalTripStatuses = new Set(["completed","cancelled","declined","no_show"]);
  const categorized = data.map(item => {
    const booking = item.linked_booking_id ? bookingById.get(item.linked_booking_id) : null;
    const tripStatus = trackingError ? "unavailable" : booking ? String(booking.status || "assigned").toLowerCase() : item.linked_booking_id ? "unavailable" : "not_booked";
    const requestStatusValue = String(item.status || "pending").toLowerCase();
    const tripDate = String(item.booking_date || "");
    const category = activeTripStatuses.has(tripStatus) ? "active" :
      terminalTripStatuses.has(tripStatus) || ["declined","cancelled"].includes(requestStatusValue) || (tripDate && tripDate < today) ? "past" :
      tripDate >= today ? "upcoming" : "past";
    const requestStatus = String(item.status || "pending").replaceAll("_"," ").toUpperCase();
    const progress = yesbossCustomerTripProgress(tripStatus);
    const currentIndex = progress.activeIndex;
    const latestChange = item.linked_booking_id ? changeByBooking.get(item.linked_booking_id) : null;
    const showLatestChange = latestChange && latestChange.status !== "declined";
    const canRequestChange = !!booking && ["pending","assigned"].includes(String(booking.status || "").toLowerCase()) &&
      tripDate >= today && (!latestChange || latestChange.status === "declined") &&
      !["cancelled","completed","rejected"].includes(String(booking.status || "").toLowerCase());
    const promoApplication = promoByRequest.get(item.id);
    const promoPanel = promoApplication ? '<div class="customer-change-status customer-promo-status"><strong>Promo: ' + escapeText(promoApplication.code_snapshot) + '</strong><span>' + escapeText(String(promoApplication.status || "pending").toUpperCase()) + '</span>' + (promoApplication.review_notes ? '<small>Office note: ' + escapeText(promoApplication.review_notes) + '</small>' : '<small>Any discount is applied by the office to the final confirmed fare after review.</small>') + '</div>' : "";
    const changePanel = showLatestChange
      ? '<div class="customer-change-status"><strong>Change request: ' + escapeText(String(latestChange.request_type || "").replaceAll("_"," ").toUpperCase()) + '</strong><span>' + escapeText(String(latestChange.status || "pending").toUpperCase()) + '</span>' +
        (latestChange.requested_booking_date ? '<small>Requested new pickup: ' + escapeText(latestChange.requested_booking_date) + ' · ' + escapeText(String(latestChange.requested_pickup_time || "").slice(0,5)) + '</small>' : '') +
        (latestChange.review_notes ? '<small>Office note: ' + escapeText(latestChange.review_notes) + '</small>' : '') + '</div>'
      : canRequestChange
        ? '<button type="button" class="secondary customer-change-toggle" data-customer-change-toggle="' + escapeText(item.linked_booking_id) + '">REQUEST CANCELLATION / RESCHEDULE</button>' +
          '<form class="customer-change-form" data-customer-change-form="' + escapeText(item.linked_booking_id) + '" hidden>' +
          '<label>Request type<select name="request_type"><option value="reschedule">Reschedule trip</option><option value="cancellation">Cancel trip</option></select></label>' +
          '<div class="customer-change-datetime"><label>New pickup date<input type="date" name="requested_booking_date" min="' + escapeText(today) + '"></label><label>New pickup time<input type="time" name="requested_pickup_time"></label></div>' +
          '<label>Reason<textarea name="reason" minlength="3" maxlength="1000" required placeholder="Please tell us why you need this change"></textarea></label>' +
          '<button type="submit">SEND TO YESBOSS OFFICE</button><p class="message" data-customer-change-message></p></form>'
        : "";
    const progressMarkup = booking && !progress.cancelled
      ? '<div class="customer-progress" aria-label="Trip progress">' + progress.stages.map((stage,index) =>
          '<div class="customer-progress-step ' + (index < currentIndex || progress.completed ? 'is-done' : index === currentIndex ? 'is-current' : '') + '">' +
          '<span></span><small>' + escapeText(stage.label) + '</small></div>'
        ).join("") + '</div>'
      : '<p class="customer-trip-note">' + (trackingError ? 'Live trip updates are temporarily unavailable. Your request is still saved.' : progress.cancelled ? 'This trip request is marked ' + escapeText(tripStatus) + '.' : item.linked_booking_id ? 'Your booking is linked. Trip details are being refreshed.' : 'Your request is with the YESBOSS office. The team will confirm availability and fare.') + '</p>';
    const liveLat = Number(booking?.live_latitude);
    const liveLng = Number(booking?.live_longitude);
    const liveRecordedAt = booking?.live_recorded_at ? new Date(booking.live_recorded_at) : null;
    const hasFreshDriverLocation = !!booking && liveRecordedAt && Number.isFinite(liveRecordedAt.getTime()) &&
      Date.now() - liveRecordedAt.getTime() <= 15 * 60 * 1000 &&
      Number.isFinite(liveLat) && liveLat >= -90 && liveLat <= 90 &&
      Number.isFinite(liveLng) && liveLng >= -180 && liveLng <= 180 &&
      ["accepted","arrived","guest_received"].includes(String(booking.status || "").toLowerCase());
    const liveRouteUrl = hasFreshDriverLocation
      ? "https://www.google.com/maps/dir/?api=1&origin=" + encodeURIComponent(liveLat + "," + liveLng) +
        "&destination=" + encodeURIComponent(booking.dropoff_location || item.dropoff_location) +
        "&waypoints=" + encodeURIComponent(booking.pickup_location || item.pickup_location) + "&travelmode=driving"
      : "";
    const liveAge = hasFreshDriverLocation ? Math.max(0, Math.round((Date.now() - liveRecordedAt.getTime()) / 60000)) : 0;
    const liveMapUrl = hasFreshDriverLocation
      ? "https://maps.google.com/maps?q=" + encodeURIComponent(liveLat + "," + liveLng) + "&z=15&output=embed"
      : "";
    const liveLocationMarkup = liveRouteUrl
      ? '<div class="customer-trip-note">Driver location shared · ' + liveAge + ' min ago</div><iframe title="Your driver live location" loading="lazy" referrerpolicy="no-referrer-when-downgrade" src="' + escapeText(liveMapUrl) + '" width="100%" height="220" style="border:0;border-radius:14px;margin:10px 0" allowfullscreen></iframe><p class="customer-trip-note"><a href="' + escapeText(liveRouteUrl) + '" target="_blank" rel="noopener noreferrer">VIEW DRIVER ROUTE + ETA IN MAPS ↗</a></p>'
      : booking && ["accepted","arrived","guest_received"].includes(String(booking.status || "").toLowerCase())
        ? '<p class="customer-trip-note">Driver live location is not currently shared.</p>'
        : '';
    return { category, html: '<article class="customer-journey-card" data-trip-category="' + category + '" data-customer-request-id="' + escapeText(item.id) + '">' +
      '<div class="customer-journey-head"><div><p class="eyebrow">YOUR JOURNEY</p><strong>' + escapeText(item.booking_date) + ' · ' + escapeText(String(item.pickup_time || "").slice(0,5)) + '</strong></div>' +
      '<span class="customer-request-status">' + escapeText(requestStatus) + '</span></div>' +
      '<div class="customer-route"><div><small>PICK-UP</small><strong>' + escapeText(item.pickup_location) + '</strong></div><span aria-hidden="true">→</span><div><small>DROP-OFF</small><strong>' + escapeText(item.dropoff_location) + '</strong></div></div>' +
      '<div class="customer-journey-meta"><span>' + escapeText(item.vehicle_type) + '</span><span>' + Number(item.passenger_count) + ' passenger(s)</span>' +
      (booking?.booking_reference ? '<span>Ref: ' + escapeText(booking.booking_reference) + '</span>' : '') + '</div>' +
      progressMarkup + liveLocationMarkup + promoPanel + changePanel + (String(booking?.status || "").toLowerCase() === "completed" ? '<button type="button" class="customer-rebook-button" data-customer-rebook="' + escapeText(item.id) + '">↻ BOOK THIS JOURNEY AGAIN</button>' : "") + '</article>' };
  });
  const counts = {
    all: categorized.length,
    upcoming: categorized.filter(item => item.category === "upcoming").length,
    active: categorized.filter(item => item.category === "active").length,
    past: categorized.filter(item => item.category === "past").length
  };
  const cards = categorized.map(item => item.html).join("");
  target.innerHTML = '<div class="customer-trip-filters" role="group" aria-label="Filter your journeys">' +
    '<button type="button" class="is-active" data-trip-filter="all" aria-pressed="true">All <span>' + counts.all + '</span></button>' +
    '<button type="button" data-trip-filter="upcoming" aria-pressed="false">Upcoming <span>' + counts.upcoming + '</span></button>' +
    '<button type="button" data-trip-filter="active" aria-pressed="false">Active <span>' + counts.active + '</span></button>' +
    '<button type="button" data-trip-filter="past" aria-pressed="false">Past <span>' + counts.past + '</span></button></div>' +
    '<div class="customer-journey-list">' + cards + '</div>' +
    '<p class="customer-trip-filter-empty" hidden>No journeys in this category yet.</p>';
  window.yesbossCustomerRebookSource = new Map(data.map(item => [String(item.id), item]));
  target.querySelectorAll("[data-customer-rebook]").forEach(button => button.addEventListener("click", () => handleCustomerRebook(button.dataset.customerRebook)));
  target.querySelectorAll("[data-customer-change-toggle]").forEach(button => button.addEventListener("click", () => {
    const form = Array.from(target.querySelectorAll("[data-customer-change-form]"))
      .find(candidate => candidate.dataset.customerChangeForm === button.dataset.customerChangeToggle);
    if (form) form.hidden = !form.hidden;
  }));
  target.querySelectorAll("[data-customer-change-form]").forEach(form => {
    const type = form.querySelector('[name="request_type"]');
    const dateFields = form.querySelector(".customer-change-datetime");
    const dateInput = form.querySelector('[name="requested_booking_date"]');
    const timeInput = form.querySelector('[name="requested_pickup_time"]');
    const syncType = () => {
      const reschedule = type?.value === "reschedule";
      if (dateFields) dateFields.hidden = !reschedule;
      if (dateInput) dateInput.required = reschedule;
      if (timeInput) timeInput.required = reschedule;
    };
    type?.addEventListener("change", syncType);
    syncType();
    form.addEventListener("submit", async event => {
      event.preventDefault();
      if (!currentUser || String(currentProfile?.role || "") !== "customer") return;
      const submit = form.querySelector('button[type="submit"]');
      const message = form.querySelector("[data-customer-change-message]");
      const formData = new FormData(form);
      const requestType = String(formData.get("request_type") || "");
      const reason = String(formData.get("reason") || "").trim();
      if (reason.length < 3) { message.textContent = "Please provide a short reason."; return; }
      const payload = {
        booking_id: form.dataset.customerChangeForm,
        customer_user_id: currentUser.id,
        request_type: requestType,
        requested_booking_date: requestType === "reschedule" ? formData.get("requested_booking_date") : null,
        requested_pickup_time: requestType === "reschedule" ? formData.get("requested_pickup_time") : null,
        reason,
        status: "pending"
      };
      submit.disabled = true;
      message.textContent = "Sending your request securely...";
      try {
        const { error } = await db.from("customer_booking_change_requests").insert(payload);
        if (error) throw error;
        message.textContent = "Your request has been sent. The YESBOSS office must approve it before the booking changes.";
        await loadMyCustomerRequests();
      } catch (requestError) {
        message.textContent = requestError.code === "23505"
          ? "A change request is already awaiting office review for this trip."
          : "Could not send request: " + (requestError.message || "Please retry.");
        submit.disabled = false;
      }
    });
  });
  target.querySelectorAll("[data-trip-filter]").forEach(button => button.addEventListener("click", () => {
    const filter = button.dataset.tripFilter;
    target.querySelectorAll("[data-trip-filter]").forEach(option => {
      const selected = option === button;
      option.classList.toggle("is-active", selected);
      option.setAttribute("aria-pressed", String(selected));
    });
    let visibleCount = 0;
    target.querySelectorAll("[data-customer-request-id]").forEach(card => {
      const visible = filter === "all" || card.dataset.tripCategory === filter;
      card.hidden = !visible;
      if (visible) visibleCount++;
    });
    const empty = target.querySelector(".customer-trip-filter-empty");
    if (empty) empty.hidden = visibleCount > 0;
  }));
}


function handleCustomerRebook(requestId) {
  if (!currentUser || String(currentProfile?.role || "") !== "customer") return;
  const card = document.querySelector('[data-customer-request-id="' + CSS.escape(String(requestId)) + '"]');
  const request = window.yesbossCustomerRebookSource?.get(String(requestId));
  if (!card || !request) return;
  const pickup = card.querySelector(".customer-route > div:first-child strong")?.textContent?.trim() || "";
  const dropoff = card.querySelector(".customer-route > div:last-child strong")?.textContent?.trim() || "";
  if (!pickup || !dropoff) return;
  document.querySelector('[data-customer-view="book"]')?.click();
  const setValue = (id, value) => { const field = document.getElementById(id); if (field && value !== undefined && value !== null) field.value = String(value); };
  setValue("customerRidePickup", pickup);
  setValue("customerRideDropoff", dropoff);
  setValue("customerRidePassengers", Math.min(20, Math.max(1, Number(request.passenger_count) || 1)));
  setValue("customerRideVehicle", ["Sedan","SUV","Van"].includes(request.vehicle_type) ? request.vehicle_type : "Sedan");
  const tomorrow = new Date(yesbossCustomerDubaiToday() + "T12:00:00+04:00");
  tomorrow.setDate(tomorrow.getDate() + 1);
  setValue("customerRideDate", new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Dubai",year:"numeric",month:"2-digit",day:"2-digit"}).format(tomorrow));
  setValue("customerRideTime", "09:00");
  const lines = String(request.notes || "").split(String.fromCharCode(10)).map(line => line.trim()).filter(Boolean);
  const serviceLine = lines.find(line => line.startsWith("Service type:"));
  const serviceName = serviceLine ? serviceLine.slice("Service type:".length).trim() : "";
  const service = (window.yesbossCustomerCatalog || []).find(row => row.item_type === "service" && row.name === serviceName);
  if (service) { setValue("customerRideService", service.code); document.getElementById("customerRideService")?.dispatchEvent(new Event("change")); }
  const packageLine = lines.find(line => line.startsWith("YESBOSS service package:"));
  const packageName = packageLine ? packageLine.slice("YESBOSS service package:".length).trim() : "";
  const packageRow = (window.yesbossCustomerCatalog || []).find(row => row.item_type === "package" && row.name === packageName);
  if (packageRow) { const input = document.querySelector('input[name="customerRidePackage"][value="' + CSS.escape(packageRow.id) + '"]'); if (input) input.checked = true; }
  const extrasLine = lines.find(line => line.startsWith("Requested extras:"));
  const extraNames = extrasLine ? extrasLine.slice("Requested extras:".length).split(",").map(value => value.trim()) : [];
  document.querySelectorAll('input[name="customerRideExtra"]').forEach(input => {
    const row = (window.yesbossCustomerCatalog || []).find(item => item.id === input.value && item.item_type === "extra");
    input.checked = !!row && extraNames.includes(row.name);
  });
  const flight = lines.find(line => line.startsWith("Flight number:"));
  setValue("customerRideFlight", flight ? flight.slice("Flight number:".length).trim() : "");
  const stopsIndex = lines.findIndex(line => line.startsWith("Additional stops:"));
  if (stopsIndex >= 0) { const stopLines = []; for (const line of lines.slice(stopsIndex + 1)) { if (/^(Service type|Service price|Requested chauffeur duration|Return date|Return pickup time|Flight number|YESBOSS service package|Package price|Requested extras|Extra pricing|Preferred vehicle):/.test(line)) break; stopLines.push(line); } setValue("customerRideStops", stopLines.join(String.fromCharCode(10))); }
  setValue("customerRideNotes", "Rebooked from a previous YESBOSS journey. Please reconfirm availability and fare.");
  updateYesbossCustomerPriceSummary();
  document.getElementById("customerRideMessage").textContent = "Previous journey details copied. Please choose your new date and time, review the options, and send a new request.";
  document.getElementById("customerRideSection")?.scrollIntoView({behavior:"smooth",block:"start"});
}

function yesbossRenderCustomerRequestServiceSummary(notes) {
  const lines=String(notes||"").split(/\r?\n/).map(line=>line.trim()).filter(Boolean);
  const labels=[
    ["Service type:","Booking service"],["Service price:","Service price"],
    ["YESBOSS service package:","Selected package"],["Package price:","Package price"],
    ["Requested extras:","Optional extras"],["Extra pricing:","Extras price"],
    ["Requested chauffeur duration:","Chauffeur duration"],["Flight number:","Flight number"],
    ["Return date:","Return date"],["Return pickup time:","Return time"],
    ["Preferred vehicle:","Vehicle preference"]
  ];
  const details=[];
  for(const line of lines){
    const match=labels.find(([prefix])=>line.startsWith(prefix));
    if(match)details.push('<div class="yb-request-detail"><span>'+escapeText(match[1])+'</span><strong>'+escapeText(line.slice(match[0].length).trim())+'</strong></div>');
    else if(line.startsWith("Additional stops:"))details.push('<div class="yb-request-detail"><span>Additional stops</span><strong>'+escapeText(line.slice("Additional stops:".length).trim())+'</strong></div>');
    else if(line && !labels.some(([prefix])=>line.startsWith(prefix)))details.push('<div class="yb-request-detail"><span>Customer note</span><strong>'+escapeText(line)+'</strong></div>');
  }
  return details.length?'<div class="yb-request-service-summary">'+details.join("")+'</div>':'<span class="muted">No package details supplied.</span>';
}

function yesbossCustomerRequestStatusOptions(item) {
  const transitions = {
    pending: ["pending","contacted","confirmed","declined","cancelled"],
    contacted: ["contacted","confirmed","declined","cancelled"],
    confirmed: ["confirmed","declined","cancelled"],
    declined: ["declined"],
    cancelled: ["cancelled"]
  };
  const allowed = item.linked_booking_id ? [item.status] : (transitions[item.status] || [item.status]);
  return ["pending","contacted","confirmed","declined","cancelled"].map(status =>
    '<option value="' + status + '"' + (item.status === status ? ' selected' : '') +
    (allowed.includes(status) ? '' : ' disabled') + '>' + status.toUpperCase() + '</option>'
  ).join("");
}

let yesbossOfficeCustomerRequestLoadVersion = 0;

async function loadCustomerBookingRequests() {
  if (!isYesbossOffice()) return;
  const requestVersion = ++yesbossOfficeCustomerRequestLoadVersion;
  const target = document.getElementById("customerRequestRows");
  const message = document.getElementById("customerRequestMessage");
  ensureYesbossServiceCatalogManager();
  ensureYesbossPromoCodeManager();
  ensureYesbossLoyaltyManager();
  ensureYesbossOfficeLostFoundManager();
  ensureYesbossChangeRequestManager();
  ensureYesbossOfficeReviewsManager();
  if (!target || !message) return;
  message.textContent = "Loading customer requests...";
  target.innerHTML = '<tr><td colspan="8">Loading requests...</td></tr>';
  try {
    const { data, error } = await db.from("customer_booking_requests")
      .select("id, customer_name, customer_phone, pickup_location, dropoff_location, booking_date, pickup_time, passenger_count, vehicle_type, notes, status, linked_booking_id, created_at")
      .order("created_at", { ascending: false }).limit(250);
    if (requestVersion !== yesbossOfficeCustomerRequestLoadVersion || !target.isConnected || !message.isConnected) return;
    if (error) throw error;
    if (!data?.length) {
      target.innerHTML = '<tr><td colspan="8">No customer requests yet.</td></tr>';
      message.textContent = "No requests.";
      return;
    }
    target.innerHTML = data.map(item => '<tr><td>' + escapeText(item.customer_name) + '<br><a href="tel:' + escapeText(item.customer_phone) + '">' + escapeText(item.customer_phone) + '</a></td>' +
      '<td>' + escapeText(item.booking_date) + ' ' + escapeText(String(item.pickup_time || "").slice(0,5)) + '</td>' +
      '<td>' + escapeText(item.pickup_location) + ' → ' + escapeText(item.dropoff_location) + '</td>' +
      '<td>' + escapeText(item.vehicle_type) + ' / ' + Number(item.passenger_count) + '</td>' +
      '<td>' + yesbossRenderCustomerRequestServiceSummary(item.notes) + '</td><td><select data-customer-request-status="' + escapeText(item.id) + '">' +
      yesbossCustomerRequestStatusOptions(item) +
      '</select></td><td><button type="button" data-customer-call="' + escapeText(item.customer_phone) + '">CALL</button></td><td>' +
      (item.linked_booking_id ? '<span class="status">BOOKING CREATED</span>' : '<button type="button" data-customer-convert="' + escapeText(item.id) + '"' + (["declined","cancelled"].includes(item.status) ? ' disabled' : '') + '>CREATE BOOKING</button>') +
      '</td></tr>').join("");
    target.querySelectorAll("[data-customer-request-status]").forEach(select => select.addEventListener("change", async () => {
      select.disabled = true;
      try {
        const { data: updatedRequest, error: updateError } = await db.rpc("yesboss_review_customer_booking_request", {
          p_request_id: select.dataset.customerRequestStatus,
          p_status: select.value
        });
        const savedRequest = Array.isArray(updatedRequest) ? updatedRequest[0] : updatedRequest;
        if (updateError || !savedRequest?.request_id) {
          alert("Could not confirm request update: " + (updateError?.message || "The request may already be linked to a booking or its status may no longer allow this change."));
          await loadCustomerBookingRequests();
          return;
        }
        if (select.isConnected) select.disabled = false;
        if (message.isConnected) message.textContent = "Request status saved: " + String(savedRequest.status || select.value).toUpperCase() + ".";
      } catch (updateError) {
        alert("Could not save request status. Check your connection and retry.");
        if (select.isConnected) select.disabled = false;
      }
    }));
    target.querySelectorAll("[data-customer-convert]").forEach(button => button.addEventListener("click", async () => {
      if (!isYesbossOffice() || !currentUser) return;
      if (!confirm("Create an operational booking from this customer request? It will enter the dispatch schedule as an unassigned point-to-point trip.")) return;
      button.disabled = true;
      button.textContent = "CREATING...";
      try {
        const { data: result, error: conversionError } = await db.rpc("yesboss_convert_customer_request_to_booking", {
          p_request_id: button.dataset.customerConvert
        });
        if (conversionError) throw conversionError;
        const created = Array.isArray(result) ? result[0] : result;
        alert("Booking created: " + (created?.booking_reference || "YESBOSS"));
        await Promise.all([loadCustomerBookingRequests(), refreshDashboard()]);
      } catch (conversionError) {
        alert("Could not create booking: " + (conversionError?.message || "Check your connection and retry."));
        if (button.isConnected) {
          button.disabled = false;
          button.textContent = "CREATE BOOKING";
        }
      }
    }));
    target.querySelectorAll("[data-customer-call]").forEach(button => button.addEventListener("click", () => { location.href = "tel:" + button.dataset.customerCall; }));
    message.textContent = data.length + " customer request(s).";
    await loadCustomerBookingChangeRequests();
  } catch (loadError) {
    if (requestVersion !== yesbossOfficeCustomerRequestLoadVersion || !target.isConnected || !message.isConnected) return;
    console.error("YESBOSS office customer requests:", loadError);
    target.innerHTML = '<tr><td colspan="8">Customer requests could not be loaded. Refresh when your connection is available.</td></tr>';
    message.textContent = "Could not load customer requests. Please retry.";
  }
}

function ensureYesbossChangeRequestManager() {
  if (typeof isYesbossOffice !== "function" || !isYesbossOffice()) return;
  if (document.getElementById("yesbossCustomerChangeRequests")) return;
  const requestRows = document.getElementById("customerRequestRows");
  const host = requestRows?.closest(".card");
  if (!host?.parentElement) return;
  const panel = document.createElement("section");
  panel.className = "card";
  panel.id = "yesbossCustomerChangeRequests";
  panel.innerHTML = '<div class="topline"><div><p class="eyebrow">OFFICE APPROVAL</p><h3>Cancellation & Reschedule Requests</h3><p class="muted">Approve or decline customer requests. Approval updates the operational booking.</p></div><button type="button" class="secondary" id="refreshCustomerChangeRequests">REFRESH</button></div><p id="customerChangeRequestMessage" class="message">Loading...</p><div class="table-wrap"><table><thead><tr><th>Customer / Booking</th><th>Request</th><th>Current trip</th><th>Reason</th><th>Review notes</th><th>Decision</th></tr></thead><tbody id="customerChangeRequestRows"><tr><td colspan="6">Loading...</td></tr></tbody></table></div>';
  host.parentElement.insertBefore(panel, host.nextSibling);
  document.getElementById("refreshCustomerChangeRequests")?.addEventListener("click", loadCustomerBookingChangeRequests);
  loadCustomerBookingChangeRequests();
}

async function loadCustomerBookingChangeRequests() {
  if (!isYesbossOffice()) return;
  const rows = document.getElementById("customerChangeRequestRows");
  const message = document.getElementById("customerChangeRequestMessage");
  if (!rows || !message) return;
  rows.innerHTML = '<tr><td colspan="6">Loading requests...</td></tr>';
  try {
    const { data, error } = await db.from("customer_booking_change_requests")
      .select("id,booking_id,customer_user_id,request_type,requested_booking_date,requested_pickup_time,reason,status,review_notes,created_at,reviewed_at")
      .order("created_at", { ascending: false }).limit(200);
    if (error) throw error;
    if (!data?.length) {
      rows.innerHTML = '<tr><td colspan="6">No cancellation or reschedule requests.</td></tr>';
      message.textContent = "No change requests.";
      return;
    }
    const bookingIds = [...new Set(data.map(item => item.booking_id))];
    const [bookingResult, customerResult] = await Promise.all([
      db.from("bookings").select("id,booking_reference,booking_date,pickup_time,status,pickup_location,dropoff_location").in("id", bookingIds),
      db.from("customer_booking_requests").select("linked_booking_id,customer_name,customer_phone").in("linked_booking_id", bookingIds)
    ]);
    if (bookingResult.error) throw bookingResult.error;
    if (customerResult.error) throw customerResult.error;
    const bookings = new Map((bookingResult.data || []).map(item => [item.id, item]));
    const customers = new Map((customerResult.data || []).map(item => [item.linked_booking_id, item]));
    rows.innerHTML = data.map(item => {
      const booking = bookings.get(item.booking_id);
      const customer = customers.get(item.booking_id);
      const pending = item.status === "pending";
      const trip = booking
        ? escapeText(booking.booking_reference || "YESBOSS") + '<br>' + escapeText(booking.booking_date) + ' ' + escapeText(String(booking.pickup_time || "").slice(0,5)) + '<br><small>' + escapeText(booking.status) + '</small>'
        : '<span class="muted">Booking unavailable</span>';
      const requested = item.request_type === "reschedule"
        ? '<strong>RESCHEDULE</strong><br>New pickup: ' + escapeText(item.requested_booking_date) + ' ' + escapeText(String(item.requested_pickup_time || "").slice(0,5))
        : '<strong>CANCELLATION</strong>';
      return '<tr><td><strong>' + escapeText(customer?.customer_name || item.customer_user_id) + '</strong><br><small>' + escapeText(customer?.customer_phone || "") + '</small></td>' +
        '<td>' + requested + '<br><span class="status">' + escapeText(item.status.toUpperCase()) + '</span></td>' +
        '<td>' + trip + '</td><td>' + escapeText(item.reason) + '</td>' +
        '<td><textarea data-change-review-note="' + escapeText(item.id) + '" maxlength="1000" placeholder="Optional office note"' + (pending ? '' : ' disabled') + '>' + escapeText(item.review_notes || "") + '</textarea></td>' +
        '<td>' + (pending ? '<button type="button" data-change-review="' + escapeText(item.id) + '" data-decision="approved">APPROVE</button> <button type="button" class="secondary" data-change-review="' + escapeText(item.id) + '" data-decision="declined">DECLINE</button>' : '<span class="muted">' + escapeText(item.status.toUpperCase()) + '</span>') + '</td></tr>';
    }).join("");
    rows.querySelectorAll("[data-change-review]").forEach(button => button.addEventListener("click", async () => {
      if (!isYesbossOffice() || !currentUser) return;
      const requestId = button.dataset.changeReview;
      const decision = button.dataset.decision;
      const note = rows.querySelector('[data-change-review-note="' + requestId + '"]')?.value || "";
      if (!confirm((decision === "approved" ? "Approve" : "Decline") + " this customer change request?")) return;
      button.disabled = true;
      try {
        const { data: result, error: reviewError } = await db.rpc("yesboss_review_customer_booking_change_request", {
          p_request_id: requestId, p_decision: decision, p_review_notes: note
        });
        if (reviewError) throw reviewError;
        const saved = Array.isArray(result) ? result[0] : result;
        message.textContent = "Request " + String(saved?.status || decision).toUpperCase() + ". Operational booking status: " + String(saved?.booking_status || "unchanged").toUpperCase() + ".";
        await Promise.all([loadCustomerBookingChangeRequests(), loadCustomerBookingRequests(), refreshDashboard()]);
      } catch (reviewError) {
        alert("Could not review request: " + (reviewError.message || "Please retry."));
        if (button.isConnected) button.disabled = false;
      }
    }));
    message.textContent = data.filter(item => item.status === "pending").length + " request(s) awaiting office review.";
  } catch (error) {
    console.error("YESBOSS change request inbox:", error);
    rows.innerHTML = '<tr><td colspan="6">Could not load change requests. Refresh and retry.</td></tr>';
    message.textContent = "Change request inbox unavailable: " + (error.message || "connection issue");
  }
}

function yesbossExportExcel(filename, sheetName, headers, rows) {
  if (!Array.isArray(headers) || !Array.isArray(rows)) {
    alert("There is no report data to export.");
    return;
  }
  if (typeof XLSX === "undefined") {
    alert("Excel export library is unavailable. Check your internet connection and try again.");
    return;
  }
  const sheet = XLSX.utils.aoa_to_sheet([headers, ...rows]);
  sheet["!autofilter"] = { ref: XLSX.utils.encode_range({s:{r:0,c:0},e:{r:Math.max(rows.length,1),c:headers.length-1}}) };
  sheet["!cols"] = headers.map((header, index) => ({
    wch: Math.min(34, Math.max(14, String(header).length + 3,
      ...rows.slice(0,100).map(row => String(row[index] ?? "").length + 2)))
  }));
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, sheet, String(sheetName || "Report").slice(0,31));
  XLSX.writeFile(book, filename, { compression: true });
}


/* YESBOSS Customer CRM — office-only customer records, activity and history. */
let yesbossCRMCustomers = [];

function resetCustomerCRMForm() {
  const form = document.getElementById("customerCRMForm");
  if (form) form.reset();
  const id = document.getElementById("crmCustomerId");
  if (id) id.value = "";
  const title = document.getElementById("crmFormTitle");
  if (title) title.textContent = "Add Customer";
  const save = document.getElementById("crmSaveButton");
  if (save) save.textContent = "SAVE CUSTOMER";
}

function editCRMCustomer(id) {
  const item = yesbossCRMCustomers.find(customer => customer.id === id);
  if (!item) return;
  document.getElementById("crmCustomerId").value = item.id;
  document.getElementById("crmFullName").value = item.full_name || "";
  document.getElementById("crmPhone").value = item.phone || "";
  document.getElementById("crmEmail").value = item.email || "";
  document.getElementById("crmCompany").value = item.company_name || "";
  document.getElementById("crmType").value = item.customer_type || "individual";
  document.getElementById("crmLanguage").value = item.preferred_language || "English";
  document.getElementById("crmNotes").value = item.notes || "";
  document.getElementById("crmFormTitle").textContent = "Edit Customer";
  document.getElementById("crmSaveButton").textContent = "UPDATE CUSTOMER";
  document.getElementById("customerCRMForm").scrollIntoView({behavior:"smooth",block:"start"});
}

let yesbossCRMCustomerLoadVersion = 0;

async function loadCustomerCRM() {
  if(!isYesbossOffice()) return;
  const requestVersion = ++yesbossCRMCustomerLoadVersion;
  const rows = document.getElementById("crmCustomerRows");
  const message = document.getElementById("crmMessage");
  if(!rows || !message) return;
  message.textContent = "Loading secure customer records...";
  rows.innerHTML = '<tr><td colspan="7">Loading customers...</td></tr>';
  try {
    const {data,error} = await db.from("customers")
      .select("id,full_name,phone,email,company_name,customer_type,preferred_language,notes,status,created_at,updated_at")
      .order("updated_at",{ascending:false}).limit(1000);
    if(requestVersion !== yesbossCRMCustomerLoadVersion || !rows.isConnected || !message.isConnected) return;
    if(error) throw error;
    const customers = data || [];
    const ids = customers.map(x => x.id);
    let bookingRows = [];
    let bookingLoadError = "";
    if(ids.length) {
      const {data:bookings,error:bookingError} = await db.from("bookings")
        .select("id,customer_id,booking_reference,booking_date,pickup_time,status,pickup_location,dropoff_location,guest_name,guest_phone")
        .in("customer_id",ids).order("booking_date",{ascending:false}).limit(3000);
      if(requestVersion !== yesbossCRMCustomerLoadVersion || !rows.isConnected || !message.isConnected) return;
      if(bookingError) bookingLoadError = bookingError.message;
      else bookingRows = bookings || [];
    }
    if(requestVersion !== yesbossCRMCustomerLoadVersion || !rows.isConnected || !message.isConnected) return;
    yesbossCRMCustomers = customers;
    const active = customers.filter(x => x.status === "active").length;
    const archived = customers.length - active;
    const business = customers.filter(x => ["corporate","travel_agent","hotel_partner"].includes(x.customer_type) && x.status === "active").length;
    const activeCount = document.getElementById("crmActiveCount");
    const businessCount = document.getElementById("crmBusinessCount");
    const archivedCount = document.getElementById("crmArchivedCount");
    if(activeCount) activeCount.textContent = active;
    if(businessCount) businessCount.textContent = business;
    if(archivedCount) archivedCount.textContent = archived;
    const counts = {};
    const latest = {};
    bookingRows.forEach(b => {
      counts[b.customer_id] = (counts[b.customer_id] || 0) + 1;
      if(!latest[b.customer_id] || String(b.booking_date) > String(latest[b.customer_id])) latest[b.customer_id] = b.booking_date;
    });
    const search = document.getElementById("crmSearch");
    const filter = document.getElementById("crmStatusFilter");
    const term = String(search?.value || "").trim().toLowerCase();
    const status = filter?.value || "active";
    const visible = customers.filter(c => {
      const matchesStatus = status === "all" || c.status === status;
      const haystack = [c.full_name,c.phone,c.email,c.company_name,c.customer_type].join(" ").toLowerCase();
      return matchesStatus && (!term || haystack.includes(term));
    });
    if(!visible.length) rows.innerHTML = '<tr><td colspan="7">No matching customer records.</td></tr>';
    else rows.innerHTML = visible.map(c => '<tr>' +
      '<td><strong>'+escapeText(c.full_name)+'</strong>'+(c.company_name?'<br><small>'+escapeText(c.company_name)+'</small>':'')+'</td>' +
      '<td><a href="tel:'+escapeText(c.phone)+'">'+escapeText(c.phone)+'</a>'+(c.email?'<br><small>'+escapeText(c.email)+'</small>':'')+'</td>' +
      '<td>'+escapeText(String(c.customer_type).replaceAll("_"," ").toUpperCase())+'<br><small>'+escapeText(c.preferred_language || "English")+'</small></td>' +
      '<td>'+Number(counts[c.id] || 0)+'</td><td>'+escapeText(latest[c.id] || "—")+'</td>' +
      '<td>'+escapeText(String(c.status).toUpperCase())+'</td><td><button type="button" class="secondary" data-crm-edit="'+escapeText(c.id)+'">EDIT</button> <button type="button" class="secondary" data-crm-history="'+escapeText(c.id)+'">HISTORY</button> <button type="button" class="secondary" data-crm-archive="'+escapeText(c.id)+'">'+(c.status==="active"?"ARCHIVE":"RESTORE")+'</button></td></tr>').join("");
    rows.querySelectorAll("[data-crm-edit]").forEach(b => b.addEventListener("click",() => editCRMCustomer(b.dataset.crmEdit)));
    rows.querySelectorAll("[data-crm-history]").forEach(b => b.addEventListener("click",() => showCRMCustomerHistory(b.dataset.crmHistory)));
    rows.querySelectorAll("[data-crm-archive]").forEach(b => b.addEventListener("click",() => toggleCRMCustomerArchive(b.dataset.crmArchive)));
    message.textContent = visible.length + " customer record(s) shown. " +
      (bookingLoadError ? "Booking history could not be loaded: " + bookingLoadError :
        bookingRows.length ? bookingRows.length + " linked booking(s) found." : "No linked bookings found yet.");
  } catch(loadError) {
    if(requestVersion !== yesbossCRMCustomerLoadVersion || !rows.isConnected || !message.isConnected) return;
    console.error("YESBOSS customer CRM:",loadError);
    rows.innerHTML = '<tr><td colspan="7">Customer records unavailable. Refresh when your connection is available.</td></tr>';
    message.textContent = "Could not load customer CRM. Please retry.";
  }
}

let yesbossCRMSaveInProgress = false;

async function saveCRMCustomer(event) {
  event.preventDefault();
  if(!isYesbossOffice() || !currentUser || yesbossCRMSaveInProgress) return;
  const message = document.getElementById("crmMessage");
  const button = document.getElementById("crmSaveButton");
  const id = document.getElementById("crmCustomerId").value || null;
  const payload = {
    full_name:document.getElementById("crmFullName").value.trim(),
    phone:document.getElementById("crmPhone").value.trim(),
    email:document.getElementById("crmEmail").value.trim() || null,
    company_name:document.getElementById("crmCompany").value.trim() || null,
    customer_type:document.getElementById("crmType").value,
    preferred_language:document.getElementById("crmLanguage").value,
    notes:document.getElementById("crmNotes").value.trim() || null,
    updated_at:new Date().toISOString()
  };
  if(payload.full_name.length < 2 || payload.phone.length < 5) {
    if(message) message.textContent = "Enter a valid customer name and phone number.";
    return;
  }
  if(!button || !message) return;
  yesbossCRMSaveInProgress = true;
  button.disabled = true;
  button.textContent = id ? "UPDATING..." : "SAVING...";
  try {
    let result;
    if(id) result = await db.from("customers").update(payload).eq("id",id).select("id").single();
    else result = await db.from("customers").insert({...payload,created_by:currentUser.id}).select("id").single();
    if(result.error) throw result.error;
    let saveNotice = "Customer profile saved.";
    if(!id) {
      const normalizedPhone = payload.phone.replace(/\D/g,"");
      const sharedPhone = yesbossCRMCustomers.filter(c => String(c.phone||"").replace(/\D/g,"") === normalizedPhone).length > 0;
      if(sharedPhone) {
        saveNotice += " This phone is already used by another customer profile, so legacy bookings were not auto-linked.";
      } else {
        const {error:linkError} = await db.from("bookings").update({customer_id:result.data.id})
          .eq("guest_phone",payload.phone).is("customer_id",null);
        if(linkError) saveNotice += " Legacy booking links need office review: " + linkError.message;
      }
    }
    resetCustomerCRMForm();
    await loadCustomerCRM();
    if(message.isConnected) message.textContent = saveNotice;
  } catch(saveError) {
    console.error("YESBOSS customer save:",saveError);
    if(message.isConnected) message.textContent = "Customer save failed. Check your connection and retry.";
  } finally {
    yesbossCRMSaveInProgress = false;
    if(button.isConnected) {
      button.disabled = false;
      button.textContent = document.getElementById("crmCustomerId")?.value ? "UPDATE CUSTOMER" : "SAVE CUSTOMER";
    }
  }
}

const yesbossCRMArchiveInProgress = new Set();

async function toggleCRMCustomerArchive(id) {
  const customer = yesbossCRMCustomers.find(x => x.id === id);
  if(!customer || !isYesbossOffice() || yesbossCRMArchiveInProgress.has(id)) return;
  const next = customer.status === "active" ? "archived" : "active";
  if(!confirm((next === "archived" ? "Archive " : "Restore ") + customer.full_name + "? Existing bookings and history will be retained.")) return;
  const row = [...document.querySelectorAll("#crmCustomerRows [data-crm-archive]")].find(button => button.dataset.crmArchive === id);
  yesbossCRMArchiveInProgress.add(id);
  if(row) { row.disabled = true; row.setAttribute("aria-busy","true"); }
  const message = document.getElementById("crmMessage");
  try {
    const {error} = await db.from("customers").update({status:next,updated_at:new Date().toISOString()}).eq("id",id);
    if(error) throw error;
    if(message?.isConnected) message.textContent = "Customer " + (next === "archived" ? "archived." : "restored.");
    await loadCustomerCRM();
  } catch(error) {
    console.error("YESBOSS customer archive:",error);
    if(message?.isConnected) message.textContent = "Could not update this customer. Check your connection and retry.";
  } finally {
    yesbossCRMArchiveInProgress.delete(id);
    if(row?.isConnected) { row.disabled = false; row.removeAttribute("aria-busy"); }
  }
}

let yesbossCRMHistoryLoadVersion = 0;

async function showCRMCustomerHistory(id) {
  const customer = yesbossCRMCustomers.find(x => x.id === id);
  const panel = document.getElementById("crmHistoryPanel");
  if(!customer || !panel) return;
  const requestVersion = ++yesbossCRMHistoryLoadVersion;
  panel.style.display = "block";
  panel.innerHTML = '<h3>'+escapeText(customer.full_name)+' — Booking History</h3><p class="muted">Loading history...</p>';
  try {
    const linked = await db.from("bookings")
      .select("id,booking_reference,booking_date,pickup_time,status,pickup_location,dropoff_location")
      .eq("customer_id",id).order("booking_date",{ascending:false}).limit(100);
    if(requestVersion !== yesbossCRMHistoryLoadVersion || !panel.isConnected) return;
    const normalizedPhone = String(customer.phone||"").replace(/\D/g,"");
    const samePhoneProfiles = yesbossCRMCustomers.filter(c => String(c.phone||"").replace(/\D/g,"") === normalizedPhone);
    let phone = {data:[],error:null};
    if(normalizedPhone && samePhoneProfiles.length === 1) {
      phone = await db.from("bookings")
        .select("id,booking_reference,booking_date,pickup_time,status,pickup_location,dropoff_location")
        .eq("guest_phone",customer.phone).order("booking_date",{ascending:false}).limit(100);
    }
    if(requestVersion !== yesbossCRMHistoryLoadVersion || !panel.isConnected) return;
    if(linked.error || phone.error) throw (linked.error || phone.error);
    const map = new Map();
    [linked,phone].forEach(r => (r.data || []).forEach(b => map.set(b.id,b)));
    const items = [...map.values()].sort((a,b) => String(b.booking_date).localeCompare(String(a.booking_date)));
    panel.innerHTML = '<div class="topline"><h3>'+escapeText(customer.full_name)+' — Booking History</h3><button class="secondary" type="button" onclick="document.getElementById(\'crmHistoryPanel\').style.display=\'none\'">CLOSE</button></div>' +
      (items.length ? '<div class="table-wrap"><table><thead><tr><th>Reference</th><th>Date / Time</th><th>Journey</th><th>Status</th></tr></thead><tbody>'+items.map(b => '<tr><td>'+escapeText(b.booking_reference || "—")+'</td><td>'+escapeText(b.booking_date)+' '+escapeText(String(b.pickup_time || "").slice(0,5))+'</td><td>'+escapeText(b.pickup_location)+' → '+escapeText(b.dropoff_location)+'</td><td>'+escapeText(String(b.status).toUpperCase())+'</td></tr>').join("")+'</tbody></table></div>' : '<p class="muted">No booking history matched this customer yet.</p>');
    panel.scrollIntoView({behavior:"smooth",block:"nearest"});
  } catch(historyError) {
    if(requestVersion !== yesbossCRMHistoryLoadVersion || !panel.isConnected) return;
    console.error("YESBOSS customer booking history:",historyError);
    panel.innerHTML = '<h3>Booking history unavailable</h3><p class="muted">History could not be loaded. Please retry.</p>';
  }
}

function exportCustomerCRM() {
  if(!isYesbossOffice() || !yesbossCRMCustomers.length) { alert("No customer records are loaded."); return; }
  const rows = yesbossCRMCustomers.map(c => [c.full_name,c.phone,c.email,c.company_name,c.customer_type,c.preferred_language,c.status,c.notes]);
  yesbossExportExcel("YESBOSS-Customer-CRM.xlsx","Customers",["Name","Phone","Email","Company","Type","Language","Status","Notes"],rows);
}

let yesbossCRMSearchTimer = null;
document.addEventListener("submit", event => {
  if(event.target?.id === "customerCRMForm") saveCRMCustomer(event);
});
document.addEventListener("input", event => {
  if(event.target?.id !== "crmSearch") return;
  clearTimeout(yesbossCRMSearchTimer);
  yesbossCRMSearchTimer = setTimeout(() => loadCustomerCRM(), 300);
});
document.addEventListener("change", event => {
  if(event.target?.id === "crmStatusFilter") loadCustomerCRM();
});


let yesbossBookingCustomerOptions = [];
async function loadCRMBookingCustomerOptions() {
  const select = document.getElementById("bookingCustomerId");
  if(!select || !isYesbossOffice()) return;
  const previous = select.value;
  select.innerHTML = '<option value="">New / Walk-in Customer</option><option value="" disabled>Loading customers...</option>';
  const {data,error} = await db.from("customers")
    .select("id,full_name,phone").eq("status","active").order("full_name").limit(1000);
  if(error) {
    select.innerHTML = '<option value="">New / Walk-in Customer</option>';
    showYesbossToast("Customer CRM list unavailable: " + error.message);
    return;
  }
  yesbossBookingCustomerOptions = data || [];
  select.innerHTML = '<option value="">New / Walk-in Customer</option>' +
    yesbossBookingCustomerOptions.map(c => '<option value="'+escapeText(c.id)+'">'+escapeText(c.full_name)+' · '+escapeText(c.phone)+'</option>').join("");
  if(previous && yesbossBookingCustomerOptions.some(c => c.id === previous)) select.value = previous;
}
function applyCRMCustomerToBooking() {
  const id = document.getElementById("bookingCustomerId")?.value;
  const customer = yesbossBookingCustomerOptions.find(c => c.id === id);
  if(!customer) return;
  const name = document.getElementById("guestName");
  const phone = document.getElementById("guestPhone");
  if(name) name.value = customer.full_name || "";
  if(phone) phone.value = customer.phone || "";
}


// Refresh the customer journey list when a booking push notification is opened.
window.addEventListener("yesboss:push-open", async (event) => {
  if (String(currentProfile?.role || "").toLowerCase() !== "customer") return;
  await loadMyCustomerRequests();
  const requestId = String(event.detail?.requestId || "");
  const requestCard = requestId
    ? document.querySelector('[data-customer-request-id="' + CSS.escape(requestId) + '"]')
    : null;
  const destination = requestCard || document.getElementById("myCustomerRequests");
  destination?.scrollIntoView({ behavior: "smooth", block: requestCard ? "center" : "start" });
  if (requestCard) {
    requestCard.classList.add("customer-journey-card-highlight");
    window.setTimeout(() => requestCard.classList.remove("customer-journey-card-highlight"), 5000);
  }
});


/* Customer reviews: the database RPC only returns a customer's own completed trips. */
let yesbossCustomerReviewsLoading = false;
async function loadCustomerReviews() {
  const target = document.getElementById("ybCustomerReviewRows");
  const message = document.getElementById("ybCustomerReviewsMessage");
  if (!target || !currentUser || String(currentProfile?.role || "") !== "customer" || yesbossCustomerReviewsLoading) return;
  yesbossCustomerReviewsLoading = true;
  target.innerHTML = '<p class="muted">Loading your completed journeys…</p>';
  try {
    const {data,error} = await db.rpc("yesboss_customer_reviewable_trips");
    if (error) throw error;
    const rows = Array.isArray(data) ? data : [];
    if (!rows.length) {
      target.innerHTML = '<div class="yb-customer-empty-state"><strong>No completed journeys to review yet</strong><p>After a trip is completed by YESBOSS, it will appear here so you can share your feedback.</p></div>';
      if (message) message.textContent = "";
      return;
    }
    target.innerHTML = '<div class="yb-customer-review-list">' + rows.map(row => {
      const reviewed = Boolean(row.review_id);
      const route = yesbossCustomerEscape(row.pickup_location || "Pickup") + ' <span aria-hidden="true">→</span> ' + yesbossCustomerEscape(row.dropoff_location || "Drop-off");
      const date = row.booking_date ? yesbossCustomerEscape(new Date(row.booking_date + "T12:00:00").toLocaleDateString()) : "Date unavailable";
      const stars = reviewed ? "★".repeat(Number(row.rating || 0)) + "☆".repeat(5 - Number(row.rating || 0)) : "";
      return '<article class="yb-customer-review-card"><div class="yb-customer-review-top"><div><strong>' + yesbossCustomerEscape(row.booking_reference || "Completed journey") + '</strong><small>' + date + '</small></div><span class="yb-customer-review-state">' + (reviewed ? "REVIEW SUBMITTED" : "AWAITING YOUR RATING") + '</span></div><p class="yb-customer-review-route">' + route + '</p>' +
        (reviewed ? '<div class="yb-customer-review-stars" aria-label="' + Number(row.rating) + ' out of 5 stars">' + stars + '</div><p class="yb-customer-review-text">' + yesbossCustomerEscape(row.review_text || "No written comment added.") + '</p>' :
        '<div class="yb-customer-review-form"><label>How was your journey?</label><select data-review-rating="' + yesbossCustomerEscape(row.booking_id) + '"><option value="5">★★★★★ — Excellent</option><option value="4">★★★★☆ — Very good</option><option value="3">★★★☆☆ — Good</option><option value="2">★★☆☆☆ — Fair</option><option value="1">★☆☆☆☆ — Poor</option></select><label>Tell us more (optional)</label><textarea data-review-text="' + yesbossCustomerEscape(row.booking_id) + '" maxlength="1000" rows="3" placeholder="Share feedback about your chauffeur and journey"></textarea><button type="button" data-review-submit="' + yesbossCustomerEscape(row.booking_id) + '">SUBMIT REVIEW</button></div>') +
      '</article>';
    }).join("") + '</div>';
    if (message) message.textContent = "";
  } catch (error) {
    target.innerHTML = '<div class="yb-customer-empty-state"><strong>Reviews could not be loaded</strong><p>' + yesbossCustomerEscape(error?.message || "Please try again.") + '</p></div>';
  } finally {
    yesbossCustomerReviewsLoading = false;
  }
}
async function handleCustomerReviewAction(event) {
  const button = event.target.closest("[data-review-submit]");
  if (!button || button.disabled) return;
  const bookingId = button.dataset.reviewSubmit;
  const ratingInput = document.querySelector('[data-review-rating="' + CSS.escape(bookingId) + '"]');
  const textInput = document.querySelector('[data-review-text="' + CSS.escape(bookingId) + '"]');
  const rating = Number(ratingInput?.value || 0);
  const reviewText = String(textInput?.value || "").trim();
  const message = document.getElementById("ybCustomerReviewsMessage");
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    if (message) message.textContent = "Please choose a rating from 1 to 5 stars.";
    return;
  }
  button.disabled = true;
  button.textContent = "SUBMITTING…";
  try {
    const {error} = await db.rpc("yesboss_submit_customer_review", {
      p_booking_id: bookingId,
      p_rating: rating,
      p_review_text: reviewText
    });
    if (error) throw error;
    if (message) message.textContent = "Thank you. Your review has been submitted.";
    await loadCustomerReviews();
  } catch (error) {
    if (message) message.textContent = error?.message || "Your review could not be submitted.";
    button.disabled = false;
    button.textContent = "SUBMIT REVIEW";
  }
}



/* Office review inbox: office-only RPC returns feedback without exposing review rows to other roles. */
function ensureYesbossOfficeReviewsManager() {
  if (typeof isYesbossOffice !== "function" || !isYesbossOffice()) return;
  if (document.getElementById("yesbossOfficeCustomerReviews")) return;
  const existingManager = document.getElementById("yesbossCustomerChangeRequests");
  const requestRows = document.getElementById("customerRequestRows");
  const host = existingManager || requestRows?.closest(".card");
  if (!host?.parentElement) return;
  const panel = document.createElement("section");
  panel.className = "card yb-office-reviews-panel";
  panel.id = "yesbossOfficeCustomerReviews";
  panel.innerHTML = '<div class="topline"><div><p class="eyebrow">CUSTOMER EXPERIENCE</p><h3>Customer Reviews & Ratings</h3><p class="muted">Feedback submitted after completed journeys.</p></div><button type="button" class="secondary" id="ybOfficeReviewsRefresh">REFRESH</button></div><p class="message" id="ybOfficeReviewsMessage">Loading reviews…</p><div class="table-wrap"><table><thead><tr><th>Customer</th><th>Booking</th><th>Route</th><th>Rating</th><th>Customer feedback</th><th>Received</th></tr></thead><tbody id="ybOfficeReviewsRows"><tr><td colspan="6">Loading reviews…</td></tr></tbody></table></div>';
  host.insertAdjacentElement("afterend", panel);
  panel.querySelector("#ybOfficeReviewsRefresh")?.addEventListener("click", loadYesbossOfficeCustomerReviews);
  void loadYesbossOfficeCustomerReviews();
}
async function loadYesbossOfficeCustomerReviews() {
  if (typeof isYesbossOffice !== "function" || !isYesbossOffice()) return;
  const target = document.getElementById("ybOfficeReviewsRows");
  const message = document.getElementById("ybOfficeReviewsMessage");
  if (!target || !message) return;
  target.innerHTML = '<tr><td colspan="6">Loading reviews…</td></tr>';
  try {
    const {data,error} = await db.rpc("yesboss_office_customer_reviews");
    if (error) throw error;
    const rows = Array.isArray(data) ? data : [];
    if (!rows.length) {
      target.innerHTML = '<tr><td colspan="6">No customer reviews have been submitted yet.</td></tr>';
      message.textContent = "No reviews yet.";
      return;
    }
    target.innerHTML = rows.map(row => {
      const stars = "★".repeat(Number(row.rating || 0)) + "☆".repeat(5 - Number(row.rating || 0));
      const route = yesbossCustomerEscape(row.pickup_location || "Pickup") + " → " + yesbossCustomerEscape(row.dropoff_location || "Drop-off");
      const date = row.reviewed_at ? yesbossCustomerEscape(new Date(row.reviewed_at).toLocaleString()) : "—";
      return '<tr><td>' + yesbossCustomerEscape(row.customer_name) + '</td><td>' + yesbossCustomerEscape(row.booking_reference) + '<br><small>' + yesbossCustomerEscape(row.booking_date) + '</small></td><td>' + route + '</td><td><span class="yb-office-review-stars">' + stars + '</span><br><strong>' + Number(row.rating) + '/5</strong></td><td>' + yesbossCustomerEscape(row.review_text || "No written comment.") + '</td><td>' + date + '</td></tr>';
    }).join("");
    message.textContent = rows.length + " customer review(s).";
  } catch (error) {
    target.innerHTML = '<tr><td colspan="6">Customer reviews could not be loaded. Please refresh.</td></tr>';
    message.textContent = error?.message || "Could not load customer reviews.";
  }
}
