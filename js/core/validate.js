// @ts-check
(function (N) {
  const valid = (ok, msg) => {
    if (!ok) throw Error(msg);
  };
  const str = (v) => typeof v === 'string' && v.trim().length > 0;
  const id = (v) => str(v) && /^[a-z][a-z0-9_-]{0,49}$/i.test(v) && v !== 'prototype' && !(v in Object.prototype);
  const unique = (arr) => new Set(arr).size === arr.length;
  function checkQuestion(q) {
    valid(q && str(q.stem) && str(q.explain), '题干或解析缺失');
    const a = q.answer,
      o = q.options;
    if (q.type === 'blank') valid(Array.isArray(a) && a.length && a.every(str), '填空题答案错误');
    else {
      valid(Array.isArray(o) && o.length >= 2 && o.every(str), '题目选项无效');
      const nums = q.type === 'single' ? [a] : a;
      valid(
        ['single', 'multi', 'order'].includes(q.type) &&
          Array.isArray(nums) &&
          nums.length &&
          unique(nums) &&
          nums.every((n) => Number.isInteger(n) && n >= 0 && n < o.length),
        '答案选项越界'
      );
      valid(q.type !== 'order' || nums.length === o.length, '排序答案缺项');
    }
  }
  function checkInspector(data) {
    valid(
      data &&
        str(data.layer) &&
        Array.isArray(data.fields) &&
        data.fields.every((f) => str(f.name) && ['string', 'number'].includes(typeof f.value)),
      '报文字段缺失'
    );
  }
  function checkScene(base, external = false) {
    const { meta, concepts, quiz, mode } = base;
    valid(
      meta &&
        id(meta.id) &&
        [meta.title, meta.chapter, meta.reference].every(str) &&
        Array.isArray(meta.goals) &&
        meta.goals.every(str),
      '课程基本信息不完整'
    );
    valid(['topology', 'sequence', 'structure'].includes(mode), '画布模式无效');
    if (external) {
      valid(!base.params && !base.build && !base.expected && !base.presets, '仅允许导入静态 JSON 剧本');
      valid(!meta.icon || id(meta.icon), '图标名无效');
      JSON.stringify(base, (key, value) => {
        valid(!['__proto__', 'prototype', 'constructor', 'toString', 'valueOf'].includes(key), '文件包含保留属性');
        return value;
      });
    }
    valid(!meta.mix || str(meta.mixNote), '请解释节奏调整');
    valid(
      Array.isArray(concepts) && concepts.length && Array.isArray(quiz) && quiz.length,
      '至少需要一张知识卡和一道实践题'
    );
    const questions = concepts
      .map((c) => {
        valid(str(c.title) && str(c.explain) && c.explain.length <= 150 && c.check, '知识点卡片缺失或过长');
        return c.check;
      })
      .concat(quiz);
    valid(questions.every((q) => id(q.id)) && unique(questions.map((q) => q.id)), '题号重复或不合法');
    questions.forEach(checkQuestion);
    const params = base.params || [];
    const slots = params.filter((p) => ['attach', 'link'].includes(p.type));
    valid(slots.length <= 2 && slots.every((p) => p.options.length <= 3), '结构槽位超限');
    valid(mode !== 'topology' || slots.length || str(meta.mixNote), '拓扑缺少结构槽位或说明');
    let combos = [{}];
    params.forEach((p) => {
      const ids = p.options.map((o) => o.id);
      valid(id(p.id) && unique(ids) && ids.includes(p.default), '参数定义无效');
      combos = combos.flatMap((v) => ids.map((value) => Object.assign({}, v, { [p.id]: value })));
      valid(combos.length <= 12, '组合超过 12 种');
    });
    if (params.length)
      valid(typeof base.build === 'function' && Object.keys(base.expected).length === combos.length, '断言数量不匹配');
    (base.presets || []).forEach((p) =>
      valid(
        combos.some((c) => Object.keys(p.values).every((k) => p.values[k] === c[k])),
        '预设值越界'
      )
    );
    let count = 0;
    for (const combo of combos) {
      const sc = N.build(base, combo);
      if (params.length) valid(str(sc.expected), '缺少组合断言 ' + sc.key);
      valid(Array.isArray(sc.steps) && sc.steps.length >= 2 && sc.steps.length <= 30, '步骤数应为 2–30');
      let prev,
        blank = 0;
      const top = sc.topology;
      if (mode === 'topology') {
        const ids = top.nodes.map((n) => n.id);
        valid(ids.length && unique(ids) && ids.every(id), '设备 ID 无效或重复');
        top.nodes.forEach((n) =>
          valid(
            ['pc', 'switch', 'server', 'router'].includes(n.type) &&
              str(n.label) &&
              n.info &&
              [n.x, n.y].every((v) => Number.isFinite(v) && v >= 0 && v <= 1) &&
              (!n.info.IP || str(n.info.IP)),
            '设备属性错误'
          )
        );
        valid(
          unique(top.links.map((l) => l.id)) &&
            top.links.every((l) => id(l.id) && ids.includes(l.a) && ids.includes(l.b)),
          '链路端点引用有误'
        );
      } else if (mode === 'sequence')
        valid(Array.isArray(sc.lifelines) && sc.lifelines.length === 2 && sc.lifelines.every(str), '需要两条生命线');
      else {
        const l = sc.layout;
        valid(['stack', 'subnet', 'curve', 'compare'].includes(l.kind), '结构类型无效');
        if (l.kind === 'stack') {
          valid(l.layers.length === 5 && l.layers.every(str) && l.fields.length === 5, '分层定义有误');
          l.fields.forEach(checkInspector);
        }
        if (l.kind === 'compare')
          valid(
            l.rows.every((r) => r.every(str)),
            '对比表格式有误'
          );
        if (l.kind === 'subnet')
          valid([4, 16, 64, 256].includes(l.size) && [l.lo, l.hi, l.n, l.bits].every(Number.isInteger), '子网定义有误');
        if (l.kind === 'curve')
          valid(
            l.points.length === sc.steps.length &&
              l.points.every((p) => Number.isFinite(p.cwnd) && Number.isFinite(p.threshold)),
            '曲线数据无效'
          );
      }
      sc.steps.forEach((s) => {
        count++;
        valid(
          str(s.title) && str(s.explain) && s.explain.length <= 150 && s.state && Object.keys(s.state).length,
          '步骤信息不全或过长'
        );
        if (prev) valid(Object.keys(prev).sort().join() === Object.keys(s.state).sort().join(), '相邻状态键不一致');
        if (!(s.packets || []).length && !s.predict && JSON.stringify(prev) === JSON.stringify(s.state)) blank++;
        prev = s.state;
        if (s.predict) {
          valid(['single', 'multi'].includes(s.predict.type), '预测仅使用选择题');
          checkQuestion(s.predict);
        }
        if (s.dwell !== undefined) valid(Number.isFinite(s.dwell) && s.dwell > 0, '停留时间应大于 0');
        if (s.bubble) valid(Array.isArray(s.bubble) && s.bubble.every(str) && s.bubble.length === 2, '标注内容有误');
        if (s.message) valid(mode === 'sequence' && str(s.message.label), '时序消息缺少标签');
        if (s.window) valid([s.window.base, s.window.end, s.window.width].every(Number.isFinite), '窗口范围不正确');
        if (s.highlight)
          valid(
            Array.isArray(s.highlight) &&
              s.highlight.every((k) => top && [...top.links, ...top.nodes].some((a) => a.id === k)),
            '高亮对象无效'
          );
        (s.packets || []).forEach((p) => {
          valid(
            top && top.links.some((l) => l.id === p.link && !l.off) && id(p.proto) && str(p.label),
            '包的路径或类型不合法'
          );
          valid(p.delay === undefined || (Number.isFinite(p.delay) && p.delay >= 0), '起飞延迟无效');
          valid(p.duration === undefined || (Number.isFinite(p.duration) && p.duration > 0), '包时长无效');
          if (p.inspector) checkInspector(p.inspector);
        });
        if (s.inspector) checkInspector(s.inspector);
        valid(
          Object.values(s.state).every((v) => v && typeof v === 'object'),
          '状态需按表分组'
        );
        if (s.state['ARP 缓存表'])
          valid(
            Object.values(s.state['ARP 缓存表']).every((a) => Array.isArray(a) && a.every(Array.isArray)),
            '缓存格式无效'
          );
        if (mode === 'structure')
          valid(
            Number.isInteger(s.layer) && s.layer >= 0 && s.layer < (sc.layout.kind === 'stack' ? 5 : sc.steps.length),
            '结构步骤有误'
          );
      });
      valid(blank <= 1, '铺垫步超过 1');
    }
    return { combinations: combos.length, steps: count, questions: questions.length };
  }
  N.validate = checkScene;
})(NetViz);
