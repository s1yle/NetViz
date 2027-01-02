// 交互实践档的排错题与状态表填空。
// fault：values 是出题时注入的故障参数，fixed 是"修好"可接受的参数组（满足任一组即算修好），
// cause 是病因判断题（single / multi）。fill：cells 指向某一步状态表里要学生填的格，
// 解析不到该格时自动跳过（例如 ARP 失败组合没有缓存记录）。契约见 js/core/practice.js。
// 只给带 params 的课写；分层与封装、UDP 与 TCP 对比没有参数，不参与。
// TCP 握手与挥手的所有组合都能正常完成握手与挥手，剧本里没有可演的失败路径，因此不写排错题。
NetViz.faults = {
  arp: [
    {
      id: 'arp-mask',
      values: { link: 'on', attach: 'sw', mask: '28' },
      fixed: [{ mask: '24' }],
      cause: {
        type: 'single',
        stem: 'PC1 的请求已经发出并被交换机泛洪，PC2 却不应答。原因是什么？',
        options: ['PC1 的网线被拔掉', 'PC2 没有接入交换机', 'PC1 的子网掩码写错，查询的是网关地址', '交换机丢弃了广播帧'],
        answer: 2,
        explain: '链路与接入都正常，广播也已到达 PC2。掩码 /28 让 PC1 判定目标跨网段，转而查询网关 192.168.1.1，而拓扑里没有网关。',
      },
    },
    {
      id: 'arp-offline',
      values: { link: 'on', attach: 'none', mask: '24' },
      fixed: [{ attach: 'sw' }],
      cause: {
        type: 'single',
        stem: 'PC1 的广播已经发出，交换机却找不到可以转发的端口。原因是什么？',
        options: ['PC1 的网线被拔掉', 'PC2 没有接入交换机', 'PC1 的子网掩码写错', 'PC2 收到广播后拒绝应答'],
        answer: 1,
        explain: '交换机收到了广播，但 PC2 没有接入，拓扑里没有其他可用端口，因此没有任何主机应答。',
      },
    },
    {
      id: 'arp-cut',
      values: { link: 'off', attach: 'sw', mask: '24' },
      fixed: [{ link: 'on' }],
      cause: {
        type: 'single',
        stem: 'PC1 选好了下一跳，请求却根本没有离开本机。原因是什么？',
        options: ['PC1 的网线被拔掉', 'PC2 没有接入交换机', 'PC1 的子网掩码写错', '交换机丢弃了广播帧'],
        answer: 0,
        explain: '链路断开时请求停在本机，交换机收不到这一帧。恢复链路后流程才能继续。',
      },
    },
  ],
  subnet: [
    {
      id: 'subnet-broadcast-26',
      values: { ip: '191', mask: '26' },
      fixed: [{ ip: '130' }, { ip: '10' }, { mask: '24' }],
      cause: {
        type: 'single',
        stem: '这个地址不能分配给普通主机。原因是什么？',
        options: ['它是所在子网的网络地址', '它是所在子网的广播地址', '子网掩码写错了', '它不属于任何子网'],
        answer: 1,
        explain: '/26 的地址块是 .128–.191，块内最后一个地址是广播地址，不能分配给主机。换成 /24 或换一个块内地址即可。',
      },
    },
    {
      id: 'subnet-broadcast-30',
      values: { ip: '191', mask: '30' },
      fixed: [{ ip: '130' }, { ip: '10' }, { mask: '24' }],
      cause: {
        type: 'single',
        stem: '这个地址不能分配给普通主机。原因是什么？',
        options: ['它是所在子网的网络地址', '它是所在子网的广播地址', '前缀长度超过了 24', '它不属于任何子网'],
        answer: 1,
        explain: '/30 的地址块只有 4 个地址，.188–.191 这一块里 .191 是广播地址。缩小前缀或换地址都能解决。',
      },
    },
  ],
  icmp: [
    {
      id: 'icmp-ttl1',
      values: { ttl: '1', link: 'on' },
      fixed: [{ ttl: '64' }, { ttl: '3' }],
      cause: {
        type: 'single',
        stem: 'PC1 只收到 R1 发回的类型 11 消息，探测没有到达目标。原因是什么？',
        options: ['末段链路断开', '初始 TTL 只有 1，在第一跳就耗尽', '目标主机没有回应回显请求', 'R1 丢弃了所有 ICMP 报文'],
        answer: 1,
        explain: 'TTL 为 1 时，R1 把它减到 0 并丢弃原包，回送 Time Exceeded。把初始 TTL 调到 3 或 64，探测就能走到目标。',
      },
    },
    {
      id: 'icmp-ttl2',
      values: { ttl: '2', link: 'on' },
      fixed: [{ ttl: '64' }, { ttl: '3' }],
      cause: {
        type: 'single',
        stem: 'PC1 收到的是 R2 发回的类型 11 消息，探测停在第二跳。原因是什么？',
        options: ['末段链路断开', '初始 TTL 只有 2，在第二跳耗尽', '目标主机拒绝了回显请求', 'R2 的路由表里没有目标网段'],
        answer: 1,
        explain: 'TTL 为 2 时，R2 把它减到 0 并丢弃原包。目标在第三跳，初始 TTL 至少要 3。',
      },
    },
    {
      id: 'icmp-cut',
      values: { ttl: '64', link: 'off' },
      fixed: [{ link: 'on' }],
      cause: {
        type: 'single',
        stem: '探测一路走到 R2 就没有回显，PC1 什么都没收到。原因是什么？',
        options: ['初始 TTL 太小', 'R2 至目标的链路断开', '目标主机没有回应', 'R1 丢弃了回显请求'],
        answer: 1,
        explain: 'TTL 足够时探测能到 R2，但末段链路已断，目标收不到回显请求。本例假定故障处静默丢包。',
      },
    },
  ],
  route: [
    {
      id: 'route-ttl1',
      values: { ttl: '1', link: 'on' },
      fixed: [{ ttl: '64' }],
      cause: {
        type: 'single',
        stem: '数据报在 R1 就被丢弃，PC2 什么都没收到。原因是什么？',
        options: ['路由器间链路断开', '初始 TTL 只有 1，在 R1 耗尽', 'PC2 不在 R1 的路由表里', 'R1 的出接口 MAC 写错'],
        answer: 1,
        explain: 'TTL 为 1 时，R1 转发前把它减到 0 并丢弃数据报。到达 PC2 需要跨两台路由器，初始 TTL 至少要 3。',
      },
    },
    {
      id: 'route-ttl2',
      values: { ttl: '2', link: 'on' },
      fixed: [{ ttl: '64' }],
      cause: {
        type: 'single',
        stem: '数据报在 R2 被丢弃，只差最后一跳。原因是什么？',
        options: ['路由器间链路断开', '初始 TTL 只有 2，在 R2 耗尽', 'PC2 拒绝接收', 'R2 没有回送超时消息'],
        answer: 1,
        explain: 'TTL 为 2 时，R2 转发前把它减到 0 并丢弃数据报。把初始 TTL 调回 64 即可交付。',
      },
    },
    {
      id: 'route-cut',
      values: { ttl: '64', link: 'off' },
      fixed: [{ link: 'on' }],
      cause: {
        type: 'single',
        stem: 'R1 有到目标网段的路由，却发不出这一帧。原因是什么？',
        options: ['初始 TTL 太小', 'R1 至 R2 的链路断开', 'PC2 的 MAC 未知', '路由表写错了下一跳'],
        answer: 1,
        explain: '路由表里有下一跳，但链路断开时帧发不出去。恢复链路后数据报可以正常交付。',
      },
    },
  ],
  dns: [
    {
      id: 'dns-unreachable',
      values: { cache: 'miss', link: 'off' },
      fixed: [{ link: 'on' }, { cache: 'hit' }],
      cause: {
        type: 'single',
        stem: '解析器问完根服务器和 .org 服务器后返回 SERVFAIL。原因是什么？',
        options: ['根服务器拒绝了查询', '.org 服务器没有 example.org 的记录', '权威服务器链路断开，且本地没有有效缓存', '客户端没有开启递归'],
        answer: 2,
        explain: '转介链正常，问题出在最后一跳：权威服务器不可达，解析器又没有可用缓存，也没有备用权威服务器。恢复链路或改用有效缓存都能拿到地址。',
      },
    },
  ],
  window: [
    {
      id: 'window-loss',
      values: { size: '4', loss: '25' },
      fixed: [{ loss: '0' }],
      cause: {
        type: 'single',
        stem: '接收方的累计确认停在 101，发送方等了很久才补发第 2 段。原因是什么？',
        options: ['发送上限超过了接收窗口', '第 2 段在途中丢失，重复 ACK 不足以触发快重传', '接收窗口太小', '接收方没有暂存乱序数据'],
        answer: 1,
        explain: '第 2 段丢失后接收方只能重复确认 101，本例的重复 ACK 数量不足以触发快重传，只能等重传计时器到期。把丢包率调回 0% 即可。',
      },
    },
    {
      id: 'window-oversize',
      values: { size: '6', loss: '0' },
      fixed: [{ size: '4' }, { size: '2' }],
      cause: {
        type: 'single',
        stem: '发送上限设成 6 段，首轮却只发出 4 段。原因是什么？',
        options: ['第 2 段丢失', '接收方只通告 4 段的窗口，发送方受窗口限制', '拥塞窗口不允许', '接收方拒绝接收'],
        answer: 1,
        explain: '在途数据不能超过接收方通告的窗口（400 B，即 4 段）。把发送上限降到窗口以内即可。',
      },
    },
  ],
  http: [
    {
      id: 'http-missing',
      values: { method: 'GET', status: '404', keep: 'yes' },
      fixed: [{ status: '200' }],
      cause: {
        type: 'single',
        stem: '浏览器拿到的是 404 和一段错误正文。原因是什么？',
        options: ['请求方法用错了', '请求的路径没有对应资源', '连接被服务器关闭', 'Host 首部写错'],
        answer: 1,
        explain: '服务器正常工作，但 /missing 这个路径没有资源，因此返回 404。把资源状态改回 200 就能拿到正文。',
      },
    },
    {
      id: 'http-head',
      values: { method: 'HEAD', status: '200', keep: 'yes' },
      fixed: [{ method: 'GET' }],
      cause: {
        type: 'single',
        stem: '响应头里 Content-Length 是 5，浏览器却读不到正文。原因是什么？',
        options: ['服务器没有发送正文', '请求用的是 HEAD，响应不带正文', '连接被提前关闭', 'Content-Length 写错了'],
        answer: 1,
        explain: 'HEAD 只取首部，响应不带正文，Content-Length 描述的是对应 GET 的长度。改成 GET 就能读到正文。',
      },
    },
    {
      id: 'http-close',
      values: { method: 'GET', status: '200', keep: 'no' },
      fixed: [{ keep: 'yes' }],
      cause: {
        type: 'single',
        stem: '每次请求结束后连接都被关闭，下一个请求又要重新建连。原因是什么？',
        options: ['服务器不支持长连接', '请求里带了 Connection: close', '响应状态码是 200', '正文太短'],
        answer: 1,
        explain: '本例明确要求 close，服务器发完响应就关闭连接。把连接策略改成保持连接即可复用。',
      },
    },
  ],
  congestion: [
    {
      id: 'congestion-rto',
      values: { threshold: '4', round: '5', event: 'rto' },
      fixed: [{ event: 'dup' }],
      cause: {
        type: 'single',
        stem: '丢包后窗口直接退回 1 MSS，重新慢启动，恢复很慢。原因是什么？',
        options: ['初始阈值太低', '丢包轮次太早', '丢包时没有收到足够的重复 ACK，只能等重传超时', '接收窗口不足'],
        answer: 2,
        explain: '收到三个重复 ACK 时可以快重传并进入快恢复，窗口不必退回 1；本例按超时处理，所以只能重新慢启动。',
      },
    },
  ],
  'comm-model': [
    {
      id: 'comm-model-nomod',
      values: { mod: 'off' },
      fixed: [{ mod: 'on' }],
      cause: {
        type: 'single',
        stem: '接收端收到的信号已经叠加噪声，却始终无法解调还原原始消息。最可能的原因是什么？',
        options: [
          '基带信号适合直接在带通信道中远距离传输',
          '发送设备跳过了调制，基带信号没有搬移到频带就进入信道',
          '接收设备只需要放大，不需要解调',
          '噪声源把信号变成了数字信号',
        ],
        answer: 1,
        explain: '基带信号集中在低频，不适合直接在带通信道中远距离传输；发送设备必须先把它调制成频带信号，接收设备才能放大并解调。',
      },
    },
  ],
  pcm: [
    {
      id: 'pcm-bits2',
      values: { bits: '2' },
      fixed: [{ bits: '3' }],
      cause: {
        type: 'single',
        stem: '改为 2 位编码后，量化级数减半，7 个样值的量化误差明显变大。原因是什么？',
        options: ['抽样频率也跟着减半', '2 位只能表示 4 个量化电平，量化间隔由 1 V 变为 2 V', '时间不再离散', '编码后不再产生比特流'],
        answer: 1,
        explain: 'n 位二进制最多表示 2^n 个量化电平；2 位只有 4 级，量化间隔从 1 V 变为 2 V，误差随之增大。改回 3 位（8 级）即可。',
      },
    },
  ],
  'comm-metrics': [
    {
      id: 'comm-metrics-rx2',
      values: { rx: '2' },
      fixed: [{ rx: '4' }],
      cause: {
        type: 'single',
        stem: '发送端每码元发送 2 位（4 进制），接收端却只按高低两电平（2 进制）判决。直接后果是什么？',
        options: [
          '码元速率自动翻倍',
          '每个码元只能判出 1 位，有效速率减半并出现成片误码',
          '信息量变成 0',
          '信道带宽自动增加',
        ],
        answer: 1,
        explain: '4 进制每码元携带 log2 4 = 2 bit；接收端只按 2 进制判决，每码元只能判出 1 位，吞吐减半并出现成片误码。把接收判决调回 4 进制即可恢复。',
      },
    },
  ],
  mux: [
    {
      id: 'mux-sync',
      values: { sync: 'off' },
      fixed: [{ sync: 'on' }],
      cause: {
        type: 'single',
        stem: 'TDM 接收端各路输出混入相邻时隙的样值，出现路间串话。最可能的原因是什么？',
        options: ['接收端分路开关与发送端不同步，时隙错位', 'FDM 带通滤波器太多', '信号频率太低', '信道没有保护带'],
        answer: 0,
        explain: 'TDM 依靠收发两端同频同相的分路开关按时隙分离信号；开关失步就会把相邻时隙的样值混入本路，造成串话。恢复同步即可。',
      },
    },
  ],
  pdh: [
    {
      id: 'pdh-sync',
      values: { sync: 'bad' },
      fixed: [{ sync: 'ok' }],
      cause: {
        type: 'single',
        stem: 'PCM30/32 接收端始终找不到帧头，30 路话音无法正确分路。最可能的原因是什么？',
        options: ['TS0 的帧同步码错误或未对齐', '话路抽样频率太低', '量化级数太少', '复接后码元宽度变宽'],
        answer: 0,
        explain: '接收端依靠 TS0 的帧同步码定位每帧起点；同步码出错或未对齐时 32 个时隙无法正确划分，话路就会错位。恢复正常帧同步即可。',
      },
    },
  ],
  'baseband-codes': [
    {
      id: 'baseband-ami',
      values: { scheme: 'ami' },
      fixed: [{ scheme: 'hdb3' }],
      cause: {
        type: 'single',
        stem: '采用某线路码型后，消息中的连续 4 个 0 让接收端位定时丢失。该码型最可能是哪种？',
        options: ['HDB3 码', 'AMI 码', '双极性 NRZ 码', 'HDB3 的 B00V 替换模式'],
        answer: 1,
        explain: 'AMI 码遇到长连 0 时电平一直为 0，没有跳变，位定时会丢失；HDB3 用 000V / B00V 替换长连 0，保留跳变与极性交替，适合作为线路码型。',
      },
    },
  ],
  'baseband-isi': [
    {
      id: 'isi-eq-off',
      values: { bw: 'narrow', eq: 'off' },
      fixed: [{ eq: 'on' }, { bw: 'wide' }],
      cause: {
        type: 'single',
        stem: '接收端抽样判决出现错码；把信道带宽调大或开启均衡都能恢复。最可能的原因是什么？',
        options: ['码元速率过低', '信道带宽不足产生码间串扰，未均衡时拖尾叠到抽样时刻', '量化级数太多', '噪声源断开'],
        answer: 1,
        explain: '信道带宽不足使脉冲展宽、拖尾重叠，抽样时刻产生码间串扰；时域均衡可抵消抽样点的串扰，增大带宽也能减小拖尾。',
      },
    },
  ],
  'ask-fsk': [
    {
      id: 'askfsk-cmp',
      values: { scheme: 'fsk', cmp: 'reverse' },
      fixed: [{ cmp: 'normal' }],
      cause: {
        type: 'single',
        stem: '2FSK 解调输出与发送码流逐位相反，0 和 1 全部颠倒。最可能的原因是什么？',
        options: ['两路包络比较器的输入接反或判决门限接反', '两个振荡器频率相同', '码元速率太低', '信道没有噪声'],
        answer: 0,
        explain: '2FSK 解调比较两路包络：v1 > v2 应判 1，v1 < v2 判 0；比较器输入接反后大小关系颠倒，判决结果逐位取反。恢复比较器极性即可。',
      },
    },
  ],
  'psk-dpsk': [
    {
      id: 'psk-phase',
      values: { scheme: 'psk', ref: 'pi' },
      fixed: [{ scheme: 'dpsk' }, { ref: '0' }],
      cause: {
        type: 'single',
        stem: '接收端二分频恢复载波时得到反相载波，2PSK 解调输出与发送码流逐位相反。要消除这种现象，应该怎么做？',
        options: ['改用 2DPSK，用相邻码元相位差表示信息', '把载波幅度调大', '提高抽样频率', '把相位改为 π/4'],
        answer: 0,
        explain: '2PSK 以绝对相位为基准，恢复载波反相（倒 π）会让判决全部翻转；2DPSK 用相邻码元相位差表示信息，经差分译码后不受载波反相影响，能克服相位模糊。',
      },
    },
  ],
  'error-basic': [
    {
      id: 'error-parity-mismatch',
      values: { tx: 'even', rx: 'odd' },
      fixed: [{ rx: 'even' }, { tx: 'odd' }],
      cause: {
        type: 'single',
        stem: '信道没有发生任何错误，接收端却把发来的码组判为有错。最可能的原因是什么？',
        options: ['收发两端奇偶校验约定不一致', '监督码元太少', '码元速率太低', '信源概率太小'],
        answer: 0,
        explain: '发送端按偶校验加监督位，接收端却按奇校验检查；即使码组无错，按错误约定复算出的监督位也不同，于是误判为有错。统一收发校验方式即可。',
      },
    },
  ],
  'linear-code': [
    {
      id: 'hamming-nofix',
      values: { msg: '1011', err: 'bit5', fix: 'off' },
      fixed: [{ fix: 'on' }, { err: 'none' }],
      cause: {
        type: 'single',
        stem: '接收码字只有 1 位出错，伴随式 S = 110 指向 c5，但译码输出仍与发送码字不同。最可能的原因是什么？',
        options: ['译码器没有按伴随式执行纠错，直接输出了接收码字', '码字长度不是 7 位', '发送端没有加监督位', '信道噪声为零'],
        answer: 0,
        explain: '伴随式 110 等于 H 的第 2 列，已定位 c5 出错；但纠错译码开关关闭，接收端直接输出含错码字。开启纠错或保证信道无错即可恢复。',
      },
    },
  ],
  'cyclic-conv': [
    {
      id: 'crc-unchecked',
      values: { err: 'single', check: 'off' },
      fixed: [{ check: 'on' }, { err: 'none' }],
      cause: {
        type: 'single',
        stem: '接收码字首比特已经翻转，接收端却把它当作正确数据直接输出。最可能的原因是什么？',
        options: ['接收端跳过 CRC 校验', '生成多项式次数太高', '发送端没有做模 2 除法', '数据位太少'],
        answer: 0,
        explain: '首比特翻转后码字不能被 g(x) 整除，若接收端执行 CRC 校验会得到非 0 余数并检出错误；本例关闭了接收端 CRC 校验，错误因此漏检。',
      },
    },
  ],
  sync: [
    {
      id: 'sync-mis',
      values: { method: 'self', bit: 'mis' },
      fixed: [{ bit: 'ok' }],
      cause: {
        type: 'single',
        stem: '接收端抽样时刻落在码元交界附近，判决输出出现大量误码。最可能的原因是什么？',
        options: ['位同步脉冲与接收码元未对齐，抽样点偏移了半个码元', '载波频率太高', '帧同步码太长', '量化级数太少'],
        answer: 0,
        explain: '位同步为抽样判决提供与码元同频同相的脉冲；脉冲相位偏移半个码元后抽样落在跳变沿附近，电平正在变化，判决容易出错。校正位同步相位即可。',
      },
    },
  ],
  'hcia-arp': [
    {
      id: 'hcia-arp-link',
      values: { link: 'off', target: 'b' },
      fixed: [{ link: 'on' }],
      cause: {
        type: 'single',
        stem: 'PC1 要访问 PC2，但 ARP 缓存始终为空，也没有任何 ARP 报文出现在链路上。原因是什么？',
        options: ['PC1 与交换机之间的链路断开，请求无法发出', 'PC2 的 IP 地址写错', '交换机丢弃了所有广播', 'PC1 的缓存表已满'],
        answer: 0,
        explain: '请求帧根本没有离开 PC1，说明本机到交换机的一跳不通。恢复链路后会重新广播请求并收到应答。',
      },
    },
  ],
  'hcia-forward': [
    {
      id: 'hcia-forward-cut',
      values: { ttl: '64', link: 'off' },
      fixed: [{ link: 'on' }],
      cause: {
        type: 'single',
        stem: '数据包已经到达 R1 且 TTL 仍有余量，却始终没有出现在 R2 一侧。原因是什么？',
        options: ['R1 与 R2 之间的链路断开', 'PC1 的网关配置错误', '服务器的 TTL 过小', '交换机不学习 MAC 地址'],
        answer: 0,
        explain: 'R1 查表得到下一跳为 R2，但物理链路断开导致帧无法发出，R2 自然收不到。',
      },
    },
    {
      id: 'hcia-forward-ttl',
      values: { ttl: '2', link: 'on' },
      fixed: [{ ttl: '64' }],
      cause: {
        type: 'single',
        stem: '数据包能到达 R2，却没有被服务器收到，R2 上的报文显示 TTL 为 0。原因是什么？',
        options: ['初始 TTL 设置过小，在 R2 耗尽', '服务器 IP 地址写错', '交换机端口故障', 'R1 的路由表为空'],
        answer: 0,
        explain: '经过两台路由器要减 2，初始 TTL 为 2 时到达 R2 后减到 0 被丢弃，至少应使 TTL 大于跳数。',
      },
    },
  ],
  'hcia-static': [
    {
      id: 'hcia-static-badhop',
      values: { dest: 'internal', nexthop: 'bad', link: 'on' },
      fixed: [{ nexthop: 'r2' }],
      cause: {
        type: 'single',
        stem: 'R1 已配置去往 30.0.0.0/24 的静态路由，但数据包在 R1 就被丢弃。原因是什么？',
        options: ['下一跳 10.0.0.9 不在直连网段，无法解析', 'R2 没有配置 Loopback', '目的端口被防火墙拦截', '静态路由优先级太高'],
        answer: 0,
        explain: '下一跳必须位于直连网段内且能通过 ARP 解析，10.0.0.9 不可达导致路由不生效。',
      },
    },
    {
      id: 'hcia-static-cut',
      values: { dest: 'internal', nexthop: 'r2', link: 'off' },
      fixed: [{ link: 'on' }],
      cause: {
        type: 'single',
        stem: 'R1 能把数据包交给 R2，但目的主机 30.0.0.10 收不到。最可能的原因是什么？',
        options: ['R2 与 R3 之间的链路断开', 'R1 的下一跳写错', 'PC 的网关配置错误', 'R1 未启用 ARP'],
        answer: 0,
        explain: '数据包到达 R2 后需要经 R2–R3 链路继续转发，该链路断开导致无法交付。',
      },
    },
  ],
  'hcia-ospf-neighbor': [
    {
      id: 'hcia-ospf-area',
      values: { area: 'diff', hello: 'same' },
      fixed: [{ area: 'same' }],
      cause: {
        type: 'single',
        stem: 'R1 能收到 R2 的 Hello 报文，但 R2 始终没有把 R1 加入邻居表。原因是什么？',
        options: ['R2 的区域 ID 与 R1 不一致，丢弃了 Hello', 'R1 没有配置 Router-ID', '两台设备物理链路断开', 'R2 的 Router-ID 比 R1 小'],
        answer: 0,
        explain: 'OSPF 要求同一链路上的 Hello 区域 ID 一致，R2 属于 Area 1 而 R1 属于 Area 0，Hello 被丢弃。',
      },
    },
    {
      id: 'hcia-ospf-hello',
      values: { area: 'same', hello: 'diff' },
      fixed: [{ hello: 'same' }],
      cause: {
        type: 'single',
        stem: 'R1 与 R2 都在 Area 0，但邻居关系一直停留在 Down 附近。最可能的原因是什么？',
        options: ['两端的 Hello/Dead 间隔不一致', 'Router-ID 太大', '没有开启 DR 选举', '接口 MTU 太大'],
        answer: 0,
        explain: 'OSPF 邻居要求 Hello 间隔与 Dead 间隔一致，不一致时收到的 Hello 会被丢弃。',
      },
    },
  ],
  'hcia-ospf-dr': [
    {
      id: 'hcia-ospf-dr-area',
      values: { prio: 'zero', area: 'multi' },
      fixed: [{ area: 'single' }],
      cause: {
        type: 'single',
        stem: '同一广播网段上的 R4 始终停留在 Init 状态，其余三台路由器已正常建立 Full 邻接。原因是什么？',
        options: ['R4 所属区域与其他路由器不一致', 'R4 的接口优先级为 0', 'R4 的 Router-ID 太小', '交换机禁用了广播'],
        answer: 0,
        explain: 'R4 被划入 Area 1，而同一网段的其他路由器属于 Area 0，区域不一致导致 Hello 被丢弃。',
      },
    },
  ],
  'hcia-dot1q': [
    {
      id: 'hcia-dot1q-pvid',
      values: { mode: 'trunk', pvid: '17' },
      fixed: [{ pvid: '8' }],
      cause: {
        type: 'single',
        stem: 'SW1 的 Trunk 端口允许 VLAN 8 与 17，但对端 Access 端口收不到 VLAN 8 的帧，抓包发现该帧带有 VID 8 标签。原因是什么？',
        options: ['Trunk 的 PVID 配成了 17，VLAN 8 的帧不会剥离标签', '对端 Access 端口没有开启 STP', 'VLAN 8 没有被创建', 'PC1 的网关配置错误'],
        answer: 0,
        explain: 'Trunk 出方向只有 VID 等于 PVID 的帧才剥离标签。PVID 为 17 时 VLAN 8 帧仍带标签，Access 端口不识别标签而丢弃。',
      },
    },
  ],
  'hcia-mstp': [
    {
      id: 'hcia-mstp-same-root',
      values: { root10: 'sw2', root20: 'sw2' },
      fixed: [{ root10: 'sw1', root20: 'sw2' }],
      cause: {
        type: 'single',
        stem: '实例 10 与实例 20 都收敛正常，但两个 VLAN 的流量总走同一条路径，没有负载分担。原因是什么？',
        options: ['两个实例的主根桥配置成了同一台交换机', 'VLAN 没有映射到实例', 'Trunk 没有放行 VLAN', 'LACP 模式配置错误'],
        answer: 0,
        explain: '两个实例都以 SW2 为根时生成树完全一致，阻塞端口相同；把实例 10 的主根改为 SW1 后两个实例才走不同路径。',
      },
    },
  ],
  'hcia-eth-trunk': [
    {
      id: 'hcia-eth-trunk-rate',
      values: { mode: 'manual', members: '3', rate: 'mixed' },
      fixed: [{ rate: 'same' }],
      cause: {
        type: 'single',
        stem: '3 个成员端口加入 Eth-Trunk1 后，只有 2 条链路在转发，总带宽为 2 Gbit/s。原因是什么？',
        options: ['其中一个成员端口是百兆口，速率不一致不能成为活动链路', 'Eth-Trunk1 的模式是 LACP', '成员端口没有配置 IP 地址', 'STP 阻塞了 Eth-Trunk'],
        answer: 0,
        explain: '同一 Eth-Trunk 的成员端口速率应一致，百兆口无法与千兆口共同转发，只能作为备份。',
      },
    },
  ],
  'hcia-switch-lab': [
    {
      id: 'hcia-switch-lab-trunk',
      values: { fault: 'trunk' },
      fixed: [{ fault: 'none' }],
      cause: {
        type: 'single',
        stem: 'PC1（VLAN 10）ping 不通 PC2（VLAN 20），抓包发现 VLAN 10 流量在 S2–S3 链路上被丢弃。原因是什么？',
        options: ['S2–S3 的 Trunk 未放行 VLAN 10', 'MSTP 实例 20 根桥配成 S1', 'PC1 的网关写成了 192.168.20.1', 'S3 的 Access 端口划到了 VLAN 20'],
        answer: 0,
        explain: 'VLAN 10 流量需要经 S3→S2→S1→R1，S2–S3 Trunk 仅放行 VLAN 20，导致 VLAN 10 帧无法通过。',
      },
    },
    {
      id: 'hcia-switch-lab-root',
      values: { fault: 'root' },
      fixed: [{ fault: 'none' }],
      cause: {
        type: 'single',
        stem: 'PC1 与 PC2 可以正常互访，但监控显示 VLAN 10 与 VLAN 20 的流量都经过同一组链路。最可能的原因是什么？',
        options: ['实例 20 的根桥误配为 S1，两个实例生成树相同', 'S2–S3 Trunk 漏放行 VLAN 10', 'PC1 没有配置默认网关', 'VLAN 10 与 VLAN 20 没有创建'],
        answer: 0,
        explain: '两个实例根桥相同会使阻塞端口相同，流量无法分担到不同链路；分别设置 S1、S2 为两个实例的主根即可。',
      },
    },
  ],  'hcia-wlan-online': [
    {
      id: 'hcia-wlan-online-deny',
      values: { discover: 'static', auth: 'deny' },
      fixed: [{ auth: 'ok' }],
      cause: {
        type: 'single',
        stem: 'AP 能发出 Discovery Request 并收到 AC 的 Discovery Response，但始终无法上线。最可能的原因是？',
        options: ['AP 没有获取到 IP 地址', 'AP 的 MAC 未加入 AC 的认证白名单，Join 被拒绝', 'AC 未开启 DHCP'],
        answer: 1,
        explain: 'AP 已能发现 AC，说明 IP 与链路正常；Join Response 被 AC 拒绝通常是 MAC 认证未通过，把该 AP 的 MAC 加入白名单或把认证改回通过后即可上线。',
      },
    },
  ],
  'hcia-wlan-forward': [
    {
      id: 'hcia-wlan-forward-link',
      values: { fwd: 'tunnel', link: 'off' },
      fixed: [{ link: 'on' }],
      cause: {
        type: 'single',
        stem: '无线终端全部断网，AC 上看不到该 Fit AP 上线，AP 与 AC 之间无法建立 CAPWAP 隧道。最可能的原因是？',
        options: ['SW1 与 AC 之间的链路断开', 'STA 的无线密码错误', '服务器故障'],
        answer: 0,
        explain: 'Fit AP 依赖 CAPWAP 隧道与 AC 保持连接；SW1–AC 链路断开后控制隧道与数据隧道都中断，AP 离线，业务随之中断。',
      },
    },
  ],
  'hcia-wlan-config': [
    {
      id: 'hcia-wlan-config-vlan',
      values: { vlan: '200', ref: 'ok' },
      fixed: [{ vlan: '100' }],
      cause: {
        type: 'single',
        stem: 'AP 已正常上线，display vap ssid wlan1 显示 VAP 状态 ON，但 STA 关联后无法获取地址也无法上网。最可能的原因是？',
        options: ['业务 VLAN 200 没有创建或未放行，业务流量无法转发与分配地址', 'AP 的 MAC 地址写错', 'AC 的国家码未配置'],
        answer: 0,
        explain: 'VAP 已 ON 说明 AP 上线与 SSID 正常；业务 VLAN 未创建或未在链路放行时，STA 的业务报文与 DHCP 请求无法到达网关，改为已创建的 VLAN 100 即可。',
      },
    },
    {
      id: 'hcia-wlan-config-ssid',
      values: { vlan: '100', ref: 'miss' },
      fixed: [{ ref: 'ok' }],
      cause: {
        type: 'single',
        stem: 'AP 状态为 normal，但 STA 搜索不到无线网络 wlan1。最可能的原因是？',
        options: ['VAP 模板没有引用 SSID 模板，无线业务没有绑定 SSID', '业务 VLAN 未创建', 'AC 未开启 DHCP'],
        answer: 0,
        explain: 'VAP 模板需要引用 SSID 模板与安全模板才能对外广播无线业务；未引用 SSID 模板时 VAP 无法正常广播 SSID wlan1。',
      },
    },
  ],
  'hcia-ipv6-ndp': [
    {
      id: 'hcia-ipv6-ndp-ra-off',
      values: { case: 'ra-off' },
      fixed: [{ case: 'rs-unspec' }, { case: 'rs-lla' }],
      cause: {
        type: 'single',
        stem: '主机接口只有以 FE80 开头的链路本地地址，收不到 RA，无法通过无状态方式获得全球单播地址。最可能的原因是？',
        options: ['路由器接口抑制了 RA 发送（如配置了 ipv6 nd ra halt）', '主机未配置默认网关', 'DNS 服务器不可达'],
        answer: 0,
        explain: 'SLAAC 依赖 RA 通告前缀；若路由器接口执行 ipv6 nd ra halt 抑制 RA，主机只能保留链路本地地址，无法生成全球单播地址。',
      },
    },
  ],
  'hcia-ipv6-route': [
    {
      id: 'hcia-ipv6-route-r2',
      values: { r2: 'none', r4: 'ok' },
      fixed: [{ r2: 'both' }],
      cause: {
        type: 'single',
        stem: 'R2 能 ping 通 2003::2，但 ping 2004::2 失败；R1 与 R4 的接口和路由都正常。最可能的原因是？',
        options: ['R2 没有去往 2004::/64 的 IPv6 静态路由', 'R1 未启用 IPv6', 'R2 的链路本地地址缺失'],
        answer: 0,
        explain: 'R2 能到达 2003::/64 说明基础 IPv6 配置正常；缺少 2004::/64 的静态路由时，去往 2004::2 的报文在 R2 被丢弃。',
      },
    },
    {
      id: 'hcia-ipv6-route-r4',
      values: { r2: 'both', r4: 'missing' },
      fixed: [{ r4: 'ok' }],
      cause: {
        type: 'single',
        stem: 'R2 发出的请求已经到达 R4，但 R2 收不到回显应答。最可能的原因是？',
        options: ['R4 没有回程路由（缺省静态路由未配置）', 'R2 的静态路由写错', 'R1 的接口未开启 IPv6'],
        answer: 0,
        explain: '请求能到达 R4 说明 R2 的路由正常；R4 缺少去往 2002::/64 的路由或默认路由时，回包被丢弃，需要配置 ipv6 route-static :: 0 2004::1。',
      },
    },
  ],
  'hcia-auto-python': [
    {
      id: 'hcia-auto-python-telnet',
      values: { run: 'script', telnet: 'off' },
      fixed: [{ telnet: 'on' }],
      cause: {
        type: 'single',
        stem: 'Python 自动化脚本调用 telnetlib.Telnet(host) 时连接被拒绝。最可能的原因是？',
        options: ['设备未开启 Telnet 服务（未配置 telnet server enable 等）', 'Python 缩进多了一个空格', '设备主机名不是 Huawei'],
        answer: 0,
        explain: '设备端必须先执行 telnet server enable，并在 VTY 视图配置认证方式、允许 telnet 协议与用户级别；服务未开启时连接会被拒绝。',
      },
    },
  ],

};
NetViz.fills = {
  arp: [
    { id: 'arp-cache', cells: [{ table: 'ARP 缓存表', key: 'PC1', row: 0, col: 1 }] },
    { id: 'arp-target', cells: [{ table: '解析状态', key: '目标 IP' }] },
  ],
  subnet: [
    {
      id: 'subnet-calc',
      cells: [
        { table: '地址计算', key: '块编号' },
        { table: '地址计算', key: '网络地址' },
        { table: '地址计算', key: '广播地址' },
        { table: '地址计算', key: '可用主机' },
      ],
    },
  ],
  icmp: [{ id: 'icmp-ttl', cells: [{ table: '探测记录', key: '请求 TTL' }] }],
  route: [{ id: 'route-result', cells: [{ table: '转发状态', key: '结果' }] }],
  dns: [{ id: 'dns-cache', cells: [{ table: '解析过程', key: '缓存' }] }],
  tcp: [
    { id: 'tcp-finwait', step: 4, cells: [{ table: '连接状态', key: '客户端' }] },
    { id: 'tcp-timewait', step: 5, cells: [{ table: '连接状态', key: '客户端' }] },
  ],
  window: [
    {
      id: 'window-state',
      cells: [
        { table: '窗口状态', key: '发送上限', suffix: ' B' },
        { table: '窗口状态', key: '首个未确认字节' },
      ],
    },
  ],
  http: [
    { id: 'http-body', step: 3, cells: [{ table: '连接状态', key: '浏览器' }] },
    { id: 'http-conn', cells: [{ table: '连接状态', key: '浏览器' }] },
  ],
  congestion: [
    {
      id: 'congestion-end',
      cells: [
        { table: '发送端', key: 'cwnd', suffix: ' MSS' },
        { table: '发送端', key: 'ssthresh', suffix: ' MSS' },
      ],
    },
  ],
  'comm-model': [{ id: 'comm-model-shape', step: 1, cells: [{ table: '传输状态', key: '信号形态' }] }],
  pcm: [{ id: 'pcm-code', cells: [{ table: '信号状态', key: '输出码字' }] }],
  'comm-metrics': [{ id: 'comm-metrics-rate', cells: [{ table: '性能核算', key: '有效吞吐' }] }],
  mux: [{ id: 'mux-out', cells: [{ table: '复用状态', key: '输出结果' }] }],
  pdh: [{ id: 'pdh-rate', cells: [{ table: '速率核算', key: '总速率' }] }],
  'baseband-codes': [{ id: 'baseband-timing', cells: [{ table: '码型结果', key: '位定时' }] }],
  'baseband-isi': [{ id: 'isi-verdict', cells: [{ table: '基带传输', key: '判决输出' }] }],
  'ask-fsk': [{ id: 'askfsk-output', cells: [{ table: '解调状态', key: '判决输出' }] }],
  'psk-dpsk': [{ id: 'psk-output', cells: [{ table: '相移键控', key: '判决输出' }] }],
  'error-basic': [{ id: 'parity-verdict', cells: [{ table: '校验状态', key: '校验结论' }] }],
  'linear-code': [{ id: 'hamming-output', cells: [{ table: '译码状态', key: '译码输出' }] }],
  'cyclic-conv': [{ id: 'crc-verdict', cells: [{ table: 'CRC状态', key: '校验结论' }] }],
  sync: [{ id: 'sync-result', cells: [{ table: '同步状态', key: '抽样结果' }] }],
  'hcia-comm-net': [{ id: 'hcia-comm-net-result', cells: [{ table: '转发路径', key: '结果' }] }],
  'hcia-net-types': [{ id: 'hcia-net-types-scene', cells: [{ table: '拓扑特征', key: '典型场景' }] }],
  'hcia-models': [{ id: 'hcia-models-protocol', cells: [{ table: '模型层次', key: '典型协议' }] }],
  'hcia-arp': [{ id: 'hcia-arp-mac', cells: [{ table: 'ARP 缓存表', key: 'PC1', row: 0, col: 1 }] }],
  'hcia-tcp': [{ id: 'hcia-tcp-timewait', step: 8, cells: [{ table: '连接状态', key: '客户端' }] }, { id: 'hcia-tcp-closed', cells: [{ table: '连接状态', key: '客户端' }] }],
  'hcia-forward': [{ id: 'hcia-forward-result', cells: [{ table: '转发状态', key: '结果' }] }],
  'hcia-campus': [{ id: 'hcia-campus-exit', cells: [{ table: '分层设计', key: '出口' }] }],
  'hcia-ipv4': [{ id: 'hcia-ipv4-proto', cells: [{ table: 'IPv4 首部', key: '协议号' }] }],
  'hcia-subnet': [{ id: 'hcia-subnet-net', cells: [{ table: '地址计算', key: '网络地址' }] }],
  'hcia-vlsm': [{ id: 'hcia-vlsm-result', cells: [{ table: '子网划分', key: '结论' }] }],
  'hcia-route': [{ id: 'hcia-route-hop', cells: [{ table: '转发结果', key: '下一跳' }] }],
  'hcia-route': [{ id: 'hcia-route-hop', cells: [{ table: '转发结果', key: '下一跳' }] }],
  'hcia-static': [{ id: 'hcia-static-result', cells: [{ table: '转发结果', key: '结果' }] }],
  'hcia-ospf-neighbor': [{ id: 'hcia-ospf-neighbor-state', cells: [{ table: '邻居状态', key: 'R2' }] }],
  'hcia-ospf-dr': [{ id: 'hcia-ospf-dr-r4', cells: [{ table: '邻居表', key: 'R4' }] }],
  'hcia-ospf-tables': [{ id: 'hcia-ospf-tables-cmd', cells: [{ table: '观察', key: '查看命令' }] }],
  'hcia-icmp': [{ id: 'hcia-icmp-result', cells: [{ table: '逐跳 TTL', key: '结果' }] }],
  'hcia-icmp': [{ id: 'hcia-icmp-result', cells: [{ table: '逐跳 TTL', key: '结果' }] }],
  'hcia-route-lab': [{ id: 'hcia-route-lab-result', cells: [{ table: '连通性', key: '结果' }] }],
  'hcia-ethernet': [{ id: 'hcia-ethernet-result', cells: [{ table: '冲突域', key: '同时发送结果' }] }],
  'hcia-ethernet': [{ id: 'hcia-ethernet-result', cells: [{ table: '冲突域', key: '同时发送结果' }] }],
  'hcia-eth-frame': [{ id: 'hcia-eth-frame-kind', cells: [{ table: '帧封装', key: '第三个字段' }] }],
  'hcia-switch': [{ id: 'hcia-switch-mac', cells: [{ table: 'MAC 地址表 · SW1', key: '00-9A-CD-00-00-01' }] }],
  'hcia-stp': [{ id: 'hcia-stp-sw2', cells: [{ table: '端口角色', key: 'SW2' }] }],
  'hcia-rstp': [{ id: 'hcia-rstp-sw4', cells: [{ table: '端口角色', key: 'SW4' }] }],
  'hcia-vlan': [{ id: 'hcia-vlan-sw1', cells: [{ table: 'VLAN 表', key: 'SW1 VLAN 10' }] }],
  'hcia-vlan': [{ id: 'hcia-vlan-sw1', cells: [{ table: 'VLAN 表', key: 'SW1 VLAN 10' }] }],
  'hcia-dot1q': [{ id: 'hcia-dot1q-egress', cells: [{ table: '帧处理', key: '出向处理' }] }],
  'hcia-mstp': [{ id: 'hcia-mstp-sw3', cells: [{ table: '实例端口角色', key: 'SW3 实例 10' }] }],
  'hcia-eth-trunk': [{ id: 'hcia-eth-trunk-active', cells: [{ table: '成员端口状态', key: 'Eth-Trunk1' }] }],
  'hcia-vlan-route': [{ id: 'hcia-vlan-route-way', cells: [{ table: 'VLAN 表', key: '转发方式' }] }],
  'hcia-switch-lab': [{ id: 'hcia-switch-lab-result', cells: [{ table: '连通性', key: '结果' }] }],  'hcia-wlan-80211': [{ id: 'hcia-wlan-80211-rate', cells: [{ table: '重点对比', key: '最高速率' }] }],
  'hcia-wlan-arch': [{ id: 'hcia-wlan-arch-bssid', cells: [{ table: 'WLAN 组网', key: 'BSSID' }] }],
  'hcia-wlan-online': [{ id: 'hcia-wlan-online-result', cells: [{ table: '流程', key: '结果' }] }],
  'hcia-wlan-access': [{ id: 'hcia-wlan-access-auth', cells: [{ table: '接入过程', key: '链路认证' }] }],
  'hcia-wlan-forward': [{ id: 'hcia-wlan-forward-result', cells: [{ table: '转发状态', key: '结果' }] }],
  'hcia-wlan-config': [{ id: 'hcia-wlan-config-bvlan', cells: [{ table: 'WLAN 配置', key: '业务 VLAN' }] }],
  'hcia-ipv6-addr': [{ id: 'hcia-ipv6-addr-prefix', cells: [{ table: '地址结构', key: '前缀标识' }] }],
  'hcia-ipv6-ndp': [{ id: 'hcia-ipv6-ndp-result', cells: [{ table: '消息摘要', key: '结果' }] }],
  'hcia-ipv6-route': [{ id: 'hcia-ipv6-route-result', cells: [{ table: '转发结果', key: '结果' }] }],
  'hcia-sdn-basic': [{ id: 'hcia-sdn-basic-ctrl', cells: [{ table: 'SDN 架构', key: '控制平面' }] }],
  'hcia-nfv-basic': [{ id: 'hcia-nfv-basic-comp', cells: [{ table: 'NFV 架构', key: '组成' }] }],
  'hcia-auto-python': [{ id: 'hcia-auto-python-result', cells: [{ table: '自动化任务', key: '连接结果' }] }],

};
