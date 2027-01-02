(function ({ register, param, preset, step }) {
  register(
    'hcia',
    'hcia-wlan-online',
    3,
    'AP 上线与配置下发',
    'sync',
    'HCIA-Datacom 第 6 章 6.2.1–6.2.2',
    '说出 Fit AP 发现 AC 的静态与 DHCP 两种方式；复述 Join 接入控制与配置下发的报文流程',
    'sequence',
    [
      [
        'CAPWAP 与上线流程',
        'Fit AP 上电后通过 [[CAPWAP]] 与 [[无线控制器]]建立隧道：先发现 AC，再经过接入控制（Join）与配置检查，最终正常上线并由 AC 下发配置。',
        [
          ['p', 'Fit AP 本身不保存无线业务配置，它需要先与 AC 建立管理通道，才能获得版本、配置与后续的业务参数。'],
          [
            'table',
            ['阶段', '关键报文', '作用'],
            [
              ['发现 AC', 'Discovery Request / Response', 'AP 找到可用的 AC'],
              ['接入控制', 'Join Request / Response', 'AC 校验 AP 身份，决定是否允许上线'],
              ['配置下发', 'Configuration Status / Update', '上线时或运行状态同步配置'],
            ],
          ],
          ['note', 'CAPWAP 隧道建立在 UDP 之上，实际产品端口为 5246 / 5247，本工具不展开端口细节。'],
        ],
      ],
      [
        'AC 发现的两种方式',
        '静态方式下 AP 已配置 AC 的地址，直接发送 Discovery Request；DHCP 方式下 AP 从 DHCP 服务器获得的 Offer 与 ACK 中携带 AC 列表，再向 AC 发送 Discovery Request。',
        [
          ['p', '静态方式需要在 AP 上预先指定 AC 的 IP 地址，适合 AC 地址固定的场景；DHCP 方式无需在 AP 上预配 AC 地址，适合批量部署。'],
          ['code', '静态：AP → AC  Discovery Request（指定 AC 地址）\nDHCP：AP ↔ DHCP 服务器  Discover / Offer（AC 列表）/ Request / ACK（AC 列表）\n      AP → AC           Discovery Request'],
          ['note', 'AC 收到 Discovery 后回复 Discovery Response，告知 AP 自己的地址与支持的版本等信息。'],
        ],
      ],
      [
        'AP 接入控制与配置下发',
        'AC 回复 Discovery Response 后，AP 发送 Join Request；通过 MAC 认证等校验后 AC 回复 Join Response。配置可在上线时通过 Configuration Status 下发，也可在运行状态通过 Configuration Update 下发。',
        [
          ['p', 'MAC 认证是最常用的方式：AC 上离线添加或通过白名单记录 AP 的 MAC，只有匹配的 AP 才能完成 Join。'],
          [
            'ul', ['上线时的配置下发：Configuration Status Request / Response。', '运行状态的配置下发：Configuration Update Request / Response。', '上线成功后 display ap all 中 AP 状态为 nor（normal）。'],
          ],
          ['note', 'Join 失败时 AP 无法上线，AC 上看不到该 AP 或状态异常。'],
        ],
      ],
    ],
    {
      proto: 'ip',
      meta: { level: '进阶' },
      lifelines: ['Fit AP', 'AC'],
      params: [
        param('discover', 'AC 发现方式', [['static', '静态指定 AC'], ['dhcp', 'DHCP 方式']]),
        param('auth', '接入控制', [['ok', 'MAC 认证通过'], ['deny', 'MAC 未加入白名单']]),
      ],
      presets: [preset('DHCP 发现', { discover: 'dhcp', auth: 'ok' }), preset('认证失败', { discover: 'static', auth: 'deny' })],
      expected: {
        'static|ok': 'AP 直接向 AC 发送 Discovery Request 并收到 Response；Join 认证通过后完成配置下发，AP 状态为 normal（已上线）。',
        'static|deny': 'AP 能发现 AC，但 Join Request 因 MAC 未加入白名单被拒绝，AP 无法上线。',
        'dhcp|ok': 'AP 通过 DHCP 的 Offer / ACK 获得 AC 列表后发现 AC，Join 认证通过并完成配置下发，AP 状态为 normal（已上线）。',
        'dhcp|deny': 'AP 通过 DHCP 获得 AC 列表并完成发现，但 Join 认证失败，AP 停留在未上线状态。',
      },
      build(p) {
        const st = (ap, ac, phase, result) => ({
          上线状态: { AP: ap, AC: ac },
          流程: { 发现方式: p.discover === 'static' ? '静态方式' : 'DHCP 方式', 当前阶段: phase, 配置下发: '—', 结果: result },
        });
        const steps = [];
        const push = (short, title, explain, state, message) => steps.push(step(short, title, explain, state, null, { message }));
        if (p.discover === 'static') {
          push('Discovery 请求', 'AP 向 AC 发送 Discovery Request', 'AP 上已预先配置 AC 的地址，上电后直接向 AC 发送 Discovery Request。', st('发送 Discovery Request', '等待发现', '发现 AC', '进行中'), { label: 'Discovery Request' });
          push('Discovery 响应', 'AC 回复 Discovery Response', 'AC 收到请求后回复 Discovery Response，告知自己的地址与能力。', st('收到 Discovery Response', '已回复', '发现 AC', '进行中'), { label: 'Discovery Response', back: true });
        } else {
          push('DHCP Discover', 'AP 发送 DHCP Discover', 'AP 没有预配 AC 地址，先广播 DHCP Discover 请求 IP 地址与配置。', st('发送 DHCP Discover', '—', 'DHCP 获取 AC 列表', '进行中'), { label: 'DHCP Discover' });
          push('DHCP Offer', 'DHCP 服务器回复 Offer', 'DHCP 服务器在 DHCP Offer 中携带 AC 列表与分配的地址信息。', st('收到 DHCP Offer', '—', 'DHCP 获取 AC 列表', '进行中'), { label: 'DHCP Offer（含 AC 列表）', back: true });
          push('DHCP Request', 'AP 发送 DHCP Request', 'AP 选择服务器提供的地址与 AC 列表，发送 DHCP Request 确认。', st('发送 DHCP Request', '—', 'DHCP 获取 AC 列表', '进行中'), { label: 'DHCP Request' });
          push('DHCP ACK', 'DHCP 服务器回复 ACK', 'DHCP 服务器回复 ACK，AP 得到 IP 地址与 AC 列表。', st('已获取 AC 列表', '—', 'DHCP 获取 AC 列表', '进行中'), { label: 'DHCP ACK（含 AC 列表）', back: true });
          push('Discovery 请求', 'AP 向 AC 发送 Discovery Request', 'AP 根据 DHCP 获得的 AC 列表，向 AC 发送 Discovery Request。', st('发送 Discovery Request', '等待发现', '发现 AC', '进行中'), { label: 'Discovery Request' });
          push('Discovery 响应', 'AC 回复 Discovery Response', 'AC 回复 Discovery Response，AP 与 AC 完成相互发现。', st('收到 Discovery Response', '已回复', '发现 AC', '进行中'), { label: 'Discovery Response', back: true });
        }
        push('Join 请求', 'AP 发送 Join Request', '发现 AC 后，AP 向 AC 发送 Join Request 请求接入，上报自己的 MAC 与版本信息。', st('发送 Join Request', '校验 AP 身份', '接入控制', '进行中'), { label: 'Join Request' });
        if (p.auth === 'deny') {
          push('Join 拒绝', 'AC 拒绝 AP 接入', 'AC 检查 MAC 白名单未找到该 AP 的 MAC，回复 Join Response 拒绝接入，AP 无法上线。', st('上线失败（Join 被拒）', '拒绝接入', '接入控制', '未上线'), { label: 'Join Response（拒绝）', back: true });
          return { steps };
        }
        push('Join 响应', 'AC 回复 Join Response', 'MAC 认证通过，AC 回复 Join Response 允许 AP 加入。', st('Join 成功', '允许接入', '接入控制', '进行中'), { label: 'Join Response', back: true });
        push('配置状态请求', 'AC 请求 AP 的配置状态', 'AC 发送 Configuration Status Request，检查 AP 当前的配置状态，准备上线时的配置下发。', st('上报配置状态', '请求配置状态', '上线配置下发', '进行中'), { label: 'Configuration Status Request' });
        push('配置状态响应', 'AP 回复配置状态', 'AP 回复 Configuration Status Response；AC 完成配置下发后 AP 正常上线。', st('已上线（normal）', '配置下发完成', '上线配置下发', '已上线'), { label: 'Configuration Status Response', back: true });
        return { steps };
      },
    }
  );
})(NetViz.data);
