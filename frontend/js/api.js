const EQUIPMENT_ENDPOINT = "../backend/api/equipment.php";
const BOOKING_ENDPOINT = "../backend/api/book.php";
const LOGIN_ENDPOINT = "../backend/api/login.php";
const SESSION_ENDPOINT = "../backend/api/session.php";
const LOGOUT_ENDPOINT = "../backend/api/logout.php";
const SETUP_ENDPOINT = "../backend/api/setup.php";

async function requestJson(url, options = {}) {
  let response;
  try {
    response = await fetch(url, {
      ...options,
      headers: {
        Accept: "application/json",
        ...options.headers
      }
    });
  } catch (error) {
    throw new Error(`Could not connect to the ROLIM API at ${url}. Check that Apache/backend is running.`);
  }

  const responseText = await response.text();
  let result = null;
  if (!response.ok) {
    try {
      result = JSON.parse(responseText);
    } catch (error) {
      result = null;
    }
    const message = result && (result.message || result.error);
    throw new Error(message || `The API request failed with HTTP ${response.status}.`);
  }
  if (responseText) {
    try {
      result = JSON.parse(responseText);
    } catch (error) {
      throw new Error(`The API at ${url} returned an invalid JSON response.`);
    }
  }

  if (result && result.success === false) {
    throw new Error(result.message || result.error || "The API could not complete the request.");
  }
  return result;
}

export async function getEquipment() {
  const result = await requestJson(EQUIPMENT_ENDPOINT);
  const list = Array.isArray(result) ? result : result && (
    Array.isArray(result.equipment) ? result.equipment :
    Array.isArray(result.data) ? result.data :
    result.data && Array.isArray(result.data.equipment) ? result.data.equipment : null
  );
  if (!list) {
    throw new Error("The equipment API response must contain an equipment array.");
  }
  return list;
}

export async function addEquipment(formData) {
  return requestJson(EQUIPMENT_ENDPOINT, {
    method: "POST",
    body: formData
  });
}

export async function bookEquipment({ equipment_id, student_name, student_id }) {
  return requestJson(BOOKING_ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ equipment_id, student_name, student_id })
  });
}

export async function getSession() {
  return requestJson(SESSION_ENDPOINT);
}

export async function login({ identifier, password }) {
  return requestJson(LOGIN_ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ identifier, password })
  });
}

export async function logout() {
  return requestJson(LOGOUT_ENDPOINT, { method: "POST" });
}

export async function getSetupStatus() {
  return requestJson(SETUP_ENDPOINT);
}

export async function createInitialAdmin({ full_name, username, email, password }) {
  return requestJson(SETUP_ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ full_name, username, email, password })
  });
}
