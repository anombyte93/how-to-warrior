// Draws the quiz: the start page, one question at a time, and the result with its share text.
(function (root) {
  "use strict";
  const node = typeof module !== "undefined" && module.exports;
  const U = node ? require("./ui.js") : root.GuideUI, Q = node ? require("./quiz.js") : root.Quiz, K = node ? require("./view_walk.js") : root.ViewWalk;
  const COUNTS = [5, 10, 15, 20], name = (g, k) => k === "yes" ? "Yes" : k === "no" ? "No" : K.ab(g, k).name;
  function start(st) {
    const on = st.kinds || [];
    return "<p class='lead'>Random moments from simmed fights. Pick how many, then press what you would press.</p><h3>How many questions?</h3><div class='tabs' role='group' aria-label='Questions'>" + COUNTS.map(n => "<button type='button' data-quizn='" + n + "' aria-pressed='" + (n === st.n) + "'>" + n + "</button>").join("") + "</div><h3>About what?</h3><div class='tabs' role='group' aria-label='Topics'>" +
      Q.KINDS.map(([k, l]) => "<button type='button' data-quizkind='" + k + "' aria-pressed='" + (!on.length || on.includes(k)) + "'>" + l + "</button>").join("") + "</div>" + (st.shared ? "<p class='gold'>You opened a shared quiz: " + st.shared.n + " questions, the same ones your friend got.</p>" : "") + "<button type='button' class='prime' data-quizgo>Start the quiz</button>";
  }
  function order(g, q, st) {
    const done = st.ans !== null, put = st.put, left = q.items.filter(k => !put.includes(k));
    return "<div class='ord'>" + q.slots.map((t, i) => { const k = put[i], ok = done && Q.fits(q, i, k); return "<button type='button' class='oslot" + (done ? ok ? " ok" : " bad" : "") + "' data-slotat='" + i + "'" + (done ? " disabled" : "") + " aria-label='Place " + (i + 1) + (k ? ", " + U.esc(name(g, k)) : ", empty") + "'><i>" + U.esc(t) + "</i>" + (k ? "<span draggable='" + !done + "' data-drag='" + k + "'>" + U.ic(K.ab(g, k).icon, 52, "") + "</span><small>" + U.esc(name(g, k)) + "</small>" : "<span class='hole'></span>") + (done && !ok ? "<small class='up'>" + U.esc(name(g, q.want[i])) + "</small>" : "") + "</button>"; }).join("") + "</div>" +
      (done ? "" : "<div class='pick big2'>" + left.map(k => "<button type='button' draggable='true' data-drag='" + k + "' data-place='" + k + "'>" + U.ic(K.ab(g, k).icon, 48, "") + "<i>" + U.esc(name(g, k)) + "</i></button>").join("") + "</div><p class='muted'>Drag each one to its time, or tap them in order. Tap a placed one to take it back.</p>" + (put.filter(Boolean).length === q.want.length ? "<button type='button' class='prime' data-quizorder>Check</button>" : ""));
  }
  function question(g, st, boss) {
    const q = st.qs[st.i], done = st.ans !== null, ok = done && Q.right(q, st.ans);
    const opts = q.kind === "pull" ? order(g, q, st) : "<div class='pick big2'>" + q.opts.map(k => { const b = q.bosses && boss(k), text = b ? b.name : q.kind === "boss" ? k : name(g, k), ic = b ? b.icon : ["yes", "no"].includes(k) || q.kind === "boss" ? "" : K.ab(g, k).icon;
      return "<button type='button' class='" + (ic ? "" : "txt") + (done ? k === q.want ? " ok" : k === st.ans ? " bad" : "" : "") + "' data-quizans='" + U.esc(k) + "'" + (done ? " disabled" : "") + ">" + (ic ? U.ic(ic, 48, "") : "") + "<i>" + U.esc(text) + "</i></button>"; }).join("") + "</div>";
    return "<div class='qz'><div class='qh'><b>Question " + (st.i + 1) + " of " + st.qs.length + "</b><span class='rb'><i style='width:" + Math.round(100 * st.i / st.qs.length) + "%'></i></span><b class='score'>" + st.right + " right</b></div><h3>" + U.esc(q.text) + "</h3>" + (q.state ? K.state(g, q.state, 4) : "") + opts +
      (done ? "<div class='qa " + (ok ? "ok" : "bad") + "' role='status'><b>" + (ok ? "Right!" : "Not this time.") + "</b>" + (!ok && q.kind !== "pull" ? " The answer: " + U.esc((q.bosses && boss(q.want) || {}).name || name(g, q.want)) + "." : "") + "<span>" + U.esc(q.why || "") + "</span>" + (q.boss ? "<button type='button' class='lnk' data-goboss='" + U.esc(q.boss) + "'>Open the boss guide</button>" : "") + "</div><button type='button' class='prime' data-quiznext>" + (st.i + 1 < st.qs.length ? "Next question" : "See my score") + "</button>" : "") + "</div>";
  }
  const share = (st, url) => "I got " + st.right + " out of " + st.qs.length + " on the How to Warrior quiz. Can you beat it? " + url;
  function result(g, st, url) {
    const n = st.qs.length, p = st.right / n, by = {}; st.log.forEach((ok, i) => { const k = st.qs[i].kind; by[k] = by[k] || [0, 0]; by[k][1]++; if (ok) by[k][0]++; });
    return "<div class='qz'><div class='big'><b>" + st.right + " / " + n + "</b><small>" + (p === 1 ? "Perfect." : p >= 0.8 ? "Raid ready." : p >= 0.5 ? "Getting there." : "Step through a fight, then try again.") + "</small></div><ul class='costs qk'>" + Q.KINDS.filter(k => by[k[0]]).map(([k, l]) => "<li><span>" + l + "</span><span class='rb'><i style='width:" + Math.round(100 * by[k][0] / by[k][1]) + "%'></i></span><b>" + by[k][0] + " / " + by[k][1] + "</b></li>").join("") + "</ul><h3>Share it</h3><p class='muted'>The link gives your friend the same questions.</p><textarea readonly rows='2' aria-label='Share text'>" + U.esc(share(st, url)) + "</textarea><div class='jump'><button type='button' class='prime' data-quizshare>Copy to share</button><button type='button' class='ghost' data-quizgo>New questions</button><button type='button' class='ghost' data-quizback>Change the quiz</button><button type='button' class='ghost' data-tab='rotation'>Practise the rotation</button></div></div>";
  }
  const render = (g, st, boss, url) => !st.qs ? start(st) : st.i >= st.qs.length ? result(g, st, url) : question(g, st, boss);
  const api = { render, share };
  if (node) module.exports = api; else root.ViewQuiz = api;
})(typeof window !== "undefined" ? window : globalThis);
