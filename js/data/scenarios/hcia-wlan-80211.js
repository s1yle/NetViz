(function ({ register, param, preset, predict, inspector, step }) {
  const rows = [
    ['802.11b', 'Wi-Fi 1', '2.4GHz', '11 Mbit/s'],
    ['802.11a', 'Wi-Fi 2', '5GHz', '54 Mbit/s'],
    ['802.11g', 'Wi-Fi 3', '2.4GHz', '54 Mbit/s'],
    ['802.11n', 'Wi-Fi 4', '2.4GHz / 5GHz', '600 Mbit/s'],
    ['802.11ac', 'Wi-Fi 5', '5GHz', '1.3 / 6.93 Gbit/s'],
    ['802.11ax', 'Wi-Fi 6', '2.4GHz / 5GHz', '9.6 Gbit/s'],
  ];
  const focus = {
    wifi4: { label: 'Wi-Fi 4（802.11n）', name: 'Wi-Fi 4', band: '2.4GHz / 5GHz', rate: '600 Mbit/s' },
    wifi5: { label: 'Wi-Fi 5（802.11ac）', name: 'Wi-Fi 5', band: '5GHz', rate: '1.3 / 6.93 Gbit/s' },
    wifi6: { label: 'Wi-Fi 6（802.11ax）', name: 'Wi-Fi 6', band: '2.4GHz / 5GHz', rate: '9.6 Gbit/s' },
  };
  register(
    'hcia',
    'hcia-wlan-80211',
    3,
    '802.11 协议族与 WLAN 设备',
    'signal',
    'HCIA-Datacom 第 6 章 6.1.1–6.1.2',
    '说出 802.11 各代标准的 Wi-Fi 命名、频段与最高速率；说明 AP 与 AC 在 WLAN 中的分工',
    'structure',
    [
      [
        '802.11 协议族',
        '[[802.11 协议族]]由 IEEE 制定，后续代际在频段与速率上不断演进；市场用 [[Wi-Fi 6]] 这样的命名让代际更容易区分。',
        [
          ['p', '802.11 规定无线局域网的物理层与 MAC 层。802.11b/a/g 速率从 11 Mbit/s 提升到 54 Mbit/s，802.11n 引入 MIMO 后达到 600 Mbit/s。'],
          [
            'table',
            ['IEEE 标准', 'Wi-Fi 命名', '频段', '最高速率'],
            [
              ['802.11b', 'Wi-Fi 1', '2.4GHz', '11 Mbit/s'],
              ['802.11a / 802.11g', 'Wi-Fi 2 / 3', '5GHz / 2.4GHz', '54 Mbit/s'],
              ['802.11n', 'Wi-Fi 4', '2.4GHz / 5GHz', '600 Mbit/s'],
              ['802.11ac', 'Wi-Fi 5', '5GHz', '1.3 / 6.93 Gbit/s'],
              ['802.11ax', 'Wi-Fi 6', '2.4GHz / 5GHz', '9.6 Gbit/s'],
            ],
          ],
          ['note', '课件把 802.11ac 的 Wave 1 与 Wave 2 分别列为 1.3 Gbit/s 与 6.93 Gbit/s；实际速率受频宽、空间流与终端能力影响。'],
        ],
      ],
      [
        'WLAN 基本设备',
        '[[无线接入点]]（AP）把无线终端接入有线网络；[[无线控制器]]（AC）集中管理多台 AP，负责 AP 上线与无线业务配置下发。',
        [
          ['p', 'AP 负责 802.11 无线侧的收发与接入，AC 负责集中管控；两者通过有线网络相连，构成 WLAN 的控制与接入核心。'],
          [
            'table',
            ['对比项', 'Fat AP', 'Fit AP'],
            [
              ['配置位置', '配置保存在 AP 本地', '配置由 AC 集中下发'],
              ['能否独立工作', '可以独立工作', '依赖 AC，需先建立 CAPWAP 隧道'],
              ['适用场景', '小型网络', '中大型网络'],
            ],
          ],
          ['figure', 'matrix', -1, '802.11 各代标准对照'],
        ],
      ],
      [
        'WLAN 组网架构',
        'WLAN 由有线网络部分与无线网络部分叠加而成：有线侧用 802.3 以太网连接 AC、交换机与网关；无线侧用 802.11 为终端提供接入。',
        [
          ['p', '典型的 Fit AP 架构中，AP 与终端组成无线侧，AP 经交换机和路由器接入有线网络，AC 旁挂在有线网络中集中管理 AP。'],
          ['code', '无线终端 ⇄（802.11）⇄ Fit AP ⇄（802.3）⇄ 交换机 ⇄ 路由器 ⇄ 防火墙\n                              ⇅ CAPWAP\n                             AC'],
          ['note', 'AP 与 AC 之间的二层 / 三层组网方式以及 AC 直连 / 旁挂将在下一课展开。'],
        ],
      ],
    ],
    {
      meta: { level: '基础' },
      layout: { kind: 'matrix', headers: ['Wi-Fi 命名', '频段', '最高速率'], rows: [] },
      params: [param('gen', '重点对比代际', [['wifi4', 'Wi-Fi 4（802.11n）'], ['wifi5', 'Wi-Fi 5（802.11ac）'], ['wifi6', 'Wi-Fi 6（802.11ax）']])],
      presets: [preset('Wi-Fi 6（802.11ax）', { gen: 'wifi6' })],
      expected: {
        wifi4: '802.11n（Wi-Fi 4）工作在 2.4GHz 与 5GHz，最高速率 600 Mbit/s。',
        wifi5: '802.11ac 属于 Wi-Fi 5，工作在 5GHz，Wave 1 最高 1.3 Gbit/s、Wave 2 最高 6.93 Gbit/s。',
        wifi6: '802.11ax 即 Wi-Fi 6，工作在 2.4GHz 与 5GHz，最高速率 9.6 Gbit/s。',
      },
      build(p) {
        const f = focus[p.gen];
        return {
          layout: {
            kind: 'matrix',
            title: '802.11 协议族各代标准',
            subtitle: 'Wi-Fi 命名、工作频段与课件所列最高速率',
            headers: ['Wi-Fi 命名', '频段', '最高速率'],
            rows: rows.map((r, i) => ({ label: r[0], cells: r.slice(1), at: i })),
          },
          steps: rows.map((r, i) =>
            step(
              r[0].replace('802.11', '11'),
              r[0] + ' · ' + r[1],
              r[0] + ' 对应 ' + r[1] + '，工作频段 ' + r[2] + '，最高速率 ' + r[3] + '。',
              {
                '802.11 标准': { 当前标准: r[0], 'Wi-Fi 命名': r[1], 频段: r[2], 最高速率: r[3], 揭示进度: (i + 1) + ' / ' + rows.length },
                重点对比: { 代际: f.label, 'Wi-Fi 命名': f.name, 频段: f.band, 最高速率: f.rate },
              },
              i === 0 ? inspector('802.11 帧', [['帧类型', '管理帧 / 控制帧 / 数据帧'], ['工作频段', '2.4GHz / 5GHz'], ['关联 AP', 'BSSID 00-9A-CD-00-00-01']]) : null,
              { layer: i, predict: i === 5 ? predict('Wi-Fi 6 对应的 IEEE 标准是哪一个？', ['802.11n', '802.11ac', '802.11ax'], 2, 'Wi-Fi 6 对应 802.11ax，工作在 2.4GHz 与 5GHz，最高速率 9.6 Gbit/s。') : undefined }
            )
          ),
        };
      },
    }
  );
})(NetViz.data);
