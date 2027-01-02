// @ts-check
/** Shared registry. Data scripts also load in Node without a DOM. */
var NetViz = (function () {
  const listeners = Object.create(null);
  const scenarios = Object.create(null);
  const esc = (s) =>
    String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const $ = (s) => document.querySelector(s);
  function on(event, handler) {
    (listeners[event] || (listeners[event] = [])).push(handler);
  }
  function emit(event, ...args) {
    (listeners[event] || []).forEach((f) => f(...args));
  }
  function loadScenario(id) {
    if (!scenarios[id]) throw Error('找不到课程');
    return scenarios[id];
  }
  function moduleOf(sc) {
    return (sc && sc.meta && sc.meta.module) || 'net';
  }
  function firstCourse(moduleId) {
    const list = Object.keys(scenarios).filter((id) => moduleId === undefined || moduleOf(scenarios[id]) === moduleId);
    return list[0] || Object.keys(scenarios)[0];
  }
  function defaults(sc) {
    return Object.fromEntries((sc.params || []).map((p) => [p.id, p.default]));
  }
  function build(sc, values) {
    const key = (sc.params || []).map((p) => values[p.id]).join('|');
    return Object.assign({}, sc, sc.build ? sc.build(values) : {}, { key, expected: sc.expected && sc.expected[key] });
  }
  const pad = (n) => String(n).padStart(2, '0');
  const api = /** @type {NetVizApp} */ ({
    modules: {},
    module: null,
    scenarios,
    params: {},
    current: null,
    renderers: Object.create(null),
    icon: null,
    on,
    emit,
    loadScenario,
    moduleOf,
    firstCourse,
    defaults,
    build,
    esc,
    $,
    pad,
  });
  return api;
})();
