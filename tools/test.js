// Run with node tools/test.js. No package installation or browser required.
'use strict';
const assert = require('node:assert/strict');
const N = require('./check-scenarios.js');
const scenarios = N.scenarios;
assert.equal(Object.keys(scenarios).length, 11);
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
      n = +p.ip;
    const result = last(rows).state['地址计算'];
    assert.equal(result['网络地址'], '192.168.1.' + (n & mask));
    assert.equal(result['广播地址'], '192.168.1.' + (n | (255 ^ mask)));
    assert.equal(result['可用主机'], 254 - mask);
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
    run[id](config, s);
    tested++;
  }
  const strings = [...sc.concepts.map((c) => c.explain), ...steps(id, N.defaults(sc)).map((s) => s.explain)];
  for (const text of strings) for (const [, name] of text.matchAll(/\[\[(.+?)\]\]/g)) assert.ok(N.glossary[name], name);
}
assert.equal(tested, 68);
const arp = scenarios.arp;
assert.ok(N.quiz.check(arp.quiz[0], ' ba-bb BB:00 00-02 '));
assert.ok(!N.quiz.check(arp.quiz[0], 'ff'));
assert.ok(N.quiz.check(arp.concepts[1].check, [3, 1, 0]));
assert.ok(!N.quiz.check(arp.concepts[1].check, [3, 1]));
assert.ok(!N.quiz.check(arp.concepts[2].check, [0, 1, 2, 3, 4]));
const sample = require('../examples/握手序号练习.json');
N.validate(sample, true);
assert.throws(() => N.validate({ ...sample, build: 'fake' }, true));
assert.throws(() => N.validate({ ...sample, concepts: [] }, true));
assert.throws(() => N.validate({ ...arp, expected: {} }, false));
console.log('✓ 所有配置的协议结果、快照一致性、独立判分与导入校验通过');
