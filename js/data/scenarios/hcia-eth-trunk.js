(function ({ register, param, preset, step }) {
  const modes = { manual: '手工模式（manual load-balance）', lacp: 'LACP 模式（mode lacp）' };
  register(
    'hcia',
    'hcia-eth-trunk',
    2,
    '链路聚合与堆叠',
    'layer',
    'HCIA-Datacom 第 3 章 3.5',
    '说出链路聚合的作用与手工 / LACP 两种模式；判断成员端口速率不一致时哪些端口成为活动链路',
    'structure',
    [
      [
        '链路聚合与 Eth-Trunk',
        '[[链路聚合]]把多条物理链路捆绑成一条逻辑链路 [[Eth-Trunk 接口]]，提高带宽并提供链路冗余。成员端口可以手工加入，也可以通过 LACP 协商。',
        [
          ['p', '链路聚合增加带宽、提升可靠性，还能实现流量负载分担；Eth-Trunk 逻辑接口上的配置会同步到所有成员端口。'],
          ['code', '[SW1] interface eth-trunk 1\n[SW1-Eth-Trunk1] mode lacp\n[SW1-Eth-Trunk1] trunkport GigabitEthernet 0/0/1\n[SW1-Eth-Trunk1] trunkport GigabitEthernet 0/0/2'],
        ],
      ],
      [
        '手工模式与 LACP 模式',
        '手工模式不协商，所有已加入的成员端口都参与转发，可能产生环路风险；[[LACP 模式]]通过 LACPDU 协商活动链路，支持最大活动端口数与备份端口。',
        [
          ['table', ['模式', '协商', '活动链路', '适用场景'], [
            ['手工模式', '不协商', '加入的成员全部活动', '对端不支持 LACP 或简单互联'],
            ['LACP 模式', 'LACPDU 协商', '按 Max Active Link 选活动端口，其余备份', '交换机之间推荐使用'],
          ]],
        ],
      ],
      [
        '速率一致要求',
        '同一 Eth-Trunk 的成员端口速率应当一致。速率不一致的端口不能成为活动链路；手工模式允许配合 mixed-rate link enable，LACP 模式下低速端口只能备份。',
        [
          ['ul', ['成员端口速率不一致时，低速端口不参与转发。', 'LACP 通过系统优先级与端口优先级选择活动端口。', '成员端口可以手工加入，也可以在成员接口下执行 eth-trunk 1。'],
          ],
        ],
      ],
    ],
    {
      meta: { level: '挑战' },
      layout: { kind: 'strips', title: 'Eth-Trunk 成员端口', strips: [] },
      params: [
        param('mode', '聚合模式', [['manual', '手工模式'], ['lacp', 'LACP 模式']]),
        param('members', '成员端口数', [['2', '2 个'], ['3', '3 个']]),
        param('rate', '成员速率', [['same', '全部千兆'], ['mixed', '包含一个百兆口']]),
      ],
      presets: [preset('LACP 三成员', { mode: 'lacp', members: '3', rate: 'same' }), preset('速率不一致', { mode: 'manual', members: '3', rate: 'mixed' })],
      expected: (() => {
        const e = {};
        for (const m of ['manual', 'lacp']) for (const n of ['2', '3']) for (const r of ['same', 'mixed']) {
          const active = r === 'same' ? +n : +n - 1;
          e[m + '|' + n + '|' + r] = 'Eth-Trunk1 ' + (m === 'manual' ? '手工模式' : 'LACP 模式') + '，' + n + ' 个成员端口' + (r === 'same' ? '速率一致' : '含一个百兆口') + '，活动链路 ' + active + ' 条，总带宽 ' + active + ' Gbit/s。';
        }
        return e;
      })(),
      build(p) {
        const n = +p.members, mixed = p.rate === 'mixed';
        const active = mixed ? n - 1 : n;
        const names = ['G0/0/1', 'G0/0/2', 'G0/0/3'];
        const status = {};
        names.forEach((name, i) => {
          if (i >= n) status[name] = '未加入';
          else if (mixed && i === n - 1) status[name] = '百兆口 · 备份（未选中）';
          else status[name] = '千兆口 · 选中（Active）';
        });
        const state = (phase) => ({ '成员端口状态': Object.assign({}, status, { 'Eth-Trunk1': phase + '：' + modes[p.mode] + '，活动链路 ' + active + ' 条，总带宽 ' + active + ' Gbit/s' }) });
        const blocks0 = names.slice(0, n).map((name, i) => ({ text: name, x: i * 30, w: 27, sub: status[name].slice(0, 2) }));
        const strips = [
          { label: '成员端口（' + n + ' 个）', blocks: blocks0, at: 0 },
          { label: '聚合模式', blocks: [{ text: p.mode === 'manual' ? '手工模式' : 'LACP 模式', x: 0, w: 48, sub: p.mode === 'lacp' ? 'LACPDU 协商' : '不协商' }, { text: p.rate === 'same' ? '速率一致' : '速率不一致', x: 52, w: 48, sub: p.rate === 'same' ? '全部千兆' : '一个百兆口' }], at: 1 },
          { label: '活动链路结果', blocks: [{ text: '活动 ' + active + ' 条', x: 0, w: 46, sub: '总带宽 ' + active + ' Gbit/s' }, { text: mixed ? '低速口备份' : '全部成员活动', x: 50, w: 50, sub: 'Eth-Trunk1' }], at: 2 },
        ];
        return {
          layout: { kind: 'strips', title: 'Eth-Trunk1 聚合结果', subtitle: modes[p.mode] + ' · ' + n + ' 成员', strips },
          steps: [
            step('创建聚合组', '创建 Eth-Trunk1 并设置模式', '在系统视图创建逻辑接口 Eth-Trunk1，并把聚合模式设为' + modes[p.mode] + '。', state('创建聚合组'), null, { layer: 0 }),
            step('加入成员端口', '把 ' + n + ' 个物理端口加入聚合组', '可以执行 trunkport 命令批量加入，也可以在成员接口视图执行 eth-trunk 1。' + (mixed ? '其中 GE0/0/3 为百兆口，与其他千兆口速率不一致。' : '所有成员端口均为千兆，速率一致。'), state('成员端口已加入'), null, { layer: 1 }),
            step('确定活动链路', mixed ? '低速端口不能成为活动链路' : '全部成员端口成为活动链路', mixed ? '成员速率不一致，百兆口不能转发而成为备份端口；活动链路 ' + active + ' 条，总带宽 ' + active + ' Gbit/s。' : '成员端口速率一致，' + active + ' 条成员端口全部成为活动链路，总带宽 ' + active + ' Gbit/s。', state('聚合完成'), null, { layer: 2 }),
          ],
        };
      },
      cli: [
        {
          id: 'hcia-trunk-cli',
          title: '配置 LACP 模式 Eth-Trunk',
          brief: '在 SW1 上创建 Eth-Trunk1，模式设为 lacp；把 GE0/0/1、GE0/0/2 用 trunkport 加入，GE0/0/3 在接口视图用 eth-trunk 1 加入。',
          device: 'SW1',
          views: { user: '<{host}>', system: '[{host}]', et: '[{host}-Eth-Trunk{arg}]', if: '[{host}-{arg}]' },
          initial: { hostname: 'SW1', trunk: { members: [] }, ports: {} },
          commands: [
            { id: 'eth-trunk-if', view: 'system', words: ['interface', 'eth-trunk'], args: [{ name: 'id', type: 'text', pattern: '^[0-9]{1,3}$', hint: 'Eth-Trunk 编号' }], to: (cfg, a) => 'et:' + a.id, run: (cfg, a) => { cfg.trunk.id = a.id; return []; } },
            { id: 'mode', view: 'et', words: ['mode'], args: [{ name: 'm', type: 'choice', candidates: ['manual', 'lacp'] }], run: (cfg, a) => { cfg.trunk.mode = a.m; return []; } },
            { id: 'trunkport', view: 'et', words: ['trunkport'], args: [{ name: 'iface', type: 'text', pattern: '^(GigabitEthernet|G)\\d+\\/\\d+\\/\\d+$', hint: '成员接口，如 GigabitEthernet0/0/1' }], run: (cfg, a) => { cfg.trunk.members.push(a.iface.replace(/^G(?=\d)/, 'GigabitEthernet')); return []; } },
            { id: 'interface', view: 'system', words: ['interface'], args: [{ name: 'iface', type: 'text', pattern: '^(GigabitEthernet|G)\\d+\\/\\d+\\/\\d+$', hint: '成员接口' }], to: (cfg, a) => 'if:' + a.iface.replace(/^G(?=\d)/, 'GigabitEthernet'), run: (cfg, a) => { cfg.current = a.iface.replace(/^G(?=\d)/, 'GigabitEthernet'); cfg.ports[cfg.current] = cfg.ports[cfg.current] || {}; return []; } },
            { id: 'eth-trunk-member', view: 'if', words: ['eth-trunk'], args: [{ name: 'id', type: 'text', pattern: '^[0-9]{1,3}$', hint: 'Eth-Trunk 编号' }], run: (cfg, a) => { cfg.ports[cfg.current] = cfg.ports[cfg.current] || {}; cfg.ports[cfg.current].trunk = a.id; return []; } },
          ],
          checks: [
            { id: 'mode', label: 'Eth-Trunk1 模式为 LACP', test: (cfg) => cfg.trunk.id === '1' && cfg.trunk.mode === 'lacp' },
            { id: 'members', label: 'GE0/0/1 与 GE0/0/2 已加入 Eth-Trunk1', test: (cfg) => ['GigabitEthernet0/0/1', 'GigabitEthernet0/0/2'].every((m) => cfg.trunk.members.includes(m)) },
            { id: 'member3', label: 'GE0/0/3 通过接口视图加入 Eth-Trunk1', test: (cfg) => cfg.ports['GigabitEthernet0/0/3'] && cfg.ports['GigabitEthernet0/0/3'].trunk === '1' },
          ],
          solution: ['system-view', 'interface eth-trunk 1', 'mode lacp', 'trunkport GigabitEthernet 0/0/1', 'trunkport GigabitEthernet 0/0/2', 'quit', 'interface GigabitEthernet 0/0/3', 'eth-trunk 1'],
          wrong: ['system-view', 'interface eth-trunk 1', 'mode manual', 'trunkport GigabitEthernet 0/0/1'],
          effect: { mode: 'lacp', members: '3', rate: 'same' },
        },
      ],
    }
  );
})(NetViz.data);
