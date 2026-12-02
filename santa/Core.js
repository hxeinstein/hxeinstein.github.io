/**
 * 쉿, 비밀의 산타 — 공통 로직 (광장 버전)
 * Apps Script 서버(Code.js)와 PC 미리보기(web/mock.js)가 같이 쓴다.
 * db = {
 *   settings: { adminPw, openAt, boardUrl },   boardUrl: 칠판에 크게 보여 줄 주소(짧은 주소 등, 선생님이 자유롭게)
 *   classes:  [ { id, fight, skip, pw } ], fight: 눈싸움 켬(true)/끔(false), skip: 결번(전출·제적) 번호들 [3, 15], pw: 반 암호(칠판에 적는 것)
 *   students: [ { classId, no, code, nick, kind, santaFor, pin } ],  code: 기기에 저장되는 접속키(학생은 모름), pin: 학생이 처음 정하는 비밀번호 4자리
 *   letters:  [ { id, key, classId, from, to, text, orn, x, y, status, memo, updatedAt } ],
 *   _dirty:   { settings, classes, students, letters: { classId: true } }
 * }
 * 실명은 어디에도 저장하지 않는다. 번호와 닉네임만 쓴다.
 * 트리에 걸린 오너먼트에는 보낸 사람·받는 사람을 싣지 않는다(무작위 key만). 받는 사람은 25일에 자기 것만 안다.
 */
var SANTA = (function () {
  var ADJ = ['반짝이는', '포근한', '졸린', '수줍은', '따끈한', '신난', '용감한', '꼬마', '행복한', '씩씩한',
    '달콤한', '몽글몽글', '노래하는', '춤추는', '말랑한', '반가운', '엉뚱한', '다정한', '뽀송한', '깜찍한',
    '하얀', '빨간코', '설레는', '느긋한', '방울방울', '보들보들', '콧노래', '눈부신', '꿈꾸는', '두근두근'];
  var NOUN = ['루돌프', '눈사람', '진저쿠키', '순록', '코코아', '산타', '요정', '썰매', '눈송이', '종소리',
    '양말', '트리', '별', '선물상자', '캔디케인', '장갑', '목도리', '펭귄', '북극곰', '호두까기',
    '촛불', '리스', '호빵', '군고구마', '붕어빵', '벙어리장갑', '눈썰매', '오너먼트', '케이크', '마시멜로'];
  var PW_WORDS = ['눈사람', '루돌프', '썰매', '눈송이', '종소리', '트리', '선물', '양말', '쿠키', '코코아', '별빛', '장갑', '목도리', '캐롤', '호빵'];
  var TEACHER = { no: 0, nick: '산타 선생님', kind: 'santa' };
  var KINDS = ['snowman', 'reindeer', 'penguin', 'gingerbread', 'polarbear', 'elf', 'bunny', 'fox'];
  var ORNS = ['ball', 'bell', 'star', 'cane', 'cookie', 'sock'];
  var MIN_LEN = 10, MAX_LEN = 600;
  var HOLD = '보류', OK = '정상', EDITED = '수정됨';

  function fail(msg) { throw new Error(msg); }
  function dirty(db, key, classId) {
    db._dirty = db._dirty || {};
    if (key === 'letters') { db._dirty.letters = db._dirty.letters || {}; db._dirty.letters[classId] = true; }
    else db._dirty[key] = true;
  }
  function byNo(a, b) { return a.no - b.no; }
  function skipOf(db, classId) { var c = findClass(db, classId); return (c && c.skip) || []; }
  function isSkipped(db, s) { return skipOf(db, s.classId).indexOf(s.no) >= 0; }
  // 결번(전출·제적) 학생은 반 명단에서 아예 뺀다
  function classStudents(db, classId) { var sk = skipOf(db, classId); return db.students.filter(function (s) { return s.classId === classId && sk.indexOf(s.no) < 0; }).sort(byNo); }
  function parseSkip(v) {
    var arr = Array.isArray(v) ? v : String(v || '').split(/[^0-9]+/);
    var out = []; arr.forEach(function (x) { var n = Number(x); if (n >= 1 && n <= 99 && out.indexOf(n) < 0) out.push(n); });
    return out.sort(function (a, b) { return a - b; });
  }
  function classLetters(db, classId) { return db.letters.filter(function (l) { return l.classId === classId; }); }
  function findClass(db, id) { for (var i = 0; i < db.classes.length; i++) if (db.classes[i].id === id) return db.classes[i]; return null; }
  function findStudent(db, classId, no) {
    for (var i = 0; i < db.students.length; i++) { var s = db.students[i]; if (s.classId === classId && s.no === no) return s; }
    return null;
  }
  function requireStudent(db, code) {
    code = String(code || '').trim();
    for (var i = 0; i < db.students.length; i++) if (String(db.students[i].code) === code) {
      if (isSkipped(db, db.students[i])) fail('지금은 쓸 수 없는 번호예요. 선생님께 여쭤봐 주세요.');
      return db.students[i];
    }
    fail('다시 들어와 주세요. (반 암호부터 넣어요)');
  }
  function requireReady(db, code) {
    var s = requireStudent(db, code);
    if (!s.nick || !s.kind) fail('먼저 닉네임과 캐릭터를 정해 주세요.');
    return s;
  }
  function requireAdmin(db, pw) {
    if (!db.settings.adminPw || String(pw || '').trim() !== String(db.settings.adminPw)) fail('선생님 비밀번호가 맞지 않아요.');
  }
  function isOpen(db, now) { var t = new Date(db.settings.openAt).getTime(); return !isNaN(t) && now.getTime() >= t; }
  function validNick(nick) { var p = String(nick || '').split(' '); return p.length === 2 && ADJ.indexOf(p[0]) >= 0 && NOUN.indexOf(p[1]) >= 0; }
  function takenNicks(db, classId) {
    return db.students.filter(function (s) { return s.nick && s.classId === classId; }).map(function (s) { return s.nick; });
  }
  function wroteSanta(db, s) {
    return !!(s.santaFor && db.letters.some(function (l) { return l.classId === s.classId && l.from === s.no && l.to === s.santaFor; }));
  }
  function randKey(db) {
    var used = {}; db.letters.forEach(function (l) { used[l.key] = 1; });
    for (var t = 0; t < 1000; t++) { var k = Math.random().toString(36).slice(2, 8); if (k.length === 6 && !used[k]) return k; }
    return String(Date.now());
  }
  // 접속키: 기기에만 저장되는 긴 무작위 글자 (학생이 외울 필요 없음)
  function newCode(db) {
    var used = {};
    db.students.forEach(function (s) { used[String(s.code)] = true; });
    for (var tries = 0; tries < 1000; tries++) {
      var c = 'k' + Math.random().toString(36).slice(2, 8) + Math.random().toString(36).slice(2, 8);
      if (c.length >= 11 && !used[c]) return c;
    }
    fail('접속키를 더 만들 수 없어요.');
  }
  function normPw(v) { return String(v || '').replace(/\s+/g, ''); }
  function classByPw(db, pw) {
    pw = normPw(pw);
    if (!pw) fail('반 암호를 넣어 주세요.');
    for (var i = 0; i < db.classes.length; i++) if (db.classes[i].pw && normPw(db.classes[i].pw) === pw) return db.classes[i];
    fail('반 암호가 맞지 않아요. 칠판을 다시 봐 주세요.');
  }
  function newClassPw(db) {
    var used = {}; db.classes.forEach(function (c) { if (c.pw) used[normPw(c.pw)] = 1; });
    for (var t = 0; t < 2000; t++) {
      var p = PW_WORDS[Math.floor(Math.random() * PW_WORDS.length)] + (10 + Math.floor(Math.random() * 90));
      if (!used[p]) return p;
    }
    return '반' + Date.now() % 100000;
  }
  // 실시간(파이어베이스) 방 이름에 쓰는 이 시트만의 긴 열쇠
  function ensureLiveKey(db) {
    if (db.settings.liveKey) return;
    var k = ''; while (k.length < 20) k += Math.random().toString(36).slice(2);
    db.settings.liveKey = k.slice(0, 20); dirty(db, 'settings');
  }
  function liveOf(db, classId) {
    if (!db.settings.liveKey) return null;
    return { room: db.settings.liveKey + '_' + String(classId).replace(/[.#$\[\]\/]/g, '_'), cfg: db.settings.liveCfg || '' };
  }
  function ensureClassPw(db) { db.classes.forEach(function (c) { if (!c.pw) { c.pw = newClassPw(db); dirty(db, 'classes'); } }); }
  function num(v, lo, hi) { v = Number(v); return isFinite(v) ? Math.max(lo, Math.min(hi, Math.round(v))) : null; }

  // ---------- 학생 ----------
  // 1) 칠판의 반 암호 → 번호판 (누가 이미 비밀번호를 정했는지만 보여 준다)
  function classEnter(db, a) {
    var c = classByPw(db, a.classPw);
    return { classId: c.id, nos: classStudents(db, c.id).map(function (s) { return { no: s.no, set: !!s.pin }; }) };
  }
  // 2) 번호 + 비밀번호 4자리 → 접속키. 처음이면 그 비밀번호로 정하고 접속키를 새로 바꾼다(다른 기기는 다시 들어와야 함).
  function pinLogin(db, a) {
    var c = classByPw(db, a.classPw);
    var s = findStudent(db, c.id, Number(a.no));
    if (!s || isSkipped(db, s)) fail('그 번호는 고를 수 없어요.');
    var pin = String(a.pin || '').trim();
    if (!/^[0-9]{4}$/.test(pin)) fail('비밀번호는 숫자 4자리예요.');
    if (!s.pin) {
      s.pin = pin; s.code = newCode(db); dirty(db, 'students');
      return { code: s.code, first: true };
    }
    if (String(s.pin) !== pin) fail('비밀번호가 맞지 않아요. 잊었으면 선생님께 말해 주세요.');
    return { code: s.code, first: false };
  }
  function login(db, a) {
    var s = requireStudent(db, a.code);
    var ready = !!(s.nick && s.kind);
    return { classId: s.classId, no: s.no, nick: s.nick || '', kind: s.kind || '', ready: ready,
      words: s.nick ? null : { adj: ADJ, noun: NOUN }, taken: s.nick ? null : takenNicks(db, s.classId), kinds: KINDS };
  }

  // 닉네임과 캐릭터를 함께 정한다. 닉네임은 한 번 정하면 못 바꾸지만, 캐릭터는 다시 고를 수 있다.
  function claimNickname(db, a) {
    var s = requireStudent(db, a.code);
    var kind = KINDS.indexOf(a.kind) >= 0 ? a.kind : fail('캐릭터를 골라 주세요.');
    if (!s.nick) {
      var nick = String(a.nick || '').trim();
      if (!validNick(nick)) fail('↻ 버튼으로 나온 닉네임만 고를 수 있어요.');
      if (takenNicks(db, s.classId).indexOf(nick) >= 0) fail('앗, 이미 다른 친구가 고른 닉네임이에요! ↻ 다시 골라 주세요.');
      s.nick = nick;
    }
    s.kind = kind;
    dirty(db, 'students');
    return { nick: s.nick, kind: s.kind };
  }

  // 광장에 필요한 모든 것
  function plaza(db, a, now) {
    var me = requireReady(db, a.code);
    return buildPlaza(db, me.classId, me, now);
  }
  // 선생님(산타)이 광장에 들어갈 때: 편지는 못 쓰고, 눈 놀이는 처음부터 된다
  function adminPlaza(db, a, now) {
    requireAdmin(db, a.pw);
    var c = findClass(db, a.classId) || fail('반을 찾지 못했어요.');
    return buildPlaza(db, c.id, null, now);
  }
  function buildPlaza(db, classId, me, now) {
    var cls = findClass(db, classId) || { fight: true };
    var students = classStudents(db, classId), letters = classLetters(db, classId);
    var open = isOpen(db, now), myNo = me ? me.no : -1;
    var target = me && me.santaFor ? findStudent(db, classId, me.santaFor) : null;
    var withSanta = students.filter(function (s) { return s.santaFor; });
    return {
      classId: classId, open: open, openAt: db.settings.openAt, now: now.toISOString(), fight: cls.fight !== false, teacher: !me, live: liveOf(db, classId),
      me: me ? { no: me.no, nick: me.nick, kind: me.kind, santaDone: wroteSanta(db, me) } : { no: TEACHER.no, nick: TEACHER.nick, kind: TEACHER.kind, santaDone: true },
      santaFor: target ? { no: target.no, nick: target.nick || '', kind: target.kind || '' } : null,
      santaTotal: withSanta.length,
      santaDoneCount: withSanta.filter(function (s) { return wroteSanta(db, s); }).length,
      // 친구 목록: 번호·닉네임·캐릭터·산타 편지 다 썼는지(눈 놀이 열림)
      students: students.map(function (s) {
        return { no: s.no, nick: s.nick || '', kind: s.kind || '', santaDone: wroteSanta(db, s) };
      }),
      // 트리에 걸린 오너먼트. 누가 누구에게 썼는지는 싣지 않는다. 25일부터 나에게 온 것만 forMe 표시.
      ornaments: letters.filter(function (l) { return l.x != null && l.x !== ''; }).map(function (l) {
        var o = { key: l.key, x: Number(l.x), y: Number(l.y), orn: l.orn || 'ball', mine: l.from === myNo };
        if (open && l.to === myNo && l.status !== HOLD) o.forMe = true;
        return o;
      }),
      // 내가 쓴 편지 (고치기·아직 안 건 것 이어 걸기·선생님 부탁 보기)
      myLetters: letters.filter(function (l) { return l.from === myNo; }).map(function (l) {
        var to = findStudent(db, classId, l.to);
        return { to: l.to, toNick: to ? to.nick : '', text: l.text, orn: l.orn || 'ball', hung: l.x != null && l.x !== '',
          status: l.status, memo: l.status === HOLD ? l.memo : '', santa: l.to === me.santaFor };
      })
    };
  }

  function saveLetter(db, a, now) {
    var me = requireReady(db, a.code);
    if (isOpen(db, now)) fail('편지가 이미 열렸어요. 이제는 쓰거나 고칠 수 없어요.');
    var to = Number(a.to);
    if (to === me.no) fail('나에게는 편지를 쓸 수 없어요.');
    var target = findStudent(db, me.classId, to);
    if (!target) fail('그 번호의 친구가 없어요.');
    var text = String(a.text || '').replace(/\r\n/g, '\n').trim();
    if (text.length < MIN_LEN) fail('편지를 ' + MIN_LEN + '자 이상 써 주세요.');
    if (text.length > MAX_LEN) fail('편지는 ' + MAX_LEN + '자까지 쓸 수 있어요.');
    var orn = ORNS.indexOf(a.orn) >= 0 ? a.orn : ORNS[0];
    var id = me.classId + '_' + me.no + '_' + to, letter = null;
    for (var i = 0; i < db.letters.length; i++) if (db.letters[i].id === id) letter = db.letters[i];
    if (letter) {
      letter.text = text; letter.orn = orn;
      if (letter.status === HOLD) letter.status = EDITED;
      letter.updatedAt = now.toISOString();
    } else {
      letter = { id: id, key: randKey(db), classId: me.classId, from: me.no, to: to, text: text, orn: orn, x: null, y: null,
        status: OK, memo: '', updatedAt: now.toISOString() };
      db.letters.push(letter);
    }
    dirty(db, 'letters', me.classId);
    return { ok: true, to: to, hung: letter.x != null && letter.x !== '', santaDone: wroteSanta(db, me) };
  }

  // 들고 있던 편지 오너먼트를 트리에 건다 (자리만 저장)
  function hangLetter(db, a, now) {
    var me = requireReady(db, a.code);
    if (isOpen(db, now)) fail('편지가 이미 열렸어요.');
    var id = me.classId + '_' + me.no + '_' + Number(a.to), letter = null;
    for (var i = 0; i < db.letters.length; i++) if (db.letters[i].id === id) letter = db.letters[i];
    if (!letter) fail('먼저 편지를 써 주세요.');
    var x = num(a.x, 0, 5000), y = num(a.y, 0, 4000);
    if (x == null || y == null) fail('달 자리가 이상해요.');
    letter.x = x; letter.y = y;
    if (!letter.key) letter.key = randKey(db);
    dirty(db, 'letters', me.classId);
    return { ok: true, key: letter.key, santaDone: wroteSanta(db, me) };
  }

  function inbox(db, a, now) {
    var me = requireReady(db, a.code);
    var mine = classLetters(db, me.classId).filter(function (l) { return l.to === me.no && l.status !== HOLD; });
    if (!isOpen(db, now)) return { open: false, openAt: db.settings.openAt };
    return { open: true, letters: mine.map(function (l) {
      var from = findStudent(db, me.classId, l.from);
      var isSanta = !!(from && from.santaFor === me.no); // 배정된 산타의 편지는 보낸 사람을 숨긴다
      var out = { key: l.key || '', text: l.text, orn: l.orn || 'ball', isSanta: isSanta, hung: l.x != null && l.x !== '' };
      if (!isSanta && from) { out.fromNo = from.no; out.fromNick = from.nick || ''; out.fromKind = from.kind || ''; }
      return out;
    }) };
  }

  // ---------- 선생님 ----------
  function adminData(db, a, now) {
    requireAdmin(db, a.pw);
    ensureClassPw(db); // 예전에 만든 반에도 반 암호를 붙인다
    ensureLiveKey(db);
    var lc = null; try { lc = db.settings.liveCfg ? JSON.parse(db.settings.liveCfg) : null; } catch (e) {}
    return { openAt: db.settings.openAt, boardUrl: db.settings.boardUrl || '', liveProject: lc ? lc.projectId : '', open: isOpen(db, now), now: now.toISOString(), classes: db.classes.map(function (c) {
      var students = classStudents(db, c.id), letters = classLetters(db, c.id);
      return { id: c.id, fight: c.fight !== false, skip: c.skip || [], pw: c.pw || '',
        students: students.map(function (s) {
          return { no: s.no, pinSet: !!s.pin, nick: s.nick || '', kind: s.kind || '', santaFor: s.santaFor || null,
            wroteSanta: wroteSanta(db, s), received: letters.filter(function (l) { return l.to === s.no; }).length,
            sent: letters.filter(function (l) { return l.from === s.no; }).length };
        }),
        letters: letters.map(function (l) {
          var f = findStudent(db, c.id, l.from), t = findStudent(db, c.id, l.to);
          return { id: l.id, from: l.from, fromNick: f ? f.nick : '', to: l.to, toNick: t ? t.nick : '',
            isSanta: !!(f && f.santaFor === l.to), text: l.text, orn: l.orn || 'ball', hung: l.x != null && l.x !== '',
            status: l.status, memo: l.memo, updatedAt: l.updatedAt };
        }).sort(function (x, y) { return x.to - y.to || x.from - y.from; })
      };
    }) };
  }

  function addClass(db, a) {
    requireAdmin(db, a.pw);
    var id = String(a.classId || '').trim();
    if (!/^[0-9A-Za-z가-힣\-]{1,10}$/.test(id)) fail('반 이름은 1-3처럼 10자 안으로 써 주세요.');
    var count = Number(a.count);
    if (!(count >= 2 && count <= 40)) fail('학생 수는 2~40명으로 넣어 주세요.');
    if (!findClass(db, id)) { db.classes.push({ id: id, fight: true, pw: newClassPw(db) }); dirty(db, 'classes'); dirty(db, 'letters', id); }
    var added = 0;
    for (var no = 1; no <= count; no++) {
      if (!findStudent(db, id, no)) { db.students.push({ classId: id, no: no, code: newCode(db), nick: '', kind: '', santaFor: null, pin: '' }); added++; }
    }
    if (added) dirty(db, 'students');
    return { added: added };
  }

  function assignSanta(db, a) {
    requireAdmin(db, a.pw);
    var c = findClass(db, a.classId) || fail('반을 찾지 못했어요.');
    if (a.skip != null) {
      var all = db.students.filter(function (s) { return s.classId === c.id; }).map(function (s) { return s.no; });
      var sk = parseSkip(a.skip), bad = sk.filter(function (n) { return all.indexOf(n) < 0; });
      if (bad.length) fail(bad.join(', ') + '번은 이 반에 없는 번호예요.');
      c.skip = sk; dirty(db, 'classes');
      db.students.forEach(function (s) { if (s.classId === c.id && sk.indexOf(s.no) >= 0) s.santaFor = null; });
    }
    var list = classStudents(db, a.classId);
    if (list.length < 2) fail('결번을 빼고 학생이 2명 이상이어야 배정할 수 있어요.');
    var started = list.some(function (s) { return wroteSanta(db, s); });
    if (started && !a.force) fail('벌써 산타 편지를 쓴 학생이 있어요. 다시 섞지 말고 두 학생 짝 바꾸기를 써 주세요.');
    // 섞은 뒤 한 줄로 이어 붙이면 모두 정확히 1명에게 쓰고 1명에게 받으며, 자기 자신은 안 뽑힌다.
    var order = list.slice();
    for (var i = order.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = order[i]; order[i] = order[j]; order[j] = t; }
    for (var k = 0; k < order.length; k++) order[k].santaFor = order[(k + 1) % order.length].no;
    dirty(db, 'students');
    return { ok: true };
  }

  // 두 학생이 맡은 친구를 서로 바꾼다 (전학·결석 등). 둘 다 아직 산타 편지를 안 썼을 때만.
  function swapSanta(db, a) {
    requireAdmin(db, a.pw);
    var x = findStudent(db, a.classId, Number(a.a)), y = findStudent(db, a.classId, Number(a.b));
    if (!x || !y || x === y) fail('바꿀 두 학생을 골라 주세요.');
    if (!x.santaFor || !y.santaFor) fail('먼저 산타 배정을 해 주세요.');
    if (x.santaFor === y.no || y.santaFor === x.no) fail('이 두 학생은 바꾸면 자기 자신을 맡게 돼요. 다른 학생과 바꿔 주세요.');
    if (wroteSanta(db, x) || wroteSanta(db, y)) fail('이미 산타 편지를 쓴 학생은 짝을 바꿀 수 없어요.');
    var t = x.santaFor; x.santaFor = y.santaFor; y.santaFor = t;
    dirty(db, 'students');
    return { ok: true, a: { no: x.no, santaFor: x.santaFor }, b: { no: y.no, santaFor: y.santaFor } };
  }

  function setLetterStatus(db, a) {
    requireAdmin(db, a.pw);
    var status = [OK, HOLD].indexOf(a.status) >= 0 ? a.status : fail('상태 값이 이상해요.');
    for (var i = 0; i < db.letters.length; i++) {
      var l = db.letters[i];
      if (l.id === a.id) {
        l.status = status; l.memo = status === HOLD ? String(a.memo || '').slice(0, 100) : '';
        dirty(db, 'letters', l.classId); return { ok: true };
      }
    }
    fail('편지를 찾지 못했어요.');
  }

  function resetNickname(db, a) {
    requireAdmin(db, a.pw);
    var s = findStudent(db, a.classId, Number(a.no));
    if (!s) fail('학생을 찾지 못했어요.');
    s.nick = ''; dirty(db, 'students');
    return { ok: true };
  }

  // 개인 비밀번호 초기화: 학생이 다시 정한다. 접속키도 바꿔서 그 번호로 들어와 있던 기기는 나가게 된다.
  function resetPin(db, a) {
    requireAdmin(db, a.pw);
    var s = findStudent(db, a.classId, Number(a.no));
    if (!s) fail('학생을 찾지 못했어요.');
    s.pin = ''; s.code = newCode(db); dirty(db, 'students');
    return { ok: true };
  }
  function setClassPw(db, a) {
    requireAdmin(db, a.pw);
    var c = findClass(db, a.classId) || fail('반을 찾지 못했어요.');
    var p = normPw(a.classPw);
    if (!/^[0-9A-Za-z가-힣]{2,12}$/.test(p)) fail('반 암호는 띄어쓰기 없이 2~12자로 써 주세요.');
    if (db.classes.some(function (x) { return x !== c && normPw(x.pw) === p; })) fail('다른 반과 같은 암호예요. 다르게 정해 주세요.');
    c.pw = p; dirty(db, 'classes');
    return { ok: true, pw: p };
  }

  // 처음 설치: 선생님 비밀번호가 아직 없으면 선생님 화면에서 직접 정한다 (setup 실행 없음)
  function teacherStatus(db) { return { needPw: !db.settings.adminPw }; }
  function initAdmin(db, a) {
    if (db.settings.adminPw) fail('이미 선생님 비밀번호가 있어요. 잊었으면 시트 [설정] 탭에서 볼 수 있어요.');
    var pw = String(a.newPw || '').trim();
    if (!/^\S{4,20}$/.test(pw)) fail('비밀번호는 띄어쓰기 없이 4~20글자로 정해 주세요.');
    db.settings.adminPw = pw;
    if (!db.settings.openAt) db.settings.openAt = '2026-12-25T00:00:00+09:00';
    ensureLiveKey(db);
    dirty(db, 'settings'); dirty(db, 'classes'); dirty(db, 'students'); // 시트 탭들을 만든다
    return { ok: true };
  }

  // 선생님 자기 파이어베이스 (선택). 비우면 공용을 쓴다.
  function setLiveCfg(db, a) {
    requireAdmin(db, a.pw);
    var v = String(a.cfg || '').trim(), out = '';
    if (v) {
      var o; try { o = JSON.parse(v); } catch (e) { fail('설정을 읽지 못했어요. firebaseConfig 부분을 통째로 붙여 넣어 주세요.'); }
      if (!/^https:\/\/[a-z0-9-]+(\.[a-z0-9-]+)*\.(firebaseio\.com|firebasedatabase\.app)\/?$/.test(String(o.databaseURL || ''))) fail('databaseURL 이 없어요. Realtime Database 를 먼저 만들어 주세요.');
      if (!o.apiKey || !o.projectId) fail('apiKey·projectId 가 없어요. firebaseConfig 를 통째로 붙여 넣어 주세요.');
      var c = {}; ['apiKey', 'authDomain', 'databaseURL', 'projectId', 'appId'].forEach(function (k) { if (o[k]) c[k] = String(o[k]).slice(0, 200); });
      out = JSON.stringify(c);
    }
    db.settings.liveCfg = out; dirty(db, 'settings');
    return { ok: true };
  }

  function setBoardUrl(db, a) {
    requireAdmin(db, a.pw);
    var v = String(a.boardUrl || '').trim().slice(0, 120);
    db.settings.boardUrl = v; dirty(db, 'settings');
    return { ok: true, boardUrl: v };
  }

  function setOpenAt(db, a) {
    requireAdmin(db, a.pw);
    var v = String(a.openAt || '');
    if (isNaN(new Date(v).getTime())) fail('날짜 형식이 이상해요.');
    db.settings.openAt = v; dirty(db, 'settings');
    return { ok: true };
  }

  function setFight(db, a) {
    requireAdmin(db, a.pw);
    var c = findClass(db, a.classId) || fail('반을 찾지 못했어요.');
    c.fight = !!a.on; dirty(db, 'classes');
    return { ok: true, fight: c.fight };
  }

  var ACTIONS = {
    teacherStatus: teacherStatus, initAdmin: initAdmin, setLiveCfg: setLiveCfg, setBoardUrl: setBoardUrl, classEnter: classEnter, pinLogin: pinLogin, adminPlaza: adminPlaza, resetPin: resetPin, setClassPw: setClassPw,
    login: login, claimNickname: claimNickname, plaza: plaza, saveLetter: saveLetter, hangLetter: hangLetter, inbox: inbox,
    adminData: adminData, addClass: addClass, assignSanta: assignSanta, swapSanta: swapSanta,
    setLetterStatus: setLetterStatus, resetNickname: resetNickname, setOpenAt: setOpenAt, setFight: setFight
  };
  var WRITES = { setLiveCfg: 1, initAdmin: 1, setBoardUrl: 1, pinLogin: 1, resetPin: 1, setClassPw: 1, adminData: 1, claimNickname: 1, saveLetter: 1, hangLetter: 1, addClass: 1, assignSanta: 1, swapSanta: 1,
    setLetterStatus: 1, resetNickname: 1, setOpenAt: 1, setFight: 1 };

  return {
    run: function (db, action, args, now) {
      if (!ACTIONS[action]) fail('알 수 없는 요청이에요.');
      return ACTIONS[action](db, args || {}, now || new Date());
    },
    isWrite: function (action) { return !!WRITES[action]; },
    newAdminPw: function () { return String(100000 + Math.floor(Math.random() * 900000)); },
    // 실시간(Live)에서 비밀 코드로 학생을 찾을 때 쓰는 명단
    roster: function (db) {
      var who = {}, classes = {};
      db.students.forEach(function (s) {
        if (!s.nick || !s.kind || isSkipped(db, s)) return;
        who[s.code] = [s.classId, s.no];
        (classes[s.classId] = classes[s.classId] || []).push(s.no);
      });
      var fight = {}; db.classes.forEach(function (c) { fight[c.id] = c.fight !== false; });
      // admin: 선생님(산타)이 광장에 들어왔는지 확인할 때 쓴다. 서버 안에서만 쓰고 학생 화면에는 보내지 않는다.
      return { who: who, classes: classes, fight: fight, admin: String(db.settings.adminPw || '') };
    },
    hasDirty: function (db) { var d = db._dirty || {}; return !!(d.settings || d.classes || d.students || (d.letters && Object.keys(d.letters).length)); },
    KINDS: KINDS, ORNS: ORNS
  };
})();
if (typeof module !== 'undefined') module.exports = SANTA;
