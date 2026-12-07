/* =========================================================
   concerts.js - Main concert listing page
   ========================================================= */

(function () {
  // Only logged-in users can see this page
  const session = requireAuth();
  if (!session) return;

  /* ---------- Element references ---------- */
  const grid = document.getElementById("concert-grid");
  const searchInput = document.getElementById("search-input");
  const filterSelect = document.getElementById("filter-select");
  const sortSelect = document.getElementById("sort-select");
  const bookingsModal = document.getElementById("bookings-modal");
  const bookingsContent = document.getElementById("bookings-content");

  let allConcerts = [];

  /* ---------- Navbar setup ---------- */
  document.getElementById("user-chip").textContent = "👤 " + session.username;
  document.getElementById("logout-btn").addEventListener("click", logout);
  if (session.role === "admin") {
    document.getElementById("admin-link").classList.remove("hidden");
  }

  /* ---------- Concert status helpers ---------- */
  function isSoldOut(c) {
    return c.availableTickets <= 0;
  }

  function isBookingClosed(c) {
    return new Date(c.bookingEnd) <= new Date();
  }

  /* ---------- Build one concert card ---------- */
  function buildCard(c, index) {
    const soldOut = isSoldOut(c);
    const closed = !soldOut && isBookingClosed(c);

    // Availability badge
    let badge;
    if (soldOut) {
      badge = '<span class="badge badge-sold">SOLD OUT</span>';
    } else if (c.availableTickets <= 10) {
      badge = '<span class="badge badge-low">Only ' + c.availableTickets + " left!</span>";
    } else {
      badge = '<span class="badge badge-available">' + c.availableTickets + " available</span>";
    }

    // Countdown (only while booking is still open)
    let countdown = "";
    if (!soldOut && !closed) {
      countdown =
        '<div class="countdown" data-end="' + c.bookingEnd + '">⏳ Calculating...</div>';
    } else if (closed) {
      countdown = '<div class="countdown closed">⛔ Booking closed</div>';
    }

    // Action: Book button OR SOLD OUT message OR closed message
    let action;
    if (soldOut) {
      action = '<span class="sold-out-label">SOLD OUT</span>';
    } else if (closed) {
      action = '<span class="badge badge-sold">Booking Closed</span>';
    } else {
      action =
        '<a class="btn btn-sm" href="details.html?id=' +
        encodeURIComponent(c.id) +
        '">Book Tickets</a>';
    }

    return (
      '<article class="concert-card' + (soldOut ? " sold-out" : "") +
      '" style="animation-delay:' + index * 0.07 + 's">' +
        '<div class="concert-banner">' + escapeHTML(c.emoji || "🎵") + "</div>" +
        '<div class="concert-body">' +
          "<h3>" + escapeHTML(c.artist) + "</h3>" +
          '<div class="concert-meta">📅 ' + formatDate(c.date) + "</div>" +
          '<div class="concert-meta">📍 ' + escapeHTML(c.location) + "</div>" +
          "<div>" + badge + "</div>" +
          countdown +
          '<div class="concert-footer">' +
            '<span class="price">' + formatPrice(c.price) + "</span>" +
            action +
          "</div>" +
        "</div>" +
      "</article>"
    );
  }

  /* ---------- Filter, sort and render ---------- */
  function render() {
    const query = searchInput.value.trim().toLowerCase();
    const filter = filterSelect.value;
    const sort = sortSelect.value;

    let list = allConcerts.filter((c) => {
      const matchesSearch =
        c.artist.toLowerCase().includes(query) || c.location.toLowerCase().includes(query);
      const matchesFilter =
        filter === "all" ||
        (filter === "available" && !isSoldOut(c)) ||
        (filter === "soldout" && isSoldOut(c));
      return matchesSearch && matchesFilter;
    });

    list.sort((a, b) => {
      if (sort === "price-low") return a.price - b.price;
      if (sort === "price-high") return b.price - a.price;
      return new Date(a.date) - new Date(b.date);
    });

    if (list.length === 0) {
      grid.innerHTML =
        '<div class="empty-state"><div class="icon">🎭</div><h3>No concerts found</h3>' +
        "<p>Try a different search or filter.</p></div>";
      return;
    }

    grid.innerHTML = list.map(buildCard).join("");
    updateCountdowns();
  }

  /* ---------- Live countdown timers ---------- */
  function updateCountdowns() {
    let expired = false;

    document.querySelectorAll(".countdown[data-end]").forEach((el) => {
      const diff = new Date(el.dataset.end) - new Date();

      if (diff <= 0) {
        expired = true;
        return;
      }

      const days = Math.floor(diff / 86400000);
      const hours = Math.floor((diff % 86400000) / 3600000);
      const mins = Math.floor((diff % 3600000) / 60000);
      const secs = Math.floor((diff % 60000) / 1000);

      let text = "";
      if (days > 0) text += days + "d ";
      text += hours + "h " + mins + "m " + secs + "s";
      el.textContent = "⏳ Booking closes in " + text;
    });

    // A timer hit zero: re-render so the card switches to "Booking Closed"
    if (expired) render();
  }

  setInterval(updateCountdowns, 1000);

  /* ---------- Load concerts ---------- */
  async function loadConcerts() {
    allConcerts = await DB.getConcerts();
    render();
  }

  searchInput.addEventListener("input", render);
  filterSelect.addEventListener("change", render);
  sortSelect.addEventListener("change", render);

  /* ---------- My Bookings modal ---------- */
  async function openBookings() {
    const bookings = await DB.getBookings(session.id);

    if (bookings.length === 0) {
      bookingsContent.innerHTML =
        '<div class="empty-state" style="padding:30px 10px"><div class="icon">🎫</div>' +
        "<p>You haven't booked any tickets yet.</p></div>";
    } else {
      const rows = bookings
        .slice()
        .reverse()
        .map(
          (b) =>
            "<tr><td>" + escapeHTML(b.artist) + "</td><td>" + b.quantity + "</td><td>" +
            formatPrice(b.total) + "</td><td>" + formatDate(b.bookedAt) + "</td></tr>"
        )
        .join("");

      bookingsContent.innerHTML =
        '<table style="min-width:480px"><thead><tr><th>Concert</th><th>Tickets</th>' +
        "<th>Total</th><th>Booked On</th></tr></thead><tbody>" + rows + "</tbody></table>";
    }

    bookingsModal.classList.remove("hidden");
  }

  function closeBookings() {
    bookingsModal.classList.add("hidden");
  }

  document.getElementById("my-bookings-link").addEventListener("click", (e) => {
    e.preventDefault();
    openBookings();
  });
  document.getElementById("close-bookings").addEventListener("click", closeBookings);
  bookingsModal.addEventListener("click", (e) => {
    if (e.target === bookingsModal) closeBookings();
  });

  /* ---------- Start ---------- */
  loadConcerts();
})();