(function ({ register, param, preset, predict, inspector, step }) {
  register(
    'window',
    2,
    '滑动窗口与重传',
    'window',
    'RFC 9293 · RFC 6298',
    '比较拥塞窗口和接收窗口；观察累计确认与超时重传',
    'sequence',
    [
      [
        '谁限制发送量',
        '[[滑动窗口]]限制尚未被确认的数据量。发送方还受到 [[cwnd]] 和接收端通告窗口 rwnd 的共同限制，取二者的较小值。',
      ],
      [
        '从哪里继续',
        '[[累计确认]]指向下一个期望的字节。即使后面的字节已经乱序到达，只要前面有缺口，累计确认号就不能越过它。',
      ],
    ],
    {
      proto: 'tcp',
      lifelines: ['发送方', '接收方'],
      params: [
        param('size', '发送上限（段）', ['4', '2', '6']),
        param(
          'loss',
          '首发丢包率',
          [
            ['0', '0%'],
            ['25', '25%'],
          ],
          'slider'
        ),
      ],
      presets: [preset('第 2 段丢失', { loss: '25' }), preset('超过接收窗口', { size: '6' })],
      expected: {
        '4|0': '首轮可发 4 段，最终 ACK=401。',
        '4|25': '先确认到 101，重传后 ACK=401。',
        '2|0': '先确认到 201，再确认到 401。',
        '2|25': '先确认到 101，补齐第 2 段后再发余下两段。',
        '6|0': '受 rwnd 限制，最多在途 4 段。',
        '6|25': '最多在途 4 段，补齐缺口后 ACK=401。',
      },
      build(p) {
        const cap = +p.size,
          w = Math.min(4, cap),
          lost = p.loss === '25',
          steps = [];
        const state = (base, s) => ({
          窗口状态: { 首个未确认字节: base, 接收窗口: '400 B', 发送上限: cap * 100 + ' B', 进展: s },
        });
        const win = (base, end) => ({ base, end, width: w });
        const data = (i, base, retry = false) => {
          const seq = 100 * (i - 1) + 1,
            drop = lost && i === 2 && !retry;
          const reason = drop
            ? '第 2 段在途中丢失，接收方仍然期望字节 101。'
            : retry
              ? '缺口没有被足够多的重复 ACK 触发快重传。等待重传计时器到期后，补发字节 101 到 200。'
              : i === 1
                ? '发送上限为 ' + cap + ' 段，接收方只通告 4 段，因此首轮最多发送 ' + w + ' 段。'
                : lost && base === 1
                  ? '接收方暂存乱序数据，缺口补齐前不能推进累计确认号。'
                  : '连续发送 100 个字节，序号标识该段的首字节。';
          steps.push(
            step(
              retry ? '重传' : '段 ' + i,
              retry ? '超时重传第 2 段' : '发送第 ' + i + ' 段' + (drop ? ' · 丢失' : ''),
              reason,
              state(base, drop ? '第 2 段丢失' : retry ? '补齐缺口' : '发送段 ' + i),
              inspector('TCP 数据段', [
                ['Seq', seq, '首字节序号'],
                ['Length', 100, '有效载荷字节数'],
                ['最后字节', seq + 99, '包含该字节'],
              ]),
              {
                message: {
                  label: (retry ? '重传  ' : '') + 'Seq=' + seq + '  Len=100' + (drop ? '  ×' : ''),
                  lost: drop,
                },
                window: win(base, retry ? w : i),
                note: '每段 100 B，共 4 段。25% 固定丢第 2 段。简化 ACK 时机，省略部分中间确认与拥塞窗口调整。',
              }
            )
          );
        };
        const ack = (a, ask) => {
          const reason =
            '接收方已经连续收到前 ' +
            (a - 1) +
            ' 字节，下一个期望序号为 ' +
            a +
            '。发送窗口左边界随[[累计确认]]向前滑动。';
          steps.push(
            step(
              '确认',
              '累计确认 ACK = ' + a,
              reason,
              state(a, '已确认 ' + (a - 1) + ' B'),
              inspector('TCP 确认段', [
                ['Ack', a, '下一期望字节'],
                ['Window', 400, '示意值，接收应用及时读取数据'],
              ]),
              {
                message: { label: 'ACK = ' + a, back: true },
                window: win(a, Math.max(w, (a - 1) / 100)),
                predict: ask
                  ? predict('接收方此时的累计确认号是多少？', ['101', '201', '401'], [101, 201, 401].indexOf(a), reason)
                  : null,
              }
            )
          );
        };
        for (let i = 1; i <= w; i++) data(i, 1);
        ack(lost ? 101 : w * 100 + 1, true);
        if (lost) {
          data(2, 101, true);
          ack(w * 100 + 1, false);
        }
        if (w < 4) {
          data(3, 201);
          data(4, 201);
          ack(401, false);
        }
        return { steps };
      },
    }
  );
})(NetViz.data);
