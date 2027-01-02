(function ({ register, param, cable, preset, node, link, packet, inspector, step }) {
  const nodes = [
    node('r1', 'router', 'R1', 0.16, 0.52, '10.0.0.1', '00-9A-CD-00-00-01'),
    node('r2', 'router', 'R2', 0.5, 0.52, '10.0.0.2', '00-9A-CD-00-00-02'),
    node('r3', 'router', 'R3', 0.84, 0.52, '30.0.0.1', '00-9A-CD-00-00-03'),
  ];
  const links = [link('r1', 'r2'), link('r2', 'r3')];
  register(
    'hcia',
    'hcia-static',
    1,
    '静态路由与缺省路由',
    'route',
    'HCIA-Datacom 第 2 章 2.4',
    '在 VRP 中配置静态路由与缺省路由；根据下一跳是否可达和链路状态判断转发结果',
    'topology',
    [
      [
        '静态路由的特点',
        '静态路由由管理员手工配置，不需要启用路由协议，也不会随拓扑变化自动调整。适合规模较小、结构稳定的网络。',
        [
          ['p', '若整个网络都用静态路由，管理员需要在每台设备上为每个非直连网段分别配置路由，维护工作量大。'],
          [
            'ul', ['优点：配置简单、不占用协议开销、可控性强。', '缺点：拓扑变化后需要手工修改，无法自动收敛。', '适用：末梢网络、默认出口、小型稳定网络。'],
          ],
          ['code', '[R1] ip route-static 30.0.0.0 255.255.255.0 10.0.0.2\n[R1] ip route-static 0.0.0.0 0.0.0.0 10.0.0.2'],
        ],
      ],
      [
        '缺省路由',
        '[[缺省路由]]是目的网段为 0.0.0.0/0 的特殊静态路由，能匹配所有目的地址，但优先级最低，只在没有更具体匹配时使用。',
        [
          ['p', '园区网出口路由器通常配置一条指向运营商网关的缺省路由，把未知目的流量都交给出口。'],
          [
            'table', ['路由条目', '命令中的目的与掩码', '作用'], [
              ['静态路由', '30.0.0.0 255.255.255.0', '去往特定网段'],
              ['缺省路由', '0.0.0.0 0.0.0.0', '去往所有未知网段'],
            ],
          ],
          ['note', '缺省路由的下一跳必须可达，否则该路由不会生效。'],
        ],
      ],
      [
        '下一跳与转发结果',
        '配置静态路由时下一跳地址必须位于本设备的直连网段内。下一跳不可达或后续链路断开时，数据包都会被丢弃或无法交付。',
        [
          ['p', '本例 R1 同时配置去往 30.0.0.0/24 的静态路由和缺省路由，下一跳都指向 R2。测试内网目的 30.0.0.10 或外网目的 8.8.8.8。'],
          [
            'table', ['检查项', '正常', '异常'], [
              ['R1 下一跳', '10.0.0.2 位于直连网段', '10.0.0.9 不可达'],
              ['R2–R3 链路', 'Up', 'Down，无法继续转发'],
              ['结果', '交付成功', '转发失败'],
            ],
          ],
        ],
      ],
    ],
    {
      proto: 'ip',
      meta: { level: '进阶' },
      params: [
        param('dest', '测试目的', [['internal', '内网 30.0.0.10'], ['external', '外网 8.8.8.8']]),
        param('nexthop', '下一跳配置', [['r2', '10.0.0.2（R2）'], ['bad', '10.0.0.9（不存在）']]),
        cable('R2–R3 链路', 'r2-r3'),
      ],
      presets: [preset('下一跳不可达', { dest: 'internal', nexthop: 'bad', link: 'on' }), preset('外网缺省路由', { dest: 'external', nexthop: 'r2', link: 'on' })],
      expected: {
        'internal|r2|on': 'R1 按静态路由把数据包交给 R2，R2 再转发给 R3，目的交付成功。',
        'internal|r2|off': 'R1 能交给 R2，但 R2–R3 链路断开，数据包无法到达 R3。',
        'internal|bad|on': '下一跳 10.0.0.9 不可达，R1 无法转发数据包。',
        'internal|bad|off': '下一跳 10.0.0.9 不可达，R1 无法转发数据包。',
        'external|r2|on': 'R1 按缺省路由把数据包交给 R2，经 R2、R3 发往外网，交付成功。',
        'external|r2|off': 'R1 能交给 R2，但 R2–R3 链路断开，数据包无法离开网络。',
        'external|bad|on': '下一跳 10.0.0.9 不可达，缺省路由无法生效。',
        'external|bad|off': '下一跳 10.0.0.9 不可达，缺省路由无法生效。',
      },
      build(p) {
        const toInternal = p.dest === 'internal',
          target = toInternal ? '30.0.0.10' : '8.8.8.8',
          nh = p.nexthop === 'r2' ? '10.0.0.2' : '10.0.0.9',
          cut = p.link === 'off';
        links[1].off = cut;
        const routeTable = {
          '30.0.0.0/24': 'Static 下一跳 ' + nh,
          '0.0.0.0/0': 'Static 下一跳 ' + nh,
        };
        const st = (result) => ({ '路由表 · R1': routeTable, 转发结果: { 目的地址: target, 使用的路由: toInternal ? '30.0.0.0/24' : '0.0.0.0/0', 下一跳: nh, 结果: result } });
        const bad = p.nexthop !== 'r2';
        const steps = [
          step('查表', 'R1 依据静态路由查表', '目的 ' + target + ' 匹配 ' + (toInternal ? '静态路由 30.0.0.0/24' : '缺省路由 0.0.0.0/0') + '，下一跳配置为 ' + nh + '。', st('查表中'), inspector('IPv4 数据包', [['目的 IP', target], ['源 IP', '10.0.0.1'], ['TTL', 64], ['协议', 6]]), { highlight: ['r1'] }),
          step(bad ? '下一跳不可达' : '发往 R2', bad ? '下一跳 10.0.0.9 不可达' : 'R1 → R2', bad ? '下一跳地址不在 R1 的直连网段内，路由无法解析，数据包被丢弃。' : 'R1 把数据包封装成帧发给下一跳 R2，R2 收到后继续查表。', st(bad ? '下一跳不可达' : '已到达 R2'), null, { highlight: bad ? ['r1'] : ['r1', 'r1-r2'], packets: bad ? [] : [packet('r1-r2', 'IP 数据包', 'ip')] }),
        ];
        if (!bad) {
          steps.push(
            step(cut ? 'R2–R3 断链' : 'R2 转发', cut ? 'R2 无法送达 R3' : 'R2 → R3', cut ? 'R2 查表得知下一跳为 R3，但 R2–R3 链路已断开，数据包无法发出。' : 'R2 把数据包转发给 R3，' + (toInternal ? 'R3 把数据包交付给内网主机。' : 'R3 沿出口方向继续转发。'), st(cut ? '链路断开，失败' : '交付成功'), null, { highlight: cut ? ['r2', 'r2-r3'] : ['r2', 'r2-r3', 'r3'], packets: cut ? [] : [packet('r2-r3', 'IP 数据包', 'ip')] })
          );
        }
        return { topology: { nodes, links }, steps };
      },
      cli: [
        {
          id: 'hcia-static-cli',
          title: '配置静态路由与缺省路由',
          brief: '在 [[系统视图]] 用 ip route-static 为 R1 配置去往 30.0.0.0/24 的静态路由和一条缺省路由，下一跳都指向 10.0.0.2。',
          device: 'R1 · 用户视图 → 系统视图',
          views: { user: '<{host}>', system: '[{host}]' },
          initial: { hostname: 'R1', routes: {} },
          commands: [
            {
              id: 'route-static',
              view: 'system',
              words: ['ip', 'route-static'],
              args: [
                { name: 'dest', type: 'text', pattern: '^(\\d{1,3}\\.){3}\\d{1,3}$', hint: 'IPv4 目的地址' },
                { name: 'mask', type: 'text', pattern: '^(\\d{1,3}\\.){3}\\d{1,3}$', hint: '子网掩码' },
                { name: 'nexthop', type: 'text', pattern: '^(\\d{1,3}\\.){3}\\d{1,3}$', hint: '下一跳 IPv4 地址' },
              ],
              run: (cfg, a) => {
                cfg.routes[a.dest + '/' + a.mask] = a.nexthop;
                return [];
              },
            },
          ],
          checks: [
            { id: 'static', label: '已配置 30.0.0.0/255.255.255.0 → 10.0.0.2', test: (cfg) => cfg.routes['30.0.0.0/255.255.255.0'] === '10.0.0.2' },
            { id: 'default', label: '已配置缺省路由 0.0.0.0/0 → 10.0.0.2', test: (cfg) => cfg.routes['0.0.0.0/0.0.0.0'] === '10.0.0.2' },
          ],
          solution: ['system-view', 'ip route-static 30.0.0.0 255.255.255.0 10.0.0.2', 'ip route-static 0.0.0.0 0.0.0.0 10.0.0.2'],
          wrong: ['system-view', 'ip route-static 30.0.0.0 255.255.255.0 10.0.0.9'],
          effect: { dest: 'external', nexthop: 'r2', link: 'on' },
        },
      ],
    }
  );
})(NetViz.data);
