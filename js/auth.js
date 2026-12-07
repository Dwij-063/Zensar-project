/* =========================================================
   auth.js - Login & Registration logic (index.html)
   ========================================================= */

(function () {
  // If the user is already logged in, skip the login page
  const existing = DB.getSession();
  if (existing) {
    redirectByRole(existing);
    return;
  }

  /* ---------- Element references ---------- */
  const tabLogin = document.getElementById("tab-login");
  const tabRegister = document.getElementById("tab-register");
  const loginForm = document.getElementById("login-form");
  const registerForm = document.getElementById("register-form");
  const loginAlert = document.getElementById("login-alert");
  const registerAlert = document.getElementById("register-alert");

  /* ---------- Helpers ---------- */
  function redirectByRole(user) {
    window.location.href = user.role === "admin" ? "admin.html" : "concerts.html";
  }

  function setError(inputId, message) {
    const input = document.getElementById(inputId);
    const errorBox = document.getElementById(inputId + "-error");
    errorBox.textContent = message;
    input.classList.toggle("invalid", message !== "");
  }

  function clearErrors(form) {
    form.querySelectorAll(".error-text").forEach((el) => (el.textContent = ""));
    form.querySelectorAll(".form-control").forEach((el) => el.classList.remove("invalid"));
  }

  function showAlert(box, message) {
    box.textContent = message;
    box.classList.remove("hidden");
  }

  function hideAlert(box) {
    box.classList.add("hidden");
    box.textContent = "";
  }

  /* ---------- Tab switching ---------- */
  function switchTab(tab) {
    const isLogin = tab === "login";
    tabLogin.classList.toggle("active", isLogin);
    tabRegister.classList.toggle("active", !isLogin);
    loginForm.classList.toggle("hidden", !isLogin);
    registerForm.classList.toggle("hidden", isLogin);
    clearErrors(loginForm);
    clearErrors(registerForm);
    hideAlert(loginAlert);
    hideAlert(registerAlert);
  }

  tabLogin.addEventListener("click", () => switchTab("login"));
  tabRegister.addEventListener("click", () => switchTab("register"));
  document.getElementById("go-register").addEventListener("click", (e) => {
    e.preventDefault();
    switchTab("register");
  });
  document.getElementById("go-login").addEventListener("click", (e) => {
    e.preventDefault();
    switchTab("login");
  });

  /* ---------- Validation ---------- */
  // Username: min 6 chars, at least one number, only letters/numbers/underscore
  function validateUsername(username) {
    if (username === "") return "Username is required.";
    if (username.length < 6) return "Username must be at least 6 characters long.";
    if (!/\d/.test(username)) return "Username must include at least one number.";
    if (!/^[A-Za-z0-9_]+$/.test(username)) {
      return "Only letters, numbers and underscore are allowed.";
    }
    return "";
  }

  function validatePassword(password) {
    if (password === "") return "Password is required.";
    if (password.length < 6) return "Password must be at least 6 characters long.";
    return "";
  }

  /* ---------- Clear error while typing ---------- */
  document.querySelectorAll(".form-control").forEach((input) => {
    input.addEventListener("input", () => {
      const errorBox = document.getElementById(input.id + "-error");
      if (errorBox) errorBox.textContent = "";
      input.classList.remove("invalid");
    });
  });

  /* ---------- REGISTER ---------- */
  registerForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    clearErrors(registerForm);
    hideAlert(registerAlert);

    const username = document.getElementById("reg-username").value.trim();
    const password = document.getElementById("reg-password").value;
    const confirm = document.getElementById("reg-confirm").value;

    let valid = true;

    const usernameError = validateUsername(username);
    if (usernameError) {
      setError("reg-username", usernameError);
      valid = false;
    }

    const passwordError = validatePassword(password);
    if (passwordError) {
      setError("reg-password", passwordError);
      valid = false;
    }

    if (confirm === "") {
      setError("reg-confirm", "Please confirm your password.");
      valid = false;
    } else if (password !== confirm) {
      setError("reg-confirm", "Passwords do not match.");
      valid = false;
    }

    if (!valid) return;

    // Check if username already exists
    const existingUser = await DB.findUser(username);
    if (existingUser) {
      setError("reg-username", "This username is already taken.");
      return;
    }

    await DB.addUser(username, password);
    registerForm.reset();
    switchTab("login");
    document.getElementById("login-username").value = username;
    showToast("Account created! Please log in.", "success");
  });

  /* ---------- LOGIN ---------- */
  loginForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    clearErrors(loginForm);
    hideAlert(loginAlert);

    const username = document.getElementById("login-username").value.trim();
    const password = document.getElementById("login-password").value;

    let valid = true;

    if (username === "") {
      setError("login-username", "Username is required.");
      valid = false;
    }
    if (password === "") {
      setError("login-password", "Password is required.");
      valid = false;
    }
    if (!valid) return;

    const user = await DB.findUser(username);
    if (!user || user.password !== password) {
      showAlert(loginAlert, "Invalid username or password.");
      return;
    }

    DB.setSession(user);
    showToast("Welcome back, " + user.username + "!", "success");
    setTimeout(() => redirectByRole(user), 600);
  });
})();