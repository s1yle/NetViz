(function ({ register, param, preset, step }) {
  const policies = {
    'wep-open': { label: 'WEP · 开放系统认证', auth: '开放系统认证', access: '无', cipher: '不加密或 WEP', shared: false },
    'wep-shared': { label: 'WEP · 共享密钥认证', auth: '共享密钥认证', access: '无', cipher: 'WEP', shared: true },
    'wpa2-psk': { label: 'WPA/WPA2 个人版', auth: '开放系统认证', access: '预共享密钥 PSK', cipher: 'TKIP 或 CCMP（AES）', shared: false },
    'wpa2-ent': { label: 'WPA/WPA2 企业版', auth: '开放系统认证', access: '802.1X', cipher: 'TKIP 或 CCMP（AES）', shared: false },
  };
  const scanName = { active: '主动扫描（携带 SSID）', passive: '被动扫描（不携带 SSID）' };
  register(
    'hcia',
    'hcia-wlan-access',
    3,
    '无线客户端接入与安全',
    'sync',
    'HCIA-Datacom 第 6 章 6.2.3',
    '复述无线客户端扫描、链路认证、关联的过程；对照 WEP、WPA/WPA2 个人版与企业版的认证与加密方式',
    'sequence',
    [
      [
        '无线扫描：主动与被动',
        '无线客户端发现网络时发送 Probe Request：[[主动扫描]]携带指定的 SSID，只有提供该 SSID 的 AP 才回复 Probe Response；[[被动扫描]]的探针不携带 SSID，各 AP 都会响应。',
        [
          ['p', '客户端在接入前需要先发现周围的无线网络。主动扫描直接询问“谁提供这个 SSID”，可以更快找到目标网络。'],
          [
            'table', ['扫描方式', 'Probe Request', 'Probe Response'],
            [
              ['主动扫描（携带 SSID）', '携带 SSID=test', '仅提供 SSID-test 的 AP 回复'],
              ['被动扫描（不携带 SSID）', 'SSID 为空', '各 AP 均回复 Probe Response'],
            ],
          ],
          ['note', '本课按课件把“探针不携带 SSID”的情形称为被动扫描；标准中被动扫描也指监听 Beacon，理解时以课件为准。'],
        ],
      ],
      [
        '链路认证：开放系统与共享密钥',
        '[[开放系统认证]]只做 Authentication Request 与 Authentication Response 两次交互；[[共享密钥认证]]由 AP 在响应中携带挑战短语，客户端加密后回送，验证通过才返回 Success。',
        [
          ['p', '链路认证发生在关联之前。开放系统认证实际上不做身份校验，安全性由后续的接入认证与数据加密提供。'],
          ['code', '开放系统认证：Client → AP  Authentication Request\n            AP → Client  Authentication Response\n共享密钥认证：Request → Response（挑战短语）→ 加密的挑战短语 → Success'],
          ['note', '共享密钥认证要求双方预置相同的 WEP 密钥，安全性较弱，现代网络多使用 WPA/WPA2。'],
        ],
      ],
      [
        '关联与安全策略',
        '认证通过后客户端发起 Association Request，AP 回复 Association Response 完成[[关联]]；Fit AP 环境的关联报文经 CAPWAP 控制隧道交给 AC 处理。',
        [
          ['p', '不同安全策略对应不同的链路认证、接入认证与数据加密方式，如下表所示。'],
          [
            'table', ['安全策略', '链路认证', '接入认证', '数据加密方式'],
            [
              ['WEP', '开放系统认证', '无', '不加密或 WEP'],
              ['WEP', '共享密钥认证', '无', 'WEP'],
              ['WPA/WPA2 个人版', '开放系统认证', '预共享密钥 PSK', 'TKIP / CCMP'],
              ['WPA/WPA2 企业版', '开放系统认证', '802.1X', 'TKIP / CCMP'],
            ],
          ],
          ['note', 'TKIP 是 Temporal Key Integrity Protocol，CCMP 是 Counter Mode with CBC-MAC Protocol。'],
        ],
      ],
    ],
    {
      proto: 'ip',
      meta: { level: '进阶' },
      lifelines: ['无线客户端', 'AP / AC'],
      params: [
        param('scan', '发现方式', [['active', '主动扫描（携带 SSID）'], ['passive', '被动扫描（不携带 SSID）']]),
        param('policy', '安全策略', [['wep-open', 'WEP · 开放系统认证'], ['wep-shared', 'WEP · 共享密钥认证'], ['wpa2-psk', 'WPA/WPA2 个人版（PSK）'], ['wpa2-ent', 'WPA/WPA2 企业版（802.1X）']]),
      ],
      presets: [preset('共享密钥认证', { scan: 'active', policy: 'wep-shared' }), preset('WPA2 企业版', { scan: 'passive', policy: 'wpa2-ent' })],
      expected: {
        'active|wep-open': '主动扫描携带 SSID 得到目标 AP 响应；开放系统认证后完成关联，WEP 策略不加密或使用 WEP。',
        'active|wep-shared': '主动扫描发现 AP；链路认证走共享密钥挑战流程，关联后使用 WEP 加密。',
        'active|wpa2-psk': '主动扫描发现 AP；开放系统认证后关联，使用预共享密钥 PSK 接入与 TKIP / CCMP 加密。',
        'active|wpa2-ent': '主动扫描发现 AP；开放系统认证后关联，使用 802.1X 接入认证与 TKIP / CCMP 加密。',
        'passive|wep-open': '被动扫描的 Probe Request 不携带 SSID，各 AP 均响应；开放系统认证关联后使用 WEP 策略。',
        'passive|wep-shared': '被动扫描发现 AP；共享密钥认证完成挑战后关联，使用 WEP 加密。',
        'passive|wpa2-psk': '被动扫描发现 AP；开放系统认证后关联，使用 PSK 接入与 TKIP / CCMP 加密。',
        'passive|wpa2-ent': '被动扫描发现 AP；开放系统认证后关联，使用 802.1X 接入认证与 TKIP / CCMP 加密。',
      },
      build(p) {
        const d = policies[p.policy];
        const st = (client, net, phase, result) => ({
          接入状态: { 客户端: client, 网络侧: net },
          接入过程: { 发现方式: scanName[p.scan], 链路认证: d.auth, 接入认证: d.access, 数据加密: d.cipher, 当前阶段: phase, 结果: result },
        });
        const steps = [];
        const push = (short, title, explain, state, message) => steps.push(step(short, title, explain, state, null, { message }));
        if (p.scan === 'active') {
          push('Probe Request', '客户端发送 Probe Request（SSID=test）', '客户端在探针中携带目标 SSID，向周围所有 AP 发出探测请求，询问谁提供该无线网络。', st('发送 Probe Request', '接收探测', '扫描', '进行中'), { label: 'Probe Request（SSID=test）' });
          push('Probe Response', '提供该 SSID 的 AP 响应', '只有提供 SSID-test 的 AP 回复 Probe Response，其他 AP 不回应该探针，客户端由此找到目标 AP。', st('收到 Probe Response', '已响应', '扫描', '进行中'), { label: 'Probe Response（提供 SSID-test）', back: true });
        } else {
          push('Probe Request', '客户端发送 Probe Request（SSID 为空）', '客户端探针不携带 SSID，表示希望了解周围所有无线网络。', st('发送 Probe Request', '接收探测', '扫描', '进行中'), { label: 'Probe Request（SSID 为空）' });
          push('Probe Response', '各 AP 回复 Probe Response', '各 AP 收到不带 SSID 的探针后都回复 Probe Response，客户端从响应中了解可用网络。', st('收到多个 Probe Response', '各 AP 已响应', '扫描', '进行中'), { label: 'Probe Response（各 AP 响应）', back: true });
        }
        if (!d.shared) {
          push('认证请求', '客户端发送 Authentication Request', '客户端向目标 AP 发起链路认证，采用开放系统认证。', st('发送 Authentication Request', '接收认证请求', '链路认证', '进行中'), { label: 'Authentication Request' });
          push('认证响应', 'AP 回复开放系统认证响应', '开放系统认证只做请求与响应两次交互，AP 直接回复 Authentication Response。', st('认证通过', '已响应', '链路认证', '进行中'), { label: 'Authentication Response', back: true });
        } else {
          push('认证请求', '客户端发送 Authentication Request', '客户端向 AP 发起共享密钥认证请求。', st('发送 Authentication Request', '接收认证请求', '链路认证', '进行中'), { label: 'Authentication Request' });
          push('挑战短语', 'AP 返回含挑战短语的响应', 'AP 在 Authentication Response 中携带挑战短语，要求客户端用预置的 WEP 密钥加密后回送。', st('收到挑战短语', '发送挑战短语', '链路认证', '进行中'), { label: 'Authentication Response（挑战短语）', back: true });
          push('加密挑战', '客户端回送加密后的挑战短语', '客户端用共享密钥加密挑战短语，发送 Authentication Response 回送。', st('发送加密挑战', '校验挑战', '链路认证', '进行中'), { label: 'Authentication Response（加密挑战）' });
          push('认证成功', 'AP 验证通过返回 Success', 'AP 解密并比对挑战短语，验证通过后回复 Authentication Response（Success），链路认证完成。', st('认证通过', '已响应', '链路认证', '进行中'), { label: 'Authentication Response（Success）', back: true });
        }
        push('关联请求', '客户端发送 Association Request', '链路认证通过后，客户端向 AP 发送 Association Request 请求关联。', st('发送 Association Request', '受理关联', '关联', '进行中'), { label: 'Association Request' });
        push('关联响应', 'AP 回复 Association Response', 'AP 回复 Association Response 完成关联；此时采用 ' + d.label + ' 策略，接入认证为' + d.access + '，数据加密为' + d.cipher + '。', st('已关联', '已关联', '接入完成', '已接入'), { label: 'Association Response', back: true });
        return { steps };
      },
    }
  );
})(NetViz.data);
