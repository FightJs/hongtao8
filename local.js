// public/rules.js
var rank = (id) => id % 54 >= 52 ? id % 54 - 36 : id % 54 === 18 ? 18 : id % 54 % 13 + 3;
var face = (r) => ({ 11: "J", 12: "Q", 13: "K", 14: "A", 15: "2", 16: "\u5C0F\u738B", 17: "\u5927\u738B", 18: "8" })[r] || String(r);
var value = (id) => rank(id) === 5 ? 5 : [10, 13].includes(rank(id)) ? 10 : 0;
var points = (cards) => cards.reduce((a, b) => a + value(b), 0);
var sort = (a, b) => rank(b) - rank(a) || a % 54 - b % 54 || a - b;
function beats(a, b) {
  if (!b) return true;
  if (b.t === "one" && b.r === 18) return false;
  if (a.level !== b.level) return a.level > b.level;
  return a.t === b.t && (a.n > b.n || a.n === b.n && a.r > b.r);
}
function combos(cards, last = null) {
  const n = cards.length, res = [];
  if (!n || n > 10 || new Set(cards).size !== n) return res;
  const rs = cards.map(rank), reals = rs.filter((r2) => r2 !== 18), r = reals[0] || 18;
  function add(t, level, name2, code = r) {
    const c = { t, level, n, r: code, name: name2, cards };
    if (beats(c, last)) res.push(c);
  }
  if (n === 1) {
    add("one", 0, r === 18 ? "\u7EA2\u6843\u516B" : face(r));
    return res;
  }
  if (n === 2 && !reals.length) {
    add("double", 4, "\u53CC\u7EA2\u516B");
    return res;
  }
  if (n === 4 && reals.every((x) => x >= 16)) add("king", 3, "\u56DB\u738B\u70B8", 0);
  if (n === 3 && new Set(reals).size === reals.length && reals.every((x) => [5, 10, 13].includes(x))) add("fifty", 1, "\u4E94\u5341K", 0);
  if (reals.every((x) => x === r)) {
    if (n === 2) add("pair", 0, "\u4E00\u5BF9" + face(r));
    if (n === 3) add("triple", 0, "\u4E09\u4E2A" + face(r));
    if (n >= 4 && r <= 15) add("bomb", 2, n + "\u5F20" + face(r) + "\u70B8");
  }
  return res;
}
function moves(hand, last) {
  const groups = /* @__PURE__ */ new Map(), out = [], seen = /* @__PURE__ */ new Set();
  for (const i of [...hand].sort(sort).reverse()) {
    const r = rank(i);
    if (!groups.has(r)) groups.set(r, []);
    groups.get(r).push(i);
  }
  const w = groups.get(18) || [];
  function tryCards(a) {
    for (const c of combos(a, last)) {
      const key = [c.t, c.n, c.r].join();
      if (!seen.has(key)) {
        out.push(c);
        seen.add(key);
      }
    }
  }
  for (const [r, list] of groups) {
    const all = r === 18 ? list : list.concat(w);
    for (let i = 1; i <= all.length; i++) tryCards(all.slice(0, i));
  }
  const ks = [...groups.get(16) || [], ...groups.get(17) || [], ...w];
  if (ks.length >= 4) tryCards(ks.slice(0, 4));
  const f = [5, 10, 13].map((r) => groups.get(r)?.[0]).filter((x) => x !== void 0);
  if (f.length + w.length >= 3) tryCards([...f, ...w].slice(0, 3));
  return out.sort((a, b) => a.level - b.level || a.n - b.n || a.r - b.r);
}
function choose(hand, board) {
  const { last, actor, turn, counts, revealed, desk } = board;
  const all = moves(hand, last);
  if (!all.length) return null;
  const finish = all.find((m) => m.n === hand.length);
  if (finish) return finish;
  const wild = hand.filter((i) => rank(i) === 18).length;
  const partner = wild + revealed[turn] === 1 ? revealed.findIndex((x, i) => x && i !== turn) : wild + revealed[turn] === 0 && revealed.filter(Boolean).length === 2 ? revealed.findIndex((x, i) => !x && i !== turn) : -1;
  const risk = counts.some((x, i) => i !== turn && i !== partner && x > 0 && x <= 2);
  if (last && actor === partner && (!risk || last.r >= 13 || last.level)) return null;
  const count = {};
  for (const id of hand) count[rank(id)] = (count[rank(id)] || 0) + 1;
  const score = (m) => m.level * 13 + m.r * 0.8 - m.n * 3.7 + m.cards.filter((i) => rank(i) === 18).length * 11 + (count[m.r] > m.n ? count[m.r] >= 4 ? 24 : 5 : 0) + (m.t === "fifty" ? -4 : 0);
  const best = all.sort((a, b) => score(a) - score(b))[0];
  if (last && !risk && desk < 10 && hand.length > 6 && (best.level || best.r === 18)) return null;
  return best;
}

// game.mjs
var four = () => [0, 1, 2, 3];
var zeros = () => four().map(() => 0);
var must = (ok, msg = "\u64CD\u4F5C\u5DF2\u8FC7\u671F\uFF0C\u8BF7\u91CD\u8BD5") => {
  if (!ok) throw Error(msg);
};
function shuffle(deck) {
  const entropy = crypto.getRandomValues(new Uint32Array(deck.length));
  for (let i = deck.length - 1; i; i--) {
    const j = Math.floor(entropy[i] / 4294967296 * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}
function deal(leader, now) {
  const deck = shuffle(Array.from({ length: 108 }, (_, i) => i));
  const hands = four().map((i) => deck.slice(i * 27, i * 27 + 27).sort(sort));
  const team = hands.map((h) => h.filter((i) => rank(i) === 18).length);
  return {
    id: crypto.randomUUID?.() ?? crypto.getRandomValues(new Uint32Array(4)).join("-"),
    hands,
    team,
    solo: team.indexOf(2),
    turn: leader,
    ready: zeros(),
    start: now,
    deadline: 0,
    step: 0,
    scores: zeros(),
    reveal: zeros(),
    bombs: zeros(),
    order: [],
    actor: -1,
    last: null,
    desk: 0,
    pile: [],
    trick: [],
    pass: [],
    ended: null,
    events: []
  };
}
function bot(g) {
  return choose(g.hands[g.turn], { turn: g.turn, actor: g.actor, desk: g.desk, counts: g.hands.map((h) => h.length), revealed: g.reveal, last: g.last });
}
function next(g, i) {
  for (let d = 1; d <= 4; d++) if (g.hands[(i + d) % 4].length) return (i + d) % 4;
  throw Error("\u724C\u5C40\u5DF2\u7ED3\u675F");
}
function end(g, reason, winner) {
  const raw = [...g.scores], remain = g.hands.map(points);
  const head = g.order[0], tail = g.order[3];
  if (reason === "\u8BA1\u5206") {
    g.scores[head] += g.scores[tail] + remain[tail];
    g.scores[tail] = 0;
    const t = g.scores.reduce((s, x, i) => s + (!!g.team[i] === !!g.team[head] ? x : 0), 0);
    winner = t >= 100 ? head : g.team.findIndex((v) => !!v !== !!g.team[head]);
    if (t === 100) reason = "\u5E73\u5206\uFF0C\u5934\u6E38\u80DC";
  }
  g.ended = { reason, raw, remain, win: g.team.map((t) => !!t === !!g.team[winner]), team: g.team, solo: g.solo, hands: g.hands };
  g.deadline = 0;
}
function settle(g, now) {
  g.scores[g.actor] += g.desk;
  g.taken = { by: g.actor, points: g.desk, step: g.step, at: now };
  if (g.desk > 0) g.lastScore = { ...g.taken, at: now };
  g.pile.push(...g.trick.filter((c) => !points([c.id])).map(({ id, x, y, a }) => ({ id, x, y, a })));
  g.trick = [];
  g.desk = 0;
  g.last = null;
  g.pass = [];
  if (g.order.length >= 3) {
    if (g.order.length === 3) g.order.push(four().find((i) => !g.order.includes(i)));
    return end(g, "\u8BA1\u5206");
  }
  g.turn = g.hands[g.actor].length ? g.actor : next(g, g.actor);
}
function play(g, i, cards, kind, now) {
  must(!g.ended && g.turn === i, "\u8FD8\u6CA1\u8F6E\u5230\u4F60");
  must(Array.isArray(cards) && cards.every((id) => g.hands[i].includes(id)), "\u8BF7\u91CD\u65B0\u9009\u724C");
  let move = null;
  if (cards.length) {
    move = combos(cards, g.last).find((c) => !kind || kind === c.t);
    must(move, "\u724C\u578B\u4E0D\u7B26\u6216\u4E0D\u591F\u5927");
  } else must(g.last, "\u9886\u51FA\u65F6\u4E0D\u80FD\u8FC7\u724C");
  g.step++;
  g.deadline = now + 6e4;
  g.again = now + 1050;
  g.events = [...g.events.slice(-5), { i, step: g.step, name: move?.name || "\u4E0D\u8981", level: move?.level || 0, cards }];
  if (move) {
    g.hands[i] = g.hands[i].filter((id) => !cards.includes(id));
    g.actor = i;
    g.last = move;
    g.pass = [];
    g.reveal[i] += cards.filter((c) => rank(c) === 18).length;
    if (move.level) g.bombs[i]++;
    g.desk += points(cards);
    for (const id of cards) g.trick.push({ id, by: i, step: g.step, x: 15 + 70 * Math.random(), y: 24 + 55 * Math.random(), a: Math.round(Math.random() * 92 - 46) });
    if (!g.hands[i].length) {
      g.order.push(i);
      if (g.solo !== -1) return end(g, "\u4E00\u6253\u4E09", i);
      if (g.order.length === 2 && !!g.team[i] === !!g.team[g.order[0]]) return end(g, "\u53CC\u6263", i);
    }
    if (move.t === "double" || move.t === "one" && move.r === 18 || g.order.length === 4) return settle(g, now);
  } else g.pass.push(i);
  const j = next(g, i);
  if (j === g.actor || g.pass.includes(j)) return settle(g, now);
  g.turn = j;
}
function publicGame(g, i) {
  const { hands, team, solo, ...pub } = g;
  const best = Math.max(...g.scores);
  return {
    ...pub,
    hand: hands[i],
    counts: hands.map((h) => h.length),
    top: g.scores.map((s) => best > 0 && s === best),
    scores: g.scores.map((s, j) => g.ended || i === j || g.order.includes(j) ? s : null)
  };
}

// rooms.mjs
var check = (v, m = "\u724C\u684C\u72B6\u6001\u5DF2\u6539\u53D8") => {
  if (!v) throw Error(m);
};
var find = (room, key) => room.seats.findIndex((p) => p?.key === key);
var ai = (i) => ({ bot: true, nick: ["\u5C0F\u6EE1", "\u963F\u677E", "\u79CB\u79BE", "\u8C46\u5B50"][i], ava: 12 + i, ready: true });
var offline = (p, now) => !p.bot && now - p.seen > 12e3;
var reset = (r) => {
  r.swap = null;
  for (const p of r.seats) if (p && !p.bot) p.ready = false;
};
function human(a, now) {
  check(typeof a.nick === "string" && /^[\u4e00-\u9fff0-9]{1,10}$/.test(a.nick) && Number.isInteger(a.ava) && a.ava >= 0 && a.ava < 12, "\u73A9\u5BB6\u8D44\u6599\u65E0\u6548");
  return { key: a.key, nick: a.nick, ava: a.ava, seen: now, ready: false, auto: false };
}
function create(code, a, now) {
  const s = shuffle(four())[0];
  const seats = four().map((i) => i === s ? human(a, now) : a.solo ? ai(i) : null);
  const r = { code, seats, phase: "room", round: 0, queue: [], swap: null, g: null, leader: -1, solo: !!a.solo };
  if (a.solo) begin(r, now);
  return r;
}
function message(last, msg, now) {
  check(Number.isInteger(msg) && msg >= 0 && msg < 23, "\u8BF7\u9009\u62E9\u8868\u60C5\u6216\u5FEB\u6377\u8BED");
  check(!last || now - last.at >= 1700, "\u7A0D\u7B49\u4E00\u4E0B\u518D\u53D1\u5427");
  return { at: now, msg };
}
function begin(r, now) {
  delete r.recap;
  r.round++;
  r.swap = null;
  r.phase = "sort";
  r.g = deal(r.leader < 0 ? shuffle(four())[0] : r.leader, now);
  r.seats.forEach((p, i) => {
    r.g.ready[i] = +!!p.bot;
    p.ready = !!p.bot;
    delete p.chat;
  });
}
function promote(r) {
  for (let j = 0; j < 4; j++) if (r.seats[j]?.left) r.seats[j] = ai(j);
  while (r.queue.length) {
    let s = r.seats.findIndex((p) => !p || p.bot);
    if (s < 0) break;
    r.seats[s] = r.queue.shift();
  }
  reset(r);
}
function advance(r, now) {
  const g = r.g;
  if (r.phase === "sort" && now >= g.start + 3e3 && r.seats.every((p, j) => p.bot || p.auto || p.left || offline(p, now) || g.ready[j])) {
    r.phase = "play";
    g.deadline = now + 6e4;
    g.again = now + 850;
  }
  if (r.phase === "play" && !g.ended) {
    const j = g.turn, p = r.seats[j];
    if ((p.bot || p.auto || p.left || offline(p, now)) && now >= g.again) {
      const m = bot(g);
      play(g, j, m?.cards || [], m?.t, now);
    } else if (now >= g.deadline) play(g, j, g.last ? [] : [g.hands[j].slice().sort(sort).at(-1)], null, now);
  }
  if (r.phase === "play" && g.ended) {
    r.recap = { seats: structuredClone(r.seats), pending: r.seats.filter((p) => !p.bot && !p.left).map((p) => p.key) };
    r.phase = "end";
    r.leader = g.order[0];
    r.g.ended.at = now;
    r.seats.forEach((p) => {
      p.auto = false;
      p.ready = !!p.bot;
    });
  }
  if (r.phase === "end" && now - g.ended.at > 3e4 && r.queue.length) {
    r.phase = "room";
    promote(r);
  }
  if (r.phase === "room") {
    for (let i = 0; i < 4; i++) if (r.seats[i] && !r.seats[i].bot && now - r.seats[i].seen > 9e4) {
      r.seats[i] = null;
      reset(r);
    }
  }
}
function apply(r, a, now) {
  let i = find(r, a.key), p = r.seats[i];
  const q = r.queue.findIndex((u) => u.key === a.key);
  r.queue = r.queue.filter((u, j) => j === q || now - u.seen < 3e4);
  if (i < 0) {
    const pending = r.queue.find((x) => x.key === a.key);
    if (pending) {
      pending.seen = now;
      if (a.op === "leave") {
        r.queue = r.queue.filter((x) => x !== pending);
        return;
      }
      advance(r, now);
      return;
    }
    check(a.op === "join", "\u4F60\u5DF2\u79BB\u5F00\u8BE5\u623F\u95F4");
    check(!r.solo, "\u7EC3\u4E60\u684C\u4E0D\u5F00\u653E\u52A0\u5165");
    const spots = shuffle(four().filter((j) => !r.seats[j] || r.seats[j].bot || r.seats[j].left));
    check(spots.length > r.queue.length, "\u623F\u95F4\u5DF2\u6EE1");
    p = human(a, now);
    const used = new Set([...r.seats, ...r.queue].filter(Boolean).map((x) => x.ava));
    while (used.has(p.ava)) p.ava = (p.ava + 1) % 12;
    if (r.phase !== "room") {
      r.queue.push(p);
      advance(r, now);
      return;
    }
    i = spots.find((j) => !r.seats[j]) ?? spots[0];
    r.seats[i] = p;
    reset(r);
    return;
  }
  if (now - p.seen > 3500 || a.op !== "sync") p.seen = now;
  if (p.left) {
    check(a.op === "join", "\u4F60\u5DF2\u79BB\u5F00\u8BE5\u623F\u95F4");
    p.left = false;
    p.auto = false;
  }
  if (r.swap && now > r.swap.until) r.swap = null;
  const g = r.g, t = a.to, room = r.phase === "room", valid = four().includes(t);
  if (a.op === "leave") {
    if (r.recap) r.recap.pending = r.recap.pending.filter((k) => k !== a.key);
    if (room || r.phase === "end") {
      r.seats[i] = null;
      r.phase = "room";
      promote(r);
    } else {
      p.left = true;
      p.auto = true;
    }
    return;
  }
  if (a.op === "sync" || a.op === "join") {
    advance(r, now);
    return;
  }
  if (a.op === "chat" && room) {
    p.chat = message(p.chat, a.msg, now);
  } else if (a.op === "again") {
    check(r.phase === "end" || room);
    if (r.recap) r.recap.pending = r.recap.pending.filter((k) => k !== a.key);
    if (!room) {
      r.phase = "room";
      promote(r);
    }
    p.ready = true;
  } else if (a.op === "ready") {
    check(room);
    p.ready = !p.ready;
  } else if (a.op === "fill") {
    check(room);
    r.seats = r.seats.map((p2, j) => p2 || ai(j));
    reset(r);
  } else if (a.op === "bot") {
    check(room && valid && (!r.seats[t] || r.seats[t].bot));
    r.seats[t] = r.seats[t] ? null : ai(t);
    reset(r);
  } else if (a.op === "swap") {
    check(room && valid && i !== t);
    if (!r.seats[t] || r.seats[t].bot) {
      const target = r.seats[t];
      r.seats[t] = p;
      r.seats[i] = target ? ai(i) : null;
      reset(r);
    } else r.swap = { from: i, to: t, until: now + 2e4 };
  } else if (a.op === "answer") {
    check(room && r.swap?.to === i);
    if (a.yes) {
      const j = r.swap.from;
      r.seats[i] = r.seats[j];
      r.seats[j] = p;
      reset(r);
    }
    r.swap = null;
  } else {
    check(g && a.id === g.id);
    if (a.op === "sorted") {
      check(r.phase === "sort" && now >= g.start + 2800);
      g.ready[i] = 1;
    } else if (a.op === "auto") {
      check(r.phase === "play");
      p.auto = !p.auto;
    } else if (a.op === "chat") {
      check(["sort", "play"].includes(r.phase));
      g.chat ??= {};
      g.chat[i] = message(g.chat[i], a.msg, now);
    } else if (a.op === "push") {
      check(r.phase === "play" && Array.isArray(a.batch) && a.batch.length <= 108);
      const index = new Map(g.pile.map((c) => [c.id, c]));
      for (const row of a.batch) {
        check(Array.isArray(row) && row.length === 3 && row.every(Number.isInteger));
        const [id, x, y] = row, c = index.get(id);
        if (!c || c.until > now && c.holder !== i) continue;
        c.x = Math.max(1, Math.min(x, 99));
        c.y = Math.max(4, Math.min(y, 96));
        c.holder = i;
        c.until = now + 320;
      }
    } else if (a.op === "move") {
      check(r.phase === "play");
      const k = g.pile.findIndex((c2) => c2.id === a.card);
      check(k >= 0 && Number.isFinite(a.x) && Number.isFinite(a.y));
      const c = g.pile[k];
      if (c.until > now && c.holder !== i) return;
      g.pile.splice(k, 1);
      g.pile.push({ ...c, x: Math.min(99, Math.max(1, a.x)), y: Math.min(95, Math.max(5, a.y)), holder: i, until: now + 400 });
    } else if (a.op === "play") {
      check(r.phase === "play" && a.step === g.step && !p.auto && now < g.deadline);
      play(g, i, a.cards, a.kind, now);
    } else throw Error("\u672A\u77E5\u64CD\u4F5C");
  }
  if (r.phase === "room" && r.seats.every((u) => u?.ready)) begin(r, now);
  advance(r, now);
}
function view(r, key, now) {
  const me = find(r, key);
  if (me < 0) return { code: r.code, phase: "queue", now };
  if (r.phase === "room" && r.recap?.pending.includes(key)) return view({ ...r, seats: r.recap.seats, phase: "end", swap: null }, key, now);
  return {
    code: r.code,
    me,
    phase: r.phase,
    round: r.round,
    solo: r.solo,
    now,
    swap: r.swap,
    seats: r.seats.map((p) => p ? { nick: p.nick, ava: p.ava, bot: p.bot, ready: p.ready, chat: r.phase === "room" ? p.chat : void 0, auto: p.auto || p.left || offline(p, now) } : null),
    g: r.phase !== "room" && r.g ? publicGame(r.g, me) : null
  };
}

// solo.mjs
var name = "h8.practice";
var live;
function practice(a) {
  const now = Date.now();
  try {
    let room;
    if (a.op === "create") room = create("solo", a, now);
    else {
      room = live || JSON.parse(localStorage.getItem(name));
      if (!room || now - room.updated > 18e5) return { error: "\u7EC3\u4E60\u5DF2\u8FC7\u671F" };
      if (a.op === "leave") {
        live = null;
        localStorage.removeItem(name);
        return { left: true };
      }
      apply(room, a, now);
    }
    const dirty = a.op !== "sync" || !live || live.updated + 5e3 < now || live.lastStep !== room.g.step || live.lastPhase !== room.phase;
    live = room;
    if (dirty) {
      room.updated = now;
      room.lastPhase = room.phase;
      room.lastStep = room.g.step;
      localStorage.setItem(name, JSON.stringify(room));
    }
    return structuredClone(view(room, a.key, now));
  } catch (e) {
    return { error: e.message };
  }
}
export {
  practice
};
