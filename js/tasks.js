document.addEventListener("DOMContentLoaded", () => {
  const tableBody = document.getElementById("tasks-table-body");
  const filterTabs = document.querySelectorAll(".filter-tab");
  const taskForm = document.getElementById("new-task-form");
  const titleInput = document.getElementById("new-task-title");
  const subjectSelect = document.getElementById("new-task-subject");
  const descInput = document.getElementById("new-task-description");
  const prioritySelect = document.getElementById("new-task-priority");
  const statusSelect = document.getElementById("new-task-status");
  const dateInput = document.getElementById("new-task-date");
  const submitBtn = taskForm ? taskForm.querySelector('button[type="submit"]') : null;

  let activeFilter = "all";
  let editingTaskId = null;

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
      return { success: false, message: "Could not connect to PHP server." };
    }
  }

  function formatDisplayDate(isoDate) {
    if (!isoDate) return "";
    const d = new Date(isoDate + "T00:00:00");
    if (Number.isNaN(d.getTime())) return isoDate;
    return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
  }

  function getStatusClass(status) {
    if (status === "Completed") return "status-badge completed";
    if (status === "In Progress") return "status-badge in-progress";
    return "status-badge";
  }

  function getPriorityClass(priority) {
    if (priority === "High") return "priority-badge priority-high";
    if (priority === "Low") return "priority-badge priority-low";
    return "priority-badge priority-medium";
  }

  async function populateSubjectsDropdown() {
    if (!subjectSelect) return;
    const data = await apiFetch("php/subjects.php");
    if (!data?.success) return;

    const currentVal = subjectSelect.value;
    subjectSelect.innerHTML = '<option value="">Select Subject (Optional)</option>';
    (data.subjects || []).forEach((sub) => {
      const opt = document.createElement("option");
      opt.value = String(sub.SubjectID);
      opt.textContent = sub.SubjectName;
      subjectSelect.appendChild(opt);
    });
    if (currentVal) subjectSelect.value = currentVal;
  }

  function renderTasks(tasks) {
    if (!tableBody) return;
    tableBody.innerHTML = "";

    if (!Array.isArray(tasks) || tasks.length === 0) {
      const emptyRow = document.createElement("tr");
      const td = document.createElement("td");
      td.colSpan = 6;
      td.style.textAlign = "center";
      td.style.color = "#6b7c93";
      td.textContent = "No tasks yet. Use '+ New Task' below to add one.";
      emptyRow.appendChild(td);
      tableBody.appendChild(emptyRow);
      return;
    }

    tasks.forEach((task) => {
      const tr = document.createElement("tr");
      tr.dataset.status = task.Status;

      const tdCheck = document.createElement("td");
      const checkbox = document.createElement("input");
      checkbox.type = "checkbox";
      checkbox.id = `task-${task.TaskID}`;
      checkbox.checked = task.Status === "Completed";
      checkbox.setAttribute("aria-label", `Mark ${task.TaskName} complete`);
      checkbox.addEventListener("change", async () => {
        const res = await apiFetch("php/tasks.php", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "toggle", task_id: task.TaskID })
        });
        if (res?.success) loadTasks();
      });
      tdCheck.appendChild(checkbox);

      const tdTitle = document.createElement("td");
      const label = document.createElement("label");
      label.htmlFor = checkbox.id;
      label.className = "task-title";
      label.textContent = task.TaskName;
      if (task.Status === "Completed") {
        label.style.textDecoration = "line-through";
        label.style.opacity = "0.65";
      }
      tdTitle.appendChild(label);

      if (task.SubjectName) {
        const subDiv = document.createElement("div");
        subDiv.className = "task-subject";
        subDiv.textContent = task.SubjectName;
        tdTitle.appendChild(subDiv);
      }

      const tdStatus = document.createElement("td");
      const statusSpan = document.createElement("span");
      statusSpan.className = getStatusClass(task.Status);
      statusSpan.textContent = task.Status;
      tdStatus.appendChild(statusSpan);

      const tdPriority = document.createElement("td");
      const prioSpan = document.createElement("span");
      prioSpan.className = getPriorityClass(task.Priority);
      prioSpan.textContent = task.Priority;
      tdPriority.appendChild(prioSpan);

      const tdDate = document.createElement("td");
      const timeEl = document.createElement("time");
      timeEl.dateTime = task.DueDate;
      timeEl.textContent = formatDisplayDate(task.DueDate);
      tdDate.appendChild(timeEl);

      const tdActions = document.createElement("td");
      tdActions.className = "action-buttons";

      const editBtn = document.createElement("button");
      editBtn.type = "button";
      editBtn.className = "btn-edit";
      editBtn.textContent = "Edit";
      editBtn.addEventListener("click", () => {
        editingTaskId = task.TaskID;
        if (titleInput) titleInput.value = task.TaskName;
        if (subjectSelect) subjectSelect.value = task.SubjectID ? String(task.SubjectID) : "";
        if (descInput) descInput.value = task.Description || "";
        if (prioritySelect) prioritySelect.value = task.Priority || "Medium";
        if (statusSelect) statusSelect.value = task.Status || "To Do";
        if (dateInput) dateInput.value = task.DueDate || "";
        if (submitBtn) submitBtn.textContent = "Update Task";
        document.getElementById("new-task-section")?.scrollIntoView({ behavior: "smooth" });
      });

      const deleteBtn = document.createElement("button");
      deleteBtn.type = "button";
      deleteBtn.className = "btn-delete";
      deleteBtn.textContent = "Delete";
      deleteBtn.addEventListener("click", async () => {
        const res = await apiFetch("php/tasks.php", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "delete", task_id: task.TaskID })
        });
        if (res?.success) {
          if (editingTaskId === task.TaskID) {
            editingTaskId = null;
            taskForm?.reset();
            if (submitBtn) submitBtn.textContent = "Add Task";
          }
          loadTasks();
        }
      });

      tdActions.append(editBtn, deleteBtn);
      tr.append(tdCheck, tdTitle, tdStatus, tdPriority, tdDate, tdActions);
      tableBody.appendChild(tr);
    });
  }

  async function loadTasks() {
    const url = activeFilter === "all"
      ? "php/tasks.php"
      : `php/tasks.php?status=${encodeURIComponent(activeFilter)}`;
    const data = await apiFetch(url);
    if (data?.success) {
      renderTasks(data.tasks || []);
    }
  }

  filterTabs.forEach((tab) => {
    tab.addEventListener("click", (e) => {
      e.preventDefault();
      filterTabs.forEach((t) => t.classList.remove("active"));
      tab.classList.add("active");
      activeFilter = tab.dataset.filter || "all";
      loadTasks();
    });
  });

  if (taskForm) {
    taskForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const taskName = titleInput?.value.trim() || "";
      const dueDate = dateInput?.value || "";
      if (!taskName || !dueDate) return;

      const payload = {
        action: editingTaskId !== null ? "update" : "create",
        task_id: editingTaskId,
        task_name: taskName,
        subject_id: subjectSelect?.value || "",
        description: descInput?.value.trim() || "",
        priority: prioritySelect?.value || "Medium",
        status: statusSelect?.value || "To Do",
        due_date: dueDate
      };

      const res = await apiFetch("php/tasks.php", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });

      if (res?.success) {
        editingTaskId = null;
        if (submitBtn) submitBtn.textContent = "Add Task";
        taskForm.reset();
        if (prioritySelect) prioritySelect.value = "Medium";
        if (statusSelect) statusSelect.value = "To Do";
        loadTasks();
      } else if (res?.message) {
        alert(res.message);
      }
    });
  }

  populateSubjectsDropdown();
  loadTasks();
});
