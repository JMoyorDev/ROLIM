const EQUIPMENT_ENDPOINT = "../backend/api/equipment.php";
const BOOKING_ENDPOINT = "../backend/api/book.php";
const BOOKINGS_ENDPOINT = "../backend/api/bookings.php";
const CHECKOUT_ENDPOINT = "../backend/api/checkout.php";
const RETURN_ENDPOINT = "../backend/api/return.php";
const LOGIN_ENDPOINT = "../backend/api/login.php";
const SESSION_ENDPOINT = "../backend/api/session.php";
const LOGOUT_ENDPOINT = "../backend/api/logout.php";
const REGISTER_ENDPOINT = "../backend/api/register.php";
const SETUP_ENDPOINT = "../backend/api/setup.php";

let csrfToken = null;
let sessionRequest = null;

async function requestJson(url, options = {}) {
  const method = (options.method || "GET").toUpperCase();
  if (url !== SESSION_ENDPOINT && !csrfToken) {
    await getSession();
  }

  const headers = {
    Accept: "application/json",
    ...options.headers
  };
  if (method !== "GET") {
    if (!csrfToken) {
      throw new Error("Could not establish a secure session. Reload the page and try again.");
    }
    headers["X-CSRF-Token"] = csrfToken;
  }

  let response;
  try {
    response = await fetch(url, {
      ...options,
      method,
      credentials: "same-origin",
      headers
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
  if (url === SESSION_ENDPOINT && result && typeof result.csrf_token === "string") {
    csrfToken = result.csrf_token;
  }
  return result;
}

export async function getEquipment() {
  return (await getInventory()).equipment;
}

export async function getInventory() {
  const result = await requestJson(EQUIPMENT_ENDPOINT);
  if (
    !result
    || !Array.isArray(result.equipment)
    || !Array.isArray(result.categories)
    || result.categories.some((category) => (
      !category || typeof category.name !== "string" || typeof category.prefix !== "string"
    ))
  ) {
    throw new Error("The equipment API response must contain equipment and categories arrays.");
  }
  return { equipment: result.equipment, categories: result.categories };
}

export async function addEquipment(formData) {
  return requestJson(EQUIPMENT_ENDPOINT, {
    method: "POST",
    body: formData
  });
}

export async function deleteEquipment(equipment_id) {
  return requestJson(EQUIPMENT_ENDPOINT, {
    method: "DELETE",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ equipment_id })
  });
}

export async function deleteCategory(category) {
  return requestJson(EQUIPMENT_ENDPOINT, {
    method: "DELETE",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ category })
  });
}

export async function bookEquipment({ equipment_id }) {
  return requestJson(BOOKING_ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ equipment_id })
  });
}

export async function getBookings() {
  const result = await requestJson(BOOKINGS_ENDPOINT);
  if (!result || !Array.isArray(result.bookings)) {
    throw new Error("The bookings API response must contain a bookings array.");
  }
  return result.bookings;
}

export async function collectBooking(booking_id) {
  return requestJson(CHECKOUT_ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ booking_id })
  });
}

export async function returnBooking(booking_id) {
  return requestJson(RETURN_ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ booking_id })
  });
}

export async function getSession() {
  if (!sessionRequest) {
    sessionRequest = requestJson(SESSION_ENDPOINT).finally(() => {
      sessionRequest = null;
    });
  }
  return sessionRequest;
}

export async function login({ identifier, password }) {
  return requestJson(LOGIN_ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ identifier, password })
  });
}

export async function registerStudent({ email, password, student_name, student_id, department }) {
  return requestJson(REGISTER_ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password, student_name, student_id, department })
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
