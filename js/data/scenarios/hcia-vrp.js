(function ({ register, step }) {
  const cli = [
    {
      id: 'vrp-hostname',
      title: '修改主机名',
      brief: '使用 [[系统视图]] 下的 sysname 命令把设备主机名从 Huawei 改为 R1。',
      device: 'R1 · 初始主机名 Huawei',
      views: { user: '<{host}>', system: '[{host}]' },
      initial: { hostname: 'Huawei' },
      commands: [
        {
          id: 'sysname',
          view: 'system',
          words: ['sysname'],
          args: [{ name: 'name', type: 'text', pattern: '^[A-Za-z][A-Za-z0-9_-]{0,19}$', hint: '字母开头，可含字母、数字、下划线与连字符' }],
          run: (cfg, a) => {
            cfg.hostname = a.name;
            return [];
          },
        },
      ],
      checks: [{ id: 'hostname', label: '主机名已改为 R1', test: (cfg) => cfg.hostname === 'R1' }],
      solution: ['system-view', 'sysname R1'],
      wrong: ['sysname R1'],
    },
    {
      id: 'vrp-save',
      title: '保存配置',
      brief: '在用户视图执行 save 命令，把当前配置保存到设备存储器。',
      device: 'R1 · 用户视图',
      views: { user: '<{host}>', system: '[{host}]' },
      initial: { hostname: 'Huawei', saved: false },
      commands: [
        {
          id: 'save',
          view: 'user',
          words: ['save'],
          run: (cfg) => {
            cfg.saved = true;
            return [
              'The current configuration will be written to the device.',
              'Are you sure to continue? (y/n)[n]:y',
              'Configuration file had been saved successfully',
            ];
          },
        },
      ],
      checks: [{ id: 'saved', label: '配置已保存', test: (cfg) => cfg.saved === true }],
      solution: ['save'],
      wrong: ['system-view', 'save'],
    },
    {
      id: 'vrp-view-config',
      title: '查看当前配置',
      brief: '在用户视图执行 display current-configuration 查看设备当前运行的配置。',
      device: 'R1 · 用户视图',
      views: { user: '<{host}>', system: '[{host}]' },
      initial: { hostname: 'Huawei', viewed: false },
      commands: [
        {
          id: 'display-current',
          view: 'user',
          words: ['display', 'current-configuration'],
          run: (cfg) => {
            cfg.viewed = true;
            return ['[V200R003C00]', '#', ' sysname ' + cfg.hostname, '#', ' return'];
          },
        },
      ],
      checks: [{ id: 'viewed', label: '已查看当前配置', test: (cfg) => cfg.viewed === true }],
      solution: ['display current-configuration'],
      wrong: ['display version'],
    },
    {
      id: 'vrp-dir',
      title: '目录操作',
      brief: '在用户视图用 mkdir 创建目录 new，再用 cd 进入 flash:/new，使当前目录变为 flash:/new。',
      device: 'R1 · 用户视图（当前目录 flash:）',
      views: { user: '<{host}>' },
      initial: { hostname: 'Huawei', dir: 'flash:' },
      commands: [
        { id: 'pwd', view: 'user', words: ['pwd'], run: (cfg) => [cfg.dir] },
        {
          id: 'mkdir',
          view: 'user',
          words: ['mkdir'],
          args: [{ name: 'name', type: 'text', pattern: '^[A-Za-z][A-Za-z0-9_-]{0,19}$', hint: '目录名，字母开头' }],
          run: (cfg, a) => ['Info: Create directory flash:/' + a.name + '......Done'],
        },
        {
          id: 'cd',
          view: 'user',
          words: ['cd'],
          args: [{ name: 'path', type: 'text', pattern: '^flash:/[A-Za-z0-9_-]+$', hint: '形如 flash:/new' }],
          run: (cfg, a) => {
            cfg.dir = a.path;
            return [];
          },
        },
      ],
      checks: [{ id: 'dir', label: '当前目录已进入 flash:/new', test: (cfg) => cfg.dir === 'flash:/new' }],
      solution: ['pwd', 'mkdir new', 'cd flash:/new', 'pwd'],
      wrong: ['mkdir new', 'pwd'],
    },
  ];
  const cards = [
    ['VRP 与命令行级别', ['VRP 是华为数通产品的通用操作系统平台', '用户级别 0–15，对应参观、监控、配置、管理级'], 1],
    ['视图层级关系', ['用户视图 <Huawei>', '系统视图 [Huawei]', '接口视图 [Huawei-GigabitEthernet0/0/1]', '协议视图 [Huawei-ospf-1]'], 2],
    ['文件操作与基本配置', ['pwd / dir / mkdir / cd / delete', 'sysname / save / display current-configuration', 'return 直接返回用户视图'], 3],
  ];
  register(
    'hcia',
    'hcia-vrp',
    0,
    'VRP 系统与命令行',
    'keyboard',
    'HCIA-Datacom 第 1 章 1.8',
    '说出 VRP 的视图层级与命令级别；在受限命令行中完成改主机名、保存配置、查看配置与目录操作',
    'structure',
    [
      [
        'VRP 与命令级别',
        '[[VRP]] 是华为数据通信产品的通用操作系统平台。命令行界面按权限把命令分为 0–3 级，用户级别 0–15 与命令级别对应。',
        [
          ['p', 'VRP 不仅可以执行基础 IP 业务，还提供安全与 QoS 等功能。管理员通过 Console、Telnet 或 SSH 登录后进入命令行界面。'],
          [
            'table',
            ['命令级别', '名称', '可执行操作'],
            [
              ['0', '参观级', 'ping、tracert 与部分 display 命令'],
              ['1', '监控级', '更多 display 查看命令'],
              ['2', '配置级', '路由、交换等功能配置'],
              ['3–15', '管理级', '配置变更、故障诊断与设备升级'],
            ],
          ],
          ['note', 'display current-configuration 属于管理级查看命令，只有足够权限的用户可以执行。'],
        ],
      ],
      [
        '视图层级',
        'VRP 的[[用户视图]]提示符为尖括号，[[系统视图]]为方括号；从系统视图可以进入接口视图或协议视图，quit 退一层，return 直接回到用户视图。',
        [
          ['p', '不同视图支持的命令不同。配置命令通常要先 system-view 进入系统视图，再进入具体接口或协议视图执行。'],
          [
            'table',
            ['视图', '提示符', '进入方式'],
            [
              ['用户视图', '<Huawei>', '登录后默认进入'],
              ['系统视图', '[Huawei]', 'system-view'],
              ['接口视图', '[Huawei-GigabitEthernet0/0/1]', 'interface GigabitEthernet 0/0/1'],
              ['协议视图', '[Huawei-ospf-1]', 'ospf 1'],
            ],
          ],
          ['code', 'system-view\ninterface GigabitEthernet 0/0/1\nquit\nreturn'],
        ],
      ],
      [
        '文件操作与基本配置',
        '文件操作在用户视图执行：pwd 查看当前目录、dir 列出文件、mkdir 新建目录、cd 切换目录、delete 删除文件。sysname 修改主机名，save 保存配置。',
        [
          ['p', '配置修改后运行在内存中，必须执行 save 写入存储器，重启后配置才会保留。reset saved-configuration 会清除已保存的配置。'],
          ['code', '<Huawei>pwd\nflash:\n<Huawei>mkdir flash:/new\n<Huawei>cd flash:/new\n<Huawei>save'],
          ['note', '本模块的命令行练习只支持任务列出的命令，用于理解视图与配置关系，不追求完整 VRP 语法。'],
        ],
      ],
    ],
    {
      meta: { level: '进阶' },
      layout: {
        kind: 'cards',
        title: 'VRP 系统与命令行',
        subtitle: '视图层级、命令级别与常用基本操作',
        cols: 3,
        cards: cards.map(([title, lines, at]) => ({ title, lines, at: at - 1 })),
      },
      steps: cards.map(([title, lines], i) =>
        step(
          ['命令级别', '视图层级', '基本操作'][i],
          title,
          lines.join('；') + '。',
          { 'VRP 视图': { 当前关注: title, 提示符示例: ['<Huawei>', '<Huawei> / [Huawei]', '<Huawei> / [Huawei]'][i], 典型命令: ['ping / display', 'system-view / interface', 'save / pwd / mkdir'][i] } },
          null,
          { layer: i, highlight: [] }
        )
      ),
      cli,
    }
  );
})(NetViz.data);
