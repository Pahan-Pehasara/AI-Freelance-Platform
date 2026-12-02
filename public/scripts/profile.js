const form = document.getElementById("profileForm");
const formFields = document.getElementById("formFields");
const clientFields = document.getElementById("clientFields");
const freelancerFields = document.getElementById("freelancerFields");
const saveButton = document.getElementById("saveButton");
const message = document.getElementById("message");

let currentRole = "";

function showMessage(text, success = false) {
  message.textContent = text;
  message.dataset.state = success ? "success" : "error";
}

function valueOf(id) {
  return document.getElementById(id).value;
}

async function loadProfile() {
  try {
    const response = await fetch("/api/profile", {
      cache: "no-store",
    });

    if (response.status === 401) {
      window.location.replace("/login.html");
      return;
    }

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.message || "Unable to load your profile.");
    }

    const profile = data.profile;
    currentRole = profile.userRole;

    const commonFields = ["fullName", "email", "userRole", "phoneNumber"];

    for (const id of commonFields) {
      document.getElementById(id).value = profile[id] ?? "";
    }

    const isClient = currentRole === "Client";
    const isFreelancer = currentRole === "Freelancer";

    if (!isClient && !isFreelancer) {
      throw new Error(
        "This account type does not have an editable profile.",
      );
    }

    clientFields.hidden = !isClient;
    clientFields.disabled = !isClient;
    freelancerFields.hidden = !isFreelancer;
    freelancerFields.disabled = !isFreelancer;

    const roleFields = isClient
      ? ["companyName", "billingAddress"]
      : ["professionalTitle", "bio", "hourlyRate", "portfolioURL"];

    for (const id of roleFields) {
      document.getElementById(id).value = profile[id] ?? "";
    }

    formFields.disabled = false;
    showMessage("");
  } catch (error) {
    showMessage(error.message);
  }
}

form.addEventListener("submit", async function (event) {
  event.preventDefault();
  if (saveButton.disabled) return;

  const details = {
    fullName: valueOf("fullName"),
    phoneNumber: valueOf("phoneNumber"),
  };

  if (currentRole === "Client") {
    details.companyName = valueOf("companyName");
    details.billingAddress = valueOf("billingAddress");
  } else if (currentRole === "Freelancer") {
    details.professionalTitle = valueOf("professionalTitle");
    details.bio = valueOf("bio");
    details.hourlyRate = valueOf("hourlyRate");
    details.portfolioURL = valueOf("portfolioURL");
  } else {
    showMessage("Please reload the page.");
    return;
  }

  saveButton.disabled = true;
  saveButton.textContent = "Saving…";
  Workspace.status(message, "Saving profile…", "loading");

  try {
    const response = await fetch("/api/profile", {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(details),
    });

    if (response.status === 401) {
      window.location.replace("/login.html");
      return;
    }

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.message || "Unable to save your profile.");
    }

    showMessage(data.message, true);
  } catch (error) {
    showMessage(error.message);
  } finally {
    saveButton.disabled = false;
    saveButton.textContent = "Save changes";
  }
});

loadProfile();
