/**
 * 쉿, 비밀의 산타 — 실시간 광장 (위치·눈싸움·눈사람)
 * 시트를 건드리지 않고 빠른 저장소(캐시)만 쓴다. 2~3초마다 학생 화면이 sync 를 부른다.
 * store = { get(k), getAll([k]) → {k:v}, put(k, v, 초), propGet(k), propSet(k, v), lock(fn) }
 *   Apps Script: CacheService + PropertiesService + LockService (Code.js)
 *   PC 미리보기: localStorage (web/mock.js)
 * 눈싸움 맞기·기절은 맞은 학생 화면이 스스로 계산한다(서버는 "누가 누구에게 던졌다"만 전달).
 * 선생님(산타)은 번호 0번으로 들어온다. 선생님 눈덩이는 눈사람에 5번으로 친다.
 */
var LIVE = (function () {
  var POS_TTL = 40, EV_TTL = 30, EV_KEEP = 9000;   // 위치는 40초, 던지기 기록은 9초 동안 보관
  var SM_TOTAL = 60, SM_MAX = 12, SM_NEAR = 170, SM_GAP = 230;

  function parse(s, d) { try { return s ? JSON.parse(s) : d; } catch (e) { return d; } }

  function snowmen(store, cls) {
    var c = store.get('sm_' + cls);
    if (c) return parse(c, []);
    var p = parse(store.propGet('sm_' + cls), []);
    store.put('sm_' + cls, JSON.stringify(p), 21600);
    return p;
  }

  // 눈 쌓기: 가까운 짓다 만 눈사람에 보태거나 새 자리를 만든다. 완성한 학생이 꾸밈을 고른다.
  function applyStacks(store, cls, no, stacks, deco) {
    var res = [];
    store.lock(function () {
      var sm = parse(store.propGet('sm_' + cls), []);
      (stacks || []).slice(0, 5).forEach(function (st) {
        var x = Number(st.x);
        if (!isFinite(x)) return;
        var best = null;
        sm.forEach(function (s) { if (s.n < SM_TOTAL && Math.abs(s.x - x) < SM_NEAR && (!best || Math.abs(s.x - x) < Math.abs(best.x - x))) best = s; });
        if (!best) {
          if (sm.length >= SM_MAX) { res.push({ ok: false, msg: '광장에 눈사람이 가득 찼어요' }); return; }
          if (sm.some(function (s) { return Math.abs(s.x - x) < SM_GAP; })) { res.push({ ok: false, msg: '옆 눈사람과 너무 가까워요' }); return; }
          best = { id: Math.random().toString(36).slice(2, 8), x: Math.round(x), n: 0, m: [], deco: null, by: 0 };
          sm.push(best);
        }
        best.n = Math.min(SM_TOTAL, best.n + (no === 0 ? 5 : 1)); // 선생님(산타)은 5배
        if (best.m.indexOf(no) < 0) best.m.push(no);
        var r = { ok: true, id: best.id, n: best.n };
        if (best.n >= SM_TOTAL) { best.by = no; r.done = true; r.makers = best.m.length; }
        res.push(r);
      });
      if (deco && deco.id) sm.forEach(function (s) { if (s.id === deco.id && s.by === no && !s.picked) { s.deco = deco.deco; s.picked = true; } });
      var str = JSON.stringify(sm);
      store.propSet('sm_' + cls, str);
      store.put('sm_' + cls, str, 21600);
    });
    return res;
  }

  function sync(store, roster, a, nowMs) {
    var w = roster.who[String(a.code || '').trim()];
    if (!w && a.tpw && roster.admin && String(a.tpw) === roster.admin && roster.fight[a.cls] !== undefined) w = [a.cls, 0]; // 선생님(산타)
    if (!w) throw new Error('다시 들어와 주세요.');
    var cls = w[0], no = w[1];
    store.put('p_' + cls + '_' + no, JSON.stringify({ s: a.s || {}, t: nowMs }), POS_TTL);
    if (a.ev && a.ev.length) {
      var k = 'e_' + cls + '_' + no;
      var list = parse(store.get(k), []).filter(function (e) { return nowMs - e.t < EV_KEEP; });
      a.ev.slice(0, 10).forEach(function (e) { list.push({ id: String(e.id || '').slice(0, 12), k: String(e.k || '').slice(0, 6), to: Number(e.to) || 0, t: nowMs }); });
      store.put(k, JSON.stringify(list.slice(-20)), EV_TTL);
    }
    var res = (a.st && a.st.length) || a.deco ? applyStacks(store, cls, no, a.st, a.deco) : [];
    var nos = (roster.classes[cls] || []).concat([0]), keys = [];
    nos.forEach(function (n) { if (n !== no) keys.push('p_' + cls + '_' + n, 'e_' + cls + '_' + n); });
    var got = keys.length ? store.getAll(keys) : {}, pos = {}, ev = {};
    nos.forEach(function (n) {
      if (n === no) return;
      var p = parse(got['p_' + cls + '_' + n], null);
      if (p && nowMs - p.t < POS_TTL * 1000) pos[n] = { s: p.s, age: nowMs - p.t };
      var e = parse(got['e_' + cls + '_' + n], null);
      if (e) { e = e.filter(function (x) { return nowMs - x.t < EV_KEEP; }); if (e.length) ev[n] = e; }
    });
    return {
      t: nowMs, pos: pos, ev: ev, res: res, v: store.get('v') || '0', fight: roster.fight[cls] !== false,
      sm: snowmen(store, cls).map(function (s) { return { id: s.id, x: s.x, n: s.n, deco: s.deco, by: s.by, picked: !!s.picked, makers: s.m.length }; })
    };
  }

  return { sync: sync, SM_TOTAL: SM_TOTAL };
})();
if (typeof module !== 'undefined') module.exports = LIVE;
