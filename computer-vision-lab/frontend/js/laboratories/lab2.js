(function () {
  function loadImage(file) {
    return new Promise(function (resolve, reject) {
      var url = URL.createObjectURL(file); var image = new Image();
      image.onload = function () { URL.revokeObjectURL(url); resolve(image); };
      image.onerror = function () { URL.revokeObjectURL(url); reject(new Error("Could Not Read Image")); };
      image.src = url;
    });
  }
  function grayscale(data) {
    var gray = new Float32Array(data.length / 4);
    for (var i = 0, p = 0; i < data.length; i += 4, p++) gray[p] = .299 * data[i] + .587 * data[i + 1] + .114 * data[i + 2];
    return gray;
  }
  function blur(src, width, height) {
    var out = new Float32Array(src.length);
    var weights = [1, 2, 1];
    for (var y = 1; y < height - 1; y++) for (var x = 1; x < width - 1; x++) {
      var sum = 0; var total = 0;
      for (var ky = -1; ky <= 1; ky++) for (var kx = -1; kx <= 1; kx++) { var weight = weights[ky + 1] * weights[kx + 1]; sum += src[(y + ky) * width + x + kx] * weight; total += weight; }
      out[y * width + x] = sum / total;
    }
    return out;
  }
  function gradients(gray, width, height, kernelSize) {
    var gx = new Float32Array(gray.length), gy = new Float32Array(gray.length), mag = new Float32Array(gray.length), angle = new Float32Array(gray.length);
    var kernels = {
      3: { smooth: [1, 2, 1], derivative: [-1, 0, 1] },
      5: { smooth: [1, 4, 6, 4, 1], derivative: [-1, -2, 0, 2, 1] },
      7: { smooth: [1, 6, 15, 20, 15, 6, 1], derivative: [-1, -4, -5, 0, 5, 4, 1] }
    };
    var kernel = kernels[kernelSize] || kernels[3], radius = Math.floor(kernel.smooth.length / 2);
    for (var y = radius; y < height - radius; y++) for (var x = radius; x < width - radius; x++) {
      var p = y * width + x, a = 0, b = 0;
      for (var ky = -radius; ky <= radius; ky++) for (var kx = -radius; kx <= radius; kx++) {
        var value = gray[(y + ky) * width + x + kx];
        a += value * kernel.smooth[ky + radius] * kernel.derivative[kx + radius];
        b += value * kernel.derivative[ky + radius] * kernel.smooth[kx + radius];
      }
      gx[p] = a; gy[p] = b; mag[p] = Math.hypot(a, b); angle[p] = Math.atan2(b, a) * 180 / Math.PI;
    }
    return { gx: gx, gy: gy, mag: mag, angle: angle };
  }
  function edgeData(gray, width, height, mode, low, high, doBlur, kernelSize) {
    if (doBlur) gray = blur(gray, width, height);
    var grad = gradients(gray, width, height, mode === "sobel" ? kernelSize : 3), output = new Uint8ClampedArray(gray.length);
    var max = grad.mag.reduce(function (a, b) { return Math.max(a, b); }, 0) || 1;
    if (mode === "sobel") {
      for (var i = 0; i < output.length; i++) output[i] = Math.min(255, grad.mag[i] * 255 / max);
      return output;
    }
    var thin = new Float32Array(gray.length);
    for (var y = 1; y < height - 1; y++) for (var x = 1; x < width - 1; x++) {
      var p = y * width + x, angle = (grad.angle[p] + 180) % 180;
      var before, after;
      if (angle < 22.5 || angle >= 157.5) { before = grad.mag[p - 1]; after = grad.mag[p + 1]; }
      else if (angle < 67.5) { before = grad.mag[p - width + 1]; after = grad.mag[p + width - 1]; }
      else if (angle < 112.5) { before = grad.mag[p - width]; after = grad.mag[p + width]; }
      else { before = grad.mag[p - width - 1]; after = grad.mag[p + width + 1]; }
      if (grad.mag[p] >= before && grad.mag[p] >= after) thin[p] = grad.mag[p];
    }
    low = Math.max(0, Number(low) || 50); high = Math.max(low, Number(high) || 120);
    var queue = [];
    for (var j = 0; j < thin.length; j++) {
      if (thin[j] >= high) { output[j] = 255; queue.push(j); }
      else if (thin[j] >= low) output[j] = 80;
    }
    while (queue.length) {
      var q = queue.pop(), qx = q % width, qy = (q / width) | 0;
      for (var oy = -1; oy <= 1; oy++) for (var ox = -1; ox <= 1; ox++) {
        var nx = qx + ox, ny = qy + oy;
        if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
        var ni = ny * width + nx;
        if (output[ni] === 80) { output[ni] = 255; queue.push(ni); }
      }
    }
    for (var z = 0; z < output.length; z++) if (output[z] !== 255) output[z] = 0;
    return output;
  }
  var module = {
    title: "Edge Detection",
    purpose: "Compare Sobel Gradients With Canny Edges To See How Intensity Changes Reveal Boundaries.",
    controls: '<section class="lab-card"><h3>Input Image</h3><div class="lab-field"><label for="l2File">Upload Image</label><input id="l2File" type="file" accept="image/*"></div><div class="lab-actions"><a class="button small" href="assets/samples/lab2-edge-scene.svg" download="visionlab-lab2-sample.svg">Download Sample Image</a></div><div id="l2Info" class="lab-inline-info">No Image Selected.</div></section>' +
      '<section class="lab-card"><h3>Algorithm Parameters</h3><div class="lab-fields"><div class="lab-field"><label for="l2Algorithm">Algorithm</label><select id="l2Algorithm"><option value="sobel">Sobel</option><option value="canny">Canny</option></select></div><label class="lab-checkbox"><input id="l2Blur" type="checkbox" checked> Apply Gaussian Blur</label><div class="lab-field"><label for="l2Kernel">Sobel Kernel Size</label><select id="l2Kernel"><option value="3">3 × 3</option><option value="5">5 × 5</option><option value="7">7 × 7</option></select></div><div class="lab-fields two"><div class="lab-field"><label for="l2Low">Canny Minimum Threshold</label><input id="l2Low" type="number" value="50" min="0" max="255"></div><div class="lab-field"><label for="l2High">Canny Maximum Threshold</label><input id="l2High" type="number" value="120" min="0" max="255"></div></div><div class="lab-actions"><button class="button primary" id="l2Run" type="button">Run Selected Algorithm</button><button class="button" id="l2Compare" type="button">Compare Sobel And Canny</button></div></div></section>',
    output: '<section class="lab-card"><div class="lab-preview-grid"><div class="lab-preview-box"><h4>Original Image</h4><div class="lab-canvas-wrap"><div class="lab-placeholder" id="l2SourceEmpty">Upload An Image To Start.</div><canvas id="l2Source" style="display:none"></canvas></div></div><div class="lab-preview-box"><h4 id="l2OutputTitle">Edge Map</h4><div class="lab-canvas-wrap"><div class="lab-placeholder" id="l2ResultEmpty">The Edge Map Will Appear Here.</div><canvas id="l2Result" style="display:none"></canvas></div></div><div class="lab-preview-box"><h4>Sobel Edge Map</h4><div class="lab-canvas-wrap"><div class="lab-placeholder" id="l2SobelEmpty">Run A Comparison To Show Sobel.</div><canvas id="l2Sobel" style="display:none"></canvas></div></div><div class="lab-preview-box"><h4>Canny Edge Map</h4><div class="lab-canvas-wrap"><div class="lab-placeholder" id="l2CannyEmpty">Run A Comparison To Show Canny.</div><canvas id="l2Canny" style="display:none"></canvas></div></div></div><div id="l2Status" class="lab-status">Select An Image To Begin.</div></section>' +
      '<section class="lab-card"><h3>How To Read The Result</h3><p>Sobel Shows Gradient Strength. Canny Adds Non-Maximum Suppression And Hysteresis Thresholding To Keep Thin, Connected Edges.</p></section>',
    init: function () {
      var fileInput = document.getElementById("l2File"), original = document.getElementById("l2Source"), result = document.getElementById("l2Result"), image = null;
      var sobelCanvas = document.getElementById("l2Sobel"), cannyCanvas = document.getElementById("l2Canny");
      var status = document.getElementById("l2Status");
      fileInput.addEventListener("change", async function () {
        var file = fileInput.files[0]; if (!file) return;
        try { image = await loadImage(file); original.width = image.naturalWidth; original.height = image.naturalHeight; result.width = image.naturalWidth; result.height = image.naturalHeight; original.getContext("2d").drawImage(image, 0, 0); original.style.display = "block"; document.getElementById("l2SourceEmpty").style.display = "none"; document.getElementById("l2Info").textContent = file.name + " · " + image.naturalWidth + " × " + image.naturalHeight; window.LabAPI.status(status, "Image Loaded.", "success"); }
        catch (error) { window.LabAPI.status(status, error.message, "error"); }
      });
      document.getElementById("l2Algorithm").addEventListener("change", function (event) { document.getElementById("l2OutputTitle").textContent = event.target.value === "canny" ? "Canny Edge Map" : "Sobel Edge Map"; });
      document.getElementById("l2Run").addEventListener("click", function () {
        if (!image) { window.LabAPI.status(status, "Upload An Image First.", "error"); return; }
      var w = original.width, h = original.height, data = original.getContext("2d").getImageData(0, 0, w, h), gray = grayscale(data.data);
        var mode = document.getElementById("l2Algorithm").value;
        var edges = edgeData(gray, w, h, mode, document.getElementById("l2Low").value, document.getElementById("l2High").value, document.getElementById("l2Blur").checked, Number(document.getElementById("l2Kernel").value));
        showMap(result, "l2ResultEmpty", edges, w, h);
        window.LabAPI.status(status, mode.toUpperCase() + " Edge Map Generated In Your Browser.", "success");
      });
      function showMap(canvas, emptyId, values, width, height) {
        canvas.width = width; canvas.height = height;
        var context = canvas.getContext("2d"), pixels = context.createImageData(width, height);
        for (var i = 0; i < values.length; i++) { var p = i * 4; pixels.data[p] = pixels.data[p + 1] = pixels.data[p + 2] = values[i]; pixels.data[p + 3] = 255; }
        context.putImageData(pixels, 0, 0); canvas.style.display = "block"; document.getElementById(emptyId).style.display = "none";
      }
      document.getElementById("l2Compare").addEventListener("click", function () {
        if (!image) { window.LabAPI.status(status, "Upload An Image First.", "error"); return; }
        var w = original.width, h = original.height, data = original.getContext("2d").getImageData(0, 0, w, h), gray = grayscale(data.data), blurOn = document.getElementById("l2Blur").checked;
        var low = document.getElementById("l2Low").value, high = document.getElementById("l2High").value, kernel = Number(document.getElementById("l2Kernel").value);
        showMap(sobelCanvas, "l2SobelEmpty", edgeData(gray, w, h, "sobel", low, high, blurOn, kernel), w, h);
        showMap(cannyCanvas, "l2CannyEmpty", edgeData(gray, w, h, "canny", low, high, blurOn, kernel), w, h);
        window.LabAPI.status(status, "Sobel And Canny Outputs Are Ready For Side-By-Side Comparison.", "success");
      });
    }
  };
  window.Laboratories = window.Laboratories || {};
  window.Laboratories[2] = module;
})();
