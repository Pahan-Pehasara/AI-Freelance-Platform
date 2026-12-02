const form = document.getElementById("proposalForm");
const formFields = document.getElementById("formFields");
const projectSelect = document.getElementById("projectID");
const projectDetails = document.getElementById("projectDetails");
const estimatedDays = document.getElementById("estimatedDays");
const submitButton = document.getElementById("submitButton");
const refreshButton = document.getElementById("refreshButton");
const message = document.getElementById("message");
const proposalSection = document.getElementById("proposalSection");
const proposalList = document.getElementById("proposalList");
const proposalMessage = document.getElementById("proposalMessage");

let projects = [];

const money = Workspace.money;

function showMessage(text, success = false) {
  message.textContent = text;
  message.dataset.state = success ? "success" : "error";
}

const requestJSON = Workspace.api;

function showSelectedProject() {
  const project = projects.find(function (item) {
    return item.projectID === Number(projectSelect.value);
  });

  if (!project) {
    projectDetails.hidden = true;
    projectDetails.textContent = "";
    submitButton.disabled = true;
    return;
  }

  projectDetails.replaceChildren(
    Workspace.element("h3", project.title),
    Workspace.dataPairs([
      ["Client", project.clientName],
      ["Service", project.serviceName],
      ["Project budget", money(project.budget)],
      ["Deadline", Workspace.date(project.deadline)],
      ["Required skills", project.skills || "Not specified"],
    ]),
    Workspace.element("p", project.description, "prose"),
  );

  projectDetails.hidden = false;
  estimatedDays.max = Math.min(3650, project.remainingDays);
  submitButton.disabled = Boolean(project.proposalID);
}

function addParagraph(parent, text, className = "") {
  const paragraph = document.createElement("p");
  paragraph.textContent = text;
  paragraph.className = className;
  parent.appendChild(paragraph);
}

async function loadData() {
  refreshButton.disabled = true;
  formFields.disabled = true;

  try {
    const [workData, proposalData] = await Workspace.withRefresh(refreshButton, () =>
      Promise.all([requestJSON("/api/work"), requestJSON("/api/work/proposals")])
    );

    const previousSelection = projectSelect.value;
    projects = workData.projects;

    projectSelect.replaceChildren(new Option("Select a project", ""));

    for (const project of projects) {
      const option = new Option(
        "#" + project.projectID + " — " + project.title,
        String(project.projectID),
      );

      if (project.proposalID) {
        option.textContent +=
          " — Already applied (" + project.proposalStatus + ")";
        option.disabled = true;
      }

      projectSelect.appendChild(option);
    }

    const previousProject = projects.find(function (project) {
      return (
        String(project.projectID) === previousSelection &&
        !project.proposalID
      );
    });

    if (previousProject) {
      projectSelect.value = previousSelection;
    }

    proposalList.replaceChildren();

    proposalMessage.textContent = proposalData.proposals.length
      ? ""
      : "You have not submitted any proposals yet.";

    for (const proposal of proposalData.proposals) {
      const article = document.createElement("article");
      article.className = "proposal";

      const heading = document.createElement("h3");
      heading.textContent = proposal.projectTitle;
      article.appendChild(heading);

      article.append(Workspace.dataPairs([
        ["Your bid", money(proposal.bidAmount)],
        ["Estimated days", proposal.estimatedDays],
        ["Proposal status", Workspace.badge(proposal.proposalStatus)],
        ["Project status", Workspace.badge(proposal.projectStatus)],
      ]));
      addParagraph(article, proposal.coverLetter, "cover-letter");

      proposalList.appendChild(article);
    }

    form.hidden = false;
    const wasHidden = proposalSection.hidden;
    proposalSection.hidden = false;
    if (wasHidden && location.hash === "#proposalSection") proposalSection.scrollIntoView();
    formFields.disabled = false;
    showSelectedProject();

    return projects.some(function (project) {
      return !project.proposalID;
    });
  } catch (error) {
    showMessage(error.message);
    return null;
  } finally {
    refreshButton.disabled = false;
  }
}

async function refreshData() {
  Workspace.status(message, "Loading available work…", "loading");

  const available = await loadData();

  if (available !== null) {
    Workspace.status(message, available ? "" : "No new projects are available. Check back for new listings.");
  }
}

projectSelect.addEventListener("change", showSelectedProject);
refreshButton.addEventListener("click", refreshData);

form.addEventListener("submit", async function (event) {
  event.preventDefault();
  if (formFields.disabled || submitButton.disabled) return;

  const projectID = Number(projectSelect.value);

  const project = projects.find(function (item) {
    return item.projectID === projectID;
  });

  if (!project || project.proposalID) {
    showMessage("Please select an available project.");
    return;
  }

  const details = {
    coverLetter: document.getElementById("coverLetter").value,
    bidAmount: document.getElementById("bidAmount").value,
    estimatedDays: Number(estimatedDays.value),
  };

  formFields.disabled = true;
  refreshButton.disabled = true;
  submitButton.textContent = "Submitting…";
  Workspace.status(message, "Submitting your proposal…", "loading");

  try {
    const data = await requestJSON(
      "/api/work/" + projectID + "/proposals",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(details),
      },
    );

    form.reset();

    const refreshed = await loadData();

    if (refreshed !== null) {
      showMessage(
        data.message + " Proposal ID: " + data.proposalID,
        true,
      );
    }
  } catch (error) {
    formFields.disabled = false;
    showMessage(error.message);
    showSelectedProject();
  } finally {
    refreshButton.disabled = false;
    submitButton.textContent = "Submit proposal";
  }
});

refreshData();
