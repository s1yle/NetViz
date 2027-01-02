(function ({ register, param, preset, node, link, step }) {
  const nodes = [
    node('sw1', 'switch', 'SW1', 0.5, 0.2, null, '00-9A-CD-00-00-01'),
    node('sw2', 'switch', 'SW2', 0.2, 0.6, null, '00-9A-CD-00-00-02'),
    node('sw3', 'switch', 'SW3', 0.8, 0.6, null, '00-9A-CD-00-00-03'),
    node('sw4', 'switch', 'SW4', 0.5, 0.88, null, '00-9A-CD-00-00-04'),
  ];
  const links = [link('sw1', 'sw2'), link('sw1', 'sw3'), link('sw2', 'sw3'), link('sw3', 'sw4')];
  const B = { sw1: '32768.00-9A-CD-00-00-01', sw2: '32768.00-9A-CD-00-00-02', sw3: '32768.00-9A-CD-00-00-03', sw4: '32768.00-9A-CD-00-00-04' };
  const NAME = { sw1: 'SW1', sw2: 'SW2', sw3: 'SW3', sw4: 'SW4' };
  function compute(root, costCase) {
    const E = [
      { id: 'sw1-sw2', a: 'sw1', b: 'sw2', pa: 'G0/0/1', pb: 'G0/0/1', cost: costCase === 'low' ? 19 : 100 },
      { id: 'sw1-sw3', a: 'sw1', b: 'sw3', pa: 'G0/0/2', pb: 'G0/0/1', cost: 19 },
      { id: 'sw2-sw3', a: 'sw2', b: 'sw3', pa: 'G0/0/2', pb: 'G0/0/2', cost: 19 },
      { id: 'sw3-sw4', a: 'sw3', b: 'sw4', pa: 'G0/0/3', pb: 'G0/0/1', cost: 19 },
    ];
    const names = ['sw1', 'sw2', 'sw3', 'sw4'], cost = {}, done = {};
    names.forEach((n) => (cost[n] = Infinity));
    cost[root] = 0;
    for (let k = 0; k < 4; k++) {
      let u = null;
      names.forEach((n) => {
        if (!done[n] && (u === null || cost[n] < cost[u])) u = n;
      });
      done[u] = true;
      E.forEach((e) => {
        if (e.a === u && cost[e.b] > cost[u] + e.cost) cost[e.b] = cost[u] + e.cost;
        if (e.b === u && cost[e.a] > cost[u] + e.cost) cost[e.a] = cost[u] + e.cost;
      });
    }
    const rp = {};
    names.forEach((n) => {
      if (n === root) return;
      let best = null;
      E.forEach((e) => {
        let other = null, port = null;
        if (e.a === n) { other = e.b; port = e.pa; } else if (e.b === n) { other = e.a; port = e.pb; }
        if (!other) return;
        if (Math.abs(cost[n] - (cost[other] + e.cost)) < 1e-9) {
          const key = [cost[other], B[other]];
          if (!best || key[0] < best.key[0] || (key[0] === best.key[0] && key[1] < best.key[1])) best = { key, port };
        }
      });
      rp[n] = best ? best.port : null;
    });
    const role = {};
    E.forEach((e) => {
      const cmp = cost[e.a] < cost[e.b] ? -1 : cost[e.a] > cost[e.b] ? 1 : B[e.a] < B[e.b] ? -1 : 1;
      role[e.a + '|' + e.pa] = rp[e.a] === e.pa ? '根端口' : cmp < 0 ? '指定端口' : '预备端口（阻塞）';
      role[e.b + '|' + e.pb] = rp[e.b] === e.pb ? '根端口' : cmp > 0 ? '指定端口' : '预备端口（阻塞）';
    });
    const ports = { sw1: ['G0/0/1', 'G0/0/2'], sw2: ['G0/0/1', 'G0/0/2'], sw3: ['G0/0/1', 'G0/0/2', 'G0/0/3'], sw4: ['G0/0/1'] };
    const summary = {};
    names.forEach((n) => {
      summary[n] = ports[n].map((p) => p + ' ' + role[n + '|' + p]).join('；');
    });
    return { root, cost, summary };
  }
  const combos = {};
  ['sw1', 'sw2', 'sw3'].forEach((r) => ['low', 'high'].forEach((c) => {
    const res = compute(r, c);
    combos[r + '|' + c] = {
      res,
      text: '根桥为 ' + NAME[r] + '。端口角色：SW1 ' + res.summary.sw1 + '；SW2 ' + res.summary.sw2 + '；SW3 ' + res.summary.sw3 + '；SW4 ' + res.summary.sw4 + '。',
    };
  }));
  register(
    'hcia',
    'hcia-stp',
    2,
    'STP 选举与端口状态',
    'sync',
    'HCIA-Datacom 第 3 章 3.3.1–3.3.3',
    '按流程完成根桥选举、根端口与指定端口选择；判断哪个端口被阻塞以及链路开销对选路的影响',
    'topology',
    [
      [
        'STP 的作用',
        '[[生成树协议]]（STP）通过阻塞冗余端口把有环的交换网络变成无环的树形结构，避免广播风暴与 MAC 地址表震荡。',
        [
          ['p', '环路中广播帧会被无限泛洪，交换机反复学习同一 MAC 的不同端口，导致网络瘫痪。STP 阻塞部分端口，只保留一条主用路径。'],
          ['ul', ['根桥：桥 ID 最小的交换机。', '根端口：每台非根交换机上通往根桥开销最小的端口。', '指定端口：每个网段上负责向该网段转发的前端端口。', '阻塞端口：既不是根端口也不是指定端口的端口，处于丢弃状态。'],
          ],
        ],
      ],
      [
        '选举流程',
        '先比较桥 ID（优先级 + MAC）选出根桥；非根交换机计算到根桥的开销选择[[根端口]]；每个网段比较根路径开销选出指定端口；剩下的端口被阻塞。',
        [
          ['p', '本例 SW1–SW2 链路开销由参数决定为 19 或 100，其余链路开销均为 19。桥 ID 为 32768 加 MAC 地址。'],
          ['table', ['比较项', '比较规则'], [['根桥', '桥 ID 最小'], ['根路径开销', '到根桥累计开销最小'], ['根端口', '本地到根开销最小的端口'], ['指定端口', '网段上根路径开销较小一端']]],
        ],
      ],
      [
        '端口状态机',
        'STP 端口经历阻塞、侦听、学习、转发四个状态，收敛较慢；RSTP 在端口角色之外引入预备端口与备份端口，并支持快速收敛。',
        [
          ['table', ['状态', '接收 BPDU', '发送 BPDU', '学习 MAC', '转发数据'], [
            ['阻塞', '是', '否', '否', '否'],
            ['侦听', '是', '是', '否', '否'],
            ['学习', '是', '是', '是', '否'],
            ['转发', '是', '是', '是', '是'],
          ]],
        ],
      ],
    ],
    {
      proto: 'ip',
      meta: { level: '挑战', mixNote: '本课切换根桥与链路开销观察端口角色，不设链路槽位。' },
      params: [
        param('root', '根桥候选', [['sw1', 'SW1 为根'], ['sw2', 'SW2 为根'], ['sw3', 'SW3 为根']]),
        param('cost', 'SW1–SW2 链路开销', [['low', '19'], ['high', '100']]),
      ],
      presets: [preset('SW1 为根', { root: 'sw1', cost: 'low' }), preset('开销 100 改变选路', { root: 'sw1', cost: 'high' })],
      expected: Object.fromEntries(Object.entries(combos).map(([k, v]) => [k, v.text])),
      build(p) {
        const c = combos[p.root + '|' + p.cost], res = c.res;
        const rolesAt = (phase) =>
          phase === 0
            ? { SW1: '待选举', SW2: '待选举', SW3: '待选举', SW4: '待选举' }
            : { SW1: res.summary.sw1, SW2: res.summary.sw2, SW3: res.summary.sw3, SW4: res.summary.sw4 };
        const st = (phase, note) => ({ 'STP 状态': { 根桥: NAME[res.root], 阶段: note }, '端口角色': rolesAt(phase), '根路径开销': { SW1: String(res.cost.sw1 || 0), SW2: String(res.cost.sw2), SW3: String(res.cost.sw3), SW4: String(res.cost.sw4) } });
        return {
          topology: { nodes, links },
          steps: [
            step('选举根桥', '比较桥 ID 选出根桥', '桥 ID = 优先级 32768 + MAC 地址。四台交换机中 ' + NAME[res.root] + ' 的桥 ID 最小，当选根桥，其他交换机把根 ID 更新为 ' + B[res.root] + '。', st(0, '根桥选举完成'), null, { highlight: [res.root, 'sw1', 'sw2', 'sw3', 'sw4'] }),
            step('选择端口角色', '按根路径开销选出根端口与指定端口', combos[p.root + '|' + p.cost].text, st(1, '根端口与指定端口已确定'), null, { highlight: ['sw1-sw2', 'sw1-sw3', 'sw2-sw3', 'sw3-sw4'], linkTags: { 'sw1-sw2': p.cost === 'high' ? '开销 100' : '开销 19' } }),
            step('阻塞冗余端口', '阻塞多余端口形成无环树', '既不是根端口也不是指定端口的端口成为预备端口并进入阻塞状态，不再转发数据帧，只接收 BPDU。此时网络逻辑上无环。', st(2, '端口阻塞完成'), null, { highlight: [res.root] }),
          ],
        };
      },
    }
  );
})(NetViz.data);
