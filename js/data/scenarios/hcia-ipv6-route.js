(function ({ register, param, preset, node, link, packet, inspector, step }) {
  const nodes = [
    node('r2', 'router', 'R2', 0.16, 0.56, '2002::2/64', '00-9A-CD-00-00-02'),
    node('r1', 'router', 'R1', 0.5, 0.32, '2002::1/64', '00-9A-CD-00-00-01'),
    node('r3', 'router', 'R3', 0.5, 0.72, '2003::2/64', '00-9A-CD-00-00-03'),
    node('r4', 'router', 'R4', 0.84, 0.56, '2004::2/64', '00-E0-FC-DB-3A-B5'),
  ];
  const links = [
    Object.assign(link('r1', 'r2'), { label: '2002::/64' }),
    Object.assign(link('r1', 'r3'), { label: '2003::/64' }),
    Object.assign(link('r1', 'r4'), { label: '2004::/64' }),
  ];
  const cli = [
    {
      id: 'ipv6-r2-config',
      title: '配置 IPv6 地址与静态路由',
      brief: '在 R2 上启用 IPv6：系统视图执行 ipv6，进入 GigabitEthernet0/0/0 执行 ipv6 enable 与 ipv6 address auto link-local，手动配置全球单播地址 2002::2 64；回到系统视图配置两条 IPv6 静态路由：2003::/64 与 2004::/64 的下一跳均为 2002::1。',
      device: 'R2 · 用户视图 → 系统视图 → 接口视图',
      views: { user: '<{host}>', system: '[{host}]', iface: '[{host}-{arg}]' },
      initial: { hostname: 'R2', ipv6: false, ifaces: {}, routes: {} },
      commands: [
        {
          id: 'ipv6',
          view: 'system',
          words: ['ipv6'],
          run: (cfg) => {
            cfg.ipv6 = true;
            return [];
          },
        },
        {
          id: 'interface',
          view: 'system',
          words: ['interface'],
          args: [{ name: 'ifname', type: 'text', pattern: '^GigabitEthernet\\d+/\\d+/\\d+$', hint: '形如 GigabitEthernet0/0/0（可写作 interface GigabitEthernet 0/0/0）' }],
          to: (cfg, a) => 'iface:' + a.ifname,
          run: (cfg, a) => {
            cfg.ifaces[a.ifname] = cfg.ifaces[a.ifname] || {};
            return [];
          },
        },
        {
          id: 'ipv6-enable',
          view: 'iface',
          words: ['ipv6', 'enable'],
          run: (cfg, a, ctx) => {
            const name = String(ctx.view).split(':')[1];
            cfg.ifaces[name].enabled = true;
            return [];
          },
        },
        {
          id: 'ipv6-auto-ll',
          view: 'iface',
          words: ['ipv6', 'address', 'auto', 'link-local'],
          run: (cfg, a, ctx) => {
            const name = String(ctx.view).split(':')[1];
            cfg.ifaces[name].linkLocal = 'auto';
            return [];
          },
        },
        {
          id: 'ipv6-address',
          view: 'iface',
          words: ['ipv6', 'address'],
          args: [
            { name: 'addr', type: 'text', pattern: '^[0-9A-Fa-f:]+$', hint: 'IPv6 地址，如 2002::2' },
            { name: 'plen', type: 'text', pattern: '^([0-9]|[1-9][0-9]|1[01][0-9]|12[0-8])$', hint: '前缀长度，如 64' },
          ],
          run: (cfg, a, ctx) => {
            const name = String(ctx.view).split(':')[1];
            cfg.ifaces[name].gua = a.addr + '/' + a.plen;
            return [];
          },
        },
        {
          id: 'ipv6-route-static',
          view: 'system',
          words: ['ipv6', 'route-static'],
          args: [
            { name: 'dest', type: 'text', pattern: '^[0-9A-Fa-f:]+$', hint: '目的 IPv6 前缀，如 2003::' },
            { name: 'plen', type: 'text', pattern: '^([0-9]|[1-9][0-9]|1[01][0-9]|12[0-8])$', hint: '前缀长度，如 64' },
            { name: 'nh', type: 'text', pattern: '^[0-9A-Fa-f:]+$', hint: '下一跳 IPv6 地址，如 2002::1' },
          ],
          run: (cfg, a) => {
            cfg.routes[a.dest + '/' + a.plen] = a.nh;
            return [];
          },
        },
        {
          id: 'display-brief',
          view: '*',
          words: ['display', 'ipv6', 'interface', 'brief'],
          run: (cfg) =>
            Object.keys(cfg.ifaces).map((k) => k + '  up  up  ' + (cfg.ifaces[k].gua || (cfg.ifaces[k].linkLocal ? 'FE80::(auto)' : '-'))),
        },
      ],
      checks: [
        { id: 'ipv6', label: '已在系统视图启用 IPv6（ipv6）', test: (cfg) => cfg.ipv6 === true },
        { id: 'enable', label: 'G0/0/0 已执行 ipv6 enable 与 ipv6 address auto link-local', test: (cfg) => !!cfg.ifaces['GigabitEthernet0/0/0'] && cfg.ifaces['GigabitEthernet0/0/0'].enabled === true && cfg.ifaces['GigabitEthernet0/0/0'].linkLocal === 'auto' },
        { id: 'gua', label: 'G0/0/0 已配置全球单播地址 2002::2/64', test: (cfg) => !!cfg.ifaces['GigabitEthernet0/0/0'] && cfg.ifaces['GigabitEthernet0/0/0'].gua === '2002::2/64' },
        { id: 'rt2003', label: '静态路由 2003::/64 下一跳 2002::1', test: (cfg) => cfg.routes['2003::/64'] === '2002::1' },
        { id: 'rt2004', label: '静态路由 2004::/64 下一跳 2002::1', test: (cfg) => cfg.routes['2004::/64'] === '2002::1' },
      ],
      solution: ['system-view', 'ipv6', 'interface GigabitEthernet0/0/0', 'ipv6 enable', 'ipv6 address auto link-local', 'ipv6 address 2002::2 64', 'quit', 'ipv6 route-static 2003:: 64 2002::1', 'ipv6 route-static 2004:: 64 2002::1'],
      wrong: ['system-view', 'ipv6', 'interface GigabitEthernet0/0/0', 'ipv6 enable', 'ipv6 address 2002::2 64', 'quit', 'ipv6 route-static 2003:: 64 2002::1', 'ipv6 route-static 2004:: 64 2003::1'],
    },
  ];
  register(
    'hcia',
    'hcia-ipv6-route',
    4,
    'IPv6 静态路由配置',
    'route',
    'HCIA-Datacom 第 9 章 9.3.1–9.3.2',
    '说出 IPv6 接口地址配置与静态路由命令；根据 R2 的静态路由与 R4 的缺省路由判断端到端连通性',
    'topology',
    [
      [
        'IPv6 配置命令',
        '在 VRP 中启用 IPv6 需在系统视图执行 ipv6（接口视图执行 ipv6 enable）；链路本地地址可自动生成或手动配置，全球单播地址可手动配置、DHCPv6 获取或无状态自动配置。',
        [
          ['p', '全球单播地址三种配置方式对应不同命令：手动配置 ipv6 address 地址 前缀长度；有状态自动 ipv6 address auto dhcp；无状态自动 ipv6 address auto global。'],
          [
            'table', ['功能', '命令（视图）'],
            [
              ['启用 IPv6 路由', '[Huawei] ipv6（系统视图）'],
              ['接口启用 IPv6', '[Huawei-GE0/0/0] ipv6 enable'],
              ['自动生成链路本地地址', '[Huawei-GE0/0/0] ipv6 address auto link-local'],
              ['手动配置全球单播地址', '[Huawei-GE0/0/0] ipv6 address 2002::1 64'],
              ['有状态自动获取地址', '[Huawei-GE0/0/0] ipv6 address auto dhcp'],
              ['无状态自动获取地址', '[Huawei-GE0/0/0] ipv6 address auto global'],
            ],
          ],
          ['note', '接口启用了 IPv6 后会自动生成链路本地地址，也可用 ipv6 address auto link-local 主动配置自动生成。'],
        ],
      ],
      [
        '地址自动配置：DHCPv6 与 SLAAC',
        '有状态方式由 [[DHCPv6]] 服务器分配地址与参数，客户端接口执行 ipv6 address auto dhcp；无状态方式由路由器 RA 通告前缀，客户端执行 ipv6 address auto global 自行生成接口 ID。',
        [
          ['p', '本实验中 R3 通过 DHCPv6 从 R1 获取 2003::2；R4 通过无状态方式根据 R1 的 RA 生成全球单播地址。'],
          ['code', '[R1] dhcp enable\n[R1] dhcpv6 pool ipv6\n[R1-dhcpv6-pool-ipv6] address prefix 2003::/64\n[R1-dhcpv6-pool-ipv6] excluded-address 2003::1\n[R1] interface GigabitEthernet 0/0/1\n[R1-GE0/0/1] dhcpv6 server ipv6\n[R3-GE0/0/0] ipv6 address auto dhcp'],
          ['note', 'R4 通过 SLAAC 生成的地址由 EUI-64 接口 ID 构成，实验输出为 2004::2E0:FCFF:FEDB:3AB5；本工具为便于阅读把 R4 地址简写为 2004::2（示意值）。'],
        ],
      ],
      [
        'IPv6 静态路由与实验验证',
        'IPv6 静态路由用 ipv6 route-static 目的地址 前缀长度 下一跳 配置，缺省路由写作 :: 0。本例 R2 配置去往 2003::/64 与 2004::/64 的静态路由，R4 配置默认静态路由，最终用 ping ipv6 验证连通。',
        [
          ['p', 'R2 要访问 R4 的 2004::/64 网段，需要去往该网段的静态路由；R4 要把回包送回 R2 的 2002::/64，需要一条指向 R1 的缺省路由或明细路由。'],
          ['code', '[R2] ipv6 route-static 2003:: 64 2002::1\n[R2] ipv6 route-static 2004:: 64 2002::1\n[R4] ipv6 route-static :: 0 GigabitEthernet0/0/0 2004::1\n[R2] ping ipv6 2004::2\n[R2] display ipv6 neighbors'],
          ['note', '任意一侧缺少路由都会造成回程失败：R2 无 2004::/64 路由时请求发不出去，R4 无缺省路由时回包被丢弃。'],
        ],
      ],
    ],
    {
      proto: 'ip',
      meta: { level: '挑战', mixNote: '本课以 R2 静态路由与 R4 缺省路由的配置组合切换连通性结果，不设链路槽位。' },
      params: [
        param('r2', 'R2 的 IPv6 静态路由', [['both', '已配置 2003::/64 与 2004::/64'], ['only2003', '仅配置 2003::/64'], ['none', '未配置静态路由']]),
        param('r4', 'R4 的缺省路由', [['ok', '已配置 ::/0 → 2004::1'], ['missing', '未配置']]),
      ],
      presets: [preset('R2 缺少 2004 路由', { r2: 'only2003', r4: 'ok' }), preset('R4 缺少回程路由', { r2: 'both', r4: 'missing' })],
      expected: {
        'both|ok': 'R2 有去往 2003::/64 与 2004::/64 的路由，R4 有缺省路由回送；R2 ping ipv6 2004::2 成功。',
        'both|missing': 'R2 能把请求送到 R4，但 R4 没有回程路由，回包被丢弃，ping 失败。',
        'only2003|ok': 'R2 缺少 2004::/64 路由，去往 R4 的请求无法送达，ping 失败。',
        'only2003|missing': 'R2 缺少 2004::/64 路由且 R4 无缺省路由，ping 失败。',
        'none|ok': 'R2 没有去往 2004::/64 的静态路由，请求被丢弃，ping 失败。',
        'none|missing': 'R2 没有静态路由且 R4 没有缺省路由，ping 失败。',
      },
      build(p) {
        const has2004 = p.r2 === 'both';
        const r4ok = p.r4 === 'ok';
        const ok = has2004 && r4ok;
        const r2table = p.r2 === 'both' ? '2003::/64 与 2004::/64 → 2002::1' : p.r2 === 'only2003' ? '仅 2003::/64 → 2002::1' : '无匹配路由';
        const st = (item, detail, next, result) => ({ 转发结果: { 查看项: item, 详细: detail, 下一跳: next, 结果: result } });
        const steps = [
          step('R1 接口', '检查 R1 的 IPv6 接口地址', 'R1 三个接口都启用了 IPv6：G0/0/0 为 2002::1/64，G0/0/1 为 2003::1/64，G0/0/2 为 2004::1/64。', st('R1 接口地址', 'G0/0/0 2002::1/64 · G0/0/1 2003::1/64 · G0/0/2 2004::1/64', '—', '进行中'), inspector('IPv6 数据包', [['源地址', '2002::2'], ['目的地址', '2004::2'], ['跳数限制', '64'], ['下一头部', '58（ICMPv6）']]), { highlight: ['r1', 'r1-r2', 'r1-r3', 'r1-r4'] }),
          step('R2 查表', 'R2 查找去往 2004::2 的路由', has2004 ? 'R2 路由表中有 2004::/64 的静态路由，下一跳为 2002::1（R1），报文被发往 R1。' : 'R2 路由表中没有去往 2004::/64 的路由，也没有缺省路由，报文被丢弃，ping 失败。', st('R2 路由表', r2table, has2004 ? '2002::1' : '—', has2004 ? '进行中' : '不通'), null, { highlight: ['r2'], packets: has2004 ? [packet('r1-r2', 'IPv6 请求', 'ip', true)] : [] }),
        ];
        if (!has2004) {
          steps.push(step('丢弃', 'R2 无法转发到 2004::/64', '请求报文在 R2 被丢弃，无法到达 R4，结果不通。补齐 2004::/64 下一跳 2002::1 的静态路由后再测试。', st('R2 路由表', r2table, '—', '不通'), null, { highlight: ['r2', 'r2'] }));
          return { topology: { nodes, links }, steps };
        }
        steps.push(step('R1 转发', 'R1 按直连路由转发给 R4', 'R1 收到报文后查表，2004::/64 是 G0/0/2 的直连网段，于是从该接口转发给 R4。', st('R1 转发', '目的 2004::2 匹配直连 2004::/64', '2004::2', '进行中'), null, { highlight: ['r1', 'r4', 'r1-r4'], packets: [packet('r1-r4', 'IPv6 请求', 'ip')] }));
        steps.push(step('R4 回程', r4ok ? 'R4 用缺省路由回送应答' : 'R4 无回程路由，回包被丢弃', r4ok ? 'R4 把应答发给缺省路由的下一跳 2004::1（R1），经 R1、R2 送回，ping 成功。' : 'R4 路由表中没有去往 2002::/64 的路由，也没有缺省路由，应答报文被丢弃，ping 失败。', st('R4 回程', r4ok ? '缺省 ::/0 → 2004::1' : '无匹配路由', r4ok ? '2004::1' : '—', ok ? '通' : '不通'), null, { highlight: r4ok ? ['r4', 'r1', 'r2', 'r1-r4', 'r1-r2'] : ['r4'], packets: r4ok ? [packet('r1-r4', 'ICMPv6 应答', 'ip', true), packet('r1-r2', 'ICMPv6 应答', 'ip')] : [] }));
        return { topology: { nodes, links }, steps };
      },
      cli,
    }
  );
})(NetViz.data);
