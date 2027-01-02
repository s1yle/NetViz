(function ({ register, param, preset, node, link, step }) {
  const nodes = [
    node('r1', 'router', 'R1（网关）', 0.5, 0.12, '192.168.10.1', '00-9A-CD-00-00-10'),
    node('s1', 'switch', 'S1', 0.26, 0.34, null, '00-9A-CD-00-00-01'),
    node('s2', 'switch', 'S2', 0.74, 0.34, null, '00-9A-CD-00-00-02'),
    node('s4', 'switch', 'S4', 0.26, 0.68, null, '00-9A-CD-00-00-04'),
    node('s3', 'switch', 'S3', 0.74, 0.68, null, '00-9A-CD-00-00-03'),
    node('pc2', 'pc', 'PC2（VLAN 20）', 0.06, 0.9, '192.168.20.10', '00-9A-CD-00-00-22'),
    node('pc1', 'pc', 'PC1（VLAN 10）', 0.94, 0.9, '192.168.10.10', '00-9A-CD-00-00-11'),
  ];
  const links = [link('s1', 's2'), link('s2', 's3'), link('s3', 's4'), link('s4', 's1'), link('s1', 'r1'), link('s3', 'pc1'), link('s4', 'pc2')];
  const ROLES = {
    good: { i10: '根 S1；S3 的 G0/0/2 阻塞（预备）', i20: '根 S2；S4 的 G0/0/1 阻塞（预备）' },
    same: { i10: '根 S1；S3 的 G0/0/2 阻塞（预备）', i20: '根 S1；S3 的 G0/0/2 阻塞（预备）' },
  };
  register(
    'hcia',
    'hcia-switch-lab',
    2,
    '小型交换网络综合',
    'network',
    'HCIA-Datacom 第 3 章 3.7',
    '综合运用 VLAN、Trunk、MSTP 与 VLANIF；排查 Trunk 漏放行与实例根桥配错两类故障',
    'topology',
    [
      [
        '实验拓扑与规划',
        '实验由 S1–S4 四台交换机和网关 R1 组成环形网络，PC1 属于 VLAN 10、PC2 属于 VLAN 20。VLAN 10 与 VLAN 20 的网关都放在 R1 的 VLANIF 接口上。',
        [
          ['p', '各交换机之间的链路配置为 Trunk 并放行 VLAN 10 与 20；S3 连接 PC1 的端口为 Access VLAN 10，S4 连接 PC2 的端口为 Access VLAN 20。'],
          ['table', ['设备', '接口', '说明'], [['R1', 'Vlanif10 / Vlanif20', '192.168.10.1 / 192.168.20.1'], ['S1', 'G0/0/1–G0/0/3', 'Trunk 放行 10 20'], ['S3', 'G0/0/3', 'Access VLAN 10 连接 PC1'], ['S4', 'G0/0/3', 'Access VLAN 20 连接 PC2']]],
        ],
      ],
      [
        'MSTP 配置',
        '四台交换机配置相同的 MST 域：域名 hcia，实例 10 映射 VLAN 10，实例 20 映射 VLAN 20并激活。把 S1 设为实例 10 的主根，S2 设为实例 20 的主根，实现负载分担。',
        [
          ['code', '[S1] stp region-configuration\n[S1-mst-region] region-name hcia\n[S1-mst-region] instance 10 vlan 10\n[S1-mst-region] instance 20 vlan 20\n[S1-mst-region] active region-configuration\n[S1] stp instance 10 root primary\n[S2] stp instance 20 root primary'],
        ],
      ],
      [
        '故障排查顺序',
        '出现 VLAN 间不通时，先查 Trunk 是否放行相关 VLAN，再查 MSTP 各实例的根桥与阻塞端口，最后从 PC 发起 ping 验证。',
        [
          ['table', ['故障', '现象', '修复'], [['Trunk 漏放行 VLAN', '对应 VLAN 流量无法通过该链路', '在两端 Trunk 放行该 VLAN'], ['实例根桥配错', '连通但流量未负载分担', '调整 stp instance root 配置']]],
        ],
      ],
    ],
    {
      proto: 'ip',
      meta: { level: '挑战', mixNote: '本课以故障场景切换观察 Trunk 放行、MSTP 实例角色与连通性，不设链路槽位。' },
      params: [param('fault', '故障场景', [['none', '无故障'], ['trunk', 'S2–S3 Trunk 漏放行 VLAN 10'], ['root', '实例 20 根桥误配为 S1']])],
      presets: [preset('Trunk 漏放行', { fault: 'trunk' }), preset('根桥配错', { fault: 'root' })],
      expected: {
        none: 'Trunk 全部放行 VLAN 10、20，实例 10 根为 S1、实例 20 根为 S2，PC1 与 PC2 经 R1 互访正常。',
        trunk: 'S2–S3 的 Trunk 未放行 VLAN 10，PC1 的流量无法到达网关 R1，PC1 ping PC2 不通。',
        root: '实例 20 根桥误配为 S1，两个实例的阻塞端口都在 S3 的 G0/0/2，连通但未实现负载分担。',
      },
      build(p) {
        const f = p.fault;
        const roles = ROLES[f === 'root' ? 'same' : 'good'];
        const st = (phase, result, reason) => ({
          'STP 端口角色': { '实例 10': roles.i10, '实例 20': roles.i20 },
          'VLAN 与 Trunk': {
            'S1–S2 Trunk': '允许 10 20',
            'S2–S3 Trunk': f === 'trunk' ? '仅允许 20（漏放行 VLAN 10）' : '允许 10 20',
            'S3–S4 Trunk': '允许 10 20',
            'S4–S1 Trunk': '允许 10 20',
            实例映射: '实例 10 → VLAN 10；实例 20 → VLAN 20',
            当前阶段: phase,
          },
          连通性: { 测试: 'PC1 ping PC2', 结果: result, 原因: reason },
        });
        const finalResult = f === 'trunk' ? '不通' : '通';
        const reason = f === 'trunk' ? 'S2–S3 Trunk 未放行 VLAN 10，PC1 无法到达网关 R1' : f === 'root' ? '连通正常，但两个实例路径相同，未实现负载分担' : 'Trunk 放行正确，MSTP 负载分担正常，VLAN 间路由可达';
        return {
          topology: { nodes, links },
          steps: [
            step('检查 Trunk', '检查各 Trunk 放行的 VLAN', f === 'trunk' ? 'S2 连接 S3 的 G0/0/2 端口 allow-pass 列表缺少 VLAN 10，PC1 的 VLAN 10 帧无法通过 S2–S3 链路到达 S1 与 R1。' : '四台交换机之间的 Trunk 链路均放行 VLAN 10 与 20，VLAN 10 与 VLAN 20 的流量可以在环网上透传。', st('检查 Trunk', f === 'trunk' ? '发现漏放行' : 'Trunk 正常', reason), null, { highlight: f === 'trunk' ? ['s2', 's3', 's2-s3'] : ['s1', 's2', 's3', 's4'] }),
            step('检查 MSTP', '检查各实例根桥与阻塞端口', f === 'root' ? '实例 20 的根桥被误配为 S1，与实例 10 相同，因此实例 20 的阻塞端口也落在 S3 的 G0/0/2，两个 VLAN 的流量走同一条路径。' : '实例 10 以 S1 为根，阻塞 S3 的 G0/0/2；实例 20 以 S2 为根，阻塞 S4 的 G0/0/1。两个实例的阻塞端口位于不同链路，实现负载分担。', st('检查 MSTP', f === 'root' ? '根桥配置重复' : 'MSTP 正常', f === 'root' ? '未实现负载分担' : '负载分担正常'), null, { highlight: ['s1', 's2', 's3', 's4'] }),
            step('连通性测试', '从 PC1 ping PC2', f === 'trunk' ? 'PC1 的 VLAN 10 流量在 S3 上送至 G0/0/1（连 S2），但 S2–S3 Trunk 未放行 VLAN 10，帧被丢弃，ping 不通。' : f === 'root' ? 'PC1 与 PC2 的流量经 R1 的 VLANIF 正常互访，ping 通，但两个 VLAN 共用同一条生成树路径，流量未分担到不同链路。' : 'PC1 的 VLAN 10 流量经 S1 到达 R1 的 Vlanif10，经 R1 三层转发到 VLAN 20，再经 S2、S4 到达 PC2，ping 通。', st('连通性测试', finalResult, reason), null, { highlight: ['pc1', 'pc2', 'r1'], note: reason }),
          ],
        };
      },
      cli: [
        {
          id: 'hcia-switch-lab-cli',
          title: '配置 S1 的 Trunk 与 MSTP',
          brief: '在 S1 上创建 VLAN 10、20；把 G0/0/1、G0/0/2、G0/0/3 都配为 Trunk 并允许 VLAN 10 与 20；配置 MST 域 hcia（实例 10→VLAN 10，实例 20→VLAN 20）并激活；最后设置实例 10 root primary、实例 20 root secondary。',
          device: 'S1',
          views: { user: '<{host}>', system: '[{host}]', if: '[{host}-{arg}]', region: '[{host}-mst-region]' },
          initial: { hostname: 'S1', ports: {}, instances: {}, roots: {} },
          commands: [
            { id: 'vlan-batch', view: 'system', words: ['vlan', 'batch'], args: [{ name: 'list', type: 'text', rest: true, pattern: '^[0-9 ]+$', hint: 'VLAN 列表' }], run: (cfg, a) => { cfg.vlans = a.list.trim(); return []; } },
            { id: 'interface', view: 'system', words: ['interface'], args: [{ name: 'iface', type: 'text', pattern: '^(GigabitEthernet|G)\\d+\\/\\d+\\/\\d+$', hint: '接口名，如 GigabitEthernet0/0/1' }], to: (cfg, a) => 'if:' + a.iface.replace(/^G(?=\d)/, 'GigabitEthernet'), run: (cfg, a) => { cfg.current = a.iface.replace(/^G(?=\d)/, 'GigabitEthernet'); cfg.ports[cfg.current] = cfg.ports[cfg.current] || {}; return []; } },
            { id: 'link-type', view: 'if', words: ['port', 'link-type'], args: [{ name: 'type', type: 'choice', candidates: ['access', 'trunk', 'hybrid'] }], run: (cfg, a) => { cfg.ports[cfg.current] = cfg.ports[cfg.current] || {}; cfg.ports[cfg.current].mode = a.type; return []; } },
            { id: 'allow', view: 'if', words: ['port', 'trunk', 'allow-pass', 'vlan'], args: [{ name: 'list', type: 'text', rest: true, pattern: '^[0-9 ]+$', hint: 'VLAN 列表' }], run: (cfg, a) => { cfg.ports[cfg.current] = cfg.ports[cfg.current] || {}; cfg.ports[cfg.current].allowed = a.list.trim().split(/\s+/); return []; } },
            { id: 'region', view: 'system', words: ['stp', 'region-configuration'], to: 'region', run: () => [] },
            { id: 'region-name', view: 'region', words: ['region-name'], args: [{ name: 'name', type: 'text', pattern: '^[A-Za-z][A-Za-z0-9_-]{0,19}$', hint: '域名' }], run: (cfg, a) => { cfg.regionName = a.name; return []; } },
            { id: 'instance', view: 'region', words: ['instance'], args: [{ name: 'id', type: 'text', pattern: '^[0-9]{1,2}$', hint: '实例号' }, { name: 'kw', type: 'choice', candidates: ['vlan'] }, { name: 'vlan', type: 'text', rest: true, pattern: '^[0-9 ]+$', hint: 'VLAN 列表' }], run: (cfg, a) => { cfg.instances[a.id] = a.vlan.trim(); return []; } },
            { id: 'active', view: 'region', words: ['active', 'region-configuration'], run: (cfg) => { cfg.active = true; return []; } },
            { id: 'root', view: 'system', words: ['stp', 'instance'], args: [{ name: 'id', type: 'text', pattern: '^[0-9]{1,2}$', hint: '实例号' }, { name: 'kw', type: 'choice', candidates: ['root'] }, { name: 'level', type: 'choice', candidates: ['primary', 'secondary'] }], run: (cfg, a) => { cfg.roots[a.id] = a.level; return []; } },
          ],
          checks: [
            { id: 'vlans', label: '已创建 VLAN 10 与 20', test: (cfg) => (cfg.vlans || '').split(/\s+/).includes('10') && (cfg.vlans || '').split(/\s+/).includes('20') },
            { id: 'trunks', label: 'G0/0/1–G0/0/3 均为 Trunk 且放行 VLAN 10、20', test: (cfg) => ['GigabitEthernet0/0/1', 'GigabitEthernet0/0/2', 'GigabitEthernet0/0/3'].every((n) => { const p = cfg.ports[n]; return !!p && p.mode === 'trunk' && (p.allowed || []).includes('10') && (p.allowed || []).includes('20'); }) },
            { id: 'region', label: 'MST 域 hcia 已激活，实例 10/20 映射正确', test: (cfg) => cfg.regionName === 'hcia' && cfg.active === true && cfg.instances['10'] === '10' && cfg.instances['20'] === '20' },
            { id: 'roots', label: '实例 10 为 root primary，实例 20 为 root secondary', test: (cfg) => cfg.roots['10'] === 'primary' && cfg.roots['20'] === 'secondary' },
          ],
          solution: ['system-view', 'vlan batch 10 20', 'interface GigabitEthernet 0/0/1', 'port link-type trunk', 'port trunk allow-pass vlan 10 20', 'quit', 'interface GigabitEthernet 0/0/2', 'port link-type trunk', 'port trunk allow-pass vlan 10 20', 'quit', 'interface GigabitEthernet 0/0/3', 'port link-type trunk', 'port trunk allow-pass vlan 10 20', 'quit', 'stp region-configuration', 'region-name hcia', 'instance 10 vlan 10', 'instance 20 vlan 20', 'active region-configuration', 'quit', 'stp instance 10 root primary', 'stp instance 20 root secondary'],
          wrong: ['system-view', 'vlan batch 10 20', 'interface GigabitEthernet 0/0/1', 'port link-type trunk', 'port trunk allow-pass vlan 10 20'],
          effect: { fault: 'none' },
        },
      ],
    }
  );
})(NetViz.data);
