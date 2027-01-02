(function ({ register, param, preset, node, link, step }) {
  const nodes = [
    node('sw1', 'switch', 'SW1（根）', 0.5, 0.16, null, '00-9A-CD-00-00-01'),
    node('sw2', 'switch', 'SW2', 0.22, 0.42, null, '00-9A-CD-00-00-02'),
    node('sw3', 'switch', 'SW3', 0.78, 0.42, null, '00-9A-CD-00-00-03'),
    node('sw4', 'switch', 'SW4', 0.5, 0.66, null, '00-9A-CD-00-00-04'),
    node('sw5', 'switch', 'SW5', 0.5, 0.88, null, '00-9A-CD-00-00-05'),
  ];
  const links = [link('sw1', 'sw2'), link('sw1', 'sw3'), link('sw2', 'sw4'), link('sw3', 'sw4'), link('sw4', 'sw5')];
  const baseRoles = {
    SW1: 'G0/0/1 指定；G0/0/2 指定',
    SW2: 'G0/0/1 根；G0/0/2 指定',
    SW3: 'G0/0/1 根；G0/0/2 指定',
    SW4: 'G0/0/1 根；G0/0/2 预备；G0/0/3 指定',
    SW5: 'G0/0/1 根',
  };
  const rootRoles = Object.assign({}, baseRoles, { SW2: 'G0/0/1 根；G0/0/2 指定（对端故障）', SW4: 'G0/0/1 故障；G0/0/2 根（原预备）；G0/0/3 指定' });
  const desRoles = Object.assign({}, baseRoles, { SW2: 'G0/0/1 根；G0/0/2 故障', SW4: 'G0/0/1 链路断开；G0/0/2 根（原预备）；G0/0/3 指定' });
  register(
    'hcia',
    'hcia-rstp',
    2,
    'RSTP 的 P/A 收敛',
    'sync',
    'HCIA-Datacom 第 3 章 3.3.4',
    '说出 RSTP 的端口角色与 P/A 机制；判断根端口或指定端口故障时预备端口如何接替',
    'topology',
    [
      [
        'RSTP 的端口角色',
        '[[RSTP]]（快速生成树协议）在根端口、指定端口之外引入[[预备端口]]与备份端口。预备端口作为根端口的备份，备份端口作为指定端口的备份。',
        [
          ['p', '预备端口收到更优 BPDU 时阻塞；当根端口故障时，预备端口可以立即接替成为新的根端口，无需等待转发延迟。'],
          ['table', ['端口角色', '作用'], [['根端口', '非根交换机到根桥的最近端口'], ['指定端口', '网段上向该网段转发的前端端口'], ['预备端口', '根端口的备份，接替根端口'], ['备份端口', '指定端口的备份，接替指定端口']]],
        ],
      ],
      [
        'P/A 快速收敛机制',
        'RSTP 用 Proposal / Agreement 握手代替被动计时：指定端口发出 Proposal，下游根端口同意后立即转发，并把其他端口同步阻塞。',
        [
          ['code', '1. 指定端口发出 Proposal\n2. 下游设备把接收端口设为根端口并阻塞其他端口\n3. 下游设备返回 Agreement\n4. 逐级同步，网络快速收敛'],
          ['note', 'RSTP 中阻塞端口并不丢弃 BPDU，仍持续监听更优的 BPDU。'],
        ],
      ],
      [
        '故障切换',
        '当根端口或指定端口发生故障时，RSTP 让预备端口接替根端口或备份端口接替指定端口，实现快速恢复；本例 SW4 的根端口与 SW2 的指定端口故障两种情况都观察预备端口接替。',
        [
          ['p', 'SW1 为根，SW4 经 SW2 到达根桥，SW4 的 G0/0/2（连 SW3）是预备端口；当 SW2–SW4 链路故障时，SW4 把 G0/0/2 提升为根端口。'],
        ],
      ],
    ],
    {
      proto: 'ip',
      meta: { level: '挑战', mixNote: '本课以故障场景切换观察 RSTP 端口角色变化，不设链路槽位。' },
      params: [param('fail', '故障场景', [['none', '无故障'], ['root', 'SW4 根端口故障'], ['designated', 'SW2 指定端口故障']])],
      presets: [preset('根端口故障', { fail: 'root' }), preset('指定端口故障', { fail: 'designated' })],
      expected: {
        none: '无故障：SW4 的 G0/0/1 为根端口，G0/0/2 为预备端口，RSTP 通过 P/A 快速收敛。',
        root: 'SW4 的根端口 G0/0/1 故障，预备端口 G0/0/2 接替成为新的根端口，网络通过 SW1–SW3–SW4 恢复连通。',
        designated: 'SW2 的指定端口 G0/0/2 故障，SW4 的根端口失效，G0/0/2 接替成为根端口，经 SW3 到达根桥。',
      },
      build(p) {
        const f = p.fail;
        const finalRoles = f === 'root' ? rootRoles : f === 'designated' ? desRoles : baseRoles;
        const rolesAt = (phase) => (phase === 0 ? baseRoles : phase === 1 ? Object.assign({}, baseRoles, { SW4: f === 'none' ? baseRoles.SW4 : 'G0/0/1 故障（等待接替）' }) : finalRoles);
        const offLink = (id) => (f !== 'none' && id === 'sw2-sw4' ? true : false);
        const st = (phase, event, result) => ({ '端口角色': rolesAt(phase), '收敛状态': { 故障点: f === 'root' ? 'SW4 根端口 G0/0/1' : f === 'designated' ? 'SW2 指定端口 G0/0/2' : '无', 触发事件: event, 收敛结果: result } });
        return {
          topology: { nodes, links: links.map((l) => Object.assign({}, l, { off: offLink(l.id) })) },
          steps: [
            step('初始角色', 'RSTP 收敛后的端口角色', 'SW1 为根桥。SW4 经 SW2 到达根桥，G0/0/1 是根端口；经 SW3 的路径开销相同但 SW3 的桥 ID 较大，因此 G0/0/2 成为预备端口。', st(0, '初始收敛完成', '全部端口按角色工作'), null, { highlight: ['sw1', 'sw2', 'sw3', 'sw4'] }),
            step('故障发生', f === 'none' ? '无故障，保持转发' : f === 'root' ? 'SW4 根端口故障' : 'SW2 指定端口故障', f === 'none' ? '所有链路正常，SW4 继续使用根端口 G0/0/1 转发，G0/0/2 保持预备状态监听 BPDU。' : f === 'root' ? 'SW4 的 G0/0/1 检测到链路故障，根端口失效；SW4 立即比较当前预备端口收到的 BPDU。' : 'SW2 连接 SW4 的指定端口 G0/0/2 故障，SW4 的根端口 G0/0/1 随之失去链路。', st(1, f === 'none' ? '链路正常' : '端口故障', f === 'none' ? '无需切换' : '准备切换'), null, { highlight: f === 'none' ? ['sw1', 'sw2', 'sw3', 'sw4', 'sw5'] : ['sw2', 'sw4', 'sw2-sw4'] }),
            step('重新收敛', f === 'none' ? '网络保持收敛' : '预备端口接替根端口', f === 'none' ? '根桥与各端口角色保持不变。' : 'SW4 的预备端口 G0/0/2 收到来自 SW3 的更优 BPDU，立即提升为根端口并开始转发；SW4 经 SW3 到达根桥 SW1，网络恢复连通。', st(2, f === 'none' ? '保持收敛' : 'P/A 快速收敛', f === 'none' ? '角色不变' : 'SW4 改用 G0/0/2 作为根端口'), null, { highlight: ['sw3', 'sw4', 'sw3-sw4'] }),
          ],
        };
      },
    }
  );
})(NetViz.data);
