// @ts-check
(function (N) {
  const { esc } = N;
  const stack = (l, k) => {
    const fields = ['Hello', 'TCP 首部', 'IPv4 首部', '以太网', '1010 0110 0100 0110'];
    let inner = '';
    for (let j = 0; j <= k; j++) {
      inner =
        '<div class="wrapper level' +
        j +
        (j === k ? ' current' : '') +
        '"><button data-inspect="layer' +
        j +
        '">' +
        fields[j] +
        '</button>' +
        inner +
        (j === 3 ? '<span>FCS</span>' : '') +
        '</div>';
    }
    return `<div class="stack"><div class="layer-list">${l.layers.map((name, i) => `<button data-inspect="layer${i}" class="${i === k ? 'current' : ''}">${esc(name)}</button>`).join('')}</div><div class="nested">${inner}</div></div>`;
  };
  function compare(l, k) {
    return `<div class="compare"><div class="fields">${['源端口', '目的端口', '长度', '校验和'].map((f) => '<span>' + f + '</span>').join('')}</div>
      <table><thead><tr><th>特性</th><th>UDP</th><th>TCP</th></tr></thead>
      <tbody>${l.rows.map((row, i) => '<tr class="' + (i === k ? 'current' : '') + '">' + row.map((c) => '<td>' + esc(c) + '</td>').join('') + '</tr>').join('')}</tbody></table></div>`;
  }
  const clamp01 = (v) => Math.max(0, Math.min(1, v));
  const ease = (t) => t * t * (3 - 2 * t);
  const ramp = (f, a, b) => ease(clamp01((f - a) / (b - a)));
  const octet = (v) => Array.from({ length: 8 }, (_, i) => (v >> (7 - i)) & 1);
  const pct = (v) => ((v * 100) / 256).toFixed(3);
  // 网段划分：按 k（读前缀 → 划分地址块 → 网络地址 → 广播地址 → 主机范围）逐步推导，
  // f ∈ [0,1] 是当前步骤的推导进度；k < 0 时画完整结果（知识点示意图复用）。
  function subnet(l, k, f = 1) {
    if (k < 0) {
      k = 4;
      f = 1;
    }
    const prefix = 32 - l.bits,
      net = 8 - l.bits,
      size = l.size,
      count = 256 / size,
      block = Math.floor(l.n / size),
      maskLast = 256 - size,
      addr = octet(l.n),
      mask = octet(maskLast),
      target = k === 2 ? octet(l.lo) : k === 3 ? octet(l.hi) : addr;
    const maskP = k === 0 ? ramp(f, 0.08, 0.5) : 1;
    const cells = addr
      .map((bit, i) => {
        const isNet = i < net;
        const lit = k === 0 ? ramp(f, 0.28 + i * 0.045, 0.4 + i * 0.045) : 1;
        let cls = lit > 0.5 ? (isNet ? 'net' : 'host') : '';
        let digit = bit,
          pop = lit > 0.5 && lit < 1 && k === 0 ? Math.sin(Math.PI * lit) : 0;
        if (!isNet && (k === 2 || k === 3)) {
          const p = ramp(f, 0.12 + (i - net) * 0.07, 0.4 + (i - net) * 0.07);
          digit = p > 0.5 ? target[i] : bit;
          pop = Math.sin(Math.PI * p);
          if (p > 0.5 && bit !== target[i]) cls += ' flip';
        }
        return (
          '<b' +
          (cls ? ' class="' + cls + '"' : '') +
          (pop > 0.01 ? ' style="transform:scale(' + (1 + 0.1 * pop).toFixed(3) + ')"' : '') +
          '>' +
          digit +
          '</b>'
        );
      })
      .join('');
    const maskCells = mask
      .map((b, i) => {
        const p = k === 0 ? ramp(f, 0.14 + i * 0.04, 0.4 + i * 0.04) : 1;
        return (
          '<b class="mask-bit' +
          (b ? ' one' : '') +
          '"' +
          (p < 1 ? ' style="opacity:' + p.toFixed(2) + '"' : '') +
          '>' +
          b +
          '</b>'
        );
      })
      .join('');
    const legendP = k === 0 ? ramp(f, 0.58, 0.92) : 1;
    const hostLabel =
      k === 2
        ? '主机位 · ' + l.bits + ' 位 → 0'
        : k === 3
          ? '主机位 · ' + l.bits + ' 位 → 1'
          : '主机位 · ' + l.bits + ' 位';
    const legend =
      '<span></span>' +
      (net
        ? '<span class="legend net" style="grid-row:3;grid-column:2 / span ' +
          net +
          ';opacity:' +
          legendP.toFixed(2) +
          '">网络位 · ' +
          net +
          ' 位</span>'
        : '') +
      '<span class="legend host" style="grid-row:3;grid-column:' +
      (2 + net) +
      ' / span ' +
      l.bits +
      ';opacity:' +
      legendP.toFixed(2) +
      '">' +
      hostLabel +
      '</span>';
    const blocks =
      k === 0
        ? '<div class="blocks"><i></i></div>'
        : '<div class="blocks">' +
          Array.from({ length: count }, (_, j) => {
            const p = k === 1 ? ramp(f, 0.05 + (j / count) * 0.35, 0.25 + (j / count) * 0.35) : 1;
            return '<i' + (p < 1 ? ' style="opacity:' + p.toFixed(2) + '"' : '') + '></i>';
          }).join('') +
          '</div>';
    const selP = k === 0 ? 0 : k === 1 ? ramp(f, 0.46, 0.8) : 1;
    const useP = k === 4 ? ramp(f, 0.2, 0.65) : 0;
    const startP = k < 2 ? 0 : k === 2 ? ramp(f, 0.32, 0.62) : 1;
    const endP = k < 3 ? 0 : k === 3 ? ramp(f, 0.32, 0.62) : 1;
    const mx = k === 1 ? (l.n + 0.5) * ramp(f, 0.12, 0.55) : l.n + 0.5;
    const markerP = k === 1 ? ramp(f, 0.04, 0.16) : 1;
    const bar =
      '<div class="spacebar">' +
      blocks +
      (selP
        ? '<u class="sel" style="left:' +
          pct(l.lo) +
          '%;width:' +
          ((size * 100) / 256).toFixed(3) +
          '%;opacity:' +
          (selP * 0.78).toFixed(2) +
          '"></u>'
        : '') +
      (useP
        ? '<u class="usable" style="left:' +
          pct(l.lo + 1) +
          '%;width:' +
          (((size - 2) * 100) / 256).toFixed(3) +
          '%;opacity:' +
          (useP * 0.8).toFixed(2) +
          '"></u>'
        : '') +
      (startP
        ? '<b class="edge start" style="left:' + pct(l.lo) + '%;opacity:' + startP.toFixed(2) + '"></b>'
        : '') +
      (endP ? '<b class="edge end" style="left:' + pct(l.hi + 1) + '%;opacity:' + endP.toFixed(2) + '"></b>' : '') +
      '<em class="' +
      (k === 4 && (l.n === l.hi || l.n === l.lo) ? 'warn' : '') +
      '" style="left:' +
      pct(mx) +
      '%;opacity:' +
      markerP.toFixed(2) +
      '"></em></div>';
    const mid = k === 0 ? '地址空间 .0 – .255 · 共 256 个地址' : count + ' 个地址块 · 每块 ' + size + ' 个地址';
    const noteP = k === 0 ? 0 : k === 1 ? ramp(f, 0.42, 0.82) : 1;
    const note =
      k === 1
        ? l.n +
          ' ÷ ' +
          size +
          ' = ' +
          block +
          ' 余 ' +
          (l.n % size) +
          ' → 取整得块编号 ' +
          block +
          '（.' +
          l.lo +
          ' – .' +
          l.hi +
          '）'
        : k === 2
          ? '块起点 .' + l.lo + '：主机位全部置 0 → 网络地址'
          : k === 3
            ? '块终点 .' + l.hi + '：主机位全部置 1 → 广播地址'
            : k === 4
              ? '去掉两端：.' + (l.lo + 1) + ' – .' + (l.hi - 1) + ' 可分配，共 ' + (size - 2) + ' 个'
              : '';
    const flipEnd = 0.4 + Math.max(0, l.bits - 1) * 0.07;
    const netP = k < 2 ? 0 : k === 2 ? ramp(f, flipEnd, Math.min(1, flipEnd + 0.24)) : 1;
    const bcastP = k < 3 ? 0 : k === 3 ? ramp(f, flipEnd, Math.min(1, flipEnd + 0.24)) : 1;
    const rangeP = k === 4 ? ramp(f, 0.2, 0.65) : 0;
    const card = (cls, label, value, p) =>
      p > 0
        ? '<div class="card ' +
          cls +
          ' on"><span>' +
          label +
          '</span><b style="opacity:' +
          p.toFixed(2) +
          ';transform:translateY(' +
          ((1 - p) * 6).toFixed(1) +
          'px)">' +
          value +
          '</b></div>'
        : '<div class="card ' + cls + ' pending"><span>' + label + '</span><b>?</b></div>';
    return (
      '<div class="subnet" data-step="' +
      k +
      '"><h2>' +
      esc(l.ip) +
      ' /' +
      prefix +
      '</h2>' +
      '<div class="subnet-mask" style="opacity:' +
      maskP.toFixed(2) +
      '"><span>子网掩码</span><b>' +
      esc(l.mask) +
      '</b><i>前 ' +
      prefix +
      ' 位为 1 · 末段 ' +
      mask.join('') +
      ' = ' +
      maskLast +
      '</i></div>' +
      '<div class="bit-grid"><span class="row-label">地址</span>' +
      cells +
      '<span class="row-label" style="opacity:' +
      maskP.toFixed(2) +
      '">掩码</span>' +
      maskCells +
      legend +
      '</div>' +
      '<div class="space-band">' +
      bar +
      '<div class="endpoints"><span>.0</span><span>' +
      mid +
      '</span><span>.255</span></div>' +
      '<div class="space-note" style="opacity:' +
      noteP.toFixed(2) +
      '">' +
      note +
      '</div></div>' +
      '<div class="address">' +
      card('net', '网络地址', '.' + l.lo, netP) +
      card('bcast', '广播地址', '.' + l.hi, bcastP) +
      card('range', '主机范围', '.' + (l.lo + 1) + ' – .' + (l.hi - 1), rangeP) +
      '</div></div>'
    );
  }
  function curve(l, k) {
    const pts = l.points,
      high = Math.max(...pts.map((p) => Math.max(p.cwnd, p.threshold))) + 1;
    const x = (i) => 155 + (1310 * i) / (pts.length - 1),
      y = (v) => 780 - (638 * v) / high;
    const path = pts
      .slice(0, k + 1)
      .map((p, i) => x(i) + ',' + y(p.cwnd))
      .join(' ');
    return `<svg viewBox="0 0 1600 900" class="curve">
      <text class="ip" x="200" y="62">cwnd (MSS)</text><text class="ip" x="1460" y="866">事件</text>
      ${Array.from({ length: Math.ceil(high / 2) }, (_, j) => `<path d="M125 ${y(j * 2)}H1520" stroke="var(--border2)" stroke-width="2"/><text class="ip" x="75" y="${y(j * 2) + 9}">${j * 2}</text>`).join('')}
      ${pts.map((_, i) => `<text x="${x(i)}" y="824" class="ip">${i + 1}</text>`).join('')}
      <path d="M130 ${y(pts[k].threshold)}H1520" stroke="var(--arp)" stroke-dasharray="12 9" stroke-width="4"/>
      <text x="1270" y="62" class="code" fill="var(--arp)">ssthresh = ${pts[k].threshold}</text>
      <polyline points="${path}" stroke="var(--accent)" stroke-width="6" fill="none"/>
      ${pts
        .slice(0, k + 1)
        .map(
          (p, i) =>
            `<g data-jump="${i}" role="button" tabindex="0" aria-label="第 ${i + 1} 步"><circle cx="${x(i)}" cy="${y(p.cwnd)}" r="${i === k ? 15 : 9}" fill="var(--accent)"/><text x="${x(i)}" y="${y(p.cwnd) - 34}" class="name">${p.cwnd}</text></g>`
        )
        .join('')}
      <text x="750" y="62" fill="var(--accent)" class="code">${esc(pts[k].short)}</text></svg>`;
  }
  // PCM 数字化：按 k（模拟信号 → 抽样 → 量化 → 编码）逐步揭示，f ∈ [0,1] 是当前步骤进度；
  // k < 0 画完整结果（知识点示意图复用）。样值、量化电平与码字全部来自 layout 数据。
  function pcm(l, k, f = 1) {
    if (k < 0) {
      k = 3;
      f = 1;
    }
    const X0 = 150,
      X1 = 1460,
      BASE = 640,
      TOP = 120,
      n = l.samples.length,
      y = (v) => BASE - ((BASE - TOP) * v) / l.max,
      sx = (i) => X0 + 80 + ((X1 - X0 - 160) * i) / (n - 1);
    const codeOf = (q) => l.codes[l.levels.indexOf(q)];
    const curve = [];
    for (let i = 0; i < n - 1; i++) {
      for (let s = 0; s < 16; s++) {
        const t = s / 16,
          v = l.samples[i] + ((l.samples[i + 1] - l.samples[i]) * (1 - Math.cos(Math.PI * t))) / 2;
        curve.push([sx(i) + (sx(i + 1) - sx(i)) * t, y(v)]);
      }
    }
    curve.push([sx(n - 1), y(l.samples[n - 1])]);
    const points = (to) =>
      curve
        .slice(0, to)
        .map((p) => p[0].toFixed(1) + ',' + p[1].toFixed(1))
        .join(' ');
    const axis =
      '<g class="pcm-axis"><path class="pcm-line" d="M' +
      X0 +
      ' ' +
      (TOP - 26) +
      'V' +
      BASE +
      'H' +
      X1 +
      '"/>' +
      [2, 4, 6, 8]
        .filter((v) => v < l.max)
        .map((v) => '<path class="pcm-grid" d="M' + X0 + ' ' + y(v) + 'H' + X1 + '"/>')
        .join('') +
      [0, 2, 4, 6, 8]
        .filter((v) => v <= l.max)
        .map((v) => '<text class="ip" x="' + (X0 - 30) + '" y="' + (y(v) + 6) + '">' + v + '</text>')
        .join('') +
      '<text class="ip" x="' +
      (X0 + 44) +
      '" y="' +
      (TOP - 54) +
      '">幅度 / V</text><text class="ip" x="' +
      (X1 - 30) +
      '" y="' +
      (BASE + 36) +
      '">时间 t</text></g>';
    let wave;
    if (k === 0) {
      const upto = Math.max(2, Math.ceil(curve.length * clamp01(f))),
        head = curve[Math.min(curve.length - 1, upto - 1)];
      wave =
        '<polyline class="pcm-wave" points="' +
        points(upto) +
        '"/><circle class="pcm-head" cx="' +
        head[0].toFixed(1) +
        '" cy="' +
        head[1].toFixed(1) +
        '" r="10"/>';
    } else wave = '<polyline class="pcm-wave faint" points="' + points(curve.length) + '"/>';
    let marks = '';
    if (k === 1) {
      for (let i = 0; i < n; i++) {
        const p = ramp(f, 0.05 + (i * 0.7) / n, 0.27 + (i * 0.7) / n);
        if (p <= 0) continue;
        const py = BASE + (y(l.samples[i]) - BASE) * ease(p),
          x = sx(i);
        marks +=
          '<line class="pcm-stem" x1="' +
          x +
          '" y1="' +
          BASE +
          '" x2="' +
          x +
          '" y2="' +
          py.toFixed(1) +
          '" opacity="' +
          p.toFixed(2) +
          '"/><circle class="pcm-sample" cx="' +
          x +
          '" cy="' +
          py.toFixed(1) +
          '" r="10" opacity="' +
          p.toFixed(2) +
          '"/>' +
          (p > 0.5
            ? '<text class="code pcm-val" x="' +
              x +
              '" y="' +
              (py - 22).toFixed(1) +
              '" opacity="' +
              ((p - 0.5) * 2).toFixed(2) +
              '">' +
              l.samples[i].toFixed(1) +
              '</text>'
            : '');
      }
    }
    const tick =
      k >= 1
        ? '<g class="pcm-t" opacity="' +
          (k === 1 ? ramp(f, 0, 0.2) : 1).toFixed(2) +
          '"><path class="pcm-line" d="M' +
          sx(0) +
          ' ' +
          (BASE + 24) +
          'H' +
          sx(1) +
          'M' +
          sx(0) +
          ' ' +
          (BASE + 18) +
          'v12M' +
          sx(1) +
          ' ' +
          (BASE + 18) +
          'v12"/><text class="code pcm-tlabel" x="' +
          (sx(0) + sx(1)) / 2 +
          '" y="' +
          (BASE + 52) +
          '">T</text></g>'
        : '';
    let levels = '';
    if (k >= 2) {
      const lp = k === 2 ? ramp(f, 0, 0.22) : 1;
      levels =
        '<g class="pcm-levels" opacity="' +
        lp.toFixed(2) +
        '">' +
        l.levels
          .map(
            (v) =>
              '<path class="pcm-level" d="M' +
              X0 +
              ' ' +
              y(v) +
              'H' +
              X1 +
              '"/><text class="ip pcm-level-label" x="' +
              (X1 + 36) +
              '" y="' +
              (y(v) + 6) +
              '">' +
              v.toFixed(1) +
              '</text>'
          )
          .join('') +
        '</g>';
    }
    let quant = '';
    if (k >= 2) {
      for (let i = 0; i < n; i++) {
        const x = sx(i),
          sy = y(l.samples[i]),
          qy = y(l.quantized[i]),
          qp = k === 2 ? ramp(f, 0.12 + i * 0.07, 0.42 + i * 0.07) : 1,
          cy = sy + (qy - sy) * ease(qp);
        quant +=
          '<line class="pcm-stem faint" x1="' +
          x +
          '" y1="' +
          BASE +
          '" x2="' +
          x +
          '" y2="' +
          sy +
          '"/><circle class="pcm-sample dim" cx="' +
          x +
          '" cy="' +
          sy +
          '" r="8"/>';
        if (k === 2 && qp > 0.02 && qp < 1)
          quant +=
            '<line class="pcm-drop" x1="' +
            x +
            '" y1="' +
            sy +
            '" x2="' +
            x +
            '" y2="' +
            cy.toFixed(1) +
            '" opacity="' +
            qp.toFixed(2) +
            '"/>';
        if (k > 2 || qp > 0.02)
          quant +=
            '<circle class="pcm-quant" cx="' +
            x +
            '" cy="' +
            cy.toFixed(1) +
            '" r="11"/>';
        if (k === 2 && qp > 0.55)
          quant +=
            '<text class="code pcm-qval" x="' +
            (x + 44) +
            '" y="' +
            (qy + 6).toFixed(1) +
            '" opacity="' +
            ((qp - 0.55) / 0.45).toFixed(2) +
            '">' +
            l.quantized[i].toFixed(1) +
            '</text>';
      }
    }
    let codes = '';
    if (k === 3) {
      for (let i = 0; i < n; i++) {
        const cp = ramp(f, 0.04 + i * 0.055, 0.26 + i * 0.055),
          x = sx(i);
        if (cp <= 0) continue;
        codes +=
          '<g class="pcm-code-group" opacity="' +
          cp.toFixed(2) +
          '" transform="translate(' +
          x +
          ' ' +
          (712 + (1 - ease(cp)) * 8).toFixed(1) +
          ')"><rect x="-59" y="0" width="118" height="50" rx="12"/><text class="code pcm-bits" x="0" y="33">' +
          esc(codeOf(l.quantized[i])) +
          '</text></g>';
      }
    }
    let stream = '';
    if (k === 3) {
      const bits = l.quantized.map(codeOf).join(''),
        shown = Math.round(clamp01(f) * bits.length),
        width = l.codes.length ? l.codes[0].length : 3,
        cut = bits.slice(0, shown).replace(new RegExp('(.{' + width + '})(?=.)', 'g'), '$1 ');
      stream =
        '<g class="pcm-stream" opacity="' +
        ramp(f, 0, 0.14).toFixed(2) +
        '"><rect x="250" y="790" width="1084" height="58" rx="14"/><text class="code pcm-bittext" x="800" y="829">' +
        cut +
        '</text></g>';
    }
    const caption =
      k === 0
        ? '模拟信号：时间连续、幅度连续'
        : k === 1
          ? '抽样：每隔 T 取一个样值 · 时间离散，幅度仍连续'
          : k === 2
            ? '量化：把样值归到最近的量化电平 · ' + l.levels.length + ' 级（' + l.codes[0].length + ' 位）'
            : '编码：每个量化电平写成 ' + l.codes[0].length + ' 位二进制 · 输出 ' + l.quantized.length * l.codes[0].length + ' 位比特流';
    return (
      '<svg class="pcm" viewBox="0 0 1600 900" role="img" aria-label="' +
      esc(caption) +
      '">' +
      axis +
      wave +
      tick +
      levels +
      marks +
      quant +
      codes +
      stream +
      '<text class="name pcm-caption" x="800" y="884">' +
      esc(caption) +
      '</text></svg>'
    );
  }
  const TONES = ['ip', 'icmp', 'tcp', 'arp', 'udp', 'dns', 'http'];
  const tone = (t) => (TONES.indexOf(t) >= 0 ? ' tone-' + t : '');
  // 通用讲解板：数据驱动的标题 + 卡片组，用于分类、指标等理论课；at 标记该卡在哪一步揭示。
  function cards(l, k) {
    const full = k < 0;
    const list = (l.cards || [])
      .map((c) => {
        const at = c.at === undefined ? 0 : c.at;
        const active = !full && at === k;
        if (!full && at > k)
          return (
            '<article class="cards-card pending' +
            tone(c.tone) +
            '"><h3>' +
            esc(c.title) +
            '</h3><div class="cards-pending">待揭示</div></article>'
          );
        return (
          '<article class="cards-card' +
          tone(c.tone) +
          (active ? ' current' : '') +
          '"><h3>' +
          esc(c.title) +
          '</h3>' +
          (c.lines && c.lines.length ? '<ul>' + c.lines.map((s) => '<li>' + esc(s) + '</li>').join('') + '</ul>' : '') +
          (c.big ? '<b class="cards-big">' + esc(c.big) + '</b>' : '') +
          (c.note ? '<p class="cards-note">' + esc(c.note) + '</p>' : '') +
          '</article>'
        );
      })
      .join('');
    return (
      '<div class="cards-view">' +
      '<h2>' + esc(l.title || '') + '</h2>' +
      (l.subtitle ? '<p class="cards-sub">' + esc(l.subtitle) + '</p>' : '') +
      '<div class="cards-grid" style="--cols:' +
        (l.cols ? Math.min(4, Math.max(1, l.cols)) : Math.min(4, Math.max(1, (l.cards || []).length))) +
        '">' +
        list +
        '</div>' +
      (l.banner ? '<div class="cards-banner">' + esc(l.banner) + '</div>' : '') +
      (l.notes && l.notes.length ? '<ul class="cards-notes">' + l.notes.map((s) => '<li>' + esc(s) + '</li>').join('') + '</ul>' : '') +
      (l.footer ? '<p class="cards-footer">' + esc(l.footer) + '</p>' : '') +
      '</div>'
    );
  }
  // 通用矩阵 / 表格：用于码字、监督方程、伴随式与逐位推导；行带 at，按步骤揭示。
  function matrix(l, k) {
    const full = k < 0;
    const rows = l.rows || [];
    const cols = l.headers ? l.headers.length : rows.length ? rows[0].cells.length : 0;
    const cellHtml = (cell) => {
      const c = typeof cell === 'string' ? { text: cell } : cell || {};
      return '<span class="matrix-cell' + tone(c.tone) + (c.hot ? ' hot' : '') + '">' + esc(c.text === undefined || c.text === null ? '' : c.text) + '</span>';
    };
    const body = rows
      .map((r) => {
        const at = r.at === undefined ? 0 : r.at;
        if (!full && at > k) {
          let dots = '';
          for (let i = 0; i < cols; i++) dots += '<span class="matrix-cell pending">·</span>';
          return '<div class="matrix-row pending"><span class="matrix-label">' + esc(r.label) + '</span>' + dots + '</div>';
        }
        return (
          '<div class="matrix-row' +
          (full ? '' : at === k ? ' current' : '') +
          '"><span class="matrix-label">' +
          esc(r.label) +
          '</span>' +
          (r.cells || []).map(cellHtml).join('') +
          '</div>'
        );
      })
      .join('');
    return (
      '<div class="matrix-view" style="--cols:' + cols + '">' +
      '<h2>' + esc(l.title || '') + '</h2>' +
      (l.subtitle ? '<p class="matrix-sub">' + esc(l.subtitle) + '</p>' : '') +
      '<div class="matrix">' +
      (l.headers
        ? '<div class="matrix-row matrix-head"><span class="matrix-label"></span>' + l.headers.map((h) => '<span class="matrix-cell head">' + esc(h) + '</span>').join('') + '</div>'
        : '') +
      body +
      '</div>' +
      (l.notes && l.notes.length ? '<ul class="matrix-notes">' + l.notes.map((s) => '<li>' + esc(s) + '</li>').join('') + '</ul>' : '') +
      (l.footer ? '<p class="matrix-footer">' + esc(l.footer) + '</p>' : '') +
      '</div>'
    );
  }
  // 通用时间 / 频率条带：用于频分复用、时分复用、PCM30/32 帧与 PDH/SDH 层次。
  function strips(l, k) {
    const full = k < 0;
    const body = (l.strips || [])
      .map((s) => {
        const at = s.at === undefined ? 0 : s.at;
        if (!full && at > k) return '';
        const ticks =
          s.axis && s.axis.ticks
            ? '<div class="strip-axis">' +
              s.axis.ticks.map((t) => '<span style="left:' + Number(t.x).toFixed(2) + '%">' + esc(t.label) + '</span>').join('') +
              '</div>'
            : '';
        const blocks = (s.blocks || [])
          .map((b) => {
            const w = Number(b.w) || 0;
            return (
              '<div class="strip-block' +
              tone(b.tone) +
              (b.hot ? ' hot' : '') +
              (w < 9 ? ' compact' : '') +
              '" style="left:' +
              Number(b.x).toFixed(2) +
              '%;width:' +
              w.toFixed(2) +
              '%"><b>' +
              esc(b.text) +
              '</b>' +
              (b.sub ? '<small>' + esc(b.sub) + '</small>' : '') +
              '</div>'
            );
          })
          .join('');
        return (
          '<div class="strip' +
          (full ? '' : at === k ? ' current' : '') +
          '"><div class="strip-label">' +
          esc(s.label) +
          '</div><div class="strip-body' +
          (ticks ? ' with-axis' : '') +
          '">' +
          ticks +
          '<div class="strip-track">' +
          blocks +
          '</div>' +
          (s.axis && s.axis.label ? '<span class="strip-unit">' + esc(s.axis.label) + '</span>' : '') +
          '</div></div>'
        );
      })
      .join('');
    return (
      '<div class="strips-view">' +
      '<h2>' + esc(l.title || '') + '</h2>' +
      (l.subtitle ? '<p class="strips-sub">' + esc(l.subtitle) + '</p>' : '') +
      '<div class="strips-list">' + body + '</div>' +
      (l.notes && l.notes.length ? '<ul class="strips-notes">' + l.notes.map((s) => '<li>' + esc(s) + '</li>').join('') + '</ul>' : '') +
      (l.footer ? '<p class="strips-footer">' + esc(l.footer) + '</p>' : '') +
      '</div>'
    );
  }
  // 通用波形图：bits（比特格）/ digital（数字电平）/ carrier（载波）/ markers（抽样时刻）。
  function wave(l, k) {
    const full = k < 0;
    const rows = l.rows || [];
    const cols = Math.max(1, l.columns || 1);
    const top = 118,
      bottom = l.footer ? 812 : 838,
      x0 = 306,
      x1 = 1548,
      cw = (x1 - x0) / cols,
      laneH = rows.length ? (bottom - top) / rows.length : 1;
    let grid = '';
    for (let c = 0; c <= cols; c++) {
      const x = x0 + cw * c;
      grid += '<line class="wave-grid" x1="' + x.toFixed(1) + '" y1="' + top + '" x2="' + x.toFixed(1) + '" y2="' + bottom + '"/>';
    }
    for (let r = 0; r <= rows.length; r++) {
      const y = top + laneH * r;
      grid += '<line class="wave-grid" x1="' + x0 + '" y1="' + y.toFixed(1) + '" x2="' + x1 + '" y2="' + y.toFixed(1) + '"/>';
    }
    const body = rows
      .map((row, ri) => {
        const at = row.at === undefined ? 0 : row.at;
        const yMid = top + laneH * (ri + 0.5),
          pending = !full && at > k,
          active = !full && at === k;
        const label =
          '<text class="name wave-label' +
          (pending ? ' dim' : '') +
          '" style="text-anchor:start" x="28" y="' +
          (yMid + 6).toFixed(1) +
          '">' +
          esc(row.label) +
          '</text>';
        let content = '';
        if (!pending && row.type === 'bits') {
          content = (row.cells || [])
            .map((b, ci) => {
              const bit = typeof b === 'string' ? b : b && b.text !== undefined ? String(b.text) : String(b);
              return (
                '<text class="code wave-bit' +
                tone(row.tone) +
                '" x="' +
                (x0 + cw * (ci + 0.5)).toFixed(1) +
                '" y="' +
                (yMid + 6).toFixed(1) +
                '">' +
                esc(bit) +
                '</text>'
              );
            })
            .join('');
        } else if (!pending && row.type === 'digital') {
          const cells = row.cells || [];
          const nums = cells.map((c) => (typeof c === 'number' ? c : Number(c && c.v)));
          const lo = row.range ? Number(row.range[0]) : Math.min.apply(null, nums.concat(0)),
            hi = row.range ? Number(row.range[1]) : Math.max.apply(null, nums.concat(0)),
            span = hi - lo || 1,
            amp = laneH * 0.3,
            yOf = (v) => yMid - ((v - (lo + hi) / 2) / (span / 2)) * amp,
            zero = row.zero === undefined ? (lo <= 0 && hi >= 0 ? 0 : lo) : Number(row.zero),
            yBase = yOf(zero);
          let d = '',
            prevEnd = null,
            tags = '';
          cells.forEach((c, ci) => {
            const cell = typeof c === 'number' ? { v: c } : c || {};
            const v = Number(cell.v),
              y = yOf(v),
              xL = x0 + cw * ci,
              xR = xL + cw,
              xM = xL + cw / 2,
              rz = cell.shape === 'rz';
            const startY = prevEnd === null ? yBase : prevEnd;
            d += (ci === 0 ? 'M' : 'L') + xL.toFixed(1) + ' ' + startY.toFixed(1) + 'L' + xL.toFixed(1) + ' ' + y.toFixed(1);
            if (rz) d += 'L' + xM.toFixed(1) + ' ' + y.toFixed(1) + 'L' + xM.toFixed(1) + ' ' + yBase.toFixed(1) + 'L' + xR.toFixed(1) + ' ' + yBase.toFixed(1);
            else d += 'L' + xR.toFixed(1) + ' ' + y.toFixed(1);
            prevEnd = rz ? yBase : y;
            if (cell.tag)
              tags +=
                '<text class="code wave-tag' +
                tone(row.tone) +
                '" x="' +
                xM.toFixed(1) +
                '" y="' +
                (Math.min(y, yBase) - 9).toFixed(1) +
                '">' +
                esc(cell.tag) +
                '</text>';
          });
          content = '<path class="wave-digital' + tone(row.tone) + '" d="' + d + '"/>' + tags;
        } else if (!pending && row.type === 'carrier') {
          let paths = '';
          (row.cells || []).forEach((c, ci) => {
            const cell = typeof c === 'number' ? { amp: c } : c || {};
            const amp = Number(cell.amp === undefined ? 1 : cell.amp),
              cycles = Number(cell.cycles === undefined ? 2 : cell.cycles),
              phase = Number(cell.phase === undefined ? 0 : cell.phase),
              xL = x0 + cw * ci,
              yMax = laneH * 0.32;
            let d = '';
            for (let s = 0; s <= 28; s++) {
              const t = s / 28,
                x = xL + cw * t,
                y = yMid - amp * yMax * Math.sin(Math.PI * 2 * cycles * t + phase);
              d += (s ? 'L' : 'M') + x.toFixed(1) + ' ' + y.toFixed(1);
            }
            paths += '<path class="wave-carrier' + tone(row.tone) + '" d="' + d + '"/>';
          });
          content = paths;
        } else if (!pending && row.type === 'markers') {
          content = (row.positions || [])
            .map((p, i) => {
              const x = x0 + cw * Number(p),
                tag = row.tags && row.tags[i] ? row.tags[i] : row.tag;
              return (
                '<line class="wave-marker" x1="' +
                x.toFixed(1) +
                '" y1="' +
                (yMid - laneH * 0.38).toFixed(1) +
                '" x2="' +
                x.toFixed(1) +
                '" y2="' +
                (yMid + laneH * 0.38).toFixed(1) +
                '"/>' +
                (tag
                  ? '<text class="code wave-mtag" x="' + x.toFixed(1) + '" y="' + (yMid - laneH * 0.42).toFixed(1) + '">' + esc(tag) + '</text>'
                  : '')
              );
            })
            .join('');
        }
        return (
          '<g class="wave-row' +
          (pending ? ' pending' : active ? ' current' : '') +
          tone(row.tone) +
          '">' +
          label +
          (pending
            ? '<text class="code wave-pending" x="' + (x0 + 20) + '" y="' + (yMid + 6).toFixed(1) + '">待揭示</text>'
            : content) +
          '</g>'
        );
      })
      .join('');
    return (
      '<svg class="wave" viewBox="0 0 1600 900" role="img" aria-label="' +
      esc(l.title || '') +
      '"><text class="name wave-title" x="800" y="48">' +
      esc(l.title || '') +
      '</text>' +
      (l.subtitle ? '<text class="ip wave-sub" x="800" y="80">' + esc(l.subtitle) + '</text>' : '') +
      '<g class="wave-gridlines">' +
      grid +
      '</g>' +
      body +
      (l.footer ? '<text class="code wave-footer" x="800" y="880">' + esc(l.footer) + '</text>' : '') +
      '</svg>'
    );
  }
  const draw = { stack, compare, subnet, curve, pcm, cards, matrix, strips, wave };
  N.figures = draw;
  N.renderers.structure = (root, sc, index) => {
    const kind = sc.layout.kind,
      layer = sc.steps[index].layer;
    const mount = (html) => {
      root.innerHTML = '<div class="structure">' + html + '</div>';
      const box = root.querySelector('.structure');
      if (box) N.unit(box);
    };
    if (kind === 'subnet' || kind === 'pcm') {
      const layout = sc.layout,
        paint = kind === 'subnet' ? subnet : pcm;
      mount(paint(layout, layer, 0));
      return {
        ms: 1500,
        draw: (f) => {
          const box = root.querySelector('.structure');
          if (box) box.innerHTML = paint(layout, layer, f);
        },
      };
    }
    mount(draw[kind](sc.layout, layer));
    const line = root.querySelector('polyline');
    if (line && index) {
      const len = line.getTotalLength(),
        p = sc.layout.points,
        dx = 1310 / (p.length - 1);
      const yDiff =
        ((p[index].cwnd - p[index - 1].cwnd) * 638) / (1 + Math.max(...p.map((v) => Math.max(v.cwnd, v.threshold))));
      line.setAttribute('stroke-dasharray', String(len));
      return { ms: 1200, draw: (f) => line.setAttribute('stroke-dashoffset', String(Math.hypot(dx, yDiff) * (1 - f))) };
    }
    const el = /** @type {HTMLElement} */ (
      root.querySelector('.wrapper.current') || root.querySelector('.current') || root.firstChild
    );
    return {
      ms: 1500,
      draw: (f) => {
        const t = Math.min(1, f * 2);
        el.style.opacity = String(0.68 + 0.32 * t);
        el.style.transform = 'translateY(' + (1 - t) * 10 + 'px)';
      },
    };
  };
})(NetViz);
