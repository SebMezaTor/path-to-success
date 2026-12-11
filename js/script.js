const prefersReducedMotion = window.matchMedia(
  "(prefers-reduced-motion: reduce)",
).matches;

const BOOKING_KEY = "pathToSuccess-booking";

/* Saving to localStorage */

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

/* Makes text safe to put inside the HTML stops visitors typing from becoming code */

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
