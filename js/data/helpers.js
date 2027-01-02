(function (N) {
  function register(module, id, chapter, title, icon, reference, goals, mode, concepts, config) {
    const mod = N.modules[module];
    if (!mod) throw Error('未知模块 ' + module);
    const questions = N.questions[id].map(([type, stem, options], i) => {
      const [answer, explain] = N.answers[id][i];
      return { id: id + '-' + (i + 1), group: title, type, stem, options, answer, explain };
    });
    config = config || {};
    const extra = config.meta || {};
    const rest = Object.assign({}, config);
    delete rest.meta;
    N.scenarios[id] = Object.assign(
      {
        meta: {
          id,
          module,
          chapter: typeof chapter === 'number' ? mod.chapters[chapter] : chapter,
          title,
          icon,
          reference,
          goals: goals.split('；'),
        },
        mode,
        concepts: concepts.map(([title, explain, body], i) => ({
          id: questions[i].id,
          title,
          explain,
          body,
          check: questions[i],
        })),
        quiz: questions.slice(concepts.length),
      },
      rest
    );
    Object.assign(N.scenarios[id].meta, extra);
  }
  function param(id, label, options, type = 'select', wire = null) {
    options = options.map((o) => (Array.isArray(o) ? { id: o[0], label: o[1] } : { id: String(o), label: String(o) }));
    return Object.assign({ id, label, type, options, default: options[0].id }, wire ? { wire } : {});
  }
  const cable = (label = '主机链路', wire = null) =>
    param(
      'link',
      label,
      [
        ['on', '接通'],
        ['off', '断开'],
      ],
      'link',
      wire
    );
  const preset = (label, values) => ({ label, values });
  const predict = (stem, options, answer, explain) => ({ type: 'single', stem, options, answer, explain });
  function node(id, type, label, x, y, ip, mac, info = {}) {
    return { id, type, label, x, y, info: Object.assign({}, ip ? { IP: ip } : {}, mac ? { MAC: mac } : {}, info) };
  }
  const link = (a, b, off = false) => ({ id: a + '-' + b, a, b, off });
  const packet = (link, label, proto, reverse = false, delay = 0, duration = 1600) => ({
    link,
    label,
    proto,
    reverse,
    delay,
    duration,
  });
  const inspector = (layer, fields) => ({
    layer,
    fields: fields.map(([name, value, note]) => ({ name, value: String(value), note })),
  });
  function step(short, title, explain, state, inspector, extra = {}) {
    return Object.assign({ short, title, explain, state, inspector }, extra);
  }
  N.data = { register, param, cable, preset, predict, node, link, packet, inspector, step };
})(NetViz);
