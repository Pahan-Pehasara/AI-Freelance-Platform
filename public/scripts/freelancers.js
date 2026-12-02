const filterForm = document.getElementById("filterForm");
const searchInput = document.getElementById("searchInput");
const skillFilter = document.getElementById("skillFilter");
const serviceFilter = document.getElementById("serviceFilter");
const clearFilters = document.getElementById("clearFilters");
const freelancerList = document.getElementById("freelancerList");
const resultCount = document.getElementById("resultCount");
const message = document.getElementById("message");

let latestRequest = 0;

const getJSON = Workspace.api;

const createElement = Workspace.element;

async function loadCatalog() {
  const catalog = await getJSON("/api/catalog");

  skillFilter.replaceChildren(
    new Option("All skills", "")
  );

  serviceFilter.replaceChildren(
    new Option("All services", "")
  );

  catalog.skills.forEach(function (skill) {
    skillFilter.add(
      new Option(skill.skillName, skill.skillID)
    );
  });

  catalog.services.forEach(function (service) {
    serviceFilter.add(
      new Option(service.serviceName, service.serviceID)
    );
  });
}

function renderFreelancers(freelancers) {
  freelancerList.replaceChildren();

  resultCount.classList.remove("feedback");
  resultCount.textContent =
    freelancers.length + (freelancers.length === 1 ? " freelancer found" : " freelancers found");

  if (freelancers.length === 0) {
    freelancerList.appendChild(
      createElement("p", "No freelancers match these filters. Try another search or clear your filters.", "empty-state")
    );
    return;
  }

  freelancers.forEach(function (freelancer) {
    const card = createElement("article", "", "freelancer-card");

    const header = createElement("div", "", "freelancer-header");

    const avatar = createElement("div", Workspace.initials(freelancer.fullName), "avatar");
    avatar.setAttribute("aria-hidden", "true");

    const details = document.createElement("div");

    details.appendChild(
      createElement("h2", freelancer.fullName)
    );

    details.appendChild(
      createElement(
        "div",
        freelancer.professionalTitle || "Freelancer",
        "muted"
      )
    );

    header.append(avatar, details);
    card.appendChild(header);

    card.appendChild(
      createElement(
        "p",
        freelancer.bio || "No professional bio provided.",
        "muted"
      )
    );

    const hourlyRate = freelancer.hourlyRate === null
      ? "Hourly rate: Not specified"
      : "Hourly rate: " +
        Workspace.money(freelancer.hourlyRate);

    card.appendChild(
      createElement("p", hourlyRate, "price")
    );

    const actions = createElement("div", null, "actions");
    const ratings = createElement("a", "View ratings", "button secondary-button");
    ratings.href = "/reviews.html?freelancer=" + encodeURIComponent(freelancer.freelancerID) + "#freelancer-ratings";
    actions.append(ratings);

    if (freelancer.portfolioURL) {
      try {
        const url = new URL(freelancer.portfolioURL);

        if (url.protocol === "http:" ||
          url.protocol === "https:") {

          const link = createElement(
            "a",
            "View portfolio (new tab)",
            "button secondary-button"
          );

          link.href = url.href;
          link.target = "_blank";
          link.rel = "noopener noreferrer";

          actions.append(link);
        }
      } catch (error) {
        console.error("Invalid portfolio URL.");
      }
    }

    card.append(actions);

    card.appendChild(
      createElement("h3", "Skills")
    );

    if (freelancer.skills.length === 0) {
      card.appendChild(
        createElement("p", "No skills added.", "muted")
      );
    } else {
      freelancer.skills.forEach(function (skill) {
        card.appendChild(
          createElement(
            "span",
            skill.skillName + " - " + skill.skillLevel,
            "skill-badge"
          )
        );
      });
    }

    card.appendChild(
      createElement("h3", "Offered AI Services")
    );

    if (freelancer.services.length === 0) {
      card.appendChild(
        createElement("p", "No services offered.", "muted")
      );
    } else {
      freelancer.services.forEach(function (service) {
        const item = createElement(
          "div",
          "",
          "service-item"
        );

        item.appendChild(
          createElement("h4", service.serviceName)
        );

        item.appendChild(
          createElement(
            "p",
            service.serviceDescription ||
              "No description provided.",
            "muted"
          )
        );

        item.appendChild(
          createElement(
            "p",
            "Starting price: " +
              Workspace.money(service.startingPrice),
            "price"
          )
        );

        card.appendChild(item);
      });
    }

    freelancerList.appendChild(card);
  });
}

async function loadFreelancers() {
  const requestID = ++latestRequest;

  message.textContent = "";
  Workspace.status(resultCount, "Loading freelancers…", "loading");
  freelancerList.replaceChildren();

  const params = new URLSearchParams();

  if (searchInput.value.trim()) {
    params.set("search", searchInput.value.trim());
  }

  if (skillFilter.value) {
    params.set("skillID", skillFilter.value);
  }

  if (serviceFilter.value) {
    params.set("serviceID", serviceFilter.value);
  }

  try {
    const freelancers = await getJSON(
      "/api/freelancer-directory?" + params.toString()
    );

    if (requestID !== latestRequest) {
      return;
    }

    renderFreelancers(freelancers);
  } catch (error) {
    if (requestID !== latestRequest) {
      return;
    }

    resultCount.textContent = "";
    Workspace.status(message, error.message, "error");
  }
}

filterForm.addEventListener("submit", function (event) {
  event.preventDefault();
  loadFreelancers();
});

clearFilters.addEventListener("click", function () {
  filterForm.reset();
  loadFreelancers();
});

async function initializePage() {
  try {
    await loadCatalog();
    await loadFreelancers();
  } catch (error) {
    Workspace.status(message, error.message, "error");
  }
}

initializePage();
