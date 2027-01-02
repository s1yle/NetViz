(function ({ register, param, preset, step, inspector }) {
  const frames = {
    eth2: {
      label: 'Ethernet II 格式',
      fields: ['目的 MAC 6 B', '源 MAC 6 B', '类型 2 B', '数据 46–1500 B', 'FCS 4 B'],
      widths: [6, 6, 2, 46, 4],
      kind: '类型字段 2 字节，取值 ≥ 0x0600（如 0x0800 表示 IPv4，0x0806 表示 ARP）',
      data: '数据字段 46–1500 字节',
      kindShort: '类型字段（2 B）',
      dataShort: '数据 46–1500 B',
      unit: '帧长 64–1518 字节',
    },
    ieee: {
      label: 'IEEE 802.3 格式',
      fields: ['目的 MAC 6 B', '源 MAC 6 B', '长度 2 B', 'LLC 3 B', 'SNAP 5 B', '数据 38–1492 B', 'FCS 4 B'],
      widths: [6, 6, 2, 3, 5, 38, 4],
      kind: '长度字段 2 字节，取值 ≤ 1500，表示 LLC 与数据的字节数',
      data: '数据字段 38–1492 字节，前面还有 LLC 3 B 与 SNAP 5 B',
      kindShort: '长度字段（2 B）',
      dataShort: '数据 38–1492 B',
      unit: '帧长 64–1518 字节',
    },
  };
  register(
    'hcia',
    'hcia-eth-frame',
    2,
    '以太网帧封装',
    'box',
    'HCIA-Datacom 第 3 章 3.1.2',
    '说出 Ethernet II 与 IEEE 802.3 帧的字段顺序与长度；比较类型字段与长度字段的区别',
    'structure',
    [
      [
        '以太网帧的基本格式',
        '[[以太网帧]]以目的 MAC 与源 MAC 开头，中间是类型或长度字段，随后是数据与 FCS。帧长最短 64 字节、最长 1518 字节。',
        [
          ['p', '目的 MAC 与源 MAC 各 6 字节，FCS 为 4 字节校验序列。数据不足 46 字节时需要填充到 46 字节，保证最短帧长为 64 字节。'],
          ['figure', 'strips', -1, 'Ethernet II 帧的字段与比例'],
        ],
      ],
      [
        'Ethernet II 与 IEEE 802.3',
        '[[Ethernet II 帧]]用 2 字节类型字段指明上层协议（如 0x0800 为 IPv4）；[[IEEE 802.3 帧]]同一位置放长度字段，并用 LLC 与 SNAP 标识上层协议。',
        [
          ['table', ['格式', '第 3 个字段', '数据部分', '典型用途'], [
            ['Ethernet II', '类型 Type（2 B）', '46–1500 B', 'TCP/IP 网络最常用'],
            ['IEEE 802.3', '长度 Length（2 B）', 'LLC 3 B + SNAP 5 B + 38–1492 B', '需要 LLC/SNAP 的协议'],
          ]],
          ['note', '当类型/长度字段取值大于等于 0x0600 时表示类型，小于等于 1500 时表示长度。'],
        ],
      ],
      [
        'FCS 与帧长限制',
        'FCS 是 4 字节的[[FCS]]（帧校验序列），接收端用它检查帧在传输中是否损坏；校验失败的帧直接丢弃。',
        [
          ['p', '以太网帧的最小长度为 64 字节，最大为 1518 字节（不含前导码与帧间隙）。超过最大长度的帧称为超长帧。'],
          ['code', 'Ethernet II：目的 MAC(6) | 源 MAC(6) | 类型(2) | 数据(46–1500) | FCS(4)\n802.3：目的 MAC(6) | 源 MAC(6) | 长度(2) | LLC(3) | SNAP(5) | 数据(38–1492) | FCS(4)'],
        ],
      ],
    ],
    {
      meta: { level: '基础' },
      layout: { kind: 'strips', title: '以太网帧格式', strips: [] },
      params: [param('format', '帧格式', [['eth2', 'Ethernet II'], ['ieee', 'IEEE 802.3']])],
      presets: [preset('IEEE 802.3', { format: 'ieee' })],
      expected: {
        eth2: 'Ethernet II 帧包含目的 MAC、源 MAC、类型 2 B、数据 46–1500 B 与 FCS，帧长 64–1518 字节。',
        ieee: 'IEEE 802.3 帧在长度字段后带 LLC 3 B 与 SNAP 5 B，数据 38–1492 B，帧长 64–1518 字节。',
      },
      build(p) {
        const d = frames[p.format];
        const total = d.widths.reduce((a, b) => a + b, 0);
        let acc = 0;
        const blocks = d.fields.map((text, i) => {
          const w = (d.widths[i] / total) * 100;
          const b = { text, x: +acc.toFixed(2), w: +w.toFixed(2) };
          acc += w;
          return b;
        });
        const strips = [
          { label: d.label + '（按最小帧长 64 B 的比例）', blocks, at: 0 },
          { label: '第 3 个字段与数据部分', blocks: [{ text: d.kindShort, x: 0, w: 50, sub: '类型 / 长度' }, { text: d.dataShort, x: 50, w: 50, sub: '数据' }], at: 1 },
        ];
        return {
          layout: { kind: 'strips', title: d.label, subtitle: d.unit, strips },
          steps: [
            step('字段顺序', d.label + ' 字段布局', d.label + '：' + d.fields.join(' | ') + '。' + d.unit + '。', { 帧封装: { 格式: d.label, 字段顺序: d.fields.join(' | '), 第三个字段: d.kindShort, 当前说明: '字段布局' } }, inspector('以太网帧', [['目的 MAC', '00-9A-CD-00-00-02'], ['源 MAC', '00-9A-CD-00-00-01'], [p.format === 'eth2' ? '类型' : '长度', p.format === 'eth2' ? '0x0800' : '46'], ['FCS', '4 字节']]), { layer: 0 }),
            step('格式区别', '类型字段与长度字段的区别', d.kind + '。' + d.data + '，' + d.unit + '。', { 帧封装: { 格式: d.label, 字段顺序: d.fields.join(' | '), 第三个字段: d.kindShort, 当前说明: '格式区别' } }, null, { layer: 1 }),
          ],
        };
      },
    }
  );
})(NetViz.data);
