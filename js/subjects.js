document.addEventListener("DOMContentLoaded", () => {
  const searchForm = document.getElementById("subject-search-form");
  const searchInput = document.getElementById("subject-search");
  const subjectsGrid = document.getElementById("subjects-grid");
  const subjectsTableBody = document.getElementById("subjects-table-body");

  const addSubjectForm = document.getElementById("add-subject-form");
  const subjectNameInput = document.getElementById("subject-name");
  const instructorInput = document.getElementById("instructor-name");
  const creditHoursInput = document.getElementById("credit-hours");
  const sectionTypeSelect = document.getElementById("section-type");
  const subjectSubmitBtn = addSubjectForm ? addSubjectForm.querySelector('button[type="submit"]') : null;

  const uploadMaterialForm = document.getElementById("upload-material-form");
  const materialSubjectSelect = document.getElementById("material-subject");
  const materialTitleInput = document.getElementById("material-title");
  const materialFileInput = document.getElementById("material-file");
  const materialsTableBody = document.getElementById("materials-table-body");

  let editingSubjectId = null;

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

  function formatFileSize(bytes) {
    if (bytes === null || bytes === undefined || bytes === "") return "—";
    const n = Number(bytes);
    if (Number.isNaN(n)) return "—";
    if (n < 1024) return `${n} B`;
    if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
    return `${(n / (1024 * 1024)).toFixed(2)} MB`;
  }

  // Build PDF / File Preview Modal
  const viewerModal = document.createElement("div");
  viewerModal.id = "material-viewer-modal";
  viewerModal.style.cssText = [
    "position:fixed", "inset:0", "background:rgba(15,42,71,.55)",
    "backdrop-filter:blur(4px)", "display:none", "align-items:center",
    "justify-content:center", "padding:20px", "z-index:1000"
  ].join(";");
  viewerModal.innerHTML = `
    <div style="background:#fff;border-radius:18px;width:min(920px,100%);height:min(85vh,760px);display:flex;flex-direction:column;overflow:hidden;box-shadow:0 24px 56px rgba(15,42,71,.28);border:1px solid #e4ecf8;">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;padding:14px 20px;border-bottom:1px solid #e4ecf8;background:#f7fafe;">
        <div>
          <h3 id="viewer-title" style="margin:0;font-size:17px;color:#0f2a47;">Material Preview</h3>
          <small id="viewer-subtitle" style="color:#6b7c93;"></small>
        </div>
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
          <a id="viewer-new-tab" href="#" target="_blank" rel="noopener" class="btn-secondary" style="padding:7px 14px;font-size:13px;">Open in New Tab</a>
          <a id="viewer-download" href="#" download class="btn-primary" style="padding:7px 14px;font-size:13px;">Download</a>
          <button type="button" id="viewer-close" class="btn-delete" style="padding:7px 14px;font-size:13px;">Close</button>
        </div>
      </div>
      <div id="viewer-body" style="flex:1;position:relative;background:#f4f8fe;display:flex;align-items:center;justify-content:center;">
        <iframe id="viewer-frame" title="Material Preview" style="width:100%;height:100%;border:0;"></iframe>
        <p id="viewer-fallback" style="display:none;padding:24px;text-align:center;color:#33455c;max-width:460px;"></p>
      </div>
    </div>
  `;
  document.body.appendChild(viewerModal);

  const viewerTitle = document.getElementById("viewer-title");
  const viewerSubtitle = document.getElementById("viewer-subtitle");
  const viewerNewTab = document.getElementById("viewer-new-tab");
  const viewerDownload = document.getElementById("viewer-download");
  const viewerClose = document.getElementById("viewer-close");
  const viewerFrame = document.getElementById("viewer-frame");
  const viewerFallback = document.getElementById("viewer-fallback");

  function closeViewerModal() {
    viewerModal.style.display = "none";
    if (viewerFrame) viewerFrame.src = "about:blank";
  }

  viewerClose?.addEventListener("click", closeViewerModal);
  viewerModal.addEventListener("click", (e) => {
    if (e.target === viewerModal) closeViewerModal();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && viewerModal.style.display === "flex") {
      closeViewerModal();
    }
  });

  function openMaterial(mat) {
    const fileUrl = mat.FileURL || "";
    const ext = (mat.FileType || "").toLowerCase();
    if (viewerTitle) viewerTitle.textContent = mat.Title;
    if (viewerSubtitle) viewerSubtitle.textContent = `${(ext || "file").toUpperCase()} • ${formatFileSize(mat.FileSize)}`;

    if (!fileUrl) {
      if (viewerFrame) viewerFrame.style.display = "none";
      if (viewerNewTab) viewerNewTab.style.display = "none";
      if (viewerDownload) viewerDownload.style.display = "none";
      if (viewerFallback) {
        viewerFallback.textContent = "File URL is missing.";
        viewerFallback.style.display = "block";
      }
      viewerModal.style.display = "flex";
      return;
    }

    const canInlinePreview = ext === "pdf" || ["png", "jpg", "jpeg", "gif", "webp", "svg", "txt"].includes(ext);

    if (viewerNewTab) {
      viewerNewTab.href = fileUrl;
      viewerNewTab.style.display = "inline-flex";
    }
    if (viewerDownload) {
      const dlSep = fileUrl.includes("?") ? "&" : "?";
      viewerDownload.href = `${fileUrl}${dlSep}download=1`;
      viewerDownload.download = `${mat.Title}.${ext || "pdf"}`;
      viewerDownload.style.display = "inline-flex";
    }

    if (canInlinePreview && viewerFrame) {
      viewerFallback.style.display = "none";
      viewerFrame.style.display = "block";
      viewerFrame.src = fileUrl;
    } else if (viewerFallback) {
      viewerFrame.style.display = "none";
      viewerFallback.textContent = `Preview is not supported in-browser for .${ext || "this"} files. Click "Download" above to open it on your device.`;
      viewerFallback.style.display = "block";
    }

    viewerModal.style.display = "flex";
  }

  function populateMaterialSubjects(subjects) {
    if (!materialSubjectSelect) return;
    const current = materialSubjectSelect.value;
    materialSubjectSelect.innerHTML = '<option value="">Select Subject</option>';

    (subjects || []).forEach((sub) => {
      const opt = document.createElement("option");
      opt.value = String(sub.SubjectID);
      opt.textContent = sub.SubjectName;
      materialSubjectSelect.appendChild(opt);
    });
    if (current) materialSubjectSelect.value = current;
  }

  function renderSubjects(subjects) {
    const query = (searchInput?.value || "").trim();

    if (subjectsGrid) {
      subjectsGrid.innerHTML = "";
      if (!subjects || subjects.length === 0) {
        const empty = document.createElement("p");
        empty.style.color = "#6b7c93";
        empty.textContent = query
          ? `No subjects matching "${query}".`
          : "No subjects added yet. Use '+ Add Subject' below to create one.";
        subjectsGrid.appendChild(empty);
      } else {
        subjects.forEach((sub) => {
          const card = document.createElement("article");
          card.className = "subject-card";

          const head = document.createElement("div");
          head.className = "subject-head";

          const icon = document.createElement("div");
          icon.className = "subject-icon";
          icon.textContent = sub.SubjectName.slice(0, 2).toUpperCase();

          const titleWrap = document.createElement("div");
          const title = document.createElement("h3");
          title.className = "subject-title";
          title.textContent = sub.SubjectName;

          const instr = document.createElement("p");
          instr.className = "subject-instructor";
          instr.textContent = sub.InstructorName || "Instructor TBD";

          titleWrap.append(title, instr);
          head.append(icon, titleWrap);

          const track = document.createElement("div");
          track.className = "progress";
          const bar = document.createElement("div");
          bar.className = "progress-bar";
          bar.style.width = `${sub.CompletionRate ?? 0}%`;
          track.appendChild(bar);

          const meta = document.createElement("div");
          meta.className = "subject-meta";
          const pctSpan = document.createElement("span");
          pctSpan.textContent = `${sub.CompletionRate ?? 0}% Complete`;
          const tasksSpan = document.createElement("span");
          tasksSpan.textContent = `${sub.TotalTasks ?? 0} Tasks • ${sub.CreditHours} Cr`;
          meta.append(pctSpan, tasksSpan);

          card.append(head, track, meta);
          subjectsGrid.appendChild(card);
        });
      }
    }

    if (subjectsTableBody) {
      subjectsTableBody.innerHTML = "";
      if (!subjects || subjects.length === 0) {
        const tr = document.createElement("tr");
        const td = document.createElement("td");
        td.colSpan = 7;
        td.style.textAlign = "center";
        td.style.color = "#6b7c93";
        td.textContent = "No subjects to display.";
        tr.appendChild(td);
        subjectsTableBody.appendChild(tr);
      } else {
        subjects.forEach((sub) => {
          const tr = document.createElement("tr");

          const tdName = document.createElement("td");
          tdName.textContent = sub.SubjectName;

          const tdInstr = document.createElement("td");
          tdInstr.textContent = sub.InstructorName || "—";

          const tdCredits = document.createElement("td");
          tdCredits.textContent = String(sub.CreditHours);

          const tdType = document.createElement("td");
          const typeBadge = document.createElement("span");
          typeBadge.className = "badge";
          typeBadge.textContent = sub.SectionType;
          tdType.appendChild(typeBadge);

          const tdComp = document.createElement("td");
          tdComp.textContent = `${sub.CompletionRate ?? 0}%`;

          const tdTasks = document.createElement("td");
          tdTasks.textContent = String(sub.TotalTasks ?? 0);

          const tdActions = document.createElement("td");
          tdActions.className = "action-buttons";

          const editBtn = document.createElement("button");
          editBtn.type = "button";
          editBtn.className = "btn-edit";
          editBtn.textContent = "Edit";
          editBtn.addEventListener("click", () => {
            editingSubjectId = sub.SubjectID;
            if (subjectNameInput) subjectNameInput.value = sub.SubjectName;
            if (instructorInput) instructorInput.value = sub.InstructorName || "";
            if (creditHoursInput) creditHoursInput.value = sub.CreditHours;
            if (sectionTypeSelect) sectionTypeSelect.value = sub.SectionType;
            if (subjectSubmitBtn) subjectSubmitBtn.textContent = "Update Subject";
            document.getElementById("add-subject-section")?.scrollIntoView({ behavior: "smooth" });
          });

          const deleteBtn = document.createElement("button");
          deleteBtn.type = "button";
          deleteBtn.className = "btn-delete";
          deleteBtn.textContent = "Delete";
          deleteBtn.addEventListener("click", async () => {
            const res = await apiFetch("php/subjects.php", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ action: "delete", subject_id: sub.SubjectID })
            });
            if (res?.success) {
              if (editingSubjectId === sub.SubjectID) {
                editingSubjectId = null;
                addSubjectForm?.reset();
                if (subjectSubmitBtn) subjectSubmitBtn.textContent = "Save Subject";
              }
              await loadSubjects();
              await loadMaterials();
            } else if (res?.message) {
              alert(res.message);
            }
          });

          tdActions.append(editBtn, deleteBtn);
          tr.append(tdName, tdInstr, tdCredits, tdType, tdComp, tdTasks, tdActions);
          subjectsTableBody.appendChild(tr);
        });
      }
    }
  }

  function renderMaterials(materials) {
    if (!materialsTableBody) return;
    materialsTableBody.innerHTML = "";

    if (!Array.isArray(materials) || materials.length === 0) {
      const tr = document.createElement("tr");
      const td = document.createElement("td");
      td.colSpan = 6;
      td.style.textAlign = "center";
      td.style.color = "#6b7c93";
      td.textContent = "No lecture materials uploaded yet.";
      tr.appendChild(td);
      materialsTableBody.appendChild(tr);
      return;
    }

    const sortedMaterials = materials.slice().sort((a, b) => {
      const subCmp = (a.SubjectName || "").localeCompare(b.SubjectName || "", undefined, {
        sensitivity: "base",
        numeric: true
      });
      if (subCmp !== 0) return subCmp;
      return (a.Title || "").localeCompare(b.Title || "", undefined, {
        sensitivity: "base",
        numeric: true
      });
    });

    sortedMaterials.forEach((mat) => {
      const tr = document.createElement("tr");

      const tdSub = document.createElement("td");
      tdSub.textContent = mat.SubjectName || "—";

      const tdTitle = document.createElement("td");
      const titleLink = document.createElement("a");
      titleLink.href = mat.FileURL || "#";
      titleLink.textContent = mat.Title;
      titleLink.style.color = "#1b63c8";
      titleLink.style.fontWeight = "600";
      titleLink.style.textDecoration = "none";
      titleLink.addEventListener("click", (e) => {
        e.preventDefault();
        openMaterial(mat);
      });
      tdTitle.appendChild(titleLink);

      const tdType = document.createElement("td");
      const badge = document.createElement("span");
      badge.className = "badge";
      badge.textContent = (mat.FileType || "file").toUpperCase();
      tdType.appendChild(badge);

      const tdSize = document.createElement("td");
      tdSize.textContent = formatFileSize(mat.FileSize);

      const tdDate = document.createElement("td");
      const d = mat.UploadedAt ? new Date(mat.UploadedAt.replace(" ", "T")) : null;
      tdDate.textContent = d && !Number.isNaN(d.getTime())
        ? d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })
        : (mat.UploadedAt || "—");

      const tdActions = document.createElement("td");
      tdActions.className = "action-buttons";

      const openBtn = document.createElement("button");
      openBtn.type = "button";
      openBtn.className = "btn-edit";
      openBtn.textContent = "Open";
      openBtn.addEventListener("click", () => openMaterial(mat));

      const delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className = "btn-delete";
      delBtn.textContent = "Delete";
      delBtn.addEventListener("click", async () => {
        const res = await apiFetch("php/materials.php", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "delete", material_id: mat.MaterialID })
        });
        if (res?.success) {
          loadMaterials();
        } else if (res?.message) {
          alert(res.message);
        }
      });

      tdActions.append(openBtn, delBtn);
      tr.append(tdSub, tdTitle, tdType, tdSize, tdDate, tdActions);
      materialsTableBody.appendChild(tr);
    });
  }

  async function loadSubjects() {
    const query = (searchInput?.value || "").trim();
    const url = query ? `php/subjects.php?q=${encodeURIComponent(query)}` : "php/subjects.php";
    const data = await apiFetch(url);
    if (!data?.success) return;

    renderSubjects(data.subjects || []);
    if (!query) {
      populateMaterialSubjects(data.subjects || []);
    }
  }

  async function loadMaterials() {
    const data = await apiFetch("php/materials.php");
    if (data?.success) {
      renderMaterials(data.materials || []);
    }
  }

  if (searchInput) {
    searchInput.addEventListener("input", loadSubjects);
  }
  if (searchForm) {
    searchForm.addEventListener("submit", (e) => {
      e.preventDefault();
      loadSubjects();
    });
  }

  if (addSubjectForm) {
    addSubjectForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const subjectName = subjectNameInput?.value.trim() || "";
      if (!subjectName) return;

      const payload = {
        action: editingSubjectId !== null ? "update" : "create",
        subject_id: editingSubjectId,
        subject_name: subjectName,
        instructor_name: instructorInput?.value.trim() || "",
        credit_hours: Number(creditHoursInput?.value) || 3,
        section_type: sectionTypeSelect?.value || "Theoretical"
      };

      const res = await apiFetch("php/subjects.php", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });

      if (res?.success) {
        editingSubjectId = null;
        if (subjectSubmitBtn) subjectSubmitBtn.textContent = "Save Subject";
        addSubjectForm.reset();
        if (creditHoursInput) creditHoursInput.value = "3";
        await loadSubjects();
        await loadMaterials();
      } else if (res?.message) {
        alert(res.message);
      }
    });
  }

  if (uploadMaterialForm) {
    uploadMaterialForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const subjectId = materialSubjectSelect?.value || "";
      const title = materialTitleInput?.value.trim() || "";
      const file = materialFileInput?.files?.[0];
      if (!subjectId || !title || !file) return;

      const formData = new FormData();
      formData.append("action", "upload");
      formData.append("subject_id", subjectId);
      formData.append("title", title);
      formData.append("material_file", file);

      const res = await apiFetch("php/materials.php", {
        method: "POST",
        body: formData
      });

      if (res?.success) {
        uploadMaterialForm.reset();
        await loadMaterials();
      } else if (res?.message) {
        alert(res.message);
      }
    });
  }

  loadSubjects();
  loadMaterials();
});
