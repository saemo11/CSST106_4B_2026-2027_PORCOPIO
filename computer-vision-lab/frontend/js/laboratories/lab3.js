(function () {
  function loadImage(file) {
    return new Promise(function (resolve, reject) {
      var url = URL.createObjectURL(file), image = new Image();
      image.onload = function () { URL.revokeObjectURL(url); resolve(image); };
      image.onerror = function () { URL.revokeObjectURL(url); reject(new Error("Could Not Read Image")); };
      image.src = url;
    });
  }
  function luma(r, g, b) { return Math.max(0, Math.min(255, Math.round(.299 * r + .587 * g + .114 * b))); }
  function histogram(data) {
    var bins = new Uint32Array(256);
    for (var i = 0; i < data.length; i += 4) bins[luma(data[i], data[i + 1], data[i + 2])]++;
    return bins;
  }
  function drawHistogram(canvas, bins) {
    var ctx = canvas.getContext("2d"), w = canvas.width, h = canvas.height;
    ctx.clearRect(0, 0, w, h); ctx.fillStyle = "#07111f"; ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = "rgba(112,145,183,.16)"; ctx.lineWidth = 1;
    for (var g = 1; g < 4; g++) { ctx.beginPath(); ctx.moveTo(0, h * g / 4); ctx.lineTo(w, h * g / 4); ctx.stroke(); }
    var max = bins.reduce(function (a, b) { return Math.max(a, b); }, 0) || 1;
    ctx.fillStyle = "#48d8eb"; var bw = w / 256;
    for (var i = 0; i < 256; i++) { var bh = bins[i] / max * (h - 8); ctx.fillRect(i * bw, h - bh, Math.max(1, bw), bh); }
  }
  function equalizationMap(bins, total) {
    var map = new Uint8ClampedArray(256), running = 0, first = -1;
    for (var i = 0; i < 256; i++) { running += bins[i]; if (first < 0 && bins[i]) first = running; map[i] = Math.round((running - first) * 255 / Math.max(1, total - first)); }
    if (total <= first) for (var j = 0; j < 256; j++) map[j] = j;
    return map;
  }
  function claheMaps(src, width, height, tileCount, clipLimit) {
    var maps = [], tileW = Math.ceil(width / tileCount), tileH = Math.ceil(height / tileCount);
    for (var ty = 0; ty < tileCount; ty++) for (var tx = 0; tx < tileCount; tx++) {
      var bins = new Uint32Array(256), x0 = tx * tileW, y0 = ty * tileH, x1 = Math.min(width, x0 + tileW), y1 = Math.min(height, y0 + tileH), total = (x1 - x0) * (y1 - y0);
      for (var y = y0; y < y1; y++) for (var x = x0; x < x1; x++) bins[src[(y * width + x) * 4] /* filled below with luma map */]++;
      /* Convert local color pixels into luma bins. */
      bins.fill(0);
      for (var yy = y0; yy < y1; yy++) for (var xx = x0; xx < x1; xx++) { var p = (yy * width + xx) * 4; bins[luma(src[p], src[p + 1], src[p + 2])]++; }
      var limit = Math.max(1, Math.floor(total * clipLimit / 256)), excess = 0;
      for (var b = 0; b < 256; b++) if (bins[b] > limit) { excess += bins[b] - limit; bins[b] = limit; }
      var each = Math.floor(excess / 256), remainder = excess % 256;
      for (var q = 0; q < 256; q++) bins[q] += each + (q < remainder ? 1 : 0);
      maps.push(equalizationMap(bins, total));
    }
    return { maps: maps, tileW: tileW, tileH: tileH };
  }
  function transform(imageData, method, options) {
    var src = imageData.data, width = imageData.width, height = imageData.height, bins = histogram(src), map;
    var min = Math.max(0, Math.min(254, Number(options.min))), max = Math.max(min + 1, Math.min(255, Number(options.max))), clahe = null;
    if (method === "equalize") map = equalizationMap(bins, width * height);
    else if (method === "stretch") {
      var lo = 0, hi = 255; while (lo < 255 && !bins[lo]) lo++; while (hi > 0 && !bins[hi]) hi--;
      map = new Uint8ClampedArray(256); for (var i = 0; i < 256; i++) map[i] = Math.max(0, Math.min(255, Math.round(min + (i - lo) * (max - min) / Math.max(1, hi - lo))));
    } else clahe = claheMaps(src, width, height, Math.max(2, Math.min(12, Number(options.tiles) || 4)), Math.max(.5, Math.min(8, Number(options.clip) || 2)));
    var output = new ImageData(new Uint8ClampedArray(src), width, height);
    for (var y = 0; y < height; y++) for (var x = 0; x < width; x++) {
      var p = (y * width + x) * 4, old = luma(src[p], src[p + 1], src[p + 2]), mapped;
      if (clahe) { var tx = Math.min(Math.floor(x / clahe.tileW), Math.max(0, Number(options.tiles) - 1)); var ty = Math.min(Math.floor(y / clahe.tileH), Math.max(0, Number(options.tiles) - 1)); mapped = clahe.maps[ty * Math.max(2, Number(options.tiles)) + tx][old]; }
      else mapped = map[old];
      var ratio = old ? mapped / old : 0; output.data[p] = Math.min(255, src[p] * ratio); output.data[p + 1] = Math.min(255, src[p + 1] * ratio); output.data[p + 2] = Math.min(255, src[p + 2] * ratio);
    }
    return output;
  }
  var module = {
    title: "Histogram Equalization And Contrast Adjustment",
    purpose: "Study Pixel Intensity Distributions And Improve Image Contrast With Three Enhancement Methods.",
    controls: '<section class="lab-card"><h3>Input Image</h3><div class="lab-field"><label for="l3File">Upload Image</label><input id="l3File" type="file" accept="image/*"></div><div class="lab-actions"><a class="button small" href="assets/samples/lab3-tone-study.svg" download="visionlab-lab3-sample.svg">Download Sample Image</a></div><div id="l3Info" class="lab-inline-info">No Image Selected.</div></section>' +
      '<section class="lab-card"><h3>Enhancement Technique</h3><div class="lab-fields"><div class="lab-field"><label for="l3Technique">Technique</label><select id="l3Technique"><option value="equalize">Global Histogram Equalization</option><option value="stretch">Contrast Stretching</option><option value="clahe">CLAHE</option></select></div><div id="l3StretchFields" class="lab-fields two" style="display:none"><div class="lab-field"><label for="l3Min">Output Minimum</label><input id="l3Min" type="number" min="0" max="255" value="0"></div><div class="lab-field"><label for="l3Max">Output Maximum</label><input id="l3Max" type="number" min="1" max="255" value="255"></div></div><div id="l3ClaheFields" class="lab-fields two" style="display:none"><div class="lab-field"><label for="l3Clip">CLAHE Clip Limit</label><input id="l3Clip" type="number" min="0.5" max="8" step="0.5" value="2"></div><div class="lab-field"><label for="l3Tiles">Tile Grid Size</label><select id="l3Tiles"><option value="2">2 × 2</option><option value="4" selected>4 × 4</option><option value="8">8 × 8</option><option value="12">12 × 12</option></select></div></div><div class="lab-actions"><button class="button primary" id="l3Apply" type="button">Enhance Image</button><button class="button" id="l3Reset" type="button">Reset</button></div></div></section>',
    output: '<section class="lab-card"><div class="lab-preview-grid"><div class="lab-preview-box"><h4>Original Image</h4><div class="lab-canvas-wrap"><div class="lab-placeholder" id="l3SourceEmpty">Upload An Image To Start.</div><canvas id="l3Source" style="display:none"></canvas></div></div><div class="lab-preview-box"><h4>Enhanced Image</h4><div class="lab-canvas-wrap"><div class="lab-placeholder" id="l3ResultEmpty">Enhanced Image Will Appear Here.</div><canvas id="l3Result" style="display:none"></canvas></div></div><div class="lab-preview-box"><h4>Original Histogram</h4><canvas class="lab-histogram" id="l3HistOriginal" width="512" height="150"></canvas></div><div class="lab-preview-box"><h4>Enhanced Histogram</h4><canvas class="lab-histogram" id="l3HistResult" width="512" height="150"></canvas></div></div><div class="lab-actions"><a id="l3Download" class="button primary small lab-download" download="lab3-enhanced.png" style="display:none">Download Enhanced Image</a></div><div id="l3Status" class="lab-status">Select An Image To Begin.</div></section>',
    init: function () {
      var input = document.getElementById("l3File"), source = document.getElementById("l3Source"), result = document.getElementById("l3Result"), status = document.getElementById("l3Status"), image = null;
      function setStatus(text, type) { window.LabAPI.status(status, text, type || ""); }
      input.addEventListener("change", async function () {
        var file = input.files[0]; if (!file) return;
        try {
          image = await loadImage(file); source.width = image.naturalWidth; source.height = image.naturalHeight; result.width = image.naturalWidth; result.height = image.naturalHeight;
          source.getContext("2d").drawImage(image, 0, 0); result.getContext("2d").drawImage(image, 0, 0); source.style.display = "block"; result.style.display = "block";
          document.getElementById("l3SourceEmpty").style.display = "none"; document.getElementById("l3ResultEmpty").style.display = "none";
          document.getElementById("l3Info").textContent = file.name + " · " + image.naturalWidth + " × " + image.naturalHeight;
          drawHistogram(document.getElementById("l3HistOriginal"), histogram(source.getContext("2d").getImageData(0, 0, source.width, source.height).data));
          drawHistogram(document.getElementById("l3HistResult"), histogram(result.getContext("2d").getImageData(0, 0, result.width, result.height).data));
          document.getElementById("l3Download").style.display = "inline-flex"; setStatus("Image Loaded. Choose An Enhancement Technique.", "success");
        } catch (error) { setStatus(error.message, "error"); }
      });
      document.getElementById("l3Technique").addEventListener("change", function () {
        var method = this.value; document.getElementById("l3StretchFields").style.display = method === "stretch" ? "grid" : "none"; document.getElementById("l3ClaheFields").style.display = method === "clahe" ? "grid" : "none";
      });
      document.getElementById("l3Apply").addEventListener("click", function () {
        if (!image) { setStatus("Upload An Image First.", "error"); return; }
        var method = document.getElementById("l3Technique").value;
        var processed = transform(source.getContext("2d").getImageData(0, 0, source.width, source.height), method, { min: document.getElementById("l3Min").value, max: document.getElementById("l3Max").value, clip: document.getElementById("l3Clip").value, tiles: document.getElementById("l3Tiles").value });
        result.width = source.width; result.height = source.height; result.getContext("2d").putImageData(processed, 0, 0);
        drawHistogram(document.getElementById("l3HistResult"), histogram(processed.data));
        document.getElementById("l3Download").href = result.toDataURL("image/png"); setStatus("Enhancement Complete In Your Browser.", "success");
      });
      document.getElementById("l3Reset").addEventListener("click", function () {
        if (!image) return; result.width = image.naturalWidth; result.height = image.naturalHeight; result.getContext("2d").drawImage(image, 0, 0);
        drawHistogram(document.getElementById("l3HistResult"), histogram(result.getContext("2d").getImageData(0, 0, result.width, result.height).data));
        document.getElementById("l3Download").href = result.toDataURL("image/png"); setStatus("Image Reset To The Original.", "success");
      });
    }
  };
  window.Laboratories = window.Laboratories || {};
  window.Laboratories[3] = module;
})();
