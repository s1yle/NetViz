(function ({ register, param, preset, node, link, step }) {
  const nodes = [
    node('sw1', 'switch', 'SW1', 0.3, 0.22, null, '00-9A-CD-00-00-01'),
    node('sw2', 'switch', 'SW2', 0.7, 0.22, null, '00-9A-CD-00-00-02'),
    node('sw3', 'switch', 'SW3', 0.22, 0.68, null, '00-9A-CD-00-00-03'),
    node('sw4', 'switch', 'SW4', 0.78, 0.68, null, '00-9A-CD-00-00-04'),
    node('pc', 'pc', 'PC（VLAN 10/20）', 0.5, 0.88, '192.168.10.10', '00-9A-CD-00-00-10'),
  ];
  const links = [link('sw1', 'sw2'), link('sw1', 'sw3'), link('sw2', 'sw3'), link('sw1', 'sw4'), link('sw2', 'sw4'), link('sw3', 'pc')];
  const NAME = { sw1: 'SW1', sw2: 'SW2' };
  register(
    'hcia',
    'hcia-mstp',
    2,
    'MSTP 多实例',
    'sync',
    'HCIA-Datacom 第 3 章 3.4.5',
    '说出 MSTP 域与实例映射的作用；根据实例根桥配置判断各实例阻塞端口与负载分担效果',
    'topology',
    [
      [
        'MSTP 与多实例',
        '[[MSTP]]（多生成树协议）把一个交换网络划分为多个 [[MST 域]]，域内可以配置多个实例，每个实例独立运行生成树并承载不同的 VLAN。',
        [
          ['p', '传统 STP/RSTP 全网只有一棵树，所有 VLAN 共用同一条路径，不同 VLAN 的流量无法分担到不同链路。MSTP 通过多实例实现按 VLAN 负载分担。'],
          ['table', ['概念', '作用'], [['MST 域', '由域名、修订级别与实例映射唯一确定的一组交换机'], ['实例', '每个实例是一棵独立的生成树'], ['实例映射', '把 VLAN 映射到实例，例如 VLAN 10 → 实例 10']]],
        ],
      ],
      [
        'MSTP 配置命令',
        '在系统视图执行 stp region-configuration 进入 MST 域视图，配置域名、instance 映射并激活；再用 stp instance 实例号 root primary / secondary 指定根桥。',
        [
          ['code', '[SW1] stp region-configuration\n[SW1-mst-region] region-name hcia\n[SW1-mst-region] instance 10 vlan 10\n[SW1-mst-region] instance 20 vlan 20\n[SW1-mst-region] active region-configuration\n[SW1] stp instance 10 root primary\n[SW1] stp instance 20 root secondary'],
        ],
      ],
      [
        '多实例负载分担',
        '本例实例 10 与实例 20 各承载一个 VLAN。把不同实例的主根桥分别设在 SW1 与 SW2，可以让两个实例的阻塞端口位于不同链路，实现流量负载分担。',
        [
          ['p', '如果两个实例都使用同一台根桥，两个实例的生成树完全相同，阻塞端口相同，就失去了多实例的意义。'],
          ['table', ['实例', '承载 VLAN', '主根桥', '阻塞端口'], [['实例 10', 'VLAN 10', 'SW1', 'SW3 G0/0/2'], ['实例 20', 'VLAN 20', 'SW2', 'SW4 G0/0/1']]],
        ],
      ],
    ],
    {
      proto: 'ip',
      meta: { level: '挑战', mixNote: '本课切换实例根桥观察各实例阻塞端口，不设链路槽位。' },
      params: [
        param('root10', '实例 10 主根桥', [['sw1', 'SW1'], ['sw2', 'SW2']]),
        param('root20', '实例 20 主根桥', [['sw1', 'SW1'], ['sw2', 'SW2']]),
      ],
      presets: [preset('负载分担', { root10: 'sw1', root20: 'sw2' }), preset('同一根桥', { root10: 'sw1', root20: 'sw1' })],
      expected: {
        'sw1|sw1': '实例 10 与实例 20 都以 SW1 为根，阻塞端口均为 SW3 的 G0/0/2，没有负载分担。',
        'sw1|sw2': '实例 10 以 SW1 为根（SW3 的 G0/0/2 阻塞），实例 20 以 SW2 为根（SW4 的 G0/0/1 阻塞），实现负载分担。',
        'sw2|sw1': '实例 10 以 SW2 为根（SW4 的 G0/0/1 阻塞），实例 20 以 SW1 为根（SW3 的 G0/0/2 阻塞），实现负载分担。',
        'sw2|sw2': '实例 10 与实例 20 都以 SW2 为根，阻塞端口均为 SW4 的 G0/0/1，没有负载分担。',
      },
      build(p) {
        const r10 = NAME[p.root10], r20 = NAME[p.root20];
        const blocked = (root) => (root === 'sw1' ? 'SW3 的 G0/0/2 阻塞' : 'SW4 的 G0/0/1 阻塞');
        const roles = {
          'SW3 实例 10': p.root10 === 'sw1' ? 'G0/0/1 根端口；G0/0/2 预备（阻塞）' : 'G0/0/2 根端口；G0/0/1 预备（阻塞）',
          'SW4 实例 10': p.root10 === 'sw1' ? 'G0/0/1 根端口；G0/0/2 预备（阻塞）' : 'G0/0/2 根端口；G0/0/1 预备（阻塞）',
          'SW3 实例 20': p.root20 === 'sw1' ? 'G0/0/1 根端口；G0/0/2 预备（阻塞）' : 'G0/0/2 根端口；G0/0/1 预备（阻塞）',
          'SW4 实例 20': p.root20 === 'sw1' ? 'G0/0/1 根端口；G0/0/2 预备（阻塞）' : 'G0/0/2 根端口；G0/0/1 预备（阻塞）',
        };
        const st = (phase) => ({ 'MST 域': { 域名: 'hcia', 修订级别: '0', 实例映射: 'VLAN 10→实例 10；VLAN 20→实例 20', 当前阶段: phase }, '实例端口角色': roles, '实例根桥': { '实例 10 根桥': r10, '实例 20 根桥': r20 } });
        const same = p.root10 === p.root20;
        return {
          topology: { nodes, links },
          steps: [
            step('配置 MST 域', '创建域并映射 VLAN 到实例', '四台交换机配置相同的域名 hcia、实例 10 映射 VLAN 10、实例 20 映射 VLAN 20，并执行 active region-configuration 使配置生效。', st('MST 域配置完成'), null, { highlight: ['sw1', 'sw2', 'sw3', 'sw4'] }),
            step('实例根桥', '为每个实例指定主根桥', '实例 10 的主根桥为 ' + r10 + '，实例 20 的主根桥为 ' + r20 + '。各实例独立计算生成树，根路径开销与端口角色在每个实例中分别确定。', st('实例根桥已指定'), null, { highlight: [p.root10, p.root20, 'sw1-sw2', 'sw1-sw3', 'sw2-sw3', 'sw1-sw4', 'sw2-sw4'] }),
            step('负载分担', '查看各实例的阻塞端口', same ? '两个实例的主根桥相同，因此两个实例的生成树一致，阻塞端口都在' + blocked(p.root10) + '，VLAN 10 与 VLAN 20 的流量走同一条路径，没有负载分担。' : '实例 10 阻塞' + blocked(p.root10) + '，实例 20 阻塞' + blocked(p.root20) + '。不同 VLAN 的流量分别走不同的链路，实现了多实例负载分担。', st('收敛完成'), null, { highlight: [p.root10, p.root20] }),
          ],
        };
      },
      cli: [
        {
          id: 'hcia-mstp-cli',
          title: '配置 MSTP 域与实例根桥',
          brief: '在 SW1 上配置 MST 域：域名 hcia，实例 10 映射 VLAN 10，实例 20 映射 VLAN 20，激活域配置；再把实例 10 设为 root primary、实例 20 设为 root secondary，最后查看 STP 摘要。',
          device: 'SW1',
          views: { user: '<{host}>', system: '[{host}]', region: '[{host}-mst-region]' },
          initial: { hostname: 'SW1', instances: {}, roots: {} },
          commands: [
            { id: 'region', view: 'system', words: ['stp', 'region-configuration'], to: 'region', run: () => [] },
            { id: 'region-name', view: 'region', words: ['region-name'], args: [{ name: 'name', type: 'text', pattern: '^[A-Za-z][A-Za-z0-9_-]{0,19}$', hint: '域名，如 hcia' }], run: (cfg, a) => { cfg.regionName = a.name; return []; } },
            { id: 'instance', view: 'region', words: ['instance'], args: [{ name: 'id', type: 'text', pattern: '^[0-9]{1,2}$', hint: '实例号 0–63' }, { name: 'kw', type: 'choice', candidates: ['vlan'] }, { name: 'vlan', type: 'text', rest: true, pattern: '^[0-9 ]+$', hint: 'VLAN 列表' }], run: (cfg, a) => { cfg.instances[a.id] = a.vlan.trim(); return []; } },
            { id: 'active', view: 'region', words: ['active', 'region-configuration'], run: (cfg) => { cfg.active = true; return []; } },
            { id: 'stp-instance', view: 'system', words: ['stp', 'instance'], args: [{ name: 'id', type: 'text', pattern: '^[0-9]{1,2}$', hint: '实例号' }, { name: 'kw', type: 'choice', candidates: ['root'] }, { name: 'level', type: 'choice', candidates: ['primary', 'secondary'] }], run: (cfg, a) => { cfg.roots[a.id] = a.level; return []; } },
            { id: 'display', view: '*', words: ['display', 'stp', 'brief'], run: (cfg) => { cfg.viewed = true; return ['MSTID  Port  Role  STP State', '10  GigabitEthernet0/0/3  DESI  FORWARDING', '20  GigabitEthernet0/0/3  DESI  FORWARDING']; } },
          ],
          checks: [
            { id: 'region', label: '域名 hcia 并已激活', test: (cfg) => cfg.regionName === 'hcia' && cfg.active === true },
            { id: 'instance10', label: '实例 10 映射 VLAN 10', test: (cfg) => cfg.instances['10'] === '10' },
            { id: 'instance20', label: '实例 20 映射 VLAN 20', test: (cfg) => cfg.instances['20'] === '20' },
            { id: 'root10', label: '实例 10 设为 root primary', test: (cfg) => cfg.roots['10'] === 'primary' },
            { id: 'root20', label: '实例 20 设为 root secondary', test: (cfg) => cfg.roots['20'] === 'secondary' },
            { id: 'viewed', label: '已查看 STP 摘要', test: (cfg) => cfg.viewed === true },
          ],
          solution: ['system-view', 'stp region-configuration', 'region-name hcia', 'instance 10 vlan 10', 'instance 20 vlan 20', 'active region-configuration', 'quit', 'stp instance 10 root primary', 'stp instance 20 root secondary', 'display stp brief'],
          wrong: ['system-view', 'stp region-configuration', 'region-name hcia', 'instance 10 vlan 10'],
          effect: { root10: 'sw1', root20: 'sw2' },
        },
      ],
    }
  );
})(NetViz.data);
