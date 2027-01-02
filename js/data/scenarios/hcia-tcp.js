(function ({ register, param, preset, predict, step }) {
  const states = (c, s, send, ack) => ({ 连接状态: { 客户端: c, 服务端: s }, 窗口: { 发送窗口: '400 B', 最新确认: ack } });
  register(
    'hcia',
    'hcia-tcp',
    0,
    'TCP 连接与可靠传输',
    'sync',
    'HCIA-Datacom 第 1 章 1.5.1–1.5.3',
    '跟踪 TCP 三次握手与四次挥手；根据起始序号推算 seq 与 ack 的变化',
    'sequence',
    [
      [
        'TCP 首部与连接标识',
        '[[TCP]] 是面向连接的可靠传输协议，首部包含源端口、目的端口、[[seq / ack]] 与九个控制位。连接由一对套接字唯一标识。',
        [
          ['p', '源端口与目的端口各 16 位，用来区分应用进程；序列号与确认号各 32 位，分别表示本端发送数据的字节编号与期望收到的下一个字节编号。'],
          [
            'table',
            ['字段', '长度', '作用'],
            [
              ['源端口 / 目的端口', '各 16 位', '标识发送端与接收端应用'],
              ['序列号 seq', '32 位', '本段第一个数据字节的编号'],
              ['确认号 ack', '32 位', '期望下一次收到的字节编号'],
              ['数据偏移', '4 位', '首部长度，单位 4 字节'],
              ['控制位', '9 位', 'SYN、ACK、FIN、RST 等'],
              ['窗口大小', '16 位', '接收窗口，流量控制依据'],
            ],
          ],
          ['note', '控制位共九位，常用 SYN 建立连接、ACK 确认、FIN 结束连接、RST 重置连接。'],
        ],
      ],
      [
        '三次握手建立连接',
        '建立连接时双方交换初始序号：客户端发 SYN，服务端回 SYN+ACK，客户端再回 ACK。第三次确认后双方进入 ESTABLISHED。',
        [
          ['p', 'SYN 报文会消耗一个序号，因此确认号等于对方初始序号加 1。三次握手的目的是同步双方的初始序号并确认双向收发都正常。'],
          ['code', '客户端 → SYN seq=a\n服务端 → SYN+ACK seq=b ack=a+1\n客户端 → ACK ack=b+1'],
          ['note', '本例只交换连接管理报文，不讨论选项字段与窗口缩放。'],
        ],
      ],
      [
        '四次挥手与可靠传输',
        '断开连接需要四次交互：主动方发 FIN，对方确认；对方发 FIN，主动方确认。[[滑动窗口]]决定发送方在收到确认前最多能发送多少字节。',
        [
          ['p', 'TCP 把数据看作字节流，每个字节都有序号。接收方用累计确认告诉发送方下一个期望的字节编号，发送方据此重传未确认数据。'],
          [
            'ul',
            ['FIN 也消耗一个序号。', '主动关闭方最后进入 TIME-WAIT，等待 2MSL 后回到 CLOSED。', '发送窗口为 min（接收方通告窗口，拥塞窗口）。'],
          ],
          ['code', 'FIN → ACK → FIN → ACK（主动方进入 TIME-WAIT）'],
        ],
      ],
    ],
    {
      proto: 'tcp',
      meta: { level: '基础' },
      lifelines: ['客户端', '服务端'],
      params: [
        param('a', '客户端初始序号', [['100', '100'], ['500', '500']]),
        param('b', '服务端初始序号', [['300', '300'], ['800', '800']]),
      ],
      expected: {
        '100|300': '客户端与服务器以初始序号 100、300 完成三次握手和四次挥手，最终都进入 CLOSED。',
        '100|800': '客户端与服务器以初始序号 100、800 完成三次握手和四次挥手，最终都进入 CLOSED。',
        '500|300': '客户端与服务器以初始序号 500、300 完成三次握手和四次挥手，最终都进入 CLOSED。',
        '500|800': '客户端与服务器以初始序号 500、800 完成三次握手和四次挥手，最终都进入 CLOSED。',
      },
      build(p) {
        const a = +p.a,
          b = +p.b;
        const row = (short, title, explain, st, message, extra) =>
          step(short, title, explain, st, null, Object.assign({ message }, extra || {}));
        const steps = [
          row('SYN', '客户端发送 SYN', '客户端选择初始序号 ' + a + '，发送 SYN 报文请求建立连接，进入 SYN-SENT 状态。', states('SYN-SENT', 'LISTEN', '—', '—'), { label: 'SYN seq=' + a }),
          row('SYN+ACK', '服务端回复 SYN+ACK', '服务端选择自己的初始序号 ' + b + '，确认号填 ' + (a + 1) + '，表示已收到客户端的 SYN。', states('SYN-SENT', 'SYN-RCVD', '—', String(a + 1)), { label: 'SYN+ACK seq=' + b + ' ack=' + (a + 1), back: true }),
          row('ACK', '客户端完成确认', '客户端回复 ACK，确认号为 ' + (b + 1) + '。此时客户端进入 ESTABLISHED。', states('ESTABLISHED', 'SYN-RCVD', '—', String(b + 1)), { label: 'ACK ack=' + (b + 1) }),
          row('已建立', '连接建立完成', '服务端收到 ACK 后也进入 ESTABLISHED。双方初始序号分别是 ' + a + ' 与 ' + b + '，各自的下一个发送序号为初始序号加 1。', states('ESTABLISHED', 'ESTABLISHED', '400 B', String(b + 1)), undefined, {
            predict: predict('连接建立后，客户端下一个可发送的数据字节序号是多少？', [String(a + 1), String(b + 1), String(a)], 0, 'SYN 消耗一个序号，因此客户端下一个数据字节从 ' + (a + 1) + ' 开始。'),
          }),
          row('DATA', '客户端发送数据', '客户端发送 1 字节数据，序列号为 ' + (a + 1) + '。服务端收到后应确认 ' + (a + 2) + '。', states('ESTABLISHED', 'ESTABLISHED', '400 B', String(b + 1)), { label: 'DATA seq=' + (a + 1) }),
          row('ACK', '服务端确认数据', '服务端返回确认号 ' + (a + 2) + '，表示 ' + (a + 1) + ' 号字节已收到，期望下一个字节从 ' + (a + 2) + ' 开始。', states('ESTABLISHED', 'ESTABLISHED', '400 B', String(a + 2)), { label: 'ACK ack=' + (a + 2), back: true }),
          row('FIN', '客户端发起关闭', '客户端发送 FIN，序列号为 ' + (a + 2) + '，进入 FIN-WAIT-1，表示自己不再发送数据。', states('FIN-WAIT-1', 'ESTABLISHED', '400 B', String(a + 2)), { label: 'FIN seq=' + (a + 2) }),
          row('ACK', '服务端确认 FIN', '服务端回复 ACK，确认号为 ' + (a + 3) + '，进入 CLOSE-WAIT；客户端收到后进入 FIN-WAIT-2。', states('FIN-WAIT-2', 'CLOSE-WAIT', '400 B', String(a + 3)), { label: 'ACK ack=' + (a + 3), back: true }),
          row('FIN', '服务端发起关闭', '服务端发送自己的 FIN，序列号为 ' + (b + 1) + '，同时可重复确认 ' + (a + 3) + '，进入 LAST-ACK。', states('TIME-WAIT', 'LAST-ACK', '400 B', String(a + 3)), { label: 'FIN seq=' + (b + 1) + ' ack=' + (a + 3), back: true }),
          row('ACK', '客户端确认 FIN', '客户端回复 ACK，确认号为 ' + (b + 2) + '。服务端收到后进入 CLOSED，客户端在 TIME-WAIT 等待 2MSL 后进入 CLOSED。', states('CLOSED', 'CLOSED', '400 B', String(b + 2)), { label: 'ACK ack=' + (b + 2) }),
        ];
        return { steps };
      },
    }
  );
})(NetViz.data);
