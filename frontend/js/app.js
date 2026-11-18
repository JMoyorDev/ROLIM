import {
  addEquipment, bookEquipment, collectBooking, deleteCategory as deleteCategoryRequest,
  deleteEquipment as deleteEquipmentRequest, getBookings, getInventory, getSession, returnBooking
} from "./api.js";
import "./qr-generator.js";
import "./qr-scanner.js";

const ALL_EQUIPMENT = "All equipment";
const REFRESH_INTERVAL = 30000;
const DEFAULT_IMAGES_BY_NAME = new Map([
  ["ultrasonic distance sensor", "./ultrasonic%20distance%20sensor.jpg"],
  ["arduino uno", "./arduino%20uno.jpg"],
  ["servo motor", "./Servo%20Motor.jpg"],
  ["rechargeable battery pack", "./battery.jpg"]
]);
const DEFAULT_IMAGES_BY_CATEGORY = new Map([
  ["sensors", "./ultrasonic%20distance%20sensor.jpg"],
  ["microcontrollers", "./arduino%20uno.jpg"],
  ["actuators", "./Servo%20Motor.jpg"],
  ["power", "./battery.jpg"]
]);

let equipment = [];
let categories = [];
let studentFilter = ALL_EQUIPMENT;
let studentSort = "name";
let adminFilter = ALL_EQUIPMENT;
let bookingFilter = "needs-action";
let bookingRecords = [];
let equipmentSnapshot = null;
let bookingSnapshot = null;
let refreshTimer;
let qrGenerator = null;
let qrScanner = null;
let qrItemsSignature = "";

const escapeHtml = (value) => String(value ?? "").replace(/[&<>"']/g, (character) => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
})[character]);

function getId(item) {
  return item.qr_id ?? item.equipment_id ?? item.id ?? "";
}

function getEquipmentId(item) {
  return item.id ?? item.equipment_id ?? "";
}

function getName(item) {
  return item.name ?? item.equipment_name ?? "Unnamed equipment";
}

function getCategory(item) {
  const category = String(item.category ?? "");
  return categories.some((entry) => entry.name === category) ? category : "Other";
}

function getAvailable(item) {
  const value = item.available_qty ?? item.available_count ?? item.available ?? item.quantity ?? 0;
  const count = Number(value);
  return Number.isFinite(count) ? Math.max(0, count) : 0;
}

function getBookable(item) {
  const count = Number(item.bookable_qty ?? getAvailable(item));
  return Number.isFinite(count) ? Math.max(0, count) : 0;
}

function getImage(item) {
  const image = item.image_url ?? item.image_path ?? item.image ?? item.photo_url ?? item.photo ?? "";
  if (typeof image === "string" && image.trim()) {
    const value = image.trim();
    if (/^uploads\/[a-z0-9_-]+\.(?:png|jpe?g|webp)$/i.test(value)) return `../backend/${value}`;
    if (/^(https?:\/\/|\/|\.\/|\.\.\/)/i.test(value)) return value;
    if (/^data:image\/(?:png|jpeg|webp);base64,/i.test(value)) return value;
  }

  const name = String(getName(item)).trim().toLowerCase();
  const defaultByName = DEFAULT_IMAGES_BY_NAME.get(name);
  if (defaultByName) return defaultByName;
  const category = String(item.category ?? "").trim().toLowerCase();
  return DEFAULT_IMAGES_BY_CATEGORY.get(category) || "";
}

function getDescription(item) {
  return item.description ?? item.details ?? "Available to borrow from the robotics lab.";
}

function renderFilters(root, selected, onAttribute) {
  const filterCategories = [ALL_EQUIPMENT, ...categories.map((category) => category.name)];
  root.innerHTML = filterCategories.map((category) => `
    <button type="button" class="filter-button"
      data-filter="${escapeHtml(category)}" aria-pressed="${selected === category}">
      ${escapeHtml(category)}
    </button>`).join("");
  root.onclick = (event) => {
    const button = event.target.closest("[data-filter]");
    if (!button) return;
    onAttribute(button.dataset.filter);
  };
}

function filteredEquipment(selected, query) {
  const needle = query.trim().toLowerCase();
  return equipment.filter((item) => {
    const categoryMatches = selected === ALL_EQUIPMENT || getCategory(item) === selected;
    const text = `${getName(item)} ${getCategory(item)} ${getId(item)} ${item.location ?? ""}`.toLowerCase();
    return categoryMatches && (!needle || text.includes(needle));
  });
}

function imageMarkup(item) {
  const image = getImage(item);
  if (!image) {
    return `<span class="equipment-photo--empty" role="img" aria-label="No equipment photo">
      <svg aria-hidden="true" viewBox="0 0 40 40" width="34" height="34" fill="none" stroke="currentColor" stroke-width="1.4">
        <rect x="7" y="7" width="26" height="26"></rect><circle cx="16" cy="16" r="3"></circle><path d="m9 29 8-8 5 5 4-4 5 7"></path>
      </svg>
    </span>`;
  }
  return `<img src="${escapeHtml(image)}" alt="${escapeHtml(getName(item))}" loading="lazy"
    onerror="this.hidden=true;this.nextElementSibling.hidden=false">
    <span hidden class="equipment-photo--empty" role="img" aria-label="Photo unavailable">
      <svg aria-hidden="true" viewBox="0 0 40 40" width="34" height="34" fill="none" stroke="currentColor" stroke-width="1.4">
        <rect x="7" y="7" width="26" height="26"></rect><circle cx="16" cy="16" r="3"></circle><path d="m9 29 8-8 5 5 4-4 5 7"></path>
      </svg>
    </span>`;
}

function studentRow(item) {
  const bookable = getBookable(item);
  const inLab = getAvailable(item);
  const category = getCategory(item);
  return `<article class="equipment-row">
    <div class="equipment-row__identity">
      <div class="equipment-photo">${imageMarkup(item)}</div>
      <div class="equipment-row__copy">
        <p class="equipment-row__category">${escapeHtml(category)} · ${escapeHtml(getId(item))}</p>
        <h3>${escapeHtml(getName(item))}</h3>
        <p class="equipment-row__description">${escapeHtml(getDescription(item))}</p>
      </div>
    </div>
    <dl class="equipment-measures">
      <div><dt>Ready to book</dt><dd class="is-bookable">${bookable}</dd></div>
      <div><dt>In lab</dt><dd>${inLab}</dd></div>
    </dl>
    <span class="equipment-row__location">${escapeHtml(item.location || "Robotics lab")}</span>
    <div class="equipment-row__action">
      <button type="button" data-book="${escapeHtml(getEquipmentId(item))}" ${bookable < 1 ? "disabled" : ""} class="button ${bookable > 0 ? "button--stamp" : "button--secondary"}">Book</button>
    </div>
  </article>`;
}

function renderStudent() {
  const filterRoot = document.getElementById("student-filters");
  const grid = document.getElementById("student-equipment");
  const visible = filteredEquipment(studentFilter, document.getElementById("student-search").value);
  visible.sort((a, b) => {
    if (studentSort === "bookable") {
      return getBookable(b) - getBookable(a) || getName(a).localeCompare(getName(b));
    }
    return getName(a).localeCompare(getName(b));
  });
  renderFilters(filterRoot, studentFilter, (category) => {
    studentFilter = category;
    renderStudent();
  });
  grid.innerHTML = visible.map(studentRow).join("");
  document.getElementById("student-empty").hidden = visible.length !== 0;
  document.getElementById("student-item-count").textContent = equipment.length;
  const resultLabel = visible.length === equipment.length
    ? `${visible.length} equipment ${visible.length === 1 ? "type" : "types"}`
    : `Showing ${visible.length} of ${equipment.length} equipment types`;
  document.getElementById("student-results").textContent = resultLabel;
  grid.onclick = async (event) => {
    const button = event.target.closest("[data-book]");
    if (!button || button.disabled) return;
    const item = equipment.find((candidate) => String(getEquipmentId(candidate)) === button.dataset.book);
    if (!item) return;
    try {
      const session = await getSession();
      if (!session.authenticated || session.user.role !== "student") {
        toast("Sign in with a student account to book equipment.", true);
        window.location.assign("index.html");
        return;
      }
      document.getElementById("booking-equipment-id").value = getEquipmentId(item);
      document.getElementById("booking-item-name").textContent = `${getName(item)} · ${getId(item)}`;
      document.getElementById("booking-user").textContent = `Booking as ${session.user.full_name || session.user.student_name}`;
      document.getElementById("booking-modal").showModal();
    } catch (error) {
      toast(error.message, true);
    }
  };
}

function renderSummary() {
  const total = equipment.reduce((sum, item) => sum + getAvailable(item), 0);
  const summary = [{ category: "All categories", quantity: total }, ...categories.map((category) => ({
    category: category.name,
    quantity: equipment.filter((item) => getCategory(item) === category.name).reduce((sum, item) => sum + getAvailable(item), 0)
  }))];
  document.getElementById("admin-summary").innerHTML = `
    <div class="stock-register__total"><span>In lab</span><strong>${total}</strong><small>units</small></div>
    <dl class="stock-register__categories">
      ${summary.slice(1).map((entry) => `
        <div><dt>${escapeHtml(entry.category)}</dt><dd>${entry.quantity}</dd></div>`).join("")}
    </dl>`;
}

function inventoryRow(item) {
  const category = getCategory(item);
  const available = getAvailable(item);
  const firstUnit = Array.isArray(item.units) ? item.units[0] : null;
  const total = Array.isArray(item.units) ? item.units.length : 0;
  return `<article class="inventory-row">
    <div class="inventory-row__identity">
      <div class="equipment-photo">${imageMarkup(item)}</div>
      <div class="inventory-row__copy">
        <p class="inventory-row__category">${escapeHtml(category)}</p>
        <h3>${escapeHtml(getName(item))}</h3>
        <p class="inventory-row__code">${escapeHtml(getId(item))} · ${escapeHtml(item.location || "Location not recorded")}</p>
      </div>
    </div>
    <dl class="inventory-measure"><dt>In lab / total</dt><dd>${available}<span> / ${total} units</span></dd></dl>
    <div class="inventory-row__actions">
      ${firstUnit ? `<button type="button" data-qr-action="generate" data-qr-id="${escapeHtml(firstUnit.qr_id)}" class="button button--secondary">Item QR</button>` : ""}
      <button type="button" data-delete-equipment="${escapeHtml(getEquipmentId(item))}" class="button button--danger">Delete</button>
    </div>
  </article>`;
}

function formatBookingDate(value) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? String(value)
    : date.toLocaleString([], { dateStyle: "medium", timeStyle: "short" });
}

function renderBookings(bookings) {
  bookingRecords = bookings;
  const filters = [
    { value: "needs-action", label: "Needs action", matches: (booking) => booking.status === "Booked" || booking.status === "Collected" },
    { value: "Booked", label: "Awaiting pickup", matches: (booking) => booking.status === "Booked" },
    { value: "Collected", label: "Checked out", matches: (booking) => booking.status === "Collected" },
    { value: "Returned", label: "Returned", matches: (booking) => booking.status === "Returned" },
    { value: "all", label: "All bookings", matches: () => true }
  ];
  const filterRoot = document.getElementById("booking-filters");
  filterRoot.innerHTML = filters.map((filter) => {
    const count = bookingRecords.filter(filter.matches).length;
    const selected = bookingFilter === filter.value;
    return `<button type="button" data-booking-filter="${filter.value}" aria-pressed="${selected}" class="filter-button">${filter.label}<span class="filter-count">${count}</span></button>`;
  }).join("");
  const selectedFilter = filters.find((filter) => filter.value === bookingFilter) || filters[0];
  const visible = bookingRecords.filter(selectedFilter.matches);
  const rows = document.getElementById("booking-rows");
  document.getElementById("booking-heading").textContent = selectedFilter.label;
  rows.innerHTML = visible.map((booking) => {
    const statusClass = booking.status === "Booked"
      ? "state-tag--booked"
      : booking.status === "Collected"
        ? "state-tag--collected"
        : "state-tag--returned";
    const action = booking.status === "Booked"
      ? `<button type="button" data-collect-booking="${escapeHtml(booking.id)}" class="button button--stamp">Mark collected</button>`
      : booking.status === "Collected"
        ? `<button type="button" data-return-booking="${escapeHtml(booking.id)}" class="button button--secondary">Mark returned</button>`
        : "—";
    return `
    <tr id="booking-row-${escapeHtml(booking.id)}">
      <td><span class="booking-table__primary">${escapeHtml(booking.student_name || "Unknown student")}</span></td>
      <td><span class="booking-table__data">${escapeHtml(booking.student_id || "—")}</span><span class="booking-table__secondary">${escapeHtml(booking.department || "Department not recorded")}</span></td>
      <td><span class="booking-table__primary">${escapeHtml(booking.equipment_name)}</span><span class="booking-table__secondary">${escapeHtml(booking.category)}</span></td>
      <td>1</td>
      <td class="booking-table__data">${escapeHtml(booking.qr_id || "—")}</td>
      <td><span class="state-tag ${statusClass}">${escapeHtml(booking.status)}</span></td>
      <td><span class="booking-table__secondary">Booked ${escapeHtml(formatBookingDate(booking.booked_at))}</span><span class="booking-table__secondary">${booking.collected_at ? `Collected ${escapeHtml(formatBookingDate(booking.collected_at))}` : ""}</span><span class="booking-table__secondary">${booking.returned_at ? `Returned ${escapeHtml(formatBookingDate(booking.returned_at))}` : ""}</span></td>
      <td>${action}</td>
    </tr>`;
  }).join("");
  document.getElementById("booking-empty").hidden = visible.length !== 0;
  document.getElementById("booking-empty-title").textContent = bookingRecords.length === 0
    ? "No bookings yet"
    : bookingFilter === "needs-action"
      ? "No bookings need action"
      : `No ${selectedFilter.label.toLowerCase()} to show`;
  document.getElementById("booking-empty-description").textContent = bookingRecords.length === 0
    ? "New student requests will appear here."
    : bookingFilter === "needs-action"
      ? "All current bookings are up to date. Review returned history in All bookings."
      : "Choose another status filter to review the checkout queue.";
  document.getElementById("booking-status").textContent = `${visible.length} ${bookingFilter === "needs-action" ? "needing action" : selectedFilter.label.toLowerCase()} · ${bookingRecords.length} total`;
}

function syncQrGenerator() {
  const items = equipment.flatMap((item) => (Array.isArray(item.units) ? item.units : []).map((unit) => ({
    id: unit.qr_id,
    name: getName(item),
    category: getCategory(item)
  })));
  const signature = JSON.stringify({ items, categories });
  if (qrGenerator && signature === qrItemsSignature) return;
  if (!window.ROLIMQRGenerator) {
    toast("The QR generator could not be loaded.", true);
    return;
  }
  if (!qrGenerator) {
    qrGenerator = window.ROLIMQRGenerator.init({ items, categories });
  } else {
    qrGenerator.setItems(items);
    qrGenerator.setCategories(categories);
  }
  qrItemsSignature = signature;
}

function openQrScanner() {
  const modal = document.getElementById("qr-scan-modal");
  if (!modal.open) modal.showModal();
  if (qrScanner) return;
  if (!window.ROLIMQRScanner) {
    toast("The QR scanner could not be loaded.", true);
    return;
  }
  try {
    qrScanner = window.ROLIMQRScanner.init({
      endpoint: "../backend/api/return.php",
      onReturned: async () => {
        await Promise.all([loadEquipment({ silent: true }), loadBookings()]);
        toast("Item returned and inventory updated.");
      }
    });
  } catch (error) {
    toast(error.message, true);
  }
}

async function loadBookings() {
  const status = document.getElementById("booking-status");
  try {
    const bookings = await getBookings();
    const snapshot = JSON.stringify(bookings);
    if (snapshot !== bookingSnapshot || status.classList.contains("status-line--error")) {
      renderBookings(bookings);
      bookingSnapshot = snapshot;
    }
    status.className = "status-line";
  } catch (error) {
    console.error("Could not load admin bookings.", error);
    status.textContent = error.message;
    status.className = "status-line status-line--error";
  }
}

async function updateBookingStatus(bookingId, action) {
  const isCollecting = action === "collect";
  const confirmation = isCollecting
    ? "Confirm that the student has physically taken this item out of the lab?"
    : "Confirm that this item has physically been returned to the lab?";
  if (!window.confirm(confirmation)) return;
  try {
    if (isCollecting) {
      await collectBooking(bookingId);
      toast("Item marked collected; in-lab stock decreased.");
    } else {
      await returnBooking(bookingId);
      toast("Item marked returned; in-lab stock increased.");
    }
    await Promise.all([loadEquipment({ silent: true }), loadBookings()]);
    const updatedRow = document.getElementById(`booking-row-${bookingId}`);
    if (updatedRow) {
      updatedRow.classList.add("booking-row--updated");
      window.setTimeout(() => updatedRow.classList.remove("booking-row--updated"), 950);
    }
  } catch (error) {
    console.error(`Could not mark booking ${bookingId} as ${action === "collect" ? "collected" : "returned"}.`, error);
    toast(error.message, true);
  }
}

function renderAdmin() {
  const filterRoot = document.getElementById("admin-filters");
  const grid = document.getElementById("admin-equipment");
  if (adminFilter !== ALL_EQUIPMENT && !categories.some((category) => category.name === adminFilter)) {
    adminFilter = ALL_EQUIPMENT;
  }
  const categorySelect = document.querySelector('#equipment-form select[name="category"]');
  const selectedCategory = categorySelect.value;
  categorySelect.replaceChildren(...categories.map((category) => new Option(category.name, category.name)));
  if (categories.some((category) => category.name === selectedCategory)) {
    categorySelect.value = selectedCategory;
  } else if (categories.length > 0) {
    categorySelect.value = categories[0].name;
  }
  document.getElementById("open-add-equipment").disabled = categories.length === 0;
  document.getElementById("admin-category-list").innerHTML = categories.map((category) => {
    const itemCount = equipment.filter((item) => item.category === category.name).length;
    return `<div class="category-row">
      <span>${escapeHtml(category.name)} <span class="category-row__count">· ${itemCount} item${itemCount === 1 ? "" : "s"}</span></span>
      <button type="button" data-delete-category="${escapeHtml(category.name)}" ${itemCount > 0 ? "disabled title=\"Delete all equipment in this category first\"" : ""} class="button button--danger">Delete</button>
    </div>`;
  }).join("");
  const visible = filteredEquipment(adminFilter, document.getElementById("admin-search").value);
  renderFilters(filterRoot, adminFilter, (category) => {
    adminFilter = category;
    renderAdmin();
  });
  grid.innerHTML = visible.map(inventoryRow).join("");
  document.getElementById("admin-empty").hidden = visible.length !== 0;
  document.getElementById("admin-count").textContent = `${equipment.length} items`;
  renderSummary();
}

function setStatus(page, message, isError = false) {
  const status = document.getElementById(`${page}-status`);
  status.textContent = message;
  status.className = `status-line${isError ? " status-line--error" : ""}`;
}

function toast(message, isError = false) {
  const region = document.getElementById("toast-region");
  const element = document.createElement("div");
  element.className = `toast${isError ? " toast--error" : ""}`;
  element.textContent = message;
  region.append(element);
  window.setTimeout(() => element.remove(), 4500);
}

async function loadEquipment({ silent = false } = {}) {
  const page = document.body.dataset.page;
  if (!silent) setStatus(page, "Loading equipment…");
  try {
    const inventory = await getInventory();
    const snapshot = JSON.stringify(inventory);
    if (snapshot !== equipmentSnapshot) {
      equipment = inventory.equipment;
      categories = inventory.categories;
      if (page === "student") renderStudent();
      else {
        renderAdmin();
        syncQrGenerator();
      }
      equipmentSnapshot = snapshot;
    }
    setStatus(page, `Showing live inventory · Updated ${new Date().toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}`);
  } catch (error) {
    console.error("Could not load equipment from the ROLIM API.", error);
    setStatus(page, error.message, true);
  }
}

async function handleBooking(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const submit = form.querySelector('[type="submit"]');
  const data = new FormData(form);
  submit.disabled = true;
  try {
    await bookEquipment({
      equipment_id: data.get("equipment_id")
    });
    form.reset();
    document.getElementById("booking-modal").close();
    toast("Booking request sent to the lab team.");
    await loadEquipment({ silent: true });
  } catch (error) {
    console.error("Could not submit booking request.", error);
    toast(error.message, true);
  } finally {
    submit.disabled = false;
  }
}

async function handleAddEquipment(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const submit = form.querySelector('[type="submit"]');
  const photo = form.elements.image.files[0];
  if (photo && (!["image/png", "image/jpeg", "image/webp"].includes(photo.type) || photo.size > 5 * 1024 * 1024)) {
    toast("Choose a PNG, JPG, or WebP photo smaller than 5 MB.", true);
    return;
  }
  submit.disabled = true;
  const data = new FormData(form);
  try {
    await addEquipment(data);
    form.reset();
    document.getElementById("equipment-modal").close();
    toast("Equipment added to inventory.");
    adminFilter = ALL_EQUIPMENT;
    await loadEquipment({ silent: true });
  } catch (error) {
    console.error("Could not add equipment.", error);
    toast(error.message, true);
  } finally {
    submit.disabled = false;
  }
}

async function handleDeleteEquipment(equipmentId) {
  const item = equipment.find((candidate) => String(getEquipmentId(candidate)) === equipmentId);
  if (!item || !window.confirm(`Delete "${getName(item)}"? Its returned booking history will also be deleted. Equipment with items not yet returned cannot be deleted.`)) {
    return;
  }
  try {
    await deleteEquipmentRequest(equipmentId);
    toast("Equipment deleted.");
    await Promise.all([loadEquipment({ silent: true }), loadBookings()]);
  } catch (error) {
    console.error("Could not delete equipment.", error);
    toast(error.message, true);
  }
}

async function handleDeleteCategory(category) {
  if (!window.confirm(`Delete the "${category}" category? Only empty categories can be deleted.`)) {
    return;
  }
  try {
    await deleteCategoryRequest(category);
    toast("Category deleted.");
    await loadEquipment({ silent: true });
  } catch (error) {
    console.error("Could not delete category.", error);
    toast(error.message, true);
  }
}

function wireCommonInteractions() {
  document.querySelectorAll("[data-close-dialog]").forEach((button) => {
    button.addEventListener("click", () => button.closest("dialog").close());
  });
  document.querySelectorAll("dialog").forEach((dialog) => {
    dialog.addEventListener("click", (event) => {
      if (event.target === dialog) dialog.close();
    });
  });
  document.querySelectorAll("[data-current-year]").forEach((element) => {
    element.textContent = new Date().getFullYear();
  });
}

function wireAdminNavigation() {
  const header = document.querySelector(".site-header");
  const sections = [...document.querySelectorAll(".site-nav a[href^='#']")]
    .map((link) => ({ link, section: document.querySelector(link.getAttribute("href")) }))
    .filter((entry) => entry.section);
  if (!header || sections.length === 0) return;

  const updateCurrentSection = () => {
    const activationLine = header.getBoundingClientRect().bottom + 24;
    const activeSection = sections.reduce((active, entry) => (
      entry.section.getBoundingClientRect().top <= activationLine ? entry : active
    ), sections[0]);

    sections.forEach(({ link }) => {
      if (link === activeSection.link) link.setAttribute("aria-current", "location");
      else link.removeAttribute("aria-current");
    });
  };

  let updateScheduled = false;
  const scheduleUpdate = () => {
    if (updateScheduled) return;
    updateScheduled = true;
    window.requestAnimationFrame(() => {
      updateScheduled = false;
      updateCurrentSection();
    });
  };

  window.addEventListener("scroll", scheduleUpdate, { passive: true });
  window.addEventListener("resize", scheduleUpdate);
  updateCurrentSection();
}

function startStudentPage() {
  document.getElementById("student-search").addEventListener("input", renderStudent);
  document.getElementById("student-sort").addEventListener("change", (event) => {
    studentSort = event.currentTarget.value;
    renderStudent();
  });
  document.getElementById("booking-form").addEventListener("submit", handleBooking);
  renderStudent();
  loadEquipment();
  refreshTimer = window.setInterval(() => {
    if (!document.hidden) loadEquipment({ silent: true });
  }, REFRESH_INTERVAL);
}

function startAdminPage() {
  wireAdminNavigation();
  document.getElementById("admin-search").addEventListener("input", renderAdmin);
  document.getElementById("open-add-equipment").addEventListener("click", () => document.getElementById("equipment-modal").showModal());
  document.getElementById("equipment-form").addEventListener("submit", handleAddEquipment);
  document.getElementById("admin-equipment").addEventListener("click", (event) => {
    const deleteButton = event.target.closest("[data-delete-equipment]");
    if (deleteButton) {
      handleDeleteEquipment(deleteButton.dataset.deleteEquipment);
      return;
    }
    const button = event.target.closest('[data-qr-action="generate"]');
    if (button && qrGenerator) qrGenerator.open(button.dataset.qrId);
  });
  document.getElementById("admin-category-list").addEventListener("click", (event) => {
    const button = event.target.closest("[data-delete-category]");
    if (button && !button.disabled) handleDeleteCategory(button.dataset.deleteCategory);
  });
  document.getElementById("booking-rows").addEventListener("click", (event) => {
    const collectButton = event.target.closest("[data-collect-booking]");
    if (collectButton) {
      updateBookingStatus(collectButton.dataset.collectBooking, "collect");
      return;
    }
    const returnButton = event.target.closest("[data-return-booking]");
    if (returnButton) updateBookingStatus(returnButton.dataset.returnBooking, "return");
  });
  document.getElementById("booking-filters").addEventListener("click", (event) => {
    const button = event.target.closest("[data-booking-filter]");
    if (!button) return;
    bookingFilter = button.dataset.bookingFilter;
    renderBookings(bookingRecords);
  });
  document.querySelectorAll('[data-qr-action="scan"]').forEach((button) => {
    button.addEventListener("click", openQrScanner);
  });
  document.getElementById("qr-scan-modal").addEventListener("close", () => {
    if (qrScanner) {
      qrScanner.stop().catch((error) => toast(`Could not stop camera: ${error.message}`, true));
    }
  });
  renderAdmin();
  loadEquipment();
  loadBookings();
  refreshTimer = window.setInterval(() => {
    if (!document.hidden) {
      loadEquipment({ silent: true });
      loadBookings();
    }
  }, REFRESH_INTERVAL);
}

wireCommonInteractions();
if (document.body.dataset.page === "student") startStudentPage();
if (document.body.dataset.page === "admin") startAdminPage();
window.addEventListener("pagehide", () => window.clearInterval(refreshTimer));
