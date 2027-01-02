(function ({ register, param, cable, preset, node, link, packet, inspector, step }) {
  const nodes = [
    node('sta', 'sta', '无线终端 STA', 0.12, 0.34, '10.0.100.10', '00-9A-CD-00-10-01'),
    node('ap', 'ap', 'Fit AP', 0.3, 0.34, '10.0.10.254', '00-9A-CD-00-00-01'),
    node('sw', 'switch', '汇聚交换机 SW1', 0.5, 0.56, null, '00-9A-CD-00-00-02'),
    node('ac', 'ac', 'AC', 0.5, 0.18, '10.0.10.1', '00-9A-CD-00-00-03'),
    node('r', 'router', '网关 R1', 0.7, 0.64, '10.0.100.1', '00-9A-CD-00-00-04'),
    node('server', 'server', '服务器', 0.88, 0.64, '10.0.200.10', '00-9A-CD-00-00-05'),
  ];
  const links = [
    Object.assign(link('sta', 'ap'), { label: '802.11' }),
    Object.assign(link('ap', 'sw'), { label: '802.3' }),
    Object.assign(link('sw', 'ac'), { label: 'CAPWAP' }),
    link('sw', 'r'),
    link('r', 'server'),
  ];
  register(
    'hcia',
    'hcia-wlan-forward',
    3,
    '无线数据转发：隧道与直接',
    'route',
    'HCIA-Datacom 第 6 章 6.2.4',
    '比较隧道转发与直接转发的数据路径；说出 CAPWAP 控制隧道与数据隧道分别在什么模式下承载业务',
    'topology',
    [
      [
        '隧道转发',
        '[[隧道转发]]模式下，业务数据由 AP 封装进 [[CAPWAP]] 数据隧道上送 AC，由 AC 解封装后再经有线网络转发，控制与业务报文都经过 AC。',
        [
          ['p', '隧道转发把无线业务流量集中到 AC 处理，便于统一策略与审计，但对 AC 的转发性能要求高，路径也更长。'],
          ['code', 'STA ⇄ AP ⇄ 交换机 ⇄ AC（CAPWAP 数据隧道）⇄ 交换机 ⇄ 网关 ⇄ 服务器'],
          ['note', '隧道转发使用 CAPWAP 控制隧道与数据隧道：控制隧道传输管理报文，数据隧道传输业务数据。'],
        ],
      ],
      [
        '直接转发',
        '[[直接转发]]模式下，AP 把无线帧转为以太网帧后直接经交换机和网关送往目的地，不经过 AC；CAPWAP 隧道只承载控制报文。',
        [
          ['p', '直接转发让业务流量在本地网络就近转发，减轻 AC 负担，适合流量较大的园区网络。'],
          ['code', 'STA ⇄ AP ⇄ 交换机 ⇄ 网关 ⇄ 服务器\n           ⇅ CAPWAP 控制隧道（仅管理报文）⇄ AC'],
          ['note', '直接转发同样需要 CAPWAP 控制隧道，AC 负责 AP 上线与管理，不经过业务数据。'],
        ],
      ],
      [
        '链路故障对转发的影响',
        'Fit AP 依赖与 AC 之间的 CAPWAP 隧道：链路断开后 AP 无法上线或离线，控制隧道与数据隧道都不可用，业务随之中断。',
        [
          ['p', '无论隧道转发还是直接转发，SW1 与 AC 之间的链路都是 AP 上线与保持管理的必要条件，排障时应先检查该链路与 CAPWAP 状态。'],
          [
            'table', ['对比项', '隧道转发', '直接转发'],
            [
              ['业务路径', 'STA → AP → SW1 → AC → SW1 → R1 → 服务器', 'STA → AP → SW1 → R1 → 服务器'],
              ['CAPWAP 隧道', '控制 + 数据隧道', '仅控制隧道'],
              ['AC 承载业务', '是', '否'],
            ],
          ],
        ],
      ],
    ],
    {
      proto: 'ip',
      meta: { level: '进阶', mixNote: '本课用转发模式与链路开关对比业务路径变化，不设接入点槽位。' },
      params: [
        param('fwd', '转发模式', [['tunnel', '隧道转发'], ['direct', '直接转发']]),
        cable('SW1–AC 链路', 'sw-ac'),
      ],
      presets: [preset('直接转发', { fwd: 'direct', link: 'on' }), preset('AC 链路断开', { fwd: 'tunnel', link: 'off' })],
      expected: {
        'tunnel|on': '隧道转发：业务数据经 CAPWAP 数据隧道上送 AC，再由 AC 经 SW1、R1 转发到服务器，控制与业务都经过 AC。',
        'tunnel|off': 'SW1–AC 链路断开，CAPWAP 隧道中断，Fit AP 无法上线，业务中断。',
        'direct|on': '直接转发：AP 把业务数据转为以太网帧经 SW1、R1 发往服务器，CAPWAP 隧道只承载控制报文。',
        'direct|off': 'SW1–AC 链路断开，CAPWAP 控制隧道中断，Fit AP 失去 AC 管理，业务中断。',
      },
      build(p) {
        links[2].off = p.link === 'off';
        const tunnel = p.fwd === 'tunnel';
        const up = p.link === 'on';
        const mode = tunnel ? '隧道转发' : '直接转发';
        const st = (capwap, path, result) => ({ 转发状态: { 转发模式: mode, 'CAPWAP 隧道': capwap, 业务路径: path, 结果: result } });
        const steps = [
          step(
            '检查 CAPWAP',
            '检查 AP 与 AC 的 CAPWAP 隧道',
            up ? 'AP 与 AC 之间的 CAPWAP 隧道正常，' + (tunnel ? '控制隧道与数据隧道都已建立。' : '控制隧道正常，业务数据不走 CAPWAP 隧道。') : 'SW1 与 AC 之间链路断开，AP 无法与 AC 建立 CAPWAP 隧道。',
            st(up ? (tunnel ? '控制 + 数据隧道' : '控制隧道') : '中断（AP 离线）', '—', '检查中'),
            null,
            { highlight: up ? ['ap', 'sw', 'ac', 'sw-ac'] : ['ap', 'sw', 'ac'] }
          ),
        ];
        if (!up) {
          steps.push(
            step(
              'AP 离线',
              'Fit AP 无法上线，业务中断',
              'Fit AP 必须通过 CAPWAP 与 AC 保持连接；链路断开后 AP 离线，无线终端无法继续转发业务数据。',
              st('中断（AP 离线）', '无法转发', '业务中断'),
              null,
              { highlight: ['ap', 'sw', 'ac'] }
            )
          );
          return { topology: { nodes, links }, steps };
        }
        if (tunnel) {
          steps.push(
            step(
              '业务上送 AC',
              '业务数据进入 CAPWAP 数据隧道',
              'STA 的无线帧经 AP 封装进 CAPWAP 数据隧道，沿 AP → SW1 → AC 上送，整个过程经过 AC。',
              st('控制 + 数据隧道', 'STA → AP → SW1 → AC', '转发中'),
              inspector('CAPWAP 封装', [['外层协议', 'UDP（CAPWAP 数据）'], ['内层协议', '802.11 数据帧'], ['源', 'AP 10.0.10.254'], ['目的', 'AC 10.0.10.1']]),
              { highlight: ['sta', 'ap', 'sw', 'ac', 'sta-ap', 'ap-sw', 'sw-ac'], packets: [packet('sta-ap', '802.11 数据', 'ip'), packet('ap-sw', 'CAPWAP 封装', 'ip', false, 500), packet('sw-ac', 'CAPWAP 封装', 'ip', false, 1000)] }
            )
          );
          steps.push(
            step(
              'AC 转发',
              'AC 解封装后转发到服务器',
              'AC 解封装还原业务报文，经 SW1、R1 发往服务器；回程报文按相反路径经 AC 回到 AP 与 STA。',
              st('控制 + 数据隧道', 'STA → AP → SW1 → AC → SW1 → R1 → 服务器', '正常转发（经 AC）'),
              null,
              { highlight: ['ac', 'sw', 'r', 'server', 'sw-ac', 'sw-r', 'r-server'], packets: [packet('sw-ac', '业务数据', 'ip', true), packet('sw-r', '业务数据', 'ip'), packet('r-server', '业务数据', 'ip')] }
            )
          );
        } else {
          steps.push(
            step(
              '直接转发',
              'AP 直接把业务数据送入有线网络',
              'AP 把 802.11 数据帧转换为以太网帧，直接经 SW1、R1 发往服务器，业务数据不经过 AC。',
              st('控制隧道', 'STA → AP → SW1 → R1 → 服务器', '正常转发（不经 AC）'),
              inspector('以太网帧', [['源 MAC', '00-9A-CD-00-00-01'], ['目的 MAC', '00-9A-CD-00-00-04', '网关 R1'], ['源 IP', '10.0.100.10'], ['目的 IP', '10.0.200.10']]),
              { highlight: ['sta', 'ap', 'sw', 'r', 'server', 'sta-ap', 'ap-sw', 'sw-r', 'r-server'], packets: [packet('sta-ap', '802.11 数据', 'ip'), packet('ap-sw', '以太网帧', 'ip', false, 400), packet('sw-r', '以太网帧', 'ip', false, 900), packet('r-server', '以太网帧', 'ip', false, 1400)] }
            )
          );
          steps.push(
            step(
              '控制隧道',
              'CAPWAP 控制隧道只传管理报文',
              'AC 仅通过 CAPWAP 控制隧道管理 AP 的上线、配置与状态，业务数据始终在 AP 与有线侧之间直接转发。',
              st('控制隧道', 'STA → AP → SW1 → R1 → 服务器', '正常转发（不经 AC）'),
              null,
              { highlight: ['sw', 'ac', 'sw-ac'], packets: [packet('sw-ac', 'CAPWAP 控制', 'ip')] }
            )
          );
        }
        return { topology: { nodes, links }, steps };
      },
    }
  );
})(NetViz.data);
