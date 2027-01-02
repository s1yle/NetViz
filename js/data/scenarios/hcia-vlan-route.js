(function ({ register, param, preset, node, link, packet, inspector, step }) {
  const nodes = [
    node('pc1', 'pc', 'PC1（VLAN 10）', 0.12, 0.28, '192.168.10.10', '00-9A-CD-00-00-01'),
    node('pc2', 'pc', 'PC2（VLAN 20）', 0.12, 0.78, '192.168.20.10', '00-9A-CD-00-00-02'),
    node('sw1', 'switch', 'SW1', 0.34, 0.52, null, '00-9A-CD-00-00-0A'),
    node('r1', 'router', 'R1（网关）', 0.56, 0.24, '192.168.10.1', '00-9A-CD-00-00-03'),
    node('lsw', 'switch', 'LSW（三层交换机）', 0.56, 0.74, '192.168.10.1', '00-9A-CD-00-00-0B'),
    node('srv', 'server', '服务器', 0.88, 0.52, '192.168.20.100', '00-9A-CD-00-00-05'),
  ];
  const ways = {
    subif: {
      label: '路由器子接口',
      gw: 'R1（单臂路由）',
      if10: 'G0/0.10', if20: 'G0/0.20',
      desc: 'SW1 与 R1 之间用一条 Trunk 链路，R1 上创建子接口 G0/0.10 与 G0/0.20 分别终结 VLAN 10 与 VLAN 20 的标签并作为网关。',
      result: 'PC1→SW1→Trunk→R1 G0/0.10 终结 VID10→查路由→G0/0.20 封装 VID20→SW1→PC2',
      links: () => [link('pc1', 'sw1'), link('pc2', 'sw1'), link('sw1', 'r1'), link('r1', 'srv')],
      step0Link: 'pc1-sw1', step2Link: 'pc2-sw1',
    },
    physical: {
      label: '路由器物理接口',
      gw: 'R1（多物理接口）',
      if10: 'G0/0/0', if20: 'G0/0/1',
      desc: 'R1 使用两个物理接口分别连接 SW1 的两个 Access 端口，每个物理接口作为一个 VLAN 的网关，VLAN 间路由完全由 R1 完成。',
      result: 'PC1→SW1→R1 G0/0/0（VLAN10）→查路由→G0/0/1（VLAN20）→SW1→PC2',
      links: () => [link('pc1', 'sw1'), link('pc2', 'sw1'), { id: 'r1-sw1-10', a: 'r1', b: 'sw1', offset: 26, label: 'G0/0/0 · VLAN10' }, { id: 'r1-sw1-20', a: 'r1', b: 'sw1', offset: -26, label: 'G0/0/1 · VLAN20' }, link('r1', 'srv')],
      step0Link: 'r1-sw1-10', step2Link: 'r1-sw1-20',
    },
    vlanif: {
      label: '三层交换机 VLANIF',
      gw: 'LSW（VLANIF 网关）',
      if10: 'Vlanif10', if20: 'Vlanif20',
      desc: '网关放在三层交换机 LSW 上：创建 VLANIF 10（192.168.10.1）与 VLANIF 20（192.168.20.1），VLAN 间流量在 LSW 内部完成三层转发。',
      result: 'PC1→SW1→LSW VLANIF10 终结 VID10→查路由→VLANIF20→SW1→PC2',
      links: () => [link('pc1', 'sw1'), link('pc2', 'sw1'), link('sw1', 'lsw'), link('lsw', 'r1'), link('r1', 'srv')],
      step0Link: 'sw1-lsw', step2Link: 'sw1-lsw',
    },
  };
  register(
    'hcia',
    'hcia-vlan-route',
    2,
    'VLAN 间路由',
    'route',
    'HCIA-Datacom 第 3 章 3.6',
    '比较路由器物理接口、路由器子接口与三层交换机 VLANIF 三种 VLAN 间路由方案的数据转发路径',
    'topology',
    [
      [
        '为什么需要 VLAN 间路由',
        '[[VLAN 间路由]]指不同 VLAN 之间的三层通信。VLAN 在二层隔离广播域，跨 VLAN 的主机通信必须经过三层设备（路由器或三层交换机）转发。',
        [
          ['p', '每个 VLAN 需要一个三层网关接口，主机把默认网关指向本 VLAN 的网关地址。'],
          ['table', ['方案', '网关位置', '特点'], [['物理接口', '路由器', '每个 VLAN 占用一个物理接口'], ['子接口', '路由器', '一条 Trunk 链路承载多个 VLAN，节省接口'], ['VLANIF', '三层交换机', '网关在交换机内部，转发效率高']]],
        ],
      ],
      [
        '单臂路由与子接口',
        '[[子接口]]是路由器物理接口上的逻辑接口。配合 802.1Q 终结（[[dot1q termination vid]]）后，一个物理接口可以承载多个 VLAN 的网关。',
        [
          ['code', '[R1] interface GigabitEthernet0/0.10\n[R1-GigabitEthernet0/0.10] dot1q termination vid 10\n[R1-GigabitEthernet0/0.10] ip address 192.168.10.1 24\n[R1-GigabitEthernet0/0.10] arp broadcast enable'],
          ['note', '子接口必须开启 ARP 广播，否则无法学习到 VLAN 内主机的 ARP 表项。'],
        ],
      ],
      [
        '三层交换机 VLANIF',
        '[[VLANIF 接口]]是三层交换机为每个 VLAN 提供的虚拟三层接口。配置 IP 地址后，它就成为该 VLAN 的网关。',
        [
          ['p', 'VLANIF 接口的物理状态由 VLAN 内是否存在 Up 的成员端口决定。三层交换机用硬件转发 VLAN 间流量，通常比单臂路由效率更高。'],
          ['code', '[LSW] interface Vlanif 10\n[LSW-Vlanif10] ip address 192.168.10.1 24\n[LSW] interface Vlanif 20\n[LSW-Vlanif20] ip address 192.168.20.1 24'],
        ],
      ],
    ],
    {
      proto: 'ip',
      meta: { level: '挑战', mixNote: '本课切换三种 VLAN 间路由方案观察网关位置与转发路径，不设链路槽位。' },
      params: [param('way', 'VLAN 间路由方案', [['subif', '路由器子接口'], ['physical', '路由器物理接口'], ['vlanif', '三层交换机 VLANIF']])],
      presets: [preset('单臂路由', { way: 'subif' }), preset('三层交换', { way: 'vlanif' })],
      expected: {
        subif: '单臂路由：R1 子接口 G0/0.10 与 G0/0.20 分别终结 VLAN 10、20 标签并作为网关，PC1 经 Trunk 链路与 R1 转发访问 PC2。',
        physical: '物理接口方案：R1 使用两个物理接口分别连接 VLAN 10 与 VLAN 20 的 Access 端口作为网关，每个 VLAN 独占一个物理接口。',
        vlanif: 'VLANIF 方案：三层交换机 LSW 的 Vlanif10 与 Vlanif20 作为网关，VLAN 间流量在 LSW 内完成三层转发。',
      },
      build(p) {
        const d = ways[p.way];
        const routes = { '192.168.10.0/24': 'Direct ' + d.if10, '192.168.20.0/24': 'Direct ' + d.if20 };
        const vlanTable = { 网关设备: d.gw, 'VLAN 10 网关': d.if10, 'VLAN 20 网关': d.if20, 转发方式: d.label };
        const st = (phase, result) => ({ '路由表 · 网关': routes, 'VLAN 表': vlanTable, '转发状态': { 当前阶段: phase, 结果: result } });
        return {
          topology: { nodes, links: d.links() },
          steps: [
            step('发往网关', 'PC1 把帧发给 VLAN 10 网关', 'PC1 与 PC2 不在同一网段，PC1 把帧的目的 MAC 填写为 VLAN 10 网关 ' + d.if10 + ' 的 MAC，从 SW1 发往' + d.gw + '。', st('PC1 发帧', '帧到达 SW1'), inspector('以太网帧', [['源 MAC', '00-9A-CD-00-00-01'], ['目的 MAC', '网关 MAC'], ['源 IP', '192.168.10.10'], ['目的 IP', '192.168.20.10']]), { highlight: ['pc1', 'sw1', 'r1', 'lsw'], packets: [packet('pc1-sw1', 'VLAN 10 数据帧', 'ip')] }),
            step('网关查路由', '网关终结 VLAN 标签并查路由表', d.desc + ' 网关终结 VLAN 10 标签后查到 192.168.20.0/24 为直连网段。', st('网关三层转发', '下一跳为 VLAN 20 主机'), null, { highlight: [p.way === 'vlanif' ? 'lsw' : 'r1'] }),
            step('发往 VLAN 20', '网关把数据包转发到 VLAN 20', '网关重新封装 VLAN 20 的帧并发送给 PC2。' + d.result + '。', st('交付 PC2', 'PC1 与 PC2 通信成功（需 VLAN 间路由）'), null, { highlight: ['pc2'], packets: [packet('pc2-sw1', 'VLAN 20 数据帧', 'ip', true)] }),
          ],
        };
      },
      cli: [
        {
          id: 'hcia-vlan-route-cli',
          title: '配置路由器子接口',
          brief: '在 R1 上创建子接口 G0/0.10 与 G0/0.20：分别用 dot1q termination vid 终结 VLAN 10、20，配置网关 IP 192.168.10.1/24 与 192.168.20.1/24，并开启 ARP 广播。',
          device: 'R1',
          views: { user: '<{host}>', system: '[{host}]', if: '[{host}-{arg}]' },
          initial: { hostname: 'R1', ports: {} },
          commands: [
            { id: 'interface', view: 'system', words: ['interface'], args: [{ name: 'iface', type: 'text', pattern: '^(GigabitEthernet|G)\\d+\\/\\d+\\.\\d+$', hint: '子接口，如 GigabitEthernet0/0.10' }], to: (cfg, a) => 'if:' + a.iface.replace(/^G(?=\d)/, 'GigabitEthernet'), run: (cfg, a) => { cfg.current = a.iface.replace(/^G(?=\d)/, 'GigabitEthernet'); cfg.ports[cfg.current] = cfg.ports[cfg.current] || {}; return []; } },
            { id: 'vid', view: 'if', words: ['dot1q', 'termination', 'vid'], args: [{ name: 'vid', type: 'text', pattern: '^[0-9]{1,4}$', hint: 'VLAN ID' }], run: (cfg, a) => { cfg.ports[cfg.current] = cfg.ports[cfg.current] || {}; cfg.ports[cfg.current].vid = a.vid; return []; } },
            { id: 'ip', view: 'if', words: ['ip', 'address'], args: [{ name: 'ip', type: 'text', pattern: '^(\\d{1,3}\\.){3}\\d{1,3}$', hint: 'IPv4 地址' }, { name: 'len', type: 'text', pattern: '^[0-9]{1,2}$', hint: '掩码长度，如 24' }], run: (cfg, a) => { cfg.ports[cfg.current] = cfg.ports[cfg.current] || {}; cfg.ports[cfg.current].ip = a.ip + '/' + a.len; return []; } },
            { id: 'arp', view: 'if', words: ['arp', 'broadcast', 'enable'], run: (cfg) => { cfg.ports[cfg.current] = cfg.ports[cfg.current] || {}; cfg.ports[cfg.current].arp = true; return []; } },
          ],
          checks: [
            { id: 'p10', label: 'G0/0.10 终结 VLAN 10，IP 192.168.10.1/24，已开 ARP 广播', test: (cfg) => { const p = cfg.ports['GigabitEthernet0/0.10']; return !!p && p.vid === '10' && p.ip === '192.168.10.1/24' && p.arp === true; } },
            { id: 'p20', label: 'G0/0.20 终结 VLAN 20，IP 192.168.20.1/24，已开 ARP 广播', test: (cfg) => { const p = cfg.ports['GigabitEthernet0/0.20']; return !!p && p.vid === '20' && p.ip === '192.168.20.1/24' && p.arp === true; } },
          ],
          solution: ['system-view', 'interface GigabitEthernet0/0.10', 'dot1q termination vid 10', 'ip address 192.168.10.1 24', 'arp broadcast enable', 'quit', 'interface GigabitEthernet0/0.20', 'dot1q termination vid 20', 'ip address 192.168.20.1 24', 'arp broadcast enable'],
          wrong: ['system-view', 'interface GigabitEthernet0/0.10', 'dot1q termination vid 10', 'ip address 192.168.10.1 24'],
          effect: { way: 'subif' },
        },
      ],
    }
  );
})(NetViz.data);
