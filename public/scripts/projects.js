const form = document.getElementById("projectForm");
const formFields = document.getElementById("formFields");
const serviceSelect = document.getElementById("serviceID");
const skillOptions = document.getElementById("skillOptions");
const postButton = document.getElementById("postButton");
const message = document.getElementById("message");
const projectSection = document.getElementById("projectSection");
const projectList = document.getElementById("projectList");
const listMessage = document.getElementById("listMessage");
const refreshButton = document.getElementById("refreshButton");

function showMessage(text, success = false) {
  message.textContent = text;
  message.dataset.state = success ? "success" : "error";
}

const requestJSON = Workspace.api;

async function loadProjects() {
  if (refreshButton.disabled) return;
  refreshButton.disabled = true;
  Workspace.status(listMessage, "Loading projects…", "loading");
  projectList.replaceChildren();

  try {
    const data = await Workspace.withRefresh(refreshButton, () => requestJSON("/api/projects/mine"));

    if (!data.projects.length) {
      Workspace.status(listMessage, "No projects yet. Post a brief to start receiving proposals.");
      return;
    }

    listMessage.textContent = "";

    for (const project of data.projects) {
      const article = Workspace.element("article", null, "project");
      const heading = Workspace.element("div", null, "assignment-title");
      heading.append(Workspace.element("h3", project.title), Workspace.badge(project.projectStatus));
      article.append(heading, Workspace.dataPairs([
        ["Service", project.serviceName],
        ["Project budget", Workspace.money(project.budget)],
        ["Deadline", Workspace.date(project.deadline)],
        ["Project ID", project.projectID],
      ]));
      const link = Workspace.element("a", "Review proposals");
      link.href = "/client-proposals.html?project=" + encodeURIComponent(project.projectID);
      article.append(link);
      projectList.append(article);
    }
  } catch (error) {
    Workspace.status(listMessage, error.message, "error");
  } finally {
    refreshButton.disabled = false;
  }
}

async function initialise() {
  try {
    const user = await Workspace.account;

    if (user.userRole !== "Client") {
      showMessage(
        "Please log in with a Client account to post projects.",
      );
      return;
    }

    projectSection.hidden = false;
    const [catalog] = await Promise.all([requestJSON("/api/catalog"), loadProjects()]);

    if (!catalog.services.length || !catalog.skills.length) {
      throw new Error(
        "Services and skills must be available before posting.",
      );
    }

    for (const service of catalog.services) {
      const option = document.createElement("option");
      option.value = service.serviceID;
      option.textContent = service.serviceName;
      serviceSelect.appendChild(option);
    }

    for (const skill of catalog.skills) {
      const label = document.createElement("label");
      label.className = "skill-option";

      const checkbox = document.createElement("input");
      checkbox.type = "checkbox";
      checkbox.name = "skill";
      checkbox.value = skill.skillID;

      const text = document.createElement("span");
      text.textContent = skill.skillName;

      label.append(checkbox, text);
      skillOptions.appendChild(label);
    }

    form.hidden = false;
    formFields.disabled = false;
    showMessage("");
  } catch (error) {
    showMessage(error.message);
  }
}

form.addEventListener("submit", async function (event) {
  event.preventDefault();
  if (formFields.disabled) return;

  const skillIDs = Array.from(
    skillOptions.querySelectorAll("input:checked"),
  ).map(function (checkbox) {
    return Number(checkbox.value);
  });

  if (skillIDs.length < 1 || skillIDs.length > 20) {
    showMessage("Please select 1 to 20 skills.");
    skillOptions.querySelector("input")?.focus();
    return;
  }

  const details = {
    title: document.getElementById("title").value,
    description: document.getElementById("description").value,
    serviceID: Number(serviceSelect.value),
    budget: document.getElementById("budget").value,
    deadline: document.getElementById("deadline").value,
    skillIDs: skillIDs,
  };

  formFields.disabled = true;
  postButton.textContent = "Posting…";
  Workspace.status(message, "Posting your project…", "loading");

  try {
    const data = await requestJSON("/api/projects", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(details),
    });

    form.reset();

    showMessage(data.message + " Project ID: " + data.projectID, true);

    await loadProjects();
  } catch (error) {
    showMessage(error.message);
  } finally {
    formFields.disabled = false;
    postButton.textContent = "Post project";
  }
});

refreshButton.addEventListener("click", loadProjects);

initialise();
