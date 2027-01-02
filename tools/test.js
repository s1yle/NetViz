// Run with node tools/test.js. No package installation or browser required.
'use strict';
const assert = require('node:assert/strict');
const N = require('./check-scenarios.js');
const scenarios = N.scenarios;
const hciaIds = Object.keys(scenarios).filter((id) => N.moduleOf(scenarios[id]) === 'hcia');
assert.equal(Object.keys(scenarios).length, 24 + hciaIds.length);
function runHcia(id, p, s) {
  const sc = scenarios[id];
  assert.ok(s.length >= 2 && s.length <= 30, id + ' 步骤数应为 2–30');
  const expected = N.build(sc, p).expected;
  if (sc.params) assert.ok(typeof expected === 'string' && expected.length > 0, id + ' 应有组合断言');
  const last = s[s.length - 1];
  assert.ok(last.state && Object.keys(last.state).length > 0, id + ' 末步应有状态表');
}
const steps = (id, params) => N.build(scenarios[id], params).steps;
const last = (arr) => arr[arr.length - 1];
const value = (s, key) => s.inspector.fields.find((f) => f.name === key).value;
const run = {
  arp(p, rows) {
    const success = p.link === 'on' && p.attach === 'sw' && p.mask === '24';
    const table = last(rows).state['ARP 缓存表'].PC1;
    assert.equal(table.length, Number(success));
    assert.equal(rows[1].packets.length, Number(p.link === 'on'));
    assert.equal(rows[2].packets.length, Number(p.link === 'on' && p.attach === 'sw'));
    if (p.link === 'on') {
      assert.equal(value(rows[1], '目标 IP'), p.mask === '24' ? '192.168.1.20' : '192.168.1.1');
      assert.equal(value(rows[1], '目的 MAC'), 'FF:FF:FF:FF:FF:FF');
    }
    if (success) {
      assert.equal(table[0][1], value(rows[3], '源 MAC'));
      assert.ok(N.quiz.check(scenarios.arp.quiz[0], table[0][1]));
      assert.equal(parseInt(table[0][1].slice(0, 2), 16) & 1, 0);
      assert.equal(rows[3].packets.length, 2);
      assert.ok(rows[3].packets[1].delay > rows[3].packets[0].duration);
    }
  },
  subnet(p, rows) {
    const mask = (255 << (32 - p.mask)) & 255,
      n = +p.ip,
      size = 256 - mask,
      lo = n & mask,
      hi = n | (255 ^ mask);
    const state = (i) => rows[i].state['地址计算'];
    // 逐步揭示：读前缀 → 划分地址块 → 网络地址 → 广播地址 → 主机范围
    assert.equal(state(0)['子网掩码'], '255.255.255.' + mask);
    assert.equal(state(0)['主机位'], 32 - +p.mask);
    assert.equal(state(0)['块大小'], '—');
    assert.equal(state(0)['块编号'], '—');
    assert.equal(state(0)['网络地址'], '—');
    assert.equal(state(1)['块大小'], size);
    assert.equal(state(1)['块编号'], String(Math.floor(n / size)));
    assert.equal(state(1)['网络地址'], '—');
    assert.equal(state(2)['网络地址'], '192.168.1.' + lo);
    assert.equal(state(2)['广播地址'], '—');
    assert.equal(state(3)['广播地址'], '192.168.1.' + hi);
    assert.equal(state(3)['可用主机'], '—');
    assert.equal(state(4)['可用主机'], size - 2);
    const result = last(rows).state['地址计算'];
    assert.equal(result['网络地址'], '192.168.1.' + lo);
    assert.equal(result['广播地址'], '192.168.1.' + hi);
    assert.equal(result['可用主机'], size - 2);
  },
  tcp(p, s) {
    assert.equal(value(s[1], 'Ack'), String(+p.a + 1));
    assert.equal(value(s[2], 'Ack'), String(+p.b + 1));
    assert.equal(value(s[5], 'Ack'), String(+p.a + 2));
    assert.equal(value(s[6], 'Ack'), String(+p.b + 2));
    assert.equal(s[6].state['连接状态']['客户端'], 'TIME-WAIT');
    assert.ok(Object.values(last(s).state['连接状态']).every((v) => v === 'CLOSED'));
  },
  route(p, s) {
    const result = last(s).state['转发状态'];
    assert.equal(
      result['结果'],
      +p.ttl === 1 ? 'TTL 耗尽' : p.link === 'off' ? '断链' : +p.ttl === 2 ? 'TTL 耗尽' : '已交付'
    );
    const sent = s.filter((step) => step.packets && step.packets.length);
    for (const [i, step] of sent.entries()) {
      assert.equal(value(step, 'TTL'), String(p.ttl - i));
      assert.equal(value(step, '目的 IP'), '203.0.113.20');
      if (i) assert.notEqual(value(sent[i - 1], '源 MAC'), value(step, '源 MAC'));
    }
  },
  icmp(p, s) {
    if (+p.ttl <= 2) {
      assert.equal(value(last(s), 'Type'), '11');
      assert.equal(s[s.length - 2].packets.length, +p.ttl);
    } else if (p.link === 'off') assert.equal(last(s).inspector, null);
    else assert.equal(value(last(s), 'Type'), '0');
    (s[s.length - 2].packets || []).forEach((packet, i) =>
      assert.equal(packet.inspector.fields[2].value, String(64 - i))
    );
  },
  window(p, s) {
    assert.equal(s[0].window.width, Math.min(4, +p.size));
    assert.equal(s.filter((v) => v.message.lost).length, Number(p.loss === '25'));
    assert.equal(s.filter((v) => v.short === '重传').length, Number(p.loss === '25'));
    assert.equal(
      value(
        s.find((v) => v.message.back),
        'Ack'
      ),
      p.loss === '25' ? '101' : p.size === '2' ? '201' : '401'
    );
    assert.equal(value(last(s), 'Ack'), '401');
  },
  congestion(p, s) {
    const threshold = { '4:5': 3, '4:7': 4, '8:5': 4.5, '8:7': 5.5 }[p.threshold + ':' + p.round];
    assert.equal(parseFloat(value(last(s), 'ssthresh')), threshold);
    assert.equal(parseFloat(value(s[+p.round], 'cwnd')), p.event === 'dup' ? threshold + 3 : 1);
    assert.equal(parseFloat(value(last(s), 'cwnd')), p.event === 'dup' ? threshold : 2);
  },
  dns(p, s) {
    assert.equal(s.length, p.cache === 'hit' ? 2 : 5);
    assert.equal(value(last(s), 'RCODE'), p.cache === 'miss' && p.link === 'off' ? '2' : '0');
    if (s.length === 5) assert.equal(s[1].packets[0].inspector.fields[3].value, '0');
  },
  http(p, s) {
    assert.equal(value(s[3], '实际字节数'), p.method === 'HEAD' ? '0' : p.status === '200' ? '5' : '9');
    assert.equal(last(s).state['连接状态']['浏览器'], p.keep === 'yes' ? '可复用' : '已断开');
  },
  encap(p, s) {
    assert.equal(s.map((v) => v.layer).join(''), '012343210');
    assert.equal(value(s[2], '总长度'), '45 B');
  },
  udp(p, s) {
    assert.equal(value(last(s), '长度'), '40');
    assert.equal(value(last(s), '目的端口'), '53');
  },
  'comm-model'(p, s) {
    const sc = scenarios['comm-model'];
    assert.equal(s.length, 5);
    const states = s.map((v) => v.state['传输状态']);
    assert.ok(sc.topology.links.every((l) => l.id === l.a + '-' + l.b));
    if (p.mod === 'off') {
      assert.equal(states[1]['信号形态'], '基带信号直送');
      assert.equal(states[2]['噪声'], '已叠加');
      assert.equal(states[4]['信号形态'], '无法还原消息');
      assert.equal(s[2].packets.map((v) => v.link).join('|'), 'enc-ch|noise-ch');
      return;
    }
    assert.equal(states.map((v) => v['当前环节']).join('|'), '信源|发送设备|信道|接收设备|信宿');
    assert.equal(states[2]['噪声'], '已叠加');
    assert.equal(s[0].packets, undefined);
    assert.equal(s[2].packets.map((v) => v.link).join('|'), 'enc-ch|noise-ch');
    assert.equal(value(s[2], '信道输出'), '已调信号 + 噪声');
    assert.equal(value(last(s), '全程路径'), '信源 → 发送设备 → 信道 → 接收设备 → 信宿');
  },
  pcm(p, s) {
    const l = N.build(scenarios.pcm, p).layout;
    assert.equal(s.map((v) => v.layer).join(','), '0,1,2,3');
    const states = s.map((v) => v.state['信号状态']);
    assert.equal(states.map((v) => v['时间']).join('|'), '连续|离散|离散|离散');
    assert.equal(states.map((v) => v['幅度']).join('|'), '连续|连续|离散|离散');
    assert.equal(l.levels.length, p.bits === '2' ? 4 : 8);
    assert.equal(l.codes[0].length, p.bits === '2' ? 2 : 3);
    l.samples.forEach((v, i) => {
      const nearest = l.levels.reduce((a, b) => (Math.abs(b - v) < Math.abs(a - v) ? b : a));
      assert.equal(l.quantized[i], nearest);
    });
    const codes = l.quantized.map((q) => l.codes[l.levels.indexOf(q)]);
    assert.equal(states[3]['输出码字'], codes.join(' '));
    assert.equal(value(s[3], '比特流'), codes.join(''));
    assert.ok(s[2].predict && s[3].predict);
  },
  'comm-metrics'(p, s) {
    const bad = p.rx === '2';
    assert.equal(s.length, 6);
    const end = last(s).state['性能核算'];
    assert.equal(end['信息速率'], '2400 bit/s');
    assert.equal(end['有效吞吐'], bad ? '1200 bit/s' : '2400 bit/s');
    assert.equal(end['误码情况'], bad ? '成片误码' : '无误码');
    assert.equal(s[5].state['通信系统']['核算'].includes('异常'), bad);
  },
  mux(p, s) {
    const ok = p.sync !== 'off';
    assert.equal(s.length, 5);
    assert.equal(last(s).state['复用状态']['接收同步'], ok ? '同步' : '失步');
    assert.equal(last(s).state['复用状态']['输出结果'], ok ? '分路开关对齐，4 路恢复' : '时隙错位，路间串话与输出错误');
    assert.equal(N.build(scenarios.mux, p).layout.strips.length, 6);
  },
  pdh(p, s) {
    const ok = p.sync !== 'bad';
    assert.equal(s.length, 6);
    assert.equal(last(s).state['速率核算']['总速率'], '2048 kb/s');
    assert.equal(last(s).state['复接状态']['帧同步'], ok ? '正常（TS0）' : '失败（TS0）');
    assert.equal(last(s).state['复接状态']['分路结果'], ok ? '30 路话路正常恢复' : '无法定位帧头，话路错位');
  },
  'baseband-codes'(p, s) {
    const sc = N.build(scenarios['baseband-codes'], p);
    const rows = sc.layout.rows;
    assert.equal(s.length, 5);
    assert.ok(rows.some((r) => r.label === 'AMI'));
    assert.equal(rows.some((r) => r.label === 'HDB3'), p.scheme === 'hdb3');
    const ami = rows.find((r) => r.label === 'AMI').cells.map((c) => c.v);
    assert.equal(ami.filter((v) => v === 1).length, 2);
    assert.equal(ami.filter((v) => v === -1).length, 2);
    assert.equal(ami.filter((v) => v === 0).length, 8);
    if (p.scheme === 'hdb3') {
      const hdb = rows.find((r) => r.label === 'HDB3').cells;
      assert.equal(hdb.filter((c) => c.tag).map((c) => c.tag).join(',').replace(/\+|-/g, ''), 'V,B,V');
    }
    assert.equal(last(s).state['码型结果']['位定时'], p.scheme === 'ami' ? '长连 0 期间丢失' : '可提取');
  },
  'baseband-isi'(p, s) {
    const bad = p.bw === 'narrow' && p.eq === 'off';
    assert.equal(s.length, 5);
    assert.equal(last(s).state['基带传输']['判决输出'], bad ? '出现错码' : '正确');
    assert.ok(scenarios['baseband-isi'].topology.nodes.length === 7);
  },
  'ask-fsk'(p, s) {
    const inv = p.cmp === 'reverse';
    const out = inv ? '01001101' : '10110010';
    const sc = N.build(scenarios['ask-fsk'], p);
    assert.equal(s.length, 5);
    assert.equal(last(s).state['解调状态']['判决输出'], out);
    assert.ok(sc.layout.rows.some((r) => r.label === '2ASK'));
    assert.ok(sc.layout.rows.some((r) => r.label === '2FSK'));
  },
  'psk-dpsk'(p, s) {
    const inv = p.scheme === 'psk' && p.ref === 'pi';
    const sc = N.build(scenarios['psk-dpsk'], p);
    assert.equal(s.length, 5);
    assert.equal(last(s).state['相移键控']['相对码'], '11011100');
    assert.equal(last(s).state['相移键控']['判决输出'], inv ? '01001101' : '10110010');
    assert.ok(sc.layout.rows.some((r) => r.label === '2PSK'));
    assert.ok(sc.layout.rows.some((r) => r.label === '2DPSK'));
  },
  'error-basic'(p, s) {
    const ok = p.tx === p.rx;
    assert.equal(s.length, 4);
    assert.equal(last(s).state['校验状态']['发送码组'], p.tx === 'odd' ? '10011101' : '10011100');
    assert.equal(last(s).state['校验状态']['校验结论'], ok ? '通过' : '误判为有错');
  },
  'linear-code'(p, s) {
    const code = p.msg === '0010' ? '0010101' : '1011001';
    const err = p.err === 'bit5';
    const fixed = err && p.fix !== 'off';
    const received = err ? code[0] + (code[1] === '0' ? '1' : '0') + code.slice(2) : code;
    assert.equal(s.length, 4);
    assert.equal(last(s).state['译码状态']['发送码字'], code);
    assert.equal(last(s).state['译码状态']['伴随式'], err ? '110' : '000');
    assert.equal(last(s).state['译码状态']['译码输出'], fixed || !err ? code : received);
  },
  'cyclic-conv'(p, s) {
    const err = p.err === 'single', on = p.check !== 'off';
    assert.equal(s.length, 5);
    assert.equal(last(s).state['CRC状态']['发送码字'], '1010011');
    assert.equal(last(s).state['CRC状态']['余数'], '011');
    assert.equal(last(s).state['CRC状态']['校验结论'], on ? (err ? '检出错误' : '通过') : err ? '错误漏检' : '跳过校验');
  },
  sync(p, s) {
    const ok = p.bit !== 'mis';
    assert.equal(s.length, 4);
    assert.equal(last(s).state['同步状态']['位同步相位'], ok ? '对齐（码元中部）' : '偏移半个码元（跳变沿）');
    assert.equal(last(s).state['同步状态']['抽样结果'], ok ? '正确' : '误码');
    const markers = N.build(scenarios.sync, p).layout.rows.find((r) => r.label === '位同步').positions;
    assert.equal(markers[0], ok ? 0.5 : 1);
  },
};
let tested = 0;
for (const [id, sc] of Object.entries(scenarios)) {
  const params = (sc.params || []).reduce(
    (a, p) => a.flatMap((v) => p.options.map((o) => ({ ...v, [p.id]: o.id }))),
    [{}]
  );
  for (const config of params) {
    const s = steps(id, config);
    assert.deepEqual(s, steps(id, config), '相同参数应生成相同快照');
    if (run[id]) run[id](config, s);
    else if (N.moduleOf(sc) === 'hcia') runHcia(id, config, s);
    else throw Error('缺少协议断言：' + id);
    tested++;
  }
  const strings = [...sc.concepts.map((c) => c.explain), ...steps(id, N.defaults(sc)).map((s) => s.explain)];
  for (const text of strings) for (const [, name] of text.matchAll(/\[\[(.+?)\]\]/g)) assert.ok(N.glossary[name], name);
}
const hciaCombos = hciaIds.reduce(
  (n, id) =>
    n +
    (scenarios[id].params || []).reduce(
      (a, p) => a.flatMap((v) => p.options.map((o) => ({ ...v, [p.id]: o.id }))),
      [{}]
    ).length,
  0
);
assert.equal(tested, 112 + hciaCombos);
for (const [name, text] of Object.entries(N.glossary))
  for (const [, ref] of text.matchAll(/\[\[(.+?)\]\]/g)) assert.ok(N.glossary[ref], '术语「' + name + '」引用了不存在的「' + ref + '」');
for (const sc of Object.values(scenarios)) {
  const qs = sc.concepts.map((c) => c.check).concat(sc.quiz);
  assert.ok(qs.length >= 4 && qs.length <= 6, sc.meta.id + ' 题数应为 4–6 道');
  qs.forEach((q) => assert.ok(N.quiz.check(q, q.type === 'blank' ? q.answer[0] : q.answer), q.id + ' 答案应自洽'));
  assert.ok(['基础', '进阶', '挑战'].includes(sc.meta.level), '每个课时都应有难度分级：' + sc.meta.id);
}
for (const mod of Object.values(N.modules)) {
  assert.ok(['基础', '进阶', '挑战'].includes(mod.level), '模块应有难度分级：' + mod.id);
  assert.ok(typeof mod.advice === 'string' && mod.advice.length > 0, '模块应有难度建议行：' + mod.id);
}
const glossaryLens = Object.values(N.glossary).map((v) => [...v.replace(/\[\[[^\]]+\]\]/g, 'X')].length);
assert.ok(Math.min(...glossaryLens) >= 40 && Math.max(...glossaryLens) <= 120, '术语释义应为 40–120 字：' + Math.min(...glossaryLens) + '–' + Math.max(...glossaryLens));
const glossaryNames = Object.keys(N.glossary),
  refNames = Object.keys(N.glossaryRefs || {});
assert.deepEqual(refNames.slice().sort(), glossaryNames.slice().sort(), '每个术语都应有且只有一条归属');
const termModules = {};
for (const name of glossaryNames) {
  const [course, concept] = N.glossaryRefs[name],
    sc = N.scenarios[course],
    mod = sc && N.modules[N.moduleOf(sc)];
  assert.ok(sc, '术语「' + name + '」指向的课时应存在：' + course);
  assert.ok(mod && mod.chapters.includes(sc.meta.chapter), '术语「' + name + '」所属章节应属于模块：' + course);
  assert.ok(Number.isInteger(concept) && sc.concepts[concept], '术语「' + name + '」指向的知识点应存在：' + course + '#' + concept);
  const id = N.moduleOf(sc);
  termModules[id] = (termModules[id] || 0) + 1;
}
assert.equal(termModules.net, 78, '第一模块术语应为 78 条');
assert.equal(termModules.mobile, 85, '第二模块术语应为 85 条');
if (hciaIds.length === 42) assert.ok(termModules.hcia >= 120 && termModules.hcia <= 160, '特别模块术语应在 120–160 条：' + termModules.hcia);
else assert.ok(termModules.hcia >= hciaIds.length, '特别模块每课至少应有 1 条术语：' + termModules.hcia);
for (const sc of Object.values(N.scenarios)) {
  const own = glossaryNames.filter((name) => N.glossaryRefs[name][0] === sc.meta.id);
  assert.ok(own.length > 0, '每个课时至少应有 1 条归属术语：' + sc.meta.id);
}
for (const sc of Object.values(N.scenarios)) {
  if (N.moduleOf(sc) !== 'mobile') continue;
  assert.ok((N.faults[sc.meta.id] || []).length > 0, '第二模块每个课时应有排错题：' + sc.meta.id);
  assert.ok((N.fills[sc.meta.id] || []).length > 0, '第二模块每个课时应有状态表填空：' + sc.meta.id);
}
for (const id of hciaIds) {
  const sc = scenarios[id];
  assert.ok(sc.meta.level === '基础' || sc.meta.level === '进阶' || sc.meta.level === '挑战', '特别模块课时应有难度：' + id);
  if ((sc.params || []).length) assert.ok((N.fills[id] || []).length > 0, '特别模块带参课应有状态表填空：' + id);
  for (const task of sc.cli || []) {
    const s = N.cli.create(task);
    task.solution.forEach((line) => N.cli.exec(s, line));
    assert.ok(N.cli.checks(s).every((c) => c.ok), '命令行标准解法应通过：' + task.id);
    const w = N.cli.create(task);
    task.wrong.forEach((line) => N.cli.exec(w, line));
    assert.ok(!N.cli.checks(w).every((c) => c.ok), '命令行错误解法不应通过：' + task.id);
  }
}
const cliLesson = scenarios['hcia-vrp'];
assert.ok(cliLesson && cliLesson.cli.length === 4);
const cliRecord = N.store.sanitize(
  JSON.stringify({ version: 1, courses: { 'hcia-vrp': { cli: { 'vrp-hostname': true, 'no-such-task': true } } } })
);
assert.equal(JSON.stringify(cliRecord.courses['hcia-vrp'].cli), JSON.stringify({ 'vrp-hostname': true }));
const oldRecord = N.store.sanitize(JSON.stringify({ version: 1, courses: { 'hcia-vrp': { step: 1 } } }));
assert.equal(JSON.stringify(oldRecord.courses['hcia-vrp'].cli), '{}');

const arp = scenarios.arp;
assert.ok(N.quiz.check(arp.quiz[0], ' ba-bb BB:00 00-02 '));
assert.ok(!N.quiz.check(arp.quiz[0], 'ff'));
assert.ok(N.quiz.check(arp.concepts[1].check, [3, 1, 0]));
assert.ok(!N.quiz.check(arp.concepts[1].check, [3, 1]));
assert.ok(!N.quiz.check(arp.concepts[2].check, [0, 1, 2, 3, 4]));
const sample = require('../examples/握手序号练习.json');
N.validate(sample, true);
assert.throws(() => N.validate({ ...sample, cli: cliLesson.cli }, true));
assert.throws(() => N.validate({ ...sample, build: 'fake' }, true));
assert.throws(() => N.validate({ ...sample, concepts: [] }, true));
assert.throws(() => N.validate({ ...arp, expected: {} }, false));
const combos = (sc) =>
  (sc.params || []).reduce((a, p) => a.flatMap((v) => p.options.map((o) => ({ ...v, [p.id]: o.id }))), [{}]);
for (const [id, faults] of Object.entries(N.faults)) {
  const sc = scenarios[id];
  for (const fault of faults) {
    const broken = Object.assign(N.defaults(sc), fault.values);
    assert.ok(!N.practice.repaired(fault, broken), fault.id + ' 的故障参数不应已满足修复条件');
    const before = N.build(sc, broken).expected;
    for (const group of fault.fixed) {
      const healed = Object.assign(N.defaults(sc), group);
      assert.ok(N.practice.repaired(fault, healed), fault.id + ' 的修复条件应成立');
      assert.notEqual(N.build(sc, healed).expected, before, fault.id + ' 修好后预期结果应变化');
    }
    assert.ok(N.quiz.check(fault.cause, fault.cause.answer), fault.id + ' 的病因题答案应自洽');
  }
}
for (const [id, fills] of Object.entries(N.fills)) {
  const sc = scenarios[id];
  for (const fill of fills) {
    let resolved = 0;
    for (const combo of combos(sc)) {
      for (const cell of N.practice.fillCells(N.build(sc, combo), fill)) {
        resolved++;
        assert.ok(N.practice.grade([cell], { [cell.id]: cell.answer }).ok, fill.id + ' 的正确答案应判对');
        assert.ok(!N.practice.grade([cell], { [cell.id]: 'wrong' }).ok, fill.id + ' 的错误答案应判错');
        assert.ok(!N.practice.grade([cell], {}).ok, fill.id + ' 的空白应判错');
      }
    }
    assert.ok(resolved, fill.id + ' 至少在一个参数组合下可解析');
  }
}
assert.throws(() =>
  N.validate({ ...arp, params: arp.params.map((p) => ({ ...p, wire: 'no-such-link' })) }, false)
);
N.faults.arp.push({ id: 'bad', values: {}, fixed: [], cause: { type: 'blank', stem: 'x', answer: ['y'], explain: 'z' } });
assert.throws(() => N.validate(arp, false));
N.faults.arp.pop();
console.log('✓ 所有配置的协议结果、快照一致性、独立判分与导入校验通过');
