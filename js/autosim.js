// When the page works out a number by itself. A choice nobody simmed ahead of time gets a quick sim a moment after you stop changing
// things; a phone or a data-saver connection is asked first, because the sim is a 7 MB download. No DOM.
(function (root) {
  "use strict";
  const FIGHTS = 1000, WAIT = 600;
  // o = { known: a number is there, busy: a run you asked for is on, tank, can: the browser can run the sim, hidden: the tab is in the
  // background, phone, saveData, engine: the sim is downloaded already, failed: the last quick run broke } -> "run" | "ask" | "no"
  function want(o) {
    if (o.known || o.busy || o.tank || o.hidden || !o.can) return "no"; if (o.failed) return "ask";
    return (o.phone || o.saveData) && !o.engine ? "ask" : "run";
  }
  const api = { want, FIGHTS, WAIT };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.AutoSim = api;
})(typeof window !== "undefined" ? window : globalThis);
