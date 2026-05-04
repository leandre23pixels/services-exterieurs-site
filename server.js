const http = require("http");
const fs = require("fs");
const path = require("path");
const os = require("os");

const PORT = Number(process.env.PORT || 3000);
const ROOT_DIR = __dirname;
const DATA_DIR = path.join(ROOT_DIR, "data");
const STATE_FILE = path.join(DATA_DIR, "state.json");
const BOOKING_BLOCK_MINUTES = 60;
const BOOKING_BUFFER_MINUTES = 120;
const DEFAULT_HOURLY_PRICE = 15;
const DEFAULT_CURRENCY = "EUR";
let stateWriteQueue = Promise.resolve();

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

const mimeTypes = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
};

async function ensureStateFile() {
  await fs.promises.mkdir(DATA_DIR, { recursive: true });
  try {
    await fs.promises.access(STATE_FILE, fs.constants.F_OK);
  } catch {
    await fs.promises.writeFile(STATE_FILE, JSON.stringify(defaultState, null, 2), "utf8");
  }
}

async function readState() {
  await ensureStateFile();
  const raw = await fs.promises.readFile(STATE_FILE, "utf8");
  return JSON.parse(raw);
}

async function writeState(state) {
  await ensureStateFile();
  const tempFile = `${STATE_FILE}.tmp`;
  await fs.promises.writeFile(tempFile, JSON.stringify(state, null, 2), "utf8");
  await fs.promises.rename(tempFile, STATE_FILE);
}

function readRequestBody(request, limitBytes = 5 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    let body = "";

    request.on("data", (chunk) => {
      body += chunk;
      if (Buffer.byteLength(body) > limitBytes) {
        request.destroy();
        reject(new Error("Payload too large"));
      }
    });

    request.on("end", () => resolve(body));
    request.on("error", reject);
  });
}

function sendJson(response, statusCode, value) {
  const body = JSON.stringify(value);
  response.writeHead(statusCode, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
  });
  response.end(body);
}

function sendText(response, statusCode, message) {
  response.writeHead(statusCode, { "Content-Type": "text/plain; charset=utf-8" });
  response.end(message);
}

async function handleApi(request, response) {
  const apiPath = request.url.split("?")[0];
  const cancelMatch = apiPath.match(/^\/api\/bookings\/([^/]+)\/cancel$/);

  if (cancelMatch) {
    if (request.method !== "POST") {
      response.writeHead(405, { Allow: "POST" });
      response.end();
      return;
    }

    const bookingId = decodeURIComponent(cancelMatch[1]);
    const body = await readRequestBody(request);
    const payload = JSON.parse(body || "{}");

    const result = await withStateWriteLock(async () => {
      const state = await readState();
      const booking = (state.bookings || []).find((item) => item.id === bookingId);

      if (!booking) {
        return { statusCode: 404, body: { error: "Reservation introuvable." } };
      }

      if (!payload.userId || booking.userId !== payload.userId) {
        return { statusCode: 403, body: { error: "Annulation non autorisee." } };
      }

      if (!canClientCancelBooking(booking)) {
        return { statusCode: 409, body: { error: "Annulation impossible pour cette reservation." } };
      }

      booking.status = "cancelled";
      booking.cancelledAt = new Date().toISOString();
      await writeState(state);
      return { statusCode: 200, body: { ok: true, state } };
    });

    sendJson(response, result.statusCode, result.body);
    return;
  }

  if (apiPath === "/api/bookings") {
    if (request.method !== "POST") {
      response.writeHead(405, { Allow: "POST" });
      response.end();
      return;
    }

    const body = await readRequestBody(request);
    const booking = JSON.parse(body || "{}");

    const result = await withStateWriteLock(async () => {
      const state = await readState();

      if (!isValidBooking(booking)) {
        return { statusCode: 400, body: { error: "Reservation invalide." } };
      }

      const service = (state.services || []).find((item) => item.id === booking.serviceId);
      if (!service) {
        return { statusCode: 400, body: { error: "Service indisponible." } };
      }

      if (hasBookingConflict(state.bookings || [], booking.date, booking.start, booking.end)) {
        return { statusCode: 409, body: { error: "Ce creneau est deja reserve ou trop proche d'une autre reservation." } };
      }

      applyBookingPrice(booking, service);
      state.bookings = [...(state.bookings || []), booking];
      await writeState(state);
      return { statusCode: 200, body: { ok: true, state } };
    });

    sendJson(response, result.statusCode, result.body);
    return;
  }

  if (apiPath !== "/api/state") {
    sendJson(response, 404, { error: "API route not found" });
    return;
  }

  if (request.method === "GET") {
    sendJson(response, 200, await readState());
    return;
  }

  if (request.method === "PUT") {
    const body = await readRequestBody(request);
    const nextState = JSON.parse(body || "{}");
    await withStateWriteLock(() => writeState(nextState));
    sendJson(response, 200, { ok: true });
    return;
  }

  response.writeHead(405, { Allow: "GET, PUT" });
  response.end();
}

function withStateWriteLock(task) {
  const run = stateWriteQueue.then(task, task);
  stateWriteQueue = run.catch(() => {});
  return run;
}

function isValidBooking(booking) {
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

function isValidBookingBlocks(booking) {
  if (!Array.isArray(booking.blocks) || !booking.blocks.length) {
    return (timeToMinutes(booking.end) - timeToMinutes(booking.start)) >= BOOKING_BLOCK_MINUTES;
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

function hasBookingConflict(bookings, date, start, end) {
  const startMinutes = timeToMinutes(start);
  const endMinutes = timeToMinutes(end);

  return bookings.some((booking) => {
    if (booking.date !== date || !isBlockingBooking(booking)) return false;
    const bookingStart = timeToMinutes(booking.start) - BOOKING_BUFFER_MINUTES;
    const bookingEnd = timeToMinutes(booking.end) + BOOKING_BUFFER_MINUTES;
    return startMinutes < bookingEnd && endMinutes > bookingStart;
  });
}

function isBlockingBooking(booking) {
  return (booking?.status || "confirmed") === "confirmed";
}

function timeToMinutes(value) {
  const [hours, minutes] = String(value).split(":").map(Number);
  return hours * 60 + minutes;
}

function canClientCancelBooking(booking) {
  return booking.status === "confirmed";
}

function applyBookingPrice(booking, service) {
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

function getHourlyPrice(service) {
  if (service?.hourlyPrice !== undefined && service.hourlyPrice !== null && service.hourlyPrice !== "") {
    return normalizeHourlyPrice(service.hourlyPrice);
  }

  const match = String(service?.price || "").replace(",", ".").match(/\d+(\.\d+)?/);
  return match ? normalizeHourlyPrice(match[0]) : DEFAULT_HOURLY_PRICE;
}

function normalizeHourlyPrice(value) {
  const amount = Number(String(value).replace(",", "."));
  if (!Number.isFinite(amount) || amount < 0) return DEFAULT_HOURLY_PRICE;
  return Math.round(amount * 100) / 100;
}

function formatMoney(amount, currency = DEFAULT_CURRENCY) {
  return `${formatNumber(amount)} ${currency}`;
}

function formatNumber(value) {
  const amount = Number(value) || 0;
  return Number.isInteger(amount) ? String(amount) : amount.toFixed(2).replace(/\.?0+$/, "");
}

function formatDuration(minutes) {
  const total = Number(minutes) || 0;
  const hours = Math.floor(total / 60);
  const remainingMinutes = total % 60;

  if (hours && remainingMinutes) return `${hours}h${String(remainingMinutes).padStart(2, "0")}`;
  if (hours) return `${hours}h`;
  return `${remainingMinutes} min`;
}

function getBookingStartDate(booking) {
  if (!booking.date || !booking.start) return null;

  const [year, month, day] = String(booking.date).split("-").map(Number);
  const [hours, minutes] = String(booking.start).split(":").map(Number);

  if (
    !Number.isFinite(year) ||
    !Number.isFinite(month) ||
    !Number.isFinite(day) ||
    !Number.isFinite(hours) ||
    !Number.isFinite(minutes)
  ) {
    return null;
  }

  return new Date(year, month - 1, day, hours, minutes, 0, 0);
}

async function serveStatic(request, response) {
  if (request.method !== "GET" && request.method !== "HEAD") {
    sendText(response, 405, "Method not allowed");
    return;
  }

  const requestUrl = new URL(request.url, `http://${request.headers.host || "localhost"}`);
  let pathname = decodeURIComponent(requestUrl.pathname);
  if (pathname === "/") pathname = "/index.html";

  const filePath = path.normalize(path.join(ROOT_DIR, pathname));
  const relativePath = path.relative(ROOT_DIR, filePath);
  if (relativePath.startsWith("..") || path.isAbsolute(relativePath)) {
    sendText(response, 403, "Forbidden");
    return;
  }

  try {
    const stat = await fs.promises.stat(filePath);
    if (stat.isDirectory()) {
      sendText(response, 404, "Not found");
      return;
    }

    response.writeHead(200, {
      "Content-Type": mimeTypes[path.extname(filePath).toLowerCase()] || "application/octet-stream",
      "Cache-Control": "no-store",
    });

    if (request.method === "HEAD") {
      response.end();
      return;
    }

    fs.createReadStream(filePath).pipe(response);
  } catch {
    sendText(response, 404, "Not found");
  }
}

function getNetworkUrls() {
  const urls = [`http://localhost:${PORT}`];
  const interfaces = os.networkInterfaces();

  Object.values(interfaces).flat().forEach((item) => {
    if (item && item.family === "IPv4" && !item.internal) {
      urls.push(`http://${item.address}:${PORT}`);
    }
  });

  return urls;
}

async function start() {
  await ensureStateFile();

  const server = http.createServer((request, response) => {
    Promise.resolve()
      .then(() => {
        if (request.url.startsWith("/api/")) {
          return handleApi(request, response);
        }
        return serveStatic(request, response);
      })
      .catch((error) => {
        console.error(error);
        sendJson(response, 500, { error: "Server error" });
      });
  });

  server.listen(PORT, () => {
    console.log("Serveur demarre :");
    getNetworkUrls().forEach((url) => console.log(`- ${url}`));
  });
}

start().catch((error) => {
  console.error(error);
  process.exit(1);
});
