(function ({ register, param, preset, step, inspector }) {
  const cards = [
    ['数据平面', ['为网络中传输的数据提供高速转发', '按转发表执行转发动作'], 1],
    ['控制平面', ['处理协议、算法、控制与安全', '控制平面可分为二层与三层控制平面', '传统网络中分布在各台设备上'], 2],
    ['管理平面', ['提供 Telnet、SSH、GUI、SNMP 等管理方式', '控制平面与数据平面的操作由管理平面设置和修改'], 3],
    ['SDN 的由来', ['2004 年 IETF 提出转控分离的 ForCES 与 SoftRouter', '2006 年斯坦福 Clean-Slate 项目中 Ethane 提出集中控制架构', 'Martin Casado 创建 Nicira 并正式提出 SDN 概念'], 4],
    ['华为 SDN 三层架构', ['业务 / 协同应用层：APP', '控制层：iMaster NCE 控制器', '转发层：交换机、路由器等转发设备', '层间通过北向接口与南向接口连接'], 5],
    ['OpenFlow 与流表', ['OpenFlow 是控制器与转发设备间的南向协议', '流表条目：匹配项、优先级、计数器、指令、超时时间、Cookie、标记'], 6],
  ];
  const arch = {
    trad: { label: '传统网络', ctrl: '分布在各台设备上', iface: '逐台设备管理（无集中南北向接口）', note: '每台设备都包含数据平面、控制平面与管理平面' },
    sdn: { label: 'SDN 转控分离', ctrl: '集中在 SDN 控制器', iface: '北向接口（控制器 ↔ 应用）与南向接口（控制器 ↔ 转发设备）', note: '转发与控制分离，控制器掌握全网视图并下发策略' },
    huawei: { label: '华为 SDN 三层架构', ctrl: '集中在 iMaster NCE 控制器', iface: '北向：RESTful、RESTCONF、SNMP 等；南向：NETCONF、OpenFlow、PCEP、OVSDB、BGP 等', note: '协同应用层、控制层、转发层三层配合' },
  };
  register(
    'hcia',
    'hcia-sdn-basic',
    5,
    'SDN 架构与 OpenFlow',
    'nodes',
    'HCIA-Datacom 第 10 章 10.1.1–10.1.5',
    '说出数据、控制与管理三个平面的作用；复述 SDN 的由来与华为 SDN 架构；列举 OpenFlow 流表条目的组成',
    'structure',
    [
      [
        '传统网络的三个平面',
        '传统网络设备包含三个平面：[[数据平面]]负责高速转发，[[控制平面]]运行路由与信令等协议，[[管理平面]]通过 SNMP、SSH 等提供管理接口。',
        [
          ['p', '每台设备独立运行控制平面，转发行为由本地控制平面决定；管理员通过管理平面逐台配置与监控设备，网络规模扩大后运维复杂度迅速上升。'],
          [
            'table', ['平面', '主要作用', '典型例子'],
            [
              ['数据平面', '为数据提供高速转发', '查表转发数据包'],
              ['控制平面', '处理协议、算法、控制与安全', 'OSPF、ARP 等协议计算'],
              ['管理平面', '提供管理接口与手段', 'Telnet、SSH、SNMP、GUI'],
            ],
          ],
          ['note', '无论控制平面还是数据平面的操作，都是由管理平面来设置和修改的。'],
        ],
      ],
      [
        'SDN 的起源与架构',
        '2004 年 IETF 提出转控分离的 ForCES 与 SoftRouter，2006 年斯坦福 Ethane 提出集中控制架构，被视为 [[SDN]] 的起点。随着发展形成转发层、控制层与业务 / 协同应用层。',
        [
          ['p', 'Ethane 项目中管理员在一台集中式控制器上定义全网策略，控制器把策略转换成转发设备的数据转发方式并下发，这种转发与控制相互独立的架构被普遍视为 SDN 的起点。'],
          ['code', '业务 / 协同应用层 APP ⇄ 北向接口 ⇄ 控制层（SDN 控制器）\n                              ⇅ 南向接口\n                         转发层设备（交换机 / 路由器）'],
          [
            'ul', ['转发层：执行转发动作，只关注数据平面。', '控制层：集中掌握全网拓扑与策略，通过南向接口控制转发设备。', '业务 / 协同应用层：APP 通过北向接口调用控制器能力。'],
          ],
          ['figure', 'cards', -1, 'SDN 的三个平面与集中控制架构'],
        ],
      ],
      [
        'OpenFlow 与流表',
        '[[OpenFlow]] 是控制器与转发设备之间的南向协议。转发设备用[[流表]]指导转发，流表条目包含匹配项、优先级、计数器、指令、超时时间、Cookie 与标记。',
        [
          ['p', '控制器通过 OpenFlow 向转发设备下发流表，转发设备对收到的报文做流表匹配，并按匹配条目的指令执行转发、丢弃等动作。'],
          [
            'table', ['流表条目', '作用'],
            [
              ['匹配项', '报文首部字段等匹配条件'],
              ['优先级与计数器', '决定多条匹配时谁优先，并统计命中次数'],
              ['指令与超时时间', '命中后执行的动作与表项老化'],
              ['Cookie 与标记', '控制器用于标识和管理表项'],
            ],
          ],
          ['note', '华为 SDN 解决方案以 iMaster NCE 为控制器，南向支持 NETCONF、OpenFlow、PCEP、OVSDB、SNMP、BGP 等接口，北向提供 RESTful、RESTCONF 等接口。'],
        ],
      ],
    ],
    {
      meta: { level: '基础' },
      layout: {
        kind: 'cards',
        title: 'SDN 架构与 OpenFlow',
        subtitle: '数据 / 控制 / 管理平面、SDN 的由来与流表条目',
        cols: 3,
        cards: cards.map(([title, lines, at]) => ({ title, lines, at: at - 1 })),
      },
      params: [param('arch', '网络架构', [['trad', '传统网络'], ['sdn', 'SDN 转控分离'], ['huawei', '华为 SDN 三层架构']])],
      presets: [preset('SDN 转控分离', { arch: 'sdn' }), preset('华为 SDN 架构', { arch: 'huawei' })],
      expected: {
        trad: '传统网络每台设备都包含数据、控制与管理平面，控制平面分布在各台设备上，管理平面逐台配置设备。',
        sdn: 'SDN 把控制平面集中到控制器：控制器通过南向接口控制转发设备，通过北向接口向应用开放能力。',
        huawei: '华为 SDN 架构分为转发层、控制层（iMaster NCE）与业务 / 协同应用层，层间由南向接口与北向接口连接。',
      },
      build(p) {
        const a = arch[p.arch];
        const steps = cards.map(([title, lines], i) =>
          step(
            ['数据平面', '控制平面', '管理平面', 'SDN 起源', '华为 SDN', 'OpenFlow'][i],
            title,
            lines.join('；') + '。',
            { 'SDN 架构': { 当前说明: title, 架构: a.label, 控制平面: a.ctrl, '接口与工具': a.iface, 备注: a.note } },
            i === 0 ? inspector('数据转发', [['匹配项', '目的 IP 10.0.2.10'], ['指令', '转发到端口 GE0/0/1'], ['计数器', '命中 128 次']]) : null,
            { layer: i, highlight: [] }
          )
        );
        return {
          layout: {
            kind: 'cards',
            title: 'SDN 架构与 OpenFlow · ' + a.label,
            subtitle: a.note,
            cols: 3,
            cards: cards.map(([title, lines, at]) => ({ title, lines, at: at - 1 })),
          },
          steps,
        };
      },
    }
  );
})(NetViz.data);
