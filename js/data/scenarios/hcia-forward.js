(function ({ register, param, cable, preset, node, link, packet, inspector, step }) {
  const nodes = [
    node('pc1', 'pc', 'PC1', 0.1, 0.58, '192.168.1.10', '00-9A-CD-00-00-01'),
    node('sw', 'switch', 'SW1', 0.3, 0.58, null, '00-9A-CD-00-00-02'),
    node('r1', 'router', 'R1', 0.5, 0.3, '10.0.12.1', '00-9A-CD-00-00-03'),
    node('r2', 'router', 'R2', 0.7, 0.3, '10.0.12.2', '00-9A-CD-00-00-04'),
    node('srv', 'server', '服务器', 0.9, 0.58, '192.168.2.10', '00-9A-CD-00-00-05'),
  ];
  const links = [link('pc1', 'sw'), link('sw', 'r1'), link('r1', 'r2'), link('r2', 'srv')];
  register(
    'hcia',
    'hcia-forward',
    0,
    '数据转发全过程',
    'arrow',
    'HCIA-Datacom 第 1 章 1.6',
    '跟踪数据从 PC1 经交换机与两台路由器到达服务器的全过程；说明每跳如何解封装与重新封装、TTL 如何递减',
    'topology',
    [
      [
        '发送方逐层封装',
        '应用数据依次经过传输层、网络层、数据链路层与物理层：加 TCP 首部成为数据段，加 IP 首部成为数据包，加以太网首尾成为数据帧，最后以比特流发送。',
        [
          ['p', '封装就是每层在上层数据前加上本层首部、必要时加尾部。接收方按相反顺序拆掉首部，称为解封装。'],
          ['code', '应用数据 → +TCP 首部 = 数据段 → +IP 首部 = 数据包 → +以太网首部与 FCS = 数据帧 → 比特流'],
          ['note', '交换机只处理到数据链路层，路由器处理到网络层。'],
        ],
      ],
      [
        '交换与路由的分工',
        '[[交换机]]依据 [[MAC 地址表]]在同一网段内转发帧；[[路由器]]拆掉旧帧头、查[[路由表]]、把 [[TTL]] 减 1 并重新计算首部校验和，再用出接口 MAC 封装新帧。',
        [
          ['p', '每经过一台三层设备，帧头里的源 MAC 与目的 MAC 都会被重写，但源 IP 与目的 IP 保持不变；TTL 每跳减 1，减到 0 时数据包被丢弃。'],
          [
            'table',
            ['阶段', '处理对象', '关键动作'],
            [
              ['交换机 SW1', '以太网帧', '学习源 MAC，查表转发'],
              ['路由器 R1', 'IP 数据包', '查路由表、TTL 减 1、重新封装'],
              ['路由器 R2', 'IP 数据包', '再次查表、TTL 再减 1'],
              ['服务器', '应用数据', '逐层解封装后交给应用'],
            ],
          ],
        ],
      ],
      [
        'TTL 与转发结果',
        '初始 TTL 决定了数据包最多经过多少台三层设备。TTL 为 1 时在 R1 减到 0 被丢弃；TTL 为 2 时在 R2 耗尽；链路断开时数据包无法通过该跳。',
        [
          ['p', '每台路由器把 TTL 减 1 后判断：若结果为 0 则丢弃数据包，通常回送 ICMP 超时消息；否则继续查表转发。'],
          [
            'ul', ['TTL 抑制路由环路中的无限转发。', '帧的目的 MAC 只对当前链路有效。', '路由器间链路断开时，即便路由表有表项也无法交付。'],
          ],
          ['note', '本例 R1 的路由表中 192.168.2.0/24 指向下一跳 R2。'],
        ],
      ],
    ],
    {
      proto: 'ip',
      meta: { level: '进阶' },
      params: [param('ttl', '初始 TTL', ['64', '2', '1']), cable('R1–R2 链路', 'r1-r2')],
      presets: [preset('TTL 只在 R2 耗尽', { ttl: '2', link: 'on' }), preset('中途断链', { ttl: '64', link: 'off' })],
      expected: {
        '64|on': '数据包经 SW1、R1、R2 到达服务器，服务器收到时 TTL 为 62。',
        '64|off': 'R1 无法把数据包发往 R2，交付失败。',
        '2|on': 'TTL 在 R2 减到 0，数据包被 R2 丢弃。',
        '2|off': 'R1 能处理数据包，但 R1–R2 链路断开，交付失败。',
        '1|on': 'TTL 在 R1 减到 0，数据包被 R1 丢弃。',
        '1|off': 'TTL 在 R1 减到 0，数据包被 R1 丢弃。',
      },
      build(p) {
        const t = +p.ttl,
          cut = p.link === 'off';
        links[2].off = cut;
        const mac = (i) => '00-9A-CD-00-00-0' + i;
        const st = (cur, ttl, result) => ({
          'MAC 地址表 · SW1': cur === 'PC1' ? {} : { '00-9A-CD-00-00-01': 'G0/0/1' },
          '路由表 · R1': { '192.168.2.0/24': '10.0.12.2（R2）' },
          转发状态: { 当前设备: cur, TTL: String(ttl), 结果: result },
        });
        const pkt = (linkId, label, reverse) =>
          packet(linkId, label, 'ip', !!reverse, 0, 1500);
        const ipInspect = (ttl) =>
          inspector('IPv4 数据报', [
            ['源 IP', '192.168.1.10'],
            ['目的 IP', '192.168.2.10'],
            ['TTL', ttl],
            ['协议', 6],
            ['目的 MAC', '00-9A-CD-00-00-03'],
          ]);
        const steps = [];
        steps.push(step('PC1 封装', 'PC1 逐层封装并发送', 'PC1 把应用数据封装成帧，以太网帧目的 MAC 为网关 R1，IP 目的地址为服务器，初始 TTL 为 ' + t + '。', st('PC1', t, '已发送'), ipInspect(t), { highlight: ['pc1', 'pc1-sw'], packets: [pkt('pc1-sw', '数据帧')] }));
        steps.push(step('SW1 转发', 'SW1 按 MAC 表转发', 'SW1 学习源 MAC，查 MAC 地址表后把帧从连接 R1 的端口转发出去，不修改 IP 首部。', st('SW1', t, '已到达 R1'), ipInspect(t), { highlight: ['sw', 'sw-r1'], packets: [pkt('sw-r1', '数据帧')] }));
        if (t === 1) {
          steps.push(step('TTL 耗尽', 'R1 丢弃数据包', 'R1 把 TTL 从 1 减为 0，立即丢弃数据包并通常向源端回送 ICMP 超时消息。', st('R1', 0, 'TTL 耗尽'), ipInspect(0), { highlight: ['r1'], note: 'TTL 减到 0 后不再转发。' }));
        } else if (cut) {
          steps.push(step('断链', 'R1 无法发往 R2', 'R1 把 TTL 减为 ' + (t - 1) + ' 后查到下一跳为 R2，但 R1–R2 链路已断开，数据包无法发出。', st('R1', t - 1, '断链'), ipInspect(t - 1), { highlight: ['r1', 'r1-r2'] }));
        } else if (t === 2) {
          steps.push(step('R1 转发', 'R1 转发给 R2', 'R1 把 TTL 从 2 减为 1，重写帧头后从出接口发给 R2。', st('R1', 1, '已到达 R2'), ipInspect(1), { highlight: ['r1', 'r1-r2'], packets: [pkt('r1-r2', 'TTL 1')] }));
          steps.push(step('TTL 耗尽', 'R2 丢弃数据包', 'R2 把 TTL 从 1 减为 0，数据包在 R2 被丢弃，不会到达服务器。', st('R2', 0, 'TTL 耗尽'), ipInspect(0), { highlight: ['r2'] }));
        } else {
          steps.push(step('R1 转发', 'R1 转发给 R2', 'R1 把 TTL 减为 ' + (t - 1) + '，重新计算首部校验和，并用 R1 出接口的 MAC 封装新帧。', st('R1', t - 1, '已到达 R2'), ipInspect(t - 1), { highlight: ['r1', 'r1-r2'], packets: [pkt('r1-r2', 'TTL ' + (t - 1))] }));
          steps.push(step('R2 转发', 'R2 转发给服务器', 'R2 查路由表把 TTL 减为 ' + (t - 2) + '，目的网段 192.168.2.0/24 直连，直接发给服务器。', st('R2', t - 2, '已到达服务器'), ipInspect(t - 2), { highlight: ['r2', 'r2-srv'], packets: [pkt('r2-srv', 'TTL ' + (t - 2))] }));
          steps.push(step('解封装', '服务器逐层解封装', '服务器依次去掉以太网帧头、IP 首部与 TCP 首部，把应用数据交给 Web 服务。此时 TTL 为 ' + (t - 2) + '。', st('服务器', t - 2, '已交付'), ipInspect(t - 2), { highlight: ['srv'] }));
        }
        return { topology: { nodes, links }, steps };
      },
    }
  );
})(NetViz.data);
