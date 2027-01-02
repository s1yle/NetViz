(function ({ register, param, preset, predict, step }) {
  register(
    'hcia',
    'hcia-ospf-neighbor',
    1,
    'OSPF 邻居建立与状态机',
    'sync',
    'HCIA-Datacom 第 2 章 2.5.1–2.5.2',
    '说出 OSPF 五种报文与邻居状态；判断区域 ID 或 Hello 参数不一致时邻居能否建立',
    'sequence',
    [
      [
        'OSPF 概述',
        '[[OSPF]] 是链路状态型内部网关协议，路由器之间交换 [[Hello 报文]] 发现邻居，再通过 DD、LSR、LSU、LSAck 同步链路状态数据库。',
        [
          ['p', 'OSPF 网络类型分为点到点、广播、NBMA 与点到多点。广播网络需要选举 DR 与 BDR，减少邻接关系数量。'],
          [
            'table',
            ['报文类型', '作用'],
            [
              ['Hello', '发现与维护邻居、选举 DR/BDR'],
              ['DD（Database Description）', '描述本地 LSDB 摘要'],
              ['LSR', '向邻居请求缺失的 LSA'],
              ['LSU', '携带完整 LSA 更新'],
              ['LSAck', '确认收到 LSU'],
            ],
          ],
          ['note', 'OSPF 直接封装在 IP 中，IP 协议号为 89。'],
        ],
      ],
      [
        '邻居状态机',
        '邻居从 Down 开始，互相收到 Hello 后进入 Init 与 2-Way；随后进入 ExStart、Exchange、Loading，最终到达 Full。',
        [
          ['p', '2-Way 表示双方已互相发现；Full 表示双方的链路状态数据库已经同步，可以计算路由。'],
          [
            'ul', ['Down：尚未收到邻居的 Hello。', 'Init：收到 Hello 但尚未看到自己的 Router-ID。', '2-Way：双方 Hello 中都包含对方 Router-ID。', 'ExStart / Exchange：协商主从并交换 DD 摘要。', 'Loading / Full：请求缺失 LSA，完成后达到 Full。'],
          ],
        ],
      ],
      [
        '邻居建立的条件',
        '两个接口要成为邻居，必须处于同一网段、同一区域，且 Hello 间隔、Dead 间隔、认证等参数一致；否则收到的 Hello 会被丢弃。',
        [
          ['p', 'Router-ID 用来唯一标识一台 OSPF 路由器。广播网络中 Router-ID 较大者更容易成为 DR，但主从协商与 DR 选举不是同一回事。'],
          [
            'table', ['参数', '默认值', '不一致的后果'], [
              ['区域 ID', 'Area 0', 'Hello 被丢弃，邻居无法建立'],
              ['Hello 间隔', '10 秒', 'Hello 被丢弃'],
              ['Dead 间隔', '40 秒（4 倍 Hello）', '邻居关系超时断开'],
              ['认证', '无', '报文校验失败被丢弃'],
            ],
          ],
        ],
      ],
    ],
    {
      proto: 'ip',
      meta: { level: '进阶' },
      lifelines: ['R1', 'R2'],
      params: [
        param('area', '区域 ID', [['same', '一致（Area 0）'], ['diff', '不一致（R2 为 Area 1）']]),
        param('hello', 'Hello/Dead 间隔', [['same', '一致（10 / 40 秒）'], ['diff', '不一致（R2 为 20 / 80 秒）']]),
      ],
      presets: [preset('区域不一致', { area: 'diff', hello: 'same' }), preset('间隔不一致', { area: 'same', hello: 'diff' })],
      expected: {
        'same|same': '参数一致，R1 与 R2 完成 Hello、2-Way、ExStart、Exchange、Loading，最终达到 Full。',
        'same|diff': 'Hello/Dead 间隔不一致，R2 丢弃 Hello，邻居停留在 Init/Down，无法建立。',
        'diff|same': '区域 ID 不一致，R2 丢弃 Hello，邻居停留在 Init/Down，无法建立。',
        'diff|diff': '区域 ID 与 Hello 间隔都不一致，R2 丢弃 Hello，邻居无法建立。',
      },
      build(p) {
        const ok = p.area === 'same' && p.hello === 'same';
        const st = (r1, r2, reason) => ({ 邻居状态: { R1: r1, R2: r2 }, 失败原因: { 说明: reason } });
        const rows = [[], []];
        const push = (short, title, explain, state, message, extra) => rows[0].push(step(short, title, explain, state, null, Object.assign({ message }, extra || {})));
        push('Hello', 'R1 发送 Hello', 'R1 从接口 10.0.0.1 向组播地址 224.0.0.5 发送 Hello，携带自己的 Router-ID 1.1.1.1 与区域 ID。', st('Init', 'Down', '—'), { label: 'Hello Router-ID 1.1.1.1' });
        if (!ok) {
          const why = p.area === 'diff' ? '区域 ID 不一致（R2 配置为 Area 1），Hello 被丢弃。' : 'Hello/Dead 间隔不一致（R2 为 20/80 秒），Hello 被丢弃。';
          push('校验', 'R2 检查 Hello 参数', why + ' R2 不会把 R1 加入邻居表。', st('Init', 'Down', why), undefined);
          push('失败', '邻居停留在 Init/Down', 'R1 继续重发 Hello，但仍被丢弃。双方无法进入 2-Way，后续 DD、LSU 交互都不会发生。', st('Init', 'Down', '参数不一致，邻居无法建立'), undefined);
          return { steps: rows[0] };
        }
        push('Hello', 'R2 回复 Hello', 'R2 收到的 Hello 中参数一致，于是回复自己的 Hello，并把 R1 的 Router-ID 1.1.1.1 加入邻居列表。', st('Init', 'Init', '—'), { label: 'Hello Router-ID 2.2.2.2 邻居 1.1.1.1', back: true });
        push('2-Way', 'R1 收到回复进入 2-Way', 'R1 在 R2 的 Hello 中看到自己的 Router-ID，确认双向通信正常，双方进入 2-Way。', st('2-Way', '2-Way', '—'), { label: 'Hello 邻居 2.2.2.2' });
        push('ExStart', '协商主从关系', '双方发送 DD 报文协商主从：Router-ID 较大的 R2（2.2.2.2）成为 Master，决定 DD 序列号。', st('ExStart', 'ExStart', '—'), { label: 'DD 主从协商', back: true });
        push('Exchange', '交换 DD 摘要', '主从协商完成后双方交换 DD 报文，描述各自链路状态数据库中的 LSA 摘要，不携带完整 LSA。', st('Exchange', 'Exchange', '—'), { label: 'DD 摘要' });
        push('Loading', '请求并更新 LSA', '比对 DD 摘要后，发现缺失或更新的 LSA 时发送 LSR 请求，对方用 LSU 发送完整 LSA，并回 LSAck 确认。', st('Loading', 'Loading', '—'), { label: 'LSR / LSU' });
        rows[0].push(step('Full', '达到 Full 状态', '双方链路状态数据库完成同步，邻居状态变为 Full，随后各自运行 SPF 算法计算最短路径树。', st('Full', 'Full', '邻居建立完成'), null, { predict: predict('OSPF 邻居状态最终达到 Full 说明什么？', ['双方 LSDB 已同步', '双方尚未交换 Hello', 'DR 选举失败'], 0, 'Full 表示双方的链路状态数据库已经同步。') }));
        return { steps: rows[0] };
      },
    }
  );
})(NetViz.data);
