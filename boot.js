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
})();
