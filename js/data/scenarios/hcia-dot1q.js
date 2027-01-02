(function ({ register, param, preset, node, link, packet, inspector, step }) {
  const nodes = [
    node('pc1', 'pc', 'PC1（VLAN 8）', 0.12, 0.3, '192.168.8.10', '00-9A-CD-00-00-01'),
    node('pc2', 'pc', 'PC2（VLAN 17）', 0.12, 0.72, '192.168.17.10', '00-9A-CD-00-00-02'),
    node('sw1', 'switch', 'SW1', 0.38, 0.5, null, '00-9A-CD-00-00-0A'),
    node('sw2', 'switch', 'SW2', 0.66, 0.5, null, '00-9A-CD-00-00-0B'),
    node('pc3', 'pc', 'PC3（VLAN 8）', 0.9, 0.26, '192.168.8.20', '00-9A-CD-00-00-03'),
    node('srv', 'server', '服务器（VLAN 17）', 0.9, 0.74, '192.168.17.100', '00-9A-CD-00-00-05'),
  ];
  const links = [link('pc1', 'sw1'), link('pc2', 'sw1'), link('sw1', 'sw2'), link('sw2', 'pc3'), link('sw2', 'srv')];
  const outcome = (mode, pvid) => {
    if (mode === 'access') return pvid === '8' ? { allowed: '仅 VLAN 8', action: '剥离标签，以 untagged 发出', tagged: false } : { allowed: '仅 VLAN 17', action: 'VLAN 8 帧被丢弃（PVID 决定端口只属于 VLAN 17）', tagged: false, drop: true };
    if (mode === 'trunk') return pvid === '8' ? { allowed: '8、17', action: 'VLAN 8 等于 PVID，剥离标签后 untagged 发出', tagged: false } : { allowed: '8、17', action: 'VLAN 8 与 PVID 17 不同，保留 802.1Q 标签（VID 8）发出', tagged: true };
    return pvid === '8' ? { allowed: 'untagged 8；tagged 17', action: 'VLAN 8 在 untagged 列表，剥离标签发出', tagged: false } : { allowed: 'untagged 17；tagged 8', action: 'VLAN 8 不在 untagged 列表，带 VID 8 标签发出', tagged: true };
  };
  const names = { access: 'Access', trunk: 'Trunk', hybrid: 'Hybrid' };
  register(
    'hcia',
    'hcia-dot1q',
    2,
    '802.1Q 标签与端口模式',
    'box',
    'HCIA-Datacom 第 3 章 3.4.1、3.4.3',
    '读懂 802.1Q 标签字段；判断 Access / Trunk / Hybrid 端口在出方向如何处理标签与 PVID',
    'topology',
    [
      [
        '802.1Q 标签结构',
        '[[IEEE 802.1Q]] 在以太网帧的源 MAC 与类型字段之间插入 4 字节 [[VLAN 标签]]：TPID 2 字节（0x8100）、PRI 3 位、CFI 1 位、VID 12 位。',
        [
          ['p', 'VID 取值范围 0–4095，可用 1–4094。带标签的帧只在 Trunk / Hybrid 链路上传输，终端网卡通常不识别标签。'],
          ['table', ['字段', '长度', '作用'], [['TPID', '16 位', '固定 0x8100，标识 802.1Q 标签'], ['PRI', '3 位', '优先级，用于 QoS'], ['CFI', '1 位', '经典格式指示'], ['VID', '12 位', 'VLAN ID']]],
        ],
      ],
      [
        '端口的 PVID 与标签处理',
        '[[Access 端口]]只属于一个 VLAN，入向未打标帧加上该 VLAN 的标签，出向剥离标签；[[Trunk 端口]]可透传多个 VLAN，只有 VID 等于 PVID 的帧在出向剥离标签。',
        [
          ['p', 'Hybrid 端口可以灵活配置哪些 VLAN 的帧带标签、哪些不带标签发出。PVID 决定入向未打标帧属于哪个 VLAN。'],
          ['code', 'Access：port link-type access / port default vlan 8\nTrunk：port link-type trunk / port trunk allow-pass vlan 8 17 / port trunk pvid vlan 8\nHybrid：port link-type hybrid / port hybrid pvid vlan 8 / port hybrid untagged vlan 8'],
        ],
      ],
      [
        '本例出方向分析',
        'PC1 属于 VLAN 8，发出的未打标帧从 SW1 的 G0/0/1 进入并被加上 VID 8 标签，随后需要从 G0/0/3 发往 SW2，观察不同链路类型与 PVID 下的出向处理。',
        [
          ['p', '当出端口为 Trunk 或 Hybrid 时，帧是否携带标签取决于 VLAN ID 是否等于 PVID（Trunk）或所在 tagged / untagged 列表（Hybrid）。'],
          ['note', '本例 PC2 属于 VLAN 17，仅作为对照主机，不参与 PC1 的帧转发。'],
        ],
      ],
    ],
    {
      proto: 'ip',
      meta: { level: '挑战', mixNote: '本课按端口链路类型与 PVID 切换出向处理，不设链路槽位。' },
      params: [
        param('mode', 'SW1 G0/0/3 链路类型', [['access', 'Access'], ['trunk', 'Trunk'], ['hybrid', 'Hybrid']]),
        param('pvid', 'SW1 G0/0/3 PVID', [['8', 'VLAN 8'], ['17', 'VLAN 17']]),
      ],
      presets: [preset('Trunk PVID 不同', { mode: 'trunk', pvid: '17' }), preset('Access 丢弃', { mode: 'access', pvid: '17' })],
      expected: {
        'access|8': 'Access 端口 PVID 8：帧剥离标签后 untagged 发出，属于 VLAN 8。',
        'access|17': 'Access 端口只属于 VLAN 17：VLAN 8 的帧被丢弃，无法通过。',
        'trunk|8': 'Trunk PVID 8：VLAN 8 等于 PVID，剥离标签后 untagged 发出。',
        'trunk|17': 'Trunk PVID 17：VLAN 8 与 PVID 不同，保留 802.1Q 标签（VID 8）发出。',
        'hybrid|8': 'Hybrid 的 untagged 列表含 VLAN 8：剥离标签发出。',
        'hybrid|17': 'Hybrid 只有 VLAN 17 untagged：VLAN 8 帧带 VID 8 标签发出。',
      },
      build(p) {
        const o = outcome(p.mode, p.pvid);
        const st = (phase, result, label) => ({ '端口表': { 端口: 'SW1 G0/0/3', 链路类型: names[p.mode], PVID: 'VLAN ' + p.pvid, '允许 VLAN': o.allowed }, '帧处理': { '入向 VLAN': 'VLAN 8', 当前阶段: phase, 出向处理: result, 帧标签: label } });
        const taggedLabel = o.tagged ? '带 802.1Q 标签（VID 8）' : o.drop ? '被丢弃' : 'untagged';
        const frame = o.tagged
          ? inspector('802.1Q 帧', [['目的 MAC', '00-9A-CD-00-00-0B'], ['源 MAC', '00-9A-CD-00-00-0A'], ['TPID', '0x8100'], ['PRI', 0], ['CFI', 0], ['VID', 8], ['类型', '0x0800']])
          : inspector('以太网帧', [['目的 MAC', '00-9A-CD-00-00-0B'], ['源 MAC', '00-9A-CD-00-00-0A'], ['类型', '0x0800'], ['数据', 'IP 数据包']]);
        return {
          topology: { nodes, links },
          steps: [
            step('接收未打标帧', 'PC1 发出未打标帧', 'PC1 属于 VLAN 8，发出的以太网帧不带 VLAN 标签，从 SW1 的 G0/0/1 进入，SW1 按该端口 PVID 给帧加上 VID 8 的标签。', st('接收并打标', '入向加上 VID 8 标签', '接入侧 untagged'), inspector('以太网帧', [['源 MAC', '00-9A-CD-00-00-01'], ['目的 MAC', '00-9A-CD-00-00-0B'], ['VLAN', '入向按 PVID 8 打标']]), { highlight: ['pc1', 'sw1', 'pc1-sw1'], packets: [packet('pc1-sw1', 'untagged 帧', 'ip')] }),
            step('查找出端口', '按 VLAN 与 MAC 表选择出接口', 'SW1 学习源 MAC 并确定帧属于 VLAN 8，目的 MAC 位于 SW2 侧，因此从 G0/0/3 发往 SW2。G0/0/3 当前为 ' + names[p.mode] + ' 类型，PVID 为 VLAN ' + p.pvid + '。', st('查表转发', '从 G0/0/3 发出', taggedLabel), null, { highlight: ['sw1', 'sw1-sw2'] }),
            step('出向标签处理', names[p.mode] + ' 端口处理标签', o.action + '。', st('出向处理完成', o.action, taggedLabel), frame, { highlight: ['sw1', 'sw1-sw2', 'sw2'], packets: o.drop ? [] : [packet('sw1-sw2', o.tagged ? '带 VID 8 标签' : 'untagged 帧', 'ip')] }),
          ],
        };
      },
      cli: [
        {
          id: 'hcia-dot1q-cli',
          title: '配置 Access 与 Trunk 端口',
          brief: '在 SW1 上创建 VLAN 8、17；把 G0/0/1 配为 Access 并加入 VLAN 8；把 G0/0/3 配为 Trunk，允许 VLAN 8 与 17 通过，PVID 设为 VLAN 8。',
          device: 'SW1',
          views: { user: '<{host}>', system: '[{host}]', if: '[{host}-{arg}]' },
          initial: { hostname: 'SW1', ports: {} },
          commands: [
            { id: 'vlan-batch', view: 'system', words: ['vlan', 'batch'], args: [{ name: 'list', type: 'text', pattern: '^[0-9 ]+$', hint: 'VLAN 列表，如 8 17', rest: true }], run: (cfg, a) => { cfg.vlans = a.list.trim(); return []; } },
            { id: 'interface', view: 'system', words: ['interface'], args: [{ name: 'iface', type: 'text', pattern: '^(GigabitEthernet|G)\\d+\\/\\d+\\/\\d+$', hint: '接口名，如 GigabitEthernet0/0/1' }], to: (cfg, a) => 'if:' + a.iface.replace(/^G(?=\d)/, 'GigabitEthernet'), run: (cfg, a) => { cfg.current = a.iface.replace(/^G(?=\d)/, 'GigabitEthernet'); cfg.ports[cfg.current] = cfg.ports[cfg.current] || {}; return []; } },
            { id: 'link-type', view: 'if', words: ['port', 'link-type'], args: [{ name: 'type', type: 'choice', candidates: ['access', 'trunk', 'hybrid'] }], run: (cfg, a) => { cfg.ports[cfg.current] = cfg.ports[cfg.current] || {}; cfg.ports[cfg.current].mode = a.type; return []; } },
            { id: 'default-vlan', view: 'if', words: ['port', 'default', 'vlan'], args: [{ name: 'vlan', type: 'text', pattern: '^[0-9]+$', hint: 'VLAN ID' }], run: (cfg, a) => { cfg.ports[cfg.current] = cfg.ports[cfg.current] || {}; cfg.ports[cfg.current].pvid = a.vlan; cfg.ports[cfg.current].allowed = [a.vlan]; return []; } },
            { id: 'trunk-allow', view: 'if', words: ['port', 'trunk', 'allow-pass', 'vlan'], args: [{ name: 'list', type: 'text', pattern: '^[0-9 ]+$', hint: 'VLAN 列表，如 8 17', rest: true }], run: (cfg, a) => { cfg.ports[cfg.current] = cfg.ports[cfg.current] || {}; cfg.ports[cfg.current].allowed = a.list.trim().split(/\s+/); return []; } },
            { id: 'trunk-pvid', view: 'if', words: ['port', 'trunk', 'pvid', 'vlan'], args: [{ name: 'vlan', type: 'text', pattern: '^[0-9]+$', hint: 'VLAN ID' }], run: (cfg, a) => { cfg.ports[cfg.current] = cfg.ports[cfg.current] || {}; cfg.ports[cfg.current].pvid = a.vlan; return []; } },
          ],
          checks: [
            { id: 'vlans', label: '已创建 VLAN 8 与 17', test: (cfg) => (cfg.vlans || '').split(/\s+/).includes('8') && (cfg.vlans || '').split(/\s+/).includes('17') },
            { id: 'access', label: 'G0/0/1 为 Access，PVID 8', test: (cfg) => cfg.ports['GigabitEthernet0/0/1'] && cfg.ports['GigabitEthernet0/0/1'].mode === 'access' && cfg.ports['GigabitEthernet0/0/1'].pvid === '8' },
            { id: 'trunk', label: 'G0/0/3 为 Trunk，允许 VLAN 8、17', test: (cfg) => { const p = cfg.ports['GigabitEthernet0/0/3']; return !!p && p.mode === 'trunk' && (p.allowed || []).includes('8') && (p.allowed || []).includes('17'); } },
            { id: 'pvid', label: 'G0/0/3 的 PVID 为 VLAN 8', test: (cfg) => cfg.ports['GigabitEthernet0/0/3'] && cfg.ports['GigabitEthernet0/0/3'].pvid === '8' },
          ],
          solution: ['system-view', 'vlan batch 8 17', 'interface GigabitEthernet 0/0/1', 'port link-type access', 'port default vlan 8', 'quit', 'interface GigabitEthernet 0/0/3', 'port link-type trunk', 'port trunk allow-pass vlan 8 17', 'port trunk pvid vlan 8'],
          wrong: ['system-view', 'vlan batch 8 17', 'interface GigabitEthernet 0/0/3', 'port link-type trunk', 'port trunk allow-pass vlan 8 17', 'port trunk pvid vlan 17'],
          effect: { mode: 'trunk', pvid: '8' },
        },
      ],
    }
  );
})(NetViz.data);
