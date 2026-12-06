(function () {
  var dialog = document.getElementById("labWorkspaceDialog");
  var controls = document.getElementById("labWorkspaceControls");
  var output = document.getElementById("labWorkspaceOutput");
  var currentLab = 0;
  var activeCleanup = null;

  function status(element, message, type) {
    if (!element) return;
    element.textContent = message;
    element.className = "lab-status" + (type ? " " + type : "");
  }

  function responseContent(container, payload) {
    if (!container) return;
    container.replaceChildren();
    var images = [];
    var videos = [];
    Object.keys(payload || {}).forEach(function (key) {
      var value = payload[key];
      if (typeof value === "string" && /video_base64$/i.test(key)) {
        videos.push({ key: key, value: value });
      } else if (typeof value === "string" && (/^data:image\//i.test(value) || /^(image|mask|preview|output|eigenfaces)_base64$/i.test(key))) {
        images.push({ key: key, value: /^data:image\//i.test(value) ? value : "data:image/png;base64," + value });
      }
    });
    images.forEach(function (item) {
      var box = document.createElement("div");
      box.className = "lab-preview-box";
      var label = document.createElement("h4");
      label.textContent = item.key.replace(/_/g, " ");
      var wrap = document.createElement("div");
      wrap.className = "lab-canvas-wrap";
      var image = document.createElement("img");
      image.alt = label.textContent;
      image.src = item.value;
      wrap.appendChild(image);
      box.append(label, wrap);
      container.appendChild(box);
    });
    videos.forEach(function (item) {
      var box = document.createElement("div");
      box.className = "lab-preview-box";
      var label = document.createElement("h4");
      label.textContent = item.key.replace(/_/g, " ");
      var wrap = document.createElement("div");
      wrap.className = "lab-canvas-wrap";
      var video = document.createElement("video");
      video.controls = true;
      video.src = "data:video/mp4;base64," + item.value;
      wrap.appendChild(video);
      box.append(label, wrap);
      container.appendChild(box);
    });
    var text = document.createElement("pre");
    text.className = "lab-result-text";
    var metadata = {};
    Object.keys(payload || {}).forEach(function (key) { if (!/_base64$/i.test(key)) metadata[key] = payload[key]; });
    text.textContent = JSON.stringify(metadata, null, 2);
    container.appendChild(text);
  }

  window.LabAPI = {
    status: status,
    request: async function (endpoint, formData, statusElement, resultElement) {
      status(statusElement, "Connecting To " + endpoint + "…", "");
      if (resultElement) resultElement.replaceChildren();
      try {
        var response = await fetch(endpoint, { method: "POST", body: formData });
        var contentType = response.headers.get("content-type") || "";
        var payload = contentType.indexOf("application/json") >= 0 ? await response.json() : { response: await response.text() };
        if (!response.ok) throw new Error(payload.error || payload.message || "Request Failed (" + response.status + ")");
        status(statusElement, "Processing Complete.", "success");
        responseContent(resultElement, payload);
        return payload;
      } catch (error) {
        status(statusElement, "Backend Not Connected Or Processing Failed: " + error.message, "error");
        if (resultElement) {
          var note = document.createElement("div");
          note.className = "lab-note warning";
          note.textContent = "Start The Python API Server, Then Run This Operation Again. The Existing Dashboard And Browser-Based Labs Will Continue To Work.";
          resultElement.appendChild(note);
        }
        return null;
      }
    },
    form: function (fields) {
      var data = new FormData();
      Object.keys(fields).forEach(function (key) {
        var value = fields[key];
        if (Array.isArray(value)) value.forEach(function (entry) { data.append(key, entry); });
        else if (value !== undefined && value !== null) data.append(key, value);
      });
      return data;
    },
    toPng: function (file) {
      if (!file || (!/\.svg$/i.test(file.name || "") && file.type !== "image/svg+xml")) return Promise.resolve(file);
      return new Promise(function (resolve, reject) {
        var url = URL.createObjectURL(file);
        var image = new Image();
        image.onload = function () {
          var canvas = document.createElement("canvas");
          canvas.width = image.naturalWidth || image.width;
          canvas.height = image.naturalHeight || image.height;
          var context = canvas.getContext("2d");
          context.drawImage(image, 0, 0, canvas.width, canvas.height);
          canvas.toBlob(function (blob) {
            URL.revokeObjectURL(url);
            if (!blob) { reject(new Error("Could Not Convert The SVG Sample To PNG.")); return; }
            resolve(new File([blob], (file.name || "sample.svg").replace(/\.svg$/i, ".png"), { type: "image/png" }));
          }, "image/png");
        };
        image.onerror = function () { URL.revokeObjectURL(url); reject(new Error("Could Not Read The SVG Sample.")); };
        image.src = url;
      });
    }
  };

  window.openLabWorkspace = function (number) {
    var module = window.Laboratories && window.Laboratories[number];
    if (!module) return;
    currentLab = Number(number);
    document.getElementById("labWorkspaceKicker").textContent = "VisionLab Workspace · Lab " + String(number).padStart(2, "0");
    document.getElementById("labWorkspaceTitle").textContent = module.title;
    document.getElementById("labWorkspacePurpose").textContent = module.purpose;
    controls.innerHTML = module.controls;
    output.innerHTML = module.output;
    var item = null;
    try { item = JSON.parse(localStorage.getItem("visionLabData") || "[]").find(function (activity) { return Number(activity.n) === currentLab; }); } catch (_) {}
    var completeButton = document.getElementById("completeLabButton");
    completeButton.textContent = item && item.done ? "Completed ✓" : "Mark Complete";
    completeButton.classList.toggle("primary", !(item && item.done));
    if (!dialog.open) dialog.showModal();
    if (module.init) activeCleanup = module.init({ status: status, api: window.LabAPI }) || null;
  };

  document.getElementById("closeLabWorkspace").addEventListener("click", function () { dialog.close(); });
  dialog.addEventListener("close", function () { if (typeof activeCleanup === "function") activeCleanup(); activeCleanup = null; });
  document.getElementById("completeLabButton").addEventListener("click", function () {
    if (!currentLab) return;
    if (window.completeVisionLabActivity && window.completeVisionLabActivity(currentLab)) {
      this.textContent = "Completed ✓";
      this.classList.remove("primary");
    }
  });
})();
