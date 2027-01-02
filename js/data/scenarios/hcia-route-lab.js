(function ({ register, param, preset, node, link, step }) {
  const nodes = [
    node('r1', 'router', 'R1', 0.2, 0.3, '10.0.0.1', '00-9A-CD-00-00-01'),
    node('r2', 'router', 'R2', 0.5, 0.22, '10.0.0.2', '00-9A-CD-00-00-02'),
    node('r3', 'router', 'R3', 0.8, 0.3, '10.0.0.3', '00-9A-CD-00-00-03'),
    node('r4', 'router', 'R4', 0.6, 0.72, '10.0.0.4', '00-9A-CD-00-00-04'),
    node('pc', 'pc', 'PC', 0.24, 0.72, '172.16.10.10', '00-9A-CD-00-00-10'),
  ];
  const links = [link('r1', 'r2'), link('r2', 'r3'), link('r1', 'r3'), link('r3', 'r4'), link('r4', 'pc')];
  register(
    'hcia',
    'hcia-route-lab',
    1,
    '小型路由网络综合',
    'route',
    'HCIA-Datacom 第 2 章 2.6',
    '在小型路由网络中排查 OSPF 区域配置错误与网段漏宣告；说明路由表与邻居表的变化',
    'topology',
    [
      [
        '实验拓扑与地址规划',
        '本实验包含 R1–R4 四台路由器与一台 PC。R1 的 G0/0/2 模拟去往互联网的接口，R4 的 G0/0/2 连接 PC（172.16.10.0/24，网关 172.16.10.4）。',
        [
          ['p', '四台路由器的 Loopback 0 地址为 10.0.0.1/32 至 10.0.0.4/32，用作 Router-ID；路由器之间通过 192.168.x.0/24 网段互联。'],
          [
            'table', ['设备', '接口', 'IP 地址'], [
              ['R1', 'G0/0/2（模拟外网）', '103.31.200.1/30'],
              ['R2', 'G0/0/0 / G0/0/1', '192.168.12.2 / 192.168.23.2'],
              ['R4', 'G0/0/2（连接 PC）', '172.16.10.4/24'],
              ['PC', 'E0/0/1', '172.16.10.10/24，网关 172.16.10.4'],
            ],
          ],
        ],
      ],
      [
        'OSPF 配置要点',
        '四台路由器运行 OSPF 进程 10，Router-ID 使用各自的 Loopback 0 地址，所有参与 OSPF 的接口属于骨干区域 Area 0；R1 发布缺省路由。',
        [
          ['p', '在 area 0 视图用精确反掩码 network 地址 0.0.0.0 宣告每一个接口地址；R1 用 default-route-advertise 把缺省路由通告给其他路由器。'],
          [
            'code', '[R1] ospf 10 router-id 10.0.0.1\n[R1-ospf-10] area 0\n[R1-ospf-10-area-0.0.0.0] network 10.0.0.1 0.0.0.0\n[R1-ospf-10-area-0.0.0.0] network 192.168.12.1 0.0.0.0\n[R1-ospf-10-area-0.0.0.0] network 192.168.13.1 0.0.0.0\n[R1-ospf-10] default-route-advertise',
          ],
        ],
      ],
      [
        '常见故障定位',
        '区域 ID 不一致会让邻居无法建立；漏宣告接口网段会使该网段路由无法进入 OSPF。排查时先看邻居表，再看路由表，最后做连通性测试。',
        [
          ['p', '用 display ospf peer brief 检查邻居状态，用 display ip routing-table 检查各网段是否存在，用 ping 做端到端验证。'],
          [
            'table', ['现象', '可能原因', '修复'], [
              ['邻居停在 Init/Down', '区域 ID 不一致或 Hello 参数不一致', '统一为 Area 0 与默认定时器'],
              ['邻居 Full 但缺少某网段路由', '对应接口未 network 宣告', '补充 network 精确宣告'],
              ['PC 无法 ping 通 R1', 'R1 缺少回程路由', '让 R4 把 PC 网段宣告进 OSPF'],
            ],
          ],
        ],
      ],
    ],
    {
      proto: 'ip',
      meta: { level: '挑战', mixNote: '本课用故障场景切换观察邻居表、路由表与连通性，不设链路槽位。' },
      params: [param('fault', '故障场景', [['none', '无故障'], ['area', 'R4 区域配置错误'], ['network', 'R4 漏宣告 PC 网段']])],
      presets: [preset('区域错误', { fault: 'area' }), preset('漏宣告', { fault: 'network' })],
      expected: {
        none: 'OSPF 邻居全部 Full，R1 学到全部内网与 PC 网段路由，PC 可以 ping 通 10.0.0.1。',
        area: 'R4 的接口被划入 Area 1，与 R3 邻接失败；R1 缺少 10.0.0.4/32 与 172.16.10.0/24 路由，PC ping 失败。',
        network: 'R4 漏宣告 PC 所在网段；R1 缺少 172.16.10.0/24 路由，回包无法送达 PC，ping 失败。',
      },
      build(p) {
        const f = p.fault;
        const neighbors = f === 'area' ? { '2.2.2.2': 'Full', '4.4.4.4': 'Init（区域不一致）' } : { '2.2.2.2': 'Full', '4.4.4.4': 'Full' };
        const routes = {
          '10.0.0.2/32': 'OSPF · 下一跳 192.168.12.2',
          '10.0.0.3/32': 'OSPF · 下一跳 192.168.13.3',
          '0.0.0.0/0': 'Static 103.31.200.2',
        };
        if (f === 'none') {
          routes['10.0.0.4/32'] = 'OSPF · 下一跳 192.168.13.3';
          routes['172.16.10.0/24'] = 'OSPF · 下一跳 192.168.13.3';
        } else if (f === 'network') {
          routes['10.0.0.4/32'] = 'OSPF · 下一跳 192.168.13.3';
        }
        const result = f === 'none' ? { 结果: '通', 原因: '邻居 Full，路由齐全，回程路由存在' } : { 结果: '不通', 原因: f === 'area' ? 'R3–R4 邻居未建立，学不到 PC 网段路由' : 'R1 缺少去往 172.16.10.0/24 的路由' };
        const st = (phase, res) => ({ '邻居表 · R3': neighbors, '路由表 · R1': routes, 连通性: { 测试: 'PC ping 10.0.0.1', 结果: res || phase, 原因: phase } });
        return {
          topology: { nodes, links },
          steps: [
            step('检查邻居', '查看 R3 的 OSPF 邻居表', f === 'area' ? 'R3 与 R4 的接口区域不一致，4.4.4.4 的邻居状态停留在 Init，说明 Hello 参数校验失败。' : 'R3 与 R2、R4 的邻居状态均为 Full，说明 OSPF 邻接正常。', st('检查邻居'), null, { highlight: f === 'area' ? ['r3', 'r4'] : ['r3', 'r2', 'r4'] }),
            step('检查路由', '查看 R1 的路由表', f === 'none' ? 'R1 路由表包含 10.0.0.2/32、10.0.0.3/32、10.0.0.4/32 与 172.16.10.0/24，下一跳均指向 OSPF 邻居。' : f === 'area' ? 'R1 的路由表缺少 10.0.0.4/32 与 172.16.10.0/24，因为 R4 的 LSA 无法跨过区域不一致的链路。' : 'R1 能学到 10.0.0.4/32，但缺少 172.16.10.0/24，说明 R4 未把连接 PC 的网段宣告进 OSPF。', st('检查路由'), null, { highlight: ['r1'] }),
            step('连通性测试', '从 PC 测试到 R1 的连通性', f === 'none' ? 'PC 的默认网关是 R4，R4 通过 OSPF 学到 10.0.0.1/32，R1 也有回 172.16.10.0/24 的路由，ping 成功。' : f === 'area' ? 'PC 把请求交给默认网关 R4，R4 能到达 R1；但 R1 没有回 172.16.10.0/24 的路由，回包被丢弃，ping 失败。' : 'PC 的请求经 R4 能到达 R1，但 R1 路由表中没有 172.16.10.0/24，回程数据包无法送回 PC，ping 失败。', st('连通性测试', result.结果), null, { highlight: ['pc', 'r4'], note: result.原因 }),
          ],
        };
      },
      cli: [
        {
          id: 'hcia-route-lab-cli',
          title: '配置 R1 的 OSPF 与缺省路由发布',
          brief: '在 R1 上启动 OSPF 进程 10、Router-ID 10.0.0.1；进入 Area 0，宣告 10.0.0.1、192.168.12.1、192.168.13.1；返回 OSPF 视图用 default-route-advertise 发布缺省路由；最后在用户视图查看邻居摘要。',
          device: 'R1',
          views: { user: '<{host}>', system: '[{host}]', ospf: '[{host}-ospf-{arg}]', area: '[{host}-ospf-10-area-{arg}]' },
          initial: { hostname: 'R1' },
          commands: [
            {
              id: 'ospf',
              view: 'system',
              words: ['ospf'],
              args: [
                { name: 'pid', type: 'text', pattern: '^[0-9]{1,5}$', hint: '进程号，如 10' },
                { name: 'kw', type: 'choice', candidates: ['router-id'] },
                { name: 'rid', type: 'text', pattern: '^(\\d{1,3}\\.){3}\\d{1,3}$', hint: 'Router-ID，如 10.0.0.1' },
              ],
              to: (cfg, a) => 'ospf:' + a.pid,
              run: (cfg, a) => {
                cfg.ospf = { pid: a.pid, rid: a.rid };
                return [];
              },
            },
            {
              id: 'area',
              view: 'ospf',
              words: ['area'],
              args: [{ name: 'id', type: 'text', pattern: '^([0-9]{1,10}|(\\d{1,3}\\.){3}\\d{1,3})$', hint: '区域号，如 0' }],
              to: (cfg, a) => 'area:' + a.id,
              run: (cfg, a) => {
                cfg.area = a.id;
                return [];
              },
            },
            {
              id: 'network',
              view: 'area',
              words: ['network'],
              args: [
                { name: 'addr', type: 'text', pattern: '^(\\d{1,3}\\.){3}\\d{1,3}$', hint: '接口 IP 地址' },
                { name: 'wildcard', type: 'text', pattern: '^(\\d{1,3}\\.){3}\\d{1,3}$', hint: '反掩码，如 0.0.0.0' },
              ],
              run: (cfg, a) => {
                cfg.networks = cfg.networks || [];
                cfg.networks.push(a.addr + ' ' + a.wildcard);
                return [];
              },
            },
            {
              id: 'default-advertise',
              view: 'ospf',
              words: ['default-route-advertise'],
              run: (cfg) => {
                cfg.advertise = true;
                return [];
              },
            },
            {
              id: 'display-peer',
              view: '*',
              words: ['display', 'ospf', 'peer', 'brief'],
              run: (cfg) => {
                cfg.viewedPeer = true;
                return ['OSPF Process ' + (cfg.ospf ? cfg.ospf.pid : '?') + ' with Router ID ' + (cfg.ospf ? cfg.ospf.rid : '?'), 'Area Id  Interface  Neighbor id  State', '0.0.0.0  GE0/0/0  10.0.0.2  Full', '0.0.0.0  GE0/0/1  10.0.0.3  Full'];
              },
            },
          ],
          checks: [
            { id: 'ospf', label: 'OSPF 进程 10，Router-ID 10.0.0.1', test: (cfg) => !!cfg.ospf && cfg.ospf.pid === '10' && cfg.ospf.rid === '10.0.0.1' },
            { id: 'area', label: '已进入 Area 0', test: (cfg) => cfg.area === '0' },
            { id: 'net1', label: '已宣告 10.0.0.1 0.0.0.0', test: (cfg) => (cfg.networks || []).includes('10.0.0.1 0.0.0.0') },
            { id: 'net2', label: '已宣告 192.168.12.1 0.0.0.0', test: (cfg) => (cfg.networks || []).includes('192.168.12.1 0.0.0.0') },
            { id: 'net3', label: '已宣告 192.168.13.1 0.0.0.0', test: (cfg) => (cfg.networks || []).includes('192.168.13.1 0.0.0.0') },
            { id: 'advertise', label: '已发布缺省路由（default-route-advertise）', test: (cfg) => cfg.advertise === true },
            { id: 'peer', label: '已查看邻居摘要（display ospf peer brief）', test: (cfg) => cfg.viewedPeer === true },
          ],
          solution: ['system-view', 'ospf 10 router-id 10.0.0.1', 'area 0', 'network 10.0.0.1 0.0.0.0', 'network 192.168.12.1 0.0.0.0', 'network 192.168.13.1 0.0.0.0', 'quit', 'default-route-advertise', 'return', 'display ospf peer brief'],
          wrong: ['system-view', 'ospf 10 router-id 10.0.0.1', 'area 0', 'network 10.0.0.1 0.0.0.0'],
          effect: { fault: 'none' },
        },
      ],
    }
  );
})(NetViz.data);
