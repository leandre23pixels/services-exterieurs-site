const STORAGE_KEY = "services-exterieurs-planning-v2";
const OLD_STORAGE_KEY = "services-exterieurs-planning-v1";
const CURRENT_USER_KEY = "services-exterieurs-current-user-v1";
const CURRENT_USER_SESSION_KEY = "services-exterieurs-current-session-user-v1";
const CURRENT_USER_TOKEN_KEY = "services-exterieurs-current-token-v1";
const CURRENT_USER_SESSION_TOKEN_KEY = "services-exterieurs-current-session-token-v1";
const CURRENT_USER_PROFILE_KEY = "services-exterieurs-current-profile-v1";
const HELP_CHAT_KEY = "services-exterieurs-help-chat-v1";
const API_BASE_URL = (window.SERVICES_API_BASE_URL || "").replace(/\/$/, "");
const API_STATE_URL = makeApiUrl("/api/state");
const BOOKING_BLOCK_MINUTES = 60;
const BOOKING_BUFFER_MINUTES = 120;
const DEFAULT_HOURLY_PRICE = 15;
const DEFAULT_CURRENCY = "EUR";
const SERVICE_COUNTRY = "France";
const SERVICE_DEPARTMENT = "Haute-Garonne";
const SERVICE_REGION = "Occitanie";
const SERVICE_CITIES = [
  { name: "Saint-Loup-Cammas", postalCode: "31140" },
  { name: "Saint-Genies-Bellevue", postalCode: "31180" },
  { name: "Montberon", postalCode: "31140" },
  { name: "Pechbonnieu", postalCode: "31140" },
];
const dayOrder = [1, 2, 3, 4, 5, 6, 0];
const dayNames = {
  0: "Dimanche",
  1: "Lundi",
  2: "Mardi",
  3: "Mercredi",
  4: "Jeudi",
  5: "Vendredi",
  6: "Samedi",
};

const defaultState = {
  adminPassword: "1234",
  services: [
    {
      id: "tonte",
      name: "Tonte de pelouse",
      shortName: "Tondeuse",
      duration: 60,
      hourlyPrice: 15,
      currency: "EUR",
      price: "15 EUR / h",
      order: 1,
      active: true,
      available: true,
      description: "Coupe de la pelouse, passage propre et finitions simples autour du terrain.",
    },
    {
      id: "rotofil",
      name: "Rotofil / bordures",
      shortName: "Rotofil",
      duration: 45,
      hourlyPrice: 15,
      currency: "EUR",
      price: "15 EUR / h",
      order: 2,
      active: true,
      available: true,
      description: "Finitions des bordures, contours de cloture, arbres et zones difficiles.",
    },
    {
      id: "karcher",
      name: "Nettoyage Karcher",
      shortName: "Karcher",
      duration: 90,
      hourlyPrice: 15,
      currency: "EUR",
      price: "15 EUR / h",
      order: 3,
      active: true,
      available: true,
      description: "Nettoyage haute pression pour terrasse, allee, muret ou mobilier exterieur.",
    },
    {
      id: "pack",
      name: "Tonte + finitions",
      shortName: "Tondeuse + finitions",
      duration: 120,
      hourlyPrice: 15,
      currency: "EUR",
      price: "15 EUR / h",
      order: 4,
      active: true,
      available: true,
      description: "Tonte complete avec rotofil pour rendre l'exterieur net en une seule intervention.",
    },
  ],
  weekly: {
    0: { open: false, ranges: [] },
    1: { open: true, ranges: [{ start: "09:00", end: "12:00" }, { start: "14:00", end: "18:00" }] },
    2: { open: true, ranges: [{ start: "09:00", end: "12:00" }, { start: "14:00", end: "18:00" }] },
    3: { open: true, ranges: [{ start: "09:00", end: "12:00" }, { start: "14:00", end: "18:00" }] },
    4: { open: true, ranges: [{ start: "09:00", end: "12:00" }, { start: "14:00", end: "18:00" }] },
    5: { open: true, ranges: [{ start: "09:00", end: "12:00" }, { start: "14:00", end: "18:00" }] },
    6: { open: true, ranges: [{ start: "09:00", end: "12:00" }] },
  },
  specialDays: {},
  bookings: [],
  users: [],
  announcements: [
    {
      id: "welcome",
      title: "Bienvenue",
      text: "Les reservations sont ouvertes. Consultez le planning pour choisir un creneau.",
      active: true,
      createdAt: new Date().toISOString(),
    },
  ],
  notifications: [],
  adminMessages: [],
  reviews: [],
  settings: {
    siteName: "Services Exterieurs",
    autoTitles: true,
    homeTitle: "Services Exterieurs",
    homeEyebrow: "Tondeuse - Karcher - Rotofil",
    homeSubtitle: "Entretien de jardin, nettoyage haute pression et finitions propres autour de la maison.",
    homeServicesTitle: "Un exterieur net, sans prise de tete",
    homePlanningTitle: "Les prochains creneaux visibles en un coup d'oeil",
    servicesTitle: "Tonte, rotofil et nettoyage Karcher",
    servicesSubtitle: "Des prestations simples a reserver, avec une duree choisie directement dans le planning.",
    planningTitle: "Reservation par jour",
    planningSubtitle: "Choisis un service, puis un creneau libre dans la semaine.",
  },
};

let state = clone(defaultState);
let currentUserId = loadCurrentUserId();
let adminToken = null;
let visibleWeekStart = startOfWeek(new Date());
let selectedSlot = null;
let isPlanningSyncing = false;
let helpMessages = loadHelpMessages();

const $ = (selector) => document.querySelector(selector);

const page = document.body.dataset.page;
const elements = {
  homeServices: $("#homeServices"),
  homeWeekPreview: $("#homeWeekPreview"),
  servicesCatalog: $("#servicesCatalog"),
  weekLabel: $("#weekLabel"),
  weekBoard: $("#weekBoard"),
  previousWeek: $("#previousWeek"),
  currentWeek: $("#currentWeek"),
  nextWeek: $("#nextWeek"),
  serviceSelect: $("#serviceSelect"),
  selectedSlotCard: $("#selectedSlotCard"),
  bookingAccountStatus: $("#bookingAccountStatus"),
  bookingForm: $("#bookingForm"),
  bookingMessage: $("#bookingMessage"),
  customerNote: $("#customerNote"),
  adminLogin: $("#adminLogin"),
  adminDashboard: $("#adminDashboard"),
  loginForm: $("#loginForm"),
  adminPassword: $("#adminPassword"),
  loginMessage: $("#loginMessage"),
  weeklyEditor: $("#weeklyEditor"),
  saveSchedule: $("#saveSchedule"),
  specialDayForm: $("#specialDayForm"),
  specialDate: $("#specialDate"),
  specialType: $("#specialType"),
  specialHours: $("#specialHours"),
  specialServices: $("#specialServices"),
  specialStart: $("#specialStart"),
  specialEnd: $("#specialEnd"),
  specialNote: $("#specialNote"),
  specialList: $("#specialList"),
  servicesEditor: $("#servicesEditor"),
  addService: $("#addService"),
  saveServices: $("#saveServices"),
  adminFilterDate: $("#adminFilterDate"),
  adminFilterStatus: $("#adminFilterStatus"),
  bookingList: $("#bookingList"),
  clearPastBookings: $("#clearPastBookings"),
  passwordForm: $("#passwordForm"),
  newAdminPassword: $("#newAdminPassword"),
  passwordMessage: $("#passwordMessage"),
  authPanels: $("#authPanels"),
  accountDashboard: $("#accountDashboard"),
  accountLoginForm: $("#accountLoginForm"),
  accountRegisterForm: $("#accountRegisterForm"),
  accountLoginMessage: $("#accountLoginMessage"),
  accountRegisterMessage: $("#accountRegisterMessage"),
  loginEmail: $("#loginEmail"),
  loginPassword: $("#loginPassword"),
  rememberLogin: $("#rememberLogin"),
  registerName: $("#registerName"),
  registerEmail: $("#registerEmail"),
  registerPhone: $("#registerPhone"),
  registerPassword: $("#registerPassword"),
  registerAddress: $("#registerAddress"),
  registerCity: $("#registerCity"),
  rememberRegister: $("#rememberRegister"),
  logoutButton: $("#logoutButton"),
  profileForm: $("#profileForm"),
  profileName: $("#profileName"),
  profileEmail: $("#profileEmail"),
  profilePhone: $("#profilePhone"),
  profilePassword: $("#profilePassword"),
  profileAddress: $("#profileAddress"),
  profileCity: $("#profileCity"),
  profileMessage: $("#profileMessage"),
  accountTitle: $("#accountTitle"),
  accountReservations: $("#accountReservations"),
  accountNotifications: $("#accountNotifications"),
  markNotificationsRead: $("#markNotificationsRead"),
  adminContactForm: $("#adminContactForm"),
  adminContactSubject: $("#adminContactSubject"),
  adminContactText: $("#adminContactText"),
  adminContactMessage: $("#adminContactMessage"),
  publicAnnouncements: $("#publicAnnouncements"),
  publicReviews: $("#publicReviews"),
  announcementForm: $("#announcementForm"),
  announcementTitle: $("#announcementTitle"),
  announcementText: $("#announcementText"),
  announcementActive: $("#announcementActive"),
  announcementMessage: $("#announcementMessage"),
  announcementList: $("#announcementList"),
  adminMessageForm: $("#adminMessageForm"),
  adminMessageUser: $("#adminMessageUser"),
  adminMessageTitle: $("#adminMessageTitle"),
  adminMessageText: $("#adminMessageText"),
  adminMessageStatus: $("#adminMessageStatus"),
  adminUserSearch: $("#adminUserSearch"),
  adminUsersCount: $("#adminUsersCount"),
  adminUsersList: $("#adminUsersList"),
  adminInboxList: $("#adminInboxList"),
  reviewForm: $("#reviewForm"),
  reviewRating: $("#reviewRating"),
  reviewComment: $("#reviewComment"),
  reviewMessage: $("#reviewMessage"),
  accountReviews: $("#accountReviews"),
  adminReviewsList: $("#adminReviewsList"),
  siteNames: document.querySelectorAll("[data-site-name]"),
  homeEyebrow: $("#homeEyebrow"),
  homeTitle: $("#homeTitle"),
  homeSubtitle: $("#homeSubtitle"),
  homeServicesTitle: $("#homeServicesTitle"),
  homePlanningTitle: $("#homePlanningTitle"),
  servicesTitle: $("#servicesTitle"),
  servicesSubtitle: $("#servicesSubtitle"),
  planningTitle: $("#planningTitle"),
  planningSubtitle: $("#planningSubtitle"),
  siteSettingsForm: $("#siteSettingsForm"),
  siteNameSetting: $("#siteNameSetting"),
  autoTitlesSetting: $("#autoTitlesSetting"),
  homeTitleSetting: $("#homeTitleSetting"),
  homeEyebrowSetting: $("#homeEyebrowSetting"),
  homeSubtitleSetting: $("#homeSubtitleSetting"),
  servicesTitleSetting: $("#servicesTitleSetting"),
  planningTitleSetting: $("#planningTitleSetting"),
  siteSettingsMessage: $("#siteSettingsMessage"),
};

init();

async function init() {
  state = await loadState();
  currentUserId = loadCurrentUserId();
  bindEvents();
  populateCitySelects();
  applySiteSettings();
  renderSharedContent();
  renderHelpAssistant();

  if (page === "home") {
    renderHomePreview();
  }

  if (page === "planning") {
    populateServiceSelect();
    renderBookingAccountStatus();
    renderPlanner();
    renderSelectedSlot();
    startPlanningSync();
  }

  if (page === "account") {
    renderAccountPage();
  }

  if (page === "admin") {
    const today = toDateInput(new Date());
    if (elements.specialDate) elements.specialDate.min = today;
    renderAdmin();
  }
}

function bindEvents() {
  elements.previousWeek?.addEventListener("click", () => {
    visibleWeekStart = addDays(visibleWeekStart, -7);
    clearSelectedSlot();
    renderPlanner();
  });

  elements.currentWeek?.addEventListener("click", () => {
    visibleWeekStart = startOfWeek(new Date());
    clearSelectedSlot();
    renderPlanner();
  });

  elements.nextWeek?.addEventListener("click", () => {
    visibleWeekStart = addDays(visibleWeekStart, 7);
    clearSelectedSlot();
    renderPlanner();
  });

  elements.serviceSelect?.addEventListener("change", () => {
    clearSelectedSlot();
    renderPlanner();
  });

  elements.bookingForm?.addEventListener("submit", handleBookingSubmit);
  elements.loginForm?.addEventListener("submit", handleLogin);
  elements.saveSchedule?.addEventListener("click", saveWeeklySchedule);
  elements.specialDayForm?.addEventListener("submit", handleSpecialDaySubmit);
  elements.specialType?.addEventListener("change", renderSpecialHoursVisibility);
  elements.addService?.addEventListener("click", addService);
  elements.saveServices?.addEventListener("click", saveServices);
  elements.adminFilterDate?.addEventListener("change", renderBookingList);
  elements.adminFilterStatus?.addEventListener("change", renderBookingList);
  elements.clearPastBookings?.addEventListener("click", clearPastBookings);
  elements.passwordForm?.addEventListener("submit", handlePasswordChange);
  elements.accountLoginForm?.addEventListener("submit", handleAccountLogin);
  elements.accountRegisterForm?.addEventListener("submit", handleAccountRegister);
  elements.logoutButton?.addEventListener("click", handleLogout);
  elements.profileForm?.addEventListener("submit", handleProfileUpdate);
  elements.markNotificationsRead?.addEventListener("click", markAllNotificationsRead);
  elements.adminContactForm?.addEventListener("submit", handleAdminContactSubmit);
  elements.siteSettingsForm?.addEventListener("submit", handleSiteSettingsSubmit);
  elements.announcementForm?.addEventListener("submit", handleAnnouncementSubmit);
  elements.adminMessageForm?.addEventListener("submit", handleAdminMessageSubmit);
  elements.adminUserSearch?.addEventListener("input", renderAdminUsersList);
  elements.reviewForm?.addEventListener("submit", handleReviewSubmit);
}

function applySiteSettings() {
  const texts = getSiteTexts();

  elements.siteNames?.forEach((item) => {
    item.textContent = texts.siteName;
  });

  setText(elements.homeEyebrow, texts.homeEyebrow);
  setText(elements.homeTitle, texts.homeTitle);
  setText(elements.homeSubtitle, texts.homeSubtitle);
  setText(elements.homeServicesTitle, texts.homeServicesTitle);
  setText(elements.homePlanningTitle, texts.homePlanningTitle);
  setText(elements.servicesTitle, texts.servicesTitle);
  setText(elements.servicesSubtitle, texts.servicesSubtitle);
  setText(elements.planningTitle, texts.planningTitle);
  setText(elements.planningSubtitle, texts.planningSubtitle);

  const pageLabels = {
    home: "Accueil",
    services: "Services",
    planning: "Planning",
    account: "Compte",
    admin: "Admin",
  };
  document.title = `${texts.siteName} - ${pageLabels[page] || "Site"}`;
}

function populateCitySelects() {
  [elements.registerCity, elements.profileCity].forEach((select) => {
    if (!select) return;
    const currentValue = select.value;
    select.innerHTML = [
      `<option value="">Choisir une ville</option>`,
      ...SERVICE_CITIES.map((city) => (
        `<option value="${escapeAttribute(city.name)}">${escapeHtml(city.name)} - ${city.postalCode}</option>`
      )),
    ].join("");
    select.value = SERVICE_CITIES.some((city) => city.name === currentValue) ? currentValue : "";
  });
}

function getSiteTexts() {
  const settings = state.settings || clone(defaultState.settings);
  const services = getReservableServices();
  const fullServiceTitle = formatServiceList(services.map((service) => service.name));
  const shortServiceTitle = services.map(getServiceShortName).join(" - ");
  const autoTitles = settings.autoTitles !== false;

  return {
    siteName: settings.siteName || "Services Exterieurs",
    homeEyebrow: autoTitles ? shortServiceTitle || "Materiel a venir" : settings.homeEyebrow,
    homeTitle: autoTitles ? fullServiceTitle || settings.homeTitle : settings.homeTitle,
    homeSubtitle: settings.homeSubtitle,
    homeServicesTitle: autoTitles
      ? `${shortServiceTitle || "Services"} disponible${services.length > 1 ? "s" : ""}`
      : settings.homeServicesTitle,
    homePlanningTitle: settings.homePlanningTitle,
    servicesTitle: autoTitles ? fullServiceTitle || settings.servicesTitle : settings.servicesTitle,
    servicesSubtitle: settings.servicesSubtitle,
    planningTitle: autoTitles ? `Reserver ${fullServiceTitle || "un creneau"}` : settings.planningTitle,
    planningSubtitle: settings.planningSubtitle,
  };
}

function setText(element, value) {
  if (element) element.textContent = value || "";
}

function renderSharedContent() {
  const publicServices = getPublicServices();
  renderServiceCards(elements.homeServices, publicServices.slice(0, 4));
  renderServiceCards(elements.servicesCatalog, publicServices);
  renderPublicAnnouncements();
  renderPublicReviews();
}

function renderHelpAssistant() {
  if (document.querySelector("[data-help-assistant]")) return;

  document.body.insertAdjacentHTML("beforeend", `
    <section class="help-assistant" data-help-assistant>
      <button class="help-toggle" type="button" aria-expanded="false" aria-controls="helpPanel">Aide IA</button>
      <div class="help-panel" id="helpPanel" hidden>
        <header>
          <div>
            <p class="kicker">Assistant</p>
            <h2>Aide rapide</h2>
          </div>
          <button class="icon-button help-close" type="button" aria-label="Fermer l'aide">X</button>
        </header>
        <div class="help-messages" data-help-messages aria-live="polite"></div>
        <div class="help-suggestions">
          ${getHelpSuggestions().map((suggestion) => `
            <button type="button" data-help-suggestion="${escapeAttribute(suggestion)}">${escapeHtml(suggestion)}</button>
          `).join("")}
        </div>
        <form class="help-form" data-help-form>
          <label class="field">
            <span>Question</span>
            <input data-help-input type="text" autocomplete="off" placeholder="Ex : comment reserver ?" />
          </label>
          <button class="primary-button" type="submit">Envoyer</button>
        </form>
      </div>
    </section>
  `);

  const assistant = document.querySelector("[data-help-assistant]");
  const toggle = assistant.querySelector(".help-toggle");
  const close = assistant.querySelector(".help-close");
  const panel = assistant.querySelector("#helpPanel");
  const form = assistant.querySelector("[data-help-form]");
  const input = assistant.querySelector("[data-help-input]");

  toggle.addEventListener("click", () => {
    const shouldOpen = panel.hidden;
    panel.hidden = !shouldOpen;
    toggle.setAttribute("aria-expanded", String(shouldOpen));
    if (shouldOpen) input.focus();
  });

  close.addEventListener("click", () => {
    panel.hidden = true;
    toggle.setAttribute("aria-expanded", "false");
    toggle.focus();
  });

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    handleHelpQuestion(input.value);
    input.value = "";
    input.focus();
  });

  assistant.querySelectorAll("[data-help-suggestion]").forEach((button) => {
    button.addEventListener("click", () => {
      handleHelpQuestion(button.dataset.helpSuggestion);
      input.focus();
    });
  });

  renderHelpMessages();
}

function getHelpSuggestions() {
  return [
    "Comment reserver ?",
    "Comment annuler ?",
    "Contacter l'admin",
    "Pourquoi un creneau est bloque ?",
    "Quels services sont disponibles ?",
  ];
}

function handleHelpQuestion(question) {
  const text = question.trim();
  if (!text) return;

  addHelpMessage("user", text);
  addHelpMessage("bot", getHelpAnswer(text));
}

function addHelpMessage(role, text) {
  helpMessages.push({ role, text, createdAt: new Date().toISOString() });
  helpMessages = helpMessages.slice(-30);
  saveHelpMessages();
  renderHelpMessages();
}

function renderHelpMessages() {
  const container = document.querySelector("[data-help-messages]");
  if (!container) return;

  container.innerHTML = helpMessages
    .map((message) => `
      <article class="help-message ${message.role === "user" ? "is-user" : "is-bot"}">
        <p>${escapeHtml(message.text)}</p>
      </article>
    `)
    .join("");

  container.scrollTop = container.scrollHeight;
}

function getHelpAnswer(question) {
  const text = normalizeHelpText(question);
  const has = (...words) => words.some((word) => text.includes(word));

  if (has("bonjour", "salut", "coucou", "hello")) {
    return "Bonjour, je peux t'aider pour reserver, creer un compte, annuler un rendez-vous, comprendre les creneaux ou voir les services.";
  }

  if (has("annuler", "annulation", "supprimer rdv", "supprimer rendez")) {
    return "Pour annuler, va dans la page Compte, connecte-toi, puis regarde tes reservations. Le bouton d'annulation apparait sur les reservations encore confirmees.";
  }

  if (has("compte", "connexion", "connecter", "inscrire", "inscription", "mot de passe")) {
    return "Un compte est obligatoire pour reserver. Sur la page Compte, tu peux te connecter ou creer un compte avec ton nom, ton email, ton telephone et ton adresse. Tu peux aussi choisir de rester connecte sur cet appareil.";
  }

  if (has("reserve", "reserver", "reservation", "rdv", "rendez", "creneau", "horaire", "planning")) {
    const nextSlot = getHelpNextSlotText();
    return `Pour reserver, va sur Planning, choisis une prestation, puis coche un ou plusieurs creneaux d'1h qui se suivent. Le site garde aussi 2h d'ecart entre deux reservations, pause midi comprise.${nextSlot}`;
  }

  if (has("bloque", "complet", "indisponible", "pas dispo", "ecart", "pause", "midi", "2h")) {
    return "Un creneau peut etre bloque si une reservation est deja proche, si le service n'est pas disponible ce jour-la, ou si le planning est ferme. Il y a 2h de marge entre deux reservations, et la pause midi compte dans cette marge.";
  }

  if (has("service", "prestation", "tonte", "tondeuse", "karcher", "rotofil", "materiel", "matos", "prix", "tarif")) {
    return getHelpServicesAnswer();
  }

  if (has("notification", "annonce", "message")) {
    return "Les annonces et messages importants apparaissent dans ton compte en notifications. Pour contacter l'admin, connecte-toi puis utilise le formulaire Message a l'admin dans la page Compte.";
  }

  if (has("avis", "note", "commentaire", "etoile")) {
    return "Apres connexion, tu peux laisser une note et un commentaire depuis la page Compte. L'admin peut ensuite moderer les avis affiches sur le site.";
  }

  if (has("admin", "administrateur", "gerer")) {
    return "L'espace admin sert a modifier les horaires, les absences, les services, les annonces, les reservations et les comptes clients. Il est reserve au responsable du site.";
  }

  return "Je peux t'aider sur les reservations, les comptes, les annulations, les services disponibles, les notifications et les creneaux bloques. Essaie par exemple : comment reserver ?";
}

function getHelpServicesAnswer() {
  const services = getPublicServices();
  if (!services.length) {
    return "Aucune prestation n'est affichee pour le moment. L'admin peut les rendre visibles depuis l'espace admin.";
  }

  const list = services
    .map((service) => {
      const status = service.available === false ? "indisponible pour reservation" : "reservable";
      return `${service.name} (${formatHourlyPrice(service)}, ${status})`;
    })
    .join(", ");

  return `Les prestations affichees sont : ${list}. La duree se choisit dans le planning avec des blocs d'1h qui se suivent.`;
}

function getHelpNextSlotText() {
  const service = getReservableServices()[0];
  if (!service) return "";

  for (let index = 0; index < 21; index += 1) {
    const date = addDays(new Date(), index);
    const dateInput = toDateInput(date);
    const slots = getAvailableSlots(dateInput, service.id);
    if (slots.length) {
      return ` Prochain exemple disponible : ${formatDateLong(dateInput)} a ${slots[0].start} pour ${service.name}.`;
    }
  }

  return " Aucun creneau libre n'est visible dans les 3 prochaines semaines pour le premier service disponible.";
}

function normalizeHelpText(value) {
  return String(value)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

function loadHelpMessages() {
  try {
    const raw = sessionStorage.getItem(HELP_CHAT_KEY);
    if (raw) {
      const messages = JSON.parse(raw);
      if (Array.isArray(messages) && messages.length) return messages;
    }
  } catch {
    // The assistant still works without saved chat history.
  }

  return [{
    role: "bot",
    text: "Bonjour, je suis l'assistant d'aide. Pose une question sur les reservations, le compte, les services ou les creneaux.",
    createdAt: new Date().toISOString(),
  }];
}

function saveHelpMessages() {
  try {
    sessionStorage.setItem(HELP_CHAT_KEY, JSON.stringify(helpMessages));
  } catch {
    // If storage is full or blocked, the chat remains usable for the current page.
  }
}

function renderServiceCards(container, services) {
  if (!container) return;

  if (!services.length) {
    container.innerHTML = `<p class="empty-state">Aucune prestation affichee pour le moment.</p>`;
    return;
  }

  container.innerHTML = services
    .map((service) => `
      <article class="service-card">
        <div>
          <strong>${escapeHtml(service.name)}</strong>
          <p>${escapeHtml(service.description || "Prestation exterieure.")}</p>
        </div>
        <div class="service-meta">
          <span class="pill">Duree choisie au planning</span>
          <span class="pill price">${escapeHtml(formatHourlyPrice(service))}</span>
          <span class="pill ${service.available === false ? "unavailable" : ""}">${service.available === false ? "Indisponible" : "Reservable"}</span>
        </div>
      </article>
    `)
    .join("");
}

function renderPublicAnnouncements() {
  if (!elements.publicAnnouncements) return;

  const announcements = state.announcements
    .filter((announcement) => announcement.active)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  if (!announcements.length) {
    elements.publicAnnouncements.hidden = true;
    elements.publicAnnouncements.innerHTML = "";
    return;
  }

  elements.publicAnnouncements.hidden = false;
  elements.publicAnnouncements.innerHTML = announcements
    .map((announcement) => `
      <article class="announcement-card">
        <h3>${escapeHtml(announcement.title)}</h3>
        <p>${escapeHtml(announcement.text)}</p>
      </article>
    `)
    .join("");
}

function renderPublicReviews() {
  if (!elements.publicReviews) return;

  const reviews = state.reviews
    .filter((review) => review.status !== "hidden")
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 6);

  if (!reviews.length) {
    elements.publicReviews.innerHTML = `<p class="empty-state">Aucun avis pour le moment.</p>`;
    return;
  }

  elements.publicReviews.innerHTML = reviews
    .map((review) => {
      const user = getUserById(review.userId);
      return `
        <article class="review-card">
          <header>
            <div>
              <h3>${escapeHtml(user?.name || "Client")}</h3>
              <p>${formatDateLong(toDateInput(new Date(review.createdAt)))}</p>
            </div>
            <span class="rating">${review.rating} / 5</span>
          </header>
          <p>${escapeHtml(review.comment)}</p>
        </article>
      `;
    })
    .join("");
}

function renderHomePreview() {
  if (!elements.homeWeekPreview) return;

  const weekStart = startOfWeek(new Date());
  const defaultService = getReservableServices()[0];

  elements.homeWeekPreview.innerHTML = Array.from({ length: 7 }, (_, index) => {
    const date = addDays(weekStart, index);
    const dateInput = toDateInput(date);
    const plan = getDayPlan(dateInput);
    const slots = defaultService ? getAvailableSlots(dateInput, defaultService.id).slice(0, 2) : [];
    const body = plan.open && slots.length
      ? slots.map((slot) => `<span>${slot.start}</span>`).join("")
      : `<span>${escapeHtml(plan.note || "Ferme")}</span>`;

    return `
      <article class="mini-day">
        <strong>${dayNames[date.getDay()]}</strong>
        ${body}
      </article>
    `;
  }).join("");
}

function populateServiceSelect(preferredServiceId = elements.serviceSelect?.value) {
  if (!elements.serviceSelect) return;

  const reservableServices = getReservableServices();

  if (!reservableServices.length) {
    elements.serviceSelect.innerHTML = `<option value="">Aucun service disponible</option>`;
    clearSelectedSlot();
    return;
  }

  elements.serviceSelect.innerHTML = reservableServices
    .map((service) => `<option value="${service.id}">${escapeHtml(service.name)}</option>`)
    .join("");

  const selectedId = reservableServices.some((service) => service.id === preferredServiceId)
    ? preferredServiceId
    : reservableServices[0].id;
  elements.serviceSelect.value = selectedId;
}

function renderPlanner() {
  if (!elements.weekBoard || !elements.weekLabel) return;

  const weekEnd = addDays(visibleWeekStart, 6);
  const service = getSelectedService();
  const today = toDateInput(new Date());

  elements.weekLabel.textContent = `${formatShortDate(visibleWeekStart)} au ${formatShortDate(weekEnd)}`;

  elements.weekBoard.innerHTML = Array.from({ length: 7 }, (_, index) => {
    const date = addDays(visibleWeekStart, index);
    const dateInput = toDateInput(date);
    const dayPlan = getDayPlan(dateInput);
    const dayServices = getPlanServiceIds(dayPlan)
      .map((id) => getServiceById(id))
      .filter(Boolean);
    const serviceAvailable = Boolean(service && isServiceAvailableOnPlan(dayPlan, service.id));
    const slots = service && serviceAvailable ? getAvailableSlots(dateInput, service.id) : [];
    const isToday = dateInput === today;

    let slotHtml = "";
    if (!service) {
      slotHtml = `<p class="empty-state">Aucun service.</p>`;
    } else if (!dayPlan.open) {
      slotHtml = `<p class="empty-state">${escapeHtml(dayPlan.note || "Ferme")}</p>`;
    } else if (!serviceAvailable) {
      slotHtml = `<p class="empty-state">${escapeHtml(service.name)} indisponible ce jour.</p>`;
    } else if (!slots.length) {
      slotHtml = `<p class="empty-state">Complet</p>`;
    } else {
      slotHtml = slots
        .map((slot) => {
          const isSelected = isBlockSelected(dateInput, slot.start);
          return `
            <button class="slot-button${isSelected ? " is-selected" : ""}" type="button" data-date="${dateInput}" data-start="${slot.start}" data-end="${slot.end}">
              <strong>${slot.start}</strong>
              <span>${slot.end}</span>
            </button>
          `;
        })
        .join("");
    }

    return `
      <article class="day-card${isToday ? " is-today" : ""}">
        <header>
          <h3>${dayNames[date.getDay()]}</h3>
          <time datetime="${dateInput}">${formatDayNumber(date)}</time>
          <div class="day-services">
            ${dayServices.length ? dayServices.map((item) => `<span class="tiny-pill">${escapeHtml(getServiceShortName(item))}</span>`).join("") : `<span class="tiny-pill">Aucun service</span>`}
          </div>
        </header>
        <div class="slot-list">${slotHtml}</div>
      </article>
    `;
  }).join("");

  elements.weekBoard.querySelectorAll(".slot-button").forEach((button) => {
    button.addEventListener("click", () => {
      toggleSelectedBlock(button.dataset.date, button.dataset.start, button.dataset.end, elements.serviceSelect.value);
      renderPlanner();
      renderSelectedSlot();
    });
  });
}

function isBlockSelected(date, start) {
  return Boolean(
    selectedSlot &&
    selectedSlot.date === date &&
    selectedSlot.blocks.some((block) => block.start === start)
  );
}

function toggleSelectedBlock(date, start, end, serviceId) {
  const block = { start, end };

  if (!selectedSlot || selectedSlot.date !== date || selectedSlot.serviceId !== serviceId) {
    selectedSlot = { date, serviceId, blocks: [block] };
    setMessage(elements.bookingMessage, "");
    return;
  }

  const existingIndex = selectedSlot.blocks.findIndex((item) => item.start === start);
  if (existingIndex >= 0) {
    const nextBlocks = selectedSlot.blocks.filter((item) => item.start !== start);

    if (!nextBlocks.length) {
      clearSelectedSlot();
      return;
    }

    if (!areBlocksConsecutive(nextBlocks)) {
      setMessage(elements.bookingMessage, "Tu peux retirer seulement le premier ou le dernier creneau.", true);
      return;
    }

    selectedSlot.blocks = sortBlocks(nextBlocks);
    setMessage(elements.bookingMessage, "");
    return;
  }

  const nextBlocks = sortBlocks([...selectedSlot.blocks, block]);
  if (!areBlocksConsecutive(nextBlocks)) {
    setMessage(elements.bookingMessage, "Choisis des creneaux qui se suivent, sans trou entre les deux.", true);
    return;
  }

  selectedSlot.blocks = nextBlocks;
  setMessage(elements.bookingMessage, "");
}

function sortBlocks(blocks) {
  return [...blocks].sort((a, b) => timeToMinutes(a.start) - timeToMinutes(b.start));
}

function areBlocksConsecutive(blocks) {
  const ordered = sortBlocks(blocks);
  return ordered.every((block, index) => index === 0 || ordered[index - 1].end === block.start);
}

function getSelectedRange() {
  if (!selectedSlot || !selectedSlot.blocks.length) return null;

  const blocks = sortBlocks(selectedSlot.blocks);
  return {
    date: selectedSlot.date,
    serviceId: selectedSlot.serviceId,
    start: blocks[0].start,
    end: blocks.at(-1).end,
    blocks,
  };
}

function renderSelectedSlot() {
  if (!elements.selectedSlotCard) return;

  const selection = getSelectedRange();
  if (!selection) {
    elements.selectedSlotCard.innerHTML = `
      <strong>Aucun creneau choisi</strong>
      <span>Coche un ou plusieurs creneaux qui se suivent dans le planning.</span>
    `;
    return;
  }

  const service = getServiceById(selection.serviceId);
  const durationMinutes = getSelectionDuration(selection);
  const duration = formatDuration(durationMinutes);
  const price = calculateBookingPrice(service, durationMinutes);
  elements.selectedSlotCard.innerHTML = `
    <strong>${formatDateLong(selection.date)}</strong>
    <span>${selection.start} - ${selection.end} - ${escapeHtml(service?.name || "Service")} - ${duration}</span>
    <span>${escapeHtml(formatBookingPriceSummary(service, durationMinutes, price.total))}</span>
  `;
}

function startPlanningSync() {
  if (!canUseServerStorage()) return;

  window.addEventListener("focus", refreshPlanningFromServer);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) refreshPlanningFromServer();
  });

  window.setInterval(() => {
    if (!document.hidden) refreshPlanningFromServer();
  }, 20000);
}

async function refreshPlanningFromServer() {
  if (isPlanningSyncing || page !== "planning" || !canUseServerStorage()) return;

  isPlanningSyncing = true;
  const selectedServiceId = elements.serviceSelect?.value;
  const previousSelection = getSelectedRange();

  try {
    state = await loadState();
    currentUserId = loadCurrentUserId();
    applySiteSettings();
    renderSharedContent();
    populateServiceSelect(selectedServiceId);
    renderBookingAccountStatus();

    if (previousSelection && !isSelectionStillAvailable(previousSelection)) {
      clearSelectedSlot();
      setMessage(elements.bookingMessage, "Le planning a ete mis a jour. Choisis un autre creneau.", true);
    } else {
      renderSelectedSlot();
    }

    renderPlanner();
  } finally {
    isPlanningSyncing = false;
  }
}

function isSelectionStillAvailable(selection) {
  const service = getServiceById(selection.serviceId);
  if (!service || !areBlocksConsecutive(selection.blocks)) return false;

  const availableSlots = getAvailableSlots(selection.date, selection.serviceId);
  return selection.blocks.every((block) => (
    availableSlots.some((slot) => slot.start === block.start && slot.end === block.end)
  ));
}

function renderBookingAccountStatus() {
  if (!elements.bookingAccountStatus) return;

  const user = getCurrentUser();
  if (!user) {
    elements.bookingAccountStatus.innerHTML = `
      <strong>Compte obligatoire</strong>
      <span>Connecte-toi ou cree un compte avant de reserver.</span>
      <a href="account.html">Aller a la page Compte</a>
    `;
    return;
  }

  elements.bookingAccountStatus.innerHTML = `
    <strong>Connecte : ${escapeHtml(user.name)}</strong>
    <span>${escapeHtml(user.email)} - le nom, telephone et adresse du compte seront utilises pour la reservation.</span>
  `;
}

function clearSelectedSlot() {
  selectedSlot = null;
  renderSelectedSlot();
}

async function handleBookingSubmit(event) {
  event.preventDefault();

  const currentUser = getCurrentUser();
  if (!currentUser) {
    setMessage(elements.bookingMessage, "Connecte-toi ou cree un compte avant de reserver.", true);
    return;
  }

  const serviceArea = normalizeServiceCity(currentUser.city);
  if (!serviceArea) {
    setMessage(elements.bookingMessage, "Ajoute une ville desservie dans ton compte avant de reserver.", true);
    return;
  }

  const selection = getSelectedRange();
  if (!selection) {
    setMessage(elements.bookingMessage, "Choisis un creneau dans le planning.", true);
    return;
  }

  const service = getServiceById(selection.serviceId);
  if (!service) {
    setMessage(elements.bookingMessage, "Service indisponible.", true);
    return;
  }

  if (canUseServerStorage()) {
    state = await loadState();
  }

  const latestService = getServiceById(selection.serviceId);
  if (!latestService) {
    setMessage(elements.bookingMessage, "Service indisponible.", true);
    return;
  }

  const availableSlots = getAvailableSlots(selection.date, latestService.id);
  const stillAvailable = selection.blocks.every((block) => (
    availableSlots.some((slot) => slot.start === block.start && slot.end === block.end)
  ));

  if (!stillAvailable || !areBlocksConsecutive(selection.blocks)) {
    setMessage(elements.bookingMessage, "Un des creneaux vient d'etre pris ou la selection n'est pas consecutive.", true);
    clearSelectedSlot();
    renderPlanner();
    return;
  }

  const booking = {
    id: makeId(),
    userId: currentUser.id,
    serviceId: latestService.id,
    date: selection.date,
    start: selection.start,
    end: selection.end,
    blocks: selection.blocks,
    durationMinutes: getSelectionDuration(selection),
    name: currentUser.name,
    phone: currentUser.phone,
    address: currentUser.address,
    city: serviceArea.name,
    postalCode: serviceArea.postalCode,
    department: SERVICE_DEPARTMENT,
    region: SERVICE_REGION,
    country: SERVICE_COUNTRY,
    hourlyPrice: getHourlyPrice(latestService),
    currency: getServiceCurrency(latestService),
    totalPrice: calculateBookingPrice(latestService, getSelectionDuration(selection)).total,
    priceLabel: formatBookingPriceSummary(latestService, getSelectionDuration(selection)),
    note: elements.customerNote.value.trim(),
    status: "confirmed",
    createdAt: new Date().toISOString(),
  };

  const saved = await saveBooking(booking);
  if (!saved.ok) {
    setMessage(elements.bookingMessage, saved.message || "Ce creneau n'est plus disponible.", true);
    clearSelectedSlot();
    renderPlanner();
    return;
  }

  elements.bookingForm.reset();
  clearSelectedSlot();
  renderPlanner();
  renderBookingAccountStatus();
  setMessage(elements.bookingMessage, "Reservation envoyee.");
}

function renderAdmin() {
  applySiteSettings();
  renderSiteSettingsEditor();
  renderWeeklyEditor();
  renderSpecialHoursVisibility();
  renderSpecialServiceChoices();
  renderSpecialList();
  renderServicesEditor();
  renderBookingList();
  renderAnnouncementEditor();
  renderAdminUsers();
  renderAdminInbox();
  renderReviewModeration();
}

function renderSiteSettingsEditor() {
  if (!elements.siteSettingsForm) return;

  const settings = state.settings || clone(defaultState.settings);
  elements.siteNameSetting.value = settings.siteName || "";
  elements.autoTitlesSetting.checked = settings.autoTitles !== false;
  elements.homeTitleSetting.value = settings.homeTitle || "";
  elements.homeEyebrowSetting.value = settings.homeEyebrow || "";
  elements.homeSubtitleSetting.value = settings.homeSubtitle || "";
  elements.servicesTitleSetting.value = settings.servicesTitle || "";
  elements.planningTitleSetting.value = settings.planningTitle || "";
}

function handleSiteSettingsSubmit(event) {
  event.preventDefault();

  state.settings = {
    ...(state.settings || clone(defaultState.settings)),
    siteName: elements.siteNameSetting.value.trim() || "Services Exterieurs",
    autoTitles: elements.autoTitlesSetting.checked,
    homeTitle: elements.homeTitleSetting.value.trim() || "Services Exterieurs",
    homeEyebrow: elements.homeEyebrowSetting.value.trim() || "Tondeuse - Karcher - Rotofil",
    homeSubtitle: elements.homeSubtitleSetting.value.trim(),
    servicesTitle: elements.servicesTitleSetting.value.trim() || "Services disponibles",
    planningTitle: elements.planningTitleSetting.value.trim() || "Reservation par jour",
  };

  saveState();
  applySiteSettings();
  setMessage(elements.siteSettingsMessage, "Titres enregistres.");
}

function handleAnnouncementSubmit(event) {
  event.preventDefault();

  const announcement = {
    id: makeId(),
    title: elements.announcementTitle.value.trim(),
    text: elements.announcementText.value.trim(),
    active: elements.announcementActive.checked,
    createdAt: new Date().toISOString(),
  };

  state.announcements.unshift(announcement);
  if (announcement.active) {
    createNotificationsForAnnouncement(announcement);
  }
  saveState();
  elements.announcementForm.reset();
  elements.announcementActive.checked = true;
  setMessage(elements.announcementMessage, "Annonce ajoutee.");
  renderAnnouncementEditor();
}

function renderAnnouncementEditor() {
  if (!elements.announcementList) return;

  if (!state.announcements.length) {
    elements.announcementList.innerHTML = `<p class="empty-state">Aucune annonce.</p>`;
    return;
  }

  elements.announcementList.innerHTML = state.announcements
    .slice()
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map((announcement) => `
      <article class="announcement-card">
        <h3>${escapeHtml(announcement.title)}</h3>
        <p>${escapeHtml(announcement.text)}</p>
        <div class="booking-actions">
          <button class="small-button" type="button" data-toggle-announcement="${announcement.id}">
            ${announcement.active ? "Masquer" : "Afficher"}
          </button>
          <button class="small-button danger" type="button" data-delete-announcement="${announcement.id}">Supprimer</button>
        </div>
      </article>
    `)
    .join("");

  elements.announcementList.querySelectorAll("[data-toggle-announcement]").forEach((button) => {
    button.addEventListener("click", () => {
      const announcement = state.announcements.find((item) => item.id === button.dataset.toggleAnnouncement);
      if (!announcement) return;
      const wasActive = announcement.active;
      announcement.active = !announcement.active;
      if (!wasActive && announcement.active) {
        createNotificationsForAnnouncement(announcement);
      }
      saveState();
      renderAnnouncementEditor();
    });
  });

  elements.announcementList.querySelectorAll("[data-delete-announcement]").forEach((button) => {
    button.addEventListener("click", () => {
      if (!confirm("Supprimer cette annonce ?")) return;
      state.announcements = state.announcements.filter((item) => item.id !== button.dataset.deleteAnnouncement);
      saveState();
      renderAnnouncementEditor();
    });
  });
}

function handleAdminMessageSubmit(event) {
  event.preventDefault();

  const targetUserId = elements.adminMessageUser.value;
  const title = elements.adminMessageTitle.value.trim();
  const text = elements.adminMessageText.value.trim();

  if (!title || !text) {
    setMessage(elements.adminMessageStatus, "Ajoute un titre et un message.", true);
    return;
  }

  const targets = targetUserId === "all"
    ? state.users
    : state.users.filter((user) => user.id === targetUserId);

  if (!targets.length) {
    setMessage(elements.adminMessageStatus, "Aucun compte client selectionne.", true);
    return;
  }

  targets.forEach((user) => {
    createUserNotification(user.id, {
      title,
      text,
      source: "admin-message",
    });
  });

  saveState();
  elements.adminMessageForm.reset();
  renderAdminUsers();
  setMessage(elements.adminMessageStatus, `Message envoye a ${targets.length} client${targets.length > 1 ? "s" : ""}.`);
}

function renderAdminUsers() {
  renderAdminMessageRecipients();
  renderAdminUsersList();
}

function renderAdminMessageRecipients() {
  if (!elements.adminMessageUser) return;

  if (!state.users.length) {
    elements.adminMessageUser.innerHTML = `<option value="">Aucun compte client</option>`;
    elements.adminMessageUser.disabled = true;
    return;
  }

  elements.adminMessageUser.disabled = false;
  elements.adminMessageUser.innerHTML = [
    `<option value="all">Tous les clients</option>`,
    ...state.users
      .slice()
      .sort((a, b) => String(a.name).localeCompare(String(b.name)))
      .map((user) => `<option value="${user.id}">${escapeHtml(user.name || user.email)} - ${escapeHtml(user.email)}</option>`),
  ].join("");
}

function renderAdminUsersList() {
  if (!elements.adminUsersList) return;

  if (!state.users.length) {
    elements.adminUsersList.innerHTML = `<p class="empty-state">Aucun compte client cree pour le moment.</p>`;
    if (elements.adminUsersCount) elements.adminUsersCount.textContent = "0 compte";
    return;
  }

  const query = normalizeSearch(elements.adminUserSearch?.value || "");
  const users = state.users
    .slice()
    .sort((a, b) => String(a.name).localeCompare(String(b.name)))
    .filter((user) => userMatchesAdminSearch(user, query));

  if (elements.adminUsersCount) {
    const total = state.users.length;
    elements.adminUsersCount.textContent = query
      ? `${users.length} resultat${users.length > 1 ? "s" : ""} sur ${total}`
      : `${total} compte${total > 1 ? "s" : ""}`;
  }

  if (!users.length) {
    elements.adminUsersList.innerHTML = `<p class="empty-state">Aucun compte ne correspond a cette recherche.</p>`;
    return;
  }

  elements.adminUsersList.innerHTML = users
    .map((user) => {
      const bookingCount = state.bookings.filter((booking) => booking.userId === user.id).length;
      const confirmedCount = state.bookings.filter((booking) => (
        booking.userId === user.id && booking.status === "confirmed"
      )).length;
      const unreadCount = state.notifications.filter((notification) => (
        notification.userId === user.id && !notification.read
      )).length;

      return `
        <article class="user-card">
          <header>
            <div>
              <h3>${escapeHtml(user.name || "Client")}</h3>
              <p>${escapeHtml(user.email || "")}</p>
            </div>
            <span class="badge">${unreadCount} non lu${unreadCount > 1 ? "s" : ""}</span>
          </header>
          <p>${escapeHtml(formatUserLocation(user))}</p>
          <p>${escapeHtml(user.phone || "Telephone non renseigne")} - ${escapeHtml(user.address || "Adresse non renseignee")}</p>
          <div class="user-meta">
            <span class="pill">${bookingCount} reservation${bookingCount > 1 ? "s" : ""}</span>
            <span class="pill">${confirmedCount} a venir</span>
            <span class="pill price">Compte cree le ${formatDateLong(toDateInput(new Date(user.createdAt || Date.now())))}</span>
          </div>
          <button class="small-button" type="button" data-message-user="${user.id}">Ecrire a ce client</button>
        </article>
      `;
    })
    .join("");

  elements.adminUsersList.querySelectorAll("[data-message-user]").forEach((button) => {
    button.addEventListener("click", () => {
      elements.adminMessageUser.value = button.dataset.messageUser;
      elements.adminMessageTitle.focus();
      setMessage(elements.adminMessageStatus, "Client selectionne.");
    });
  });
}

function userMatchesAdminSearch(user, query) {
  if (!query) return true;

  const searchable = [
    user.name,
    user.email,
    user.phone,
    user.address,
    user.city,
    user.postalCode,
    user.department,
    user.region,
    user.country,
    formatDateLong(toDateInput(new Date(user.createdAt || Date.now()))),
  ].map(normalizeSearch).join(" ");

  return searchable.includes(query);
}

function getServiceAreaPayload(city) {
  return {
    city: city.name,
    postalCode: city.postalCode,
    department: SERVICE_DEPARTMENT,
    region: SERVICE_REGION,
    country: SERVICE_COUNTRY,
  };
}

function normalizeServiceCity(value) {
  const normalized = normalizeSearch(value);
  return SERVICE_CITIES.find((city) => normalizeSearch(city.name) === normalized) || null;
}

function formatUserLocation(user) {
  const city = normalizeServiceCity(user.city);
  if (!city) return "Ville desservie non renseignee";
  return `${city.name} ${city.postalCode} - ${SERVICE_DEPARTMENT}, ${SERVICE_REGION}, ${SERVICE_COUNTRY}`;
}

function formatBookingLocation(booking) {
  const city = normalizeServiceCity(booking.city);
  if (!city) return "Ville non renseignee";
  return `${city.name} ${booking.postalCode || city.postalCode} - ${booking.department || SERVICE_DEPARTMENT}, ${booking.region || SERVICE_REGION}, ${booking.country || SERVICE_COUNTRY}`;
}

function renderAdminInbox() {
  if (!elements.adminInboxList) return;

  const messages = (state.adminMessages || [])
    .slice()
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  if (!messages.length) {
    elements.adminInboxList.innerHTML = `<p class="empty-state">Aucun message client pour le moment.</p>`;
    return;
  }

  elements.adminInboxList.innerHTML = messages
    .map((message) => {
      const user = getUserById(message.userId);
      return `
        <article class="message-card${message.status === "open" ? " is-open" : ""}">
          <header>
            <div>
              <h3>${escapeHtml(message.subject)}</h3>
              <p>${escapeHtml(user?.name || "Client supprime")} - ${escapeHtml(user?.email || "Compte inconnu")}</p>
            </div>
            <span class="badge ${message.status === "closed" ? "done" : ""}">${message.status === "closed" ? "Traite" : "A traiter"}</span>
          </header>
          <p>${escapeHtml(message.text)}</p>
          <span>${formatDateTime(new Date(message.createdAt))}</span>
          <div class="booking-actions">
            ${user ? `<button class="small-button" type="button" data-reply-admin-message="${message.id}">Repondre</button>` : ""}
            <button class="small-button" type="button" data-toggle-admin-message="${message.id}">
              ${message.status === "closed" ? "Rouvrir" : "Marquer traite"}
            </button>
          </div>
        </article>
      `;
    })
    .join("");

  elements.adminInboxList.querySelectorAll("[data-toggle-admin-message]").forEach((button) => {
    button.addEventListener("click", () => {
      const message = state.adminMessages.find((item) => item.id === button.dataset.toggleAdminMessage);
      if (!message) return;
      message.status = message.status === "closed" ? "open" : "closed";
      saveState();
      renderAdminInbox();
    });
  });

  elements.adminInboxList.querySelectorAll("[data-reply-admin-message]").forEach((button) => {
    button.addEventListener("click", () => {
      const message = state.adminMessages.find((item) => item.id === button.dataset.replyAdminMessage);
      if (!message) return;
      elements.adminMessageUser.value = message.userId;
      elements.adminMessageTitle.value = `Re: ${message.subject}`;
      elements.adminMessageText.focus();
      setMessage(elements.adminMessageStatus, "Client selectionne pour repondre.");
    });
  });
}

function createUserNotification(userId, notification) {
  state.notifications.unshift({
    id: makeId(),
    userId,
    announcementId: notification.announcementId || null,
    title: notification.title,
    text: notification.text,
    source: notification.source || "admin",
    read: false,
    createdAt: new Date().toISOString(),
  });
}

function createNotificationsForAnnouncement(announcement) {
  state.users.forEach((user) => {
    const alreadyExists = state.notifications.some((notification) => (
      notification.userId === user.id && notification.announcementId === announcement.id
    ));
    if (alreadyExists) return;

    createUserNotification(user.id, {
      title: announcement.title,
      text: announcement.text,
      source: "announcement",
      announcementId: announcement.id,
    });
  });
}

function createActiveAnnouncementNotificationsForUser(userId) {
  state.announcements
    .filter((announcement) => announcement.active)
    .forEach((announcement) => {
      const alreadyExists = state.notifications.some((notification) => (
        notification.userId === userId && notification.announcementId === announcement.id
      ));

      if (!alreadyExists) {
        createUserNotification(userId, {
          title: announcement.title,
          text: announcement.text,
          source: "announcement",
          announcementId: announcement.id,
        });
      }
    });
}

async function handleLogin(event) {
  event.preventDefault();

  if (canUseServerStorage()) {
    try {
      const response = await fetch(makeApiUrl("/api/admin/login"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password: elements.adminPassword.value }),
      });
      const result = await response.json().catch(() => ({}));

      if (!response.ok) {
        setMessage(elements.loginMessage, result.error || "Mot de passe incorrect.", true);
        return;
      }

      adminToken = result.adminToken;
      state = mergeState(defaultState, result.state || state);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      elements.adminLogin.hidden = true;
      elements.adminDashboard.hidden = false;
      elements.adminPassword.value = "";
      setMessage(elements.loginMessage, "");
      renderAdmin();
      return;
    } catch {
      setMessage(elements.loginMessage, "Serveur indisponible.", true);
      return;
    }
  }

  if (elements.adminPassword.value === state.adminPassword) {
    elements.adminLogin.hidden = true;
    elements.adminDashboard.hidden = false;
    elements.adminPassword.value = "";
    setMessage(elements.loginMessage, "");
    renderAdmin();
  } else {
    setMessage(elements.loginMessage, "Mot de passe incorrect.", true);
  }
}

function renderWeeklyEditor() {
  if (!elements.weeklyEditor) return;

  elements.weeklyEditor.innerHTML = dayOrder
    .map((day) => {
      const plan = state.weekly[day] || { open: false, ranges: [] };
      const first = plan.ranges[0] || { start: "09:00", end: "12:00" };
      const second = plan.ranges[1] || { start: "14:00", end: "18:00" };
      const serviceControls = renderServiceAvailabilityControls(getPlanServiceIds(plan), "weekly");

      return `
        <div class="weekday-row" data-day="${day}">
          <strong>${dayNames[day]}</strong>
          <label class="switch-field">
            <input type="checkbox" data-field="open" ${plan.open ? "checked" : ""} />
            Ouvert
          </label>
          <label class="field">
            <span>Debut 1</span>
            <input type="time" data-field="start1" value="${first.start}" />
          </label>
          <label class="field">
            <span>Fin 1</span>
            <input type="time" data-field="end1" value="${first.end}" />
          </label>
          <label class="field">
            <span>Debut 2</span>
            <input type="time" data-field="start2" value="${second.start}" />
          </label>
          <label class="field">
            <span>Fin 2</span>
            <input type="time" data-field="end2" value="${second.end}" />
          </label>
          <div class="service-availability">
            <span class="kicker">Services disponibles</span>
            ${serviceControls}
            <button class="small-button" type="button" data-select-services="all">Tout</button>
            <button class="small-button" type="button" data-select-services="none">Aucun</button>
          </div>
        </div>
      `;
    })
    .join("");

  elements.weeklyEditor.querySelectorAll("[data-select-services]").forEach((button) => {
    button.addEventListener("click", () => {
      const row = button.closest(".weekday-row");
      const checked = button.dataset.selectServices === "all";
      row.querySelectorAll('[data-service]').forEach((checkbox) => {
        checkbox.checked = checked && !checkbox.disabled;
      });
    });
  });
}

function saveWeeklySchedule() {
  const nextWeekly = {};

  elements.weeklyEditor.querySelectorAll(".weekday-row").forEach((row) => {
    const day = row.dataset.day;
    const open = row.querySelector('[data-field="open"]').checked;
    const ranges = [
      {
        start: row.querySelector('[data-field="start1"]').value,
        end: row.querySelector('[data-field="end1"]').value,
      },
      {
        start: row.querySelector('[data-field="start2"]').value,
        end: row.querySelector('[data-field="end2"]').value,
      },
    ].filter(isValidRange);
    const services = Array.from(row.querySelectorAll('[data-service]:checked'))
      .map((checkbox) => checkbox.dataset.service);

    nextWeekly[day] = { open, ranges: open ? ranges : [], services: open ? services : [] };
  });

  state.weekly = nextWeekly;
  saveState();
  renderAdmin();
}

function handleSpecialDaySubmit(event) {
  event.preventDefault();

  const date = elements.specialDate.value;
  const type = elements.specialType.value;
  const note = elements.specialNote.value.trim();

  if (type === "closed") {
    state.specialDays[date] = {
      open: false,
      ranges: [],
      note: note || "Absent / ferme",
    };
  } else {
    const range = { start: elements.specialStart.value, end: elements.specialEnd.value };
    if (!isValidRange(range)) return;
    const services = Array.from(elements.specialServices.querySelectorAll('[data-service]:checked'))
      .map((checkbox) => checkbox.dataset.service);

    state.specialDays[date] = {
      open: true,
      ranges: [range],
      services,
      note,
    };
  }

  saveState();
  elements.specialDayForm.reset();
  elements.specialType.value = "closed";
  elements.specialStart.value = "09:00";
  elements.specialEnd.value = "12:00";
  renderAdmin();
}

function renderSpecialHoursVisibility() {
  if (!elements.specialHours || !elements.specialType) return;
  elements.specialHours.hidden = elements.specialType.value !== "open";
  if (elements.specialServices) {
    elements.specialServices.hidden = elements.specialType.value !== "open";
  }
}

function renderSpecialServiceChoices() {
  if (!elements.specialServices) return;

  elements.specialServices.innerHTML = `
    <span>Services disponibles ce jour</span>
    ${renderServiceAvailabilityControls(getReservableServiceIds(), "special")}
    <button class="small-button" type="button" data-select-special-services="all">Tout</button>
    <button class="small-button" type="button" data-select-special-services="none">Aucun</button>
  `;

  elements.specialServices.querySelectorAll("[data-select-special-services]").forEach((button) => {
    button.addEventListener("click", () => {
      const checked = button.dataset.selectSpecialServices === "all";
      elements.specialServices.querySelectorAll('[data-service]').forEach((checkbox) => {
        checkbox.checked = checked && !checkbox.disabled;
      });
    });
  });
}

function renderSpecialList() {
  if (!elements.specialList) return;

  const entries = Object.entries(state.specialDays)
    .sort(([dateA], [dateB]) => dateA.localeCompare(dateB));

  if (!entries.length) {
    elements.specialList.innerHTML = `<p class="empty-state">Aucune date particuliere.</p>`;
    return;
  }

  elements.specialList.innerHTML = entries
    .map(([date, plan]) => {
      const label = plan.open
        ? plan.ranges.map((range) => `${range.start} - ${range.end}`).join(" / ")
        : "Absent / ferme";
      const serviceNames = getPlanServiceIds(plan)
        .map((id) => getServiceById(id)?.name)
        .filter(Boolean)
        .join(", ");

      return `
        <article class="special-item">
          <div>
            <strong>${formatDateLong(date)}</strong>
            <span>${escapeHtml(label)}${plan.open && serviceNames ? ` - ${escapeHtml(serviceNames)}` : ""}${plan.note ? ` - ${escapeHtml(plan.note)}` : ""}</span>
          </div>
          <button class="small-button danger" type="button" data-remove-special="${date}">Supprimer</button>
        </article>
      `;
    })
    .join("");

  elements.specialList.querySelectorAll("[data-remove-special]").forEach((button) => {
    button.addEventListener("click", () => {
      if (!confirm("Supprimer cette date particuliere ?")) return;
      delete state.specialDays[button.dataset.removeSpecial];
      saveState();
      renderAdmin();
    });
  });
}

function renderServicesEditor() {
  if (!elements.servicesEditor) return;

  elements.servicesEditor.innerHTML = getOrderedServices(state.services)
    .map((service) => `
      <div class="service-row" data-service="${service.id}">
        <label class="field">
          <span>Ordre</span>
          <input data-field="order" type="number" min="1" step="1" value="${Number(service.order) || 1}" />
        </label>
        <label class="field">
          <span>Nom</span>
          <input data-field="name" value="${escapeAttribute(service.name)}" />
        </label>
        <label class="field">
          <span>Titre court</span>
          <input data-field="shortName" value="${escapeAttribute(getServiceShortName(service))}" />
        </label>
        <label class="field">
          <span>Prix par heure</span>
          <input data-field="hourlyPrice" type="number" min="0" step="0.5" value="${getHourlyPrice(service)}" />
        </label>
        <label class="switch-field">
          <input type="checkbox" data-field="active" ${service.active === false ? "" : "checked"} />
          Visible
        </label>
        <label class="switch-field">
          <input type="checkbox" data-field="available" ${service.available === false ? "" : "checked"} />
          Reservable
        </label>
        <div class="service-actions">
          <button class="small-button" type="button" data-duplicate-service="${service.id}">Dupliquer</button>
          <button class="small-button danger" type="button" data-remove-service="${service.id}">Supprimer</button>
        </div>
        <label class="field description-field">
          <span>Description</span>
          <input data-field="description" value="${escapeAttribute(service.description || "")}" />
        </label>
      </div>
    `)
    .join("");

  elements.servicesEditor.querySelectorAll("[data-duplicate-service]").forEach((button) => {
    button.addEventListener("click", () => {
      const source = state.services.find((service) => service.id === button.dataset.duplicateService);
      if (!source) return;
      state.services.push({
        ...clone(source),
        id: `service-${Date.now()}`,
        name: `${source.name} copie`,
        shortName: `${getServiceShortName(source)} copie`,
        order: getNextServiceOrder(),
      });
      saveState();
      renderAdmin();
    });
  });

  elements.servicesEditor.querySelectorAll("[data-remove-service]").forEach((button) => {
    button.addEventListener("click", () => {
      if (state.services.length <= 1) return;
      if (!confirm("Supprimer ce service ?")) return;
      state.services = state.services.filter((service) => service.id !== button.dataset.removeService);
      saveState();
      renderAdmin();
    });
  });
}

function addService() {
  state.services.push({
    id: `service-${Date.now()}`,
    name: "Nouveau service",
    shortName: "Nouveau",
    hourlyPrice: DEFAULT_HOURLY_PRICE,
    currency: DEFAULT_CURRENCY,
    price: formatHourlyPrice({ hourlyPrice: DEFAULT_HOURLY_PRICE, currency: DEFAULT_CURRENCY }),
    order: getNextServiceOrder(),
    active: true,
    available: true,
    description: "Description a modifier.",
  });
  saveState();
  renderAdmin();
}

function saveServices() {
  const nextServices = [];

  elements.servicesEditor.querySelectorAll(".service-row").forEach((row) => {
    const id = row.dataset.service;
    const order = Number(row.querySelector('[data-field="order"]').value) || nextServices.length + 1;
    const name = row.querySelector('[data-field="name"]').value.trim();
    const shortName = row.querySelector('[data-field="shortName"]').value.trim();
    const hourlyPrice = normalizeHourlyPrice(row.querySelector('[data-field="hourlyPrice"]').value);
    const currency = DEFAULT_CURRENCY;
    const price = formatHourlyPrice({ hourlyPrice, currency });
    const description = row.querySelector('[data-field="description"]').value.trim();
    const active = row.querySelector('[data-field="active"]').checked;
    const available = row.querySelector('[data-field="available"]').checked;

    if (name) {
      nextServices.push({ id, name, shortName, order, hourlyPrice, currency, price, description, active, available });
    }
  });

  if (!nextServices.length) return;
  state.services = getOrderedServices(nextServices);
  saveState();
  renderAdmin();
}

function renderBookingList() {
  if (!elements.bookingList) return;

  const filterDate = elements.adminFilterDate.value;
  const filterStatus = elements.adminFilterStatus.value;
  const bookings = state.bookings
    .filter((booking) => !filterDate || booking.date === filterDate)
    .filter((booking) => filterStatus === "all" || booking.status === filterStatus)
    .sort((a, b) => `${a.date} ${a.start}`.localeCompare(`${b.date} ${b.start}`));

  if (!bookings.length) {
    elements.bookingList.innerHTML = `<p class="empty-state">Aucune reservation.</p>`;
    return;
  }

  elements.bookingList.innerHTML = bookings
    .map((booking) => {
      const service = getServiceById(booking.serviceId);
      const account = getUserById(booking.userId);
      const price = getBookingPriceInfo(booking, service);
      return `
        <article class="booking-card">
          <header>
            <div>
              <h3>${formatDateLong(booking.date)} - ${booking.start} - ${booking.end}</h3>
              <p>${escapeHtml(service?.name || "Service supprime")} - ${escapeHtml(booking.name)}</p>
            </div>
            <span class="badge ${booking.status}">${statusLabel(booking.status)}</span>
          </header>
          <p>${escapeHtml(booking.phone)} - ${escapeHtml(booking.address)}</p>
          <p>${escapeHtml(formatBookingLocation(booking))}</p>
          <p>${escapeHtml(price.label)}</p>
          ${account ? `<p>Compte : ${escapeHtml(account.email)}</p>` : `<p>Compte : reservation sans compte</p>`}
          ${booking.note ? `<p>${escapeHtml(booking.note)}</p>` : ""}
          <div class="booking-actions">
            <button class="small-button" type="button" data-status="${booking.id}" data-value="confirmed">Confirme</button>
            <button class="small-button" type="button" data-status="${booking.id}" data-value="done">Termine</button>
            <button class="small-button" type="button" data-status="${booking.id}" data-value="cancelled">Annule</button>
            <button class="small-button danger" type="button" data-delete="${booking.id}">Supprimer</button>
          </div>
        </article>
      `;
    })
    .join("");

  elements.bookingList.querySelectorAll("[data-status]").forEach((button) => {
    button.addEventListener("click", () => {
      const booking = state.bookings.find((item) => item.id === button.dataset.status);
      if (!booking) return;
      booking.status = button.dataset.value;
      saveState();
      renderAdmin();
    });
  });

  elements.bookingList.querySelectorAll("[data-delete]").forEach((button) => {
    button.addEventListener("click", () => {
      if (!confirm("Supprimer cette reservation ?")) return;
      state.bookings = state.bookings.filter((booking) => booking.id !== button.dataset.delete);
      saveState();
      renderAdmin();
    });
  });
}

function clearPastBookings() {
  if (!confirm("Supprimer les anciennes reservations terminees ou annulees ?")) return;
  const today = toDateInput(new Date());
  state.bookings = state.bookings.filter((booking) => {
    const isPast = booking.date < today;
    const canRemove = booking.status === "done" || booking.status === "cancelled";
    return !(isPast && canRemove);
  });
  saveState();
  renderAdmin();
}

async function handlePasswordChange(event) {
  event.preventDefault();
  const nextPassword = elements.newAdminPassword.value.trim();

  if (nextPassword.length < 4) {
    setMessage(elements.passwordMessage, "Minimum 4 caracteres.", true);
    return;
  }

  if (canUseServerStorage() && adminToken) {
    try {
      const response = await fetch(makeApiUrl("/api/admin/password"), {
        method: "POST",
        headers: getRemoteHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify({ password: nextPassword }),
      });
      const result = await response.json().catch(() => ({}));

      if (!response.ok) {
        setMessage(elements.passwordMessage, result.error || "Mot de passe non modifie.", true);
        return;
      }

      elements.passwordForm.reset();
      setMessage(elements.passwordMessage, "Mot de passe modifie.");
      return;
    } catch {
      setMessage(elements.passwordMessage, "Serveur indisponible.", true);
      return;
    }
  }

  state.adminPassword = nextPassword;
  saveState();
  elements.passwordForm.reset();
  setMessage(elements.passwordMessage, "Mot de passe modifie.");
}

async function handleAccountLogin(event) {
  event.preventDefault();

  const email = normalizeEmail(elements.loginEmail.value);
  const password = elements.loginPassword.value;

  if (canUseServerStorage()) {
    try {
      const response = await fetch(makeApiUrl("/api/auth/login"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const result = await response.json().catch(() => ({}));

      if (!response.ok) {
        setMessage(elements.accountLoginMessage, result.error || "Email ou mot de passe incorrect.", true);
        return;
      }

      applyRemoteSession(result, elements.rememberLogin?.checked !== false);
      elements.accountLoginForm.reset();
      renderAccountPage();
      return;
    } catch {
      setMessage(elements.accountLoginMessage, "Serveur indisponible.", true);
      return;
    }
  }

  const user = state.users.find((item) => item.email === email && item.password === password);

  if (!user) {
    setMessage(elements.accountLoginMessage, "Email ou mot de passe incorrect.", true);
    return;
  }

  setCurrentUser(user.id, elements.rememberLogin?.checked !== false);
  elements.accountLoginForm.reset();
  renderAccountPage();
}

async function handleAccountRegister(event) {
  event.preventDefault();

  const email = normalizeEmail(elements.registerEmail.value);
  const password = elements.registerPassword.value;

  if (password.length < 4) {
    setMessage(elements.accountRegisterMessage, "Mot de passe trop court.", true);
    return;
  }

  const userPayload = {
    name: elements.registerName.value.trim(),
    email,
    phone: elements.registerPhone.value.trim(),
    address: elements.registerAddress.value.trim(),
    city: elements.registerCity.value,
    password,
  };

  const serviceArea = normalizeServiceCity(userPayload.city);
  if (!serviceArea) {
    setMessage(elements.accountRegisterMessage, "Choisis une ville desservie.", true);
    return;
  }

  Object.assign(userPayload, getServiceAreaPayload(serviceArea));

  if (canUseServerStorage()) {
    try {
      const response = await fetch(makeApiUrl("/api/auth/register"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(userPayload),
      });
      const result = await response.json().catch(() => ({}));

      if (!response.ok) {
        setMessage(elements.accountRegisterMessage, result.error || "Compte impossible a creer.", true);
        return;
      }

      applyRemoteSession(result, elements.rememberRegister?.checked !== false);
      elements.accountRegisterForm.reset();
      renderAccountPage();
      return;
    } catch {
      setMessage(elements.accountRegisterMessage, "Serveur indisponible.", true);
      return;
    }
  }

  if (state.users.some((user) => user.email === email)) {
    setMessage(elements.accountRegisterMessage, "Un compte existe deja avec cet email.", true);
    return;
  }

  const user = {
    id: makeId(),
    name: userPayload.name,
    email: userPayload.email,
    phone: userPayload.phone,
    address: userPayload.address,
    city: userPayload.city,
    postalCode: userPayload.postalCode,
    department: userPayload.department,
    region: userPayload.region,
    country: userPayload.country,
    password,
    createdAt: new Date().toISOString(),
  };

  state.users.push(user);
  createActiveAnnouncementNotificationsForUser(user.id);
  saveState();
  setCurrentUser(user.id, elements.rememberRegister?.checked !== false);
  elements.accountRegisterForm.reset();
  renderAccountPage();
}

function handleLogout() {
  clearRemoteSession();
  setCurrentUser(null);
  renderAccountPage();
}

async function handleProfileUpdate(event) {
  event.preventDefault();

  const user = getCurrentUser();
  if (!user) return;

  const nextEmail = normalizeEmail(elements.profileEmail.value);
  const nextPassword = elements.profilePassword.value.trim();
  if (nextPassword) {
    if (nextPassword.length < 4) {
      setMessage(elements.profileMessage, "Minimum 4 caracteres pour le mot de passe.", true);
      return;
    }
  }

  const profilePayload = {
    name: elements.profileName.value.trim(),
    email: nextEmail,
    phone: elements.profilePhone.value.trim(),
    address: elements.profileAddress.value.trim(),
    city: elements.profileCity.value,
    password: nextPassword || undefined,
  };

  const serviceArea = normalizeServiceCity(profilePayload.city);
  if (!serviceArea) {
    setMessage(elements.profileMessage, "Choisis une ville desservie.", true);
    return;
  }

  Object.assign(profilePayload, getServiceAreaPayload(serviceArea));

  if (canUseServerStorage() && getUserToken()) {
    try {
      const response = await fetch(makeApiUrl("/api/users/me"), {
        method: "PUT",
        headers: getRemoteHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify(profilePayload),
      });
      const result = await response.json().catch(() => ({}));

      if (!response.ok) {
        setMessage(elements.profileMessage, result.error || "Profil non modifie.", true);
        return;
      }

      upsertStateUser(result.user);
      storeUserProfile(result.user);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      elements.profilePassword.value = "";
      setMessage(elements.profileMessage, "Profil mis a jour.");
      renderAccountPage();
      return;
    } catch {
      setMessage(elements.profileMessage, "Serveur indisponible.", true);
      return;
    }
  }

  const emailUsed = state.users.some((item) => item.id !== user.id && item.email === nextEmail);
  if (emailUsed) {
    setMessage(elements.profileMessage, "Cet email est deja utilise.", true);
    return;
  }

  user.name = profilePayload.name;
  user.email = profilePayload.email;
  user.phone = profilePayload.phone;
  user.address = profilePayload.address;
  user.city = profilePayload.city;
  user.postalCode = profilePayload.postalCode;
  user.department = profilePayload.department;
  user.region = profilePayload.region;
  user.country = profilePayload.country;

  if (nextPassword) {
    user.password = nextPassword;
  }

  saveState();
  elements.profilePassword.value = "";
  setMessage(elements.profileMessage, "Profil enregistre.");
  renderAccountPage();
}

async function handleAdminContactSubmit(event) {
  event.preventDefault();

  const user = getCurrentUser();
  if (!user) {
    setMessage(elements.adminContactMessage, "Connecte-toi pour envoyer un message a l'admin.", true);
    return;
  }

  const subject = elements.adminContactSubject.value.trim();
  const text = elements.adminContactText.value.trim();

  if (!subject || !text) {
    setMessage(elements.adminContactMessage, "Ajoute un sujet et un message.", true);
    return;
  }

  if (canUseServerStorage() && getUserToken()) {
    try {
      const response = await fetch(makeApiUrl("/api/admin-messages"), {
        method: "POST",
        headers: getRemoteHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify({ subject, text }),
      });
      const result = await response.json().catch(() => ({}));

      if (!response.ok) {
        setMessage(elements.adminContactMessage, result.error || "Message non envoye.", true);
        return;
      }

      state = mergeState(defaultState, result.state || state);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      elements.adminContactForm.reset();
      setMessage(elements.adminContactMessage, "Message envoye a l'admin.");
      return;
    } catch {
      setMessage(elements.adminContactMessage, "Serveur indisponible.", true);
      return;
    }
  }

  state.adminMessages.unshift({
    id: makeId(),
    userId: user.id,
    subject,
    text,
    status: "open",
    createdAt: new Date().toISOString(),
  });

  saveState();
  elements.adminContactForm.reset();
  setMessage(elements.adminContactMessage, "Message envoye a l'admin.");
}

function renderAccountPage() {
  if (!elements.authPanels || !elements.accountDashboard) return;

  const user = getCurrentUser();
  const isLogged = Boolean(user);
  elements.authPanels.hidden = isLogged;
  elements.accountDashboard.hidden = !isLogged;

  if (!user) return;

  elements.accountTitle.textContent = user.name || "Mon compte";
  elements.profileName.value = user.name || "";
  elements.profileEmail.value = user.email || "";
  elements.profilePhone.value = user.phone || "";
  elements.profileAddress.value = user.address || "";
  elements.profileCity.value = normalizeServiceCity(user.city)?.name || "";
  renderAccountReservations(user);
  renderAccountNotifications(user);
  renderAccountReviews(user);
}

function renderAccountReservations(user) {
  if (!elements.accountReservations) return;

  const bookings = state.bookings
    .filter((booking) => booking.userId === user.id)
    .sort((a, b) => `${a.date} ${a.start}`.localeCompare(`${b.date} ${b.start}`));

  if (!bookings.length) {
    elements.accountReservations.innerHTML = `<p class="empty-state">Aucune reservation pour le moment.</p>`;
    return;
  }

  elements.accountReservations.innerHTML = bookings
    .map((booking) => {
      const service = getServiceById(booking.serviceId);
      const cancellation = getCancellationInfo(booking);
      const price = getBookingPriceInfo(booking, service);
      return `
        <article class="booking-card">
          <header>
            <div>
              <h3>${formatDateLong(booking.date)} - ${booking.start} - ${booking.end}</h3>
              <p>${escapeHtml(service?.name || "Service")}</p>
            </div>
            <span class="badge ${booking.status}">${statusLabel(booking.status)}</span>
          </header>
          <p>${escapeHtml(price.label)}</p>
          ${booking.note ? `<p>${escapeHtml(booking.note)}</p>` : ""}
          ${cancellation.message ? `<p>${escapeHtml(cancellation.message)}</p>` : ""}
          ${cancellation.canCancel ? `<button class="small-button danger" type="button" data-cancel-user-booking="${booking.id}">Annuler ma reservation</button>` : ""}
        </article>
      `;
    })
    .join("");

  elements.accountReservations.querySelectorAll("[data-cancel-user-booking]").forEach((button) => {
    button.addEventListener("click", async () => {
      if (!confirm("Annuler cette reservation ?")) return;
      const result = await cancelUserBooking(button.dataset.cancelUserBooking);
      if (!result.ok) {
        alert(result.message || "Annulation impossible.");
      }
      renderAccountReservations(user);
    });
  });
}

async function cancelUserBooking(bookingId) {
  const user = getCurrentUser();
  if (!user) return { ok: false, message: "Connecte-toi pour annuler." };

  if (!canUseServerStorage()) {
    const booking = state.bookings.find((item) => item.id === bookingId);
    if (!booking || booking.userId !== user.id) {
      return { ok: false, message: "Reservation introuvable." };
    }
    if (!canClientCancelBooking(booking)) {
      return { ok: false, message: "Annulation impossible pour cette reservation." };
    }

    booking.status = "cancelled";
    saveState();
    return { ok: true };
  }

  try {
    const response = await fetch(makeApiUrl(`/api/bookings/${encodeURIComponent(bookingId)}/cancel`), {
      method: "POST",
      headers: getRemoteHeaders({ "Content-Type": "application/json" }),
      body: JSON.stringify({ userId: user.id }),
    });
    const result = await response.json().catch(() => ({}));

    if (!response.ok) {
      return { ok: false, message: result.error || "Annulation impossible." };
    }

    state = mergeState(defaultState, result.state || state);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    return { ok: true };
  } catch {
    return { ok: false, message: "Serveur indisponible, annulation non enregistree." };
  }
}

function getCancellationInfo(booking) {
  if (booking.status !== "confirmed") return { canCancel: false, message: "" };

  return {
    canCancel: canClientCancelBooking(booking),
    message: "Annulation possible depuis ton compte.",
  };
}

function canClientCancelBooking(booking) {
  return booking.status === "confirmed";
}

function getBookingStartDate(booking) {
  const date = parseDateInput(booking.date);
  if (!date || !booking.start) return null;

  const [hours, minutes] = booking.start.split(":").map(Number);
  if (!Number.isFinite(hours) || !Number.isFinite(minutes)) return null;

  date.setHours(hours, minutes, 0, 0);
  return date;
}

function renderAccountNotifications(user) {
  if (!elements.accountNotifications) return;

  const notifications = state.notifications
    .filter((notification) => notification.userId === user.id)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  if (!notifications.length) {
    elements.accountNotifications.innerHTML = `<p class="empty-state">Aucune notification.</p>`;
    return;
  }

  elements.accountNotifications.innerHTML = notifications
    .map((notification) => `
      <article class="notification-card${notification.read ? "" : " is-unread"}">
        <h3>${escapeHtml(notification.title)}</h3>
        <p>${escapeHtml(notification.text)}</p>
        <span class="badge">${notification.read ? "Lu" : "Nouveau"}</span>
      </article>
    `)
    .join("");
}

async function markAllNotificationsRead() {
  const user = getCurrentUser();
  if (!user) return;

  if (canUseServerStorage() && getUserToken()) {
    try {
      const response = await fetch(makeApiUrl("/api/users/me/notifications/read"), {
        method: "POST",
        headers: getRemoteHeaders(),
      });
      const result = await response.json().catch(() => ({}));

      if (response.ok) {
        state = mergeState(defaultState, result.state || state);
        localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
        renderAccountNotifications(user);
      }
      return;
    } catch {
      return;
    }
  }

  state.notifications.forEach((notification) => {
    if (notification.userId === user.id) {
      notification.read = true;
    }
  });

  saveState();
  renderAccountNotifications(user);
}

async function handleReviewSubmit(event) {
  event.preventDefault();

  const user = getCurrentUser();
  if (!user) {
    setMessage(elements.reviewMessage, "Connecte-toi pour laisser un avis.", true);
    return;
  }

  const comment = elements.reviewComment.value.trim();
  const rating = Number(elements.reviewRating.value);

  if (!comment || rating < 1 || rating > 5) {
    setMessage(elements.reviewMessage, "Ajoute une note et un commentaire.", true);
    return;
  }

  if (canUseServerStorage() && getUserToken()) {
    try {
      const response = await fetch(makeApiUrl("/api/reviews"), {
        method: "POST",
        headers: getRemoteHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify({ rating, comment }),
      });
      const result = await response.json().catch(() => ({}));

      if (!response.ok) {
        setMessage(elements.reviewMessage, result.error || "Avis non publie.", true);
        return;
      }

      state = mergeState(defaultState, result.state || state);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      elements.reviewForm.reset();
      elements.reviewRating.value = "5";
      setMessage(elements.reviewMessage, "Merci, ton avis est publie.");
      renderAccountReviews(user);
      return;
    } catch {
      setMessage(elements.reviewMessage, "Serveur indisponible.", true);
      return;
    }
  }

  state.reviews.unshift({
    id: makeId(),
    userId: user.id,
    rating,
    comment,
    status: "visible",
    createdAt: new Date().toISOString(),
  });

  saveState();
  elements.reviewForm.reset();
  elements.reviewRating.value = "5";
  setMessage(elements.reviewMessage, "Merci, ton avis est publie.");
  renderAccountReviews(user);
}

function renderAccountReviews(user) {
  if (!elements.accountReviews) return;

  const reviews = state.reviews
    .filter((review) => review.userId === user.id)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  if (!reviews.length) {
    elements.accountReviews.innerHTML = `<p class="empty-state">Tu n'as pas encore laisse d'avis.</p>`;
    return;
  }

  elements.accountReviews.innerHTML = reviews
    .map((review) => `
      <article class="review-card">
        <header>
          <div>
            <h3>Mon avis</h3>
            <p>${review.status === "hidden" ? "Masque par l'admin" : "Visible sur le site"}</p>
          </div>
          <span class="rating">${review.rating} / 5</span>
        </header>
        <p>${escapeHtml(review.comment)}</p>
      </article>
    `)
    .join("");
}

function renderReviewModeration() {
  if (!elements.adminReviewsList) return;

  if (!state.reviews.length) {
    elements.adminReviewsList.innerHTML = `<p class="empty-state">Aucun avis client.</p>`;
    return;
  }

  elements.adminReviewsList.innerHTML = state.reviews
    .slice()
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map((review) => {
      const user = getUserById(review.userId);
      return `
        <article class="review-card">
          <header>
            <div>
              <h3>${escapeHtml(user?.name || "Client supprime")}</h3>
              <p>${escapeHtml(user?.email || "Compte inconnu")}</p>
            </div>
            <span class="rating">${review.rating} / 5</span>
          </header>
          <p>${escapeHtml(review.comment)}</p>
          <div class="booking-actions">
            <button class="small-button" type="button" data-toggle-review="${review.id}">
              ${review.status === "hidden" ? "Afficher" : "Masquer"}
            </button>
            <button class="small-button danger" type="button" data-delete-review="${review.id}">Supprimer</button>
          </div>
        </article>
      `;
    })
    .join("");

  elements.adminReviewsList.querySelectorAll("[data-toggle-review]").forEach((button) => {
    button.addEventListener("click", () => {
      const review = state.reviews.find((item) => item.id === button.dataset.toggleReview);
      if (!review) return;
      review.status = review.status === "hidden" ? "visible" : "hidden";
      saveState();
      renderReviewModeration();
    });
  });

  elements.adminReviewsList.querySelectorAll("[data-delete-review]").forEach((button) => {
    button.addEventListener("click", () => {
      if (!confirm("Supprimer cet avis ?")) return;
      state.reviews = state.reviews.filter((review) => review.id !== button.dataset.deleteReview);
      saveState();
      renderReviewModeration();
    });
  });
}

function getAvailableSlots(date, serviceId) {
  const dayPlan = getDayPlan(date);
  if (!dayPlan.open) return [];
  if (serviceId && !isServiceAvailableOnPlan(dayPlan, serviceId)) return [];

  const slots = [];
  const step = BOOKING_BLOCK_MINUTES;

  dayPlan.ranges.forEach((range) => {
    const startMinutes = timeToMinutes(range.start);
    const endMinutes = timeToMinutes(range.end);

    for (let current = startMinutes; current + BOOKING_BLOCK_MINUTES <= endMinutes; current += step) {
      const start = minutesToTime(current);
      const end = minutesToTime(current + BOOKING_BLOCK_MINUTES);
      if (!hasBookingConflict(date, start, end)) {
        slots.push({ start, end });
      }
    }
  });

  return slots;
}

function hasBookingConflict(date, start, end) {
  const startMinutes = timeToMinutes(start);
  const endMinutes = timeToMinutes(end);

  return state.bookings.some((booking) => {
    if (booking.date !== date || !isBlockingBooking(booking)) return false;
    const bookingStart = timeToMinutes(booking.start) - BOOKING_BUFFER_MINUTES;
    const bookingEnd = timeToMinutes(booking.end) + BOOKING_BUFFER_MINUTES;
    return startMinutes < bookingEnd && endMinutes > bookingStart;
  });
}

function isBlockingBooking(booking) {
  return (booking?.status || "confirmed") === "confirmed";
}

function getDayPlan(date) {
  if (!date) return { open: false, ranges: [], note: "Date invalide" };
  if (state.specialDays[date]) return state.specialDays[date];

  const parsed = parseDateInput(date);
  if (!parsed) return { open: false, ranges: [], note: "Date invalide" };

  return state.weekly[parsed.getDay()] || { open: false, ranges: [] };
}

function getSelectedService() {
  return getServiceById(elements.serviceSelect?.value) || getReservableServices()[0] || null;
}

function getServiceById(id) {
  return state.services.find((service) => service.id === id);
}

function getCurrentUser() {
  if (canUseServerStorage() && !getUserToken()) return null;
  const storedProfile = loadStoredUserProfile();
  const user = state.users.find((item) => item.id === currentUserId) || null;
  if (storedProfile?.id === currentUserId) return { ...(user || {}), ...storedProfile };
  return user;
}

function getUserById(id) {
  return state.users.find((user) => user.id === id) || null;
}

function setCurrentUser(userId, remember = true) {
  currentUserId = userId;
  if (userId) {
    if (remember) {
      localStorage.setItem(CURRENT_USER_KEY, userId);
      sessionStorage.removeItem(CURRENT_USER_SESSION_KEY);
    } else {
      sessionStorage.setItem(CURRENT_USER_SESSION_KEY, userId);
      localStorage.removeItem(CURRENT_USER_KEY);
    }
  } else {
    localStorage.removeItem(CURRENT_USER_KEY);
    sessionStorage.removeItem(CURRENT_USER_SESSION_KEY);
  }
}

function loadCurrentUserId() {
  return localStorage.getItem(CURRENT_USER_KEY) || sessionStorage.getItem(CURRENT_USER_SESSION_KEY);
}

function getUserToken() {
  return localStorage.getItem(CURRENT_USER_TOKEN_KEY) || sessionStorage.getItem(CURRENT_USER_SESSION_TOKEN_KEY);
}

function getRemoteHeaders(extra = {}) {
  const headers = { ...extra };
  const userToken = getUserToken();
  if (userToken) headers["X-User-Token"] = userToken;
  if (adminToken) headers["X-Admin-Token"] = adminToken;
  return headers;
}

function applyRemoteSession(result, remember) {
  state = mergeState(defaultState, result.state || state);
  upsertStateUser(result.user);
  storeUserProfile(result.user);
  storeUserToken(result.userToken, remember);
  setCurrentUser(result.user.id, remember);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function storeUserToken(token, remember) {
  if (!token) return;
  if (remember) {
    localStorage.setItem(CURRENT_USER_TOKEN_KEY, token);
    sessionStorage.removeItem(CURRENT_USER_SESSION_TOKEN_KEY);
  } else {
    sessionStorage.setItem(CURRENT_USER_SESSION_TOKEN_KEY, token);
    localStorage.removeItem(CURRENT_USER_TOKEN_KEY);
  }
}

function clearRemoteSession() {
  localStorage.removeItem(CURRENT_USER_TOKEN_KEY);
  sessionStorage.removeItem(CURRENT_USER_SESSION_TOKEN_KEY);
  localStorage.removeItem(CURRENT_USER_PROFILE_KEY);
}

function loadStoredUserProfile() {
  try {
    const raw = localStorage.getItem(CURRENT_USER_PROFILE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function storeUserProfile(user) {
  if (!user) return;
  localStorage.setItem(CURRENT_USER_PROFILE_KEY, JSON.stringify(user));
}

function upsertStateUser(user) {
  if (!user?.id) return;
  const existingIndex = state.users.findIndex((item) => item.id === user.id);
  if (existingIndex === -1) {
    state.users.push(user);
  } else {
    state.users[existingIndex] = { ...state.users[existingIndex], ...user };
  }
}

function normalizeEmail(email) {
  return String(email).trim().toLowerCase();
}

function normalizeSearch(value) {
  return String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase();
}

function getReservableServices() {
  return getOrderedServices(state.services).filter((service) => isServiceReservable(service));
}

function getReservableServiceIds() {
  return getReservableServices().map((service) => service.id);
}

function getPublicServices() {
  return getOrderedServices(state.services).filter((service) => service.active !== false);
}

function getOrderedServices(services) {
  return [...services].sort((a, b) => {
    const orderA = Number(a.order) || 999;
    const orderB = Number(b.order) || 999;
    return orderA - orderB || String(a.name).localeCompare(String(b.name));
  });
}

function getNextServiceOrder() {
  return state.services.reduce((max, service) => Math.max(max, Number(service.order) || 0), 0) + 1;
}

function isServiceReservable(service) {
  return Boolean(service && service.active !== false && service.available !== false);
}

function getPlanServiceIds(plan) {
  if (!plan.open) return [];
  const reservableIds = getReservableServiceIds();
  const planServices = Array.isArray(plan.services) ? plan.services : reservableIds;
  return planServices.filter((id) => reservableIds.includes(id));
}

function isServiceAvailableOnPlan(plan, serviceId) {
  const service = getServiceById(serviceId);
  if (!isServiceReservable(service)) return false;
  return getPlanServiceIds(plan).includes(serviceId);
}

function renderServiceAvailabilityControls(selectedIds, context) {
  const selected = new Set(selectedIds);

  return state.services
    .map((service) => {
      const available = isServiceReservable(service);
      const checked = available && selected.has(service.id);
      return `
        <label class="check-chip${available ? "" : " is-disabled"}">
          <input type="checkbox" data-service="${service.id}" data-context="${context}" ${checked ? "checked" : ""} ${available ? "" : "disabled"} />
          ${escapeHtml(getServiceShortName(service))}
        </label>
      `;
    })
    .join("");
}

function getServiceShortName(service) {
  return service.shortName || shortServiceName(service.name);
}

function shortServiceName(name) {
  return String(name)
    .replace("Nettoyage ", "")
    .replace(" de pelouse", "")
    .replace(" / bordures", "");
}

function formatServiceList(names) {
  const cleanNames = names.filter(Boolean);
  if (!cleanNames.length) return "";
  if (cleanNames.length === 1) return cleanNames[0];
  if (cleanNames.length === 2) return `${cleanNames[0]} et ${cleanNames[1]}`;
  return `${cleanNames.slice(0, -1).join(", ")} et ${cleanNames.at(-1)}`;
}

function isValidRange(range) {
  return range.start && range.end && timeToMinutes(range.start) < timeToMinutes(range.end);
}

function timeToMinutes(value) {
  const [hours, minutes] = value.split(":").map(Number);
  return hours * 60 + minutes;
}

function minutesToTime(totalMinutes) {
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
}

function parseDateInput(date) {
  if (!date) return null;
  const [year, month, day] = date.split("-").map(Number);
  return new Date(year, month - 1, day);
}

function toDateInput(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function startOfWeek(date) {
  const copy = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const day = copy.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  copy.setDate(copy.getDate() + diff);
  return copy;
}

function addDays(date, days) {
  const copy = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  copy.setDate(copy.getDate() + days);
  return copy;
}

function formatDateLong(date) {
  const parsed = parseDateInput(date);
  if (!parsed) return "";
  return new Intl.DateTimeFormat("fr-FR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(parsed);
}

function formatShortDate(date) {
  return new Intl.DateTimeFormat("fr-FR", {
    day: "numeric",
    month: "long",
  }).format(date);
}

function formatDayNumber(date) {
  return new Intl.DateTimeFormat("fr-FR", {
    day: "numeric",
    month: "short",
  }).format(date);
}

function formatDateTime(date) {
  return new Intl.DateTimeFormat("fr-FR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

function statusLabel(status) {
  return {
    confirmed: "Confirme",
    done: "Termine",
    cancelled: "Annule",
  }[status] || "Confirme";
}

function formatDuration(minutes) {
  const total = Number(minutes) || 0;
  const hours = Math.floor(total / 60);
  const remainingMinutes = total % 60;

  if (hours && remainingMinutes) return `${hours}h${String(remainingMinutes).padStart(2, "0")}`;
  if (hours) return `${hours}h`;
  return `${remainingMinutes} min`;
}

function getSelectionDuration(selection) {
  if (!selection) return 0;
  return timeToMinutes(selection.end) - timeToMinutes(selection.start);
}

function normalizeHourlyPrice(value) {
  const amount = Number(String(value).replace(",", "."));
  if (!Number.isFinite(amount) || amount < 0) return DEFAULT_HOURLY_PRICE;
  return Math.round(amount * 100) / 100;
}

function getHourlyPrice(service) {
  if (!service) return DEFAULT_HOURLY_PRICE;
  if (service.hourlyPrice !== undefined && service.hourlyPrice !== null && service.hourlyPrice !== "") {
    return normalizeHourlyPrice(service.hourlyPrice);
  }

  const match = String(service.price || "").replace(",", ".").match(/\d+(\.\d+)?/);
  return match ? normalizeHourlyPrice(match[0]) : DEFAULT_HOURLY_PRICE;
}

function getServiceCurrency(service) {
  return service?.currency || DEFAULT_CURRENCY;
}

function calculateBookingPrice(service, durationMinutes) {
  const hourlyPrice = getHourlyPrice(service);
  const total = Math.round((hourlyPrice * Math.max(0, Number(durationMinutes) || 0) / 60) * 100) / 100;
  return {
    hourlyPrice,
    total,
    currency: getServiceCurrency(service),
  };
}

function formatMoney(amount, currency = DEFAULT_CURRENCY) {
  return `${formatNumber(amount)} ${currency}`;
}

function formatNumber(value) {
  const amount = Number(value) || 0;
  return Number.isInteger(amount) ? String(amount) : amount.toFixed(2).replace(/\.?0+$/, "");
}

function formatHourlyPrice(service) {
  return `${formatMoney(getHourlyPrice(service), getServiceCurrency(service))} / h`;
}

function formatBookingPriceSummary(service, durationMinutes, knownTotal = null) {
  const price = calculateBookingPrice(service, durationMinutes);
  const total = knownTotal ?? price.total;
  return `${formatDuration(durationMinutes)} x ${formatHourlyPrice(service)} = ${formatMoney(total, price.currency)}`;
}

function getBookingPriceInfo(booking, service) {
  const durationMinutes = Number(booking.durationMinutes) || (timeToMinutes(booking.end) - timeToMinutes(booking.start));
  const currency = booking.currency || getServiceCurrency(service);
  const total = booking.totalPrice !== undefined ? Number(booking.totalPrice) : calculateBookingPrice(service, durationMinutes).total;
  return {
    durationMinutes,
    total,
    currency,
    label: booking.priceLabel || formatBookingPriceSummary({ ...(service || {}), currency, hourlyPrice: booking.hourlyPrice ?? getHourlyPrice(service) }, durationMinutes, total),
  };
}

function setMessage(element, message, isError = false) {
  if (!element) return;
  element.textContent = message;
  element.classList.toggle("is-error", isError);
}

async function loadState() {
  if (canUseServerStorage()) {
    try {
      const response = await fetch(API_STATE_URL, {
        cache: "no-store",
        headers: getRemoteHeaders(),
      });
      if (response.ok) {
        const remoteState = await response.json();
        const merged = mergeState(defaultState, remoteState);
        localStorage.setItem(STORAGE_KEY, JSON.stringify(merged));
        return merged;
      }
    } catch {
      // The static file version still works without the server.
    }
  }

  try {
    const raw = localStorage.getItem(STORAGE_KEY) || localStorage.getItem(OLD_STORAGE_KEY);
    if (!raw) return clone(defaultState);
    return mergeState(defaultState, JSON.parse(raw));
  } catch {
    return clone(defaultState);
  }
}

function mergeState(base, saved) {
  const merged = {
    ...clone(base),
    ...saved,
    weekly: { ...clone(base.weekly), ...(saved.weekly || {}) },
    specialDays: saved.specialDays || {},
    bookings: saved.bookings || [],
    users: saved.users || [],
    announcements: saved.announcements || clone(base.announcements),
    notifications: saved.notifications || [],
    adminMessages: saved.adminMessages || [],
    reviews: saved.reviews || [],
    settings: { ...clone(base.settings), ...(saved.settings || {}) },
    services: saved.services?.length ? saved.services : clone(base.services),
  };

  merged.services = merged.services.map((service, index) => {
    const normalized = {
      description: "",
      hourlyPrice: DEFAULT_HOURLY_PRICE,
      currency: DEFAULT_CURRENCY,
      order: index + 1,
      active: true,
      available: true,
      ...service,
    };
    const hourlyPrice = getHourlyPrice(normalized);
    const currency = getServiceCurrency(normalized);

    return {
      ...normalized,
      hourlyPrice,
      currency,
      price: formatHourlyPrice({ hourlyPrice, currency }),
      shortName: normalized.shortName || shortServiceName(normalized.name || ""),
    };
  });

  const storedProfile = loadStoredUserProfile();
  if (storedProfile?.id) {
    const existingIndex = merged.users.findIndex((user) => user.id === storedProfile.id);
    if (existingIndex === -1) {
      merged.users.push(storedProfile);
    } else {
      merged.users[existingIndex] = { ...merged.users[existingIndex], ...storedProfile };
    }
  }

  return merged;
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));

  if (!canUseServerStorage()) return;

  const remoteState = clone(state);
  if (adminToken) delete remoteState.adminPassword;
  const payload = JSON.stringify(remoteState);
  fetch(API_STATE_URL, {
    method: "PUT",
    headers: getRemoteHeaders({ "Content-Type": "application/json" }),
    body: payload,
    keepalive: payload.length < 60000,
  }).catch(() => {
    // Local cache keeps the interface usable if the server is temporarily unreachable.
  });
}

async function saveBooking(booking) {
  if (!canUseServerStorage()) {
    state.bookings.push(booking);
    saveState();
    return { ok: true };
  }

  try {
    const response = await fetch(makeApiUrl("/api/bookings"), {
      method: "POST",
      headers: getRemoteHeaders({ "Content-Type": "application/json" }),
      body: JSON.stringify(booking),
    });

    const result = await response.json().catch(() => ({}));
    if (!response.ok) {
      return { ok: false, message: result.error || "Reservation impossible." };
    }

    state = mergeState(defaultState, result.state || state);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    return { ok: true };
  } catch {
    return { ok: false, message: "Serveur indisponible, reservation non enregistree." };
  }
}

function canUseServerStorage() {
  return Boolean(API_BASE_URL) || window.location.protocol !== "file:";
}

function makeApiUrl(path) {
  return API_BASE_URL ? `${API_BASE_URL}${path}` : path;
}

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function makeId() {
  if (window.crypto?.randomUUID) return window.crypto.randomUUID();
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function escapeAttribute(value) {
  return escapeHtml(value).replaceAll("`", "&#096;");
}
