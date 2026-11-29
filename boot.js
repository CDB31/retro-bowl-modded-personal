/* Starts the game and applies the changes that are not tied to one feature. */
(function () {
  "use strict";

  /* No achievement pop-ups: achievements are still recorded, silently. */
  function silenceAchievements() {
    var complete = window._Ui; // s_complete_achievement
    if (typeof complete !== "function") return;
    window._Ui = function () {
      var popup = window._Wi;
      window._Wi = function () {};
      try { return complete.apply(this, arguments); }
      finally { window._Wi = popup; }
    };
  }

  function boot() {
    if (typeof GameMaker_Init !== "function") { setTimeout(boot, 40); return; }
    GameMaker_Init();
  }
  silenceAchievements();
  window.addEventListener("load", function () {
    window.PokiSDK = null;
    window.PokiSDK_OK = false;
    boot();
  });

  /* On a first visit, offer the included starter save. */
  var box = document.getElementById("starter");
  var PROMPTED = "jax_starter_prompted";
  if (!localStorage.getItem(PROMPTED)) box.classList.add("show");
  function done() { localStorage.setItem(PROMPTED, "1"); box.classList.remove("show"); }
  document.getElementById("alert-no").onclick = done;
  document.getElementById("alert-yes").onclick = function () {
    localStorage.setItem(PROMPTED, "1");
    fetch("saves/starter.json")
      .then(function (r) { return r.json(); })
      .then(function (o) {
        Object.keys(o.localStorage || {}).forEach(function (k) { localStorage.setItem(k, o.localStorage[k]); });
        location.reload();
      })
      .catch(function () { alert("Could not load starter save."); box.classList.remove("show"); });
  };
})();
