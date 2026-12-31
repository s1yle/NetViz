// @ts-check
(function (N) {
  const key = 'netviz.progress.v1';
  const empty = () => ({ version: 1, last: 'arp', theme: 'dark', courses: {} });
  function course(id = N.current.meta.id) {
    const map = N.progress.courses;
    return map[id] || (map[id] = { step: 0, params: {}, done: false, answers: {}, wrong: [], predict: {}, score: 0 });
  }
  function sanitize(raw) {
    const data = JSON.parse(raw);
    if (!data || data.version !== 1 || !data.courses || typeof data.courses !== 'object' || Array.isArray(data.courses))
      throw Error('学习记录格式或版本不正确');
    const safe = empty();
    if (typeof data.last === 'string' && N.scenarios[data.last]) safe.last = data.last;
    if (data.theme === 'light') safe.theme = 'light';
    for (const id of Object.keys(data.courses)) {
      if (!N.scenarios[id]) continue;
      const c = data.courses[id],
        base = N.loadScenario(id),
        params = N.defaults(base);
      for (const p of base.params || [])
        if (c.params && p.options.some((o) => o.id === c.params[p.id])) params[p.id] = c.params[p.id];
      const sc = N.build(base, params);
      const qs = sc.concepts.map((t) => t.check).concat(sc.quiz);
      const valid = (k) => qs.some((q) => q.id === k);
      const answers = {},
        predict = {};
      for (const [k, v] of Object.entries(c.answers || {})) if (valid(k) && typeof v === 'boolean') answers[k] = v;
      for (const [k, v] of Object.entries(c.predict || {})) {
        if (!/^[a-zA-Z0-9|_-]*:[0-9]+$/.test(k) || typeof v !== 'boolean') continue;
        const [combo, index] = k.split(':');
        if (base.expected ? !Object.prototype.hasOwnProperty.call(base.expected, combo) : combo !== '') continue;
        const config = Object.fromEntries((base.params || []).map((p, i) => [p.id, combo.split('|')[i]]));
        const target = N.build(base, config).steps[index];
        if (target && target.predict) predict[k] = v;
      }
      const wrong = Object.keys(answers).filter((k) => !answers[k]);
      safe.courses[id] = {
        step: Number.isInteger(c.step) && sc.steps[c.step] ? c.step : 0,
        params,
        done: c.done === true,
        answers,
        wrong,
        predict,
        score: Math.max(0, Math.min(qs.length, Number(c.score) || 0)),
      };
    }
    return safe;
  }
  function save() {
    try {
      localStorage.setItem(key, JSON.stringify(N.progress));
      N.$('#saved').innerHTML = N.icon('saved', 16) + '已自动保存';
    } catch (e) {
      N.$('#saved').textContent = '本次进度不会保存';
      N.$('#saved').classList.add('error');
    }
    N.emit('progress');
  }
  function mark(q, passed) {
    const c = course();
    c.answers[q.id] = passed;
    c.score = Math.max(c.score, Object.values(c.answers).filter(Boolean).length);
    c.wrong = Object.keys(c.answers).filter((k) => !c.answers[k]);
    save();
  }
  try {
    N.progress = sanitize(localStorage.getItem(key));
  } catch (e) {
    N.progress = empty();
  }
  N.store = { course, save, mark, sanitize, empty };
})(NetViz);
