/* =========================================================
   storage.js - Data layer + common helpers
   Uses localStorage for now. Every DB function is async so
   it can be swapped for a real database (Firebase/MySQL API)
   later without changing the pages that call it.
   ========================================================= */

const DB_KEYS = {
  users: "lb_users",
  concerts: "lb_concerts",
  bookings: "lb_bookings",
  session: "lb_session",
};

/* ---------- Low-level helpers ---------- */
function readJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch (err) {
    return fallback;
  }
}

function writeJSON(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}

function generateId(prefix) {
  return prefix + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

/* Converts a Date to "YYYY-MM-DDTHH:mm" (local time) */
function toLocalISO(date) {
  const pad = (n) => String(n).padStart(2, "0");
  return (
    date.getFullYear() + "-" + pad(date.getMonth() + 1) + "-" + pad(date.getDate()) +
    "T" + pad(date.getHours()) + ":" + pad(date.getMinutes())
  );
}

function daysFromNow(days, hour = 19, minute = 0) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  d.setHours(hour, minute, 0, 0);
  return toLocalISO(d);
}

function hoursFromNow(hours) {
  return toLocalISO(new Date(Date.now() + hours * 60 * 60 * 1000));
}

/* ---------- Seed default data (runs once) ---------- */
function seedData() {
  if (!localStorage.getItem(DB_KEYS.users)) {
    writeJSON(DB_KEYS.users, [
      { id: "u_admin", username: "admin123", password: "admin123", role: "admin" },
    ]);
  }

  if (!localStorage.getItem(DB_KEYS.concerts)) {
    writeJSON(DB_KEYS.concerts, [
      {
        id: "c_1", emoji: "🎸", artist: "Arijit Singh Live",
        date: daysFromNow(20, 19, 30), location: "Balewadi Stadium, Pune",
        price: 2500, totalTickets: 200, availableTickets: 120,
        bookingEnd: daysFromNow(19, 23, 59),
      },
      {
        id: "c_2", emoji: "🎤", artist: "Prateek Kuhad",
        date: daysFromNow(35, 20, 0), location: "Phoenix Marketcity, Pune",
        price: 1800, totalTickets: 150, availableTickets: 4,
        bookingEnd: daysFromNow(34, 23, 59),
      },
      {
        id: "c_3", emoji: "🎧", artist: "Nucleya Bass Night",
        date: daysFromNow(10, 21, 0), location: "Kalyani Nagar, Pune",
        price: 1500, totalTickets: 300, availableTickets: 0,
        bookingEnd: daysFromNow(9, 23, 59),
      },
      {
        id: "c_4", emoji: "🥁", artist: "Coldplay Tribute Band",
        date: daysFromNow(5, 18, 30), location: "Shaniwar Wada Grounds, Pune",
        price: 999, totalTickets: 100, availableTickets: 60,
        bookingEnd: hoursFromNow(3), // closes soon - good for testing the countdown
      },
      {
        id: "c_5", emoji: "🎹", artist: "A. R. Rahman Unplugged",
        date: daysFromNow(60, 19, 0), location: "Mahalaxmi Lawns, Pune",
        price: 3500, totalTickets: 250, availableTickets: 250,
        bookingEnd: daysFromNow(58, 23, 59),
      },
    ]);
  }

  if (!localStorage.getItem(DB_KEYS.bookings)) {
    writeJSON(DB_KEYS.bookings, []);
  }
}

seedData();

/* =========================================================
   DB object - all data operations
   ========================================================= */
const DB = {
  /* ---------- USERS ---------- */
  async getUsers() {
    return readJSON(DB_KEYS.users, []);
  },

  async findUser(username) {
    const users = await this.getUsers();
    return users.find((u) => u.username.toLowerCase() === username.toLowerCase()) || null;
  },

  async addUser(username, password) {
    const users = await this.getUsers();
    const user = { id: generateId("u_"), username, password, role: "user" };
    users.push(user);
    writeJSON(DB_KEYS.users, users);
    return user;
  },

  /* ---------- CONCERTS ---------- */
  async getConcerts() {
    return readJSON(DB_KEYS.concerts, []);
  },

  async getConcert(id) {
    const concerts = await this.getConcerts();
    return concerts.find((c) => c.id === id) || null;
  },

  async addConcert(data) {
    const concerts = await this.getConcerts();
    const concert = {
      id: generateId("c_"),
      emoji: data.emoji || "🎵",
      artist: data.artist,
      date: data.date,
      location: data.location,
      price: Number(data.price),
      totalTickets: Number(data.availableTickets),
      availableTickets: Number(data.availableTickets),
      bookingEnd: data.bookingEnd,
    };
    concerts.push(concert);
    writeJSON(DB_KEYS.concerts, concerts);
    return concert;
  },

  async updateConcert(id, data) {
    const concerts = await this.getConcerts();
    const index = concerts.findIndex((c) => c.id === id);
    if (index === -1) return null;
    concerts[index] = { ...concerts[index], ...data };
    writeJSON(DB_KEYS.concerts, concerts);
    return concerts[index];
  },

  async deleteConcert(id) {
    const concerts = await this.getConcerts();
    writeJSON(DB_KEYS.concerts, concerts.filter((c) => c.id !== id));
    return true;
  },

  /* ---------- BOOKINGS ---------- */
  async getBookings(userId) {
    const bookings = readJSON(DB_KEYS.bookings, []);
    return userId ? bookings.filter((b) => b.userId === userId) : bookings;
  },

  async bookTickets(concertId, user, quantity) {
    const concerts = await this.getConcerts();
    const concert = concerts.find((c) => c.id === concertId);

    if (!concert) return { ok: false, message: "Concert not found." };
    if (concert.availableTickets <= 0) return { ok: false, message: "This concert is SOLD OUT." };
    if (new Date(concert.bookingEnd) <= new Date()) {
      return { ok: false, message: "Booking for this concert has closed." };
    }
    if (quantity < 1) return { ok: false, message: "Select at least 1 ticket." };
    if (quantity > concert.availableTickets) {
      return { ok: false, message: "Only " + concert.availableTickets + " ticket(s) left." };
    }

    // Reduce availability
    concert.availableTickets -= quantity;
    writeJSON(DB_KEYS.concerts, concerts);

    // Save booking
    const bookings = readJSON(DB_KEYS.bookings, []);
    const booking = {
      id: generateId("b_"),
      concertId: concert.id,
      artist: concert.artist,
      userId: user.id,
      username: user.username,
      quantity: quantity,
      total: quantity * concert.price,
      bookedAt: new Date().toISOString(),
    };
    bookings.push(booking);
    writeJSON(DB_KEYS.bookings, bookings);

    return { ok: true, message: "Booking confirmed!", booking: booking };
  },

  /* ---------- SESSION (who is logged in) ---------- */
  setSession(user) {
    writeJSON(DB_KEYS.session, { id: user.id, username: user.username, role: user.role });
  },

  getSession() {
    return readJSON(DB_KEYS.session, null);
  },

  clearSession() {
    localStorage.removeItem(DB_KEYS.session);
  },
};

/* =========================================================
   Common helpers used on every page
   ========================================================= */

/* Redirect to login if not logged in (or wrong role) */
function requireAuth(role) {
  const session = DB.getSession();
  if (!session) {
    window.location.href = "index.html";
    return null;
  }
  if (role && session.role !== role) {
    window.location.href = session.role === "admin" ? "admin.html" : "concerts.html";
    return null;
  }
  return session;
}

function logout() {
  DB.clearSession();
  window.location.href = "index.html";
}

/* Toast notification: type = "success" | "error" | "info" */
function showToast(message, type = "info") {
  let container = document.getElementById("toast-container");
  if (!container) {
    container = document.createElement("div");
    container.id = "toast-container";
    document.body.appendChild(container);
  }
  const toast = document.createElement("div");
  toast.className = "toast " + type;
  toast.textContent = message;
  container.appendChild(toast);
  setTimeout(() => toast.remove(), 3200);
}

function formatDate(iso) {
  return new Date(iso).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });
}

function formatPrice(amount) {
  return "₹" + Number(amount).toLocaleString("en-IN");
}

/* Prevents HTML injection when printing user-entered text */
function escapeHTML(text) {
  const div = document.createElement("div");
  div.textContent = text;
  return div.innerHTML;
}