/* YESBOSS shared workspace navigation, search and account panel */
(() => {
  const safe = value => String(value || "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  function install() {
    const header = document.querySelector(".header");
    if (!header || document.querySelector(".yb-shell-bar") || !document.querySelector(".container")) return;
    const bar = document.createElement("div");
    bar.className = "yb-shell-bar";
    bar.innerHTML = '<button type="button" class="secondary yb-shell-menu" aria-expanded="false">☰</button><input class="yb-shell-search" type="search" aria-label="Global search" placeholder="Search this workspace…"><button type="button" class="secondary yb-shell-profile">Profile</button>';
    const drawer = document.createElement("nav");
    drawer.className = "yb-shell-drawer";
    drawer.setAttribute("aria-label","Workspace categories");
    const panel = document.createElement("section");
    panel.className = "yb-shell-profile-panel";
    const container = document.querySelector(".container");
    header.insertAdjacentElement("afterend",bar);
    bar.insertAdjacentElement("afterend",drawer);
    drawer.insertAdjacentElement("afterend",panel);
    bar.querySelector(".yb-shell-menu").addEventListener("click", () => {
      const open = drawer.classList.toggle("is-open");
      bar.querySelector(".yb-shell-menu").setAttribute("aria-expanded",String(open));
    });
    bar.querySelector(".yb-shell-profile").addEventListener("click", () => {
      panel.classList.toggle("is-open");
      const user = window.currentUser || null, profile = window.currentProfile || null;
      panel.innerHTML = '<strong>YESBOSS Account</strong><p>'+safe(profile?.full_name || user?.email || "Signed-in user")+'</p><p>'+safe(user?.email || "")+'</p><p>Role: '+safe(profile?.role || "—")+'</p><button type="button" class="secondary" onclick="logoutUser()">LOG OUT</button>';
    });
    bar.querySelector(".yb-shell-search").addEventListener("input", event => {
      const q = event.target.value.trim().toLowerCase();
      const cards = [...document.querySelectorAll(".container > .card,.container > section.card")];
      cards.forEach(card => { card.hidden = !!q && !card.innerText.toLowerCase().includes(q); });
    });
    const headings = [...container.querySelectorAll("h2,h3")];
    const seen = new Set();
    headings.forEach((heading,i) => {
      const section = heading.closest(".card,section") || heading.parentElement;
      if (!section || seen.has(section)) return;
      seen.add(section);
      if (!section.id) section.id = "yb-section-" + i;
      const link = document.createElement("a");
      link.href = "#"+section.id;
      link.textContent = heading.textContent.trim().slice(0,42) || "Overview";
      link.addEventListener("click", () => drawer.classList.remove("is-open"));
      drawer.appendChild(link);
    });
    if (!drawer.children.length) drawer.innerHTML = '<a href="#top">Overview</a>';
  }
  const observer = new MutationObserver(() => install());
  document.addEventListener("DOMContentLoaded", () => { install(); observer.observe(document.body,{childList:true,subtree:true}); });
  window.addEventListener("load",install);
})();
