document.addEventListener("DOMContentLoaded", () => {
  const DEFAULT_AVATAR = "assets/images/avatar-ahmed.svg";

  const mainContent = document.querySelector(".main-content");
  const currentDateEl = document.getElementById("current-date");
  const headerAvatarEl = document.getElementById("header-user-avatar");
  const studentAvatarEl = document.getElementById("student-avatar");
  const studentNameEl = document.getElementById("student-name");
  const studentMajorEl = document.getElementById("student-major");
  const studentFacultyEl = document.getElementById("student-faculty");
  const studentUnivEl = document.getElementById("student-university");

  const subjectsCountEl = document.getElementById("stat-subjects-count");
  const tasksCountEl = document.getElementById("stat-tasks-count");
  const completionRateEl = document.getElementById("stat-completion-rate");

  const examsBody = document.getElementById("upcoming-exams-body");
  const tasksList = document.getElementById("home-tasks-list");
  const addExamForm = document.getElementById("add-exam-form");
  const examSubjectSelect = document.getElementById("exam-subject");
  const examNameInput = document.getElementById("exam-name");
  const examDateInput = document.getElementById("exam-date");
  const examHourInput = document.getElementById("exam-hour");

  function showErrorBanner(message) {
    if (!mainContent) return;
    let banner = document.getElementById("home-error-banner");
    if (!banner) {
      banner = document.createElement("div");
      banner.id = "home-error-banner";
      banner.style.cssText = "padding:12px 16px;border-radius:12px;background:#fdecec;color:#c0392b;font-size:14px;font-weight:600;border:1px solid #f5c6cb;";
      mainContent.prepend(banner);
    }
    banner.textContent = message;
  }

  function clearErrorBanner() {
    document.getElementById("home-error-banner")?.remove();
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

      const data = await res.json();
      if (!res.ok || !data?.success) {
        showErrorBanner(data?.message || "Failed to load data from server.");
        return data;
      }

      clearErrorBanner();
      return data;
    } catch {
      showErrorBanner("Could not connect to PHP server. Open via http://localhost/STUDYFLOW/index.html.");
      return null;
    }
  }

  function setAvatar(imgEl, url) {
    if (!imgEl) return;
    imgEl.onerror = () => {
      imgEl.onerror = null;
      imgEl.src = DEFAULT_AVATAR;
    };
    if (url) {
      const sep = url.includes("?") ? "&" : "?";
      imgEl.src = `${url}${sep}_=${Date.now()}`;
    } else {
      imgEl.src = DEFAULT_AVATAR;
    }
  }

  function formatDateDisplay(isoDate) {
    if (!isoDate) return "";
    const d = new Date(isoDate + "T00:00:00");
    if (Number.isNaN(d.getTime())) return isoDate;
    return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
  }

  function getTimeLeftLabel(daysLeft) {
    const diff = Number(daysLeft);
    if (Number.isNaN(diff)) return "";
    if (diff < 0) return "Passed";
    if (diff === 0) return "Today";
    if (diff === 1) return "1 day";
    return `${diff} days`;
  }

  function renderCurrentDate(serverDate) {
    if (!currentDateEl) return;
    if (serverDate?.iso && serverDate?.formatted) {
      currentDateEl.setAttribute("datetime", serverDate.iso);
      currentDateEl.textContent = serverDate.formatted;
      return;
    }
    const now = new Date();
    const iso = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
    currentDateEl.setAttribute("datetime", iso);
    currentDateEl.textContent = now.toLocaleDateString("en-US", {
      weekday: "long",
      month: "long",
      day: "numeric",
      year: "numeric"
    });
  }

  function renderUserBanner(user) {
    if (!user) return;
    const majorText = user.Major
      ? (user.AcademicYear ? `${user.Major} • Year ${user.AcademicYear}` : user.Major)
      : "";

    if (studentNameEl) studentNameEl.textContent = user.FullName || "Welcome, Student";
    if (studentMajorEl) studentMajorEl.textContent = majorText;
    if (studentFacultyEl) studentFacultyEl.textContent = user.Faculty || "";
    if (studentUnivEl) studentUnivEl.textContent = user.University || "";

    setAvatar(headerAvatarEl, user.AvatarURL);
    setAvatar(studentAvatarEl, user.AvatarURL);
  }

  function renderStats(stats) {
    if (!stats) return;
    if (subjectsCountEl) subjectsCountEl.textContent = String(stats.subjects_count ?? 0);
    if (tasksCountEl) tasksCountEl.textContent = String(stats.tasks_count ?? 0);
    if (completionRateEl) completionRateEl.textContent = `${stats.completion_rate ?? 0}%`;
  }

  function renderExams(exams) {
    if (!examsBody) return;
    examsBody.innerHTML = "";

    if (!Array.isArray(exams) || exams.length === 0) {
      const tr = document.createElement("tr");
      const td = document.createElement("td");
      td.colSpan = 5;
      td.style.textAlign = "center";
      td.style.color = "#6b7c93";
      td.textContent = "No upcoming exams yet. Add one below.";
      tr.appendChild(td);
      examsBody.appendChild(tr);
      return;
    }

    exams.forEach((exam) => {
      const tr = document.createElement("tr");

      const tdSub = document.createElement("td");
      tdSub.textContent = exam.SubjectName || "General";

      const tdName = document.createElement("td");
      tdName.textContent = exam.ExamName;

      const tdDate = document.createElement("td");
      const timeEl = document.createElement("time");
      timeEl.dateTime = exam.ExamDate;
      timeEl.textContent = formatDateDisplay(exam.ExamDate);
      tdDate.appendChild(timeEl);

      const tdHour = document.createElement("td");
      tdHour.textContent = (exam.ExamHour || "").slice(0, 5) || "--:--";

      const tdLeft = document.createElement("td");
      const pill = document.createElement("span");
      pill.className = "pill";
      pill.textContent = getTimeLeftLabel(exam.DaysLeft);
      tdLeft.appendChild(pill);

      const delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className = "btn-delete";
      delBtn.style.marginLeft = "8px";
      delBtn.textContent = "×";
      delBtn.setAttribute("aria-label", `Delete ${exam.ExamName}`);
      delBtn.addEventListener("click", async () => {
        const res = await apiFetch("php/exams.php", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "delete", exam_id: exam.ExamID })
        });
        if (res?.success) loadDashboard();
      });
      tdLeft.appendChild(delBtn);

      tr.append(tdSub, tdName, tdDate, tdHour, tdLeft);
      examsBody.appendChild(tr);
    });
  }

  function renderTasksPreview(tasks) {
    if (!tasksList) return;
    tasksList.innerHTML = "";

    if (!Array.isArray(tasks) || tasks.length === 0) {
      const empty = document.createElement("p");
      empty.style.color = "#6b7c93";
      empty.style.fontSize = "14px";
      empty.textContent = "No tasks added yet. Click '+ New Task' to create one.";
      tasksList.appendChild(empty);
      return;
    }

    tasks.forEach((task) => {
      const item = document.createElement("article");
      item.className = "task-preview-item";

      const info = document.createElement("div");
      info.className = "task-info";
      info.style.display = "flex";
      info.style.alignItems = "center";
      info.style.gap = "10px";

      const checkbox = document.createElement("input");
      checkbox.type = "checkbox";
      checkbox.id = `home-task-${task.TaskID}`;
      checkbox.checked = task.Status === "Completed";
      checkbox.addEventListener("change", async () => {
        const res = await apiFetch("php/tasks.php", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "toggle", task_id: task.TaskID })
        });
        if (res?.success) loadDashboard();
      });

      const textWrap = document.createElement("div");
      const label = document.createElement("label");
      label.htmlFor = checkbox.id;
      label.className = "task-title";
      label.textContent = task.TaskName;
      if (task.Status === "Completed") {
        label.style.textDecoration = "line-through";
        label.style.opacity = "0.65";
      }

      const due = document.createElement("p");
      due.className = "task-date";
      due.textContent = `${formatDateDisplay(task.DueDate)}${task.SubjectName ? " • " + task.SubjectName : ""}`;

      textWrap.append(label, due);
      info.append(checkbox, textWrap);

      const badge = document.createElement("span");
      const prio = (task.Priority || "Medium").toLowerCase();
      badge.className = `priority-badge priority-${prio}`;
      badge.textContent = task.Priority || "Medium";

      item.append(info, badge);
      tasksList.appendChild(item);
    });
  }

  async function populateExamSubjects() {
    if (!examSubjectSelect) return;
    const data = await apiFetch("php/subjects.php");
    if (!data?.success) return;

    const current = examSubjectSelect.value;
    examSubjectSelect.innerHTML = '<option value="">Select Subject</option>';
    (data.subjects || []).forEach((sub) => {
      const opt = document.createElement("option");
      opt.value = String(sub.SubjectID);
      opt.textContent = sub.SubjectName;
      examSubjectSelect.appendChild(opt);
    });
    if (current) examSubjectSelect.value = current;
  }

  async function loadDashboard() {
    const data = await apiFetch("php/home.php");
    if (!data?.success) return;
    renderCurrentDate(data.current_date);
    renderUserBanner(data.user);
    renderStats(data.stats);
    renderExams(data.exams);
    renderTasksPreview(data.tasks);
  }

  if (addExamForm) {
    addExamForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const subjectId = examSubjectSelect?.value || "";
      const examName = examNameInput?.value.trim() || "";
      const examDate = examDateInput?.value || "";
      const examHour = examHourInput?.value || "";

      if (!subjectId || !examName || !examDate || !examHour) return;

      const res = await apiFetch("php/exams.php", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "create",
          subject_id: subjectId,
          exam_name: examName,
          exam_date: examDate,
          exam_hour: examHour
        })
      });

      if (res?.success) {
        addExamForm.reset();
        loadDashboard();
      }
    });
  }

  renderCurrentDate(null);
  loadDashboard();
  populateExamSubjects();
});
