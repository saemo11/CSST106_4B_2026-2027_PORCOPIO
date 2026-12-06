
    const starterActivities = [
      { n: 1, title: "Image Representation & Manipulation", week: "Week 1–2", cat: "Image Processing", desc: "Explore image arrays, color spaces, pixel editing, ROI cropping, resizing, and rotation.", url: "", done: false },
      { n: 2, title: "Edge Detection (Sobel vs. Canny)", week: "Week 3–4", cat: "Image Processing", desc: "Explore smoothing, Sobel gradients, and Canny edge detection.", url: "", done: false },
      { n: 3, title: "Histogram Equalization & Contrast", week: "Week 4–5", cat: "Image Processing", desc: "Study image histograms, contrast stretching, and equalization.", url: "", done: false },
      { n: 4, title: "SURF, SIFT & ORB Feature Matching", week: "Week 6", cat: "Features & ML", desc: "Explore keypoint detection, descriptors, and feature matching.", url: "", done: false },
      { n: 5, title: "PCA Facial Recognition (Eigenfaces)", week: "Week 7–8", cat: "Features & ML", desc: "Explore PCA, eigenfaces, face representation, and recognition.", url: "", done: false },
      { n: 6, title: "YOLOv11 Real-Time Object Detection", week: "Week 8–9", cat: "Deep Learning", desc: "Explore object detection, confidence thresholds, and model inference.", url: "", done: false },
      { n: 7, title: "Image Segmentation Techniques", week: "Week 13", cat: "Deep Learning", desc: "Explore thresholding, region-based methods, contours, and segmentation metrics.", url: "", done: false }
    ];
    const $ = (id) => document.getElementById(id);
    const safeRead = (key, fallback) => {
      try { const parsed = JSON.parse(localStorage.getItem(key)); return parsed ?? fallback; }
      catch { return fallback; }
    };
    let activities = safeRead("visionLabData", starterActivities);
    if (!Array.isArray(activities)) activities = starterActivities;
    let profile = safeRead("visionLabProfile", { name: "Student", email: "student@example.com", about: "" });
    let activeFilter = "All";
    let toastTimer;

    function saveActivities() { localStorage.setItem("visionLabData", JSON.stringify(activities)); }
    function escapeHtml(value) {
      return String(value ?? "").replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
    }
    function initials(name) {
      return String(name || "Student").trim().split(/\s+/).slice(0, 2).map(part => part[0] || "").join("").toUpperCase() || "ST";
    }
    function showToast(message) {
      const toast = $("toast"); toast.textContent = message; toast.classList.add("show");
      clearTimeout(toastTimer); toastTimer = setTimeout(() => toast.classList.remove("show"), 2600);
    }
    function activityRow(item, compact = false) {
      const title = escapeHtml(item.title || "Untitled activity");
      const description = escapeHtml(item.desc || "Add an activity description.");
      const category = escapeHtml(item.cat || "Other");
      const week = escapeHtml(item.week || "Schedule TBD");
      const n = Number(item.n) || 0;
      if (compact) return `<article class="activity-row"><div class="activity-icon" aria-hidden="true">${item.done ? "✓" : "✦"}</div><div class="activity-copy"><h3>${title}</h3><p>${description}</p><div class="activity-meta">Lab ${String(n).padStart(2, "0")} · ${week} · ${category}</div></div><button class="button small" type="button" data-open="${n}">Open <span aria-hidden="true">→</span></button></article>`;
      return `<article class="activity-row"><div class="activity-icon" aria-hidden="true">${item.done ? "✓" : "✦"}</div><div class="activity-copy"><h3>${title}</h3><p>${description}</p><div class="activity-meta">Lab ${String(n).padStart(2, "0")} · ${week} · ${category}${item.done ? " · Completed" : ""}</div></div><div class="row-actions"><button class="button primary small" type="button" data-open="${n}">Open <span aria-hidden="true">↗</span></button><button class="icon-button" type="button" data-edit="${n}" aria-label="Edit ${title}" title="Edit">✎</button><button class="icon-button ${item.done ? "done" : ""}" type="button" data-done="${n}" aria-label="${item.done ? "Mark incomplete" : "Mark complete"}" title="${item.done ? "Undo completion" : "Mark complete"}">${item.done ? "✓" : "○"}</button></div></article>`;
    }
    function bindActivityButtons() {
      document.querySelectorAll("[data-open]").forEach(button => button.addEventListener("click", () => openActivity(Number(button.dataset.open))));
      document.querySelectorAll("[data-edit]").forEach(button => button.addEventListener("click", () => editActivity(Number(button.dataset.edit))));
      document.querySelectorAll("[data-done]").forEach(button => button.addEventListener("click", () => {
        const item = activities.find(activity => Number(activity.n) === Number(button.dataset.done));
        if (!item) return;
        item.done = !item.done; saveActivities(); render();
        showToast(item.done ? "Activity marked complete." : "Activity marked incomplete.");
      }));
    }
    function render() {
      const completed = activities.filter(item => item.done).length;
      const percentage = activities.length ? Math.round(completed / activities.length * 100) : 0;
      const configured = activities.filter(item => String(item.title || "").trim()).length;
      const categoryCount = new Set(activities.map(item => item.cat).filter(Boolean)).size;
      const latest = [...activities].sort((a, b) => Number(a.n) - Number(b.n)).slice(0, 3);
      $("homeActivities").innerHTML = latest.length ? latest.map(item => activityRow(item, true)).join("") : '<div class="empty">No activities yet. Add your first activity to get started.</div>';
      $("totalStat").textContent = activities.length;
      $("configuredStat").textContent = configured;
      $("categoryStat").textContent = categoryCount;
      $("progressStat").textContent = `${percentage}%`;
      $("progressCount").textContent = `${completed} of ${activities.length}`;
      $("ringValue").innerHTML = `${percentage}%<small>completed</small>`;
      $("progressRing").style.background = `conic-gradient(var(--cyan) 0 ${percentage}%, #866aff ${percentage}% ${Math.min(percentage + 13, 100)}%, #26344e ${Math.min(percentage + 13, 100)}%)`;
      const query = $("searchInput").value.trim().toLowerCase();
      const filtered = activities.filter(item => (activeFilter === "All" || item.cat === activeFilter) && `${item.title} ${item.desc} ${item.cat} ${item.week}`.toLowerCase().includes(query));
      $("allActivities").innerHTML = filtered.length ? filtered.map(item => activityRow(item)).join("") : '<div class="empty">No matching activities. Try a different search or filter.</div>';
      const counts = activities.reduce((acc, item) => { const key = item.cat || "Other"; acc[key] = (acc[key] || 0) + 1; return acc; }, {});
      $("categoryList").innerHTML = Object.entries(counts).map(([name, count]) => `<div class="category-line"><span>${escapeHtml(name)}</span><span>${count} ${count === 1 ? "lab" : "labs"}</span></div>`).join("") || '<div class="muted">No learning areas yet.</div>';
      $("profileActivities").textContent = activities.length;
      $("profileCompleted").textContent = completed;
      $("profileAreas").textContent = categoryCount;
      $("profileRate").textContent = `${percentage}%`;
      bindActivityButtons();
    }
    function setView(viewId) {
      document.querySelectorAll(".view").forEach(view => view.classList.toggle("active", view.id === viewId));
      document.querySelectorAll(".nav [data-view]").forEach(button => {
        const selected = button.dataset.view === viewId;
        button.classList.toggle("active", selected);
        if (selected) button.setAttribute("aria-current", "page"); else button.removeAttribute("aria-current");
      });
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
    function editActivity(number) {
      const item = activities.find(activity => Number(activity.n) === number);
      if (!item) return;
      $("activityId").value = String(number);
      $("activityNumber").value = item.n;
      $("activityCategory").value = item.cat || "Other";
      $("activityTitle").value = item.title || "";
      $("activityWeek").value = item.week || "";
      $("activityUrl").value = item.url || "";
      $("activityDescription").value = item.desc || "";
      $("dialogTitle").textContent = `Edit Lab ${String(number).padStart(2, "0")}`;
      $("activityDialog").showModal();
    }
    function newActivity() {
      const number = activities.length ? Math.max(...activities.map(item => Number(item.n) || 0)) + 1 : 1;
      $("activityForm").reset();
      $("activityId").value = "";
      $("activityNumber").value = number;
      $("activityCategory").value = "Image Processing";
      $("dialogTitle").textContent = "Add activity";
      $("activityDialog").showModal();
      $("activityTitle").focus();
    }
    function openActivity(number) {
      const item = activities.find(activity => Number(activity.n) === number);
      if (!item) return;
      if (!item.url) {
        if (number >= 1 && number <= 7 && typeof window.openLabWorkspace === "function") {
          window.openLabWorkspace(number);
          return;
        }
        showToast(`Lab ${String(number).padStart(2, "0")}: Add A Launch URL Using Edit To Connect This Activity.`);
        return;
      }
      try {
        const url = new URL(item.url);
        if (!["http:", "https:"].includes(url.protocol)) throw new Error("Unsupported URL protocol");
        window.open(url.href, "_blank", "noopener,noreferrer");
      } catch {
        showToast("Please edit this activity and enter a valid http or https URL.");
      }
    }
    document.querySelectorAll("[data-add]").forEach(button => button.addEventListener("click", newActivity));
    $("addButton").addEventListener("click", newActivity);
    $("searchInput").addEventListener("input", render);
    document.querySelectorAll("[data-filter]").forEach(button => button.addEventListener("click", () => {
      activeFilter = button.dataset.filter;
      document.querySelectorAll("[data-filter]").forEach(filterButton => filterButton.classList.toggle("active", filterButton === button));
      render();
    }));
    $("closeDialog").addEventListener("click", () => $("activityDialog").close());
    $("cancelDialog").addEventListener("click", () => $("activityDialog").close());
    $("activityForm").addEventListener("submit", event => {
      event.preventDefault();
      const number = Number($("activityNumber").value);
      const oldNumber = $("activityId").value ? Number($("activityId").value) : null;
      const collision = activities.find(item => Number(item.n) === number && Number(item.n) !== oldNumber);
      if (collision) { showToast(`Lab ${String(number).padStart(2, "0")} already exists. Choose another number.`); return; }
      const existing = activities.find(item => Number(item.n) === oldNumber);
      const item = existing || { done: false };
      Object.assign(item, { n: number, cat: $("activityCategory").value, title: $("activityTitle").value.trim(), week: $("activityWeek").value.trim(), url: $("activityUrl").value.trim(), desc: $("activityDescription").value.trim() });
      if (!existing) activities.push(item);
      activities.sort((a, b) => Number(a.n) - Number(b.n));
      saveActivities(); $("activityDialog").close(); render(); showToast("Activity saved.");
    });
    $("exportButton").addEventListener("click", () => {
      const blob = new Blob([JSON.stringify(activities, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob); const anchor = document.createElement("a");
      anchor.href = url; anchor.download = "visionlab-activities.json"; anchor.click(); URL.revokeObjectURL(url);
    });
    function renderProfile() {
      const name = profile.name || "Student";
      $("profileName").value = name;
      $("profileEmail").value = profile.email || "";
      $("profileAbout").value = profile.about || "";
      $("profileNameHeading").textContent = name;
      $("profileEmailHeading").textContent = profile.email || "No email added";
      $("welcomeEyebrow").textContent = `Welcome back, ${name.split(/\s+/)[0]}`;
      $("avatar").textContent = initials(name);
    }
    $("profileForm").addEventListener("submit", event => {
      event.preventDefault();
      profile = { name: $("profileName").value.trim() || "Student", email: $("profileEmail").value.trim(), about: $("profileAbout").value.trim() };
      localStorage.setItem("visionLabProfile", JSON.stringify(profile)); renderProfile(); showToast("Profile saved.");
    });
    renderProfile();
    render();
    $("labWorkspaceDialog").addEventListener("close", render);
  
window.setView = setView;
window.completeVisionLabActivity = function (number) {
  const item = activities.find(activity => Number(activity.n) === Number(number));
  if (!item) return false;
  item.done = true;
  saveActivities();
  render();
  return true;
};

