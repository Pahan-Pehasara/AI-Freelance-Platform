(() => {
  const paths = {
    dashboard: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/>',
    folder: '<path d="M20 20H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h4l3 3h9a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2Z"/>',
    file: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z"/><path d="M14 2v6h6m-4 5H8m8 4H8"/>',
    users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2m20 0v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8"/><circle cx="9" cy="7" r="4"/>',
    clipboard: '<rect x="8" y="3" width="8" height="4" rx="1"/><path d="M16 5h3a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h3m0 9 3 3 5-5"/>',
    wallet: '<path d="M20 8V6a2 2 0 0 0-2-2H5a2 2 0 0 0 0 4h15a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a3 3 0 0 1-3-3V6"/><path d="M22 12h-5a2 2 0 0 0 0 4h5"/>',
    star: '<path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-3-5.6 3 1.1-6.2L3 9.6l6.2-.9L12 3Z"/>',
    user: '<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
    briefcase: '<rect x="3" y="7" width="18" height="14" rx="2"/><path d="M16 7V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2m-5 6h18m-9 0v2"/>',
    layers: '<path d="m12 2 10 5-10 5L2 7Zm-10 10 10 5 10-5M2 17l10 5 10-5"/>',
    chart: '<path d="M3 3v18h18M8 15v2m4-7v7m4-12v12m4-9v9"/>',
    logout: '<path d="M10 17l5-5-5-5m5 5H3m9-8h7a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-7"/>',
    menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
    close: '<path d="m6 6 12 12M18 6 6 18"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.4 1.4m11.2 11.2L19 19M5 19l1.4-1.4M17.6 6.4 19 5"/>',
    moon: '<path d="M20.9 13.4A9 9 0 0 1 10.6 3.1a9 9 0 1 0 10.3 10.3Z"/>',
    eye: '<path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12Z"/><circle cx="12" cy="12" r="2.5"/>',
    eyeOff: '<path d="m3 3 18 18M10.6 6.1 12 6c6.5 0 10 6 10 6a15 15 0 0 1-2.7 3.2M6.2 7.7A16 16 0 0 0 2 12s3.5 6 10 6c1.8 0 3.4-.5 4.7-1.2"/>',
    arrow: '<path d="M5 12h14m-6-6 6 6-6 6"/>',
    refresh: '<path d="M20 7v5h-5M4 17v-5h5m11-1a8 8 0 0 0-13.7-5M4 13a8 8 0 0 0 13.7 5"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    check: '<path d="m5 12 4 4L19 6"/>',
  };

  function icon(name) {
    return '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' +
      (paths[name] || "") + "</svg>";
  }

  function element(tag, text, className) {
    const node = document.createElement(tag);
    if (text != null) node.textContent = text;
    if (className) node.className = className;
    return node;
  }

  async function api(url, { redirectOnUnauthorized = true, ...options } = {}) {
    const response = await fetch(url, { cache: "no-store", ...options });
    const data = await response.json().catch(() => null);
    if (!response.ok) {
      if (response.status === 401 && redirectOnUnauthorized) {
        window.location.replace("/login.html");
      }
      throw new Error(data?.message || "The request could not be completed.");
    }
    if (data === null) throw new Error("The server returned an unexpected response.");
    return data;
  }

  function status(node, text, type = "info") {
    node.classList.add("feedback");
    node.dataset.state = type;
    node.textContent = text;
  }

  async function withRefresh(button, request) {
    button.setAttribute("aria-busy", "true");
    try {
      return await request();
    } finally {
      button.removeAttribute("aria-busy");
    }
  }

  const currency = new Intl.NumberFormat("en-LK", { style: "currency", currency: "LKR" });
  function money(value) {
    return value == null || value === "" || !Number.isFinite(Number(value))
      ? "—"
      : currency.format(Number(value));
  }

  function date(value, time = false) {
    const parsed = new Date(value);
    if (!value || Number.isNaN(parsed.getTime())) return "—";
    return new Intl.DateTimeFormat("en-LK", {
      dateStyle: "medium",
      ...(time ? { timeStyle: "short" } : {}),
      timeZone: "Asia/Colombo",
    }).format(parsed);
  }

  function statusLabel(value) {
    return value ? value.replace(/([a-z])([A-Z])/g, "$1 $2") : "Unavailable";
  }

  function badge(value) {
    const node = element("span", statusLabel(value), "badge");
    node.dataset.tone = ({
      Open: "info", Pending: "warning", InProgress: "info", Completed: "success",
      Accepted: "success", Successful: "success", Rejected: "danger", Failed: "danger",
    })[value] || "neutral";
    return node;
  }

  function dataPairs(fields) {
    const list = element("dl", null, "data-pairs");
    for (const [label, value] of fields) {
      const pair = element("div");
      const detail = element("dd");
      detail.append(value == null || value === "" ? "—" : value);
      pair.append(element("dt", label), detail);
      list.append(pair);
    }
    return list;
  }

  function initials(name) {
    return (name || "").trim().split(/\s+/).slice(0, 2)
      .map((part) => part.charAt(0).toUpperCase()).join("");
  }

  const staff = (role) => ["Admin", "Manager"].includes(role);
  function home(role) {
    if (staff(role)) return "/reports.html";
    if (role === "Client" || role === "Freelancer") return "/dashboard.html";
    return null;
  }

  const common = [
    ["My Assignments", "/assignments.html", "clipboard"],
    ["Payments", "/payments.html", "wallet"],
    ["Reviews", "/reviews.html", "star"],
    ["Profile", "/profile.html", "user"],
  ];
  const navigation = {
    Client: [
      ["Dashboard", "/dashboard.html", "dashboard"],
      ["My Projects", "/projects.html", "folder"],
      ["Review Proposals", "/client-proposals.html", "file"],
      ["Find Freelancers", "/freelancers.html", "users"],
      ...common,
    ],
    Freelancer: [
      ["Dashboard", "/dashboard.html", "dashboard"],
      ["Find Work", "/find-work.html", "briefcase"],
      ["My Proposals", "/find-work.html#proposalSection", "file"],
      ["Skills & Services", "/freelancer-profile.html", "layers"],
      ...common,
    ],
  };

  function brand(href, compact = false) {
    const anchor = element("a", null, compact ? "mobile-brand" : "app-brand");
    if (href) anchor.href = href;
    const mark = element("img", null, "brand-mark");
    mark.src = "/assets/ai-freelance.svg";
    mark.alt = "";
    mark.width = mark.height = compact ? 26 : 36;
    anchor.append(mark, element("span", "AI Freelance", compact ? "visually-hidden" : ""));
    return anchor;
  }

  function themeButton() {
    const button = element("button", null, "icon-button theme-button");
    button.type = "button";
    button.setAttribute("aria-label", "Dark mode");
    function update() {
      const dark = document.documentElement.dataset.theme === "dark";
      button.setAttribute("aria-pressed", String(dark));
      button.title = dark ? "Use light theme" : "Use dark theme";
      button.innerHTML = icon(dark ? "sun" : "moon");
    }
    button.addEventListener("click", window.toggleTheme);
    window.addEventListener("themechange", update);
    update();
    return button;
  }

  function setUpPasswords() {
    document.querySelectorAll("input[type=password]").forEach((input) => {
      const wrapper = element("div", null, "password-field");
      input.before(wrapper);
      wrapper.append(input);
      const button = element("button", null, "icon-button");
      button.type = "button";
      button.setAttribute("aria-controls", input.id);
      button.setAttribute("aria-label", "Show password");
      function reveal(show) {
        input.type = show ? "text" : "password";
        button.setAttribute("aria-pressed", String(show));
        button.title = show ? "Hide password" : "Show password";
        button.innerHTML = icon(show ? "eyeOff" : "eye");
      }
      button.addEventListener("click", () => reveal(input.type === "password"));
      input.form?.addEventListener("reset", () => reveal(false));
      reveal(false);
      wrapper.append(button);
    });
  }

  function confirmAction(title, description, label, destructive = false) {
    const dialog = element("dialog", null, "confirm-dialog");
    const heading = element("h2", title);
    heading.id = "confirm-heading";
    const detail = element("p", description);
    detail.id = "confirm-description";
    dialog.setAttribute("aria-labelledby", heading.id);
    dialog.setAttribute("aria-describedby", detail.id);
    const form = element("form", null, "actions");
    form.method = "dialog";
    const cancel = element("button", "Cancel", "secondary-button");
    cancel.value = "cancel";
    cancel.autofocus = true;
    const accept = element("button", label, destructive ? "danger-button" : "primary-button");
    accept.value = "accept";
    form.append(cancel, accept);
    dialog.append(heading, detail, form);
    document.body.append(dialog);
    dialog.showModal();
    return new Promise((resolve) => {
      dialog.addEventListener("close", () => {
        const accepted = dialog.returnValue === "accept";
        dialog.remove();
        resolve(accepted);
      }, { once: true });
    });
  }

  async function loadAccount() {
    const data = await api("/api/auth/me");
    if (!data.user) throw new Error("Unable to load account details.");
    return data.user;
  }

  function appShell() {
    const main = document.querySelector("main");
    main.id = "main-content";
    main.tabIndex = -1;
    const skip = element("a", "Skip to content", "skip-link");
    skip.href = "#main-content";

    const sidebar = element("aside", null, "app-sidebar");
    sidebar.id = "workspace-nav";
    const logo = brand();
    const sidebarHeader = element("div", null, "sidebar-header");
    const close = element("button", null, "icon-button drawer-close");
    close.type = "button";
    close.setAttribute("aria-label", "Close navigation");
    close.innerHTML = icon("close");
    sidebarHeader.append(logo, close);
    const nav = element("nav", null, "app-nav");
    nav.setAttribute("aria-label", "Workspace navigation");
    const navCaption = element("p", "Workspace", "nav-caption");
    const sidebarFooter = element("div", null, "sidebar-footer");
    sidebar.append(sidebarHeader, navCaption, nav, sidebarFooter);

    const topbar = element("header", null, "app-topbar");
    const left = element("div", null, "topbar-title");
    const menu = element("button", null, "icon-button drawer-menu");
    menu.type = "button";
    menu.setAttribute("aria-label", "Open navigation");
    menu.setAttribute("aria-controls", sidebar.id);
    menu.setAttribute("aria-expanded", "false");
    menu.innerHTML = icon("menu");
    const mobileLogo = brand(null, true);
    left.append(menu, mobileLogo, element("span", document.body.dataset.title, "topbar-page-title"));
    const account = element("div", null, "topbar-account");
    const avatar = element("span", null, "avatar topbar-avatar");
    avatar.setAttribute("aria-hidden", "true");
    const details = element("div", null, "account-details");
    const accountName = element("strong");
    const roleName = element("span");
    details.append(accountName, roleName);
    account.append(avatar, details);
    account.hidden = true;
    const tools = element("div", null, "topbar-tools");
    tools.append(themeButton(), account);
    topbar.append(left, tools);

    const signOut = element("button", null, "nav-signout");
    signOut.type = "button";
    signOut.innerHTML = icon("logout") + "<span>Sign out</span>";
    signOut.hidden = true;
    const feedback = element("p", null, "feedback shell-feedback");
    feedback.setAttribute("role", "status");
    sidebarFooter.append(signOut, feedback);

    const backdrop = element("div", null, "drawer-backdrop");
    backdrop.setAttribute("aria-hidden", "true");
    document.body.prepend(skip, sidebar, backdrop, topbar);

    const mobile = window.matchMedia("(max-width: 900px)");
    let open = false;

    function setDrawer(value, restoreFocus = true) {
      open = mobile.matches && value;
      document.body.classList.toggle("drawer-open", open);
      sidebar.inert = mobile.matches && !open;
      if (open) {
        sidebar.setAttribute("role", "dialog");
        sidebar.setAttribute("aria-modal", "true");
        sidebar.setAttribute("aria-label", "Workspace navigation");
      } else {
        sidebar.removeAttribute("role");
        sidebar.removeAttribute("aria-modal");
        sidebar.removeAttribute("aria-label");
      }
      menu.setAttribute("aria-expanded", String(open));
      [topbar, main, skip].forEach((node) => { node.inert = open; });
      if (open) close.focus({ preventScroll: true });
      else if (restoreFocus && mobile.matches) menu.focus({ preventScroll: true });
    }

    menu.addEventListener("click", () => setDrawer(true));
    close.addEventListener("click", () => setDrawer(false));
    backdrop.addEventListener("click", () => setDrawer(false));
    mobile.addEventListener("change", () => setDrawer(false, sidebar.contains(document.activeElement)));
    setDrawer(false, false);

    sidebar.addEventListener("keydown", (event) => {
      if (!open) return;
      if (event.key === "Escape") {
        event.preventDefault();
        setDrawer(false);
      }
      if (event.key !== "Tab") return;
      const focusable = [...sidebar.querySelectorAll("a[href], button:not([disabled])")]
        .filter((node) => node.getClientRects().length);
      const first = focusable[0];
      const last = focusable.at(-1);
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    });

    function markCurrent() {
      nav.querySelectorAll("a").forEach((anchor) => {
        const matchesPage = anchor.pathname === window.location.pathname;
        const onProposals = window.location.hash === "#proposalSection";
        const matchesSection = !matchesPage || anchor.pathname !== "/find-work.html" ||
          Boolean(anchor.hash) === onProposals;
        if (matchesPage && matchesSection) anchor.setAttribute("aria-current", anchor.hash ? "location" : "page");
        else anchor.removeAttribute("aria-current");
      });
    }

    sidebar.addEventListener("click", (event) => {
      if (!open || !event.target.closest("a[href]")) return;
      setDrawer(false, false);
      main.focus({ preventScroll: true });
    });
    window.addEventListener("hashchange", markCurrent);

    signOut.addEventListener("click", async () => {
      if (signOut.disabled) return;
      signOut.disabled = true;
      status(feedback, "Signing out…", "loading");
      try {
        await api("/api/auth/logout", { method: "POST", redirectOnUnauthorized: false });
        window.location.replace("/login.html");
      } catch (error) {
        status(feedback, error.message, "error");
        signOut.disabled = false;
      }
    });

    const pending = loadAccount();
    pending.then((user) => {
      const destination = home(user.userRole);
      if (destination) {
        logo.href = destination;
        mobileLogo.href = destination;
      }
      const links = staff(user.userRole)
        ? [["Management Reports", "/reports.html", "chart"]]
        : navigation[user.userRole] || [];
      links.forEach(([label, href, glyph]) => {
        const anchor = element("a");
        anchor.href = href;
        anchor.innerHTML = icon(glyph);
        anchor.append(element("span", label));
        nav.append(anchor);
      });
      markCurrent();
      avatar.textContent = initials(user.fullName);
      accountName.textContent = user.fullName;
      roleName.textContent = user.userRole;
      account.hidden = false;
      signOut.hidden = false;
    }).catch((error) => {
      status(feedback, error.message, "error");
      const link = element("a", "Go to sign in", "nav-signin");
      link.href = "/login.html";
      sidebarFooter.append(link);
    });
    return pending;
  }

  function guestShell() {
    const header = element("header", null, "guest-topbar");
    header.append(brand("/login.html"), themeButton());
    document.body.prepend(header);
    setUpPasswords();
  }

  document.querySelectorAll("[data-icon]").forEach((node) => {
    node.insertAdjacentHTML("afterbegin", icon(node.dataset.icon));
  });

  const account = document.body.dataset.layout === "guest" ? guestShell() : appShell();
  window.Workspace = {
    account, api, badge, confirmAction, dataPairs, date, element, home, icon, initials, money,
    staff, status, statusLabel, withRefresh,
  };
})();
