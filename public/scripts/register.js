const form = document.getElementById("registerForm");
const button = document.getElementById("submitButton");
const message = document.getElementById("message");

form.addEventListener("submit", async function (event) {
  event.preventDefault();
  if (button.disabled) return;

  if (new TextEncoder().encode(form.elements.password.value).length > 72) {
    Workspace.status(message, "Use a password of 72 UTF-8 bytes or fewer.", "error");
    form.elements.password.focus();
    return;
  }
  button.disabled = true;
  message.dataset.state = "loading";
  message.textContent = "Creating your account...";

  try {
    const details = Object.fromEntries(new FormData(form));

    const response = await fetch("/api/auth/register", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(details),
    });

    const data = await response.json();

    message.dataset.state = response.ok ? "success" : "error";
    message.textContent = data.message;

    if (response.ok) {
      form.reset();
    }
  } catch (error) {
    message.dataset.state = "error";
    message.textContent = "Unable to reach the server. Please try again.";
  } finally {
    button.disabled = false;
  }
});
