(function () {
  var module = {
    title: "Object Detection Using YOLOv11",
    purpose: "Explore Pretrained Object Detection, Dataset Preparation, Training Parameters, And Evaluation Metrics.",
    controls: '<section class="lab-card"><h3>Input Source</h3><div class="lab-fields"><div class="lab-field"><label for="l6Image">Upload Image</label><input id="l6Image" type="file" accept="image/*"><a class="button small" href="assets/samples/lab6-detection-scene.svg" download="visionlab-lab6-sample.svg">Download Sample Scene</a><a class="button small" href="https://ultralytics.com/images/bus.jpg" target="_blank" rel="noopener">Open Real Bus Photo Sample</a></div><div class="lab-field"><label for="l6Video">Upload Video</label><input id="l6Video" type="file" accept="video/*"></div><div class="lab-actions"><button class="button" id="l6Camera" type="button">Start Webcam</button><button class="button" id="l6StopCamera" type="button">Stop Webcam</button></div><div class="lab-field"><label for="l6Dataset">Custom Dataset Folder</label><input id="l6Dataset" type="file" webkitdirectory multiple></div></div></section>' +
      '<section class="lab-card"><h3>Detection Configuration</h3><div class="lab-fields"><div class="lab-field"><label for="l6Model">YOLOv11 Model</label><select id="l6Model"><option>yolo11n.pt</option><option>yolo11s.pt</option><option>yolo11m.pt</option><option>yolo11l.pt</option><option>yolo11x.pt</option></select></div><div class="lab-fields two"><div class="lab-field"><label for="l6Confidence">Confidence Threshold</label><input id="l6Confidence" type="number" min="0" max="1" step="0.05" value="0.25"></div><div class="lab-field"><label for="l6Size">Image Size</label><input id="l6Size" type="number" min="128" max="2048" step="32" value="640"></div></div><div class="lab-actions"><button class="button primary" id="l6Detect" type="button">Run Detection</button></div></div></section>' +
      '<section class="lab-card"><h3>Model Training</h3><div class="lab-fields two"><div class="lab-field"><label for="l6Epochs">Epochs</label><input id="l6Epochs" type="number" min="1" max="1000" value="50"></div><div class="lab-field"><label for="l6Batch">Batch Size</label><input id="l6Batch" type="number" min="1" max="128" value="16"></div></div><div class="lab-actions"><button class="button" id="l6UploadDataset" type="button">Upload Dataset</button><button class="button" id="l6Train" type="button">Start Training</button><button class="button" id="l6Validate" type="button">Evaluate Model</button></div><div class="lab-progress" style="margin-top:10px"><span id="l6Progress"></span></div><div id="l6ProgressLabel" class="lab-inline-info">Training Has Not Started.</div></section>',
    output: '<section class="lab-card"><h3>Input Preview</h3><div class="lab-preview-grid"><div class="lab-preview-box"><h4>Image / Video / Webcam</h4><div class="lab-canvas-wrap"><div class="lab-placeholder" id="l6Empty">Choose An Input Source.</div><img id="l6PreviewImage" alt="Input Preview" style="display:none"><video id="l6PreviewVideo" controls playsinline style="display:none"></video></div></div><div class="lab-preview-box"><h4>Detection Output</h4><div class="lab-canvas-wrap"><div class="lab-placeholder" id="l6ResultEmpty">Detection Results Will Appear Here.</div><div id="l6Result" class="lab-preview-grid"></div></div></div></div><div id="l6Status" class="lab-status">Backend API And Ultralytics Model Required For Detection And Training.</div></section><section class="lab-card"><h3>Training Metrics</h3><p>Backend Results Can Include Precision, Recall, MAP, And Training Loss Charts.</p></section>',
    init: function () {
      var imageInput = document.getElementById("l6Image"), videoInput = document.getElementById("l6Video"), datasetInput = document.getElementById("l6Dataset"), status = document.getElementById("l6Status"), result = document.getElementById("l6Result"), stream = null;
      var previewImage = document.getElementById("l6PreviewImage"), previewVideo = document.getElementById("l6PreviewVideo");
      function showImage(file) { var url = URL.createObjectURL(file); previewVideo.pause(); previewVideo.style.display = "none"; previewImage.onload = function () { URL.revokeObjectURL(url); }; previewImage.src = url; previewImage.style.display = "block"; document.getElementById("l6Empty").style.display = "none"; }
      imageInput.addEventListener("change", function () { var file = imageInput.files[0]; if (file) { showImage(file); videoInput.value = ""; } });
      videoInput.addEventListener("change", function () { var file = videoInput.files[0]; if (!file) return; imageInput.value = ""; previewImage.style.display = "none"; previewVideo.src = URL.createObjectURL(file); previewVideo.style.display = "block"; document.getElementById("l6Empty").style.display = "none"; });
      document.getElementById("l6Camera").addEventListener("click", async function () {
        try { stream = await navigator.mediaDevices.getUserMedia({ video: true }); previewVideo.srcObject = stream; previewVideo.controls = false; previewVideo.style.display = "block"; document.getElementById("l6Empty").style.display = "none"; await previewVideo.play(); window.LabAPI.status(status, "Webcam Ready. Run Detection To Capture A Frame.", "success"); }
        catch (error) { window.LabAPI.status(status, "Webcam Could Not Start: " + error.message, "error"); }
      });
      document.getElementById("l6StopCamera").addEventListener("click", function () { if (stream) stream.getTracks().forEach(function (track) { track.stop(); }); stream = null; previewVideo.pause(); previewVideo.srcObject = null; previewVideo.style.display = "none"; });
      function baseFields() { return { model: document.getElementById("l6Model").value, confidence: document.getElementById("l6Confidence").value, imgsz: document.getElementById("l6Size").value }; }
      async function runDetection() {
        var form = window.LabAPI.form(baseFields());
        if (imageInput.files[0]) {
          try { form.append("file", await window.LabAPI.toPng(imageInput.files[0])); }
          catch (error) { window.LabAPI.status(status, error.message, "error"); return; }
        }
        else if (videoInput.files[0]) form.append("file", videoInput.files[0]);
        else if (stream && previewVideo.videoWidth) {
          var canvas = document.createElement("canvas"); canvas.width = previewVideo.videoWidth; canvas.height = previewVideo.videoHeight; canvas.getContext("2d").drawImage(previewVideo, 0, 0);
          canvas.toBlob(function (blob) { if (!blob) return; form.append("file", blob, "webcam-frame.png"); window.LabAPI.request("/api/lab6/detect", form, status, result); }, "image/png"); return;
        } else { window.LabAPI.status(status, "Choose An Image, Video, Or Start The Webcam First.", "error"); return; }
        window.LabAPI.request("/api/lab6/detect", form, status, result);
      }
      document.getElementById("l6Detect").addEventListener("click", runDetection);
      function datasetForm() {
        var files = Array.from(datasetInput.files || []); if (!files.length) { window.LabAPI.status(status, "Choose A Dataset Folder First.", "error"); return null; }
        var form = new FormData(); files.forEach(function (file) { var relative = file.webkitRelativePath || file.name; form.append("files", file, relative); form.append("relative_names", relative); });
        form.append("model", document.getElementById("l6Model").value); return form;
      }
      document.getElementById("l6UploadDataset").addEventListener("click", function () { var form = datasetForm(); if (form) window.LabAPI.request("/api/lab6/dataset", form, status, result); });
      document.getElementById("l6Train").addEventListener("click", function () {
        var form = datasetForm(); if (!form) return;
        form.append("epochs", document.getElementById("l6Epochs").value); form.append("batch", document.getElementById("l6Batch").value);
        var progress = document.getElementById("l6Progress"); progress.style.width = "12%"; document.getElementById("l6ProgressLabel").textContent = "Training Request Sent To Backend.";
        window.LabAPI.request("/api/lab6/train", form, status, result).then(async function (payload) {
          if (!payload || !payload.job_id) { progress.style.width = "0"; document.getElementById("l6ProgressLabel").textContent = "Training Requires A Running Backend."; return; }
          document.getElementById("l6ProgressLabel").textContent = "Training Job " + payload.job_id + " Is Running In The Background.";
          while (true) {
            await new Promise(function (resolve) { setTimeout(resolve, 1800); });
            try {
              var response = await fetch("/api/lab6/train/status/" + encodeURIComponent(payload.job_id));
              var state = await response.json();
              progress.style.width = Math.max(12, Number(state.progress) || 12) + "%";
              if (state.status === "complete") { progress.style.width = "100%"; document.getElementById("l6ProgressLabel").textContent = "Training Complete."; break; }
              if (state.status === "failed") { document.getElementById("l6ProgressLabel").textContent = "Training Failed: " + (state.error || "See API Result."); break; }
            } catch (_) { document.getElementById("l6ProgressLabel").textContent = "Could Not Read Training Status."; break; }
          }
        });
      });
      document.getElementById("l6Validate").addEventListener("click", function () { window.LabAPI.request("/api/lab6/validate", window.LabAPI.form(baseFields()), status, result); });
      return function () { if (stream) stream.getTracks().forEach(function (track) { track.stop(); }); stream = null; };
    }
  };
  window.Laboratories = window.Laboratories || {};
  window.Laboratories[6] = module;
})();
