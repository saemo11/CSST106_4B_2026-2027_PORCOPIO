(function () {
  var module = {
    title: "Introduction To Computer Vision",
    purpose: "Explore How Images Are Stored As Pixels And Apply Basic Image Operations.",
    controls: '<section class="lab-card"><h3>Image Input</h3><div class="lab-field"><label for="l1File">Upload Image</label><input id="l1File" type="file" accept="image/*"></div><div class="lab-actions"><a class="button small" href="assets/samples/lab1-test-chart.svg" download="visionlab-lab1-sample.svg">Download Sample Image</a></div><div class="lab-note">Download The Color Test Chart, Then Choose It Above To Try Pixel, Crop, Resize, Rotate, And Grayscale Tools.</div><div id="l1FileInfo" class="lab-inline-info">No Image Selected.</div></section>' +
      '<section class="lab-card"><h3>Image Operation</h3><div class="lab-fields"><div class="lab-field"><label for="l1Operation">Operation</label><select id="l1Operation"><option value="gray">Grayscale Conversion</option><option value="pixel">Modify Pixel</option><option value="crop">Crop Image</option><option value="resize">Resize Image</option><option value="rotate">Rotate Image</option></select></div><div class="lab-fields two"><div class="lab-field"><label for="l1X">X Coordinate</label><input id="l1X" type="number" min="0" value="0"></div><div class="lab-field"><label for="l1Y">Y Coordinate</label><input id="l1Y" type="number" min="0" value="0"></div><div class="lab-field"><label for="l1Width">Width</label><input id="l1Width" type="number" min="1" value="256"></div><div class="lab-field"><label for="l1Height">Height</label><input id="l1Height" type="number" min="1" value="256"></div><div class="lab-field"><label for="l1Angle">Rotation Angle</label><input id="l1Angle" type="number" value="90"></div><div class="lab-field"><label for="l1Color">Pixel Color</label><input id="l1Color" type="color" value="#ff3355"></div></div><div class="lab-actions"><button class="button primary" id="l1Apply" type="button">Apply Operation</button><button class="button" id="l1Reset" type="button">Reset Output</button></div></div></section>' +
      '<section class="lab-card"><h3>Pixel Inspection</h3><p>Enter A Coordinate Or Click The Original Image To Read Its Pixel Values.</p><div class="lab-actions"><button class="button" id="l1Inspect" type="button">Inspect Pixel</button></div><div id="l1PixelValue" class="lab-inline-info">Pixel Values Will Appear Here.</div></section>',
    output: '<section class="lab-card"><h3>Image Properties</h3><div class="lab-summary"><div class="lab-summary-item">Width<strong id="l1PropWidth">—</strong></div><div class="lab-summary-item">Height<strong id="l1PropHeight">—</strong></div><div class="lab-summary-item">Channels<strong id="l1PropChannels">—</strong></div></div></section>' +
      '<section class="lab-card"><div class="lab-preview-grid"><div class="lab-preview-box"><h4>Original Image</h4><div class="lab-canvas-wrap"><div class="lab-placeholder" id="l1OriginalEmpty">Upload An Image To Begin.</div><canvas id="l1Original" style="display:none;cursor:crosshair"></canvas></div></div><div class="lab-preview-box"><h4>Processed Image</h4><div class="lab-canvas-wrap"><div class="lab-placeholder" id="l1ResultEmpty">Your Processed Image Will Appear Here.</div><canvas id="l1Result" style="display:none"></canvas></div></div></div><div class="lab-actions"><a class="button primary small lab-download" id="l1Download" download="lab1-processed.png" style="display:none">Download Processed Image</a></div><div id="l1Status" class="lab-status">Upload An Image To Start.</div></section>',
    init: function () {
      var image = null;
      var original = document.getElementById("l1Original");
      var result = document.getElementById("l1Result");
      var fileInput = document.getElementById("l1File");
      var status = document.getElementById("l1Status");
      var download = document.getElementById("l1Download");
      function say(message, type) { window.LabAPI.status(status, message, type || ""); }
      function loadFile(file) {
        if (!file || !file.type.match(/^image\//)) { say("Choose A Valid Image File.", "error"); return; }
        var url = URL.createObjectURL(file);
        var picture = new Image();
        picture.onload = function () {
          image = picture;
          original.width = picture.naturalWidth; original.height = picture.naturalHeight;
          result.width = picture.naturalWidth; result.height = picture.naturalHeight;
          original.getContext("2d").drawImage(picture, 0, 0);
          result.getContext("2d").drawImage(picture, 0, 0);
          original.style.display = "block"; result.style.display = "block";
          document.getElementById("l1OriginalEmpty").style.display = "none";
          document.getElementById("l1ResultEmpty").style.display = "none";
          document.getElementById("l1FileInfo").textContent = file.name + " · " + (file.type.split("/")[1] || "Image").toUpperCase();
          document.getElementById("l1PropWidth").textContent = picture.naturalWidth + " PX";
          document.getElementById("l1PropHeight").textContent = picture.naturalHeight + " PX";
          document.getElementById("l1PropChannels").textContent = "4 (Canvas RGBA)";
          download.style.display = "inline-flex";
          refreshDownload();
          say("Image Loaded. Select An Operation.", "success");
          URL.revokeObjectURL(url);
        };
        picture.onerror = function () { URL.revokeObjectURL(url); say("The Browser Could Not Read This Image.", "error"); };
        picture.src = url;
      }
      function refreshDownload() { try { download.href = result.toDataURL("image/png"); } catch (_) {} }
      function reset() {
        if (!image) return;
        result.width = image.naturalWidth; result.height = image.naturalHeight;
        result.getContext("2d").drawImage(image, 0, 0);
        refreshDownload(); say("Output Reset To The Original Image.", "success");
      }
      function apply() {
        if (!image) { say("Upload An Image First.", "error"); return; }
        var op = document.getElementById("l1Operation").value;
        var x = Number(document.getElementById("l1X").value) || 0;
        var y = Number(document.getElementById("l1Y").value) || 0;
        var w = Number(document.getElementById("l1Width").value) || image.naturalWidth;
        var h = Number(document.getElementById("l1Height").value) || image.naturalHeight;
        var context;
        if (op === "crop") {
          x = Math.max(0, Math.min(image.naturalWidth - 1, x)); y = Math.max(0, Math.min(image.naturalHeight - 1, y));
          w = Math.max(1, Math.min(w, image.naturalWidth - x)); h = Math.max(1, Math.min(h, image.naturalHeight - y));
          result.width = w; result.height = h; result.getContext("2d").drawImage(image, x, y, w, h, 0, 0, w, h);
        } else if (op === "resize") {
          result.width = Math.max(1, Math.min(4096, w)); result.height = Math.max(1, Math.min(4096, h));
          result.getContext("2d").drawImage(image, 0, 0, result.width, result.height);
        } else if (op === "rotate") {
          var angle = (Number(document.getElementById("l1Angle").value) || 0) * Math.PI / 180;
          var rw = Math.ceil(Math.abs(image.naturalWidth * Math.cos(angle)) + Math.abs(image.naturalHeight * Math.sin(angle)));
          var rh = Math.ceil(Math.abs(image.naturalHeight * Math.cos(angle)) + Math.abs(image.naturalWidth * Math.sin(angle)));
          result.width = Math.max(1, rw); result.height = Math.max(1, rh); context = result.getContext("2d");
          context.translate(rw / 2, rh / 2); context.rotate(angle); context.drawImage(image, -image.naturalWidth / 2, -image.naturalHeight / 2);
        } else {
          result.width = image.naturalWidth; result.height = image.naturalHeight; context = result.getContext("2d"); context.drawImage(image, 0, 0);
          var pixels = context.getImageData(0, 0, result.width, result.height); var data = pixels.data;
          if (op === "gray") {
            for (var i = 0; i < data.length; i += 4) { var gray = Math.round(.299 * data[i] + .587 * data[i + 1] + .114 * data[i + 2]); data[i] = data[i + 1] = data[i + 2] = gray; }
          } else if (op === "pixel") {
            if (x < 0 || y < 0 || x >= result.width || y >= result.height) { say("Pixel Coordinate Is Outside The Image.", "error"); return; }
            var color = document.getElementById("l1Color").value.match(/[a-f\d]{2}/gi).map(function (v) { return parseInt(v, 16); });
            var start = (y * result.width + x) * 4; data[start] = color[0]; data[start + 1] = color[1]; data[start + 2] = color[2];
          }
          context.putImageData(pixels, 0, 0);
        }
        refreshDownload(); say("Operation Applied. Download The Processed Image When Ready.", "success");
      }
      function inspect(x, y) {
        if (!image) return;
        x = Math.floor(Number(x)); y = Math.floor(Number(y));
        if (x < 0 || y < 0 || x >= original.width || y >= original.height) { document.getElementById("l1PixelValue").textContent = "Coordinate Is Outside The Image."; return; }
        var rgba = original.getContext("2d").getImageData(x, y, 1, 1).data;
        document.getElementById("l1PixelValue").textContent = "X " + x + ", Y " + y + " · R " + rgba[0] + " G " + rgba[1] + " B " + rgba[2] + " A " + rgba[3];
      }
      fileInput.addEventListener("change", function () { loadFile(fileInput.files[0]); });
      document.getElementById("l1Apply").addEventListener("click", apply);
      document.getElementById("l1Reset").addEventListener("click", reset);
      document.getElementById("l1Inspect").addEventListener("click", function () { inspect(document.getElementById("l1X").value, document.getElementById("l1Y").value); });
      original.addEventListener("click", function (event) { var rect = original.getBoundingClientRect(); var x = (event.clientX - rect.left) * original.width / rect.width; var y = (event.clientY - rect.top) * original.height / rect.height; document.getElementById("l1X").value = Math.floor(x); document.getElementById("l1Y").value = Math.floor(y); inspect(x, y); });
    }
  };
  window.Laboratories = window.Laboratories || {};
  window.Laboratories[1] = module;
})();
