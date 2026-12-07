/* =========================================================
   admin.js - Admin page: add, edit and delete concerts
   ========================================================= */

(function () {
  // Only admins can open this page
  const session = requireAuth("admin");
  if (!session) return;

  const $ = (id) => document.getElementById(id);

  /* ---------- Element references ---------- */
  const form = $("concert-form");
  const tbody = $("concerts-body");
  const deleteModal = $("delete-modal");
  const submitBtn = $("submit-btn");
  const cancelEditBtn = $("cancel-edit-btn");

  // Form fields: key = data property, value = input id
  const FIELDS = {
    emoji: "f-emoji",
    artist: "f-artist",
    date: "f-date",
    location: "f-location",
    price: "f-price",
    availableTickets: "f-tickets",
    bookingEnd: "f-bookingEnd",
  };

  let editingId = null; // null = adding, otherwise the id being edited
  let deleteId = null;

  /* ---------- Navbar ---------- */
  $("user-chip").textContent = "🛡️ " + session.username;
  $("logout-btn").addEventListener("click", logout);

  /* ---------- Error helpers ---------- */
  function setError(inputId, message) {
    $(inputId + "-error").textContent = message;
    $(inputId).classList.toggle("invalid", message !== "");
  }

  function clearErrors() {
    Object.values(FIELDS).forEach((id) => {
      const err = $(id + "-error");
      if (err) err.textContent = "";
      $(id).classList.remove("invalid");
    });
  }

  // Clear a field's error as soon as the admin starts fixing it
  Object.values(FIELDS).forEach((id) => {
    $(id).addEventListener("input", () => setError(id, ""));
  });

  /* ---------- Validation ---------- */
  function validate(data) {
    let valid = true;
    const fail = (key, message) => {
      setError(FIELDS[key], message);
      valid = false;
    };

    // All fields must be filled
    if (data.artist === "") fail("artist", "Artist name is required.");
    if (data.date === "") fail("date", "Concert date is required.");
    if (data.location === "") fail("location", "Location is required.");
    if (data.price === "") fail("price", "Ticket price is required.");
    if (data.availableTickets === "") fail("availableTickets", "Available tickets is required.");
    if (data.bookingEnd === "") fail("bookingEnd", "Booking end time is required.");

    // Number checks (only if filled)
    if (data.price !== "" && !(Number(data.price) > 0)) {
      fail("price", "Price must be greater than 0.");
    }
    if (
      data.availableTickets !== "" &&
      (!Number.isInteger(Number(data.availableTickets)) || Number(data.availableTickets) < 0)
    ) {
      fail("availableTickets", "Enter a whole number (0 or more).");
    }

    // Date checks (only if filled)
    if (data.date !== "" && editingId === null && new Date(data.date) <= new Date()) {
      fail("date", "Concert date must be in the future.");
    }
    if (data.date !== "" && data.bookingEnd !== "" && new Date(data.bookingEnd) > new Date(data.date)) {
      fail("bookingEnd", "Booking must end before the concert starts.");
    }

    return valid;
  }

  /* ---------- Read form values ---------- */
  function readForm() {
    return {
      emoji: $(FIELDS.emoji).value,
      artist: $(FIELDS.artist).value.trim(),
      date: $(FIELDS.date).value,
      location: $(FIELDS.location).value.trim(),
      price: $(FIELDS.price).value.trim(),
      availableTickets: $(FIELDS.availableTickets).value.trim(),
      bookingEnd: $(FIELDS.bookingEnd).value,
    };
  }

  /* ---------- Switch between Add mode and Edit mode ---------- */
  function resetFormMode() {
    editingId = null;
    form.reset();
    clearErrors();
    $("form-title").textContent = "➕ Add New Concert";
    submitBtn.textContent = "Add Concert";
    cancelEditBtn.classList.add("hidden");
  }

  async function startEdit(id) {
    const c = await DB.getConcert(id);
    if (!c) return;

    editingId = id;
    clearErrors();
    $(FIELDS.emoji).value = c.emoji || "🎵";
    $(FIELDS.artist).value = c.artist;
    $(FIELDS.date).value = c.date;
    $(FIELDS.location).value = c.location;
    $(FIELDS.price).value = c.price;
    $(FIELDS.availableTickets).value = c.availableTickets;
    $(FIELDS.bookingEnd).value = c.bookingEnd;

    $("form-title").textContent = "✏️ Edit Concert";
    submitBtn.textContent = "Save Changes";
    cancelEditBtn.classList.remove("hidden");
    form.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  cancelEditBtn.addEventListener("click", resetFormMode);

  /* ---------- Submit: add or update ---------- */
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    clearErrors();

    const data = readForm();
    if (!validate(data)) return;

    if (editingId === null) {
      await DB.addConcert(data);
      showToast("Concert added successfully!", "success");
    } else {
      const existing = await DB.getConcert(editingId);
      const available = Number(data.availableTickets);
      await DB.updateConcert(editingId, {
        emoji: data.emoji,
        artist: data.artist,
        date: data.date,
        location: data.location,
        price: Number(data.price),
        availableTickets: available,
        // total can never be lower than what is currently available
        totalTickets: Math.max(existing.totalTickets, available),
        bookingEnd: data.bookingEnd,
      });
      showToast("Concert updated successfully!", "success");
    }

    resetFormMode();
    renderTable();
  });

  /* ---------- Render the concerts table ---------- */
  async function renderTable() {
    const concerts = await DB.getConcerts();
    concerts.sort((a, b) => new Date(a.date) - new Date(b.date));
    $("count-badge").textContent = concerts.length;

    if (concerts.length === 0) {
      tbody.innerHTML =
        '<tr><td colspan="7" class="text-center text-muted" style="padding:40px">' +
        "No concerts yet. Add your first one using the form.</td></tr>";
      return;
    }

    tbody.innerHTML = concerts
      .map((c) => {
        const soldOut = c.availableTickets <= 0;
        const closed = new Date(c.bookingEnd) <= new Date();

        let ticketCell = c.availableTickets + " / " + c.totalTickets;
        if (soldOut) ticketCell = '<span class="badge badge-sold">SOLD OUT</span>';

        let endCell = formatDate(c.bookingEnd);
        if (closed) endCell += ' <span class="badge badge-sold">Closed</span>';

        return (
          "<tr>" +
            "<td><strong>" + escapeHTML(c.emoji || "🎵") + " " + escapeHTML(c.artist) + "</strong></td>" +
            "<td>" + formatDate(c.date) + "</td>" +
            "<td>" + escapeHTML(c.location) + "</td>" +
            "<td>" + formatPrice(c.price) + "</td>" +
            "<td>" + ticketCell + "</td>" +
            "<td>" + endCell + "</td>" +
            '<td><div class="action-group">' +
              '<button class="btn btn-outline btn-sm" data-edit="' + c.id + '">Edit</button>' +
              '<button class="btn btn-danger btn-sm" data-delete="' + c.id + '">Delete</button>' +
            "</div></td>" +
          "</tr>"
        );
      })
      .join("");
  }

  // One listener handles every Edit / Delete button in the table
  tbody.addEventListener("click", async (e) => {
    const editId = e.target.dataset.edit;
    const delId = e.target.dataset.delete;

    if (editId) {
      startEdit(editId);
    } else if (delId) {
      const concert = await DB.getConcert(delId);
      if (!concert) return;
      deleteId = delId;
      $("delete-text").textContent =
        'Are you sure you want to delete "' + concert.artist + '"? This cannot be undone.';
      deleteModal.classList.remove("hidden");
    }
  });

  /* ---------- Delete confirmation ---------- */
  function closeDeleteModal() {
    deleteModal.classList.add("hidden");
    deleteId = null;
  }

  $("cancel-delete").addEventListener("click", closeDeleteModal);
  deleteModal.addEventListener("click", (e) => {
    if (e.target === deleteModal) closeDeleteModal();
  });

  $("confirm-delete").addEventListener("click", async () => {
    if (!deleteId) return;
    await DB.deleteConcert(deleteId);

    // If the deleted concert was being edited, leave edit mode
    if (editingId === deleteId) resetFormMode();

    closeDeleteModal();
    showToast("Concert deleted.", "success");
    renderTable();
  });

  /* ---------- Start ---------- */
  renderTable();
})();