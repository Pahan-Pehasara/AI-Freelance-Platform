const projectSelect = document.getElementById("projectSelect");
const refreshButton = document.getElementById("refreshButton");
const message = document.getElementById("message");

const projectSection = document.getElementById("projectSection");
const projectDetails = document.getElementById("projectDetails");

const proposalSection = document.getElementById("proposalSection");
const proposalList = document.getElementById("proposalList");
const emptyMessage = document.getElementById("emptyMessage");

let busy = false;

const money = Workspace.money;

function showMessage(text, type = "") {
  Workspace.status(message, text, type || "info");
}

const requestJSON = Workspace.api;

function setBusy(value) {
  busy = value;

  projectSelect.disabled = value;
  refreshButton.disabled = value;

  document.querySelectorAll(".accept-button")
    .forEach(function (button) {
      button.disabled = value;
    });
}

function clearSections() {
  projectSection.hidden = true;
  proposalSection.hidden = true;

  projectDetails.replaceChildren();
  proposalList.replaceChildren();
  emptyMessage.textContent = "";
}

async function loadPage(preferredID) {
  clearSections();

  const projectData = await requestJSON("/api/projects/mine");

  const projects = projectData.projects || [];

  projectSelect.replaceChildren();

  if (projects.length === 0) {
    projectSelect.add(
      new Option("No projects yet", "")
    );

    showMessage("You have not posted any projects yet.");
    return;
  }

  projects.forEach(function (project) {
    const option = new Option(
      "#" + project.projectID + " - " + project.title,
      String(project.projectID)
    );

    projectSelect.add(option);
  });

  if (
    preferredID &&
    projects.some(function (project) {
      return String(project.projectID) === String(preferredID);
    })
  ) {
    projectSelect.value = String(preferredID);
  }

  const selectedID = projectSelect.value;

  if (!selectedID) {
    showMessage("Please select a project.");
    return;
  }

  const data = await requestJSON(
    "/api/client-proposals/" + encodeURIComponent(selectedID)
  );

  const project = data.project;
  const proposals = data.proposals || [];

  if (!project) {
    throw new Error("Project details were not returned by the server.");
  }

  const heading = Workspace.element("div", null, "assignment-title");
  heading.append(Workspace.element("h3", project.title), Workspace.badge(project.projectStatus));
  projectDetails.append(heading, Workspace.dataPairs([
    ["Service", project.serviceName],
    ["Project budget", money(project.budget)],
    ["Deadline", Workspace.date(project.deadline)],
    ["Total proposals", proposals.length],
  ]));

  if (project.assignmentID) {
    const assigned = Workspace.element("div", null, "assigned");
    assigned.append(
      Workspace.element("h3", "Selected freelancer"),
      Workspace.dataPairs([
        ["Freelancer", project.assignedFreelancer],
        ["Agreed amount", money(project.agreedAmount)],
      ]),
    );
    const link = Workspace.element("a", "View assignment payments");
    link.href = "/payments.html?assignment=" + encodeURIComponent(project.assignmentID);
    assigned.append(link);
    projectDetails.append(assigned);
  }

  if (proposals.length === 0) {
    emptyMessage.textContent =
      "No proposals have been received for this project yet.";
  } else {
    emptyMessage.textContent =
      proposals.length + (proposals.length === 1 ? " proposal received" : " proposals received");
  }

  proposals.forEach(function (proposal) {
    const article = document.createElement("article");
    article.className = "proposal";

    const heading = Workspace.element("div", null, "assignment-title");
    heading.append(Workspace.element("h3", proposal.fullName), Workspace.badge(proposal.proposalStatus));
    article.append(heading);
    if (proposal.professionalTitle) article.append(Workspace.element("p", proposal.professionalTitle, "muted"));
    article.append(Workspace.dataPairs([
      ["Freelancer bid", money(proposal.bidAmount)],
      ["Estimated days", proposal.estimatedDays],
    ]));

    const coverHeading = document.createElement("h4");
    coverHeading.textContent = "Cover Letter";
    article.appendChild(coverHeading);

    const cover = document.createElement("p");
    cover.className = "cover-letter";
    cover.textContent = proposal.coverLetter || "No cover letter provided.";
    article.appendChild(cover);

    const canAccept =
      project.projectStatus === "Open" &&
      !project.assignmentID &&
      proposal.proposalStatus === "Pending" &&
      proposal.canBeSelected === true;

    if (canAccept) {
      const button = document.createElement("button");

      button.className = "accept-button";
      button.textContent = "Accept proposal";
      button.type = "button";

      button.addEventListener("click", function () {
        acceptProposal(project.projectID, proposal, button);
      });

      article.appendChild(button);
    } else if (proposal.proposalStatus === "Pending") {
      const note = document.createElement("p");
      note.className = "details";
      note.textContent =
        "This proposal is currently not eligible for selection.";

      article.appendChild(note);
    }

    proposalList.appendChild(article);
  });

  projectSection.hidden = false;
  proposalSection.hidden = false;
}

async function refreshPage(preferredID) {
  if (busy) return;

  setBusy(true);
  showMessage("Loading proposals…", "loading");

  try {
    await Workspace.withRefresh(refreshButton, () => loadPage(preferredID));

    if (projectSelect.value) {
      showMessage("");
    }
  } catch (error) {
    console.error("Review Proposals error:", error);
    showMessage(error.message, "error");
  } finally {
    setBusy(false);
  }
}

async function acceptProposal(projectID, proposal, button) {
  if (busy) return;

  busy = true;
  let selected = false;
  try {
    const confirmed = await Workspace.confirmAction(
      "Accept this proposal?",
      "Select " + proposal.fullName + " for an agreed amount of " + money(proposal.bidAmount) + ".",
      "Accept proposal"
    );
    if (!confirmed) return;

    setBusy(true);
    showMessage("Selecting freelancer…", "loading");
    const data = await requestJSON(
      "/api/client-proposals/" +
      encodeURIComponent(projectID) +
      "/" +
      encodeURIComponent(proposal.proposalID) +
      "/accept",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({})
      }
    );

    selected = true;
    try {
      await Workspace.withRefresh(refreshButton, () => loadPage(projectID));
    } catch {
      showMessage(data.message + " Refresh to see the updated project.", "success");
      return;
    }
    showMessage(
      data.message || "Freelancer selected successfully!",
      "success"
    );

  } catch (error) {
    console.error("Accept proposal error:", error);
    showMessage(error.message, "error");
  } finally {
    setBusy(false);
    if (selected) refreshButton.focus();
    else button.focus();
  }
}

projectSelect.addEventListener("change", function () {
  refreshPage(projectSelect.value);
});

refreshButton.addEventListener("click", function () {
  refreshPage(projectSelect.value);
});

refreshPage(new URLSearchParams(location.search).get("project"));
