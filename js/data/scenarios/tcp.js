(function ({ register, param, preset, predict, inspector, step }) {
  register(
    'tcp',
    2,
    'TCP 握手与挥手',
    'swap',
    'RFC 9293',
    '推导双方序号与确认号；追踪主动关闭和被动关闭的状态',
    'sequence',
    [
      [
        '同步序号',
        '[[三次握手]]让双方分别告知自己的起始序号，再确认对方的序号。SYN 和 FIN 各占一个序号，纯 ACK 不占序号。',
      ],
      [
        '两个方向独立关闭',
        '一方发送 FIN 后，仍然可以接收数据。另一方先确认，等应用也准备好关闭时再发 FIN。这里演示典型的[[四次挥手]]，确认和 FIN 也可能合并。',
      ],
    ],
    {
      proto: 'tcp',
      lifelines: ['客户端', '服务器'],
      params: [param('a', '客户端 ISN', ['100', '300', '1000']), param('b', '服务端 ISN', ['500', '800'])],
      presets: [preset('较大初始序号', { a: '1000', b: '800' })],
      expected: {
        '100|500': '握手确认号依次为 101、501，最后 ACK 为 502。',
        '100|800': '握手确认号依次为 101、801，最后 ACK 为 802。',
        '300|500': '握手确认号依次为 301、501，最后 ACK 为 502。',
        '300|800': '握手确认号依次为 301、801，最后 ACK 为 802。',
        '1000|500': '握手确认号依次为 1001、501，最后 ACK 为 502。',
        '1000|800': '握手确认号依次为 1001、801，最后 ACK 为 802。',
      },
      build(p) {
        const a = +p.a,
          b = +p.b;
        const rows = [
          [
            'SYN',
            '客户端发起连接',
            '服务器处于 LISTEN。客户端发出 SYN，初始序号是 ' + a + '，等待服务器确认。',
            0,
            a,
            null,
            'SYN-SENT',
            'SYN-RECEIVED',
          ],
          [
            'SYN + ACK',
            '服务器确认并同步',
            '服务器确认客户端的 SYN，确认号为 ' + (a + 1) + '。它也要同步自己的序号，所以同时设置 SYN。',
            1,
            b,
            a + 1,
            'ESTABLISHED',
            'SYN-RECEIVED',
          ],
          [
            'ACK',
            '三次握手完成',
            '客户端确认服务器的 SYN。服务器收到后也进入 ESTABLISHED。此处的纯 ACK 不消耗序号。',
            0,
            a + 1,
            b + 1,
            'ESTABLISHED',
            'ESTABLISHED',
          ],
          [
            'FIN + ACK',
            '客户端主动关闭',
            '本例没有传输应用数据，客户端下一序号仍是 ' + (a + 1) + '。FIN 表明客户端不再发送数据。',
            0,
            a + 1,
            b + 1,
            'FIN-WAIT-1',
            'CLOSE-WAIT',
          ],
          [
            'ACK',
            '服务器确认 FIN',
            '收到 FIN 后，服务器的确认号增加 1。客户端进入 FIN-WAIT-2，等待服务器关闭发送方向。',
            1,
            b + 1,
            a + 2,
            'FIN-WAIT-2',
            'CLOSE-WAIT',
          ],
          [
            'FIN + ACK',
            '服务器关闭发送方向',
            '服务器应用也关闭连接，发送自己的 FIN。上一次纯 ACK 没有消耗序号。',
            1,
            b + 1,
            a + 2,
            'TIME-WAIT',
            'LAST-ACK',
          ],
          [
            'ACK',
            '最后一次确认',
            '服务器收到 ACK 后关闭。客户端在 [[TIME_WAIT]] 中等待 2 倍 [[MSL]]，以便重发可能丢失的最后一个 ACK，并让旧报文自然消失。',
            0,
            a + 2,
            b + 2,
            'TIME-WAIT',
            'CLOSED',
          ],
        ];
        const steps = rows.map(([flags, title, explain, back, seq, ack, l, r], i) =>
          step(
            flags,
            title,
            explain,
            { 连接状态: { 客户端: l, 服务器: r } },
            inspector('TCP 首部', [
              ['源端口', back ? 80 : 50231, '发送进程'],
              ['目的端口', back ? 50231 : 80, '接收进程'],
              ['Flags', flags, '控制位'],
              ['Seq', seq, '报文段序号'],
              ['Ack', ack === null ? '—' : ack, '下一期望字节'],
              ['数据长度', 0, '字节'],
            ]),
            {
              message: { back, label: flags + '   seq=' + seq + (ack === null ? '' : '   ack=' + ack) },
              predict:
                i === 1
                  ? predict(
                      '服务器如何确认第一个 SYN？',
                      [String(a), String(a + 1), String(b + 1)],
                      1,
                      '客户端 SYN 占一个序号，确认号是 ' + (a + 1) + '。'
                    )
                  : null,
              note: '序号为示意值。状态按发送和接收事件展示，相邻响应拆开播放。',
            }
          )
        );
        steps.push(
          step(
            '关闭',
            '等待 2MSL 后关闭',
            '等待期结束，客户端释放连接状态。回看前面的报文，比较 SYN、FIN 和纯 ACK 对序号的影响。',
            { 连接状态: { 客户端: 'CLOSED', 服务器: 'CLOSED' } },
            null
          )
        );
        return { steps };
      },
    }
  );
})(NetViz.data);
