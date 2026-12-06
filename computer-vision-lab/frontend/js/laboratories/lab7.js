(function () {
  function loadImage(file) {
    return new Promise(function (resolve, reject) {
      var url = URL.createObjectURL(file), image = new Image();
      image.onload = function () { URL.revokeObjectURL(url); resolve(image); };
      image.onerror = function () { URL.revokeObjectURL(url); reject(new Error("Could Not Read Image")); };
      image.src = url;
    });
  }
  function otsu(gray) {
    var hist = new Uint32Array(256), total = gray.length, sum = 0;
    for (var i = 0; i < total; i++) { hist[gray[i]]++; sum += i * gray[i]; }
    var sumB = 0, wB = 0, best = 0, threshold = 0;
    for (var t = 0; t < 256; t++) { wB += hist[t]; if (!wB) continue; var wF = total - wB; if (!wF) break; sumB += t * hist[t]; var mB = sumB / wB, mF = (sum - sumB) / wF, variance = wB * wF * (mB - mF) * (mB - mF); if (variance > best) { best = variance; threshold = t; } }
    return threshold;
  }
  function makeMask(imageData, mode, threshold, blockSize, offset) {
    var w = imageData.width, h = imageData.height, src = imageData.data, gray = new Uint8Array(w * h), hist = new Uint32Array(256);
    for (var i = 0, p = 0; i < src.length; i += 4, p++) { gray[p] = Math.round(.299 * src[i] + .587 * src[i + 1] + .114 * src[i + 2]); hist[gray[p]]++; }
    if (mode === "otsu") threshold = otsu(gray);
    var integral = null;
    if (mode === "adaptive") {
      var stride = w + 1; integral = new Float64Array((w + 1) * (h + 1));
      for (var y = 1; y <= h; y++) { var row = 0; for (var x = 1; x <= w; x++) { row += gray[(y - 1) * w + x - 1]; integral[y * stride + x] = integral[(y - 1) * stride + x] + row; } }
      blockSize = Math.max(3, Math.min(81, Number(blockSize) || 11)); if (blockSize % 2 === 0) blockSize++;
    }
    var out = new ImageData(w, h), radius = Math.floor(blockSize / 2);
    for (var yy = 0; yy < h; yy++) for (var xx = 0; xx < w; xx++) {
      var index = yy * w + xx, cut = threshold;
      if (mode === "adaptive") {
        var x0 = Math.max(0, xx - radius), y0 = Math.max(0, yy - radius), x1 = Math.min(w - 1, xx + radius), y1 = Math.min(h - 1, yy + radius), A = integral[y0 * (w + 1) + x0], B = integral[y0 * (w + 1) + x1 + 1], C = integral[(y1 + 1) * (w + 1) + x0], D = integral[(y1 + 1) * (w + 1) + x1 + 1];
        cut = (D - B - C + A) / ((x1 - x0 + 1) * (y1 - y0 + 1)) - Number(offset || 0);
      }
      var value = gray[index] >= cut ? 255 : 0, pos = index * 4; out.data[pos] = out.data[pos + 1] = out.data[pos + 2] = value; out.data[pos + 3] = 255;
    }
    return { image: out, threshold: threshold, histogram: hist };
  }
  var module = {
    title: "Image Segmentation",
    purpose: "Separate Image Regions With Threshold, Region, Edge, And Semantic Segmentation Methods.",
    controls: '<section class="lab-card"><h3>Input Image</h3><div class="lab-field"><label for="l7File">Upload Image</label><input id="l7File" type="file" accept="image/*"></div><div class="lab-actions"><a class="button small" href="assets/samples/lab7-segmentation.svg" download="visionlab-lab7-sample.svg">Download Sample Image</a></div><div class="lab-field" style="margin-top:8px"><label for="l7GroundTruth">Ground Truth Mask (Optional)</label><input id="l7GroundTruth" type="file" accept="image/*"></div></section>' +
      '<section class="lab-card"><h3>Segmentation Method</h3><div class="lab-fields"><div class="lab-field"><label for="l7Method">Method</label><select id="l7Method"><option value="threshold">Thresholding</option><option value="region">Region-Based</option><option value="edge">Edge-Based</option><option value="semantic">Semantic Segmentation</option></select></div><div class="lab-field"><label for="l7ThresholdMode">Threshold Method</label><select id="l7ThresholdMode"><option value="global">Global Threshold</option><option value="otsu">Otsu’s Method</option><option value="adaptive">Adaptive Thresholding</option></select></div><div class="lab-field"><label for="l7RegionMode">Region Algorithm</label><select id="l7RegionMode"><option value="grow">Region Growing</option><option value="watershed">Watershed</option></select></div><div class="lab-fields two"><div class="lab-field"><label for="l7Threshold">Threshold Value</label><input id="l7Threshold" type="number" min="0" max="255" value="128"></div><div class="lab-field"><label for="l7Block">Adaptive Block Size</label><input id="l7Block" type="number" min="3" max="81" step="2" value="11"></div><div class="lab-field"><label for="l7Offset">Adaptive Offset</label><input id="l7Offset" type="number" value="5"></div><div class="lab-field"><label for="l7SeedX">Region Seed X</label><input id="l7SeedX" type="number" min="0" value="0"></div><div class="lab-field"><label for="l7SeedY">Region Seed Y</label><input id="l7SeedY" type="number" min="0" value="0"></div><div class="lab-field"><label for="l7Watershed">Watershed Foreground Ratio</label><input id="l7Watershed" type="number" min="0.1" max="0.9" step="0.05" value="0.5"></div><div class="lab-field full"><label for="l7Canny">Canny Thresholds</label><input id="l7Canny" type="text" value="50, 150"></div></div><div class="lab-field"><label for="l7Model">Semantic Model</label><select id="l7Model"><option>Default Segmentation Model</option><option>DeepLabV3</option><option>Mask R-CNN</option></select></div><div class="lab-actions"><button class="button primary" id="l7Run" type="button">Run Segmentation</button></div></div></section>',
    output: '<section class="lab-card"><div class="lab-preview-grid"><div class="lab-preview-box"><h4>Original Image</h4><div class="lab-canvas-wrap"><div class="lab-placeholder" id="l7SourceEmpty">Upload An Image To Start.</div><canvas id="l7Source" style="display:none"></canvas></div></div><div class="lab-preview-box"><h4>Segmentation Output</h4><div class="lab-canvas-wrap"><div class="lab-placeholder" id="l7ResultEmpty">Segmentation Mask Will Appear Here.</div><canvas id="l7Result" style="display:none"></canvas></div></div></div><div class="lab-actions"><a class="button primary small lab-download" id="l7Download" download="lab7-segmentation.png" style="display:none">Download Mask</a></div><div id="l7Status" class="lab-status">Threshold Methods Run In The Browser. Other Methods Use The Backend API.</div><div id="l7ApiResult" class="lab-preview-grid" style="margin-top:10px"></div></section><section class="lab-card"><h3>Segmentation Evaluation</h3><div class="lab-note">When A Ground Truth Mask Is Provided, The Backend Can Return An Intersection-Over-Union (IOU) Score.</div></section>',
    init: function () {
      var input = document.getElementById("l7File"), source = document.getElementById("l7Source"), result = document.getElementById("l7Result"), status = document.getElementById("l7Status"), image = null;
      input.addEventListener("change", async function () {
        var file = input.files[0]; if (!file) return;
        try { image = await loadImage(file); source.width = image.naturalWidth; source.height = image.naturalHeight; result.width = image.naturalWidth; result.height = image.naturalHeight; source.getContext("2d").drawImage(image, 0, 0); result.getContext("2d").clearRect(0, 0, result.width, result.height); source.style.display = "block"; document.getElementById("l7SourceEmpty").style.display = "none"; window.LabAPI.status(status, "Image Loaded · " + image.naturalWidth + " × " + image.naturalHeight, "success"); }
        catch (error) { window.LabAPI.status(status, error.message, "error"); }
      });
      document.getElementById("l7Run").addEventListener("click", async function () {
        if (!image) { window.LabAPI.status(status, "Upload An Image First.", "error"); return; }
        var method = document.getElementById("l7Method").value, mode = document.getElementById("l7ThresholdMode").value;
        if (method === "threshold") {
          var imageData = source.getContext("2d").getImageData(0, 0, source.width, source.height);
          var mask = makeMask(imageData, mode, Number(document.getElementById("l7Threshold").value), document.getElementById("l7Block").value, document.getElementById("l7Offset").value);
          result.width = source.width; result.height = source.height; result.getContext("2d").putImageData(mask.image, 0, 0); result.style.display = "block"; document.getElementById("l7ResultEmpty").style.display = "none";
          document.getElementById("l7Download").href = result.toDataURL("image/png"); document.getElementById("l7Download").style.display = "inline-flex";
          window.LabAPI.status(status, "Threshold Mask Created In Your Browser. Threshold: " + mask.threshold + ".", "success"); return;
        }
        try {
          var raster = await window.LabAPI.toPng(input.files[0]);
          var truth = document.getElementById("l7GroundTruth").files[0];
          if (truth) truth = await window.LabAPI.toPng(truth);
          var form = window.LabAPI.form({ image: raster, method: method, threshold: document.getElementById("l7Threshold").value, threshold_mode: mode, block_size: document.getElementById("l7Block").value, offset: document.getElementById("l7Offset").value, seed_x: document.getElementById("l7SeedX").value, seed_y: document.getElementById("l7SeedY").value, region_algorithm: document.getElementById("l7RegionMode").value, watershed_threshold: document.getElementById("l7Watershed").value, canny_thresholds: document.getElementById("l7Canny").value, model: document.getElementById("l7Model").value, ground_truth: truth || "" });
        } catch (error) { window.LabAPI.status(status, error.message, "error"); return; }
        window.LabAPI.request("/api/lab7/process", form, status, document.getElementById("l7ApiResult"));
      });
    }
  };
  window.Laboratories = window.Laboratories || {};
  window.Laboratories[7] = module;
})();
