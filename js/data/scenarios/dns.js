(function ({ register, cable, param, preset, predict, node, link, packet, inspector, step }) {
  register(
    'dns',
    3,
    'DNS 域名解析',
    'globe',
    'RFC 1034 · RFC 1035',
    '比较递归与迭代；观察缓存如何减少查询',
    'topology',
    [
      [
        '替谁查询',
        '客户端通常把问题递交给递归解析器。解析器代为查找最终答案。迭代查询时，服务器可以返回下一组应该询问的名称服务器。',
      ],
      ['缓存时间', '[[DNS]] 的资源记录有自己的 TTL，单位是秒。递归解析器通常能复用未过期的答案，减少重复查询。'],
    ],
    {
      proto: 'dns',
      params: [
        param('cache', '解析器缓存', [
          ['miss', '未命中'],
          ['hit', '有效记录'],
        ]),
        cable('权威服务器链路'),
      ],
      presets: [preset('权威不可达', { link: 'off' }), preset('复用缓存', { cache: 'hit', link: 'off' })],
      expected: {
        'hit|on': '命中缓存，只有客户端与解析器往返。',
        'hit|off': '缓存有效，无需访问权威服务器。',
        'miss|on': '执行三次上游查询，返回 192.0.2.80。',
        'miss|off': '无备用服务器，解析器返回 SERVFAIL。',
      },
      build(p) {
        const hit = p.cache === 'hit',
          ok = hit || p.link === 'on',
          ip = '192.0.2.80',
          name = 'www.example.org';
        const nodes = [
          node('c', 'pc', '客户端', 0.105, 0.42),
          node('d', 'router', '递归解析器', 0.395, 0.42),
          node('r', 'server', '根服务器', 0.73, 0.126),
          node('t', 'server', '.org 服务器', 0.894, 0.44),
          node('a', 'server', '权威服务器', 0.73, 0.77),
        ];
        const links = [link('c', 'd'), link('d', 'r'), link('d', 't'), link('d', 'a', p.link === 'off')];
        const state = (s, c = hit) => ({ 解析过程: { 查询名称: name, 当前结果: s, 缓存: c ? ip : '未命中' } });
        const msg = (rd, qr, value, code = 0) =>
          inspector('DNS · A 记录', [
            ['QNAME', name, '域名'],
            ['QTYPE', 'A', 'IPv4 地址'],
            ['RD', rd, '请求递归'],
            ['QR', qr, '0 查询，1 响应'],
            ['RCODE', code, '2 表示服务器失败'],
            ['内容', value, '本次查询或回复'],
          ]);
        const steps = [
          step(
            '递归请求',
            '客户端请求解析',
            '浏览器需要 ' + name + ' 的 IPv4 地址。本地未命中，客户端向递归解析器查询。',
            state('检查缓存'),
            msg(1, 0, 'A ?'),
            { packets: [packet('c-d', '查询 A', 'dns')] }
          ),
        ];
        if (!hit)
          ['根服务器', '.org 服务器', '权威服务器'].forEach((server, i) => {
            const broken = i === 2 && !ok;
            const result = ['转介至 .org', '转介至 example.org', ok ? ip : '等待超时'][i];
            const reason = [
              '根服务器给出 .org 的名称服务器列表，不直接返回目标 IP。',
              '.org 服务器把解析器引向 example.org 的权威服务器。',
              ok
                ? '权威服务器返回 A 记录，解析器按资源记录的 TTL 缓存地址。'
                : '查询无法到达权威服务器，本例没有可用的备用权威服务器。',
            ][i];
            steps.push(
              step(
                ['根查询', '顶级域', '权威查询'][i],
                '询问' + server,
                reason,
                state(result, ok && i === 2),
                broken ? null : msg(0, 1, result),
                {
                  packets: broken
                    ? []
                    : [
                        { ...packet(links[i + 1].id, '查询', 'dns', false, 0, 1150), inspector: msg(0, 0, 'A ?') },
                        {
                          ...packet(links[i + 1].id, i === 2 ? 'A 记录' : '转介', 'dns', true, 1300, 1150),
                          inspector: msg(0, 1, result),
                        },
                      ],
                  note: '示意查询路径，省略获取名称服务器地址与重试的过程。报文面板可切换查询和回复。',
                }
              )
            );
          });
        const reason = hit
          ? '缓存仍有效，解析器不必联系任何上游服务器。'
          : ok
            ? '递归解析器把最终 A 记录交还客户端。'
            : '解析器找不到可用答案，返回 SERVFAIL。它不代表域名不存在。';
        steps.push(
          step(
            '返回结果',
            ok ? '解析成功' : '解析失败',
            reason,
            state(ok ? '返回地址' : 'SERVFAIL', ok),
            msg(1, 1, ok ? ip : 'SERVFAIL', ok ? 0 : 2),
            {
              predict: predict('客户端能得到 IP 地址吗？', ['可以', '不能'], ok ? 0 : 1, reason),
              packets: [packet('c-d', ok ? 'A 记录' : '失败', 'dns', true)],
            }
          )
        );
        return { topology: { nodes, links }, steps };
      },
    }
  );
})(NetViz.data);
