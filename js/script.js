const prefersReducedMotion = window.matchMedia(
  "(prefers-reduced-motion: reduce)",
).matches;

const BOOKING_KEY = "pathToSuccess-booking";

// Saving to localStorage

function readStorage(key, fallback) {
  try {
    const value = localStorage.getItem(key);
    return value === null ? fallback : JSON.parse(value);
  } catch (error) {
    return fallback;
  }
}

function writeStorage(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (error) {}
}

function removeStorage(key) {
  try {
    localStorage.removeItem(key);
  } catch (error) {}
}

// Makes text safe to put inside the HTML stops visitors typing from becoming code

function escapeHTML(text) {
  return String(text)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/* The Toast Message */

const toast = document.createElement("p");
toast.className = "toast";
toast.setAttribute("role", "status");
document.body.append(toast);

let toastTimeout;

function showToast(message) {
  const host = document.querySelector("dialog[open]") || document.body;
  if (toast.parentElement !== host) {
    host.append(toast);
  }

  toast.textContent = message;
  toast.classList.add("is-visible");
  clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => {
    toast.classList.remove("is-visible");
  }, 3000);
}

/* Mobile Menu */

const nav = document.querySelector("nav");
const navHeading = nav ? nav.querySelector("h2") : null;
const navList = nav ? nav.querySelector("ul") : null;

if (nav && navHeading && navList) {
  navList.id = "nav-links";

  // The button goes inside the heading, so it's still a heading for screen readers.
  const menuButton = document.createElement("button");
  menuButton.type = "button";
  menuButton.className = "menu-toggle";
  menuButton.setAttribute("aria-expanded", "false");
  menuButton.setAttribute("aria-controls", "nav-links");
  menuButton.textContent = navHeading.textContent;
  navHeading.replaceChildren(menuButton);

  function setMenu(isOpen) {
    nav.classList.toggle("is-open", isOpen);
    menuButton.setAttribute("aria-expanded", String(isOpen));
  }

  menuButton.addEventListener("click", () => {
    setMenu(!nav.classList.contains("is-open"));
  });

  // Close after choosing a link, clicking somewhere else, or pressing Escape.
  navList.addEventListener("click", (event) => {
    if (event.target.closest("a")) setMenu(false);
  });

  document.addEventListener("click", (event) => {
    if (!nav.contains(event.target)) setMenu(false);
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && nav.classList.contains("is-open")) {
      setMenu(false);
      menuButton.focus();
    }
  });

  // The full menu shows at 950px and up, so reset the toggle there.
  window
    .matchMedia("(min-width: 950px)")
    .addEventListener("change", (event) => {
      if (event.matches) setMenu(false);
    });
}

// Reading services and prices from the page

const categories = [...document.querySelectorAll("#services > section")].map(
  (section) => ({
    name: section.querySelector("h3").textContent.trim(),
    services: [...section.querySelectorAll(".service")].map((card) => ({
      name: card.querySelector("h4").textContent.trim(),
      description: card
        .querySelector("p")
        .textContent.trim()
        .replace(/\s+/g, " "),
      card,
    })),
  }),
);

const prices = {};
document.querySelectorAll("#pricing .price").forEach((section) => {
  const category = section.querySelector("h3").textContent.trim();
  prices[category] = [...section.querySelectorAll("tr")]
    .filter((row) => row.querySelector("td"))
    .map((row) => ({
      option: row.cells[0].textContent.trim(),
      cost: Number(row.cells[1].textContent.replace(/[^0-9]/g, "")),
    }));
});

function findService(name) {
  for (const category of categories) {
    const service = category.services.find((item) => item.name === name);
    if (service) return { ...service, category: category.name };
  }
  return null;
}

// Pop-Up Window

const modals = [];

function createModal(titleId) {
  const dialog = document.createElement("dialog");
  dialog.className = "modal";
  dialog.setAttribute("aria-labelledby", titleId);
  dialog.innerHTML = `
    <div class="modal-header">
      <div>
        <p class="modal-step"></p>
        <h2 class="modal-title" id="${titleId}" tabindex="-1"></h2>
      </div>
      <button type="button" class="modal-close" aria-label="Close">&times;</button>
    </div>
    <div class="modal-progress" aria-hidden="true"><span></span></div>
    <form class="modal-form" novalidate>
      <div class="modal-body"></div>
      <div class="modal-footer"></div>
    </form>
  `;
  document.body.append(dialog);

  const modal = {
    dialog,
    step: dialog.querySelector(".modal-step"),
    title: dialog.querySelector(".modal-title"),
    progress: dialog.querySelector(".modal-progress span"),
    form: dialog.querySelector(".modal-form"),
    body: dialog.querySelector(".modal-body"),
    footer: dialog.querySelector(".modal-footer"),
    opener: null,
  };
  modals.push(modal);

  dialog.querySelector(".modal-close").addEventListener("click", () => {
    dialog.close();
  });

  // Unlock the page and return focus when the last pop-up closes.
  dialog.addEventListener("close", () => {
    if (document.querySelector("dialog[open]")) return;
    document.documentElement.classList.remove("modal-open");
    if (modal.opener && document.contains(modal.opener)) {
      modal.opener.focus();
    }
  });

  return modal;
}

function openModal(modal) {
  // If this opens from inside another pop-up, return focus to whatever opened that one.
  const active = document.activeElement;
  const parentDialog = active ? active.closest("dialog") : null;
  const parentModal = modals.find((item) => item.dialog === parentDialog);
  modal.opener = parentModal ? parentModal.opener : active;

  document.documentElement.classList.add("modal-open");
  if (!modal.dialog.open) modal.dialog.showModal();
}

// Fills in a step: label, title, progress bar, body, and footer buttons.
function renderModal(modal, { stepText, title, progress, body, buttons }) {
  modal.step.textContent = stepText;
  modal.title.textContent = title;
  modal.progress.style.width = `${progress * 100}%`;
  modal.body.innerHTML = body;
  modal.footer.innerHTML = buttons;

  // Replay the slide-in animation.
  modal.body.classList.remove("is-entering");
  void modal.body.offsetWidth;
  modal.body.classList.add("is-entering");

  // Moving focus to the title makes screen readers read the new step.
  modal.title.focus({ preventScroll: true });
}

function showStepError(modal, message) {
  let error = modal.body.querySelector(".step-error");
  if (!error) {
    error = document.createElement("p");
    error.className = "step-error";
    error.setAttribute("role", "alert");
    modal.body.prepend(error);
  }
  error.textContent = message;
}

// Bookings

const SLOT_MINUTES = [];
for (let minutes = 9 * 60; minutes <= 16 * 60 + 30; minutes += 30) {
  SLOT_MINUTES.push(minutes);
}

function toISODate(date) {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

function fromISODate(iso) {
  const [year, month, day] = iso.split("-").map(Number);
  return new Date(year, month - 1, day);
}

function formatTime(minutes) {
  const hours = Math.floor(minutes / 60);
  const suffix = hours >= 12 ? "PM" : "AM";
  const hour12 = ((hours + 11) % 12) + 1;
  return `${hour12}:${String(minutes % 60).padStart(2, "0")} ${suffix}`;
}

function formatDate(
  iso,
  options = { weekday: "long", month: "long", day: "numeric" },
) {
  return fromISODate(iso).toLocaleDateString("en-US", options);
}

function isSlotTaken(iso, minutes) {
  let hash = 0;
  for (const character of iso + minutes) {
    hash = (hash * 31 + character.charCodeAt(0)) % 997;
  }
  return hash % 10 < 3;
}

// The next 10 open days (Sundays are closed).
function getOpenDays() {
  const days = [];
  const day = new Date();
  day.setHours(0, 0, 0, 0);

  while (days.length < 10) {
    if (day.getDay() !== 0) days.push(toISODate(day));
    day.setDate(day.getDate() + 1);
  }
  return days;
}

function getSlots(iso) {
  const now = new Date();
  const isToday = toISODate(now) === iso;
  const earliest = now.getHours() * 60 + now.getMinutes() + 60;

  return SLOT_MINUTES.map((minutes) => ({
    minutes,
    taken: isSlotTaken(iso, minutes) || (isToday && minutes < earliest),
  }));
}

// Four Step Process for Booking

const bookingSteps = [
  "What would you like help with?",
  "Pick a day and time",
  "Tell us about yourself",
  "Review your booking",
];

const booking = {
  modal: createModal("booking-title"),
  step: 0,
  data: {},
  touched: new Set(),
};

function emptyBooking() {
  return {
    service: "",
    date: "",
    time: null,
    name: "",
    email: "",
    phone: "",
    goals: "",
  };
}

function openBooking({ service, startStep = 0 } = {}) {
  const saved = readStorage(BOOKING_KEY, null);
  booking.data = { ...emptyBooking(), ...(saved || {}) };
  if (service) booking.data.service = service;
  booking.touched.clear();

  openModal(booking.modal);
  showBookingStep(startStep);
}

function showBookingStep(step) {
  booking.step = step;
  const isLast = step === bookingSteps.length - 1;

  const bodies = [
    serviceStepHTML,
    timeStepHTML,
    detailsStepHTML,
    reviewStepHTML,
  ];

  renderModal(booking.modal, {
    stepText: `Step ${step + 1} of ${bookingSteps.length}`,
    title: bookingSteps[step],
    progress: step / bookingSteps.length,
    body: bodies[step](),
    buttons: `
      ${step > 0 ? '<button type="button" class="btn btn-secondary" data-action="back">Back</button>' : ""}
      <button type="submit" class="btn btn-primary">${isLast ? "Confirm booking" : "Next"}</button>
    `,
  });

  if (step === 1) setUpTimeStep();
  if (step === 2) setUpDetailsStep();
}

// Step One

function serviceStepHTML() {
  const groups = categories
    .map((category) => {
      const options = category.services
        .map((service) =>
          choiceHTML(
            "service",
            service.name,
            service.name,
            booking.data.service,
          ),
        )
        .join("");
      return `<p class="choice-category">${escapeHTML(category.name)}</p>${options}`;
    })
    .join("");

  return `
    <p class="modal-intro">Your free 30-minute consultation is a chance to talk through your goals. Choose what you'd like to focus on.</p>
    <fieldset class="choice-group">
      <legend class="visually-hidden">Service</legend>
      ${groups}
      <p class="choice-category">Still deciding?</p>
      ${choiceHTML("service", "Not sure yet", "Not sure yet", booking.data.service)}
    </fieldset>
  `;
}

function choiceHTML(name, value, label, selected) {
  const checked = value === selected ? "checked" : "";
  return `
    <label class="choice">
      <input type="radio" name="${name}" value="${escapeHTML(value)}" ${checked}>
      <span>${escapeHTML(label)}</span>
    </label>
  `;
}

// Step Two

function timeStepHTML() {
  const days = getOpenDays();
  if (!days.includes(booking.data.date)) {
    booking.data.date = days[0];
    booking.data.time = null;
  }

  const dayChips = days
    .map((iso) => {
      const checked = iso === booking.data.date ? "checked" : "";
      return `
        <label class="day-chip">
          <input type="radio" name="date" value="${iso}" ${checked}>
          <span>
            <span class="day-name">${formatDate(iso, { weekday: "short" })}</span>
            <span class="day-date">${formatDate(iso, { month: "short", day: "numeric" })}</span>
          </span>
        </label>
      `;
    })
    .join("");

  return `
    <fieldset>
      <legend class="field-label">Day</legend>
      <div class="day-row">${dayChips}</div>
    </fieldset>
    <fieldset>
      <legend class="field-label">Time <span class="field-hint">(30 minutes)</span></legend>
      <div class="slot-grid"></div>
    </fieldset>
  `;
}

function renderSlots() {
  const grid = booking.modal.body.querySelector(".slot-grid");
  const slots = getSlots(booking.data.date);
  const open = slots.filter((slot) => !slot.taken);

  if (open.length === 0) {
    grid.innerHTML =
      '<p class="slot-empty">This day is fully booked. Try another day.</p>';
    return;
  }

  grid.innerHTML = slots
    .map((slot) => {
      const checked = slot.minutes === booking.data.time ? "checked" : "";
      const disabled = slot.taken ? "disabled" : "";
      const takenText = slot.taken
        ? '<span class="visually-hidden"> (taken)</span>'
        : "";
      return `
        <label class="slot ${slot.taken ? "is-taken" : ""}">
          <input type="radio" name="time" value="${slot.minutes}" ${checked} ${disabled}>
          <span>${formatTime(slot.minutes)}${takenText}</span>
        </label>
      `;
    })
    .join("");
}

function setUpTimeStep() {
  renderSlots();
}

// These listeners are added once and check which step is showing.
booking.modal.body.addEventListener("change", (event) => {
  if (booking.step !== 1) return;

  if (event.target.name === "date") {
    booking.data.date = event.target.value;
    const stillOpen = getSlots(booking.data.date).some(
      (slot) => slot.minutes === booking.data.time && !slot.taken,
    );
    if (!stillOpen) booking.data.time = null;
    renderSlots();
  }
  if (event.target.name === "time") {
    booking.data.time = Number(event.target.value);
  }
});

// Step Three

const fields = {
  name: {
    label: "Full name",
    type: "text",
    autocomplete: "name",
    check: (value) =>
      value.trim().length < 2 ? "Please enter your name." : "",
  },
  email: {
    label: "Email",
    type: "email",
    autocomplete: "email",
    check: (value) => {
      if (!value.trim()) return "Please enter your email.";
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim())) {
        return "Enter an email like name@example.com.";
      }
      return "";
    },
  },
  phone: {
    label: "Phone (optional)",
    type: "tel",
    autocomplete: "tel",
    check: (value) => {
      const digits = value.replace(/\D/g, "");
      return value.trim() && digits.length < 10
        ? "Enter a 10-digit phone number."
        : "";
    },
  },
};

const GOALS_MAX = 300;

function detailsStepHTML() {
  const inputs = Object.entries(fields)
    .map(
      ([key, field]) => `
      <div class="field">
        <label for="booking-${key}">${field.label}</label>
        <input id="booking-${key}" name="${key}" type="${field.type}"
          autocomplete="${field.autocomplete}" value="${escapeHTML(booking.data[key])}"
          aria-describedby="booking-${key}-error">
        <p class="field-error" id="booking-${key}-error"></p>
      </div>
    `,
    )
    .join("");

  return `
    ${inputs}
    <div class="field">
      <label for="booking-goals">What would you like to work on? (optional)</label>
      <textarea id="booking-goals" name="goals" rows="3" maxlength="${GOALS_MAX}"
        aria-describedby="booking-goals-count">${escapeHTML(booking.data.goals)}</textarea>
      <p class="field-hint" id="booking-goals-count"></p>
    </div>
  `;
}

function validateField(key) {
  const input = booking.modal.body.querySelector(`[name="${key}"]`);
  const error = booking.modal.body.querySelector(`#booking-${key}-error`);
  const message = fields[key].check(input.value);

  error.textContent = message;
  input.setAttribute("aria-invalid", String(Boolean(message)));
  return !message;
}

function updateGoalsCount() {
  const count = booking.modal.body.querySelector("#booking-goals-count");
  count.textContent = `${booking.data.goals.length} / ${GOALS_MAX} characters`;
}

function setUpDetailsStep() {
  updateGoalsCount();
}

booking.modal.body.addEventListener("input", (event) => {
  if (booking.step !== 2) return;
  const key = event.target.name;
  booking.data[key] = event.target.value;

  if (key === "goals") updateGoalsCount();
  // Once a field has shown an error, re-check it as the visitor types.
  if (fields[key] && booking.touched.has(key)) validateField(key);
});

// Check a field when the visitor leaves it.
booking.modal.body.addEventListener("focusout", (event) => {
  if (booking.step !== 2) return;
  const key = event.target.name;
  if (fields[key] && event.target.value) {
    booking.touched.add(key);
    validateField(key);
  }
});

// Step Four

function reviewStepHTML() {
  const { service, date, time, name, email, phone, goals } = booking.data;

  const rows = [
    ["Service", service, 0],
    ["When", `${formatDate(date)} at ${formatTime(time)} (30 minutes)`, 1],
    ["Name", name, 2],
    ["Email", email, 2],
  ];
  if (phone) rows.push(["Phone", phone, 2]);
  if (goals) rows.push(["Goals", goals, 2]);

  const items = rows
    .map(
      ([label, value, step]) => `
      <div>
        <dt>${label}</dt>
        <dd>
          <span>${escapeHTML(value)}</span>
          <button type="button" class="edit-link" data-goto="${step}">
            Edit<span class="visually-hidden"> ${label.toLowerCase()}</span>
          </button>
        </dd>
      </div>
    `,
    )
    .join("");

  return `
    <p class="modal-intro">Everything look right? Your consultation is free.</p>
    <dl class="review-list">${items}</dl>
  `;
}

// Moving between steps
function goToNextBookingStep() {
  const { step, data } = booking;

  // On the confirmation screen, Enter closes the pop-up.
  if (step === bookingSteps.length) {
    booking.modal.dialog.close();
    return;
  }

  if (step === 0) {
    const choice = booking.modal.body.querySelector('[name="service"]:checked');
    if (!choice) {
      showStepError(booking.modal, "Choose a service, or pick “Not sure yet.”");
      return;
    }
    data.service = choice.value;
  }

  if (step === 1 && data.time === null) {
    showStepError(booking.modal, "Choose a time for your consultation.");
    return;
  }

  if (step === 2) {
    Object.keys(fields).forEach((key) => booking.touched.add(key));
    const invalid = Object.keys(fields).filter((key) => !validateField(key));
    if (invalid.length) {
      booking.modal.body.querySelector(`[name="${invalid[0]}"]`).focus();
      return;
    }
  }

  if (step === bookingSteps.length - 1) {
    confirmBooking();
    return;
  }

  showBookingStep(step + 1);
}

booking.modal.form.addEventListener("submit", (event) => {
  event.preventDefault();
  goToNextBookingStep();
});

booking.modal.dialog.addEventListener("click", (event) => {
  const back = event.target.closest('[data-action="back"]');
  const edit = event.target.closest("[data-goto]");
  const action = event.target.closest("[data-booking]");

  if (back) showBookingStep(booking.step - 1);
  if (edit) showBookingStep(Number(edit.dataset.goto));
  if (action && action.dataset.booking === "calendar")
    downloadCalendarFile(booking.data);
  if (action && action.dataset.booking === "done") booking.modal.dialog.close();
});

// Confirmation

function confirmBooking() {
  const saved = {
    service: booking.data.service,
    date: booking.data.date,
    time: booking.data.time,
    name: booking.data.name.trim(),
    email: booking.data.email.trim(),
    phone: booking.data.phone.trim(),
    goals: booking.data.goals.trim(),
  };
  booking.data = saved;
  booking.step = bookingSteps.length;
  writeStorage(BOOKING_KEY, saved);
  updateBookingBanner();

  const firstName = saved.name.split(" ")[0];

  renderModal(booking.modal, {
    stepText: "All set",
    title: `You're booked, ${firstName}!`,
    progress: 1,
    body: `
      <div class="confirmation">
        <p class="confirmation-when">${formatDate(saved.date)}<br>${formatTime(saved.time)}</p>
        <p>Free 30-minute consultation about <strong>${escapeHTML(saved.service)}</strong>.</p>
        <p class="demo-note">This is a demo site, so no email is sent. Your booking is saved in this browser.</p>
      </div>
    `,
    buttons: `
      <button type="button" class="btn btn-secondary" data-booking="calendar">Add to calendar</button>
      <button type="button" class="btn btn-primary" data-booking="done">Done</button>
    `,
  });
}

// Building the calendar file that opens in Apple Calendar, Google, or Outlook

function downloadCalendarFile({ service, date, time }) {
  const pad = (number) => String(number).padStart(2, "0");
  const stamp = (minutes) =>
    `${date.replace(/-/g, "")}T${pad(Math.floor(minutes / 60))}${pad(minutes % 60)}00`;

  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Path to Success//Consultation//EN",
    "BEGIN:VEVENT",
    `UID:${Date.now()}@pathtosuccess`,
    `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, "").split(".")[0]}Z`,
    `DTSTART:${stamp(time)}`,
    `DTEND:${stamp(time + 30)}`,
    "SUMMARY:Free consultation with Path to Success",
    `DESCRIPTION:30-minute consultation about ${service}.`,
    "END:VEVENT",
    "END:VCALENDAR",
  ];

  const file = new Blob([lines.join("\r\n")], { type: "text/calendar" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(file);
  link.download = "path-to-success-consultation.ics";
  document.body.append(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(link.href);
  showToast("Calendar file downloaded");
}

// Booking banner on the page

const firstStep = document.querySelector("#first-step");
const scheduleLink = firstStep ? firstStep.querySelector("a") : null;
const banner = document.createElement("div");
banner.className = "booking-banner";
banner.setAttribute("aria-live", "polite");
if (firstStep) firstStep.append(banner);

function getUpcomingBooking() {
  const saved = readStorage(BOOKING_KEY, null);
  if (!saved || !saved.date) return null;

  const start = fromISODate(saved.date);
  start.setMinutes(saved.time);
  if (start < new Date()) {
    removeStorage(BOOKING_KEY); // The consultation already happened.
    return null;
  }
  return saved;
}

function updateBookingBanner() {
  const saved = getUpcomingBooking();

  if (!saved) {
    banner.hidden = true;
    banner.innerHTML = "";
    if (scheduleLink) scheduleLink.textContent = "Schedule Now";
    return;
  }

  banner.hidden = false;
  banner.innerHTML = `
    <p><strong>Your free consultation:</strong> ${formatDate(saved.date)} at ${formatTime(saved.time)}</p>
    <div class="banner-actions">
      <button type="button" class="btn btn-small" data-banner="reschedule">Reschedule</button>
      <button type="button" class="btn btn-small btn-ghost" data-banner="cancel">Cancel</button>
    </div>
  `;
  if (scheduleLink) scheduleLink.textContent = "Manage Booking";
}

banner.addEventListener("click", (event) => {
  const button = event.target.closest("[data-banner]");
  if (!button) return;
  const action = button.dataset.banner;

  if (action === "reschedule") {
    openBooking({ startStep: 1 });
  }

  // Ask before canceling in the banner

  if (action === "cancel") {
    banner.querySelector(".banner-actions").innerHTML = `
      <span>Cancel this consultation?</span>
      <button type="button" class="btn btn-small" data-banner="confirm-cancel">Yes, cancel</button>
      <button type="button" class="btn btn-small btn-ghost" data-banner="keep">Keep it</button>
    `;
    banner.querySelector('[data-banner="keep"]').focus();
  }

  if (action === "keep") {
    updateBookingBanner();
    banner.querySelector('[data-banner="cancel"]').focus();
  }

  if (action === "confirm-cancel") {
    removeStorage(BOOKING_KEY);
    updateBookingBanner();
    showToast("Your consultation was canceled");
    if (scheduleLink) scheduleLink.focus();
  }
});

if (scheduleLink) {
  // The link opens a pop-up, so it acts as a button (including the Space key).
  scheduleLink.setAttribute("role", "button");
  scheduleLink.addEventListener("click", (event) => {
    event.preventDefault();
    const saved = getUpcomingBooking();
    openBooking(saved ? { startStep: 3 } : {});
  });
  scheduleLink.addEventListener("keydown", (event) => {
    if (event.key === " ") {
      event.preventDefault();
      scheduleLink.click();
    }
  });
}

updateBookingBanner();

// Path to Success Quiz

const quizQuestions = [
  {
    key: "focus",
    question: "What would you most like to work on?",
    options: [
      { value: "personal", label: "Growing as a person" },
      { value: "career", label: "My career" },
      { value: "relationships", label: "My relationships" },
    ],
  },
  {
    key: "format",
    question: "How do you like to learn?",
    options: [
      { value: "one-on-one", label: "One-on-one with a coach" },
      { value: "group", label: "In a small group" },
      { value: "workshop", label: "At live workshops" },
      { value: "online", label: "Online, on my own schedule" },
    ],
  },
  {
    key: "budget",
    question: "What fits your budget?",
    options: [
      { value: "100", label: "Under $100" },
      { value: "300", label: "$100 to $300" },
      { value: "any", label: "$300 or more" },
    ],
  },
];

// Which service fits each combination of focus and format

const serviceMatches = {
  "one-on-one": {
    category: "One-on-One Coaching",
    personal: "Personal Development",
    career: "Career Coaching",
    relationships: "Relationship Coaching",
  },
  group: {
    category: "Group Coaching",
    personal: "Supportive Community",
    career: "Focused Sessions",
    relationships: "Supportive Community",
  },
  workshop: { category: "Workshops & Seminars", any: "Interactive Learning" },
  online: { category: "Online Courses", any: "Flexible Learning" },
};

const quiz = {
  modal: createModal("quiz-title"),
  step: 0,
  answers: {},
};

function openQuiz() {
  quiz.answers = {};
  openModal(quiz.modal);
  showQuizQuestion(0);
}

function showQuizQuestion(index) {
  quiz.step = index;
  const question = quizQuestions[index];
  const options = question.options
    .map((option) =>
      choiceHTML(
        question.key,
        option.value,
        option.label,
        quiz.answers[question.key],
      ),
    )
    .join("");

  renderModal(quiz.modal, {
    stepText: `Question ${index + 1} of ${quizQuestions.length}`,
    title: question.question,
    progress: index / quizQuestions.length,
    body: `
      <fieldset class="choice-group">
        <legend class="visually-hidden">${escapeHTML(question.question)}</legend>
        ${options}
      </fieldset>
    `,
    buttons: `
      ${index > 0 ? '<button type="button" class="btn btn-secondary" data-quiz="back">Back</button>' : ""}
      <button type="submit" class="btn btn-primary">${index === quizQuestions.length - 1 ? "See my path" : "Next"}</button>
    `,
  });
}

function getRecommendation() {
  const { focus, format, budget } = quiz.answers;
  const match = serviceMatches[format];
  const service = findService(match[focus] || match.any);
  const options = prices[match.category] || [];
  const limit = budget === "any" ? Infinity : Number(budget);

  // The biggest package that fits the budget, or the most affordable one if none fit.
  const affordable = options.filter((option) =>
    budget === "100" ? option.cost < limit : option.cost <= limit,
  );
  const cheapest = [...options].sort((a, b) => a.cost - b.cost)[0];
  const pick = affordable.length
    ? affordable.reduce((best, option) =>
        option.cost > best.cost ? option : best,
      )
    : cheapest;

  return { service, pick, fitsBudget: affordable.length > 0 };
}

function showQuizResult() {
  const { service, pick, fitsBudget } = getRecommendation();
  quiz.result = service;
  quiz.step = quizQuestions.length;

  const priceNote = fitsBudget
    ? `Suggested package: <strong>${escapeHTML(pick.option)}</strong>, $${pick.cost}`
    : `Our most affordable option here is the <strong>${escapeHTML(pick.option)}</strong> at $${pick.cost}. Your first consultation is always free.`;

  renderModal(quiz.modal, {
    stepText: "Your path",
    title: "We recommend…",
    progress: 1,
    body: `
      <div class="quiz-result">
        <p class="result-category">${escapeHTML(service.category)}</p>
        <p class="result-name">${escapeHTML(service.name)}</p>
        <p>${escapeHTML(service.description)}</p>
        <p class="result-price">${priceNote}</p>
      </div>
      <button type="button" class="edit-link" data-quiz="retake">Retake the quiz</button>
    `,
    buttons: `
      <button type="button" class="btn btn-secondary" data-quiz="show">See it on the page</button>
      <button type="button" class="btn btn-primary" data-quiz="book">Book a free consultation</button>
    `,
  });
}

quiz.modal.form.addEventListener("submit", (event) => {
  event.preventDefault();

  // On the result screen, Enter books a consultation.
  if (quiz.step === quizQuestions.length) {
    quiz.modal.dialog.querySelector('[data-quiz="book"]').click();
    return;
  }

  const question = quizQuestions[quiz.step];
  const choice = quiz.modal.body.querySelector(
    `[name="${question.key}"]:checked`,
  );

  if (!choice) {
    showStepError(quiz.modal, "Pick the answer that fits you best.");
    return;
  }

  quiz.answers[question.key] = choice.value;

  if (quiz.step === quizQuestions.length - 1) {
    showQuizResult();
  } else {
    showQuizQuestion(quiz.step + 1);
  }
});

quiz.modal.dialog.addEventListener("click", (event) => {
  const button = event.target.closest("[data-quiz]");
  if (!button) return;
  const action = button.dataset.quiz;

  if (action === "back") showQuizQuestion(quiz.step - 1);
  if (action === "retake") openQuiz();

  if (action === "book") {
    openBooking({ service: quiz.result.name, startStep: 1 });
    quiz.modal.opener = null;
    quiz.modal.dialog.close();
  }

  if (action === "show") {
    quiz.modal.opener = null;
    quiz.modal.dialog.close();
    highlightCard(quiz.result.card);
  }
});

// Scrolls to a service card and makes it glow for a few seconds.
function highlightCard(card) {
  card.setAttribute("tabindex", "-1");
  card.scrollIntoView({
    behavior: prefersReducedMotion ? "auto" : "smooth",
    block: "center",
  });
  card.focus({ preventScroll: true });
  card.classList.remove("is-highlighted");
  void card.offsetWidth;
  card.classList.add("is-highlighted");
  setTimeout(() => card.classList.remove("is-highlighted"), 3000);
}

/* The button that opens the quiz, placed under "Our Services". */
const servicesHeading = document.querySelector("#services > h2");

if (servicesHeading && categories.length) {
  const quizLaunch = document.createElement("div");
  quizLaunch.className = "quiz-launch";
  quizLaunch.innerHTML = `
    <p>Not sure where to start?</p>
    <button type="button" class="btn btn-quiz">Find your path &rarr;</button>
  `;
  servicesHeading.after(quizLaunch);
  quizLaunch.querySelector("button").addEventListener("click", openQuiz);
}
