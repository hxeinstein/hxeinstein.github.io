/* PC 미리보기용 가짜 서버. 실제 배포(Apps Script)에서는 쓰이지 않는다.
 * 편지·명단(SANTA)과 실시간 광장(LIVE)을 이 브라우저의 localStorage에 둔다.
 * 같은 PC에서 탭을 여러 개 열면 서로 다른 학생처럼 같이 놀 수 있다. */
window.MOCK = (function () {
  var KEY = 'santa-mock-db', TKEY = 'santa-mock-time', LKEY = 'santa-mock-live:';
  function seed() {
    var db = { settings: { adminPw: '0000', openAt: '2026-12-25T00:00:00+09:00', liveKey: 'mocklivekey000000000' }, classes: [{ id: '1-3', fight: true, pw: '눈사람' }], students: [], letters: [], _dirty: {} };
    var nicks = ['반짝이는 루돌프', '포근한 눈사람', '졸린 진저쿠키', '수줍은 순록', '따끈한 코코아', '신난 펭귄'];
    for (var i = 1; i <= 8; i++) db.students.push({ classId: '1-3', no: i, code: String(1000 + i), nick: nicks[i - 1] || '', kind: i <= 6 ? SANTA.KINDS[i % 8] : '', santaFor: (i % 8) + 1, pin: i <= 6 ? String(1000 + i) : '' });
    return db;
  }
  function load() { try { var s = localStorage.getItem(KEY); if (s) return JSON.parse(s); } catch (e) {} var db = seed(); save(db); return db; }
  function save(db) { db._dirty = {}; localStorage.setItem(KEY, JSON.stringify(db)); }
  function now() { return localStorage.getItem(TKEY) === 'after' ? new Date('2026-12-25T09:00:00+09:00') : new Date(); }
  var live = {
    get: function (k) { var v = localStorage.getItem(LKEY + k); if (!v) return null; var o = JSON.parse(v); return o.e > Date.now() ? o.v : null; },
    getAll: function (keys) { var r = {}; keys.forEach(function (k) { var v = live.get(k); if (v != null) r[k] = v; }); return r; },
    put: function (k, v, sec) { localStorage.setItem(LKEY + k, JSON.stringify({ v: v, e: Date.now() + sec * 1000 })); },
    propGet: function (k) { return localStorage.getItem(LKEY + 'prop:' + k); },
    propSet: function (k, v) { localStorage.setItem(LKEY + 'prop:' + k, v); },
    lock: function (fn) { fn(); }
  };

  // 미리보기 도구 막대 (선생님 화면·학생 화면 공통)
  addEventListener('DOMContentLoaded', function () {
    if ((window.SANTA_CFG || {}).demo) return;
    var bar = document.createElement('div');
    bar.style.cssText = 'position:fixed;left:8px;bottom:8px;z-index:200;background:#fff;border-radius:10px;padding:6px 8px;box-shadow:0 6px 18px rgba(0,0,0,.35);font:12px "Malgun Gothic",sans-serif';
    var after = localStorage.getItem(TKEY) === 'after';
    bar.innerHTML = '<b>🔧 PC 미리보기</b> 반 암호 눈사람 · 1~6번 비밀번호 100번호(1001…) · 선생님 0000 ' +
      '<button data-t="now" style="font-size:11px">' + (after ? '' : '✔') + '지금</button><button data-t="after" style="font-size:11px">' + (after ? '✔' : '') + '25일</button><button data-t="reset" style="font-size:11px">처음으로</button>';
    bar.addEventListener('click', function (e) {
      var b = e.target.closest('[data-t]'); if (!b) return;
      if (b.dataset.t === 'reset') { Object.keys(localStorage).forEach(function (k) { if (k.indexOf('santa') === 0) localStorage.removeItem(k); }); }
      else localStorage.setItem(TKEY, b.dataset.t);
      location.reload();
    });
    document.body.appendChild(bar);
  });

  return {
    api: function (action, args) {
      var db = load();
      var res = SANTA.run(db, action, args, now());
      if (action === 'adminData') res.url = location.href.split('?')[0];
      if (SANTA.isWrite(action)) { save(db); live.put('v', String(Date.now()), 21600); }
      return res;
    },
    sync: function (args) { return LIVE.sync(live, SANTA.roster(load()), args, now().getTime()); }
  };
})();
