document.addEventListener("DOMContentLoaded", () => {
  const form = document.getElementById("signup-form");
  const fullNameInput = document.getElementById("signup-fullname");
  const emailInput = document.getElementById("signup-email");
  const passwordInput = document.getElementById("signup-password");
  const confirmInput = document.getElementById("signup-confirm-password");

  if (!form) return;

  const feedback = document.createElement("p");
  feedback.style.marginTop = "12px";
  feedback.style.fontSize = "13.5px";
  feedback.style.fontWeight = "600";
  feedback.style.display = "none";
  form.appendChild(feedback);

  function showMessage(text, isError) {
    feedback.textContent = text;
    feedback.style.color = isError ? "#c0392b" : "#1e7a4d";
    feedback.style.display = "block";
  }

  function validatePasswordMatch() {
    if (!passwordInput || !confirmInput) return true;
    if (confirmInput.value && passwordInput.value !== confirmInput.value) {
      confirmInput.setCustomValidity("Passwords do not match");
      return false;
    }
    confirmInput.setCustomValidity("");
    return true;
  }

  passwordInput?.addEventListener("input", validatePasswordMatch);
  confirmInput?.addEventListener("input", validatePasswordMatch);

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const fullName = fullNameInput?.value.trim() || "";
    const email = emailInput?.value.trim().toLowerCase() || "";
    const password = passwordInput?.value || "";
    const confirmPassword = confirmInput?.value || "";

    if (!fullName || !email || password.length < 8) {
      showMessage("Please fill all fields and use at least 8 characters for password.", true);
      return;
    }

    if (password !== confirmPassword) {
      showMessage("Passwords do not match.", true);
      confirmInput?.focus();
      return;
    }

    try {
      const res = await fetch("php/signup.php", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json"
        },
        credentials: "same-origin",
        body: JSON.stringify({
          full_name: fullName,
          university_email: email,
          password,
          confirm_password: confirmPassword
        })
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        showMessage(data.message || "Could not create account.", true);
        return;
      }

      showMessage("Account created successfully! Redirecting to Sign In...", false);
      setTimeout(() => {
        window.location.href = "signin.html";
      }, 450);
    } catch {
      showMessage("Could not connect to PHP server. Open via http://localhost/STUDYFLOW/.", true);
    }
  });
});
