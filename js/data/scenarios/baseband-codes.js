(function ({ register, param, preset, predict, inspector, step }) {
  function encode(bits) {
    const nrz = [],
      bnrz = [],
      rz = [],
      ami = [];
    let parity = 0;
    bits.forEach((b) => {
      const one = b === '1';
      nrz.push({ v: one ? 1 : 0 });
      bnrz.push({ v: one ? 1 : -1 });
      rz.push({ v: one ? 1 : 0, shape: 'rz' });
      if (one) {
        parity = parity ? 0 : 1;
        ami.push({ v: parity ? 1 : -1, shape: 'rz' });
      } else ami.push({ v: 0, shape: 'rz' });
    });
    return { nrz, bnrz, rz, ami };
  }
  function hdb3(bits) {
    const out = [];
    let last = -1,
      count = 0,
      zeros = 0;
    const flush = () => {
      while (zeros >= 4) {
        zeros -= 4;
        if (count % 2 === 1) {
          out.push({ v: 0, shape: 'rz' }, { v: 0, shape: 'rz' }, { v: 0, shape: 'rz' }, {
            v: last,
            shape: 'rz',
            tag: last > 0 ? '+V' : '-V',
          });
        } else {
          const v = -last;
          out.push(
            { v, shape: 'rz', tag: v > 0 ? '+B' : '-B' },
            { v: 0, shape: 'rz' },
            { v: 0, shape: 'rz' },
            { v, shape: 'rz', tag: v > 0 ? '+V' : '-V' }
          );
          last = v;
        }
        count = 0;
      }
      while (zeros > 0) {
        zeros--;
        out.push({ v: 0, shape: 'rz' });
      }
    };
    bits.forEach((b) => {
      if (b === '1') {
        flush();
        last = -last;
        count++;
        out.push({ v: last, shape: 'rz' });
      } else zeros++;
    });
    flush();
    return out;
  }
  function build(p) {
    const useHdb3 = p.scheme !== 'ami';
    const bits = '100001100001'.split('');
    const enc = encode(bits);
    const hdb = hdb3(bits);
    const rows = [
      { label: '消息码', type: 'bits', cells: bits, at: 0, tone: 'ip' },
      { label: 'NRZ', type: 'digital', cells: enc.nrz, range: [0, 1], at: 1, tone: 'ip' },
      { label: 'BNRZ', type: 'digital', cells: enc.bnrz, range: [-1, 1], at: 1, tone: 'icmp' },
      { label: 'RZ', type: 'digital', cells: enc.rz, range: [0, 1], at: 2, tone: 'tcp' },
      { label: 'AMI', type: 'digital', cells: enc.ami, range: [-1, 1], at: 3, tone: 'udp' },
    ];
    if (useHdb3) rows.push({ label: 'HDB3', type: 'digital', cells: hdb, range: [-1, 1], at: 4, tone: 'arp' });
    else rows.push({ label: '连 0 区间', type: 'markers', positions: [2.5, 8.5], tags: ['4 个 0', '4 个 0'], at: 4, tone: 'arp' });
    const layout = {
      kind: 'wave',
      title: '基带码型：消息码 100001100001',
      subtitle: '同一消息码在不同码型下的电平波形（纵向对齐同一码元）',
      columns: bits.length,
      rows,
      footer: useHdb3 ? 'HDB3：4 个连 0 替换为 000V 或 B00V' : 'AMI：长连 0 期间没有电平跳变',
    };
    const state = (i) => {
      const table = { 观察码型: '', 长连零处理: '—', 位定时: '—', 直流分量: '—', 判决结果: '—' };
      if (i === 0) table.观察码型 = '消息码';
      if (i === 1) {
        table.观察码型 = 'NRZ / BNRZ';
        table.直流分量 = 'NRZ 含直流；BNRZ 无直流';
      }
      if (i === 2) {
        table.观察码型 = 'RZ（归零码）';
        table.位定时 = '可提取（归零脉冲）';
        table.直流分量 = '含直流分量';
      }
      if (i === 3) {
        table.观察码型 = 'AMI';
        table.长连零处理 = '不替换，保持 0';
        table.位定时 = '连 0 时丢失';
        table.直流分量 = '无直流，可检错';
        table.判决结果 = '遇到长连 0 会失步';
      }
      if (i === 4) {
        table.观察码型 = useHdb3 ? 'HDB3' : 'AMI（长连 0）';
        table.长连零处理 = useHdb3 ? '000V / B00V 替换' : '不替换，保持 0';
        table.位定时 = useHdb3 ? '可提取' : '长连 0 期间丢失';
        table.直流分量 = '无直流';
        table.判决结果 = useHdb3 ? '适合线路传输' : '长连 0 时失步';
      }
      return { 码型结果: table };
    };
    const steps = [
      step(
        '消息码',
        '数字基带信号与码元',
        '未调制的数字信号就是数字基带信号，频谱从低频或直流开始。本例消息码 100001100001 共 12 个码元，每个码元占一个码元间隔 T，下面依次比较各种码型的电平波形。',
        state(0),
        inspector('消息码', [
          ['消息码', '100001100001', '12 个二进制码元'],
          ['码元间隔', 'T', '每个码元占相同时间'],
          ['码型任务', '把消息码变成适合信道传输的电波形', '便于提取定时、少直流与高频分量'],
        ]),
        { layer: 0, dwell: 1400 }
      ),
      step(
        'NRZ / BNRZ',
        '单极性 NRZ 与双极性 NRZ',
        '单极性 NRZ 用高电平表示 1、0 电平表示 0，整个码元期间不变；双极性 NRZ 用正、负电平分别表示 1 和 0。前者含直流，后者无直流但仍不能解决连 0 时的定时提取。',
        state(1),
        inspector('非归零码', [
          ['单极性 NRZ', '1 → 高电平，0 → 0 电平', '含直流，不能直接提取位定时'],
          ['双极性 NRZ', '1 → 正电平，0 → 负电平', '无直流，判决电平为 0'],
          ['共同缺点', '连 0 或连 1 时电平不变', '难以提取位定时'],
        ]),
        { layer: 1 }
      ),
      step(
        'RZ',
        '归零码：脉冲只占半个码元',
        '归零码（RZ）用正脉冲表示 1、0 电平表示 0，脉冲持续半个码元后返回零电平。每个 1 码元都带回零跳变，接收端可以直接提取位定时信息。',
        state(2),
        inspector('归零码 RZ', [
          ['占空比', '脉冲宽度 τ / 码元宽度 T', '本例 τ = T/2'],
          ['1 码', '正脉冲后归零', '带回零跳变'],
          ['作用', '便于提取位定时信息', '常作为过渡码型'],
        ]),
        {
          layer: 2,
          predict: predict('归零码（RZ）为什么便于提取位定时？', ['每个脉冲都返回零电平，跳变多', '它没有直流分量', '它的电平只有两种'], 0, '归零码的脉冲在半个码元后回到零，每个码元内都有电平跳变，便于提取位定时；单极性 RZ 仍含直流。'),
        }
      ),
      step(
        'AMI',
        'AMI 码：传号交替反转',
        'AMI 码把二进制 1（传号）交替编成 +1 与 −1 的归零脉冲，0（空号）保持 0。它无直流、高低频分量少，并能通过极性交替检查误码；但长连 0 时没有脉冲，位定时会丢失。',
        state(3),
        inspector('AMI 码', [
          ['编码规则', '1 交替为 +1、−1；0 保持 0', '传号交替反转'],
          ['优点', '无直流，能检查极性破坏', '编译码简单'],
          ['缺点', '长连 0 时没有跳变', '难以提取位定时'],
        ]),
        { layer: 3 }
      ),
      step(
        '长连零',
        useHdb3 ? 'HDB3：用破坏脉冲取代长连 0' : 'AMI 的长连 0 问题',
        useHdb3
          ? 'HDB3 把每 4 个连 0 替换成 000V 或 B00V：V 与前一非零脉冲同极性且相邻 V 极性交替，B 与 V 同极性。这样既保留 AMI 无直流、可检错的优点，又保证长连 0 期间仍有跳变。'
          : 'AMI 码遇到连续 4 个 0 时电平一直为 0，没有任何跳变；接收端无法从这段信号中恢复位定时，长连 0 会让定时失步。',
        state(4),
        inspector('HDB3 与长连 0', [
          ['AMI 规则', '1 交替为 ±1，0 为 0', '长连 0 无跳变'],
          ['HDB3 破坏节', '000V 或 B00V', '每 4 个连 0 替换一次'],
          ['V 的极性', '与前一非零脉冲同极性', '相邻 V 之间极性交替'],
          ['效果', '保留定时与检错能力', '线路码型常用'],
        ]),
        {
          layer: 4,
          predict: predict('HDB3 中破坏脉冲 V 的极性满足什么规律？', ['总与前一非零脉冲相反', '与前一非零脉冲同极性，且相邻 V 交替', '恒为 +1'], 1, 'V 与前一个非零脉冲同极性，相邻两个 V 的极性必须交替，B 的取值用来同时满足这两条。'),
        }
      ),
    ];
    return { layout, steps };
  }
  register(
    'mobile',
    'baseband-codes',
    3,
    '常用基带码型',
    'pulse',
    '通信原理 · 第 11–12 讲（数字基带传输系统、常用三元码）',
    '区分 NRZ、BNRZ、RZ 的波形与优缺点；按规则写出 AMI 与 HDB3 码；解释 HDB3 如何克服长连 0',
    'structure',
    [
      [
        '数字基带信号与码型要求',
        '未调制的数字信号叫数字基带信号，频谱从低频或直流开始，适合低通型有线信道。基带传输广泛用于近程数据通信，也包含带通传输的许多基本问题。',
        [
          [
            'p',
            '数字终端或信源编码输出的数字信号一般就是消息代码的电波形。为适合信道传输，线路码型通常要满足：便于提取位定时；不受信源统计特性影响；无直流或直流很小；高频分量尽量少；编解码简单。',
          ],
          [
            'table',
            ['要求', '原因'],
            [
              ['易提取位定时', '接收端需要与发送码元同步的抽样时钟'],
              ['不受信源统计特性影响', '长连 0 或连 1 时仍能提取定时'],
              ['无直流、少低频', '变量器不通直流，减少传输失真'],
              ['少高频分量', '减小串话、节省传输频带'],
              ['编解码简单', '降低时延与成本'],
            ],
          ],
          ['note', '基带传输系统由脉冲形成器、发送滤波器、信道、接收滤波器与抽样判决器组成；码型变换由脉冲形成器完成。'],
        ],
      ],
      [
        '二元码：NRZ、BNRZ、RZ 与差分码',
        '单极性 NRZ 用 0 与正电平表示 0 / 1，含直流且不能直接提取位定时；双极性 NRZ 用 ±电平，无直流但长连 0 或连 1 时仍无跳变；归零码脉冲只占部分码元后归零，便于提取定时。',
        [
          [
            'table',
            ['码型', '编码规则', '主要特点'],
            [
              ['单极性 NRZ', '0→0 电平，1→正电平，整个码元不变', '含直流与低频，不能直接提取位定时，无最佳判决电平'],
              ['双极性 NRZ', '0→负电平，1→正电平，整个码元不变', '无直流，判决电平为 0；连 0 或连 1 时不能提取定时'],
              ['单极性 RZ', '1→正脉冲（占 τ），0→0 电平，脉冲后归零', '带定时跳变，可提取位定时；仍有直流分量'],
              ['差分码', '传号差分：1 使相邻码元电平跳变，0 不变', '信息由相邻电平变化表示，与绝对极性无关'],
            ],
          ],
          ['code', '例：消息码 1 0 0 0 0 1 1 0 0 0 0 1\n本课用同一段消息码对比各种码型的波形。'],
          ['note', '多电平波形可提高频带利用率，但抗噪性能与电路复杂度需要折中。'],
        ],
      ],
      [
        '三元码：AMI 与 HDB3',
        'AMI 把传号 1 交替编成 +1 和 −1，空号 0 保持 0，无直流且能检错，但长连 0 时难以提取定时；HDB3 用 000V 或 B00V 替换每 4 个连 0，V 与前一非零脉冲同极性且相邻 V 交替。',
        [
          [
            'p',
            '三元码取值为 +1、0、−1，广泛用作 PCM 的线路码型。AMI 码又称传号交替反转码，编译码电路简单，可通过极性是否交替观察误码；缺点是信码出现长连 0 时没有跳变，定时信号会丢失。',
          ],
          [
            'p',
            'HDB3（三阶高密度双极性码）是对 AMI 的改进：先把消息码变成 AMI，再检查连 0；每 4 个连 0 化作 B00V 破坏节，V 与前一个非零脉冲同极性且相邻 V 极性必须交替，B 用来满足这两条。',
          ],
          [
            'code',
            '消息码： 1 0 0 0 0 1 1 0 0 0 0 1\nAMI 码： +1 0 0 0 0 −1 +1 0 0 0 0 −1\nHDB3 ： +1 0 0 0 +V −1 +1 −B 0 0 −V +1\n规则：连 0 个数为奇数 → 000V；为偶数 → B00V；V 与前一非零脉冲同极性，V 之间交替。',
          ],
          ['note', 'HDB3 译码很简单：找到与前一个非零脉冲同极性的 V，即可判断它前面有 3 个连 0，从而恢复 4 个连 0。'],
        ],
      ],
    ],
    {
      proto: 'tcp',
      meta: {
        level: '基础',
        mixNote: '本课用波形图逐行展示各种基带码型，没有结构槽位；用「线路码型」参数在 HDB3 与 AMI 之间切换，演示长连 0 丢失位定时的故障。',
      },
      params: [param('scheme', '线路码型', [['hdb3', 'HDB3（推荐线路码）'], ['ami', 'AMI（长连 0 会失步）']])],
      presets: [preset('改用 AMI 观察长连 0', { scheme: 'ami' })],
      expected: {
        hdb3: 'HDB3 用 000V / B00V 替换长连 0，破坏点 V 保证极性交替，长连 0 时仍能提取位定时。',
        ami: 'AMI 码把 1 交替编为 ±1、0 保持 0，但连续 4 个 0 没有电平跳变，位定时丢失。',
      },
      build,
    }
  );
})(NetViz.data);
