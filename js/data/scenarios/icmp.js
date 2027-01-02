(function ({ register, cable, param, preset, predict, node, link, packet, inspector, step }) {
  register(
    'net',
    'icmp',
    1,
    'ICMP 与网络诊断',
    'pulse',
    'RFC 792 · RFC 791',
    '读懂 ping 的请求和应答；用逐渐增大的 TTL 发现沿途路由器',
    'topology',
    [
      [
        '回显测试',
        'ping 通常发送 [[ICMP]] Echo Request。目标主机收到后可返回 Echo Reply。回显成功说明这一次探测往返成功，不能证明每个应用都可用。',
        [
          [
            'p',
            'ICMP 是 IP 层的差错与诊断协议，封装在 IP 数据报里。ping 用它的回显请求与回显应答来确认"这一趟往返通不通"。',
          ],
          [
            'table',
            ['ICMP 字段', '含义', '本例取值'],
            [
              ['Type', '消息类型', '8 = 回显请求，0 = 回显应答'],
              ['Code', '同一类型下的子类型', '0'],
              ['Identifier', '配对标识，应答原样带回', '12'],
              ['Sequence', '探测编号，应答原样带回', '1'],
            ],
          ],
          [
            'ul',
            [
              '回显成功只说明这一次的往返成功，不能证明目标上的应用服务可用。',
              '中间设备可能丢弃或限制 ICMP，所以 ping 不通不等于网络不通。',
              '应答把请求的标识与序号原样带回，发送方据此把应答和请求配成一对。',
            ],
          ],
          ['note', '本例目标主机的地址是 203.0.113.8，中间隔着 R1、R2 两台路由器。'],
        ],
      ],
      [
        '逐跳探测',
        'traceroute 依次提高 [[TTL]]。路由器把 TTL 减到 0 时丢弃包，通常回送 ICMP 超时消息，帮助定位这一跳。本例用 ICMP 回显探测。',
        [
          [
            'p',
            '思路是让 TTL 从 1 开始逐次加 1。每一台把 TTL 减到 0 的路由器都会丢包并回送超时消息，于是探测包走到哪里、哪一跳就报个到。',
          ],
          [
            'code',
            'TTL 1 → R1 减到 0 → 丢弃，回送 Type 11\nTTL 2 → R1 减到 1 → R2 减到 0 → 丢弃，回送 Type 11\nTTL 3 → R1 → R2 → 目标收到 TTL 为 1 的请求 → 回送 Type 0',
          ],
          [
            'table',
            ['初始 TTL', '最远到达', '收到的响应'],
            [
              ['1', 'R1', 'R1 丢弃并回送类型 11（传输超时）'],
              ['2', 'R2', 'R2 丢弃并回送类型 11（传输超时）'],
              ['3', '目标主机', '目标返回类型 0（回显应答）'],
            ],
          ],
          [
            'ul',
            [
              'TTL 每经过一台路由器至少减 1，减到 0 就丢弃，不再转发。',
              '超时消息的源 IP 就是那一跳的地址，把它们依次记下来就得到整条路径。',
              '到达目标时不再超时，而是收到回显应答，探测到此结束。',
            ],
          ],
          ['note', '本例用 ICMP 回显做探测。实际工具也常用 UDP 端口探测，中间设备可能不回应，所以结果里常出现星号。'],
        ],
      ],
    ],
    {
      meta: { level: '基础' },
      proto: 'icmp',
      params: [
        param('ttl', '探测方式', [
          ['64', 'ping · TTL 64'],
          ['1', '第 1 跳 · TTL 1'],
          ['2', '第 2 跳 · TTL 2'],
          ['3', '第 3 跳 · TTL 3'],
        ]),
        cable('R2 至目标', 'n2-n3'),
      ],
      presets: [preset('首跳超时', { ttl: '1' }), preset('末段断链', { link: 'off' })],
      expected: {
        '64|on': '目标返回 Echo Reply，类型 0。',
        '64|off': '只有 R2 的末段不通，未收到目标回显。',
        '1|on': 'R1 返回类型 11。',
        '1|off': '探测只到 R1，由 R1 返回类型 11。',
        '2|on': 'R2 返回类型 11。',
        '2|off': 'R2 先处理 TTL，返回类型 11。',
        '3|on': '目标收到 TTL 为 1 的回显请求，返回类型 0。',
        '3|off': 'R2 无法交付，未收到目标回显。',
      },
      build(p) {
        const ttl = +p.ttl,
          stop = Math.min(ttl, 3),
          fail = p.link === 'off' && stop === 3;
        const labels = ['PC1', 'R1', 'R2', '目标主机'],
          ips = ['192.0.2.2', '192.0.2.1', '198.51.100.1', '203.0.113.8'];
        const nodes = labels.map((l, i) =>
          node(
            'n' + i,
            i === 0 ? 'pc' : i === 3 ? 'server' : 'router',
            l,
            0.11 + 0.26 * i,
            i === 1 || i === 2 ? 0.22 : 0.6,
            ips[i]
          )
        );
        const links = [link('n0', 'n1'), link('n1', 'n2'), link('n2', 'n3', p.link === 'off')];
        const frames = (i, type, t) =>
          inspector('IPv4 · ICMP', [
            ['源 IP', ips[i], '发出此消息的节点'],
            ['目的 IP', ips[i ? 0 : 3], '报文接收者'],
            ['TTL', t, '当前链路上的值'],
            ['Type', type, { 0: '回显应答', 8: '回显请求', 11: '传输超时' }[type]],
            ['Code', 0, '子类型'],
            ...(type === 11
              ? [['引用', '原 IP 首部 + 8 B', '关联原始探测']]
              : [
                  ['Identifier', 12, '匹配回显'],
                  ['Sequence', 1, '本次探测编号'],
                ]),
          ]);
        const state = (pos, t, msg) => ({ 探测记录: { 位置: pos, '请求 TTL': t, 结果: msg } });
        const steps = [
          step(
            '发起探测',
            'PC1 发出回显请求',
            '向 ' + ips[3] + ' 发送类型 8 的 [[ICMP]] 回显请求，初始 TTL 为 ' + ttl + '。',
            state('R1', ttl, '等待响应'),
            frames(0, 8, ttl),
            { packets: [packet(links[0].id, 'Echo', 'icmp')] }
          ),
        ];
        for (let i = 1; i < stop; i++) {
          const problem = fail && i === 2;
          steps.push(
            step(
              problem ? '末段断开' : '经过 R' + i,
              problem ? 'R2 无法转发' : 'R' + i + ' 将 TTL 减 1',
              problem
                ? '末段链路已断，目标主机收不到回显请求。'
                : '[[TTL]] 从 ' + (ttl - i + 1) + ' 减为 ' + (ttl - i) + '，仍大于 0。R' + i + ' 继续向下一跳转发。',
              state(problem ? 'R2' : labels[i + 1], ttl - i, problem ? '链路不可用' : '等待响应'),
              problem ? null : frames(0, 8, ttl - i),
              { packets: problem ? [] : [packet(links[i].id, 'TTL ' + (ttl - i), 'icmp')] }
            )
          );
        }
        const type = stop === 3 ? 0 : 11,
          outcome = fail ? '无回显' : type === 11 ? '超时消息' : '回显应答',
          who = labels[stop];
        const reason = fail
          ? '本例假定故障处静默丢包，未模拟不可达消息。'
          : type === 11
            ? who + ' 把 TTL 减到 0，丢弃原包，向 PC1 发送新的 ICMP Time Exceeded。'
            : '目标接收回显请求，用新的 IP 数据报送回 Echo Reply。';
        steps.push(
          step(
            outcome,
            fail ? '未收到目标应答' : who + ' 返回' + outcome,
            reason,
            state('PC1', type === 11 ? 0 : ttl - 2, outcome),
            fail ? null : frames(stop, type, 65 - stop),
            {
              predict: predict(
                'PC1 将观察到什么？',
                ['回显应答', 'TTL 超时消息', '收不到响应'],
                fail ? 2 : type === 11 ? 1 : 0,
                reason
              ),
              packets: fail
                ? []
                : links
                    .slice(0, stop)
                    .reverse()
                    .map((l, j) => ({
                      ...packet(l.id, 'Type ' + type, 'icmp', true, 1050 * j, 1000),
                      inspector: frames(stop, type, 64 - j),
                    })),
              note: '响应初始 TTL 取示意值 64，在报文面板中可比较各跳的 TTL。',
            }
          )
        );
        steps.push(
          step(
            '诊断结果',
            fail ? '探测没有完成' : type === 11 ? '发现第 ' + stop + ' 跳' : '目标可达',
            fail
              ? '一次探测没有回显并不能唯一定位故障。恢复链路后可以重试。'
              : type === 11
                ? '源地址 ' + ips[stop] + ' 标识了这一跳。把实验中的 TTL 加 1，可继续观察下一跳。'
                : '探测往返成功。若网页仍无法打开，还要检查 DNS、TCP 连接和应用服务。',
            state('PC1', type === 11 ? 0 : ttl - 2, outcome + ' · 已记录'),
            fail ? null : frames(stop, type, 65 - stop)
          )
        );
        return { topology: { nodes, links }, steps };
      },
    }
  );
})(NetViz.data);
