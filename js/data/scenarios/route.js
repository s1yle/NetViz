(function ({ register, cable, param, preset, predict, node, link, packet, inspector, step }) {
  register(
    'net',
    'route',
    1,
    '跨网段路由转发',
    'route',
    'RFC 791',
    '观察每跳以太网地址重写；比较 IP 地址与 TTL',
    'topology',
    [
      [
        '下一跳',
        '主机判断目的地址不在本地子网时，将帧交给路由表选出的网关。帧的目的 MAC 指向网关接口，IP 目的地址仍是远端主机。',
        [
          [
            'p',
            '主机把数据交给网关之后就不再关心后续路径。帧头里的目的 MAC 只对当前这一跳有效，IP 目的地址才是全程不变的终点。',
          ],
          [
            'table',
            ['字段', '第一跳的取值', '之后'],
            [
              ['源 IP', '192.0.2.10', '全程不变'],
              ['目的 IP', '203.0.113.20', '全程不变'],
              ['源 MAC', 'PC1 的网卡地址', '每一跳重写'],
              ['目的 MAC', 'R1 的入接口地址', '每一跳重写'],
              ['TTL', '初始值', '每一跳减 1'],
            ],
          ],
          [
            'ul',
            [
              '主机用子网掩码判断目的地是否在本地网段，不在就交给默认网关。',
              '路由表给出下一跳的 IP，ARP 给出下一跳的 MAC，两者配合才能发出第一帧。',
              '本例路径中不做 NAT，所以 IP 地址从头到尾不变。',
            ],
          ],
          ['note', '本例假定各节点已有邻居映射，动画里省略了 ARP 过程。'],
        ],
      ],
      [
        '一跳一帧',
        '路由器移除入站链路层帧头，查路由，将 [[TTL]] 减 1，更新 IPv4 首部校验和，用出接口的 MAC 和下一跳 MAC 重新[[封装]]。',
        [
          [
            'p',
            '路由器的工作可以概括成四步：拆掉旧帧、查路由表、改首部、套上新帧。链路层帧只在一条链路上有效，所以每一跳都要重新封装。',
          ],
          [
            'code',
            '入站帧 → 移除帧头 → 查路由表 → TTL 减 1 → 重算首部校验和\n       → 用出接口 MAC 和下一跳 MAC 封装新帧 → 发出',
          ],
          [
            'table',
            ['这一跳', '源 MAC', '目的 MAC', 'TTL'],
            [
              ['PC1 → R1', '02:00:00:00:00:01', '02:00:00:00:00:02', '初始值'],
              ['R1 → R2', '02:00:00:00:00:03', '02:00:00:00:00:04', '减 1'],
              ['R2 → PC2', '02:00:00:00:00:05', '02:00:00:00:00:06', '再减 1'],
            ],
          ],
          [
            'ul',
            [
              'TTL 减到 0 时路由器丢弃数据报，通常回送 ICMP 超时消息。',
              '首部校验和必须重算，因为 TTL 变了。',
              '链路断开时即使路由表里有记录也发不出去，这一跳直接失败。',
            ],
          ],
          ['note', '本例 R1 的路由表里，203.0.113.0/24 指向下一跳 198.51.100.2。'],
        ],
      ],
    ],
    {
      meta: { level: '进阶' },
      proto: 'ip',
      params: [param('ttl', '初始 TTL', ['64', '1', '2']), cable('路由器间链路', 'r-s')],
      presets: [preset('TTL 不足', { ttl: '1' }), preset('中途断链', { link: 'off' })],
      expected: {
        '64|on': 'PC2 收到 TTL 为 62 的数据报。',
        '64|off': 'R1 无法送达 R2。',
        '1|on': 'TTL 在 R1 耗尽。',
        '1|off': 'TTL 在 R1 耗尽。',
        '2|on': 'TTL 在 R2 耗尽。',
        '2|off': 'R1 无法送达 R2。',
      },
      build(p) {
        const t = +p.ttl,
          a = '192.0.2.10',
          b = '203.0.113.20',
          mac = (i) => '02:00:00:00:00:0' + i;
        const nodes = [
          node('a', 'pc', 'PC1', 0.115, 0.59, a, mac(1)),
          node('r', 'router', 'R1', 0.37, 0.22, '192.0.2.1', mac(2), { 出接口: mac(3) }),
          node('s', 'router', 'R2', 0.63, 0.22, '198.51.100.2', mac(4), { 出接口: mac(5) }),
          node('b', 'pc', 'PC2', 0.885, 0.59, b, mac(6)),
        ];
        const links = [link('a', 'r'), link('r', 's', p.link === 'off'), link('s', 'b')];
        const steps = [],
          hops = ['PC1', 'R1', 'R2', 'PC2'];
        const state = (i, next, status) => ({
          转发状态: { 设备: hops[i], 下一跳: next, 结果: status },
          '路由表 · R1': { '203.0.113.0/24': '198.51.100.2' },
        });
        for (let i = 0; i < 3; i++) {
          const dead = i === t,
            cut = i === 1 && p.link === 'off' && !dead;
          const reason = dead
            ? 'TTL 减为 0，' + hops[i] + ' 丢弃数据报，通常回送 ICMP 超时消息。'
            : cut
              ? 'R1 至 R2 的链路已断，即使路由表中有记录，也无法发出帧。'
              : i
                ? '移除旧帧头，[[TTL]] 减为 ' +
                  (t - i) +
                  '，重新计算首部校验和。源 MAC 换成 ' +
                  hops[i] +
                  ' 的出接口，目的 MAC 指向 ' +
                  hops[i + 1] +
                  '。'
                : 'PC2 不在本地网段。PC1 保留远端目的 IP，把第一帧交给默认网关 R1。';
          steps.push(
            step(
              dead ? 'TTL 耗尽' : cut ? '断链' : hops[i] + ' 发送',
              dead ? hops[i] + ' 丢弃数据报' : cut ? '下一跳不可达' : hops[i] + ' → ' + hops[i + 1],
              reason,
              state(i, hops[i + 1], dead ? 'TTL 耗尽' : cut ? '断链' : '已转发'),
              dead || cut
                ? null
                : inspector('以太网 · IPv4', [
                    ['源 MAC', mac(i * 2 + 1), '本跳发出接口'],
                    ['目的 MAC', mac(i * 2 + 2), '下一跳接收接口'],
                    ['源 IP', a, '原始发送端'],
                    ['目的 IP', b, '最终接收端'],
                    ['TTL', t - i, '剩余跳数上限'],
                    ['协议', 6, 'TCP'],
                  ]),
              {
                predict: i === 1 ? predict('R1 能把帧交给 R2 吗？', ['可以', '不能'], cut || dead ? 1 : 0, reason) : null,
                packets: dead || cut ? [] : [packet(links[i].id, 'TTL ' + (t - i), 'ip')],
                highlight: [nodes[i].id, links[i].id],
                note: '假定已有邻居映射，路径中不做 NAT。',
              }
            )
          );
          if (dead || cut) break;
        }
        if (t > 2 && p.link === 'on')
          steps.push(
            step(
              '交付',
              '数据报到达 PC2',
              'PC2 收到的是第三帧。对比三跳，IP 地址相同，两个 MAC 地址每跳都变，TTL 共减少 2。',
              state(3, '本机', '已交付'),
              steps[2].inspector,
              { highlight: ['b'] }
            )
          );
        return { topology: { nodes, links }, steps };
      },
    }
  );
})(NetViz.data);
