(function () {
  function preview(file, imageId) {
    var image = document.getElementById(imageId); var url = URL.createObjectURL(file);
    image.onload = function () { URL.revokeObjectURL(url); };
    image.src = url; image.style.display = "block";
  }
  var module = {
    title: "SURF Feature Detection And Matching",
    purpose: "Detect Image Keypoints, Compare Feature Algorithms, And Visualize Matches Between Two Images.",
    controls: '<section class="lab-card"><h3>Image Input</h3><div class="lab-fields"><div class="lab-field"><label for="l4Image1">Upload Image 1</label><input id="l4Image1" type="file" accept="image/*"><a class="button small" href="assets/samples/lab4-features-a.svg" download="visionlab-lab4-image-a.svg">Download Sample Image 1</a></div><div class="lab-field"><label for="l4Image2">Upload Image 2 For Matching</label><input id="l4Image2" type="file" accept="image/*"><a class="button small" href="assets/samples/lab4-features-b.svg" download="visionlab-lab4-image-b.svg">Download Sample Image 2</a></div></div></section>' +
      '<section class="lab-card"><h3>Algorithm And Parameters</h3><div class="lab-fields"><div class="lab-field"><label for="l4Algorithm">Algorithm</label><select id="l4Algorithm"><option>SURF</option><option>SIFT</option><option>ORB</option></select></div><div class="lab-field"><label for="l4Hessian">SURF Hessian Threshold</label><input id="l4Hessian" type="number" min="1" value="400"></div><label class="lab-checkbox"><input id="l4Usurf" type="checkbox"> Use U-SURF</label><div class="lab-field"><label for="l4Matcher">Feature Matching</label><select id="l4Matcher"><option value="knn">K-Nearest Neighbors</option><option value="cross">Cross-Check</option></select></div><div class="lab-actions"><button class="button primary" id="l4Detect" type="button">Detect Features</button><button class="button" id="l4Match" type="button">Match Images</button><button class="button" id="l4Compare" type="button">Compare Algorithms</button></div></div></section>',
    output: '<section class="lab-card"><div class="lab-preview-grid"><div class="lab-preview-box"><h4>Image 1</h4><div class="lab-canvas-wrap"><div class="lab-placeholder" id="l4Empty1">Upload Image 1.</div><img id="l4Preview1" alt="Image 1 Preview" style="display:none"></div></div><div class="lab-preview-box"><h4>Image 2</h4><div class="lab-canvas-wrap"><div class="lab-placeholder" id="l4Empty2">Upload Image 2 To Compare.</div><img id="l4Preview2" alt="Image 2 Preview" style="display:none"></div></div></div></section><section class="lab-card"><h3>Detection And Match Results</h3><div id="l4Status" class="lab-status">Backend API Required For SURF, SIFT, And ORB Processing.</div><div id="l4Result" class="lab-preview-grid" style="margin-top:10px"></div></section><section class="lab-card"><h3>Comparison Metrics</h3><div class="lab-note">The Comparison Endpoint Returns Keypoint Counts And Processing Times For Each Algorithm.</div></section>',
    init: function () {
      var first = document.getElementById("l4Image1"), second = document.getElementById("l4Image2");
      first.addEventListener("change", function () { if (first.files[0]) { preview(first.files[0], "l4Preview1"); document.getElementById("l4Empty1").style.display = "none"; } });
      second.addEventListener("change", function () { if (second.files[0]) { preview(second.files[0], "l4Preview2"); document.getElementById("l4Empty2").style.display = "none"; } });
      async function request(action) {
        if (!first.files[0]) { window.LabAPI.status(document.getElementById("l4Status"), "Upload Image 1 First.", "error"); return; }
        if (action === "match" && !second.files[0]) { window.LabAPI.status(document.getElementById("l4Status"), "Upload Image 2 To Run Feature Matching.", "error"); return; }
        try {
          var image1 = await window.LabAPI.toPng(first.files[0]);
          var image2 = second.files[0] ? await window.LabAPI.toPng(second.files[0]) : "";
          var form = window.LabAPI.form({ image1: image1, image2: image2, algorithm: document.getElementById("l4Algorithm").value, hessian_threshold: document.getElementById("l4Hessian").value, usurf: document.getElementById("l4Usurf").checked, matcher: document.getElementById("l4Matcher").value });
        } catch (error) { window.LabAPI.status(document.getElementById("l4Status"), error.message, "error"); return; }
        var path = action === "detect" ? "/api/lab4/detect" : action === "match" ? "/api/lab4/match" : "/api/lab4/compare";
        window.LabAPI.request(path, form, document.getElementById("l4Status"), document.getElementById("l4Result"));
      }
      document.getElementById("l4Detect").addEventListener("click", function () { request("detect"); });
      document.getElementById("l4Match").addEventListener("click", function () { request("match"); });
      document.getElementById("l4Compare").addEventListener("click", function () { request("compare"); });
    }
  };
  window.Laboratories = window.Laboratories || {};
  window.Laboratories[4] = module;
})();
