// Draws the quiz: the start page, one "Play it yourself" moment at a time, and the result with its share text.
(function (root) {
  "use strict";
  const node = typeof module !== "undefined" && module.exports;
  const U = node ? require("./ui.js") : root.GuideUI, Q = node ? require("./quiz.js") : root.Quiz, K = node ? require("./view_walk.js") : root.ViewWalk;
  const COUNTS = [5, 10, 15, 20], WHO = { boss: "ability_warrior_innerrage", pack: "ability_whirlwind" };
  function start(st) {
    const on = st.kinds || [];
    return "<p class='lead'>Random moments from 18 simmed fights. Press what you would press.</p><h3>How many?</h3><div class='tabs' role='group' aria-label='Questions'>" + COUNTS.map(n => "<button type='button' data-quizn='" + n + "' aria-pressed='" + (n === st.n) + "'>" + n + "</button>").join("") + "</div><h3>Which fights?</h3><div class='tabs' role='group' aria-label='Fights'>" +
      Q.KINDS.map(([k, l]) => "<button type='button' data-quizkind='" + k + "' aria-pressed='" + (!on.length || on.includes(k)) + "'>" + U.ic(WHO[k], 22, "") + l + "</button>").join("") + "</div>" + (st.shared ? "<p class='gold'>You opened a shared quiz: " + st.shared.n + " questions, the same ones your friend got.</p>" : "") + "<button type='button' class='prime' data-quizgo>Start the quiz</button>";
  }
  function question(g, st) {
    const q = st.qs[st.i], done = st.ans !== null, list = q.list, s = Object.assign({ left: K.left(list, q.i) }, list[q.i]), mode = q.kind === "pack" ? "mt" : "st";
    const side = done ? K.shown(g, list, q.i, mode, st.ans, Q.right(q, st.ans))
      : "<div class='wans'><div><small>Your turn</small><b>What do you press?</b><div class='pick'>" + K.choices(list, s).map(k => "<button type='button' data-quizans='" + k + "'>" + U.ic(K.ab(g, k).icon, 44, "") + "<i>" + U.esc(K.ab(g, k).name) + "</i></button>").join("") + "</div></div></div>";
    return "<div class='qz walk'><div class='qh'><b>" + (st.i + 1) + " of " + st.qs.length + "</b><span class='rb'><i style='width:" + Math.round(100 * st.i / st.qs.length) + "%'></i></span><b class='score'>" + st.right + " right</b></div><div class='qwho'>" + U.ic(WHO[q.kind], 26, "") + "<b>" + (q.kind === "pack" ? "5 enemies" : "1 boss") + "</b><span class='muted'>fight ends at 1:00</span></div>" +
      "<div class='wgrid'>" + K.state(g, s, 4) + side + "</div><div class='wstrip'>" + K.past(g, list, q.i, done) + "</div>" + (done ? "<button type='button' class='prime' data-quiznext>" + (st.i + 1 < st.qs.length ? "Next question" : "See my score") + "</button>" : "") + "</div>";
  }
  const share = (st, url) => "I got " + st.right + " out of " + st.qs.length + " on the How to Warrior quiz. Can you beat it? " + url;
  function result(st, url) {
    const n = st.qs.length, p = st.right / n, by = {}; st.log.forEach((ok, i) => { const k = st.qs[i].kind; by[k] = by[k] || [0, 0]; by[k][1]++; if (ok) by[k][0]++; });
    return "<div class='qz'><div class='big'><b>" + st.right + " / " + n + "</b><small>" + (p === 1 ? "Perfect." : p >= 0.8 ? "Raid ready." : p >= 0.5 ? "Getting there." : "Watch a fight, then try again.") + "</small></div><ul class='costs qk'>" + Q.KINDS.filter(k => by[k[0]]).map(([k, l]) => "<li><span>" + U.ic(WHO[k], 22, "") + l + "</span><span class='rb'><i style='width:" + Math.round(100 * by[k][0] / by[k][1]) + "%'></i></span><b>" + by[k][0] + " / " + by[k][1] + "</b></li>").join("") + "</ul><h3>Share it</h3><p class='muted'>The link gives your friend the same questions.</p><textarea readonly rows='2' aria-label='Share text'>" + U.esc(share(st, url)) + "</textarea><div class='jump'><button type='button' class='prime' data-quizshare>Copy to share</button><button type='button' class='ghost' data-quizgo>New questions</button><button type='button' class='ghost' data-quizback>Change the quiz</button><button type='button' class='ghost' data-tab='rotation'>Practise the rotation</button></div></div>";
  }
  const render = (g, st, url) => !st.qs ? start(st) : st.i >= st.qs.length ? result(st, url) : question(g, st);
  const api = { render, share };
  if (node) module.exports = api; else root.ViewQuiz = api;
})(typeof window !== "undefined" ? window : globalThis);
