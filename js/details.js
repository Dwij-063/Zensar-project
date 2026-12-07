(function () {
  const session = requireAuth();
  if (!session) return;

  const MAX_PER_BOOKING = 10;

  const $ = (id) => document.getElementById(id);

  const detailsLayout = $("details-layout");
  const notFound = $("not-found");
  const bookingOpen = $("booking-open");
  const bookingBlocked = $("booking-blocked");
  const countdownEl = $("countdown");
  const confirmBtn = $("confirm-btn");
  const successModal = $("success-modal");

  let concert = null;
  let quantity = 1;

  $("user-chip").textContent = session.username;
  $("logout-btn").addEventListener("click", logout);

  function isSoldOut() {
    return concert.availableTickets <= 0;
  }

  function isClosed() {
    return new Date(concert.bookingEnd) <= new Date();
  }

  function maxQty() {
    return Math.min(MAX_PER_BOOKING, concert.availableTickets);
  }

  function renderInfo() {
    $("concert-title").textContent = concert.artist;
    $("info-date").textContent = formatDate(concert.date);
    $("info-location").textContent = concert.location;
    $("info-price").textContent = formatPrice(concert.price) + " / ticket";
    $("info-closes").textContent = formatDate(concert.bookingEnd);
    document.title = concert.artist + " | LiveBeat";

    const avail = $("info-available");
    if (isSoldOut()) {
      avail.innerHTML = '<span class="badge badge-sold">SOLD OUT</span>';
    } else if (concert.availableTickets <= 10) {
      avail.innerHTML =
        '<span class="badge badge-low">Only ' + concert.availableTickets + " left!</span>";
    } else {
      avail.innerHTML =
        '<span class="badge badge-available">' + concert.availableTickets + " available</span>";
    }
  }

  function renderBookingPanel() {
    if (isSoldOut()) {
      showBlocked("SOLD OUT - all tickets for this concert have been booked.");
      countdownEl.classList.add("hidden");
      return;
    }

    if (isClosed()) {
      showBlocked("Booking for this concert has closed.");
      countdownEl.classList.remove("hidden");
      countdownEl.className = "countdown closed";
      countdownEl.textContent = "Booking closed";
      return;
    }

    bookingOpen.classList.remove("hidden");
    bookingBlocked.classList.add("hidden");
    countdownEl.className = "countdown";

    if (quantity > maxQty()) quantity = maxQty();
    if (quantity < 1) quantity = 1;
    updateQuantityUI();
    updateCountdown();
  }

  function showBlocked(message) {
    bookingOpen.classList.add("hidden");
    bookingBlocked.classList.remove("hidden");
    $("blocked-message").textContent = message;
  }

  function updateQuantityUI() {
    $("qty-value").textContent = quantity;
    $("total-price").textContent = formatPrice(quantity * concert.price);
    $("qty-minus").disabled = quantity <= 1;
    $("qty-plus").disabled = quantity >= maxQty();
    $("qty-hint").textContent =
      "You can book up to " + maxQty() + " ticket" + (maxQty() === 1 ? "" : "s") + " at a time.";
  }

  $("qty-minus").addEventListener("click", () => {
    if (quantity > 1) {
      quantity--;
      updateQuantityUI();
    }
  });

  $("qty-plus").addEventListener("click", () => {
    if (quantity < maxQty()) {
      quantity++;
      updateQuantityUI();
    }
  });

  function updateCountdown() {
    if (!concert || isSoldOut()) return;

    const diff = new Date(concert.bookingEnd) - new Date();

    if (diff <= 0) {
      renderBookingPanel();
      return;
    }

    const days = Math.floor(diff / 86400000);
    const hours = Math.floor((diff % 86400000) / 3600000);
    const mins = Math.floor((diff % 3600000) / 60000);
    const secs = Math.floor((diff % 60000) / 1000);

    let text = "";
    if (days > 0) text += days + "d ";
    text += hours + "h " + mins + "m " + secs + "s";
    countdownEl.textContent = "Booking closes in " + text;
  }

  setInterval(updateCountdown, 1000);

  confirmBtn.addEventListener("click", async () => {
    confirmBtn.disabled = true;
    confirmBtn.textContent = "Booking...";

    const result = await DB.bookTickets(concert.id, session, quantity);

    confirmBtn.disabled = false;
    confirmBtn.textContent = "Confirm Booking";

    if (!result.ok) {
      showToast(result.message, "error");
      await loadConcert();
      return;
    }

    const b = result.booking;
    $("success-text").textContent =
      "Your tickets for " + concert.artist + " are confirmed. Enjoy the show!";
    $("success-id").textContent = b.id.toUpperCase();
    $("success-qty").textContent = b.quantity + " ticket" + (b.quantity === 1 ? "" : "s");
    $("success-total").textContent = formatPrice(b.total);
    successModal.classList.remove("hidden");

    quantity = 1;
    await loadConcert();
  });

  $("close-success").addEventListener("click", () => {
    successModal.classList.add("hidden");
  });

  async function loadConcert() {
    const id = new URLSearchParams(window.location.search).get("id");
    concert = id ? await DB.getConcert(id) : null;

    if (!concert) {
      detailsLayout.classList.add("hidden");
      notFound.classList.remove("hidden");
      return;
    }

    notFound.classList.add("hidden");
    detailsLayout.classList.remove("hidden");
    renderInfo();
    renderBookingPanel();
  }

  loadConcert();
})();