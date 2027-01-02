(function ({ register, cable, param, preset, node, link, packet, inspector, step }) {
  const nodes = [
    node('pc1', 'pc', 'PC1', 0.12, 0.52, '192.168.1.10', '00-9A-CD-00-00-01'),
    node('sw', 'switch', 'SW1', 0.48, 0.44, null, '00-9A-CD-00-00-0A'),
    node('pc2', 'pc', 'PC2', 0.86, 0.26, '192.168.1.20', '00-9A-CD-00-00-02'),
    node('pc3', 'pc', 'PC3', 0.86, 0.74, '192.168.1.30', '00-9A-CD-00-00-03'),
  ];
  const links = [link('pc1', 'sw'), link('sw', 'pc2'), link('sw', 'pc3')];
  const info = {
    b: { ip: '192.168.1.20', mac: '00-9A-CD-00-00-02', name: 'PC2', link: 'sw-pc2', label: 'PC2' },
    c: { ip: '192.168.1.30', mac: '00-9A-CD-00-00-03', name: 'PC3', link: 'sw-pc3', label: 'PC3' },
    hit: { ip: '192.168.1.20', mac: '00-9A-CD-00-00-02', name: 'PC2', link: 'sw-pc2', label: 'PC2' },
  };
  register(
    'hcia',
    'hcia-arp',
    0,
    'ARP 原理与报文格式',
    'mail',
    'HCIA-Datacom 第 1 章 1.4',
    '说出 ARP 请求与应答的发送方式；根据缓存命中或未命中判断是否发出请求并填写 ARP 缓存表',
    'topology',
    [
      [
        'MAC 地址与 ARP 的作用',
        '同一链路上发送帧前必须知道目的 [[MAC]]。[[ARP]] 负责把已知的 IPv4 地址解析成对应的 MAC 地址，解析结果保存在 [[ARP 缓存表]]中。',
        [
          ['p', 'MAC 地址长 48 位，由 IEEE 分配的 OUI 与厂商分配的序列号组成。单播地址的第一字节最低位为 0，广播地址全为 1。'],
          [
            'table',
            ['ARP 报文格式字段', '长度', '本例请求中的取值'],
            [
              ['硬件类型 htype', '2 字节', '0x0001（以太网）'],
              ['协议类型 ptype', '2 字节', '0x0800（IPv4）'],
              ['硬件地址长度 hlen', '1 字节', '6'],
              ['协议地址长度 plen', '1 字节', '4'],
              ['操作码 op', '2 字节', '1 请求 / 2 应答'],
              ['源 / 目的硬件地址', '各 6 字节', '源为发送方 MAC，请求中目的全 0'],
              ['源 / 目的协议地址', '各 4 字节', '发送方 IP 与目标 IP'],
            ],
          ],
          ['note', 'ARP 直接封装在以太网帧中，以太网类型字段为 0x0806，不需要 IP 首部。'],
        ],
      ],
      [
        'ARP 请求与应答',
        '主机先查 [[ARP 缓存表]]；未命中时以[[广播]]方式发送 [[ARP 请求]]，目标主机用[[单播]]返回 [[ARP 应答]]，请求方再把映射写入缓存。',
        [
          ['p', '请求帧的目的 MAC 是全 1 广播地址 FF-FF-FF-FF-FF-FF，同一广播域内的所有设备都会收到；只有 IP 地址与目标一致的主机才回复。'],
          [
            'ul',
            [
              '缓存命中：直接用已有 MAC 填写帧头，不发送 ARP 请求。',
              '缓存未命中：广播请求，交换机把请求帧泛洪到除入端口外的其他端口。',
              '应答帧的目的 MAC 是请求方的 MAC，因此是单播。',
              '收到应答后把 IP 与 MAC 的映射写入缓存，供后续通信使用。',
            ],
          ],
          ['code', 'PC1 查缓存 →（未命中）广播请求 → 交换机泛洪 → 目标主机单播应答 → PC1 写入缓存'],
        ],
      ],
    ],
    {
      proto: 'arp',
      meta: { level: '基础' },
      params: [cable('PC1 链路', 'pc1-sw'), param('target', '解析目标', [['b', 'PC2（192.168.1.20）'], ['c', 'PC3（192.168.1.30）'], ['hit', '缓存命中（已有 PC2 映射）']])],
      presets: [preset('缓存命中', { link: 'on', target: 'hit' }), preset('链路断开', { link: 'off', target: 'b' })],
      expected: {
        'on|b': 'PC1 广播请求，PC2 单播应答，写入 192.168.1.20 与 PC2 的 MAC。',
        'on|c': 'PC1 广播请求，PC3 单播应答，写入 192.168.1.30 与 PC3 的 MAC。',
        'on|hit': '缓存命中，PC1 直接使用已有映射封装单播帧，无需发送 ARP 请求。',
        'off|b': 'PC1 链路断开，ARP 请求无法发出，解析失败。',
        'off|c': 'PC1 链路断开，ARP 请求无法发出，解析失败。',
        'off|hit': '缓存命中，PC1 能填写帧头，但链路断开导致帧无法发出，访问失败。',
      },
      build(p) {
        const t = info[p.target],
          hit = p.target === 'hit',
          on = p.link !== 'off',
          initial = hit ? [['192.168.1.20', '00-9A-CD-00-00-02']] : [];
        const baseState = (cache, phase, result) => ({
          'ARP 缓存表': { PC1: cache.map((r) => r.slice()) },
          解析状态: { '目标 IP': t.ip, 当前阶段: phase, 结果: result },
        });
        const reqFrames = [
          inspector('ARP 请求 · 以太网帧', [
            ['目的 MAC', 'FF-FF-FF-FF-FF-FF', '广播'],
            ['源 MAC', '00-9A-CD-00-00-01', 'PC1'],
            ['操作码 op', 1, 'ARP 请求'],
            ['发送方 IP', '192.168.1.10', 'PC1'],
            ['目标 IP', t.ip, t.name],
          ]),
        ];
        const steps = [
          step('查询缓存', 'PC1 查询 ARP 缓存', hit ? '目标 192.168.1.20 的映射已在缓存中，命中后不需要发出 ARP 请求。' : '目标 ' + t.ip + ' 的映射不在缓存中，需要先解析其 MAC 地址。', baseState(initial, hit ? '命中缓存' : '缓存未命中', hit ? '直接封装' : '—'), null, { highlight: ['pc1'] }),
          step(
            hit ? '直接封装' : on ? '广播请求' : '请求无法发出',
            hit ? '缓存命中，填写帧头' : on ? 'PC1 广播 ARP 请求' : '链路断开，请求留在本机',
            hit ? (on ? 'PC1 用缓存中的 MAC 填写目的 MAC，直接发送单播数据帧，下面的步骤不再出现 ARP 报文。' : '缓存命中，PC1 可以直接填写目的 MAC，但本机链路断开，帧无法发出。') : on ? '请求帧目的 MAC 为全 1 广播地址，交换机收到后会向其他端口泛洪。' : 'PC1 与交换机之间的链路断开，请求帧无法离开本机，解析停在第一步。',
            baseState(initial, hit ? '使用缓存' : on ? '已发请求' : '链路断开', hit ? (on ? '填写帧头' : '链路断开') : on ? '广播发出' : '请求未发出'),
            hit ? null : reqFrames[0],
            { highlight: ['pc1', 'pc1-sw'].concat(hit ? [] : []), packets: !hit && on ? [packet('pc1-sw', 'ARP 请求', 'arp')] : [] }
          ),
          step(
            hit ? '复用映射' : on ? '交换机泛洪' : '无响应',
            hit ? '使用缓存项继续交付' : on ? '交换机向 PC2、PC3 泛洪' : 'ARP 解析失败',
            hit ? (on ? '缓存映射直接用于后续所有发往 ' + t.name + ' 的帧，直到表项老化。' : '链路仍然断开，即使已经填好帧头，数据帧也无法交付。') : on ? '交换机把广播帧从除入端口外的端口发出，PC2 与 PC3 都会收到请求。' : '链路故障没有恢复，广播请求未发出，自然不会收到应答。',
            baseState(initial, hit ? '复用映射' : on ? '泛洪' : '链路断开', hit ? (on ? '完成交付' : '无响应') : on ? '等待应答' : '无响应'),
            hit || !on ? null : inspector('ARP 请求 · 主机处理', [
              ['收到请求的主机', 'PC2、PC3'],
              ['目标 IP', t.ip, '只有 ' + t.name + ' 匹配'],
              ['其他主机', '丢弃请求', '目标 IP 不是自己'],
            ]),
            { highlight: hit ? ['pc1'] : ['sw', 'sw-pc2', 'sw-pc3'], packets: hit || !on ? [] : [packet('sw-pc2', 'ARP 请求', 'arp'), packet('sw-pc3', 'ARP 请求', 'arp')] }
          ),
          step(
            hit ? '完成封装' : on ? '单播应答' : '无应答',
            hit ? '数据帧交给交换机' : on ? t.name + ' 返回 ARP 应答' : '解析失败',
            hit ? (on ? '缓存命中时不需要应答，PC1 直接发出以 ' + t.name + ' 的 MAC 为目的地址的单播帧。' : '缓存命中不需要应答，但链路断开，数据帧无法发出，访问失败。') : on ? t.name + ' 发现目标 IP 与自己一致，把自身 MAC 填入应答帧，以单播方式返回给 PC1。' : '由于请求没有发出，PC1 的缓存仍为空，无法完成封装。',
            baseState(initial, hit ? '发送数据' : on ? '收到应答' : '链路断开', hit ? (on ? '完成' : '解析失败') : on ? '应答返回' : '解析失败'),
            hit || !on ? null : inspector('ARP 应答 · 以太网帧', [
              ['目的 MAC', '00-9A-CD-00-00-01', 'PC1'],
              ['源 MAC', t.mac, t.name],
              ['操作码 op', 2, 'ARP 应答'],
              ['发送方 IP', t.ip, t.name],
              ['目标 IP', '192.168.1.10', 'PC1'],
            ]),
            { highlight: hit ? ['sw'] : ['sw', t.link], packets: hit || !on ? [] : [packet(t.link, 'ARP 应答', 'arp', true)] }
          ),
          step(
            hit ? '发送数据帧' : on ? '写入缓存' : '解析失败',
            hit ? '直接用缓存发送数据' : on ? 'PC1 把映射写入 ARP 缓存表' : '缓存表保持为空',
            hit ? (on ? '缓存表已有表项，PC1 发出单播数据帧。' : '缓存表已有表项，但 PC1 链路断开，访问失败。') : on ? 'PC1 记录 ' + t.ip + ' 与 ' + t.mac + ' 的映射，之后发往该地址的帧可直接封装。' : 'PC1 没有可用映射，发往 ' + t.ip + ' 的帧无法封装，需要等链路恢复后重试。',
            baseState(hit ? initial : on ? [['192.168.1.20', '00-9A-CD-00-00-02']] : initial, hit ? '完成' : on ? '解析完成' : '链路断开', hit ? (on ? '完成' : '解析失败') : on ? '已写入缓存' : '解析失败'),
            null,
            { highlight: ['pc1'].concat(hit ? [] : ['sw', t.link]) }
          ),
        ];
        // 对目标 PC3 修正最后一步写入的 IP/MAC
        if (!hit && on && p.target === 'c') {
          steps[steps.length - 1].state['ARP 缓存表'].PC1 = [[t.ip, t.mac]];
        }
        return { topology: { nodes, links }, steps };
      },
    }
  );
})(NetViz.data);
