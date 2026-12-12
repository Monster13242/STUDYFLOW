document.addEventListener("DOMContentLoaded", () => {
  const DEFAULT_AVATAR = "assets/images/avatar-ahmed.svg";

  const avatarImg = document.getElementById("profile-avatar-img");
  const avatarInput = document.getElementById("avatar-file-input");
  const studentNameHeading = document.getElementById("profile-student-name");
  const studentMajorBadge = document.getElementById("profile-student-major");

  const miniSubjectsEl = document.getElementById("mini-stat-subjects");
  const miniTasksEl = document.getElementById("mini-stat-tasks");
  const statSubjectsEl = document.getElementById("stat-subjects-count");
  const statTasksEl = document.getElementById("stat-tasks-count");
  const statRateEl = document.getElementById("stat-completion-rate");

  const infoFullname = document.getElementById("info-fullname");
  const infoEmail = document.getElementById("info-email");
  const infoUniversity = document.getElementById("info-university");
  const infoFaculty = document.getElementById("info-faculty");
  const infoAcademicYear = document.getElementById("info-academic-year");
  const infoMajor = document.getElementById("info-major");
  const infoMinor = document.getElementById("info-minor");

  const editForm = document.getElementById("edit-profile-form");
  const editFullname = document.getElementById("edit-fullname");
  const editEmail = document.getElementById("edit-email");
  const editUniversity = document.getElementById("edit-university");
  const editFaculty = document.getElementById("edit-faculty");
  const editAcademicYear = document.getElementById("edit-academic-year");
  const editMajor = document.getElementById("edit-major");
  const editMinor = document.getElementById("edit-minor");

  const statusMsg = document.createElement("p");
  statusMsg.style.marginTop = "10px";
  statusMsg.style.fontSize = "13.5px";
  statusMsg.style.fontWeight = "600";
  statusMsg.style.display = "none";
  if (editForm) editForm.appendChild(statusMsg);

  function showStatus(text, isError = false) {
    statusMsg.textContent = text;
    statusMsg.style.color = isError ? "#c0392b" : "#1e7a4d";
    statusMsg.style.display = "block";
    setTimeout(() => {
      statusMsg.style.display = "none";
    }, 3500);
  }

  function setAvatar(url) {
    if (!avatarImg) return;
    avatarImg.onerror = () => {
      avatarImg.onerror = null;
      avatarImg.src = DEFAULT_AVATAR;
    };
    if (url) {
      const sep = url.includes("?") ? "&" : "?";
      avatarImg.src = `${url}${sep}_=${Date.now()}`;
    } else {
      avatarImg.src = DEFAULT_AVATAR;
    }
  }

  async function apiFetch(url, options = {}) {
    try {
      const res = await fetch(url, {
        credentials: "same-origin",
        ...options,
        headers: {
          Accept: "application/json",
          ...(options.headers || {})
        }
      });
      if (res.status === 401) {
        window.location.href = "signin.html";
        return null;
      }
      return await res.json();
    } catch {
      showStatus("Could not connect to PHP server.", true);
      return null;
    }
  }

  function renderProfile(user, stats) {
    if (user) {
      if (studentNameHeading) studentNameHeading.textContent = user.FullName || "Student Profile";
      if (studentMajorBadge) studentMajorBadge.textContent = user.Major || "";
      setAvatar(user.AvatarURL);

      if (infoFullname) infoFullname.textContent = user.FullName || "—";
      if (infoEmail) infoEmail.textContent = user.Email || "—";
      if (infoUniversity) infoUniversity.textContent = user.University || "—";
      if (infoFaculty) infoFaculty.textContent = user.Faculty || "—";
      if (infoAcademicYear) infoAcademicYear.textContent = user.AcademicYear ? `Year ${user.AcademicYear}` : "—";
      if (infoMajor) infoMajor.textContent = user.Major || "—";
      if (infoMinor) infoMinor.textContent = user.Minor || "—";

      if (editFullname) editFullname.value = user.FullName || "";
      if (editEmail) editEmail.value = user.Email || "";
      if (editUniversity) editUniversity.value = user.University || "";
      if (editFaculty) editFaculty.value = user.Faculty || "";
      if (editAcademicYear) editAcademicYear.value = user.AcademicYear || "";
      if (editMajor) editMajor.value = user.Major || "";
      if (editMinor) editMinor.value = user.Minor || "";
    }

    if (stats) {
      const subCount = String(stats.subjects_count ?? 0);
      const taskCount = String(stats.tasks_count ?? 0);
      const rate = `${stats.completion_rate ?? 0}%`;

      if (miniSubjectsEl) miniSubjectsEl.textContent = subCount;
      if (miniTasksEl) miniTasksEl.textContent = taskCount;
      if (statSubjectsEl) statSubjectsEl.textContent = subCount;
      if (statTasksEl) statTasksEl.textContent = taskCount;
      if (statRateEl) statRateEl.textContent = rate;
    }
  }

  async function loadProfile() {
    const data = await apiFetch("php/profile.php");
    if (data?.success) {
      renderProfile(data.user, data.stats);
    } else if (data?.message) {
      showStatus(data.message, true);
    }
  }

  if (avatarInput && avatarImg) {
    avatarInput.addEventListener("change", async () => {
      const file = avatarInput.files?.[0];
      if (!file) return;

      const formData = new FormData();
      formData.append("action", "upload_avatar");
      formData.append("avatar", file);

      const data = await apiFetch("php/profile.php", {
        method: "POST",
        body: formData
      });

      if (data?.success && data.avatar_url) {
        setAvatar(data.avatar_url);
        showStatus("Avatar updated successfully.");
      } else {
        showStatus(data?.message || "Failed to upload avatar.", true);
      }
    });
  }

  if (editForm) {
    editForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const payload = {
        action: "update_profile",
        full_name: editFullname?.value.trim() || "",
        email: editEmail?.value.trim() || "",
        university: editUniversity?.value.trim() || "",
        faculty: editFaculty?.value.trim() || "",
        academic_year: editAcademicYear?.value.trim() || "",
        major: editMajor?.value.trim() || "",
        minor: editMinor?.value.trim() || ""
      };

      const data = await apiFetch("php/profile.php", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });

      if (data?.success) {
        await loadProfile();
        showStatus("Profile changes saved successfully.");
      } else {
        showStatus(data?.message || "Could not update profile.", true);
      }
    });
  }

  loadProfile();
});
