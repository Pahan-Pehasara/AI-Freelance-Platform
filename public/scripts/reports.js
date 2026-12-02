const { api, badge, element, icon, money, status } = Workspace;
const feedback = document.getElementById("error");
const refresh = document.getElementById("refresh");
const number = new Intl.NumberFormat("en-LK", { maximumFractionDigits: 2 });

function count(value) {
  return value == null || !Number.isFinite(Number(value)) ? "—" : number.format(Number(value));
}

function renderTotals(totals) {
  const metrics = [
    ["Total projects", count(totals.totalProjects), "folder"],
    ["Assigned projects", count(totals.assignedProjects), "clipboard"],
    ["Total paid", money(totals.totalPaid), "wallet"],
    ["Outstanding balance", money(totals.totalOutstanding), "clock"],
  ];
  document.getElementById("totals").replaceChildren(...metrics.map(([label, value, glyph]) => {
    const card = element("div", null, "stat-card");
    const symbol = element("span", null, "metric-icon");
    symbol.innerHTML = icon(glyph);
    const title = element("dt");
    title.append(symbol, element("span", label));
    card.append(title, element("dd", value));
    return card;
  }));
}

function renderStatus(items, total) {
  const target = document.getElementById("status");
  if (!items.length) {
    target.replaceChildren(element("p", "Project statuses will appear when projects are posted.", "empty-state"));
    return;
  }

  const list = element("ul", null, "report-status-list");
  for (const item of items) {
    const row = element("li");
    const heading = element("div", null, "status-row");
    heading.append(badge(item.projectStatus), element("strong", count(item.projectCount)));
    const track = element("div", null, "status-track");
    const fill = element("div", null, "status-fill");
    fill.style.width = (total > 0 ? item.projectCount / total * 100 : 0) + "%";
    track.setAttribute("aria-hidden", "true");
    track.append(fill);
    row.append(heading, track);
    list.append(row);
  }
  target.replaceChildren(list);
}

function renderTable(id, label, columns, rows, emptyText) {
  const target = document.getElementById(id);
  if (!rows.length) {
    target.replaceChildren(element("p", emptyText, "empty-state"));
    return;
  }

  const region = element("div", null, "table-wrap");
  region.tabIndex = 0;
  region.setAttribute("role", "region");
  region.setAttribute("aria-label", label);
  const table = element("table");
  const headings = table.createTHead().insertRow();
  for (const [title, numeric] of columns) {
    const th = element("th", title, numeric ? "numeric" : "");
    th.scope = "col";
    headings.append(th);
  }

  const body = table.createTBody();
  for (const values of rows) {
    const row = body.insertRow();
    values.forEach((value, index) => {
      const cell = row.insertCell();
      if (columns[index][1]) cell.classList.add("numeric");
      cell.append(value ?? "—");
    });
  }
  region.append(table);
  target.replaceChildren(region);
}

async function loadReports() {
  if (refresh.disabled) return;
  refresh.disabled = true;
  status(feedback, "Loading reports…", "loading");
  try {
    const data = await Workspace.withRefresh(refresh, () => api("/api/reports/summary"));
    renderTotals(data.totals);
    renderStatus(data.statusCounts, data.totals.totalProjects);
    renderTable("projects", "Project and payment summary table",
      [["Project"], ["Client"], ["Status"], ["Budget", true], ["Agreed amount", true],
        ["Paid", true], ["Outstanding", true]],
      data.projects.map((item) => [
        item.title, item.clientName, badge(item.projectStatus), money(item.budget),
        money(item.agreedAmount), money(item.totalPaid), money(item.outstandingAmount),
      ]),
      "No projects to report yet."
    );
    renderTable("freelancers", "Freelancer summary table",
      [["Freelancer"], ["Assigned", true], ["Completed", true], ["Average rating", true]],
      data.freelancers.map((item) => [
        item.fullName, count(item.assignedProjects), count(item.completedProjects),
        item.averageRating == null ? "Not rated" : count(item.averageRating) + " / 5",
      ]),
      "No freelancers to report yet."
    );
    document.getElementById("reportContent").hidden = false;
    status(feedback, "");
  } catch (error) {
    status(feedback, error.message, "error");
  } finally {
    refresh.disabled = false;
  }
}

refresh.addEventListener("click", loadReports);
loadReports();
