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
  function subnet(l, k) {
    const bits = Number(l.n).toString(2).padStart(8, '0').split('');
    return `<div class="subnet">
      <h2>${esc(l.ip)} /${32 - l.bits}</h2>
      <div class="bits">${bits.map((b, i) => '<b class="' + (i >= 8 - l.bits ? 'host' : '') + '">' + b + '</b>').join('')}</div>
      <div class="endpoints"><span>网络位 · ${32 - l.bits}</span><span>主机位 · ${l.bits}</span></div>
      <div class="spacebar">${Array.from({ length: 256 / l.size }, (_, i) => '<i class="' + (l.lo === i * l.size ? 'selected' : '') + '"></i>').join('')}<em style="left:${(l.n + 0.5) / 2.56}%"></em></div>
      <div class="endpoints"><span>.0</span><span>${256 / l.size} 个子网 · 每块 ${l.size} 个地址</span><span>.255</span></div>
      <div class="address">${[
        ['网络地址', '.' + l.lo],
        ['主机范围', '.' + (l.lo + 1) + ' – .' + (l.hi - 1)],
        ['广播地址', '.' + l.hi],
      ]
        .map(([s, n], i) => '<div class="' + (k === [2, 4, 3][i] ? 'current' : '') + '">' + s + '<b>' + n + '</b></div>')
        .join('')}</div></div>`;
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
  const draw = { stack, compare, subnet, curve };
  N.renderers.structure = (root, sc, index) => {
    N.unit(root);
    const kind = sc.layout.kind;
    root.innerHTML = '<div class="structure">' + draw[kind](sc.layout, sc.steps[index].layer) + '</div>';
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
      root.querySelector('.wrapper.current') ||
        root.querySelector('.current') ||
        root.querySelector('.spacebar') ||
        root.firstChild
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
