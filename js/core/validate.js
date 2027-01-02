// @ts-check
(function (N) {
  const valid = (ok, msg) => {
    if (!ok) throw Error(msg);
  };
  const str = (v) => typeof v === 'string' && v.trim().length > 0;
  const id = (v) => str(v) && /^[a-z][a-z0-9_-]{0,49}$/i.test(v) && v !== 'prototype' && !(v in Object.prototype);
  const unique = (arr) => new Set(arr).size === arr.length;
  const BLOCKS = ['p', 'ul', 'table', 'note', 'code', 'figure'];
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
  function checkBlock(block) {
    valid(Array.isArray(block) && BLOCKS.includes(block[0]), '讲解区块类型无效');
    const [kind, a, b, caption] = block;
    if (kind === 'p' || kind === 'note' || kind === 'code') valid(str(a) && a.length <= 400, '讲解文字缺失或过长');
    else if (kind === 'ul') valid(Array.isArray(a) && a.length && a.every(str), '要点列表无效');
    else if (kind === 'table')
      valid(
        Array.isArray(a) &&
          a.length &&
          a.every(str) &&
          Array.isArray(b) &&
          b.length &&
          b.every((row) => Array.isArray(row) && row.length === a.length && row.every(str)),
        '讲解表格无效'
      );
    else
      valid(
        str(a) && Number.isInteger(b) && b >= -1 && (caption === undefined || str(caption)),
        '示意图参数无效'
      );
    return true;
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
    valid(meta.level === undefined || ['基础', '进阶', '挑战'].includes(meta.level), '课时难度无效');
    if (external) {
      valid(!base.params && !base.build && !base.expected && !base.presets, '仅允许导入静态 JSON 剧本');
      valid(!N.faults[meta.id] && !N.fills[meta.id], '外部剧本不能覆盖内置的排错题与填空');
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
        if (c.body !== undefined)
          valid(Array.isArray(c.body) && c.body.length && c.body.every(checkBlock), '讲解区块格式有误');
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
    const figures = concepts.flatMap((c) => (c.body || []).filter((b) => b[0] === 'figure'));
    for (const combo of combos) {
      const sc = N.build(base, combo);
      if (params.length) valid(str(sc.expected), '缺少组合断言 ' + sc.key);
      valid(Array.isArray(sc.steps) && sc.steps.length >= 2 && sc.steps.length <= 30, '步骤数应为 2–30');
      const kind = sc.layout && sc.layout.kind;
      figures.forEach(([, name, at]) => {
        valid(name === kind, '示意图类型与画布结构不符');
        if (name === 'curve') valid(at < 0 || at < sc.layout.points.length, '示意图序号越界');
        if (name === 'compare') valid(at < sc.layout.rows.length, '示意图序号越界');
        if (name === 'subnet') valid(at < 0 || at < sc.steps.length, '示意图序号越界');
        if (name === 'pcm') valid(at < 0 || at < sc.steps.length, '示意图序号越界');
        if (['cards', 'matrix', 'strips', 'wave'].includes(name)) valid(at < 0 || at < sc.steps.length, '示意图序号越界');
      });
      let prev,
        blank = 0;
      const top = sc.topology;
      if (mode === 'topology') {
        const ids = top.nodes.map((n) => n.id);
        valid(ids.length && unique(ids) && ids.every(id), '设备 ID 无效或重复');
        top.nodes.forEach((n) =>
          valid(
            ['pc', 'switch', 'server', 'router', 'block', 'firewall', 'ap', 'ac', 'sta'].includes(n.type) &&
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
        top.links.forEach((l) =>
          valid(
            (l.label === undefined || str(l.label)) &&
              (l.offset === undefined || Number.isFinite(l.offset)) &&
              (l.state === undefined || l.state === 'blocked'),
            '链路扩展字段无效'
          )
        );
      } else if (mode === 'sequence')
        valid(Array.isArray(sc.lifelines) && sc.lifelines.length === 2 && sc.lifelines.every(str), '需要两条生命线');
      else {
        const l = sc.layout;
        valid(['stack', 'subnet', 'curve', 'compare', 'pcm', 'cards', 'matrix', 'strips', 'wave'].includes(l.kind), '结构类型无效');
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
          valid(
            [4, 16, 64, 256].includes(l.size) &&
              [l.lo, l.hi, l.n, l.bits].every(Number.isInteger) &&
              l.bits === Math.log2(l.size) &&
              l.lo >= 0 &&
              l.hi <= 255 &&
              l.hi - l.lo + 1 === l.size &&
              l.n >= l.lo &&
              l.n <= l.hi,
            '子网定义有误'
          );
        if (l.kind === 'curve')
          valid(
            l.points.length === sc.steps.length &&
              l.points.every((p) => Number.isFinite(p.cwnd) && Number.isFinite(p.threshold)),
            '曲线数据无效'
          );
        if (l.kind === 'pcm')
          valid(
            Number.isFinite(l.max) &&
              l.max > 0 &&
              Array.isArray(l.samples) &&
              l.samples.length >= 2 &&
              l.samples.length <= 8 &&
              l.samples.every((v) => Number.isFinite(v) && v >= 0 && v <= l.max) &&
              Array.isArray(l.levels) &&
              l.levels.length >= 2 &&
              l.levels.length <= 16 &&
              l.levels.every((v) => Number.isFinite(v) && v >= 0 && v <= l.max) &&
              Array.isArray(l.quantized) &&
              l.quantized.length === l.samples.length &&
              l.quantized.every((v) => l.levels.includes(v)) &&
              Array.isArray(l.codes) &&
              l.codes.length === l.levels.length &&
              l.codes.every((c) => /^[01]{1,8}$/.test(c)) &&
              unique(l.codes),
            'PCM 数据有误'
          );
        if (l.kind === 'cards')
          valid(
            Array.isArray(l.cards) &&
              l.cards.length &&
              l.cards.every(
                (c) =>
                  c &&
                  str(c.title) &&
                  (c.lines === undefined || (Array.isArray(c.lines) && c.lines.length && c.lines.every(str))) &&
                  (c.at === undefined || (Number.isInteger(c.at) && c.at >= 0)) &&
                  (c.note === undefined || str(c.note)) &&
                  (c.big === undefined || str(c.big))
              ) &&
              (l.title === undefined || str(l.title)) &&
              (l.subtitle === undefined || str(l.subtitle)) &&
              (l.banner === undefined || str(l.banner)) &&
              (l.cols === undefined || (Number.isInteger(l.cols) && l.cols >= 1 && l.cols <= 4)) &&
              (l.footer === undefined || str(l.footer)),
            '卡片板定义有误'
          );
        if (l.kind === 'matrix') {
          const cols = l.headers ? l.headers.length : l.rows && l.rows[0] ? l.rows[0].cells.length : 0;
          valid(
            cols >= 1 &&
              cols <= 12 &&
              (l.headers === undefined || (Array.isArray(l.headers) && l.headers.length === cols && l.headers.every(str))) &&
              Array.isArray(l.rows) &&
              l.rows.length &&
              l.rows.every(
                (r) =>
                  r &&
                  str(r.label) &&
                  Array.isArray(r.cells) &&
                  r.cells.length === cols &&
                  r.cells.every((c) => str(c) || (c && str(c.text))) &&
                  (r.at === undefined || (Number.isInteger(r.at) && r.at >= 0))
              ),
            '矩阵定义有误'
          );
        }
        if (l.kind === 'strips')
          valid(
            Array.isArray(l.strips) &&
              l.strips.length &&
              l.strips.every(
                (s) =>
                  s &&
                  str(s.label) &&
                  Array.isArray(s.blocks) &&
                  s.blocks.length &&
                  s.blocks.every(
                    (b) =>
                      b &&
                      str(b.text) &&
                      Number.isFinite(b.x) &&
                      Number.isFinite(b.w) &&
                      b.x >= 0 &&
                      b.w > 0 &&
                      b.x + b.w <= 100.5 &&
                      (b.sub === undefined || str(b.sub))
                  ) &&
                  (s.at === undefined || (Number.isInteger(s.at) && s.at >= 0)) &&
                  (s.axis === undefined ||
                    (s.axis &&
                      (s.axis.label === undefined || str(s.axis.label)) &&
                      (s.axis.ticks === undefined ||
                        (Array.isArray(s.axis.ticks) &&
                          s.axis.ticks.every((t) => t && Number.isFinite(t.x) && t.x >= 0 && t.x <= 100 && str(t.label))))))
              ) &&
              (l.title === undefined || str(l.title)) &&
              (l.subtitle === undefined || str(l.subtitle)) &&
              (l.footer === undefined || str(l.footer)),
            '条带定义有误'
          );
        if (l.kind === 'wave') {
          const waveTypes = ['bits', 'digital', 'carrier', 'markers'];
          valid(
            Number.isInteger(l.columns) &&
              l.columns >= 1 &&
              l.columns <= 24 &&
              Array.isArray(l.rows) &&
              l.rows.length &&
              l.rows.every((r) => {
                if (!r || !str(r.label) || !waveTypes.includes(r.type)) return false;
                if (r.at !== undefined && !(Number.isInteger(r.at) && r.at >= 0)) return false;
                if (r.type === 'markers')
                  return (
                    Array.isArray(r.positions) &&
                    r.positions.length &&
                    r.positions.every((p) => Number.isFinite(p) && p >= 0 && p <= l.columns)
                  );
                if (!Array.isArray(r.cells) || r.cells.length !== l.columns) return false;
                if (r.type === 'bits') return r.cells.every((c) => typeof c === 'string' || (c && typeof c.text === 'string'));
                if (r.type === 'digital')
                  return r.cells.every((c) => {
                    if (typeof c === 'number') return Number.isFinite(c);
                    return c && Number.isFinite(c.v) && (c.shape === undefined || ['nrz', 'rz'].includes(c.shape));
                  });
                return r.cells.every((c) => {
                  if (typeof c === 'number') return Number.isFinite(c) && c >= 0;
                  return (
                    c &&
                    (c.amp === undefined || (Number.isFinite(c.amp) && c.amp >= 0)) &&
                    (c.cycles === undefined || (Number.isFinite(c.cycles) && c.cycles > 0)) &&
                    (c.phase === undefined || Number.isFinite(c.phase))
                  );
                });
              }) &&
              (l.title === undefined || str(l.title)) &&
              (l.subtitle === undefined || str(l.subtitle)) &&
              (l.footer === undefined || str(l.footer)),
            '波形图定义有误'
          );
        }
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
        if (s.linkTags)
          valid(
            top &&
              typeof s.linkTags === 'object' &&
              Object.entries(s.linkTags).every(
                ([k, v]) => top.links.some((l) => l.id === k) && (v === '' || str(v))
              ),
            '链路标注无效'
          );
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
      (base.params || []).forEach((p) =>
        valid(!p.wire || (top && top.links.some((l) => l.id === p.wire)), '参数绑定的链路不存在')
      );
    }
    const practice = checkPractice(base, questions, combos);
    const cli = checkCli(base, external, combos);
    return { combinations: combos.length, steps: count, questions: questions.length, ...practice, ...cli };
  }
  function checkCli(base, external, combos) {
    const list = base.cli;
    if (external) {
      valid(!list, '外部剧本不支持命令行任务');
      return { cli: 0 };
    }
    if (list === undefined) return { cli: 0 };
    valid(N.cli && typeof N.cli.create === 'function', '命令行引擎未加载');
    valid(Array.isArray(list) && list.length, '命令行任务格式无效');
    valid(unique(list.map((t) => t && t.id)) && list.every((t) => id(t.id)), '命令行任务 ID 无效或重复');
    let count = 0;
    for (const task of list) {
      valid(str(task.title) && str(task.brief) && str(task.device), '命令行任务说明不完整');
      valid(
        task.views && typeof task.views === 'object' && str(task.views[task.start || 'user']),
        '命令行视图定义无效'
      );
      valid(Array.isArray(task.commands) && task.commands.length, '命令行缺少命令模板');
      for (const c of task.commands) {
        valid(
          c && id(c.id) && str(c.view) && Array.isArray(c.words) && c.words.length && c.words.every(str),
          '命令模板无效'
        );
        (c.args || []).forEach((a) => {
          valid(a && str(a.name) && ['choice', 'text'].includes(a.type), '命令参数定义无效');
          if (a.type === 'choice')
            valid(Array.isArray(a.candidates) && a.candidates.length && a.candidates.every(str), '命令候选项为空');
          if (a.pattern)
            valid(
              (() => {
                try {
                  new RegExp(a.pattern);
                  return true;
                } catch (e) {
                  return false;
                }
              })(),
              '命令参数格式无效'
            );
        });
      }
      valid(Array.isArray(task.checks) && task.checks.length, '命令行任务缺少验收断言');
      valid(
        unique(task.checks.map((c) => c.id)) &&
          task.checks.every((c) => c && id(c.id) && str(c.label) && typeof c.test === 'function'),
        '验收断言无效'
      );
      valid(Array.isArray(task.solution) && task.solution.length && task.solution.every(str), '命令行任务缺少标准解法');
      valid(Array.isArray(task.wrong) && task.wrong.length && task.wrong.every(str), '命令行任务缺少错误解法');
      if (task.effect !== undefined)
        valid(
          task.effect &&
            typeof task.effect === 'object' &&
            Object.keys(task.effect).length &&
            combos.some((c) => Object.keys(task.effect).every((k) => c[k] === task.effect[k])),
          '命令行观看效果的参数越界：' + task.id
        );
      const run = (lines) => {
        const s = N.cli.create(task);
        lines.forEach((line) => N.cli.exec(s, line));
        return N.cli.checks(s);
      };
      const solved = run(task.solution);
      valid(solved.length === task.checks.length && solved.every((c) => c.ok), '命令行标准解法未通过断言：' + task.id);
      const broken = run(task.wrong);
      valid(!broken.every((c) => c.ok), '命令行错误解法不应全部通过：' + task.id);
      count++;
    }
    return { cli: count };
  }
  function checkPractice(base, questions, combos) {
    const params = base.params || [];
    const option = (key, value) => params.some((p) => p.id === key && p.options.some((o) => o.id === value));
    const taken = new Set(questions.map((q) => q.id));
    const faults = N.faults[base.meta.id] || [];
    const fills = N.fills[base.meta.id] || [];
    for (const fault of faults) {
      valid(id(fault.id) && !taken.has(fault.id), '排错题 ID 无效或与题号重复');
      taken.add(fault.id);
      valid(
        params.length && params.every((p) => option(p.id, fault.values[p.id])),
        '排错题的故障参数不完整或越界'
      );
      valid(Array.isArray(fault.fixed) && fault.fixed.length, '排错题缺少修复条件');
      for (const group of fault.fixed)
        valid(
          Object.keys(group).length && Object.entries(group).every(([k, v]) => option(k, v)),
          '排错题的修复条件越界'
        );
      valid(
        !N.practice.repaired(fault, Object.assign(N.defaults(base), fault.values)),
        '排错题的故障参数已经满足修复条件'
      );
      valid(fault.cause && ['single', 'multi'].includes(fault.cause.type), '病因题仅使用选择题');
      checkQuestion(fault.cause);
    }
    const sample = combos.map((combo) => N.build(base, combo));
    for (const fill of fills) {
      valid(id(fill.id) && !taken.has(fill.id), '填空 ID 无效或与题号重复');
      taken.add(fill.id);
      valid(Array.isArray(fill.cells) && fill.cells.length, '填空缺少单元格');
      valid(
        sample.some((sc) => N.practice.fillCells(sc, fill).length),
        '填空在任何参数组合下都解析不到单元格'
      );
    }
    return { faults: faults.length, fills: fills.length };
  }
  N.validate = checkScene;
})(NetViz);
