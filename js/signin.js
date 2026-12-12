document.addEventListener("DOMContentLoaded", async () => {
  const form = document.getElementById("signin-form");
  const emailInput = document.getElementById("signin-email");
  const passwordInput = document.getElementById("signin-password");
  const rememberCheckbox = document.getElementById("remember-me");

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

  try {
    const res = await fetch("php/signin.php", {
      headers: { Accept: "application/json" },
      credentials: "same-origin"
    });
    if (res.ok) {
      const data = await res.json();
      if (data.remembered_email && emailInput) {
        emailInput.value = data.remembered_email;
        if (rememberCheckbox) rememberCheckbox.checked = true;
      }
    }
  } catch {
    // Ignore if offline or opened via file://
  }

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const email = emailInput?.value.trim().toLowerCase() || "";
    const password = passwordInput?.value || "";

    if (!email || !password) {
      showMessage("Please enter both your email address and password.", true);
      return;
    }

    try {
      const res = await fetch("php/signin.php", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json"
        },
        credentials: "same-origin",
        body: JSON.stringify({
          email,
          password,
          remember_me: Boolean(rememberCheckbox?.checked)
        })
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        showMessage(data.message || "Incorrect email or password.", true);
        return;
      }

      showMessage("Sign in successful! Redirecting...", false);
      setTimeout(() => {
        window.location.href = "index.html";
      }, 250);
    } catch {
      showMessage("Could not connect to PHP server. Open via http://localhost/STUDYFLOW/.", true);
    }
  });
});
