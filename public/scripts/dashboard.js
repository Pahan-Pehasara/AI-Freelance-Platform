const { api, account, element, icon, initials, staff, status } = Workspace;
const content = document.getElementById("dashboardContent");
const message = document.getElementById("message");
const stats = document.getElementById("stats");
const refresh = document.getElementById("refreshButton");

const actionsFor = {
  Client: [
    ["Review proposals", "Compare offers for your projects.", "/client-proposals.html", "file"],
    ["Find freelancers", "Explore skills, services and portfolios.", "/freelancers.html", "users"],
    ["Manage assignments", "Check the status of your projects.", "/assignments.html", "clipboard"],
  ],
  Freelancer: [
    ["My proposals", "Check the status of bids you’ve sent.", "/find-work.html#proposalSection", "file"],
    ["Skills & services", "Update what clients see in the directory.", "/freelancer-profile.html", "layers"],
    ["My assignments", "Review the projects you’re working on.", "/assignments.html", "clipboard"],
  ],
};

function renderDashboard(data) {
  const user = data.user;
  const client = user.userRole === "Client";
  document.getElementById("welcome").textContent = "Welcome, " + user.fullName;
  document.getElementById("pageSubtitle").textContent = client
    ? "Follow your projects from the first brief to the final payment."
    : "Find open projects and keep track of your proposals and assignments.";
  document.getElementById("accountName").textContent = user.fullName;
  document.getElementById("accountEmail").textContent = user.email;
  document.getElementById("accountAvatar").textContent = initials(user.fullName);
  document.getElementById("accountRole").textContent = user.userRole;

  const action = document.getElementById("primaryAction");
  action.href = client ? "/projects.html#post-project" : "/find-work.html";
  action.innerHTML = icon(client ? "plus" : "briefcase");
  action.append(element("span", client ? "Post a project" : "Browse open projects"));

  const glyphs = [client ? "folder" : "file", "clock", "clipboard", "check"];
  stats.replaceChildren(...data.stats.map((item, index) => {
    const card = element("div", null, "stat-card");
    const symbol = element("span", null, "metric-icon");
    symbol.innerHTML = icon(glyphs[index] || "chart");
    const label = element("dt");
    label.append(symbol, element("span", item.label));
    card.append(label, element("dd", Number(item.value).toLocaleString("en-LK")));
    return card;
  }));

  const empty = document.getElementById("emptyMessage");
  empty.hidden = data.stats.some((item) => Number(item.value) > 0);
  empty.textContent = client
    ? "Post your first project to start tracking activity here."
    : "Send your first proposal to start tracking activity here.";

  document.getElementById("quickActions").replaceChildren(
    ...actionsFor[user.userRole].map(([label, copy, href, glyph]) => {
      const link = element("a", null, "quick-link");
      link.href = href;
      const symbol = element("span", null, "action-icon");
      symbol.innerHTML = icon(glyph);
      const text = element("span");
      text.append(element("strong", label), element("small", copy));
      link.append(symbol, text);
      link.insertAdjacentHTML("beforeend", icon("arrow"));
      return link;
    })
  );
}

async function loadDashboard() {
  if (refresh.disabled) return;
  refresh.disabled = true;
  status(message, "Loading your dashboard…", "loading");
  try {
    const user = await account;
    if (staff(user.userRole)) {
      location.replace("/reports.html");
      return;
    }

    const data = await Workspace.withRefresh(refresh, () => api("/api/dashboard"));
    if (!actionsFor[data.user?.userRole] || !Array.isArray(data.stats)) {
      throw new Error("The dashboard returned incomplete information.");
    }
    renderDashboard(data);
    content.hidden = false;
    status(message, "");
  } catch (error) {
    status(message, error.message, "error");
  } finally {
    refresh.disabled = false;
  }
}

refresh.addEventListener("click", loadDashboard);
loadDashboard();
