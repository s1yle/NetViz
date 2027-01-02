(function ({ register, param, preset, step }) {
  const cards = [
    ['编程语言分类与执行', ['编译型：先编译为可执行文件再运行（C / C++）', '解释型：由解释器逐行解释执行（Python）', 'Python / Java：先编译为字节码，再由 PVM / JVM 执行'], 1],
    ['Python 的两种运行方式', ['交互式：在 >>> 提示符下逐行执行', '脚本式：用 python demo.py 运行代码文件'], 2],
    ['Python 编码规范', ['同一代码块缩进 4 个空格', '标识符区分大小写：User_ID 与 user_id 不同', '# 单行注释，三引号可写多行注释'], 3],
    ['函数、模块与类', ['def 定义函数，import 导入模块后调用', 'class 定义类，__init__ 是构造函数', 's1 = Students(\'Tom\', 97) 实例化并调用'], 4],
    ['telnetlib 常用方法', ['read_until(expected)：读到指定字符串为止', 'write(buffer) 写入数据；close() 关闭会话', 'read_all 与 read_very_eager 读取剩余数据'], 5],
    ['自动化案例：配置 Telnet 服务', ['设备端：telnet server enable 与 VTY 视图配置', '脚本端：telnetlib 登录，read_until 等待提示', 'write 发送密码并读取回显'], 6],
  ];
  const cli = [
    {
      id: 'telnet-service',
      title: '配置 Telnet 服务',
      brief: '在 R1 上开启 Telnet 服务：系统视图执行 telnet server enable；进入 user-interface vty 0 4 视图，配置 authentication-mode password、protocol inbound telnet 与 user privilege level 15。',
      device: 'R1 · 用户视图 → 系统视图 → VTY 视图',
      views: { user: '<{host}>', system: '[{host}]', vty: '[{host}-ui-vty0-4]' },
      initial: { hostname: 'R1', telnet: false, vty: { auth: '', protocol: '', privilege: '' } },
      commands: [
        {
          id: 'telnet-enable',
          view: 'system',
          words: ['telnet', 'server', 'enable'],
          run: (cfg) => {
            cfg.telnet = true;
            return [];
          },
        },
        {
          id: 'user-interface',
          view: 'system',
          words: ['user-interface'],
          args: [
            { name: 'type', type: 'choice', candidates: ['vty'] },
            { name: 'start', type: 'text', pattern: '^[0-9]$', hint: '起始编号，如 0' },
            { name: 'end', type: 'text', pattern: '^[0-9]$', hint: '结束编号，如 4' },
          ],
          to: () => 'vty',
          run: () => [],
        },
        {
          id: 'authentication-mode',
          view: 'vty',
          words: ['authentication-mode'],
          args: [{ name: 'mode', type: 'choice', candidates: ['password', 'scheme'] }],
          run: (cfg, a) => {
            cfg.vty.auth = a.mode;
            return ['Please configure the login password (maximum length 16):'];
          },
        },
        {
          id: 'protocol-inbound',
          view: 'vty',
          words: ['protocol', 'inbound'],
          args: [{ name: 'protocol', type: 'choice', candidates: ['telnet', 'ssh', 'all'] }],
          run: (cfg, a) => {
            cfg.vty.protocol = a.protocol;
            return [];
          },
        },
        {
          id: 'privilege-level',
          view: 'vty',
          words: ['user', 'privilege', 'level'],
          args: [{ name: 'level', type: 'choice', candidates: ['0', '1', '2', '3', '15'] }],
          run: (cfg, a) => {
            cfg.vty.privilege = a.level;
            return [];
          },
        },
      ],
      checks: [
        { id: 'telnet', label: '已开启 Telnet 服务（telnet server enable）', test: (cfg) => cfg.telnet === true },
        { id: 'auth', label: 'VTY 认证方式为 password', test: (cfg) => cfg.vty.auth === 'password' },
        { id: 'protocol', label: 'VTY 允许 Telnet 协议接入', test: (cfg) => cfg.vty.protocol === 'telnet' },
        { id: 'privilege', label: 'VTY 用户级别为 15', test: (cfg) => cfg.vty.privilege === '15' },
      ],
      solution: ['system-view', 'telnet server enable', 'user-interface vty 0 4', 'authentication-mode password', 'protocol inbound telnet', 'user privilege level 15'],
      wrong: ['system-view', 'user-interface vty 0 4', 'authentication-mode password', 'protocol inbound ssh', 'user privilege level 15'],
    },
  ];
  register(
    'hcia',
    'hcia-auto-python',
    5,
    '自动化运维与 Python 基础',
    'keyboard',
    'HCIA-Datacom 第 10 章 10.3.1–10.3.6',
    '说出自动化运维的动因与编程语言分类；识别 Python 编码规范与 telnetlib 常用方法；在受限命令行中配置 Telnet 服务',
    'structure',
    [
      [
        '自动化运维与编程语言',
        '网络日趋复杂、人工运维成本高、对新趋势响应慢，推动网络自动化；编程语言分为[[编译型语言]]（源码先编译为可执行文件）与[[解释型语言]]（由解释器解释执行）。',
        [
          ['p', '传统网络运维依赖管理员在故障或投诉后手工排查，难以快速响应业务变化；自动化运维用程序完成配置、监控与排障，降低重复劳动。'],
          [
            'table', ['类型', '执行方式', '例子'],
            [
              ['编译型语言', '源码 → 编译器 → 可执行文件 → 操作系统 → CPU', 'C、C++'],
              ['解释型语言', '源码由解释器逐行解释执行', 'Python'],
              ['字节码加虚拟机', '先编译为字节码，再由 PVM / JVM 执行', 'Python、Java'],
            ],
          ],
          ['note', 'Python 程序先编译为 .pyc 字节码文件，再由 Python 虚拟机 PVM 调用库函数执行，兼顾开发效率与可移植性。'],
        ],
      ],
      [
        'Python 运行方式与编码规范',
        'Python 支持交互式（>>> 提示符逐行执行）与脚本式（python demo.py）两种运行方式；编码规范要求缩进 4 个空格、标识符区分大小写、单行注释用 #、多行注释用三引号。',
        [
          ['code', 'c:\\Users\\ABC> python\n>>> print(\'Hello Huawei\')\nHello Huawei\n>>> a = 1\n>>> b = 2\n>>> print(a + b)\n3\nc:\\Users\\ABC> python demo.py\nHello Huawei'],
          [
            'ul', ['缩进：同一代码块统一缩进 4 个空格，混用空格数量会报错。', '标识符区分大小写：User_ID 与 user_id 是两个不同的变量。', '注释：单行注释以 # 开头，多行注释可用三引号字符串。', '文件头常写解释器声明、UTF-8 编码声明、文档注释与 import 模块。'],
          ],
        ],
      ],
      [
        'telnetlib 自动化案例',
        '[[telnetlib]] 提供 Telnet 客户端功能：read_until 读到指定字符串、write 写入数据、close 关闭会话。案例先在设备上开启 Telnet 服务，再用 Python 脚本登录并读取回显。',
        [
          ['p', '脚本流程：导入 telnetlib，指定目标设备 IP 与登录密码，调用 telnetlib.Telnet(host) 建立连接，用 read_until(b\'Password:\') 等待提示，再用 write 发送密码并读取设备回显。'],
          [
            'table', ['Telnet 类方法', '功能'],
            [
              ['read_until(expected, timeout)', '读到指定字符串为止（推荐使用），或超时返回'],
              ['read_all()', '获取所有输入输出数据'],
              ['read_very_eager()', '获取上次获取之后、本次获取之前的全部数据'],
              ['write(buffer)', '写入数据'],
              ['close()', '关闭 Telnet 会话'],
            ],
          ],
          ['code', 'import telnetlib\nhost = \'10.0.0.1\'\npassword = \'Huawei@123\'\ntn = telnetlib.Telnet(host)\ntn.read_until(b\'Password:\')\ntn.write(password.encode(\'ascii\') + b\'\\n\')\nprint(tn.read_until(b\'<Huawei>\').decode(\'ascii\'))\ntn.close()'],
          ['note', '设备端需先完成 Telnet 服务配置：telnet server enable，VTY 视图下 authentication-mode password、protocol inbound telnet、user privilege level 15。'],
        ],
      ],
    ],
    {
      meta: { level: '挑战' },
      layout: {
        kind: 'cards',
        title: '自动化运维与 Python 基础',
        subtitle: '编程语言分类、Python 规范与 telnetlib 案例',
        cols: 3,
        cards: cards.map(([title, lines, at]) => ({ title, lines, at: at - 1 })),
      },
      params: [
        param('run', 'Python 运行方式', [['interactive', '交互式（>>>）'], ['script', '脚本式（python demo.py）']]),
        param('telnet', '设备 Telnet 服务', [['on', '已开启 Telnet 服务'], ['off', '未开启 Telnet 服务']]),
      ],
      presets: [preset('脚本式运行', { run: 'script', telnet: 'on' }), preset('Telnet 服务未开启', { run: 'script', telnet: 'off' })],
      expected: {
        'interactive|on': '交互式在 >>> 提示符下逐行执行；设备已开启 Telnet 服务，脚本可以登录并读取回显，自动化任务成功。',
        'interactive|off': '设备未开启 Telnet 服务，自动化脚本连接被拒绝，无法登录设备，任务失败。',
        'script|on': '脚本式用 python 命令运行代码文件；设备已开启 Telnet 服务，脚本可以登录并读取回显，自动化任务成功。',
        'script|off': '脚本式运行代码文件，但设备未开启 Telnet 服务，连接被拒绝，自动化任务失败。',
      },
      build(p) {
        const ok = p.telnet === 'on';
        const runLabel = p.run === 'interactive' ? '交互式（>>> 提示符）' : '脚本式（python demo.py）';
        const steps = cards.map(([title, lines], i) =>
          step(
            ['编程语言', '运行方式', '编码规范', '函数与类', 'telnetlib', '综合案例'][i],
            title,
            i === 5 ? '设备端用 telnet server enable 与 VTY 视图命令开启 Telnet 服务；脚本端用 telnetlib 登录，read_until 等待提示、write 发送密码并读取回显。' : lines.join('；') + '。',
            {
              自动化任务: {
                当前说明: title,
                运行方式: runLabel,
                '设备 Telnet 服务': ok ? '已开启（telnet server enable）' : '未开启',
                连接结果: i === cards.length - 1 ? (ok ? '成功（可读取回显）' : '失败（连接被拒绝）') : '待验证',
              },
            },
            null,
            { layer: i, highlight: [] }
          )
        );
        return {
          layout: {
            kind: 'cards',
            title: '自动化运维与 Python 基础 · ' + (ok ? 'Telnet 服务已开启' : 'Telnet 服务未开启'),
            subtitle: runLabel + (ok ? ' · 脚本可成功登录设备' : ' · 脚本连接将被拒绝'),
            cols: 3,
            cards: cards.map(([title, lines, at]) => ({ title, lines, at: at - 1 })),
          },
          steps,
        };
      },
      cli,
    }
  );
})(NetViz.data);
