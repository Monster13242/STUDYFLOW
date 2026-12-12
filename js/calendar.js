document.addEventListener("DOMContentLoaded", () => {
  const DEFAULT_AVATAR = "assets/images/avatar-ahmed.svg";

  const monthLabel = document.getElementById("current-month-label");
  const calendarBody = document.getElementById("calendar-grid-body");
  const prevBtn = document.getElementById("prev-month");
  const nextBtn = document.getElementById("next-month");
  const viewButtons = document.querySelectorAll(".view-btn");
  const headerAvatar = document.getElementById("header-user-avatar");

  if (!calendarBody || !monthLabel) return;

  const monthNames = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December"
  ];

  // Start from the device's current date
  const today = new Date();
  let activeYear = today.getFullYear();
  let activeMonth = today.getMonth();
  let selectedDateStr = formatISODate(today.getFullYear(), today.getMonth(), today.getDate());
  let currentView = "month";
  let lastClickDate = "";
  let lastClickTime = 0;

  let cachedTasks = [];
  let cachedSubjects = [];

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
      return null;
    }
  }

  function formatISODate(year, month, day) {
    const m = String(month + 1).padStart(2, "0");
    const d = String(day).padStart(2, "0");
    return `${year}-${m}-${d}`;
  }

  function groupTasksByDate() {
    const byDate = {};
    cachedTasks.forEach((task) => {
      if (!task.DueDate) return;
      if (!byDate[task.DueDate]) byDate[task.DueDate] = [];
      byDate[task.DueDate].push(task);
    });
    return byDate;
  }

  // Build quick-add task modal for double-click on any calendar day
  const modalOverlay = document.createElement("div");
  modalOverlay.id = "calendar-task-modal";
  modalOverlay.style.cssText = [
    "position:fixed", "inset:0", "background:rgba(15,42,71,.45)",
    "backdrop-filter:blur(4px)", "display:none", "align-items:center",
    "justify-content:center", "padding:20px", "z-index:1000"
  ].join(";");

  modalOverlay.innerHTML = `
    <div style="background:#fff;border-radius:18px;width:min(440px,100%);padding:24px 26px;box-shadow:0 24px 50px rgba(15,42,71,.22);border:1px solid #e4ecf8;">
      <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:16px;">
        <h3 id="modal-date-heading" style="color:#0f2a47;font-size:19px;margin:0;">Add Task</h3>
        <button type="button" id="close-cal-modal" class="btn-secondary" style="padding:6px 12px;">Close</button>
      </div>
      <form id="cal-quick-task-form">
        <div class="form-group">
          <label for="cal-task-name">Task Name</label>
          <input type="text" id="cal-task-name" name="task_name" placeholder="Enter task name" maxlength="200" required>
        </div>
        <div class="form-group">
          <label for="cal-task-subject">Subject (Optional)</label>
          <select id="cal-task-subject" name="subject_id">
            <option value="">Select Subject (Optional)</option>
          </select>
        </div>
        <div class="form-group">
          <label for="cal-task-priority">Priority</label>
          <select id="cal-task-priority" name="priority">
            <option value="Low">Low</option>
            <option value="Medium" selected>Medium</option>
            <option value="High">High</option>
          </select>
        </div>
        <div class="form-group">
          <label for="cal-task-date">Due Date</label>
          <input type="date" id="cal-task-date" name="due_date" required>
        </div>
        <div class="form-actions">
          <button type="submit" class="btn-primary" style="width:100%;">Save Task</button>
        </div>
      </form>
    </div>
  `;
  document.body.appendChild(modalOverlay);

  const modalHeading = document.getElementById("modal-date-heading");
  const closeModalBtn = document.getElementById("close-cal-modal");
  const quickForm = document.getElementById("cal-quick-task-form");
  const taskNameInput = document.getElementById("cal-task-name");
  const taskSubjectSelect = document.getElementById("cal-task-subject");
  const taskPrioritySelect = document.getElementById("cal-task-priority");
  const taskDateInput = document.getElementById("cal-task-date");

  function openTaskModal(dateStr) {
    if (taskSubjectSelect) {
      taskSubjectSelect.innerHTML = '<option value="">Select Subject (Optional)</option>';
      cachedSubjects.forEach((sub) => {
        const opt = document.createElement("option");
        opt.value = String(sub.SubjectID);
        opt.textContent = sub.SubjectName;
        taskSubjectSelect.appendChild(opt);
      });
    }

    modalHeading.textContent = `Add Task — ${dateStr}`;
    taskDateInput.value = dateStr;
    taskNameInput.value = "";
    if (taskSubjectSelect) taskSubjectSelect.value = "";
    taskPrioritySelect.value = "Medium";
    modalOverlay.style.display = "flex";
    setTimeout(() => taskNameInput.focus(), 30);
  }

  function closeTaskModal() {
    modalOverlay.style.display = "none";
  }

  closeModalBtn.addEventListener("click", closeTaskModal);
  modalOverlay.addEventListener("click", (e) => {
    if (e.target === modalOverlay) closeTaskModal();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && modalOverlay.style.display === "flex") {
      closeTaskModal();
    }
  });

  quickForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const taskName = taskNameInput.value.trim();
    const dueDate = taskDateInput.value;
    if (!taskName || !dueDate) return;

    const res = await apiFetch("php/tasks.php", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "create",
        task_name: taskName,
        subject_id: taskSubjectSelect?.value || "",
        priority: taskPrioritySelect.value || "Medium",
        status: "To Do",
        due_date: dueDate
      })
    });

    if (res?.success) {
      selectedDateStr = dueDate;
      closeTaskModal();
      await loadCalendarData();
    } else if (res?.message) {
      alert(res.message);
    }
  });

  function createDayCell(year, month, day, isOtherMonth, tasksByDate) {
    const td = document.createElement("td");
    const dateStr = formatISODate(year, month, day);
    td.dataset.date = dateStr;

    if (isOtherMonth) {
      td.classList.add("other-month");
    }

    const todayStr = formatISODate(today.getFullYear(), today.getMonth(), today.getDate());
    if (dateStr === todayStr) {
      td.classList.add("today");
    }
    if (dateStr === selectedDateStr) {
      td.classList.add("selected-day");
    }

    const span = document.createElement("span");
    span.className = "day-num";
    span.textContent = day;
    td.appendChild(span);

    const dayTasks = tasksByDate[dateStr] || [];
    if (dayTasks.length > 0) {
      td.classList.add("has-event");
      dayTasks.forEach((task) => {
        const badge = document.createElement("div");
        badge.className = "calendar-event task";
        badge.textContent = task.TaskName;
        badge.title = `${task.TaskName}${task.SubjectName ? " — " + task.SubjectName : ""} (${task.Priority} • ${task.Status})`;
        if (task.Status === "Completed") {
          badge.style.textDecoration = "line-through";
          badge.style.opacity = "0.65";
        }
        td.appendChild(badge);
      });
    }

    td.addEventListener("click", () => {
      const now = Date.now();
      const isDoubleClick = dateStr === lastClickDate && now - lastClickTime <= 420;
      selectedDateStr = dateStr;

      if (isDoubleClick) {
        lastClickDate = "";
        lastClickTime = 0;
        renderCalendar();
        openTaskModal(dateStr);
      } else {
        lastClickDate = dateStr;
        lastClickTime = now;
        renderCalendar();
      }
    });

    return td;
  }

  function renderMonthGrid() {
    monthLabel.textContent = `${monthNames[activeMonth]} ${activeYear}`;
    calendarBody.innerHTML = "";

    const tasksByDate = groupTasksByDate();
    const firstDayIndex = (new Date(activeYear, activeMonth, 1).getDay() + 1) % 7; // 0 (Sat) .. 6 (Fri)
    const daysInMonth = new Date(activeYear, activeMonth + 1, 0).getDate();
    const prevMonthDays = new Date(activeYear, activeMonth, 0).getDate();

    const prevMonth = activeMonth === 0 ? 11 : activeMonth - 1;
    const prevYear = activeMonth === 0 ? activeYear - 1 : activeYear;
    const nextMonth = activeMonth === 11 ? 0 : activeMonth + 1;
    const nextYear = activeMonth === 11 ? activeYear + 1 : activeYear;

    const totalCells = Math.ceil((firstDayIndex + daysInMonth) / 7) * 7;
    let currentRow = document.createElement("tr");

    for (let cell = 0; cell < totalCells; cell++) {
      let td;

      if (cell < firstDayIndex) {
        const day = prevMonthDays - firstDayIndex + cell + 1;
        td = createDayCell(prevYear, prevMonth, day, true, tasksByDate);
      } else if (cell < firstDayIndex + daysInMonth) {
        const day = cell - firstDayIndex + 1;
        td = createDayCell(activeYear, activeMonth, day, false, tasksByDate);
      } else {
        const day = cell - (firstDayIndex + daysInMonth) + 1;
        td = createDayCell(nextYear, nextMonth, day, true, tasksByDate);
      }

      currentRow.appendChild(td);

      if ((cell + 1) % 7 === 0) {
        calendarBody.appendChild(currentRow);
        currentRow = document.createElement("tr");
      }
    }
  }

  function renderWeekView() {
    const refDate = new Date(selectedDateStr + "T00:00:00");
    activeYear = refDate.getFullYear();
    activeMonth = refDate.getMonth();
    monthLabel.textContent = `${monthNames[activeMonth]} ${activeYear} (Week)`;
    calendarBody.innerHTML = "";

    const tasksByDate = groupTasksByDate();
    const startOfWeek = new Date(refDate);
    const dayOffset = (refDate.getDay() + 1) % 7; // 0 (Sat) .. 6 (Fri)
    startOfWeek.setDate(refDate.getDate() - dayOffset);

    const row = document.createElement("tr");
    for (let i = 0; i < 7; i++) {
      const d = new Date(startOfWeek);
      d.setDate(startOfWeek.getDate() + i);
      const isOtherMonth = d.getMonth() !== activeMonth;
      row.appendChild(createDayCell(d.getFullYear(), d.getMonth(), d.getDate(), isOtherMonth, tasksByDate));
    }
    calendarBody.appendChild(row);
  }

  function renderDayView() {
    const refDate = new Date(selectedDateStr + "T00:00:00");
    activeYear = refDate.getFullYear();
    activeMonth = refDate.getMonth();
    monthLabel.textContent = `${monthNames[activeMonth]} ${refDate.getDate()}, ${activeYear}`;
    calendarBody.innerHTML = "";

    const tasksByDate = groupTasksByDate();
    const row = document.createElement("tr");
    const td = createDayCell(activeYear, activeMonth, refDate.getDate(), false, tasksByDate);
    td.colSpan = 7;
    row.appendChild(td);
    calendarBody.appendChild(row);
  }

  function renderCalendar() {
    if (currentView === "week") {
      renderWeekView();
    } else if (currentView === "day") {
      renderDayView();
    } else {
      renderMonthGrid();
    }
  }

  async function loadCalendarData() {
    const [tasksRes, subjectsRes, profileRes] = await Promise.all([
      apiFetch("php/tasks.php"),
      apiFetch("php/subjects.php"),
      apiFetch("php/profile.php")
    ]);

    if (tasksRes?.success) cachedTasks = tasksRes.tasks || [];
    if (subjectsRes?.success) cachedSubjects = subjectsRes.subjects || [];
    if (profileRes?.success && headerAvatar) {
      headerAvatar.onerror = () => {
        headerAvatar.onerror = null;
        headerAvatar.src = DEFAULT_AVATAR;
      };
      if (profileRes.user?.AvatarURL) {
        const sep = profileRes.user.AvatarURL.includes("?") ? "&" : "?";
        headerAvatar.src = `${profileRes.user.AvatarURL}${sep}_=${Date.now()}`;
      }
    }

    renderCalendar();
  }

  prevBtn.addEventListener("click", () => {
    if (currentView === "week") {
      const d = new Date(selectedDateStr + "T00:00:00");
      d.setDate(d.getDate() - 7);
      selectedDateStr = formatISODate(d.getFullYear(), d.getMonth(), d.getDate());
    } else if (currentView === "day") {
      const d = new Date(selectedDateStr + "T00:00:00");
      d.setDate(d.getDate() - 1);
      selectedDateStr = formatISODate(d.getFullYear(), d.getMonth(), d.getDate());
    } else {
      activeMonth--;
      if (activeMonth < 0) {
        activeMonth = 11;
        activeYear--;
      }
    }
    renderCalendar();
  });

  nextBtn.addEventListener("click", () => {
    if (currentView === "week") {
      const d = new Date(selectedDateStr + "T00:00:00");
      d.setDate(d.getDate() + 7);
      selectedDateStr = formatISODate(d.getFullYear(), d.getMonth(), d.getDate());
    } else if (currentView === "day") {
      const d = new Date(selectedDateStr + "T00:00:00");
      d.setDate(d.getDate() + 1);
      selectedDateStr = formatISODate(d.getFullYear(), d.getMonth(), d.getDate());
    } else {
      activeMonth++;
      if (activeMonth > 11) {
        activeMonth = 0;
        activeYear++;
      }
    }
    renderCalendar();
  });

  viewButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      viewButtons.forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      currentView = btn.dataset.view || "month";
      renderCalendar();
    });
  });

  renderCalendar();
  loadCalendarData();
});
