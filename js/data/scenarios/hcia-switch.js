(function ({ register, param, preset, node, link, packet, inspector, step }) {
  const nodes = [
    node('pc1', 'pc', 'PC1', 0.14, 0.28, '192.168.1.10', '00-9A-CD-00-00-01'),
    node('pc2', 'pc', 'PC2', 0.14, 0.76, '192.168.1.20', '00-9A-CD-00-00-02'),
    node('pc3', 'pc', 'PC3', 0.86, 0.28, '192.168.1.30', '00-9A-CD-00-00-03'),
    node('pc4', 'pc', 'PC4', 0.86, 0.76, '192.168.1.40', '00-9A-CD-00-00-04'),
    node('sw', 'switch', 'SW1', 0.5, 0.52, '192.168.1.254', '00-9A-CD-00-00-0A'),
  ];
  const links = [link('pc1', 'sw'), link('pc2', 'sw'), link('pc3', 'sw'), link('pc4', 'sw')];
  const mac = (i) => '00-9A-CD-00-00-0' + i;
  const cases = {
    unknown: { src: 'pc1', srcMac: mac(1), dstMac: mac(4), kind: '未知单播帧', result: '泛洪到 G0/0/2、G0/0/3、G0/0/4', out: ['pc2', 'pc3', 'pc4'] },
    known: { src: 'pc1', srcMac: mac(1), dstMac: mac(2), kind: '已知单播帧', result: '仅从 G0/0/2 转发给 PC2', out: ['pc2'] },
    broadcast: { src: 'pc1', srcMac: mac(1), dstMac: 'FF-FF-FF-FF-FF-FF', kind: '广播帧', result: '泛洪到 G0/0/2、G0/0/3、G0/0/4', out: ['pc2', 'pc3', 'pc4'] },
    same: { src: 'pc3', srcMac: mac(3), dstMac: mac(3), kind: '同端口单播帧', result: '目的端口与入端口相同，丢弃', out: [] },
  };
  register(
    'hcia',
    'hcia-switch',
    2,
    '交换机转发与 MAC 地址表',
    'switch',
    'HCIA-Datacom 第 3 章 3.2',
    '说出交换机学习、转发、泛洪、丢弃四种动作；根据目的 MAC 判断帧的处理方式',
    'topology',
    [
      [
        'MAC 地址学习',
        '交换机收到帧时先读取源 MAC 与入端口，把映射写入 [[MAC 地址表]]，这一过程称为[[MAC 地址学习]]。随后再根据目的 MAC 决定转发、泛洪还是丢弃。',
        [
          ['p', '交换机从网桥发展而来，每个端口都是独立冲突域。转发表项带老化时间，长期没有流量的表项会被删除。'],
          ['code', '收到帧 → 学习源 MAC 与入端口 → 查目的 MAC → 转发 / 泛洪 / 丢弃'],
        ],
      ],
      [
        '三种转发行为',
        '目的 MAC 在表中且出端口不同于入端口时单播转发；目的 MAC 不在表中或为广播地址时[[泛洪]]；目的端口与入端口相同时丢弃。',
        [
          ['table', ['帧类型', '目的 MAC', '交换机动作'], [
            ['已知单播帧', '表中存在，端口 ≠ 入端口', '从对应端口转发'],
            ['未知单播帧', '表中不存在', '泛洪到除入端口外的其他端口'],
            ['广播帧', 'FF-FF-FF-FF-FF-FF', '泛洪到除入端口外的其他端口'],
            ['同端口单播', '表中端口 = 入端口', '丢弃，不再转发'],
          ]],
        ],
      ],
      [
        '泛洪与广播域',
        '[[未知单播帧]]与广播帧的泛洪范围是同一 VLAN 内的所有其他端口，这个范围就是广播域。交换机隔离冲突域但不隔离广播域。',
        [
          ['p', '收到泛洪帧的主机检查目的 MAC：匹配自己则接收，否则丢弃。泛洪会增加无关主机的开销，因此网络规模大时要靠 VLAN 划分广播域。'],
          ['note', '本例 MAC 地址表初始已包含四台主机表项，只观察查表与转发行为。'],
        ],
      ],
    ],
    {
      proto: 'ip',
      meta: { level: '进阶', mixNote: '本课按收到帧类型切换转发行为，不设链路槽位。' },
      params: [param('frame', '收到帧类型', [['unknown', '未知单播帧'], ['known', '已知单播帧'], ['broadcast', '广播帧'], ['same', '同端口单播帧']])],
      presets: [preset('未知单播泛洪', { frame: 'unknown' }), preset('广播帧泛洪', { frame: 'broadcast' })],
      expected: {
        unknown: '目的 MAC 不在 MAC 地址表中，交换机把帧泛洪到除入端口外的其他端口。',
        known: '目的 MAC 对应 G0/0/2，交换机只把帧从该端口转发给 PC2。',
        broadcast: '目的 MAC 为全 1 广播地址，交换机把帧泛洪到其他所有端口。',
        same: '目的 MAC 对应的端口就是入端口，交换机丢弃该帧，不再转发。',
      },
      build(p) {
        const c = cases[p.frame];
        const table = { '00-9A-CD-00-00-01': 'G0/0/1', '00-9A-CD-00-00-02': 'G0/0/2', '00-9A-CD-00-00-03': 'G0/0/3', '00-9A-CD-00-00-04': 'G0/0/4' };
        const portOf = { pc1: 'G0/0/1', pc2: 'G0/0/2', pc3: 'G0/0/3', pc4: 'G0/0/4' };
        const st = (phase, action) => ({ 'MAC 地址表 · SW1': table, '转发结果': { 帧类型: c.kind, '源 MAC': c.srcMac, '目的 MAC': c.dstMac, 入端口: portOf[c.src], 当前动作: phase, 处理结果: action } });
        const frameInfo = inspector('以太网帧', [['源 MAC', c.srcMac], ['目的 MAC', c.dstMac], ['类型', '0x0800'], ['数据', 'IP 数据包']]);
        const inLink = c.src + '-sw';
        const outPackets = c.out.map((pc) => packet(pc + '-sw', '转发帧', 'ip', true));
        return {
          topology: { nodes, links },
          steps: [
            step('学习源 MAC', '交换机收到帧并学习源 MAC', '帧从 ' + portOf[c.src] + ' 进入，交换机遇源 MAC ' + c.srcMac + ' 与入端口写入 MAC 地址表。', st('学习源 MAC', '表项已更新'), frameInfo, { highlight: ['sw', c.src, inLink], packets: [packet(inLink, '进入交换机', 'ip')] }),
            step('查目的 MAC', '按帧类型查找目的 MAC', c.kind + '：目的 MAC 为 ' + c.dstMac + '。' + (p.frame === 'unknown' ? '表中没有该目的 MAC，需要泛洪。' : p.frame === 'broadcast' ? '目的 MAC 是全 1 广播地址，需要泛洪。' : p.frame === 'same' ? '表中目的端口正是入端口，按规则丢弃。' : '表中查到目的端口 G0/0/2，且不同于入端口，单播转发。'), st('查找目的 MAC', c.result), null, { highlight: ['sw'] }),
            step('转发或丢弃', p.frame === 'same' ? '丢弃帧' : p.frame === 'known' ? '单播转发' : '泛洪转发', c.result + '。' + (p.frame === 'same' ? '交换机不会把帧从同一端口发回，直接丢弃。' : p.frame === 'known' ? '只有 PC2 会收到该帧。' : '其他端口上的主机会收到一份副本，目的 MAC 不匹配的主机将其丢弃。'), st('完成', c.result), null, { highlight: ['sw'].concat(c.out), packets: outPackets }),
          ],
        };
      },
    }
  );
})(NetViz.data);
