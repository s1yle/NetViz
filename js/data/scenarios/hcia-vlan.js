(function ({ register, param, preset, node, link, packet, step }) {
  const nodes = [
    node('pc1', 'pc', 'PC1', 0.1, 0.25, '192.168.10.1', '00-9A-CD-00-00-01'),
    node('pc2', 'pc', 'PC2', 0.1, 0.78, '192.168.20.1', '00-9A-CD-00-00-02'),
    node('pc3', 'pc', 'PC3', 0.38, 0.15, '192.168.10.2', '00-9A-CD-00-00-03'),
    node('pc4', 'pc', 'PC4', 0.38, 0.86, '192.168.20.2', '00-9A-CD-00-00-04'),
    node('sw1', 'switch', 'SW1', 0.27, 0.52, null, '00-9A-CD-00-00-0A'),
    node('sw2', 'switch', 'SW2', 0.66, 0.52, null, '00-9A-CD-00-00-0B'),
    node('srv', 'server', '服务器', 0.9, 0.78, '192.168.20.100', '00-9A-CD-00-00-05'),
  ];
  const links = [link('pc1', 'sw1'), link('pc2', 'sw1'), link('pc3', 'sw1'), link('pc4', 'sw1'), link('sw1', 'sw2'), link('sw2', 'srv')];
  const plans = {
    dept: { label: '按部门划分', v10: 'PC1、PC3（市场部）', v20: 'PC2、PC4（财务部）', isolate: '同部门互通，跨部门二层隔离', sw1: 'G0/0/1、G0/0/2 属于 VLAN 10；G0/0/3、G0/0/4 属于 VLAN 20', sw2: 'G0/0/1、G0/0/2 透传 VLAN 10 与 20' },
    port: { label: '按端口划分', v10: 'SW1 的 G0/0/1、G0/0/2（PC1、PC2）', v20: 'SW1 的 G0/0/3、G0/0/4（PC3、PC4）', isolate: '同一交换机不同端口划分到不同 VLAN', sw1: 'G0/0/1、G0/0/2 属于 VLAN 10；G0/0/3、G0/0/4 属于 VLAN 20', sw2: '只透传，不接终端' },
    service: { label: '按业务划分', v10: '办公终端 PC1–PC4', v20: '服务器区（服务器）', isolate: '办公与服务器隔离，便于安全策略控制', sw1: 'G0/0/1–G0/0/4 属于 VLAN 10', sw2: 'G0/0/2 连接服务器属于 VLAN 20' },
  };
  register(
    'hcia',
    'hcia-vlan',
    2,
    'VLAN 与广播域',
    'layer',
    'HCIA-Datacom 第 3 章 3.4.1–3.4.2',
    '说出 VLAN 的作用与划分方式；判断不同 VLAN 之间的广播域隔离与通信需求',
    'topology',
    [
      [
        '为什么需要 VLAN',
        '[[虚拟局域网]]（VLAN）把一台或多台交换机上的端口在逻辑上划分成多个广播域。不同 VLAN 之间二层隔离，同一 VLAN 内可以二层互通。',
        [
          ['p', '不使用 VLAN 时，整个交换网络是一个广播域，广播帧会泛洪到所有端口，既浪费带宽又不利于隔离部门流量。'],
          ['ul', ['VLAN 隔离广播域，提高安全性。', '按部门、端口或业务灵活划分用户组。', '减少广播风暴的影响范围，便于管理。'],
          ],
        ],
      ],
      [
        'VLAN 的划分方式',
        '常见划分方式有按端口、按部门 / 业务规划、基于 MAC 等方式；园区网最常用的是把端口静态加入指定 VLAN。',
        [
          ['table', ['划分方式', '划分依据', '特点'], [
            ['按端口划分', '交换机端口', '配置直观，主机换端口需改配置'],
            ['按业务 / 部门划分', '组织或业务规划', '便于管理与策略划分'],
            ['基于 MAC', '主机 MAC 地址', '移动灵活但维护表项多'],
          ]],
          ['note', 'VLAN ID 取值范围 1–4094，其中 VLAN 1 是默认 VLAN。'],
        ],
      ],
      [
        'VLAN 间的通信',
        '不同 VLAN 之间默认不能二层互通，需要经过三层设备（路由器或三层交换机 [[VLANIF 接口]]）转发；同 VLAN 内由交换机二层转发。',
        [
          ['p', '例如 VLAN 10 的 PC1 要访问 VLAN 20 的服务器，必须配置 VLAN 间路由；如果只做二层隔离，两个 VLAN 互不可达。'],
          ['code', 'VLAN 10：PC1、PC3\nVLAN 20：PC2、PC4、服务器\n同一 VLAN 内二层转发，跨 VLAN 需三层路由'],
        ],
      ],
    ],
    {
      proto: 'ip',
      meta: { level: '进阶', mixNote: '本课按 VLAN 划分方式切换主机分组，不设链路槽位。' },
      params: [param('vlan', '划分方式', [['dept', '按部门划分'], ['port', '按端口划分'], ['service', '按业务划分']])],
      presets: [preset('按业务划分', { vlan: 'service' })],
      expected: {
        dept: '按部门划分：市场部 PC1、PC3 属于 VLAN 10，财务部 PC2、PC4 属于 VLAN 20，两个广播域二层隔离。',
        port: '按端口划分：SW1 的 G0/0/1、G0/0/2 属于 VLAN 10，G0/0/3、G0/0/4 属于 VLAN 20，形成两个广播域。',
        service: '按业务划分：办公终端 PC1–PC4 属于 VLAN 10，服务器属于 VLAN 20，办公与服务器域隔离。',
      },
      build(p) {
        const d = plans[p.vlan];
        const vlanTable = { 'SW1 VLAN 10': d.v10, 'SW1 VLAN 20': d.v20, 'SW2 配置': d.sw2 };
        const st = (phase, note) => ({ 'VLAN 表': vlanTable, '广播域': { 划分方式: d.label, 当前阶段: phase, 广播域数量: '2 个', 隔离效果: note } });
        const domains = p.vlan === 'dept' ? ['PC1、PC3（VLAN 10）', 'PC2、PC4（VLAN 20）'] : p.vlan === 'port' ? ['PC1、PC2（VLAN 10）', 'PC3、PC4（VLAN 20）'] : ['PC1–PC4（VLAN 10）', '服务器（VLAN 20）'];
        return {
          topology: { nodes, links },
          steps: [
            step('创建 VLAN', '在交换机上创建 VLAN', '在系统视图执行 vlan batch 10 20 创建两个 VLAN。VLAN 表记录每个 VLAN 包含的端口与成员。', st('创建 VLAN', '待划分端口'), null, { highlight: ['sw1', 'sw2'] }),
            step('端口加入 VLAN', '把端口划入对应的 VLAN', d.sw1 + '；' + d.sw2 + '。此时交换机按 VLAN 隔离转发。', st('端口加入 VLAN', '按 VLAN 隔离转发'), null, { highlight: ['sw1', 'sw2'] }),
            step('广播域隔离', '观察广播域与通信范围', d.label + '后形成两个广播域：' + domains[0] + ' 与 ' + domains[1] + '。' + d.isolate + '。', st('广播域隔离完成', d.isolate), null, { highlight: ['sw1', 'sw2'], packets: [packet('sw1-sw2', '广播帧（仅本 VLAN）', 'arp')] }),
          ],
        };
      },
    }
  );
})(NetViz.data);
