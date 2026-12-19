// Draws the quiz in the "Play it yourself" style: the start page, one question at a time, and the result with its share text.
(function (root) {
  "use strict";
  const node = typeof module !== "undefined" && module.exports;
  const U = node ? require("./ui.js") : root.GuideUI, Q = node ? require("./quiz.js") : root.Quiz, K = node ? require("./view_walk.js") : root.ViewWalk;
  const COUNTS = [5, 10, 15, 20], WHO = { boss: "ability_warrior_innerrage", pack: "ability_whirlwind", pull: "ability_warrior_charge", queue: "ability_rogue_ambush", stance: "ability_warrior_offensivestance", plan: "spell_shadow_deathpact", order: "ability_warrior_savageblow", rule: "ability_gouge", weapon: "inv_axe_09" };
  // Arms questions (quiz_arms.js) name their own buttons: an item by q.labels, Mortal Strike and Slam from the Arms abilities
  const ab = (g, k) => U.own((g.arms || {}).abilities || {}, k) || K.ab(g, k), lab = (q, k) => q.labels && U.own(q.labels, k), ARMS = { order: 1, rule: 1, weapon: 1 };
  const SCENE = { one: ["One boss", "ability_warrior_savageblow"], adds: ["A boss with adds", "ability_rogue_slicedice"], pack: ["Five enemies", "ability_whirlwind"] };
  const name = (g, k) => k === "yes" ? "Yes" : k === "no" ? "No" : ab(g, k).name, YN = { yes: "&#10003;", no: "&#10007;" };
  function order(g, q, st) {
    const done = st.ans !== null, put = st.put, left = q.items.filter(k => !put.includes(k));
    return "<div class='ord'>" + q.slots.map((t, i) => { const k = put[i], ok = done && Q.fits(q, i, k); return "<button type='button' class='oslot" + (done ? ok ? " ok" : " bad" : "") + "' data-slotat='" + i + "'" + (done ? " disabled" : "") + " aria-label='Place " + (i + 1) + (k ? ", " + U.esc(name(g, k)) : ", empty") + "'><i>" + U.esc(t) + "</i>" + (k ? "<span draggable='" + !done + "' data-drag='" + k + "'>" + U.ic(K.ab(g, k).icon, 52, "") + "</span><small>" + U.esc(name(g, k)) + "</small>" : "<span class='hole'></span>") + (done && !ok ? "<small class='up'>" + U.esc(name(g, q.want[i])) + "</small>" : "") + "</button>"; }).join("") + "</div>" +
      (done ? "" : "<div class='pick big2'>" + left.map(k => "<button type='button' draggable='true' data-drag='" + k + "' data-place='" + k + "'>" + U.ic(K.ab(g, k).icon, 48, "") + "<i>" + U.esc(name(g, k)) + "</i></button>").join("") + "</div><p class='muted'>Drag each one to its time, or tap them in order. Tap a placed one to take it back.</p>" + (put.filter(Boolean).length === q.want.length ? "<button type='button' class='prime' data-quizorder>Check</button>" : ""));
  }

  function start(st) {
    const on = st.kinds || [], arms = st.spec === "arms";
    return "<p class='lead'>" + (arms ? "Arms: which press goes first, what is worth keeping, the pull, and the two-hander to hold on each boss. Every answer is a number from our sim." : "Random moments from 18 simmed fights, plus the pull, the swing queue, stance and boss plans.") + "</p><h3>How many?</h3><div class='tabs' role='group' aria-label='Questions'>" + COUNTS.map(n => "<button type='button' data-quizn='" + n + "' aria-pressed='" + (n === st.n) + "'>" + n + "</button>").join("") + "</div><h3>Which fights?</h3><div class='tabs' role='group' aria-label='Fights'>" +
      Q.kinds(st.spec).map(([k, l]) => "<button type='button' data-quizkind='" + k + "' aria-pressed='" + (!on.length || on.includes(k)) + "'>" + U.ic(WHO[k], 22, "") + l + "</button>").join("") + "</div>" + (st.shared ? "<p class='gold'>You opened a shared quiz: " + st.shared.n + " questions, the same ones your friend got.</p>" : "") + "<button type='button' class='prime' data-quizgo>Start the quiz</button>";
  }
  const head = (st, q, who) => "<div class='qh'><b>" + (st.i + 1) + " of " + st.qs.length + "</b><span class='rb'><i style='width:" + Math.round(100 * st.i / st.qs.length) + "%'></i></span><b class='score'>" + st.right + " right</b></div><div class='qwho'>" + U.ic(WHO[q.kind], 26, "") + who + "</div>";
  const next = st => "<button type='button' class='prime' data-quiznext>" + (st.i + 1 < st.qs.length ? "Next question" : "See my score") + "</button>";
  // the answer panel for the questions that are not moments: same place and look as the sim's press in Play it yourself
  function verdict(g, q, st, boss) {
    const ok = Q.right(q, st.ans), b = q.bosses && boss(q.want), L = lab(q, q.want), ic = q.kind === "pull" ? K.ab(g, q.want[0]).icon : L ? L.icon : q.kind === "order" ? ab(g, q.want).icon : b ? b.icon : q.kind === "plan" ? WHO.plan : q.kind === "queue" && q.want === "yes" ? K.ab(g, q.queue).icon : q.kind === "stance" ? WHO.stance : "";
    return "<div class='wans'>" + (ic ? U.ic(ic, 64, "") : "<span class='ic yn big'>" + YN[q.want] + "</span>") + "<div><span class='res " + (ok ? "up'>Right!" : "down'>Not this time.") + "</span>" + (q.kind === "pull" ? "" : "<small>The answer</small><b>" + U.esc(L ? L.name : b ? b.name : q.kind === "plan" ? q.want : name(g, q.want)) + "</b>") + "<span class='why'>" + U.esc(q.why || "") + "</span>" + (q.boss ? "<button type='button' class='lnk' data-goboss='" + U.esc(q.boss) + "'>Open the boss guide</button>" : "") + "</div></div>";
  }
  function question(g, st, boss) {
    const q = st.qs[st.i], done = st.ans !== null;
    if (q.list) {
      const list = q.list, s = Object.assign({ left: K.left(list, q.i) }, list[q.i]), mode = q.kind === "pack" ? "mt" : "st";
      const side = done ? K.shown(g, list, q.i, mode, st.ans, Q.right(q, st.ans))
        : "<div class='wans'><div><small>Your turn</small><b>What do you press?</b><div class='pick'>" + K.choices(list, s).map(k => "<button type='button' data-quizans='" + k + "'>" + U.ic(K.ab(g, k).icon, 44, "") + "<i>" + U.esc(K.ab(g, k).name) + "</i></button>").join("") + "</div></div></div>";
      return "<div class='qz walk'>" + head(st, q, "<b>" + (q.kind === "pack" ? "5 enemies" : "1 boss") + "</b><span class='muted'>fight ends at 1:00</span>") + "<div class='wgrid'>" + K.state(g, s, 4) + side + "</div><div class='wstrip'>" + K.past(g, list, q.i, done) + "</div>" + (done ? next(st) : "") + "</div>";
    }
    const topic = (Q.kinds(st.spec).find(k => k[0] === q.kind) || [])[1], bb = q.boss && boss(q.boss);
    if (q.kind === "pull") return "<div class='qz walk'>" + head(st, q, "<b>" + topic + "</b>" + (bb ? "<span class='muted'>" + U.esc(bb.name) + "</span>" : "")) + "<div class='wans'><div><small>Your turn</small><b>" + U.esc(q.text.replace(/^[^:]*: (.)/, (m, c) => c.toUpperCase())) + "</b></div></div>" + order(g, q, st) + (done ? verdict(g, q, st, boss) + next(st) : "") + "</div>";
    const opts = q.opts.map(k => { const b = q.bosses && boss(k), L = lab(q, k), ic = L ? L.icon : b ? b.icon : q.kind === "plan" ? "" : ["yes", "no"].includes(k) ? "" : ab(g, k).icon, text = L ? L.name : b ? b.name : q.kind === "plan" ? k : name(g, k);
      return "<button type='button' class='" + (q.kind === "plan" && !b ? "txt" : "") + (done ? k === q.want ? " ok" : k === st.ans ? " bad" : "" : "") + "' data-quizans='" + U.esc(k) + "'" + (done ? " disabled" : "") + ">" + (ic ? U.ic(ic, 44, "") : YN[k] ? "<span class='ic yn'>" + YN[k] + "</span>" : "") + "<i>" + U.esc(text) + "</i></button>"; }).join("");
    const sc = ARMS[q.kind] && U.own(SCENE, q.scene), left = sc ? "<div class='wst'><div class='bcard'>" + U.ic(sc[1], 64, "") + "<div><b>" + sc[0] + "</b><small class='muted'>Arms, the sim's own order</small></div></div></div>" : q.state ? K.state(g, q.state, 4) : q.bosses ? "<div class='wst'><div class='bcard'>" + U.ic(K.ab(g, "spearing").icon, 64, "") + "<div><b>Spearing Strike</b><small class='muted'>double damage on some enemy types</small></div></div></div>" : bb ? "<div class='wst'><div class='bcard'>" + U.ic(bb.icon, 64, "") + "<div><b>" + U.esc(bb.name) + "</b><small class='muted'>dies after about " + U.mmss(bb.kill_s) + "</small></div></div></div>" : "<div class='wst'></div>";
    const big = q.kind === "plan" && !q.bosses || q.kind === "weapon";
    return "<div class='qz walk'>" + head(st, q, "<b>" + topic + "</b>") + "<div class='wgrid'>" + left + (done ? verdict(g, q, st, boss) : "<div class='wans'><div><small>Your turn</small><b>" + U.esc(q.text) + "</b><div class='pick" + (big ? " big2" : "") + "'>" + opts + "</div></div></div>") + "</div>" + (done ? "<div class='pick" + (big ? " big2" : "") + "'>" + opts + "</div>" + next(st) : "") + "</div>";
  }
  const share = (st, url) => "I got " + st.right + " out of " + st.qs.length + " on the How to Warrior " + (st.spec === "arms" ? "Arms " : "") + "quiz. Can you beat it? " + url;
  function result(st, url) {
    const n = st.qs.length, p = st.right / n, by = {}; st.log.forEach((ok, i) => { const k = st.qs[i].kind; by[k] = by[k] || [0, 0]; by[k][1]++; if (ok) by[k][0]++; });
    return "<div class='qz'><div class='big'><b>" + st.right + " / " + n + "</b><small>" + (p === 1 ? "Perfect." : p >= 0.8 ? "Raid ready." : p >= 0.5 ? "Getting there." : "Watch a fight, then try again.") + "</small></div><ul class='costs qk'>" + Q.kinds(st.spec).filter(k => by[k[0]]).map(([k, l]) => "<li><span>" + U.ic(WHO[k], 22, "") + l + "</span><span class='rb'><i style='width:" + Math.round(100 * by[k][0] / by[k][1]) + "%'></i></span><b>" + by[k][0] + " / " + by[k][1] + "</b></li>").join("") + "</ul><h3>Share it</h3><p class='muted'>The link gives your friend the same questions.</p><textarea readonly rows='2' aria-label='Share text'>" + U.esc(share(st, url)) + "</textarea><div class='jump'><button type='button' class='prime' data-quizshare>Copy to share</button><button type='button' class='ghost' data-quizgo>New questions</button><button type='button' class='ghost' data-quizback>Change the quiz</button><button type='button' class='ghost' data-tab='rotation'>Practise the rotation</button></div></div>";
  }
  const render = (g, st, boss, url) => !st.qs ? start(st) : st.i >= st.qs.length ? result(st, url) : question(g, st, boss);
  const api = { render, share };
  if (node) module.exports = api; else root.ViewQuiz = api;
})(typeof window !== "undefined" ? window : globalThis);
