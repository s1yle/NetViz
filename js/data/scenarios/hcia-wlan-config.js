(function ({ register, param, preset, inspector, step }) {
  const cards = [
    ['AP 组 group1', ['拥有相同配置的 AP 加入同一 AP 组', '引用域管理模板与 VAP 模板', '本例离线添加一台 AP：ap1'], 1],
    ['域管理模板 domain1', ['设置国家码（本例 country-code cn）', '由 AP 组引用，统一射频法规域'], 2],
    ['SSID 模板 ssid1', ['SSID 名称配置为 wlan1', '对外广播的无线网络名称'], 3],
    ['安全模板 security1', ['安全策略 WPA-WPA2 + PSK + AES', '密码 Huawei@123'], 4],
    ['VAP 模板 vap1', ['转发模式 tunnel（隧道转发）', '业务 VLAN 100', '引用 ssid1 与 security1'], 5],
    ['参数规划与验证', ['管理 VLAN 10，业务 VLAN 100', 'AC 作为 DHCP 服务器为 AP 与 STA 分配地址', 'display ap all / display vap ssid wlan1'], 6],
  ];
  const cli = [
    {
      id: 'wlan-dhcp',
      title: '配置 DHCP 与 AC 源接口',
      brief: 'AC 作为 DHCP 服务器：在系统视图开启 DHCP，创建 Vlanif 10（10.0.10.1/24）与 Vlanif 100（10.0.100.1/24）并启用接口地址池，为 AP 与 STA 分配地址；最后设置 CAPWAP 源接口为 Vlanif 10。',
      device: 'AC · 用户视图 → 系统视图 → 接口视图',
      views: { user: '<{host}>', system: '[{host}]', vlanif: '[{host}-Vlanif{arg}]' },
      initial: { hostname: 'AC', dhcp: false, vlans: {}, capwapSource: '' },
      commands: [
        {
          id: 'dhcp-enable',
          view: 'system',
          words: ['dhcp', 'enable'],
          run: (cfg) => {
            cfg.dhcp = true;
            return ['Info: The operation may take a few seconds. Please wait for a moment.done.'];
          },
        },
        {
          id: 'interface',
          view: 'system',
          words: ['interface'],
          args: [{ name: 'ifname', type: 'text', pattern: '^Vlanif\\d+$', hint: '形如 Vlanif10（也可写 interface vlanif 10）' }],
          to: (cfg, a) => 'vlanif:' + a.ifname.replace('Vlanif', ''),
          run: (cfg, a) => {
            cfg.vlans[a.ifname] = cfg.vlans[a.ifname] || {};
            return [];
          },
        },
        {
          id: 'ip-address',
          view: 'vlanif',
          words: ['ip', 'address'],
          args: [
            { name: 'addr', type: 'text', pattern: '^(\\d{1,3}\\.){3}\\d{1,3}$', hint: 'IPv4 地址，如 10.0.10.1' },
            { name: 'mask', type: 'text', pattern: '^([0-9]{1,2}|(\\d{1,3}\\.){3}\\d{1,3})$', hint: '掩码长度如 24，或点分掩码' },
          ],
          run: (cfg, a, ctx) => {
            const name = 'Vlanif' + String(ctx.view).split(':')[1];
            cfg.vlans[name] = Object.assign(cfg.vlans[name] || {}, { ip: a.addr + '/' + a.mask });
            return [];
          },
        },
        {
          id: 'dhcp-select',
          view: 'vlanif',
          words: ['dhcp', 'select', 'interface'],
          run: (cfg, a, ctx) => {
            const name = 'Vlanif' + String(ctx.view).split(':')[1];
            cfg.vlans[name] = Object.assign(cfg.vlans[name] || {}, { pool: true });
            return [];
          },
        },
        {
          id: 'gateway-list',
          view: 'vlanif',
          words: ['gateway-list'],
          args: [{ name: 'gw', type: 'text', pattern: '^(\\d{1,3}\\.){3}\\d{1,3}$', hint: '网关 IPv4 地址' }],
          run: (cfg, a, ctx) => {
            const name = 'Vlanif' + String(ctx.view).split(':')[1];
            cfg.vlans[name] = Object.assign(cfg.vlans[name] || {}, { gateway: a.gw });
            return [];
          },
        },
        {
          id: 'capwap-source',
          view: 'system',
          words: ['capwap', 'source', 'interface'],
          args: [{ name: 'ifname', type: 'text', pattern: '^Vlanif\\d+$', hint: '形如 Vlanif10' }],
          run: (cfg, a) => {
            cfg.capwapSource = a.ifname;
            return ['Info: This operation may take a few seconds. Please wait for a moment.done.'];
          },
        },
        {
          id: 'display-brief',
          view: '*',
          words: ['display', 'ip', 'interface', 'brief'],
          run: (cfg) =>
            Object.keys(cfg.vlans).map((k) => k + '  up  up  ' + ((cfg.vlans[k] && cfg.vlans[k].ip) || '-')),
        },
      ],
      checks: [
        { id: 'dhcp', label: '已开启 DHCP（dhcp enable）', test: (cfg) => cfg.dhcp === true },
        { id: 'v10ip', label: 'Vlanif 10 地址为 10.0.10.1/24', test: (cfg) => !!cfg.vlans.Vlanif10 && cfg.vlans.Vlanif10.ip === '10.0.10.1/24' },
        { id: 'v10pool', label: 'Vlanif 10 已启用接口地址池并配置网关 10.0.10.1', test: (cfg) => !!cfg.vlans.Vlanif10 && cfg.vlans.Vlanif10.pool === true && cfg.vlans.Vlanif10.gateway === '10.0.10.1' },
        { id: 'v100ip', label: 'Vlanif 100 地址为 10.0.100.1/24 并启用接口地址池', test: (cfg) => !!cfg.vlans.Vlanif100 && cfg.vlans.Vlanif100.ip === '10.0.100.1/24' && cfg.vlans.Vlanif100.pool === true },
        { id: 'capwap', label: 'CAPWAP 源接口为 Vlanif 10', test: (cfg) => cfg.capwapSource === 'Vlanif10' },
      ],
      solution: ['system-view', 'dhcp enable', 'interface Vlanif10', 'ip address 10.0.10.1 24', 'dhcp select interface', 'gateway-list 10.0.10.1', 'quit', 'interface Vlanif100', 'ip address 10.0.100.1 24', 'dhcp select interface', 'quit', 'capwap source interface Vlanif10'],
      wrong: ['system-view', 'dhcp enable', 'interface Vlanif10', 'ip address 10.0.10.1 24', 'quit'],
    },
    {
      id: 'wlan-ap-online',
      title: '配置 AP 组、域管理模板并离线添加 AP',
      brief: '进入 WLAN 视图：创建 AP 组 group1 与域管理模板 domain1，国家码设为 cn 并在 AP 组中引用 domain1；把 AP 认证方式设为 mac-auth（MAC 认证），离线添加 AP：ap-id 1、ap-mac 00e0-fc63-7f00，命名为 ap1 并加入 group1；最后 display ap all 查看 AP 状态。',
      device: 'AC · 用户视图 → 系统视图 → WLAN 视图',
      views: {
        user: '<{host}>',
        system: '[{host}]',
        wlan: '[{host}-wlan-view]',
        apgroup: '[{host}-wlan-ap-group-{arg}]',
        dom: '[{host}-wlan-regulate-domain-{arg}]',
        ap: '[{host}-wlan-ap-{arg}]',
      },
      initial: { hostname: 'AC', apGroup: '', domain: { name: '', country: '' }, apGroupDomain: '', authMode: '', aps: {}, viewedAp: false },
      commands: [
        { id: 'wlan', view: 'system', words: ['wlan'], to: 'wlan', run: () => [] },
        {
          id: 'ap-group',
          view: 'wlan',
          words: ['ap-group', 'name'],
          args: [{ name: 'name', type: 'text', pattern: '^[A-Za-z][A-Za-z0-9_-]{0,15}$', hint: 'AP 组名，如 group1' }],
          to: (cfg, a) => 'apgroup:' + a.name,
          run: (cfg, a) => {
            cfg.apGroup = a.name;
            return ['Info: This operation may take a few seconds. Please wait for a moment.done.'];
          },
        },
        {
          id: 'domain-profile',
          view: 'wlan',
          words: ['regulatory-domain-profile', 'name'],
          args: [{ name: 'name', type: 'text', pattern: '^[A-Za-z][A-Za-z0-9_-]{0,15}$', hint: '域管理模板名，如 domain1' }],
          to: (cfg, a) => 'dom:' + a.name,
          run: (cfg, a) => {
            cfg.domain = { name: a.name, country: cfg.domain && cfg.domain.country ? cfg.domain.country : '' };
            return [];
          },
        },
        {
          id: 'country-code',
          view: 'dom',
          words: ['country-code'],
          args: [{ name: 'code', type: 'choice', candidates: ['cn', 'us', 'jp'] }],
          run: (cfg, a) => {
            cfg.domain.country = a.code;
            return ['Info: The current country code is same with the input country code.'];
          },
        },
        {
          id: 'domain-ref',
          view: 'apgroup',
          words: ['regulatory-domain-profile'],
          args: [{ name: 'name', type: 'text', pattern: '^[A-Za-z][A-Za-z0-9_-]{0,15}$', hint: '域管理模板名，如 domain1' }],
          run: (cfg, a) => {
            cfg.apGroupDomain = a.name;
            return ['Warning: Modifying the country code will clear channel, power and antenna gain configurations of the radio and reset the AP. Continue?[Y/N]:y'];
          },
        },
        {
          id: 'auth-mode',
          view: 'wlan',
          words: ['ap', 'auth-mode'],
          args: [{ name: 'mode', type: 'choice', candidates: ['mac-auth', 'sn-auth'] }],
          run: (cfg, a) => {
            cfg.authMode = a.mode;
            return [];
          },
        },
        {
          id: 'ap-id',
          view: 'wlan',
          words: ['ap-id'],
          args: [
            { name: 'id', type: 'text', pattern: '^[0-9]{1,4}$', hint: 'AP ID，如 1' },
            { name: 'kw', type: 'choice', candidates: ['ap-mac'] },
            { name: 'mac', type: 'text', pattern: '^[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}$', hint: '形如 00e0-fc63-7f00' },
          ],
          to: (cfg, a) => 'ap:' + a.id,
          run: (cfg, a) => {
            cfg.aps[a.id] = { id: a.id, mac: a.mac.toLowerCase(), name: '', group: '' };
            return [];
          },
        },
        {
          id: 'ap-name',
          view: 'ap',
          words: ['ap-name'],
          args: [{ name: 'name', type: 'text', pattern: '^[A-Za-z][A-Za-z0-9_-]{0,15}$', hint: 'AP 名称，如 ap1' }],
          run: (cfg, a, ctx) => {
            const id = String(ctx.view).split(':')[1];
            cfg.aps[id].name = a.name;
            return ['Warning: This operation may cause AP reset. Continue? [Y/N]: y'];
          },
        },
        {
          id: 'ap-group-set',
          view: 'ap',
          words: ['ap-group'],
          args: [{ name: 'name', type: 'text', pattern: '^[A-Za-z][A-Za-z0-9_-]{0,15}$', hint: 'AP 组名，如 group1' }],
          run: (cfg, a, ctx) => {
            const id = String(ctx.view).split(':')[1];
            cfg.aps[id].group = a.name;
            return ['Info: This operation may take a few seconds. Please wait for a moment.. done.'];
          },
        },
        {
          id: 'display-ap',
          view: '*',
          words: ['display', 'ap', 'all'],
          run: (cfg) => {
            cfg.viewedAp = true;
            const list = Object.keys(cfg.aps).map((k) => cfg.aps[k]);
            return [
              'Total AP information:',
              'ID   MAC              Name   Group    IP            State STA',
              ...list.map((v) => v.id + '    ' + v.mac + '  ' + (v.name || '-') + '     ' + (v.group || '-') + '     10.0.10.254   ' + (v.name && v.group ? 'nor' : 'fault') + '   0'),
              'Total: ' + list.length,
            ];
          },
        },
      ],
      checks: [
        { id: 'group', label: '已创建 AP 组 group1', test: (cfg) => cfg.apGroup === 'group1' },
        { id: 'domain', label: '域管理模板 domain1 的国家码为 cn', test: (cfg) => !!cfg.domain && cfg.domain.name === 'domain1' && cfg.domain.country === 'cn' },
        { id: 'ref', label: 'AP 组已引用域管理模板 domain1', test: (cfg) => cfg.apGroupDomain === 'domain1' },
        { id: 'auth', label: 'AP 认证方式为 mac-auth', test: (cfg) => cfg.authMode === 'mac-auth' },
        { id: 'ap', label: '已离线添加 AP：ID 1，MAC 00e0-fc63-7f00，名称 ap1，组 group1', test: (cfg) => { const v = cfg.aps && cfg.aps['1']; return !!v && v.mac === '00e0-fc63-7f00' && v.name === 'ap1' && v.group === 'group1'; } },
        { id: 'view', label: '已执行 display ap all 查看 AP 状态', test: (cfg) => cfg.viewedAp === true },
      ],
      solution: ['system-view', 'wlan', 'ap-group name group1', 'quit', 'regulatory-domain-profile name domain1', 'country-code cn', 'quit', 'ap-group name group1', 'regulatory-domain-profile domain1', 'quit', 'ap auth-mode mac-auth', 'ap-id 1 ap-mac 00e0-fc63-7f00', 'ap-name ap1', 'ap-group group1', 'display ap all'],
      wrong: ['system-view', 'wlan', 'ap-group name group1', 'regulatory-domain-profile name domain1', 'quit', 'ap auth-mode sn-auth', 'display ap all'],
    },
    {
      id: 'wlan-vap',
      title: '配置 SSID、安全与 VAP 模板并应用',
      brief: '在 WLAN 视图创建 SSID 模板 ssid1（SSID 为 wlan1）与安全模板 security1（security wpa-wpa2 psk pass-phrase Huawei@123 aes）；创建 VAP 模板 vap1：forward-mode tunnel、service-vlan vlan-id 100，并引用 ssid1 与 security1；在 AP 组 group1 中把 vap1 应用到 wlan 1 的 radio 0 与 radio 1，最后 display vap ssid wlan1 查看 VAP。',
      device: 'AC · 用户视图 → 系统视图 → WLAN 视图',
      views: {
        user: '<{host}>',
        system: '[{host}]',
        wlan: '[{host}-wlan-view]',
        apgroup: '[{host}-wlan-ap-group-{arg}]',
        ssid: '[{host}-wlan-ssid-prof-{arg}]',
        sec: '[{host}-wlan-sec-prof-{arg}]',
        vap: '[{host}-wlan-vap-prof-{arg}]',
      },
      initial: { hostname: 'AC', ssid: {}, sec: {}, vap: {}, applied: {}, viewedVap: false },
      commands: [
        { id: 'wlan', view: 'system', words: ['wlan'], to: 'wlan', run: () => [] },
        {
          id: 'ssid-profile',
          view: 'wlan',
          words: ['ssid-profile', 'name'],
          args: [{ name: 'name', type: 'text', pattern: '^[A-Za-z][A-Za-z0-9_-]{0,15}$', hint: 'SSID 模板名，如 ssid1' }],
          to: (cfg, a) => 'ssid:' + a.name,
          run: (cfg, a) => {
            cfg.ssid[a.name] = cfg.ssid[a.name] || {};
            return [];
          },
        },
        {
          id: 'ssid-name',
          view: 'ssid',
          words: ['ssid'],
          args: [{ name: 'name', type: 'text', pattern: '^[A-Za-z0-9_-]{1,32}$', hint: 'SSID 名称，如 wlan1' }],
          run: (cfg, a, ctx) => {
            const name = String(ctx.view).split(':')[1];
            cfg.ssid[name].ssid = a.name;
            return ['Info: This operation may take a few seconds, please wait.done.'];
          },
        },
        {
          id: 'security-profile',
          view: 'wlan',
          words: ['security-profile', 'name'],
          args: [{ name: 'name', type: 'text', pattern: '^[A-Za-z][A-Za-z0-9_-]{0,15}$', hint: '安全模板名，如 security1' }],
          to: (cfg, a) => 'sec:' + a.name,
          run: (cfg, a) => {
            cfg.sec[a.name] = cfg.sec[a.name] || {};
            return [];
          },
        },
        {
          id: 'security-policy',
          view: 'sec',
          words: ['security'],
          args: [
            { name: 'wpa', type: 'choice', candidates: ['wpa-wpa2', 'wpa2'] },
            { name: 'auth', type: 'choice', candidates: ['psk'] },
            { name: 'kw', type: 'choice', candidates: ['pass-phrase'] },
            { name: 'pass', type: 'text', pattern: '^\\S{8,}$', hint: '密码至少 8 位，如 Huawei@123' },
            { name: 'cipher', type: 'choice', candidates: ['aes', 'tkip'] },
          ],
          run: (cfg, a, ctx) => {
            const name = String(ctx.view).split(':')[1];
            cfg.sec[name] = { policy: 'WPA-WPA2+PSK', cipher: a.cipher === 'aes' ? 'AES' : 'TKIP', password: a.pass };
            return [];
          },
        },
        {
          id: 'vap-profile',
          view: 'wlan',
          words: ['vap-profile', 'name'],
          args: [{ name: 'name', type: 'text', pattern: '^[A-Za-z][A-Za-z0-9_-]{0,15}$', hint: 'VAP 模板名，如 vap1' }],
          to: (cfg, a) => 'vap:' + a.name,
          run: (cfg, a) => {
            cfg.vap[a.name] = cfg.vap[a.name] || {};
            return [];
          },
        },
        {
          id: 'forward-mode',
          view: 'vap',
          words: ['forward-mode'],
          args: [{ name: 'mode', type: 'choice', candidates: ['tunnel', 'direct'] }],
          run: (cfg, a, ctx) => {
            cfg.vap[String(ctx.view).split(':')[1]].forward = a.mode;
            return [];
          },
        },
        {
          id: 'service-vlan',
          view: 'vap',
          words: ['service-vlan', 'vlan-id'],
          args: [{ name: 'id', type: 'text', pattern: '^[0-9]{1,4}$', hint: '业务 VLAN ID，如 100' }],
          run: (cfg, a, ctx) => {
            cfg.vap[String(ctx.view).split(':')[1]].vlan = a.id;
            return ['Info: This operation may take a few seconds, please wait.done.'];
          },
        },
        {
          id: 'vap-ssid',
          view: 'vap',
          words: ['ssid-profile'],
          args: [{ name: 'name', type: 'text', pattern: '^[A-Za-z][A-Za-z0-9_-]{0,15}$', hint: 'SSID 模板名，如 ssid1' }],
          run: (cfg, a, ctx) => {
            cfg.vap[String(ctx.view).split(':')[1]].ssid = a.name;
            return ['Info: This operation may take a few seconds, please wait.done.'];
          },
        },
        {
          id: 'vap-sec',
          view: 'vap',
          words: ['security-profile'],
          args: [{ name: 'name', type: 'text', pattern: '^[A-Za-z][A-Za-z0-9_-]{0,15}$', hint: '安全模板名，如 security1' }],
          run: (cfg, a, ctx) => {
            cfg.vap[String(ctx.view).split(':')[1]].security = a.name;
            return ['Info: This operation may take a few seconds, please wait.done.'];
          },
        },
        {
          id: 'ap-group-name',
          view: 'wlan',
          words: ['ap-group', 'name'],
          args: [{ name: 'name', type: 'text', pattern: '^[A-Za-z][A-Za-z0-9_-]{0,15}$', hint: 'AP 组名，如 group1' }],
          to: (cfg, a) => 'apgroup:' + a.name,
          run: () => [],
        },
        {
          id: 'vap-apply',
          view: 'apgroup',
          words: ['vap-profile'],
          args: [
            { name: 'name', type: 'text', pattern: '^[A-Za-z][A-Za-z0-9_-]{0,15}$', hint: 'VAP 模板名，如 vap1' },
            { name: 'kw', type: 'choice', candidates: ['wlan'] },
            { name: 'wlan', type: 'text', pattern: '^[0-9]{1,2}$', hint: 'WLAN ID，如 1' },
            { name: 'kw2', type: 'choice', candidates: ['radio'] },
            { name: 'radio', type: 'text', pattern: '^[0-9]{1,2}$', hint: '射频号，如 0 或 1' },
          ],
          run: (cfg, a) => {
            cfg.applied[a.wlan + '|' + a.radio] = a.name;
            return ['Info: This operation may take a few seconds, please wait...done.'];
          },
        },
        {
          id: 'display-vap',
          view: '*',
          words: ['display', 'vap', 'ssid'],
          args: [{ name: 'ssid', type: 'text', pattern: '^[A-Za-z0-9_-]{1,32}$', hint: 'SSID 名称，如 wlan1' }],
          run: (cfg, a) => {
            cfg.viewedVap = true;
            const vap = cfg.vap.vap1 || {};
            const ssid = cfg.ssid[vap.ssid || ''] || {};
            return [
              'AP ID AP name  RfID WID BSSID          Status Auth type      STA SSID',
              '1     ap1      0    1   00E0-FC63-7F00 ON     WPA/WPA2-PSK   0   ' + (ssid.ssid || a.ssid),
              '1     ap1      1    1   00E0-FC63-7F10 ON     WPA/WPA2-PSK   0   ' + (ssid.ssid || a.ssid),
            ];
          },
        },
      ],
      checks: [
        { id: 'ssid', label: 'SSID 模板 ssid1 的 SSID 为 wlan1', test: (cfg) => !!cfg.ssid.ssid1 && cfg.ssid.ssid1.ssid === 'wlan1' },
        { id: 'sec', label: '安全模板 security1：WPA-WPA2+PSK、AES、密码 Huawei@123', test: (cfg) => !!cfg.sec.security1 && cfg.sec.security1.policy === 'WPA-WPA2+PSK' && cfg.sec.security1.cipher === 'AES' && cfg.sec.security1.password === 'Huawei@123' },
        { id: 'vap', label: 'VAP 模板 vap1：隧道转发、业务 VLAN 100，引用 ssid1 与 security1', test: (cfg) => !!cfg.vap.vap1 && cfg.vap.vap1.forward === 'tunnel' && cfg.vap.vap1.vlan === '100' && cfg.vap.vap1.ssid === 'ssid1' && cfg.vap.vap1.security === 'security1' },
        { id: 'apply', label: '已在 AP 组 group1 把 vap1 应用到 wlan 1 的 radio 0 与 radio 1', test: (cfg) => cfg.applied['1|0'] === 'vap1' && cfg.applied['1|1'] === 'vap1' },
        { id: 'view', label: '已执行 display vap ssid wlan1 查看 VAP', test: (cfg) => cfg.viewedVap === true },
      ],
      solution: ['system-view', 'wlan', 'ssid-profile name ssid1', 'ssid wlan1', 'quit', 'security-profile name security1', 'security wpa-wpa2 psk pass-phrase Huawei@123 aes', 'quit', 'vap-profile name vap1', 'forward-mode tunnel', 'service-vlan vlan-id 100', 'ssid-profile ssid1', 'security-profile security1', 'quit', 'ap-group name group1', 'vap-profile vap1 wlan 1 radio 0', 'vap-profile vap1 wlan 1 radio 1', 'display vap ssid wlan1'],
      wrong: ['system-view', 'wlan', 'vap-profile name vap1', 'forward-mode direct', 'service-vlan vlan-id 200', 'ssid-profile ssid1', 'security-profile security1'],
    },
  ];
  register(
    'hcia',
    'hcia-wlan-config',
    3,
    'WLAN 基本配置',
    'keyboard',
    'HCIA-Datacom 第 6 章 6.3',
    '说出 AP 组、域管理模板、SSID / 安全 / VAP 模板的引用关系；在受限命令行中完成 DHCP、AP 上线与 WLAN 业务配置',
    'structure',
    [
      [
        'WLAN 模板体系',
        '华为 AC 用[[AP 组]]集中管理 AP 配置：AP 组引用[[域管理模板]]与[[VAP 模板]]，VAP 模板再引用 [[SSID 模板]]与[[安全模板]]，共同描述一个无线业务。',
        [
          ['p', '拥有相同配置的 AP 加入同一个 AP 组，可以大幅简化配置。本例只展示一台 AP 的离线添加过程。'],
          [
            'table', ['模板 / 对象', '作用', '本例取值'],
            [
              ['AP 组', '汇总 AP 并引用域管理与 VAP 模板', 'group1'],
              ['域管理模板', '设置国家码等射频法规域参数', 'domain1（country-code cn）'],
              ['SSID 模板', '定义无线网络名称', 'ssid1 → wlan1'],
              ['安全模板', '定义认证与加密方式', 'security1 → WPA-WPA2+PSK+AES'],
              ['VAP 模板', '定义转发模式与业务 VLAN 并引用两者', 'vap1 → tunnel / VLAN 100'],
            ],
          ],
          ['figure', 'cards', -1, 'WLAN 模板引用与参数规划'],
        ],
      ],
      [
        'WLAN 参数规划',
        '本例管理 VLAN 为 VLAN 10、业务 VLAN 为 VLAN 100；AC 作为 DHCP 服务器为 AP 与 STA 分配地址，AP 地址池 10.0.10.2–10.0.10.254，STA 地址池 10.0.100.2–10.0.100.254。',
        [
          ['p', 'AC 的源接口为 Vlanif 10（10.0.10.1/24），STA 业务网关为 Vlanif 100（10.0.100.1/24）。'],
          [
            'table', ['参数', '取值'],
            [
              ['AP 管理 VLAN', 'VLAN 10'],
              ['STA 业务 VLAN', 'VLAN 100'],
              ['DHCP 服务器', 'AC（为 AP 和 STA 分配 IP 地址）'],
              ['AP 地址池 / STA 地址池', '10.0.10.2–254 / 10.0.100.2–254'],
              ['AC 源接口 / STA 业务网关', 'Vlanif 10 10.0.10.1/24 / Vlanif 100 10.0.100.1/24'],
              ['AP 名称', 'ap1'],
            ],
          ],
          ['note', '业务 VLAN 必须已创建并在交换机与 AC 上放行，VAP 引用的 SSID 模板与安全模板必须正确，否则 STA 无法连接。'],
        ],
      ],
      [
        '配置思路与验证',
        '配置分三步：① 实现 AC 与 AP 网络互通并配置 DHCP；② 配置 AP 上线（AP 组、域管理模板、源接口、离线添加 AP）；③ 配置 WLAN 业务模板并在 AP 组中应用，最后查看验证。',
        [
          ['p', '在用户视图执行 display ap all 查看 AP 状态为 nor，执行 display vap ssid wlan1 查看 VAP 状态为 ON；还可查看 SSID 模板、安全模板与 VAP 模板的详细信息。'],
          ['code', '[AC] display ap all\n[AC] display vap ssid wlan1\n[AC] display ssid name ssid1\n[AC] display security-profile name security1\n[AC] display vap-profile name vap1'],
          ['note', '完整配置命令可在「交互实践 → 命令行」的三个任务中分步练习。'],
        ],
      ],
    ],
    {
      meta: { level: '挑战' },
      layout: {
        kind: 'cards',
        title: 'WLAN 基本配置',
        subtitle: '模板引用关系、参数规划与配置验证',
        cols: 3,
        cards: cards.map(([title, lines, at]) => ({ title, lines, at: at - 1 })),
      },
      params: [
        param('vlan', '业务 VLAN', [['100', 'VLAN 100（已创建并放行）'], ['200', 'VLAN 200（未创建）']]),
        param('ref', 'VAP 模板引用', [['ok', '已引用 ssid1 与 security1'], ['miss', '未引用 SSID 模板']]),
      ],
      presets: [preset('VLAN 未创建', { vlan: '200', ref: 'ok' }), preset('缺少 SSID 引用', { vlan: '100', ref: 'miss' })],
      expected: {
        '100|ok': 'AP 上线状态 normal，VAP 状态 ON，SSID wlan1 广播，STA 可以搜索并连接无线网络。',
        '100|miss': 'VAP 未引用 SSID 模板，无线业务无法正常广播 SSID wlan1，STA 搜索不到网络。',
        '200|ok': '业务 VLAN 200 未创建，STA 关联后业务流量无法转发与获取地址，连接失败。',
        '200|miss': '业务 VLAN 未创建且 VAP 未引用 SSID 模板，无线网络不可用。',
      },
      build(p) {
        const vlanOk = p.vlan === '100';
        const refOk = p.ref === 'ok';
        const result = vlanOk && refOk ? '可连接' : !refOk && vlanOk ? '不可连接（缺少 SSID 引用）' : !vlanOk && refOk ? '不可连接（业务 VLAN 未创建）' : '不可连接（VLAN 与 SSID 均异常）';
        const steps = cards.map(([title, lines], i) =>
          step(
            ['AP 组', '域管理模板', 'SSID 模板', '安全模板', 'VAP 模板', '参数与验证'][i],
            title,
            lines.join('；') + '。',
            {
              'WLAN 配置': {
                当前配置项: title,
                'AP 组': 'group1',
                'VAP 模板': 'vap1',
                '业务 VLAN': 'VLAN ' + p.vlan + (vlanOk ? '（已创建）' : '（未创建）'),
                结果: i === cards.length - 1 ? result : '配置中',
              },
            },
            i === 0 ? inspector('WLAN 配置', [['AP 组', 'group1'], ['域管理模板', 'domain1'], ['国家码', 'cn'], ['SSID', 'wlan1']]) : null,
            { layer: i, highlight: [] }
          )
        );
        return {
          layout: {
            kind: 'cards',
            title: 'WLAN 基本配置',
            subtitle: '业务 VLAN ' + p.vlan + (vlanOk ? '（已创建）' : '（未创建）') + ' · VAP 引用' + (refOk ? '完整' : '缺失 SSID'),
            cols: 3,
            cards: cards.map(([title, lines, at]) => ({ title, lines, at: at - 1 })),
          },
          steps,
        };
      },
      cli,
    }
  );
})(NetViz.data);
