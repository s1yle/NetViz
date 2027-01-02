(function ({ register, param, preset, step }) {
  const cards = [
    ['NFV 的起源与发展', ['2012 年发布 NFV 白皮书，ETSI 成立 NFV ISG 行业规范小组', '2013–2014 年完成第一阶段标准化', '2015 年底启动第二阶段研究'], 1],
    ['缩短业务上线时间', ['新业务只需从统一底层物理资源中创建虚拟网元', '创新业务可通过软件更新或加载新模块完成业务编排'], 2],
    ['降低网络建设成本', ['不需要购买不同类型和配置的专用设备', '只购买工业标准通用硬件，组成资源池按需分配'], 3],
    ['提升运维效率与开放生态', ['全网统一管理系统调度资源、创建网元并部署业务', '第三方开发者可以参与共建开放生态系统'], 4],
    ['NFV 架构四大部分', ['NFVI：通用硬件 + 虚拟化层', 'VNF：虚拟化网络功能', 'MANO：NFVO + VNFM + VIM', 'OSS/BSS：业务支持 / 操作支持系统'], 5],
    ['华为 NFV 架构', ['通用硬件 + 虚拟化层构成 NFVI 层', 'VNF 运行在虚拟化层之上', 'MANO 中 NFVO / VNFM 与华为云 Stack 配合'], 6],
  ];
  const layer = {
    nfvi: { label: 'NFVI 层', comp: '通用硬件 + 虚拟化层', role: '为 VNF 提供虚拟化的计算、存储与网络资源', note: 'VIM 负责管理 NFVI 中的虚拟资源' },
    vnf: { label: 'VNF 层', comp: '虚拟化网络功能（VNF）', role: '承载软件化的网络功能', note: 'VNFM 负责 VNF 的生命周期管理' },
    mano: { label: 'MANO 域', comp: 'NFVO + VNFM + VIM', role: '编排业务、管理 VNF 与虚拟资源', note: 'NFVO 负责业务编排，VNFM 管理 VNF，VIM 管理虚拟基础设施' },
    oss: { label: 'OSS/BSS', comp: '业务支持系统 / 操作支持系统', role: '运营商的业务与运维支撑，通过 Os-Ma 等接口与 MANO 协同', note: '负责业务发放、运营与运维管理' },
  };
  register(
    'hcia',
    'hcia-nfv-basic',
    5,
    'NFV 基本概念',
    'globe',
    'HCIA-Datacom 第 10 章 10.2.1–10.2.3',
    '说出 NFV 的起源与四项优势；复述 NFVI、VNF、MANO 与 OSS/BSS 的组成与职责',
    'structure',
    [
      [
        'NFV 的起源与优势',
        '[[NFV]] 网络功能虚拟化由 ETSI 于 2012 年成立 ISG 推动标准化，把专用网元功能软件化运行在通用硬件上，可缩短业务上线时间、降低成本并构建开放生态。',
        [
          ['p', '2012 年 SDN 和 OpenFlow 世界大会发布 NFV 白皮书，并在 ETSI 下成立 NFV ISG；第一阶段工作从 2013 年持续到 2014 年底，2015 年底开始第二阶段。'],
          [
            'ul', ['缩短业务上线时间：从统一物理资源池创建虚拟网元，或通过软件更新加载新业务。', '降低网络建设成本：只采购工业标准通用硬件，组成资源池按需分配。', '提升网络运维效率：需要全网统一的管理系统调度资源、创建网元并部署业务。', '构建开放生态系统：第三方开发人员可以参与网络建设。'],
          ],
        ],
      ],
      [
        'NFV 架构：NFVI、VNF 与 OSS/BSS',
        'NFV 架构由 [[NFVI]]（通用硬件 + 虚拟化层）、[[VNF]]（虚拟化网络功能）、OSS/BSS 与 [[MANO]]（管理和编排域）组成，层间通过 Vi-Ha、Nf-Vi、Vn-Nf 等参考点交互。',
        [
          ['p', 'NFVI 层向上为 VNF 提供虚拟资源；VNF 层运行软件化的网络功能；MANO 负责编排、管理与虚拟资源控制；OSS/BSS 位于运营支撑侧。'],
          [
            'table', ['层 / 域', '组成', '作用'],
            [
              ['NFVI 层', '通用硬件 + 虚拟化层', '提供虚拟化的计算、存储与网络资源'],
              ['VNF 层', '虚拟化网络功能', '软件化的网络业务功能'],
              ['MANO', 'NFVO、VNFM、VIM', '业务编排、VNF 生命周期与虚拟资源管理'],
              ['OSS/BSS', '业务支持 / 操作支持系统', '运营与运维支撑'],
            ],
          ],
          ['note', '详细架构中还定义了 Vn-Nf、Vi-Ha、Os-Ma、Ve-Vnfm、Nf-Vi、Or-Vnfm、Vi-Vnfm、Or-Vi 等参考点。'],
        ],
      ],
      [
        'MANO 三大组件与华为方案',
        'MANO 包含 NFVO（编排器）、VNFM（VNF 管理器）与 VIM（虚拟基础设施管理器），分别负责业务编排、VNF 生命周期管理与虚拟资源管理；华为 NFV 用华为云 Stack 等实现。',
        [
          ['p', 'NFVO 通过 Or-Vnfm 与 VNFM 交互、通过 Or-Vi 与 VIM 交互；VNFM 通过 Ve-Vnfm 管理 VNF 生命周期；VIM 通过 Nf-Vi 管理 NFVI 资源。'],
          [
            'table', ['组件', '全称', '职责'],
            [
              ['NFVO', 'NFV Orchestrator', '业务编排与全局资源调度'],
              ['VNFM', 'VNF Manager', 'VNF 的实例化、扩缩容与生命周期管理'],
              ['VIM', 'Virtualized Infrastructure Manager', '管理 NFVI 的虚拟计算、存储与网络资源'],
            ],
          ],
          ['code', '华为 NFV 架构：通用硬件 + 虚拟化层（NFVI） → VNF 层\n              MANO：NFVO、VNFM 与华为云 Stack 配合'],
        ],
      ],
    ],
    {
      meta: { level: '基础' },
      layout: {
        kind: 'cards',
        title: 'NFV 基本概念',
        subtitle: '起源、优势与 NFV 架构',
        cols: 3,
        cards: cards.map(([title, lines, at]) => ({ title, lines, at: at - 1 })),
      },
      params: [param('layer', '重点关注层次', [['nfvi', 'NFVI 层'], ['vnf', 'VNF 层'], ['mano', 'MANO 域'], ['oss', 'OSS/BSS']])],
      presets: [preset('MANO 域', { layer: 'mano' }), preset('VNF 层', { layer: 'vnf' })],
      expected: {
        nfvi: 'NFVI 层由通用硬件与虚拟化层组成，VIM 管理其中的虚拟资源，为上层的 VNF 提供运行环境。',
        vnf: 'VNF 层承载虚拟化的网络功能，由 VNFM 负责生命周期管理。',
        mano: 'MANO 包含 NFVO、VNFM 与 VIM：NFVO 负责业务编排，VNFM 管理 VNF 生命周期，VIM 管理虚拟化资源。',
        oss: 'OSS/BSS 是业务支持系统与操作支持系统，通过 Os-Ma 等接口与 MANO 协同，实现业务发放与运维管理。',
      },
      build(p) {
        const d = layer[p.layer];
        const steps = cards.map(([title, lines], i) =>
          step(
            ['起源', '上线时间', '建设成本', '运维与生态', '架构组成', '华为 NFV'][i],
            title,
            lines.join('；') + '。',
            { 'NFV 架构': { 当前说明: title, 关注层: d.label, 组成: d.comp, 主要作用: d.role, 备注: d.note } },
            null,
            { layer: i, highlight: [] }
          )
        );
        return {
          layout: {
            kind: 'cards',
            title: 'NFV 基本概念 · ' + d.label,
            subtitle: d.note,
            cols: 3,
            cards: cards.map(([title, lines, at]) => ({ title, lines, at: at - 1 })),
          },
          steps,
        };
      },
    }
  );
})(NetViz.data);
