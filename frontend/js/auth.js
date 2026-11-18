import { createInitialAdmin, getSession, getSetupStatus, login, logout, registerStudent } from "./api.js";

function showMessage(element, message, isError = false) {
  element.textContent = message;
  element.className = `form-message${isError ? " form-message--error" : " form-message--success"}`;
  element.hidden = false;
}

function hideMessage(element) {
  element.hidden = true;
  element.textContent = "";
}

function dashboardFor(role) {
  return role === "admin" ? "admin.html" : "equipment.html";
}

async function initializeLogin() {
  const form = document.getElementById("login-form");
  const message = document.getElementById("login-message");
  const setupLink = document.getElementById("setup-link");
  const accountHelp = document.getElementById("account-help");
  const registerForm = document.getElementById("register-form");
  const registerToggle = document.getElementById("register-toggle");
  const loginToggle = document.getElementById("login-toggle");
  const submit = form.querySelector('[type="submit"]');
  let setupAvailable = false;

  try {
    const session = await getSession();
    const setup = await getSetupStatus();
    setupAvailable = setup.setup_available === true;
    if (session.authenticated) {
      showMessage(message, `You are already signed in as a ${session.user.role}. Sign in below to switch accounts.`);
    }
    setupLink.hidden = !setupAvailable;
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

  registerToggle.addEventListener("click", () => {
    form.hidden = true;
    registerForm.hidden = false;
    setupLink.hidden = true;
    accountHelp.hidden = true;
    registerForm.querySelector("#register-heading").focus();
  });
  loginToggle.addEventListener("click", () => {
    registerForm.hidden = true;
    form.hidden = false;
    setupLink.hidden = !setupAvailable;
    accountHelp.hidden = false;
    form.querySelector("#login-heading").focus();
  });
  registerForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const registerSubmit = registerForm.querySelector('[type="submit"]');
    hideMessage(document.getElementById("register-message"));
    registerSubmit.disabled = true;
    registerSubmit.textContent = "Creating account…";

    try {
      const result = await registerStudent({
        email: registerForm.elements.email.value.trim(),
        password: registerForm.elements.password.value,
        student_name: registerForm.elements.student_name.value.trim(),
        student_id: registerForm.elements.student_id.value.trim(),
        department: registerForm.elements.department.value.trim()
      });
      showMessage(document.getElementById("register-message"), result.message || "Account created.");
      window.location.assign("equipment.html");
    } catch (error) {
      showMessage(document.getElementById("register-message"), error.message, true);
    } finally {
      registerSubmit.disabled = false;
      registerSubmit.textContent = "Create student account";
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
      window.setTimeout(() => window.location.assign("index.html"), 1200);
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
      window.location.replace(session.authenticated ? "equipment.html" : "index.html");
      return;
    }
    name.textContent = session.user.full_name;
  } catch (error) {
    console.error("Could not verify the ROLIM session.", error);
    window.location.replace("index.html");
  }

  button.addEventListener("click", async () => {
    button.disabled = true;
    try {
      await logout();
      window.location.replace("index.html");
    } catch (error) {
      console.error("Could not sign out of ROLIM.", error);
      button.disabled = false;
      window.alert(error.message);
    }
  });
}

async function initializeStudentSession() {
  const profileName = document.getElementById("student-profile-name");
  const profileDetails = document.getElementById("student-profile-details");
  const loginLink = document.getElementById("student-login-link");
  const logoutButton = document.getElementById("student-logout-button");
  if (!profileName || !profileDetails || !loginLink || !logoutButton) return;

  try {
    const session = await getSession();
    if (session.authenticated && session.user.role === "admin") {
      window.location.replace("admin.html");
      return;
    }
    if (!session.authenticated) {
      window.location.replace("index.html");
      return;
    }
    profileName.textContent = session.user.full_name || session.user.student_name;
    profileDetails.textContent = [session.user.department, session.user.student_id]
      .filter(Boolean)
      .join(" · ");
    loginLink.hidden = true;
    logoutButton.hidden = false;
  } catch (error) {
    console.error("Could not verify the ROLIM student session.", error);
    window.location.replace("index.html");
  }

  logoutButton.addEventListener("click", async () => {
    logoutButton.disabled = true;
    try {
      await logout();
      window.location.reload();
    } catch (error) {
      console.error("Could not sign out of ROLIM.", error);
      logoutButton.disabled = false;
      window.alert(error.message);
    }
  });
}

if (document.body.dataset.page === "login") initializeLogin();
if (document.body.dataset.page === "setup") initializeSetup();
if (document.body.dataset.page === "admin") initializeAdminSession();
if (document.body.dataset.page === "student") initializeStudentSession();
