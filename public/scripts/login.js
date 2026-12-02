const form = document.getElementById("loginForm");
const loginPanel = document.getElementById("loginPanel");
const loginButton = document.getElementById("loginButton");
const progress = document.getElementById("loginProgress");
const message = document.getElementById("message");

async function sessionDestination() {
  const response = await fetch("/api/auth/me", { cache: "no-store" });
  if (response.status === 401) return null;

  const data = await response.json().catch(() => null);
  if (!response.ok || !data?.user) {
    throw new Error(data?.message || "Unable to verify your session. Please try again.");
  }

  const destination = Workspace.home(data.user.userRole);
  if (!destination) {
    throw new Error("This account type does not have a workspace. Sign in with a supported account.");
  }
  return destination;
}

function showError(error) {
  const text = error instanceof TypeError
    ? "Unable to reach the server. Check your connection and try again."
    : error.message || "Unable to sign in. Please try again.";
  Workspace.status(message, text, "error");
}

function setSubmitting(pending) {
  loginButton.disabled = pending;
  if (pending) loginButton.setAttribute("aria-busy", "true");
  else loginButton.removeAttribute("aria-busy");
  loginButton.textContent = pending ? "Signing in…" : "Sign in";
  progress.textContent = pending ? "Signing in…" : "";
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (loginButton.disabled || loginPanel.hidden) return;

  setSubmitting(true);
  Workspace.status(message, "");

  try {
    await Workspace.api("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(Object.fromEntries(new FormData(form))),
      redirectOnUnauthorized: false,
    });

    const destination = await sessionDestination();
    if (!destination) throw new Error("Your session could not be confirmed. Please sign in again.");
    window.location.replace(destination);
  } catch (error) {
    setSubmitting(false);
    showError(error);
    if (document.activeElement === document.body) loginButton.focus({ preventScroll: true });
  }
});

async function checkSession() {
  try {
    const destination = await sessionDestination();
    if (destination) {
      window.location.replace(destination);
      return;
    }
    Workspace.status(message, "");
  } catch (error) {
    showError(error);
  }
  loginPanel.hidden = false;
}

checkSession();
