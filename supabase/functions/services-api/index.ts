const STATE_ID = "main";
const SUPABASE_URL = Deno.env.get("SUPABASE_URL") || "";
const SUPABASE_KEY =
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ||
  Deno.env.get("SUPABASE_ANON_KEY") ||
  "";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-user-token, x-admin-token",
  "Access-Control-Allow-Methods": "GET, PUT, POST, OPTIONS",
  "Cache-Control": "no-store",
};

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

Deno.serve(async (request: Request) => {
  try {
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: corsHeaders });
    }

    if (!SUPABASE_URL || !SUPABASE_KEY) {
      return json({ error: "Configuration Supabase manquante." }, 500);
    }

    const apiPath = getApiPath(request.url);
    const state = await getState();
    const userSession = findSession(state, request.headers.get("X-User-Token"), "user");
    const adminSession = findSession(state, request.headers.get("X-Admin-Token"), "admin");

    if (apiPath === "/api/admin/login") {
      if (request.method !== "POST") return methodNotAllowed("POST");
      const payload = await readJson(request);
      if (!(await isValidAdminPassword(state, String(payload.password || "")))) {
        return json({ error: "Mot de passe incorrect." }, 403);
      }

      await migrateAdminPassword(state, String(payload.password || ""));
      const adminToken = createToken();
      state.sessions = [...(state.sessions || []), { token: adminToken, admin: true, createdAt: new Date().toISOString() }];
      await setState(state);
      return json({ ok: true, adminToken, state: sanitizeState(state, { admin: true }) });
    }

    if (apiPath === "/api/admin/password") {
      if (request.method !== "POST") return methodNotAllowed("POST");
      if (!adminSession) return json({ error: "Session admin invalide." }, 401);
      const payload = await readJson(request);
      const password = String(payload.password || "").trim();
      if (password.length < 4) return json({ error: "Minimum 4 caracteres." }, 400);

      state.adminPasswordHash = await hashSecret(password);
      delete state.adminPassword;
      await setState(state);
      return json({ ok: true });
    }

    if (apiPath === "/api/auth/login") {
      if (request.method !== "POST") return methodNotAllowed("POST");
      const payload = await readJson(request);
      const email = normalizeEmail(payload.email);
      const password = String(payload.password || "");
      const user = (state.users || []).find((item) => item.email === email);

      if (!user || !(await isValidUserPassword(user, password))) {
        return json({ error: "Email ou mot de passe incorrect." }, 403);
      }

      await migrateUserPassword(user, password);
      const userToken = createToken();
      state.sessions = [...(state.sessions || []), { token: userToken, userId: user.id, createdAt: new Date().toISOString() }];
      await setState(state);
      return json({ ok: true, userToken, user: sanitizeUser(user, true), state: sanitizeState(state, { userId: user.id }) });
    }

    if (apiPath === "/api/auth/register") {
      if (request.method !== "POST") return methodNotAllowed("POST");
      const payload = await readJson(request);
      const email = normalizeEmail(payload.email);
      const password = String(payload.password || "");

      if (!email || !String(payload.name || "").trim()) return json({ error: "Nom et email obligatoires." }, 400);
      if (password.length < 4) return json({ error: "Mot de passe trop court." }, 400);
      const serviceArea = normalizeServiceCity(payload.city);
      if (!serviceArea) return json({ error: "Cette ville n'est pas dans la zone desservie." }, 400);
      if ((state.users || []).some((user) => user.email === email)) {
        return json({ error: "Un compte existe deja avec cet email." }, 409);
      }

      const user = {
        id: createToken(),
        name: String(payload.name || "").trim(),
        email,
        phone: String(payload.phone || "").trim(),
        address: String(payload.address || "").trim(),
        ...getServiceAreaPayload(serviceArea),
        passwordHash: await hashSecret(password),
        createdAt: new Date().toISOString(),
      };

      state.users = [...(state.users || []), user];
      createActiveAnnouncementNotificationsForUser(state, user.id);
      const userToken = createToken();
      state.sessions = [...(state.sessions || []), { token: userToken, userId: user.id, createdAt: new Date().toISOString() }];
      await setState(state);
      return json({ ok: true, userToken, user: sanitizeUser(user, true), state: sanitizeState(state, { userId: user.id }) });
    }

    if (apiPath === "/api/users/me") {
      if (request.method !== "PUT") return methodNotAllowed("PUT");
      if (!userSession?.userId) return json({ error: "Connecte-toi a nouveau." }, 401);
      const user = (state.users || []).find((item) => item.id === userSession.userId);
      if (!user) return json({ error: "Compte introuvable." }, 404);

      const payload = await readJson(request);
      const email = normalizeEmail(payload.email);
      if (!email || !String(payload.name || "").trim()) return json({ error: "Nom et email obligatoires." }, 400);
      const serviceArea = normalizeServiceCity(payload.city);
      if (!serviceArea) return json({ error: "Cette ville n'est pas dans la zone desservie." }, 400);
      if ((state.users || []).some((item) => item.id !== user.id && item.email === email)) {
        return json({ error: "Cet email est deja utilise." }, 409);
      }

      user.name = String(payload.name || "").trim();
      user.email = email;
      user.phone = String(payload.phone || "").trim();
      user.address = String(payload.address || "").trim();
      Object.assign(user, getServiceAreaPayload(serviceArea));
      if (payload.password) {
        const password = String(payload.password);
        if (password.length < 4) return json({ error: "Minimum 4 caracteres pour le mot de passe." }, 400);
        user.passwordHash = await hashSecret(password);
        delete user.password;
      }

      await setState(state);
      return json({ ok: true, user: sanitizeUser(user, true), state: sanitizeState(state, { userId: user.id }) });
    }

    if (apiPath === "/api/users/me/notifications/read") {
      if (request.method !== "POST") return methodNotAllowed("POST");
      if (!userSession?.userId) return json({ error: "Connecte-toi a nouveau." }, 401);
      (state.notifications || []).forEach((notification) => {
        if (notification.userId === userSession.userId) notification.read = true;
      });
      await setState(state);
      return json({ ok: true, state: sanitizeState(state, { userId: userSession.userId }) });
    }

    if (apiPath === "/api/admin-messages") {
      if (request.method !== "POST") return methodNotAllowed("POST");
      if (!userSession?.userId) return json({ error: "Connecte-toi a nouveau." }, 401);
      const payload = await readJson(request);
      const subject = String(payload.subject || "").trim();
      const text = String(payload.text || "").trim();
      if (!subject || !text) return json({ error: "Ajoute un sujet et un message." }, 400);

      state.adminMessages = [
        { id: createToken(), userId: userSession.userId, subject, text, status: "open", createdAt: new Date().toISOString() },
        ...(state.adminMessages || []),
      ];
      await setState(state);
      return json({ ok: true, state: sanitizeState(state, { userId: userSession.userId }) });
    }

    if (apiPath === "/api/reviews") {
      if (request.method !== "POST") return methodNotAllowed("POST");
      if (!userSession?.userId) return json({ error: "Connecte-toi pour laisser un avis." }, 401);
      const payload = await readJson(request);
      const rating = Number(payload.rating);
      const comment = String(payload.comment || "").trim();
      if (!comment || rating < 1 || rating > 5) return json({ error: "Ajoute une note et un commentaire." }, 400);

      state.reviews = [
        { id: createToken(), userId: userSession.userId, rating, comment, status: "visible", createdAt: new Date().toISOString() },
        ...(state.reviews || []),
      ];
      await setState(state);
      return json({ ok: true, state: sanitizeState(state, { userId: userSession.userId }) });
    }

    const cancelMatch = apiPath.match(/^\/api\/bookings\/([^/]+)\/cancel$/);
    if (cancelMatch) {
      if (request.method !== "POST") return methodNotAllowed("POST");
      if (!userSession?.userId) return json({ error: "Connecte-toi a nouveau." }, 401);

      const bookingId = decodeURIComponent(cancelMatch[1]);
      const booking = (state.bookings || []).find((item) => item.id === bookingId);
      if (!booking) return json({ error: "Reservation introuvable." }, 404);
      if (booking.userId !== userSession.userId) return json({ error: "Annulation non autorisee." }, 403);
      if (!canClientCancelBooking(booking)) {
        return json({ error: "Annulation impossible pour cette reservation." }, 409);
      }

      booking.status = "cancelled";
      booking.cancelledAt = new Date().toISOString();
      await setState(state);
      return json({ ok: true, state: sanitizeState(state, { userId: userSession.userId }) });
    }

    if (apiPath === "/api/bookings") {
      if (request.method !== "POST") return methodNotAllowed("POST");
      if (!userSession?.userId) return json({ error: "Connecte-toi a nouveau." }, 401);

      const booking = await readJson(request) as Booking;
      const user = (state.users || []).find((item) => item.id === userSession.userId);
      if (!user) return json({ error: "Compte introuvable." }, 404);
      const serviceArea = normalizeServiceCity(user.city);
      if (!serviceArea) return json({ error: "Ajoute une ville desservie dans ton compte avant de reserver." }, 400);
      const service = (state.services || []).find((item) => item.id === booking.serviceId);
      if (!service) return json({ error: "Service indisponible." }, 400);

      booking.userId = userSession.userId;
      booking.name = user.name;
      booking.phone = user.phone || "";
      booking.address = user.address || "";
      Object.assign(booking, getServiceAreaPayload(serviceArea));

      if (!isValidBooking(booking)) return json({ error: "Reservation invalide." }, 400);
      if (hasBookingConflict(state.bookings || [], booking.date, booking.start, booking.end)) {
        return json({ error: "Ce creneau est deja reserve ou trop proche d'une autre reservation." }, 409);
      }

      applyBookingPrice(booking, service);
      state.bookings = [...(state.bookings || []), booking];
      await setState(state);
      return json({ ok: true, state: sanitizeState(state, { userId: userSession.userId }) });
    }

    if (apiPath !== "/api/state") {
      return json({ error: "API route not found" }, 404);
    }

    if (request.method === "GET") {
      return json(sanitizeState(state, adminSession ? { admin: true } : { userId: userSession?.userId }));
    }

    if (request.method === "PUT") {
      if (!adminSession) return json({ error: "Session admin invalide." }, 401);
      const nextState = await readJson(request) as SiteState;
      await setState(mergeSensitiveState(state, nextState));
      return json({ ok: true });
    }

    return methodNotAllowed("GET, PUT");
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : "Erreur serveur." }, 500);
  }
});

type Booking = {
  id: string;
  userId: string;
  serviceId: string;
  date: string;
  start: string;
  end: string;
  status?: string;
  cancelledAt?: string;
  blocks?: Array<{ start: string; end: string }>;
  [key: string]: unknown;
};

type User = {
  id: string;
  name: string;
  email: string;
  phone?: string;
  address?: string;
  city?: string;
  postalCode?: string;
  department?: string;
  region?: string;
  country?: string;
  password?: string;
  passwordHash?: string;
  createdAt?: string;
  [key: string]: unknown;
};

type Service = {
  id: string;
  hourlyPrice?: number | string;
  currency?: string;
  price?: string;
  [key: string]: unknown;
};

type Session = {
  token: string;
  userId?: string;
  admin?: boolean;
  createdAt: string;
};

type SiteState = {
  adminPassword?: string;
  adminPasswordHash?: string;
  users?: User[];
  services?: Service[];
  bookings?: Booking[];
  notifications?: Array<Record<string, unknown>>;
  adminMessages?: Array<Record<string, unknown>>;
  announcements?: Array<Record<string, unknown>>;
  reviews?: Array<Record<string, unknown>>;
  sessions?: Session[];
  [key: string]: unknown;
};

function getApiPath(requestUrl: string) {
  const pathname = new URL(requestUrl).pathname;
  const marker = "/services-api";
  const index = pathname.indexOf(marker);
  if (index === -1) return pathname || "/";
  return pathname.slice(index + marker.length) || "/";
}

async function readJson(request: Request) {
  return await request.json().catch(() => ({}));
}

async function getState(): Promise<SiteState> {
  const response = await supabaseFetch(`/rest/v1/services_site_state?id=eq.${STATE_ID}&select=data`, {
    method: "GET",
  });

  if (!response.ok) throw new Error("Lecture des donnees impossible.");
  const rows = await response.json();
  return normalizeState(rows[0]?.data || {});
}

async function setState(state: SiteState) {
  const response = await supabaseFetch("/rest/v1/services_site_state", {
    method: "POST",
    headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
    body: JSON.stringify({
      id: STATE_ID,
      data: normalizeState(state),
      updated_at: new Date().toISOString(),
    }),
  });

  if (!response.ok) throw new Error("Enregistrement des donnees impossible.");
}

function normalizeState(state: SiteState): SiteState {
  return {
    ...state,
    users: Array.isArray(state.users) ? state.users : [],
    services: Array.isArray(state.services) ? state.services : [],
    bookings: Array.isArray(state.bookings) ? state.bookings : [],
    notifications: Array.isArray(state.notifications) ? state.notifications : [],
    adminMessages: Array.isArray(state.adminMessages) ? state.adminMessages : [],
    announcements: Array.isArray(state.announcements) ? state.announcements : [],
    reviews: Array.isArray(state.reviews) ? state.reviews : [],
    sessions: Array.isArray(state.sessions) ? state.sessions : [],
  };
}

function mergeSensitiveState(stored: SiteState, nextState: SiteState): SiteState {
  const storedUsers = new Map((stored.users || []).map((user) => [user.id, user]));
  const users = (nextState.users || []).map((user) => {
    const previous = storedUsers.get(user.id);
    return {
      ...user,
      ...(previous?.password ? { password: previous.password } : {}),
      ...(previous?.passwordHash ? { passwordHash: previous.passwordHash } : {}),
    };
  });

  return {
    ...nextState,
    users,
    sessions: stored.sessions || [],
    ...(stored.adminPassword ? { adminPassword: stored.adminPassword } : {}),
    ...(stored.adminPasswordHash ? { adminPasswordHash: stored.adminPasswordHash } : {}),
  };
}

function sanitizeState(state: SiteState, context: { admin?: boolean; userId?: string } = {}) {
  const currentUserId = context.userId;
  const admin = context.admin === true;
  const copy: SiteState = {
    ...state,
    users: (state.users || []).map((user) => sanitizeUser(user, admin || user.id === currentUserId)),
    bookings: admin ? (state.bookings || []) : (state.bookings || []).map(sanitizeBooking),
    notifications: admin
      ? (state.notifications || [])
      : (state.notifications || []).filter((notification) => notification.userId === currentUserId),
    adminMessages: admin
      ? (state.adminMessages || [])
      : (state.adminMessages || []).filter((message) => message.userId === currentUserId),
  };

  delete copy.adminPassword;
  delete copy.adminPasswordHash;
  delete copy.sessions;
  return copy;
}

function sanitizeUser(user: User, full = false) {
  if (full) {
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      phone: user.phone || "",
      address: user.address || "",
      city: user.city || "",
      postalCode: user.postalCode || "",
      department: user.department || "",
      region: user.region || "",
      country: user.country || "",
      createdAt: user.createdAt,
    };
  }

  return {
    id: user.id,
    name: user.name,
  };
}

function sanitizeBooking(booking: Booking) {
  return {
    id: booking.id,
    userId: booking.userId,
    serviceId: booking.serviceId,
    date: booking.date,
    start: booking.start,
    end: booking.end,
    blocks: booking.blocks || [],
    status: booking.status || "confirmed",
    durationMinutes: booking.durationMinutes,
    hourlyPrice: booking.hourlyPrice,
    currency: booking.currency,
    totalPrice: booking.totalPrice,
    priceLabel: booking.priceLabel,
    createdAt: booking.createdAt,
  };
}

function findSession(state: SiteState, token: string | null, type: "user" | "admin") {
  if (!token) return null;
  const session = (state.sessions || []).find((item) => item.token === token);
  if (!session) return null;
  if (type === "admin") return session.admin ? session : null;
  return session.userId && !session.admin ? session : null;
}

async function isValidUserPassword(user: User, password: string) {
  if (!password) return false;
  if (user.passwordHash && user.passwordHash === await hashSecret(password)) return true;
  return Boolean(user.password && user.password === password);
}

async function migrateUserPassword(user: User, password: string) {
  if (!user.passwordHash) user.passwordHash = await hashSecret(password);
  delete user.password;
}

async function isValidAdminPassword(state: SiteState, password: string) {
  if (!password) return false;
  if (state.adminPasswordHash && state.adminPasswordHash === await hashSecret(password)) return true;
  return Boolean(state.adminPassword && state.adminPassword === password);
}

async function migrateAdminPassword(state: SiteState, password: string) {
  if (!state.adminPasswordHash) state.adminPasswordHash = await hashSecret(password);
  delete state.adminPassword;
}

function createActiveAnnouncementNotificationsForUser(state: SiteState, userId: string) {
  const notifications = (state.announcements || [])
    .filter((announcement) => announcement.active !== false)
    .map((announcement) => ({
      id: createToken(),
      userId,
      title: String(announcement.title || ""),
      text: String(announcement.text || ""),
      announcementId: announcement.id,
      read: false,
      createdAt: new Date().toISOString(),
    }));

  state.notifications = [...notifications, ...(state.notifications || [])];
}

function supabaseFetch(path: string, init: RequestInit) {
  return fetch(`${SUPABASE_URL}${path}`, {
    ...init,
    headers: {
      apikey: SUPABASE_KEY,
      authorization: `Bearer ${SUPABASE_KEY}`,
      "Content-Type": "application/json",
      ...(init.headers || {}),
    },
  });
}

function json(value: unknown, status = 200) {
  return new Response(JSON.stringify(value), {
    status,
    headers: {
      ...corsHeaders,
      "Content-Type": "application/json; charset=utf-8",
    },
  });
}

function methodNotAllowed(methods: string) {
  return new Response(null, {
    status: 405,
    headers: {
      ...corsHeaders,
      Allow: methods,
    },
  });
}

function createToken() {
  return crypto.randomUUID();
}

async function hashSecret(value: string) {
  const data = new TextEncoder().encode(value);
  const hash = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(hash))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

function normalizeEmail(value: unknown) {
  return String(value || "").trim().toLowerCase();
}

function normalizeSearch(value: unknown) {
  return String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase();
}

function normalizeServiceCity(value: unknown) {
  const normalized = normalizeSearch(value);
  return SERVICE_CITIES.find((city) => normalizeSearch(city.name) === normalized) || null;
}

function getServiceAreaPayload(city: { name: string; postalCode: string }) {
  return {
    city: city.name,
    postalCode: city.postalCode,
    department: SERVICE_DEPARTMENT,
    region: SERVICE_REGION,
    country: SERVICE_COUNTRY,
  };
}

function applyBookingPrice(booking: Booking, service: Service) {
  const durationMinutes = timeToMinutes(booking.end) - timeToMinutes(booking.start);
  const hourlyPrice = getHourlyPrice(service);
  const currency = service?.currency || DEFAULT_CURRENCY;
  const totalPrice = Math.round((hourlyPrice * durationMinutes / 60) * 100) / 100;

  booking.durationMinutes = durationMinutes;
  booking.hourlyPrice = hourlyPrice;
  booking.currency = currency;
  booking.totalPrice = totalPrice;
  booking.priceLabel = `${formatDuration(durationMinutes)} x ${formatMoney(hourlyPrice, currency)} / h = ${formatMoney(totalPrice, currency)}`;
}

function getHourlyPrice(service: Service) {
  if (service?.hourlyPrice !== undefined && service.hourlyPrice !== null && service.hourlyPrice !== "") {
    return normalizeHourlyPrice(service.hourlyPrice);
  }

  const match = String(service?.price || "").replace(",", ".").match(/\d+(\.\d+)?/);
  return match ? normalizeHourlyPrice(match[0]) : DEFAULT_HOURLY_PRICE;
}

function normalizeHourlyPrice(value: unknown) {
  const amount = Number(String(value).replace(",", "."));
  if (!Number.isFinite(amount) || amount < 0) return DEFAULT_HOURLY_PRICE;
  return Math.round(amount * 100) / 100;
}

function formatMoney(amount: number, currency = DEFAULT_CURRENCY) {
  return `${formatNumber(amount)} ${currency}`;
}

function formatNumber(value: number) {
  const amount = Number(value) || 0;
  return Number.isInteger(amount) ? String(amount) : amount.toFixed(2).replace(/\.?0+$/, "");
}

function formatDuration(minutes: number) {
  const total = Number(minutes) || 0;
  const hours = Math.floor(total / 60);
  const remainingMinutes = total % 60;

  if (hours && remainingMinutes) return `${hours}h${String(remainingMinutes).padStart(2, "0")}`;
  if (hours) return `${hours}h`;
  return `${remainingMinutes} min`;
}

function isValidBooking(booking: Booking) {
  return Boolean(
    booking &&
      booking.id &&
      booking.userId &&
      booking.serviceId &&
      booking.date &&
      booking.start &&
      booking.end &&
      timeToMinutes(booking.start) < timeToMinutes(booking.end) &&
      isValidBookingBlocks(booking)
  );
}

function isValidBookingBlocks(booking: Booking) {
  if (!Array.isArray(booking.blocks) || !booking.blocks.length) {
    return timeToMinutes(booking.end) - timeToMinutes(booking.start) >= BOOKING_BLOCK_MINUTES;
  }

  const blocks = [...booking.blocks].sort((a, b) => timeToMinutes(a.start) - timeToMinutes(b.start));
  const consecutive = blocks.every((block, index) => {
    if (!block.start || !block.end) return false;
    if (timeToMinutes(block.end) - timeToMinutes(block.start) !== BOOKING_BLOCK_MINUTES) return false;
    return index === 0 || blocks[index - 1].end === block.start;
  });

  return Boolean(
    consecutive &&
      blocks[0].start === booking.start &&
      blocks[blocks.length - 1].end === booking.end
  );
}

function hasBookingConflict(bookings: Booking[], date: string, start: string, end: string) {
  const startMinutes = timeToMinutes(start);
  const endMinutes = timeToMinutes(end);

  return bookings.some((booking) => {
    if (booking.date !== date || !isBlockingBooking(booking)) return false;
    const bookingStart = timeToMinutes(booking.start) - BOOKING_BUFFER_MINUTES;
    const bookingEnd = timeToMinutes(booking.end) + BOOKING_BUFFER_MINUTES;
    return startMinutes < bookingEnd && endMinutes > bookingStart;
  });
}

function isBlockingBooking(booking: Booking) {
  return (booking?.status || "confirmed") === "confirmed";
}

function canClientCancelBooking(booking: Booking) {
  return booking.status === "confirmed";
}

function timeToMinutes(value: string) {
  const [hours, minutes] = String(value).split(":").map(Number);
  return hours * 60 + minutes;
}
