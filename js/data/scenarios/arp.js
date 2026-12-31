(function ({ register, param, cable, preset, predict, node, link, packet, inspector, step }) {
  const A = '192.168.1.10',
    B = '192.168.1.20',
    G = '192.168.1.1';
  const ma = 'AA:AA:AA:00:00:01',
    mb = 'BA:BB:BB:00:00:02';
  const none = 'PC1 未收到应答，缓存中没有新增的映射。';
  const broken = '请求无法到达交换机，PC2 收不到请求，PC1 缓存为空。';
  register(
    'arp',
    1,
    'ARP 地址解析',
    'nodes',
    'RFC 826',
    '解释为什么已知 IP 还需要 MAC；区分广播请求与单播应答；读懂 ARP 缓存',
    'topology',
    [
      [
        '找到下一跳',
        '以太网帧靠 MAC 地址投递。在同一子网中，主机用 [[ARP]] 查询对方的 MAC。跨网段时，主机通常查询默认网关的 MAC。第一次请求一般用[[广播]]。',
      ],
      [
        '请求和应答',
        '请求里已经写明了请求方的 IP 和 MAC。目标主机可以直接向请求方[[单播]]应答。这里假定没有代理 ARP，且每个 IP 都唯一。',
      ],
      [
        '缓存命中与未命中',
        '先查本机的 [[ARP 缓存]]。未命中时，主机发出请求，交换机[[泛洪]]，目标主机应答，请求方再把映射写入缓存。',
      ],
    ],
    {
      proto: 'arp',
      params: [
        cable('PC1 链路'),
        param(
          'attach',
          'PC2 接入',
          [
            ['sw', '接交换机'],
            ['none', '不接入'],
          ],
          'attach'
        ),
        param('mask', 'PC1 子网掩码', [
          ['24', '/24'],
          ['28', '/28'],
        ]),
      ],
      presets: [
        preset('掩码错误', { mask: '28' }),
        preset('PC2 离线', { attach: 'none' }),
        preset('链路断开', { link: 'off' }),
      ],
      expected: {
        'on|sw|24': B + ' → ' + mb + '。PC2 单播应答，PC1 写入缓存。',
        'on|sw|28': 'PC1 查询网关 ' + G + '，PC2 不应答。' + none,
        'on|none|24': '广播已发出，PC2 没有接入。' + none,
        'on|none|28': '查询网关 ' + G + '，网关不在此拓扑中。' + none,
        'off|sw|24': broken,
        'off|sw|28': broken,
        'off|none|24': broken,
        'off|none|28': broken,
      },
      build(p) {
        const up = p.link === 'on',
          also = p.attach === 'sw',
          local = p.mask === '24';
        const target = local ? B : G,
          success = up && also && local;
        const topology = {
          nodes: [
            node('pc1', 'pc', 'PC1', 0.168, 0.59, A + '/' + p.mask, ma, { 默认网关: G }),
            node('sw', 'switch', '交换机', 0.5, 0.19, null, null, { 类型: '二层交换机', 转发依据: '目的 MAC 地址' }),
            node('pc2', 'pc', 'PC2', 0.832, 0.59, B + '/24', mb),
          ],
          links: [link('pc1', 'sw', !up), link('sw', 'pc2', !also)],
        };
        const tables = (i) => ({
          'ARP 缓存表': { PC1: i === 4 && success ? [[B, mb]] : [], PC2: i >= 2 && success ? [[A, ma]] : [] },
          ...(!success
            ? {
                解析状态: {
                  '目标 IP': target,
                  结果: [
                    '缓存未命中',
                    up ? '已广播' : '本机断链',
                    up && also ? '已转发' : '未送达',
                    '无应答',
                    '解析失败',
                  ][i],
                },
              }
            : {}),
        });
        const frame = (reply) =>
          inspector(reply ? 'ARP 应答 · 单播帧' : 'ARP 请求 · 广播帧', [
            ['目的 MAC', reply ? ma : 'FF:FF:FF:FF:FF:FF', reply ? '请求方 PC1' : '以太网广播地址'],
            ['源 MAC', reply ? mb : ma, reply ? 'PC2' : 'PC1'],
            ['以太类型', '0x0806', 'ARP'],
            ['硬件类型', '1', '以太网'],
            ['协议类型', '0x0800', 'IPv4'],
            ['硬件地址长度', '6', '字节'],
            ['协议地址长度', '4', '字节'],
            ['操作码', reply ? '2' : '1', reply ? '应答' : '请求'],
            ['发送方 MAC', reply ? mb : ma, '发送端的硬件地址'],
            ['发送方 IP', reply ? B : A, '发送端的 IPv4 地址'],
            ['目标 MAC', reply ? ma : '00:00:00:00:00:00', reply ? '请求端硬件地址' : '未知，本例填 0'],
            ['目标 IP', reply ? A : target, '查询或应答的对象'],
          ]);
        const req = frame(false);
        return {
          topology,
          steps: [
            step(
              '查询缓存',
              'PC1 查询 ARP 缓存',
              local
                ? 'PC1 要向 PC2（192.168.1.20）发送数据。它先查询本机的 [[ARP 缓存]]，看看是否已有目标 IP 对应的 MAC 地址。'
                : '按 /28 掩码计算，PC1 与 PC2 分属两个子网。PC1 需要先找到网关 192.168.1.1 的 MAC 地址。',
              tables(0),
              null,
              {
                highlight: ['pc1'],
                bubble: ['pc1', 'MAC 地址？'],
                dwell: 2400,
                hint: [
                  '为什么有了 IP 地址，还需要 MAC 地址？',
                  'IP 地址决定最终目的地，以太网帧还需要下一跳的 MAC 地址才能在当前链路上交付。',
                ],
              }
            ),
            step(
              up ? '广播请求' : '发送失败',
              up ? 'PC1 广播 ARP 请求' : 'PC1 的链路已断开',
              up
                ? '缓存没有命中。PC1 发出[[广播]]，询问“谁的 IP 是 ' +
                    target +
                    '？”外层帧的目的 MAC 为全 1，ARP 报文内的目标 MAC 暂填全 0。'
                : '即使已经选出了下一跳，网线断开也会让请求停在本机。交换机没有收到这帧。',
              tables(1),
              up ? req : null,
              {
                highlight: ['pc1', 'pc1-sw'],
                packets: up ? [packet('pc1-sw', 'ARP 请求', 'arp')] : [],
                hint: [
                  '本次查询的目标是谁？',
                  local ? 'PC2 与 PC1 在同一子网，直接查 PC2。' : 'PC2 跨网段，查询的是网关。',
                ],
              }
            ),
            step(
              up && also ? '交换机泛洪' : '检查链路',
              !up ? '交换机未收到请求' : !also ? '没有可用的出端口' : '交换机泛洪广播帧',
              !up
                ? 'PC1 断链，交换机无法转发请求。'
                : !also
                  ? '交换机收到广播，但 PC2 没有接入，拓扑中没有其他可转发的端口。'
                  : '交换机学习 PC1 的源 MAC 和入端口，再将广播帧从同一 VLAN 的其他可用端口发出。PC2 收到请求并检查目标 IP。',
              tables(2),
              up ? req : null,
              {
                highlight: ['sw', 'sw-pc2', 'pc2'],
                packets: up && also ? [packet('sw-pc2', 'ARP 请求', 'arp')] : [],
              }
            ),
            step(
              success ? '单播应答' : '无人应答',
              success ? 'PC2 单播回复 ARP 应答' : 'PC1 等不到应答',
              success
                ? '目标 IP 与 PC2 匹配。PC2 已从请求中得知 PC1 的 MAC 地址，于是用[[单播]]发回应答。交换机通过刚学到的端口把帧发往 PC1。'
                : !up
                  ? '请求没有离开 PC1，恢复链路后才能继续。'
                  : !also
                    ? '没有主机收到广播，请检查接入状态。'
                    : '目标 IP 是网关地址，与 PC2 不匹配。这个局域网里没有网关设备，因此不会收到应答。',
              tables(3),
              success ? frame(true) : null,
              {
                predict: predict(
                  '在当前配置下，PC2 会怎么做？',
                  ['单播回复 PC1', '广播回复所有主机', '不会应答'],
                  success ? 0 : 2,
                  success
                    ? 'PC2 匹配目标 IP，且已知 PC1 的 MAC，直接单播回复。'
                    : '请求未送达 PC2，或请求的不是 PC2 的地址。'
                ),
                packets: success
                  ? [
                      packet('sw-pc2', 'ARP 应答', 'arp', true, 0, 1100),
                      packet('pc1-sw', 'ARP 应答', 'arp', true, 1200, 1100),
                    ]
                  : [],
                highlight: success ? [] : ['pc2'],
              }
            ),
            step(
              success ? '更新缓存' : '解析失败',
              success ? 'PC1 写入 ARP 缓存' : '地址解析失败',
              success
                ? 'PC1 保存 IP 与 MAC 的映射。缓存有效期间，再向 PC2 发送数据就能直接填写帧头，不必每次都广播查询。'
                : '重试仍收不到应答，PC1 没有可用的下一跳 MAC。打开实验面板，恢复链路、接入 PC2，并把 PC1 掩码改回 /24 后再试。',
              tables(4),
              success ? frame(true) : null,
              {
                highlight: ['pc1'],
                bubble: ['pc1', success ? '已缓存' : '解析失败'],
                note: success ? '示例地址仅用于区分设备。缓存老化时间因系统而异。' : '省略重复请求和实际等待时长。',
              }
            ),
          ],
        };
      },
    }
  );
})(NetViz.data);
