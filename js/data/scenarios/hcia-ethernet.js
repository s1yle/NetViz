(function ({ register, param, preset, node, link, packet, inspector, step }) {
  const cfg = {
    coax: { label: '同轴电缆总线', hubType: 'block', hubLabel: '同轴总线', domains: '1 个冲突域', result: '发生冲突，数据损坏需重发', note: '共享同一条总线，任意两台同时发送都会冲突' },
    hub: { label: '集线器星型', hubType: 'block', hubLabel: '集线器 Hub', domains: '1 个冲突域', result: '发生冲突，数据损坏需重发', note: '集线器工作在物理层，所有端口属于同一冲突域' },
    switch: { label: '交换机星型', hubType: 'switch', hubLabel: '交换机 SW1', domains: '3 个独立冲突域', result: '可同时发送，互不冲突', note: '交换机每个端口是独立冲突域，按 MAC 表转发' },
  };
  const nodes = (d) => [
    node('pc1', 'pc', 'PC1', 0.14, 0.3, '192.168.1.10', '00-9A-CD-00-00-01'),
    node('pc2', 'pc', 'PC2', 0.14, 0.72, '192.168.1.20', '00-9A-CD-00-00-02'),
    node('pc3', 'pc', 'PC3', 0.86, 0.3, '192.168.1.30', '00-9A-CD-00-00-03'),
    node('hub', d.hubType, d.hubLabel, 0.5, 0.52, null, '00-9A-CD-00-00-0A'),
  ];
  const links = [link('pc1', 'hub'), link('pc2', 'hub'), link('pc3', 'hub')];
  register(
    'hcia',
    'hcia-ethernet',
    2,
    '共享以太网与冲突域',
    'network',
    'HCIA-Datacom 第 3 章 3.1.1',
    '区分同轴电缆、集线器与交换机环境下的冲突域；说明 CSMA/CD 与交换机端口隔离冲突的作用',
    'topology',
    [
      [
        '共享介质以太网',
        '早期以太网用同轴电缆组成总线型拓扑，所有站点共享同一传输介质。任意两个站点同时发送信号就会叠加，产生冲突。',
        [
          ['p', '共享介质上需要通过 [[CSMA/CD]] 先听后发、边发边听，检测到冲突后随机退避重发。'],
          ['ul', ['同轴电缆（10BASE5、10BASE2）构成总线型以太网。', '所有终端共享带宽，同一时刻只能有一个站发送。', '距离越远、站点越多，冲突概率越高。'],
          ],
        ],
      ],
      [
        '集线器与冲突域',
        '[[集线器]]工作在物理层，把收到的信号向所有端口转发，所以连接在集线器上的所有设备仍处于同一个[[冲突域]]。',
        [
          ['p', '集线器组成的星型以太网看起来是星型布线，逻辑上仍是共享介质：每个时刻只能有一个端口发送成功。'],
          ['note', '冲突域是会发生冲突的最小范围；集线器不隔离冲突域。'],
        ],
      ],
      [
        '交换机隔离冲突域',
        '[[交换机]]的每个端口都是独立的冲突域，端口所连设备可以同时发送数据；交换机按 [[MAC 地址表]]在端口间转发帧。',
        [
          ['table', ['组网方式', '冲突域数量', '同时发送结果'], [
            ['同轴电缆总线', '1 个', '冲突'],
            ['集线器星型', '1 个', '冲突'],
            ['交换机星型', '每个端口各 1 个', '互不冲突'],
          ]],
          ['note', '交换机隔离冲突域但不隔离广播域，广播帧仍会泛洪到同一 VLAN 的其他端口。'],
        ],
      ],
    ],
    {
      proto: 'ip',
      meta: { level: '基础', mixNote: '本课按介质类型切换中心设备（总线 / 集线器 / 交换机），不设链路槽位。' },
      params: [param('media', '组网介质', [['coax', '同轴电缆总线'], ['hub', '集线器'], ['switch', '交换机']])],
      presets: [preset('集线器冲突', { media: 'hub' }), preset('交换机隔离', { media: 'switch' })],
      expected: {
        coax: '同轴电缆总线中所有设备共享介质，只有 1 个冲突域，同时发送会发生冲突。',
        hub: '集线器所有端口属于 1 个冲突域，两台主机同时发送会发生冲突。',
        switch: '交换机每个端口是独立冲突域，多台主机可同时发送而互不冲突。',
      },
      build(p) {
        const d = cfg[p.media];
        const isSwitch = p.media === 'switch';
        const m = (txt) => inspector('以太网帧', [['源 MAC', txt], ['目的 MAC', '00-9A-CD-00-00-03'], ['类型', '0x0800'], ['数据', 'IP 数据包']]);
        const st = (phase, result) => ({ 冲突域: { 组网介质: d.label, 冲突域数量: d.domains, 当前阶段: phase, 同时发送结果: result } });
        const steps = [
          step('组网形态', d.label + ' 连接三台主机', d.note + '。三台主机分别连接中心设备的三个端口。', st('连接就绪', '尚未发送'), null, { highlight: ['hub', 'pc1', 'pc2', 'pc3'] }),
          step('同时发送', 'PC1 与 PC2 同时发送帧', isSwitch ? 'PC1 的帧从 G0/0/1 进入，PC2 的帧从 G0/0/2 进入，交换机为每个端口提供独立冲突域，两帧可以同时被接收。' : 'PC1 与 PC2 的帧在同一共享介质上传播，信号叠加产生冲突，两帧都被破坏。', st('同时发送', isSwitch ? '互不影响，分别接收' : '信号叠加产生冲突'), isSwitch ? null : inspector('冲突', [['冲突域', '1 个共享介质'], ['结果', '两帧均损坏'], ['处理', 'CSMA/CD 退避重发']]), { highlight: ['pc1', 'pc2', 'hub'], packets: isSwitch ? [packet('pc1-hub', 'PC1 → SW', 'ip'), packet('pc2-hub', 'PC2 → SW', 'ip')] : [packet('pc1-hub', 'PC1 信号', 'ip'), packet('pc2-hub', 'PC2 信号', 'ip')] }),
          step('转发结果', isSwitch ? '交换机按 MAC 表分别转发' : '冲突后等待重传', isSwitch ? '交换机学习源 MAC，查目的 MAC 表后只从对应端口转发，三个端口可同时工作。' : '冲突发生后主机执行二进制指数退避，随机等待一段时间再重新发送。', st('结果', d.result), isSwitch ? m('00-9A-CD-00-00-01') : null, { highlight: isSwitch ? ['hub', 'pc3'] : ['hub'], packets: isSwitch ? [packet('pc3-hub', '转发给 PC3', 'ip', true)] : [] }),
        ];
        return { topology: { nodes: nodes(d), links }, steps };
      },
    }
  );
})(NetViz.data);
