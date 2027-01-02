(function ({ register, param, preset, node, link, step }) {
  const nodes = [
    node('r1', 'router', 'R1', 0.22, 0.28, '10.0.0.1', '00-9A-CD-00-00-01', { Router_ID: '1.1.1.1' }),
    node('r2', 'router', 'R2', 0.5, 0.24, '10.0.0.2', '00-9A-CD-00-00-02', { Router_ID: '2.2.2.2' }),
    node('r3', 'router', 'R3', 0.78, 0.3, '10.0.0.3', '00-9A-CD-00-00-03', { Router_ID: '3.3.3.3' }),
    node('r4', 'router', 'R4', 0.5, 0.74, '10.0.0.4', '00-9A-CD-00-00-04', { Router_ID: '4.4.4.4' }),
    node('sw', 'switch', 'SW1', 0.5, 0.5, null, '00-9A-CD-00-00-0A'),
  ];
  const links = [link('sw', 'r1'), link('sw', 'r2'), link('sw', 'r3'), link('sw', 'r4')];
  register(
    'hcia',
    'hcia-ospf-dr',
    1,
    'OSPF DR/BDR 选举与区域',
    'network',
    'HCIA-Datacom 第 2 章 2.5.3–2.5.4',
    '说出 DR/BDR 的选举规则与作用；判断接口优先级、区域划分对邻接关系的影响',
    'topology',
    [
      [
        'DR 与 BDR 的作用',
        '在广播或 NBMA 网络中，多台 OSPF 路由器会选举[[指定路由器]]（DR）与[[备份指定路由器]]（BDR）。所有 DROther 只与 DR/BDR 建立 Full 邻接，减少邻接关系数量。',
        [
          ['p', 'DR 负责在广播网段上集中交换 LSA，BDR 作为备份；DR 失效时 BDR 接替。DR/BDR 是接口级概念，一台路由器的不同接口可能担任不同角色。'],
          [
            'table', ['角色', '与其他路由器的邻接状态', '职责'], [
              ['DR', '与所有路由器 Full', '集中接收与转发 LSA'],
              ['BDR', '与所有路由器 Full', '监听并备份 DR'],
              ['DROther', '彼此之间保持 2-Way', '只与 DR/BDR 建立 Full'],
            ],
          ],
        ],
      ],
      [
        'DR/BDR 选举规则',
        '选举先比较接口优先级（0–255，默认 1），优先级大者优先；优先级为 0 的接口不参与选举；优先级相同时比较 Router-ID，大者当选。选举不是抢占的。',
        [
          ['p', '本例 R2、R3、R4 的接口优先级分别为 64、32、16，Router-ID 分别为 2.2.2.2、3.3.3.3、4.4.4.4。R1 的优先级由参数决定。'],
          [
            'ul', ['R1 优先级 100：R1 当选 DR，R2 当选 BDR。', 'R1 优先级 1：R2 当选 DR，R3 当选 BDR，R1 为 DROther。', 'R1 优先级 0：不参与选举，DR 仍为 R2，BDR 为 R3。'],
          ],
        ],
      ],
      [
        'OSPF 区域',
        '[[OSPF 区域]]把大型网络划分为多个逻辑区域，骨干区域 Area 0 必须存在且其他区域要与之相连。同一广播网段上的邻居必须属于同一区域才能建立邻接。',
        [
          ['p', '区域划分可以限制 LSA 泛洪范围、减小 LSDB 规模。接口连接多个区域的设备称为 ABR（区域边界路由器），连接 OSPF 与外部网络的称为 ASBR。'],
          [
            'table', ['区域', '作用', '限制'], [
              ['Area 0', '骨干区域，汇总区域间路由', '所有其他区域必须与它相连'],
              ['普通区域', '限制 LSA 泛洪范围', '同一网段邻居必须同区域'],
            ],
          ],
        ],
      ],
    ],
    {
      proto: 'ip',
      meta: { level: '进阶', mixNote: '本课用同一广播网段上的 4 台路由器观察 DR/BDR 选举与区域划分，不设链路槽位。' },
      params: [
        param('prio', 'R1 接口优先级', [['high', '100'], ['low', '1'], ['zero', '0（不参与选举）']]),
        param('area', '区域划分', [['single', '全部属于 Area 0'], ['multi', 'R4 属于 Area 1']]),
      ],
      presets: [preset('R1 成为 DR', { prio: 'high', area: 'single' }), preset('R4 区域不同', { prio: 'low', area: 'multi' })],
      expected: {
        'high|single': 'R1 优先级 100 当选 DR，R2 为 BDR，R1–R4 全部在 Area 0 且邻接达到 Full。',
        'high|multi': 'R1 当选 DR、R2 为 BDR，但 R4 属于 Area 1，与其余路由器的邻接无法建立。',
        'low|single': 'R1 优先级 1，R2 当选 DR、R3 为 BDR、R1 为 DROther，全部邻接 Full。',
        'low|multi': 'R2 当选 DR、R3 为 BDR，R4 因区域不同无法与其余路由器建立邻接。',
        'zero|single': 'R1 优先级 0 不参与选举，DR 为 R2、BDR 为 R3，全部邻接 Full。',
        'zero|multi': 'R1 不参与选举，DR 为 R2、BDR 为 R3，R4 因区域不同邻接停留在 Down。',
      },
      build(p) {
        const prio = p.prio === 'high' ? '100' : p.prio === 'low' ? '1' : '0';
        const multi = p.area === 'multi';
        const dr = p.prio === 'high' ? 'R1' : 'R2';
        const bdr = p.prio === 'high' ? 'R2' : 'R3';
        const r1role = p.prio === 'high' ? 'DR' : p.prio === 'zero' ? '不参与（0）' : 'DROther';
        const areas = { R1: 'Area 0', R2: 'Area 0', R3: 'Area 0', R4: multi ? 'Area 1' : 'Area 0' };
        const neigh = (phase) => ({
          R1: phase === 0 ? 'Down' : 'Full',
          R2: phase === 0 ? 'Down' : 'Full',
          R3: phase === 0 ? 'Down' : 'Full',
          R4: phase === 0 ? 'Down' : multi ? 'Init' : 'Full',
        });
        const roleTable = { 'DR': dr, 'BDR': bdr, 'R1 角色': r1role, 'R1 优先级': prio };
        const st = (phase, note) => ({ '邻居表': neigh(phase), 'DR/BDR': roleTable, '区域表': areas, 观察: { 阶段: note } });
        const steps = [
          step('发现邻居', 'Hello 发现邻居', '4 台路由器接入同一广播网段，互相发送 Hello，Router-ID 分别为 1.1.1.1 到 4.4.4.4，初始邻居状态为 Down。', st(0, '等待选举'), null, { highlight: ['sw', 'r1', 'r2', 'r3', 'r4'] }),
          step('选举', '比较优先级选举 DR/BDR', '比较接口优先级：' + (p.prio === 'high' ? 'R1 的 100 最大，当选 DR；R2（64）为 BDR' : p.prio === 'low' ? 'R2 的 64 最大，当选 DR；R3（32）为 BDR，R1（1）为 DROther' : 'R1 优先级为 0 不参与；R2（64）为 DR，R3（32）为 BDR') + '。', st(1, '选举完成'), null, { highlight: [dr === 'R1' ? 'r1' : dr === 'R2' ? 'r2' : 'r3', 'sw'] }),
          step('建立邻接', '建立 Full 邻接并检查区域', multi ? 'R1、R2、R3 属于 Area 0 且完成 LSDB 同步；R4 配置为 Area 1，同一网段区域不一致，Hello 校验失败，邻居停留在 Init，无法同步路由。' : '四台路由器均属于 Area 0，DROther 与 DR/BDR 完成 LSDB 同步并达到 Full，OSPF 路由可以正常计算。', st(2, multi ? 'R4 区域不一致' : '全部邻接 Full'), null, { highlight: multi ? ['sw', 'r4'] : ['sw', 'r1', 'r2', 'r3', 'r4'] }),
        ];
        return { topology: { nodes, links }, steps };
      },
    }
  );
})(NetViz.data);
