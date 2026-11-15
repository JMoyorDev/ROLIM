import { createInitialAdmin, getSession, getSetupStatus, login, logout } from "./api.js";

function showMessage(element, message, isError = false) {
  element.textContent = message;
  element.className = `mt-4 rounded-md px-3 py-3 text-sm ${isError ? "bg-red-50 text-red-800" : "bg-emerald-50 text-emerald-900"}`;
  element.hidden = false;
}

function hideMessage(element) {
  element.hidden = true;
  element.textContent = "";
}

function dashboardFor(role) {
  return role === "admin" ? "admin.html" : "index.html";
}

async function initializeLogin() {
  const form = document.getElementById("login-form");
  const message = document.getElementById("login-message");
  const setupLink = document.getElementById("setup-link");
  const submit = form.querySelector('[type="submit"]');

  try {
    const [session, setup] = await Promise.all([getSession(), getSetupStatus()]);
    if (session.authenticated) {
      window.location.replace(dashboardFor(session.user.role));
      return;
    }
    setupLink.hidden = !setup.setup_available;
  } catch (error) {
    showMessage(message, error.message, true);
  }

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    hideMessage(message);
    submit.disabled = true;
    submit.textContent = "Signing in…";

    try {
      const result = await login({
        identifier: form.elements.identifier.value.trim(),
        password: form.elements.password.value
      });
      showMessage(message, result.message || "Signed in successfully.");
      window.location.assign(dashboardFor(result.user.role));
    } catch (error) {
      showMessage(message, error.message, true);
    } finally {
      submit.disabled = false;
      submit.textContent = "Sign in";
    }
  });
}

async function initializeSetup() {
  const form = document.getElementById("setup-form");
  const message = document.getElementById("setup-message");
  const submit = form.querySelector('[type="submit"]');

  try {
    const status = await getSetupStatus();
    if (!status.setup_available) {
      form.hidden = true;
      showMessage(message, "Initial setup is already complete. Sign in with your account.");
      return;
    }
  } catch (error) {
    form.hidden = true;
    showMessage(message, error.message, true);
    return;
  }

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    hideMessage(message);
    submit.disabled = true;
    submit.textContent = "Creating account…";

    try {
      const data = new FormData(form);
      const result = await createInitialAdmin({
        full_name: String(data.get("full_name")).trim(),
        username: String(data.get("username")).trim(),
        email: String(data.get("email")).trim(),
        password: String(data.get("password"))
      });
      showMessage(message, result.message);
      form.reset();
      window.setTimeout(() => window.location.assign("login.html"), 1200);
    } catch (error) {
      showMessage(message, error.message, true);
    } finally {
      submit.disabled = false;
      submit.textContent = "Create administrator";
    }
  });
}

async function initializeAdminSession() {
  const name = document.getElementById("authenticated-user");
  const button = document.getElementById("logout-button");
  if (!name || !button) return;

  try {
    const session = await getSession();
    if (!session.authenticated || session.user.role !== "admin") {
      window.location.replace(session.authenticated ? "index.html" : "login.html");
      return;
    }
    name.textContent = session.user.full_name;
  } catch (error) {
    console.error("Could not verify the ROLIM session.", error);
    window.location.replace("login.html");
  }

  button.addEventListener("click", async () => {
    button.disabled = true;
    try {
      await logout();
      window.location.replace("login.html");
    } catch (error) {
      console.error("Could not sign out of ROLIM.", error);
      button.disabled = false;
      window.alert(error.message);
    }
  });
}

if (document.body.dataset.page === "login") initializeLogin();
if (document.body.dataset.page === "setup") initializeSetup();
if (document.body.dataset.page === "admin") initializeAdminSession();
