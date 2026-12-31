(function ({ register, param, preset, predict, step, inspector }) {
  register(
    'congestion',
    2,
    '拥塞控制',
    'chart',
    'RFC 5681',
    '读懂 cwnd 的增长规律；比较超时与快恢复',
    'structure',
    [
      [
        '增长阶段',
        '[[cwnd]] 控制发送方在网络中尚未确认的数据量。[[慢启动]]期间在理想条件下每个 RTT 近似翻倍，到达阈值后可切换为拥塞避免，每 RTT 约增 1 个 MSS。',
      ],
      ['拥塞信号', '经典 Reno 中，超时会让窗口降至 1 个 [[MSS]]。收到三个重复 ACK 时，可以先[[快重传]]，再进入快恢复。'],
    ],
    {
      proto: 'tcp',
      params: [
        param('threshold', '初始 ssthresh（MSS）', ['4', '8']),
        param('round', '丢包时刻', [
          ['5', '第 5 轮'],
          ['7', '第 7 轮'],
        ]),
        param('event', '检测方式', [
          ['dup', '3 个重复 ACK'],
          ['rto', '超时'],
        ]),
      ],
      presets: [preset('触发超时', { event: 'rto' }), preset('延后丢包', { round: '7' })],
      expected: {
        '4|5|dup': '6 → 6 → 3 MSS，进入拥塞避免。',
        '4|5|rto': '窗口降为 1，阈值为 3 MSS。',
        '4|7|dup': '8 → 7 → 4 MSS，进入拥塞避免。',
        '4|7|rto': '窗口降为 1，阈值为 4 MSS。',
        '8|5|dup': '9 → 7.5 → 4.5 MSS，进入拥塞避免。',
        '8|5|rto': '窗口降为 1，阈值为 4.5 MSS。',
        '8|7|dup': '11 → 8.5 → 5.5 MSS，进入拥塞避免。',
        '8|7|rto': '窗口降为 1，阈值为 5.5 MSS。',
      },
      build(p) {
        let cwnd = 1,
          threshold = +p.threshold;
        const points = [],
          steps = [],
          dup = p.event === 'dup';
        function add(short, title, explain, ask = false) {
          points.push({ cwnd, threshold, short });
          steps.push(
            step(
              short,
              title,
              explain,
              { 发送端: { 阶段: short, cwnd: cwnd + ' MSS', ssthresh: threshold + ' MSS', 事件序号: steps.length + 1 } },
              inspector('TCP · 发送端变量', [
                ['cwnd', cwnd + ' MSS', '本地维护，不在报文中'],
                ['ssthresh', threshold + ' MSS', '慢启动阈值'],
              ]),
              {
                layer: steps.length,
                predict: ask ? predict('丢包后窗口会立即回到 1 MSS 吗？', ['会', '不会'], dup ? 1 : 0, explain) : null,
                note: '经典 Reno 示意。初值 1 MSS，每轮发送满窗口。假设丢包时在途量等于窗口，阈值取一半，忽略延迟 ACK。',
              }
            )
          );
        }
        for (let i = 1; i <= +p.round; i++) {
          add(
            cwnd < threshold ? '慢启动' : '拥塞避免',
            '第 ' + i + ' 轮 · ' + cwnd + ' MSS',
            cwnd < threshold
              ? '[[慢启动]]期间，每个确认新数据的 ACK 推动窗口增加。理想情况下每轮翻倍。'
              : '窗口达到或超过阈值，进入拥塞避免。每轮约增加 1 MSS。'
          );
          if (i < +p.round) cwnd = cwnd < threshold ? Math.min(threshold, cwnd * 2) : cwnd + 1;
        }
        threshold = Math.max(2, cwnd / 2);
        cwnd = dup ? threshold + 3 : 1;
        add(
          dup ? '快恢复' : '超时',
          dup ? '快重传并进入快恢复' : '重传计时器到期',
          dup
            ? '收到三个重复 ACK，立即重传缺失段。阈值降至 ' + threshold + ' MSS，临时窗口为新阈值加 3 MSS。'
            : '重传超时，阈值降至 ' + threshold + ' MSS，窗口退回 1 MSS，重新慢启动。',
          true
        );
        cwnd = dup ? threshold : 2;
        add(
          dup ? '拥塞避免' : '慢启动',
          dup ? '退出快恢复' : '重新增长',
          dup ? '新的累计确认覆盖丢失段，窗口回到新阈值，随后线性增长。' : '重传段得到确认，窗口由 1 增长至 2 MSS。'
        );
        return { layout: { kind: 'curve', points }, steps };
      },
    }
  );
})(NetViz.data);
