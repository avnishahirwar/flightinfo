(() => {
  const header = document.querySelector(".topbar");
  const nav = header?.querySelector(".desktop-nav");
  if (!header || !nav) return;

  nav.id ||= "siteMainNav";

  let actions = header.querySelector(".nav-actions");
  if (!actions) {
    actions = document.createElement("div");
    actions.className = "nav-actions";
    header.appendChild(actions);
  }

  let button = header.querySelector(".menu-btn");
  if (!button) {
    button = document.createElement("button");
    button.className = "menu-btn";
    button.type = "button";
    button.textContent = "☰";
    actions.appendChild(button);
  }

  button.type = "button";
  button.setAttribute("aria-controls", nav.id);
  button.setAttribute("aria-expanded", "false");

  const setOpen = open => {
    nav.classList.toggle("open", open);
    button.setAttribute("aria-expanded", String(open));
    button.setAttribute("aria-label", open ? "Close navigation menu" : "Open navigation menu");
    button.textContent = open ? "×" : "☰";
  };

  button.addEventListener("click", () => {
    setOpen(button.getAttribute("aria-expanded") !== "true");
  });
  nav.addEventListener("click", event => {
    if (event.target?.closest?.("a")) setOpen(false);
  });
  document.addEventListener("keydown", event => {
    if (event.key === "Escape") setOpen(false);
  });
  setOpen(false);
})();
