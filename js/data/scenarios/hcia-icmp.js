(function ({ register, param, preset, node, link, packet, inspector, step }) {
  const chain = ['r1', 'r2', 'r3', 'r4', 'r5'];
  const nodes = chain.map((id, i) => node(id, 'router', 'R' + (i + 1), 0.12 + i * 0.19, i % 2 ? 0.36 : 0.46, (i + 1) + '.' + (i + 1) + '.' + (i + 1) + '.' + (i + 1), '00-9A-CD-00-00-0' + (i + 1)));
  const links = [0, 1, 2, 3].map((i) => link(chain[i], chain[i + 1]));
  const inspect = (kind, type, code, ttl) => inspector('ICMP · IPv4（协议号 1）', [['类型 Type', type, kind], ['代码 Code', code, '子类型'], ['TTL', ttl, '当前生存时间'], ['目的 IP', '5.5.5.5', 'R5 Loopback 0'], ['源 IP', '1.1.1.1', 'R1 Loopback 0']]);
  register(
    'hcia',
    'hcia-icmp',
    1,
    'ICMP、ping 与 tracert',
    'pulse',
    'HCIA-Datacom 第 2 章 2.5.8',
    '说出 ICMP 常见消息类型与代码；解释 ping 与 tracert 的探测过程及 TTL 的作用',
    'topology',
    [
      [
        'ICMP 与常见消息',
        '[[ICMP]] 是网络层协议，封装在 IP 中（协议号 1），用于传递差错报告与网络探测信息。首部包含类型、代码与校验和。',
        [
          ['p', 'ICMP 不负责可靠传输，只把网络中的异常情况告诉源端，或回应探测请求。'],
          [
            'table', ['类型', '代码', '消息'], [
              ['0', '0', '回声应答 Echo Reply'],
              ['3', '0–3', '目标网络 / 主机 / 协议 / 端口不可达'],
              ['8', '0', '回声请求 Echo Request'],
              ['11', '0', '传输途中 TTL 超时'],
            ],
          ],
        ],
      ],
      [
        'ping 工具',
        'ping 发送 [[回显请求]]（Type 8）并等待 [[回显应答]]（Type 0）。若数据包在途中 TTL 耗尽，路由器回送 Type 11 超时消息。',
        [
          ['p', 'ping 用来检测源与目的之间是否可达及往返时延。请求每经过一台路由器 TTL 减 1，减到 0 即被丢弃。'],
          ['code', 'ping 5.5.5.5 → Echo Request Type 8 → R5 收到后回 Echo Reply Type 0'],
          ['note', '本例 R1 的 Loopback 0 为 1.1.1.1，R5 的 Loopback 0 为 5.5.5.5。'],
        ],
      ],
      [
        'tracert 路由追踪',
        '[[tracert 探测]]逐次发送 TTL 递增的探测报文：第一轮 TTL=1 在 R2 超时，第二轮 TTL=2 在 R3 超时，从而逐跳发现路径。',
        [
          ['p', '中间路由器丢弃 TTL 到期的报文并回送 Type 11，源端记录其源地址；到达目的主机后返回 Type 0，追踪结束。'],
          [
            'table', ['探测轮次', 'TTL', '结果'], [
              ['第 1 轮', '1', 'R2 回送超时消息'],
              ['第 2 轮', '2', 'R3 回送超时消息'],
              ['第 3 轮', '3', 'R4 回送超时消息'],
              ['第 4 轮', '4', 'R5 回送回显应答'],
            ],
          ],
        ],
      ],
    ],
    {
      proto: 'ip',
      meta: { level: '基础', mixNote: '本课以工具（ping / tracert）与初始 TTL 切换观察探测过程，不设链路槽位。' },
      params: [param('tool', '探测工具', [['ping', 'ping'], ['tracert', 'tracert']]), param('ttl', '初始 TTL / 探测上限', [['64', '64（足够到达）'], ['2', '2'], ['1', '1']])],
      presets: [preset('TTL 不足的 ping', { tool: 'ping', ttl: '2' }), preset('完整 tracert', { tool: 'tracert', ttl: '64' })],
      expected: {
        'ping|64': 'ping：请求经 R2、R3、R4 到达 R5，R5 回送 Type 0 回显应答，ping 成功。',
        'ping|2': 'ping：请求到达 R3 时 TTL 减为 0，R3 回送 Type 11 超时消息，ping 失败。',
        'ping|1': 'ping：请求到达 R2 时 TTL 减为 0，R2 回送 Type 11 超时消息，ping 失败。',
        'tracert|64': 'tracert：依次发出 TTL 1 至 4 的探测，逐跳得到 R2、R3、R4 的超时消息，最后 R5 回显应答，得到完整路径。',
        'tracert|2': 'tracert：发出 TTL 1、2 的探测，得到 R2、R3 两跳的超时消息。',
        'tracert|1': 'tracert：发出 TTL 1 的探测，得到 R2 的超时消息，识别出第一跳。',
      },
      build(p) {
        const tool = p.tool, t = +p.ttl;
        const st = (cur, ttl, result) => ({ '逐跳 TTL': { 工具: tool, 当前设备: cur, TTL: String(ttl), 结果: result } });
        const steps = [];
        if (tool === 'ping') {
          steps.push(step('发出请求', 'R1 发送 ICMP 回显请求', 'R1 向 5.5.5.5 发送 Echo Request（Type 8，Code 0），初始 TTL 为 ' + t + '。', st('R1', t, '请求已发出'), inspect('回显请求', 8, 0, t), { highlight: ['r1', 'r1-r2'], packets: [packet('r1-r2', 'Echo Request', 'icmp')] }));
          let cur = t;
          for (let i = 1; i < 5; i++) {
            cur--;
            const id = chain[i], name = 'R' + (i + 1);
            if (cur <= 0) {
              steps.push(step('TTL 耗尽', name + ' 丢弃并回送超时消息', name + ' 收到请求后把 TTL 减为 0，丢弃数据包并向 R1 回送 ICMP 超时消息（Type 11，Code 0），ping 失败。', st(name, 0, 'TTL 耗尽：' + name + ' 回送 Type 11'), inspect('超时消息', 11, 0, 0), { highlight: [id] }));
              return { topology: { nodes, links }, steps };
            }
            if (i === 4) {
              steps.push(step('到达目的', 'R5 回送回显应答', 'R5 收到 TTL 为 ' + cur + ' 的回显请求，向 R1 返回 Echo Reply（Type 0，Code 0），ping 成功。', st(name, cur, '成功：R5 回送 Type 0'), inspect('回显应答', 0, 0, cur), { highlight: [id] }));
            } else {
              steps.push(step('转发', name + ' 转发回显请求', name + ' 把 TTL 减为 ' + cur + ' 后继续向下一跳转发回显请求。', st(name, cur, '转发中'), inspect('回显请求', 8, 0, cur), { highlight: [id, chain[i] + '-' + chain[i + 1]], packets: [packet(chain[i] + '-' + chain[i + 1], 'Echo Request', 'icmp')] }));
            }
          }
          return { topology: { nodes, links }, steps };
        }
        const maxK = t >= 5 ? 4 : t;
        for (let k = 1; k <= maxK; k++) {
          steps.push(step('探测 ' + k, 'R1 发送 TTL=' + k + ' 的探测报文', 'R1 发出第 ' + k + ' 轮探测，TTL 设为 ' + k + '。报文经过 ' + k + ' 台路由器后 TTL 变为 0。', st('R1 → R' + (k + 1), k, '探测发出'), inspect('探测报文', 8, 0, k), { highlight: ['r1', 'r1-r2'], packets: [packet('r1-r2', '探测 TTL ' + k, 'icmp')] }));
          const name = 'R' + (k + 1), id = chain[k];
          if (k === 4) steps.push(step('终点响应', 'R5 回送回显应答', '探测报文到达终点 R5，R5 回送 Echo Reply（Type 0），tracert 得知路径终点。', st(name, 0, '终点 R5：Type 0 应答'), inspect('回显应答', 0, 0, k - 1), { highlight: [id] }));
          else steps.push(step('第 ' + k + ' 跳', name + ' 回送超时消息', name + ' 把 TTL 减为 0，丢弃探测报文并回送 Type 11 超时消息，源端据此识别出第 ' + k + ' 跳是 ' + name + '。', st(name, 0, '第 ' + k + ' 跳：' + name + ' 回送 Type 11'), inspect('超时消息', 11, 0, 0), { highlight: [id] }));
        }
        return { topology: { nodes, links }, steps };
      },
    }
  );
})(NetViz.data);
