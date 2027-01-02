(function ({ register, param, preset, node, link, packet, inspector, step }) {
  const nodes = [
    node('sta1', 'sta', '无线终端 STA1', 0.12, 0.3, '10.0.100.10', '00-9A-CD-00-10-01'),
    node('ap1', 'ap', 'AP1', 0.34, 0.3, '10.0.10.254', '00-9A-CD-00-00-01'),
    node('ap2', 'ap', 'AP2', 0.34, 0.72, '10.0.10.253', '00-9A-CD-00-00-09'),
    node('sw', 'switch', 'SW1', 0.55, 0.5, null, '00-9A-CD-00-00-02'),
    node('ac', 'ac', 'AC', 0.78, 0.26, '10.0.10.1', '00-9A-CD-00-00-03'),
    node('r', 'router', '网关 R1', 0.78, 0.72, '10.0.100.1', '00-9A-CD-00-00-04'),
  ];
  const links = [
    Object.assign(link('sta1', 'ap1'), { label: '802.11' }),
    Object.assign(link('ap1', 'sw'), { label: '802.3' }),
    Object.assign(link('ap2', 'sw'), { label: '802.3' }),
    Object.assign(link('sw', 'ac'), { label: 'CAPWAP' }),
    link('sw', 'r'),
  ];
  const cfg = {
    bss: {
      label: 'BSS 基本服务集',
      ap: 'AP1',
      ssid: 'Huawei',
      bssid: '00-9A-CD-00-00-01',
      steps: [
        ['BSS 基本服务集', '单个 AP 与它所覆盖的关联终端构成一个 BSS，AP1 的 MAC 00-9A-CD-00-00-01 就是 BSSID，SSID 为 Huawei。', ['ap1', 'sta1']],
        ['终端关联 AP', '无线终端扫描到 SSID Huawei 后与 AP1 关联，关联关系与 BSSID 绑定，终端只能通过该 AP 收发数据。', ['sta1', 'ap1', 'sta1-ap1']],
        ['上送有线侧', 'AP1 把无线帧转为以太网帧，经 802.3 链路送入交换机 SW1，再由有线网络转发。', ['ap1', 'sw', 'ap1-sw']],
      ],
      notes: ['AP1 的 MAC 即 BSSID', 'STA1 关联到 AP1', 'AP1 经 SW1 接入有线网络'],
    },
    vap: {
      label: 'VAP 虚拟接入点',
      ap: 'AP1',
      ssid: 'Employee / Guest',
      bssid: '00-9A-CD-00-00-01 / 00-9A-CD-00-00-0a',
      steps: [
        ['物理 AP 与 VAP', '一台物理 AP1 可虚拟出多个 VAP，每个 VAP 对外呈现独立的 BSSID 与 SSID，相当于多个虚拟接入点共用一台硬件。', ['ap1']],
        ['VAP1：Employee', 'VAP1 使用 BSSID 00-9A-CD-00-00-01 与 SSID Employee，承载员工无线业务，终端看到的是 Employee。', ['ap1', 'sta1', 'sta1-ap1']],
        ['VAP2：Guest', 'VAP2 使用 BSSID 00-9A-CD-00-00-0a 与 SSID Guest，承载访客业务；同一物理 AP1 同时广播两个无线网络。', ['ap1', 'sta1']],
      ],
      notes: ['物理 AP1 创建 VAP1 与 VAP2', 'VAP1：Employee，BSSID …-01', 'VAP2：Guest，BSSID …-0a'],
    },
    ess: {
      label: 'ESS 扩展服务集',
      ap: 'AP1 + AP2',
      ssid: 'Huawei',
      bssid: '00-9A-CD-00-00-01 / 00-9A-CD-00-00-09',
      steps: [
        ['ESS 扩展服务集', 'AP1 与 AP2 使用相同的 SSID Huawei，但 BSSID 分别为 00-9A-CD-00-00-01 与 00-9A-CD-00-00-09，多个 BSS 共同组成 ESS。', ['ap1', 'ap2']],
        ['AP1 的 BSS', 'AP1 提供 BSSID 00-9A-CD-00-00-01、SSID Huawei 的基本服务集，终端在该覆盖区通过 AP1 接入。', ['ap1', 'sta1', 'sta1-ap1']],
        ['AP2 的 BSS 与漫游', 'AP2 提供 BSSID 00-9A-CD-00-00-09、SSID Huawei 的基本服务集；终端在 ESS 内移动时仍看到同一 SSID，可以漫游切换 AP。', ['ap2', 'sw', 'ap2-sw']],
      ],
      notes: ['AP1 与 AP2 使用同一 SSID', 'AP1 的 BSSID …-01', 'AP2 的 BSSID …-09，可在 ESS 内漫游'],
    },
  };
  register(
    'hcia',
    'hcia-wlan-arch',
    3,
    'WLAN 组网架构与基本概念',
    'network',
    'HCIA-Datacom 第 6 章 6.1.3',
    '区分 BSS、VAP 与 ESS，说明 BSSID 与 SSID 的关系；说出 AP 与 AC 的二层 / 三层组网、直连与旁挂方式',
    'topology',
    [
      [
        'BSS 与 SSID',
        '[[BSS]] 是 AP 与关联终端构成的基本服务集；AP 的 MAC 就是 [[BSSID]]，[[SSID]] 是无线网络名称，终端搜索到的就是它。',
        [
          ['p', '在一个 BSS 中，所有关联到该 AP 的无线终端共享这个 AP 的覆盖范围。BSSID 用于唯一标识一个 BSS，通常取 AP 射频的 MAC 地址。'],
          [
            'table',
            ['概念', '含义', '本例取值'],
            [
              ['BSS', 'AP 与关联终端组成的基本服务集', 'AP1 + STA1'],
              ['BSSID', '基本服务集的标识，通常是 AP 的 MAC', '00-9A-CD-00-00-01'],
              ['SSID', '无线网络名称，供终端搜索识别', 'Huawei'],
            ],
          ],
          ['note', '多个 BSS 使用同一个 SSID 时可以扩展覆盖范围，这就是 ESS。'],
        ],
      ],
      [
        'VAP 与 ESS',
        '一台物理 AP 可划分多个 [[VAP]]，每个 VAP 拥有独立的 BSSID 与 SSID；多台 AP 使用同一 SSID 构成 [[ESS]]，终端可在其中漫游。',
        [
          ['p', 'VAP（虚拟接入点）让一台 AP 同时提供多个无线网络，例如员工网络 Employee 与访客网络 Guest，各自使用不同的业务配置。'],
          [
            'table',
            ['形态', '物理 AP', 'SSID', 'BSSID'],
            [
              ['BSS', 'AP1', 'Huawei', '00-9A-CD-00-00-01'],
              ['VAP', 'AP1 上的 VAP1 / VAP2', 'Employee / Guest', '…-01 / …-0a'],
              ['ESS', 'AP1 + AP2', 'Huawei（相同）', '…-01 / …-09（不同）'],
            ],
          ],
        ],
      ],
      [
        'AP 与 AC 的有线组网',
        'AP 与 AC 之间可按二层或三层组网，AC 可直连或旁挂：二层组网中 AP 与 AC 在同一广播域；三层组网跨网段，需要路由可达；旁挂模式中 AC 不串接在业务路径上，直连模式下 AC 串接在 AP 上行的汇聚位置。',
        [
          ['p', '二层组网结构简单，AP 通过二层交换机即可发现同网段的 AC；三层组网中 AP 与 AC 在不同网段，通常由 DHCP 服务器在分配地址时携带 AC 列表，再由 AP 跨路由向 AC 发起发现。'],
          [
            'ul', ['二层组网：AP 与 AC 在同一网段，经二层交换机互通。', '三层组网：AP 与 AC 跨网段，由路由可达，常用 DHCP 方式发现 AC。', '直连模式：AC 串接在 AP 上行的汇聚位置。', '旁挂模式：AC 旁挂在汇聚 / 核心交换机上，不串接业务流量。'],
          ],
          ['note', '无论哪种方式，AP 与 AC 之间都需要 IP 可达，才能建立 CAPWAP 隧道。'],
        ],
      ],
    ],
    {
      proto: 'ip',
      meta: { level: '进阶', mixNote: '本课以 BSS / VAP / ESS 三种无线组网形态切换代替链路槽位，观察同一拓扑下的无线结构与标识变化。' },
      params: [param('arch', '无线组网形态', [['bss', 'BSS 单 AP'], ['vap', 'VAP 虚拟接入点'], ['ess', 'ESS 多 AP']])],
      presets: [preset('VAP 多 SSID', { arch: 'vap' }), preset('ESS 漫游', { arch: 'ess' })],
      expected: {
        bss: '单个 AP1 与终端构成 BSS，BSSID 为 00-9A-CD-00-00-01，SSID 为 Huawei。',
        vap: '物理 AP1 虚拟出 VAP1（Employee，BSSID 00-9A-CD-00-00-01）与 VAP2（Guest，BSSID 00-9A-CD-00-00-0a）。',
        ess: 'AP1 与 AP2 使用同一 SSID Huawei，BSSID 分别为 00-9A-CD-00-00-01 与 00-9A-CD-00-00-09，构成 ESS。',
      },
      build(p) {
        const d = cfg[p.arch];
        const steps = d.steps.map(([title, text, hl], i) => {
          const last = i === d.steps.length - 1;
          const bssid = p.arch === 'vap' ? (i >= 2 ? '00-9A-CD-00-00-0a' : '00-9A-CD-00-00-01') : p.arch === 'ess' ? (i >= 2 ? '00-9A-CD-00-00-09' : '00-9A-CD-00-00-01') : '00-9A-CD-00-00-01';
          const ssid = p.arch === 'vap' ? (i >= 2 ? 'Guest' : i === 1 ? 'Employee' : 'Employee / Guest') : 'Huawei';
          const packets = p.arch === 'bss' && i === 1 ? [packet('sta1-ap1', '802.11 帧', 'ip')] : p.arch === 'bss' && i === 2 ? [packet('ap1-sw', '以太网帧', 'ip')] : p.arch === 'ess' && i === 2 ? [packet('ap2-sw', '以太网帧', 'ip')] : [];
          return step(
            ['组网形态', '无线侧', '有线侧'][i],
            title,
            text,
            { 'WLAN 组网': { 组网形态: d.label, '物理 AP': d.ap, SSID: ssid, BSSID: bssid, 说明: d.notes[i] } },
            i === 0
              ? inspector('802.11 帧', [['帧类型', '管理帧（Beacon / Probe）'], ['SSID', d.ssid], ['BSSID', d.bssid]])
              : null,
            { highlight: hl, packets }
          );
        });
        return { topology: { nodes, links }, steps };
      },
    }
  );
})(NetViz.data);
