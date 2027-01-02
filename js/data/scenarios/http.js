(function ({ register, param, preset, predict, inspector, step }) {
  register(
    'net',
    'http',
    3,
    'HTTP 请求与响应',
    'browser',
    'RFC 9110 · RFC 9112',
    '读懂请求行和响应行；比较 GET 与 HEAD；观察连接复用',
    'sequence',
    [
      [
        '方法决定语义',
        'GET 请求资源的表示。HEAD 用来获取同类响应的首部，服务器不能在 HEAD 的响应中发送正文。',
        [
          [
            'p',
            '请求行由方法、路径和协议版本组成。方法决定这次请求想让服务器做什么，同一个路径用不同方法会得到不同的处理。',
          ],
          [
            'code',
            'GET /hello HTTP/1.1\nHost: example.org\nConnection: keep-alive\n\nHTTP/1.1 200 OK\nContent-Type: text/plain\nContent-Length: 5\nConnection: keep-alive\n\nHello',
          ],
          [
            'table',
            ['方法', '请求什么', '响应里有正文吗', '本例'],
            [
              ['GET', '资源的表示', '有', '返回 5 字节 Hello'],
              ['HEAD', '同类响应的首部', '没有', '状态与首部相同，正文 0 字节'],
            ],
          ],
          [
            'ul',
            [
              'HEAD 的响应首部与 GET 完全一致，包括 Content-Length。',
              'HEAD 的响应必须不带正文，客户端读到首部结束就算完成。',
              '状态码 200 表示成功，404 表示路径没有对应资源。',
            ],
          ],
          ['note', '本例演示明文 HTTP/1.1，默认端口 80。HTTPS 在 HTTP 之下多一层 TLS，首部与语义不变。'],
        ],
      ],
      [
        '连接复用',
        'HTTP/1.1 默认使用持久连接。响应消息的长度必须可以判定，客户端才能在同一连接上继续正确读取后续响应。',
        [
          [
            'p',
            '同一条 TCP 连接可以承载多次请求与响应。要做到这一点，客户端必须知道每条响应在哪里结束，否则后面的响应就会被读错位置。',
          ],
          [
            'table',
            ['本例的组合', '正文', '连接处理'],
            [
              ['GET、200、保持连接', '5 字节', '可复用'],
              ['GET、404、保持连接', '9 字节', '可复用'],
              ['GET、200、请求关闭', '5 字节', '响应后关闭'],
              ['HEAD、任意状态、保持连接', '0 字节', '可复用'],
            ],
          ],
          [
            'ul',
            [
              'Content-Length 直接给出正文长度，客户端据此判断响应在哪里结束。',
              'Connection: close 表示本次交换后关闭连接，下次访问要重新建立。',
              '连接复用省掉了一次握手和一个慢启动过程，同源的后续请求会更快。',
            ],
          ],
          ['note', '除了 Content-Length，响应还可以用分块传输编码来定界；本例只演示前者。'],
        ],
      ],
    ],
    {
      meta: { level: '进阶' },
      proto: 'http',
      lifelines: ['浏览器', 'Web 服务器'],
      params: [
        param('method', '请求方法', ['GET', 'HEAD']),
        param('status', '资源状态', ['200', '404']),
        param('keep', '连接策略', [
          ['yes', '保持连接'],
          ['no', '请求关闭'],
        ]),
      ],
      presets: [preset('资源缺失', { status: '404' }), preset('仅读首部', { method: 'HEAD' })],
      expected: {
        'GET|200|yes': '返回 5 字节正文，可复用连接。',
        'GET|200|no': '返回 5 字节正文，随后关闭。',
        'GET|404|yes': '返回 404 与 9 字节错误正文，可复用。',
        'GET|404|no': '返回 404 与 9 字节错误正文，随后关闭。',
        'HEAD|200|yes': '状态 200，无正文，可复用。',
        'HEAD|200|no': '状态 200，无正文，随后关闭。',
        'HEAD|404|yes': '状态 404，无正文，可复用。',
        'HEAD|404|no': '状态 404，无正文，随后关闭。',
      },
      build(p) {
        const get = p.method === 'GET',
          ok = p.status === '200',
          keep = p.keep === 'yes',
          path = ok ? '/hello' : '/missing',
          data = ok ? 'Hello' : 'Not Found',
          status = ok ? '200 OK' : '404 Not Found',
          conn = keep ? 'keep-alive' : 'close';
        const state = (a, b) => ({ 连接状态: { 浏览器: a, 'Web 服务器': b } });
        const line = p.method + ' ' + path + ' HTTP/1.1';
        return {
          steps: [
            step(
              '建立连接',
              '准备 HTTP/1.1 会话',
              '浏览器已经获得服务器 IP，先建立 TCP 连接。这里演示明文 HTTP，把三次握手合并展示。',
              state('已连接', '已连接'),
              inspector('TCP 连接', [['目标端口', '80', 'HTTP 示例端口']]),
              { message: { label: 'TCP 连接建立', both: true } }
            ),
            step(
              '发送请求',
              '浏览器发送 ' + p.method,
              '请求行包含方法、路径和协议版本。Host 指明目标站点，Connection 表明本次连接策略。',
              state('等待响应', '处理请求'),
              inspector('HTTP 请求', [
                ['请求行', line, '方法、路径、协议'],
                ['Host', 'example.org', '目标主机'],
                ['Connection', conn, '逐跳连接选项'],
              ]),
              { message: { label: line } }
            ),
            step(
              '响应首部',
              '服务器返回 ' + status,
              ok
                ? '服务器找到了资源，返回 200。Content-Length 表明对应 GET 的正文长度。'
                : '此路径没有对应资源，服务器返回 404，并描述本次错误响应。',
              state('读取首部', '发送响应'),
              inspector('HTTP 响应', [
                ['状态行', 'HTTP/1.1 ' + status, '协议版本与状态'],
                ['Content-Type', 'text/plain', '纯文本'],
                ['Content-Length', data.length, '对应 GET 的表示长度'],
                ['Connection', conn, '连接策略'],
              ]),
              { message: { back: true, label: 'HTTP/1.1 ' + status } }
            ),
            step(
              get ? '响应正文' : '无正文',
              get ? '浏览器接收正文' : '响应到此结束',
              get
                ? '正文为 “' + data + '”，共 ' + data.length + ' 字节。首部和正文属于同一条 HTTP 响应。'
                : 'HEAD 响应没有正文，即使 Content-Length 非零也不能继续读正文。',
              state(get ? '已读取正文' : '仅首部', '发送完毕'),
              inspector('HTTP 正文', [
                ['内容', get ? data : '—', '示例纯文本'],
                ['实际字节数', get ? data.length : 0, '不含响应头'],
              ]),
              {
                message: get ? { back: true, label: data } : null,
                predict: predict(
                  '这次响应实际传输了多少字节的正文？',
                  ['0', String(data.length)],
                  get ? 1 : 0,
                  get ? 'GET 返回本例表示的内容。' : 'HEAD 没有正文。'
                ),
              }
            ),
            step(
              '连接处理',
              keep ? '保留连接' : '关闭连接',
              keep
                ? '本次交换结束，下一个同源请求可以复用这条连接。'
                : '本例明确要求 close。服务器发送完响应后关闭连接，下次访问需要重新建立。',
              state(keep ? '可复用' : '已断开', keep ? '等待请求' : '已关闭'),
              null,
              { message: keep ? null : { label: 'TCP 关闭', both: true } }
            ),
          ],
        };
      },
    }
  );
})(NetViz.data);
