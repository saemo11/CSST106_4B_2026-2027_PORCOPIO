document.querySelectorAll(".nav [data-view]").forEach(function (button) {
  button.addEventListener("click", function () { window.setView(button.dataset.view); });
});
document.querySelectorAll("[data-go]").forEach(function (button) {
  button.addEventListener("click", function () { window.setView(button.dataset.go); });
});
