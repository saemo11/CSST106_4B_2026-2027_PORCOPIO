(function () {
  var module = {
    title: "PCA Facial Recognition",
    purpose: "Explore Facial Image Preprocessing, Principal Components, SVM Classification, And Evaluation.",
    controls: '<section class="lab-card"><h3>Dataset Input</h3><div class="lab-field"><label for="l5Dataset">Select Facial Images Or Dataset Folder</label><input id="l5Dataset" type="file" accept="image/*" webkitdirectory multiple></div><div class="lab-actions"><a class="button small" href="assets/samples/lab5-face-samples.zip" download="visionlab-lab5-face-samples.zip">Download Sample Face Set</a></div><div class="lab-note">Extract The ZIP, Then Choose Its Folder. The Samples Are Grouped By Face Identity.</div><div id="l5DatasetInfo" class="lab-inline-info">No Dataset Selected.</div><div class="lab-actions"><button class="button" id="l5LoadDataset" type="button">Load Dataset</button></div></section>' +
      '<section class="lab-card"><h3>Preprocessing And PCA</h3><div class="lab-fields"><div class="lab-fields two"><div class="lab-field"><label for="l5Width">Image Width</label><input id="l5Width" type="number" value="100" min="16" max="1024"></div><div class="lab-field"><label for="l5Height">Image Height</label><input id="l5Height" type="number" value="100" min="16" max="1024"></div><div class="lab-field"><label for="l5Split">Training Split (%)</label><input id="l5Split" type="number" value="80" min="10" max="95"></div><div class="lab-field"><label for="l5Components">Principal Components</label><input id="l5Components" type="number" value="50" min="1"></div><div class="lab-field full"><label for="l5Variance">Explained Variance Threshold (%)</label><input id="l5Variance" type="number" value="95" min="50" max="100"></div></div><div class="lab-actions"><button class="button primary" id="l5Pca" type="button">Execute PCA</button></div></div></section>' +
      '<section class="lab-card"><h3>SVM Classification</h3><div class="lab-fields two"><div class="lab-field"><label for="l5Kernel">SVM Kernel</label><select id="l5Kernel"><option value="linear">Linear</option><option value="rbf">RBF</option><option value="poly">Polynomial</option></select></div><div class="lab-field"><label for="l5C">Regularization C</label><input id="l5C" type="number" value="1" min="0.01" step="0.1"></div></div><div class="lab-actions"><button class="button" id="l5Train" type="button">Train Classifier</button><button class="button" id="l5Evaluate" type="button">Evaluate Model</button></div></section>',
    output: '<section class="lab-card"><h3>Dataset Samples</h3><div id="l5SampleEmpty" class="lab-placeholder">Select A Dataset To Preview Sample Faces.</div><div id="l5Thumbs" class="lab-thumbs"></div><div class="lab-summary"><div class="lab-summary-item">Images Selected<strong id="l5Count">0</strong></div><div class="lab-summary-item">Training Split<strong id="l5TrainCount">—</strong></div><div class="lab-summary-item">Testing Split<strong id="l5TestCount">—</strong></div></div></section><section class="lab-card"><h3>Eigenfaces And Explained Variance</h3><div id="l5Status" class="lab-status">Backend API Required For PCA And SVM Classification.</div><div id="l5Result" class="lab-preview-grid" style="margin-top:10px"></div></section><section class="lab-card"><h3>Evaluation Report</h3><div class="lab-note">The Evaluation Endpoint Can Return A Classification Report, Prediction Results, And Misclassified Samples.</div></section>',
    init: function () {
      var input = document.getElementById("l5Dataset"), status = document.getElementById("l5Status"), result = document.getElementById("l5Result");
      function files() { return Array.from(input.files || []); }
      function updateSamples() {
        var selected = files(), thumbs = document.getElementById("l5Thumbs"); thumbs.replaceChildren();
        document.getElementById("l5Count").textContent = selected.length;
        var split = Number(document.getElementById("l5Split").value) / 100;
        document.getElementById("l5TrainCount").textContent = Math.floor(selected.length * split);
        document.getElementById("l5TestCount").textContent = selected.length - Math.floor(selected.length * split);
        document.getElementById("l5DatasetInfo").textContent = selected.length ? selected.length + " IMAGE FILE(S) SELECTED." : "No Dataset Selected.";
        document.getElementById("l5SampleEmpty").style.display = selected.length ? "none" : "grid";
        selected.slice(0, 12).forEach(function (file) { var image = document.createElement("img"), url = URL.createObjectURL(file); image.alt = file.name; image.src = url; image.onload = function () { URL.revokeObjectURL(url); }; thumbs.appendChild(image); });
      }
      input.addEventListener("change", updateSamples);
      document.getElementById("l5Split").addEventListener("input", updateSamples);
      async function submit(path, extras) {
        var selected = files(); if (!selected.length) { window.LabAPI.status(status, "Select Facial Images First.", "error"); return; }
        try {
          var converted = await Promise.all(selected.map(function (file) { return window.LabAPI.toPng(file); }));
          var form = new FormData();
          selected.forEach(function (file, index) { form.append("images", converted[index], (file.webkitRelativePath || file.name).replace(/\.svg$/i, ".png")); });
          Object.keys(extras).forEach(function (key) { form.append(key, extras[key]); });
          window.LabAPI.request(path, form, status, result);
        } catch (error) { window.LabAPI.status(status, error.message, "error"); }
      }
      document.getElementById("l5LoadDataset").addEventListener("click", function () { submit("/api/lab5/dataset", {}); });
      document.getElementById("l5Pca").addEventListener("click", function () { submit("/api/lab5/pca", { width: document.getElementById("l5Width").value, height: document.getElementById("l5Height").value, train_split: document.getElementById("l5Split").value, components: document.getElementById("l5Components").value, variance_threshold: document.getElementById("l5Variance").value }); });
      document.getElementById("l5Train").addEventListener("click", function () { submit("/api/lab5/train", { kernel: document.getElementById("l5Kernel").value, c: document.getElementById("l5C").value, train_split: document.getElementById("l5Split").value, width: document.getElementById("l5Width").value, height: document.getElementById("l5Height").value }); });
      document.getElementById("l5Evaluate").addEventListener("click", function () { submit("/api/lab5/evaluate", {}); });
    }
  };
  window.Laboratories = window.Laboratories || {};
  window.Laboratories[5] = module;
})();
