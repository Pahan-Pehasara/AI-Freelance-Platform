const { account, api, badge, confirmAction, element, money, status } = Workspace;
const list = document.getElementById("assignments");
const empty = document.getElementById("empty");
const message = document.getElementById("message");
const refresh = document.getElementById("refresh");
let busy = false;

function assignmentCard(item, role) {
  const card = element("article", null, "card");
  const heading = element("div", null, "assignment-title");
  heading.append(element("h2", item.projectTitle), badge(item.projectStatus));
  card.append(heading, Workspace.dataPairs([
    ["Client", item.clientName],
    ["Freelancer", item.freelancerName],
    ["Agreed amount", money(item.agreedAmount)],
  ]));

  const actions = element("div", null, "actions");
  const payments = element("a", "View payments", "button secondary-button");
  payments.href = "/payments.html?assignment=" + encodeURIComponent(item.assignmentID);
  actions.append(payments);
  // The assignment list contains only projects where this account is a participant.
  if (role === "Client" && item.projectStatus === "InProgress") {
    const button = element("button", "Mark complete");
    button.type = "button";
    button.addEventListener("click", () => completeAssignment(item, button));
    actions.append(button);
  }
  card.append(actions);
  return card;
}

function setBusy(value) {
  busy = value;
  refresh.disabled = value;
  list.setAttribute("aria-busy", String(value));
}

async function renderAssignments() {
  const [user, data] = await Workspace.withRefresh(refresh, () =>
    Promise.all([account, api("/api/assignments")])
  );
  list.replaceChildren(...data.assignments.map((item) => assignmentCard(item, user.userRole)));
  empty.hidden = data.assignments.length > 0;
  if (!empty.hidden) {
    const link = document.getElementById("emptyLink");
    const copy = document.getElementById("emptyCopy");
    if (user.userRole === "Client") {
      copy.textContent = "Assignments appear after you select a freelancer for a project.";
      link.href = "/client-proposals.html";
      link.textContent = "Review proposals";
    } else if (user.userRole === "Freelancer") {
      copy.textContent = "Assignments appear after a client accepts one of your proposals.";
      link.href = "/find-work.html#proposalSection";
      link.textContent = "View my proposals";
    } else {
      link.href = Workspace.home(user.userRole) || "/login.html";
      link.textContent = "Back to workspace";
    }
  }
}

async function loadAssignments() {
  if (busy) return;
  setBusy(true);
  status(message, "Loading assignments…", "loading");
  try {
    await renderAssignments();
    status(message, "");
  } catch (error) {
    status(message, error.message, "error");
  } finally {
    setBusy(false);
  }
}

async function completeAssignment(item, button) {
  if (busy) return;
  setBusy(true);
  let completed = false;
  try {
    const accepted = await confirmAction(
      "Complete this project?",
      "Mark “" + item.projectTitle + "” as completed so both participants can leave a review.",
      "Mark complete"
    );
    if (!accepted) return;

    button.disabled = true;
    status(message, "Completing the project…", "loading");
    const data = await api("/api/assignments/" + encodeURIComponent(item.assignmentID) + "/complete", {
      method: "POST",
    });
    completed = true;
    try {
      await renderAssignments();
      status(message, data.message, "success");
    } catch {
      status(message, data.message + " Refresh the list to see the current status.", "success");
    }
  } catch (error) {
    status(message, error.message, "error");
    button.disabled = false;
  } finally {
    setBusy(false);
    if (completed) refresh.focus();
  }
}

refresh.addEventListener("click", loadAssignments);
loadAssignments();
