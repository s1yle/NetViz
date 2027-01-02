(function ({ register, param, preset, step, inspector }) {
  register(
    'hcia',
    'hcia-ospf-tables',
    1,
    'OSPF 三大表与路由学习',
    'db',
    'HCIA-Datacom 第 2 章 2.5.5–2.5.7',
    '说出 OSPF 邻居表、链路状态数据库与路由表的内容与查看命令；在 VRP 中完成 OSPF 基本配置',
    'structure',
    [
      [
        '邻居表与链路状态数据库',
        'OSPF 用[[OSPF 邻居表]]记录邻居状态（display ospf peer），用[[链路状态数据库]]保存 LSA（display ospf lsdb）。邻居达到 Full 后才会同步 LSDB。',
        [
          ['p', 'OSPF 报文直接封装在 IP 中（协议号 89），五种报文为 Hello、DD、LSR、LSU、LSAck。'],
          [
            'table', ['表', '查看命令', '主要内容'], [
              ['邻居表', 'display ospf peer', '邻居 Router-ID、接口、状态、DR/BDR'],
              ['LSDB', 'display ospf lsdb', '各类 LSA：Router、Network、Summary 等'],
              ['OSPF 路由表', 'display ospf routing', '通过 OSPF 计算出的路由与开销'],
            ],
          ],
        ],
      ],
      [
        'SPF 计算与路由表',
        '每台路由器以自己为根，根据 LSDB 运行 [[SPF 算法]] 得到最短路径树，再把结果写入 OSPF 路由表，并参与路由表选路。',
        [
          ['p', '路径开销（Cost）与接口带宽相关：默认参考带宽 100 Mbit/s，Cost = 参考带宽 ÷ 接口带宽，千兆接口为 1，十兆接口为 10。'],
          ['code', '[R1] display ospf peer brief\n[R1] display ospf lsdb\n[R1] display ospf routing'],
        ],
      ],
      [
        'VRP 中的 OSPF 配置',
        '在系统视图执行 ospf 进程号 router-id 启动进程，再进入 area 区域视图，用 network 网段 反掩码 宣告运行 OSPF 的接口。',
        [
          ['p', '反掩码中 0 位表示需要匹配、1 位表示忽略，例如 network 10.0.0.1 0.0.0.0 只精确匹配该接口地址。'],
          ['code', '[R1] ospf 1 router-id 1.1.1.1\n[R1-ospf-1] area 0\n[R1-ospf-1-area-0.0.0.0] network 10.0.0.1 0.0.0.0\n[R1-ospf-1-area-0.0.0.0] network 1.1.1.1 0.0.0.0'],
        ],
      ],
    ],
    {
      proto: 'ip',
      meta: { level: '挑战' },
      layout: { kind: 'matrix', title: 'OSPF 三大表', headers: ['查看命令', '作用', '本例关键字段'], rows: [] },
      params: [param('cost', '路径开销', [['low', '千兆链路（Cost 1）'], ['high', '十兆链路（Cost 10）']])],
      expected: {
        low: '千兆链路开销为 1：2.2.2.2/32 的 Cost 为 1，3.3.3.3/32 的 Cost 为 2。',
        high: '十兆链路开销为 10：2.2.2.2/32 的 Cost 为 10，3.3.3.3/32 的 Cost 为 20。',
      },
      build(p) {
        const c = p.cost === 'low' ? 1 : 10;
        const rowsData = [
          ['邻居表', 'display ospf peer', '记录邻居的 Router-ID、接口与状态', '2.2.2.2 Full · GE0/0/0'],
          ['链路状态数据库 LSDB', 'display ospf lsdb', '保存全网 LSA，是 SPF 计算的输入', 'Router LSA ×3'],
          ['OSPF 路由表', 'display ospf routing', 'SPF 计算出的 OSPF 路由及开销', '2.2.2.2/32 Cost ' + c],
        ];
        const tables = (focus) => ({
          'OSPF 邻居表': { '2.2.2.2': 'Full · GigabitEthernet0/0/0' },
          LSDB: { 'Router 1.1.1.1': 'Link ×3', 'Router 2.2.2.2': 'Link ×3' },
          'OSPF 路由表': { '2.2.2.2/32': 'Cost ' + c + ' · 下一跳 10.0.0.2', '3.3.3.3/32': 'Cost ' + c * 2 + ' · 下一跳 10.0.0.2' },
          观察: { 当前表: focus, 查看命令: rowsData.find((r) => r[0].indexOf(focus) >= 0 || focus.indexOf(r[0]) >= 0)[1], 说明: '开销基准：' + (p.cost === 'low' ? '千兆接口' : '十兆接口') },
        });
        return {
          layout: {
            kind: 'matrix',
            title: 'OSPF 三大表',
            subtitle: '开销基数 Cost ' + c,
            headers: ['查看命令', '作用', '本例关键字段'],
            rows: rowsData.map((r, i) => ({ label: r[0], cells: r.slice(1), at: i })),
          },
          steps: rowsData.map((r, i) =>
            step(
              ['邻居表', 'LSDB', '路由表'][i],
              r[0],
              r[0] + '：' + r[2] + '，用 ' + r[1] + ' 查看。本例 ' + r[3] + '。',
              tables(['邻居表', 'LSDB', 'OSPF 路由表'][i]),
              i === 0
                ? inspector('OSPF Hello · IP 协议号 89', [['版本', 2], ['类型', 1, 'Hello'], ['路由器 ID', '1.1.1.1'], ['区域 ID', '0.0.0.0'], ['Hello 间隔', '10 秒']])
                : null,
              { layer: i }
            )
          ),
        };
      },
      cli: [
        {
          id: 'hcia-ospf-cli',
          title: '配置 OSPF 基本功能',
          brief: '在 R1 上启动 OSPF 进程 1，Router-ID 设为 1.1.1.1；进入 Area 0，用 network 宣告接口 10.0.0.1 0.0.0.0。',
          device: 'R1',
          views: { user: '<{host}>', system: '[{host}]', ospf: '[{host}-ospf-{arg}]', area: '[{host}-ospf-1-area-{arg}]' },
          initial: { hostname: 'R1' },
          commands: [
            {
              id: 'ospf',
              view: 'system',
              words: ['ospf'],
              args: [
                { name: 'pid', type: 'text', pattern: '^[0-9]{1,5}$', hint: '进程号，如 1' },
                { name: 'kw', type: 'choice', candidates: ['router-id'] },
                { name: 'rid', type: 'text', pattern: '^(\\d{1,3}\\.){3}\\d{1,3}$', hint: 'Router-ID，如 1.1.1.1' },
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
          ],
          checks: [
            { id: 'ospf', label: 'OSPF 进程 1，Router-ID 1.1.1.1', test: (cfg) => !!cfg.ospf && cfg.ospf.pid === '1' && cfg.ospf.rid === '1.1.1.1' },
            { id: 'area', label: '已进入 Area 0', test: (cfg) => cfg.area === '0' },
            { id: 'network', label: '已宣告 10.0.0.1 0.0.0.0', test: (cfg) => (cfg.networks || []).includes('10.0.0.1 0.0.0.0') },
          ],
          solution: ['system-view', 'ospf 1 router-id 1.1.1.1', 'area 0', 'network 10.0.0.1 0.0.0.0'],
          wrong: ['system-view', 'ospf 1 router-id 1.1.1.1', 'area 0', 'network 10.0.0.1 0.0.0.255'],
          effect: { cost: 'high' },
        },
      ],
    }
  );
})(NetViz.data);
