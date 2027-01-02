// @ts-check
(function (N) {
  const { esc, device } = N;
  const W = 1600,
    H = 900;
  const xy = (n) => [W * n.x, H * n.y];
  const has = (step, id) => (step.highlight || []).includes(id);
  // 凸台外轮廓（凸六边形），用于把链路两端收到方台边缘
  function outline(n, w) {
    const [x, y] = xy(n);
    const k = N.deviceScale(n.type === 'pc' && n.x > 0.5 ? 'second' : n.type, w);
    const { a, b, y: py, h } = N.pedestal;
    return {
      x,
      y: y + py * k,
      poly: [
        [-a, py],
        [0, py - b],
        [a, py],
        [a, py + h],
        [0, py + b + h],
        [-a, py + h],
      ].map(([px, ppy]) => [x + px * k, y + ppy * k]),
    };
  }
  // 从内部点沿 (dx,dy) 射出，到凸多边形边界的距离
  function exit(poly, cx, cy, dx, dy) {
    let best = 0;
    for (let i = 0; i < poly.length; i++) {
      const [x1, y1] = poly[i],
        [x2, y2] = poly[(i + 1) % poly.length];
      const ex = x2 - x1,
        ey = y2 - y1,
        den = dx * ey - dy * ex;
      if (Math.abs(den) < 1e-9) continue;
      const t = ((x1 - cx) * ey - (y1 - cy) * ex) / den,
        s = ((x1 - cx) * dy - (y1 - cy) * dx) / den;
      if (t > 0 && s >= -1e-6 && s <= 1 + 1e-6 && (best === 0 || t < best)) best = t;
    }
    return best;
  }
  function nodeSVG(n, step, w, u, dim) {
    const [x, y] = xy(n),
      pc = n.type === 'pc',
      sw = n.type === 'switch';
    const hot = has(step, n.id),
      second = pc && n.x > 0.5;
    const ip = n.info.IP,
      nameY = y + w * (sw ? 0.5 : 0.563);
    const bubble = step.bubble && step.bubble[0] === n.id;
    const text = bubble ? step.bubble[1] : '';
    const fw = Math.max(99, Array.from(text).length * 13 + 16) * u;
    return `<g data-node="${esc(n.id)}" class="machine ${hot ? 'active' : dim ? 'dim' : ''}" role="button" tabindex="0" aria-label="${esc(n.label)} 设备详情">
      <g transform="translate(${x} ${y})">${device(second ? 'second' : n.type, w)}</g>
      <text class="name" x="${x}" y="${nameY + 23 * u}">${esc(n.label)}</text>
      ${ip ? `<text class="ip" x="${x}" y="${nameY + 46 * u}">${esc(ip.split('/')[0])}</text>` : ''}
      ${bubble ? `<g class="thought" transform="translate(${x} ${y - w * 0.45 - 31 * u})"><rect x="${-fw / 2}" y="${-17 * u}" width="${fw}" height="${34 * u}" rx="${9 * u}"/><path d="M${-7 * u} ${16 * u}l${7 * u} ${7 * u} ${7 * u} ${-7 * u}"/><text y="${5 * u}">${esc(text)}</text></g>` : ''}
    </g>`;
  }
  N.renderers.topology = (root, sc, i) => {
    const step = sc.steps[i],
      { nodes, links } = sc.topology;
    const u = N.unit(root, nodes.length === 3 ? 4.3 : 3.2);
    const w = nodes.length >= 5 ? 172 : nodes.length === 4 ? 215 : 298;
    const consoleOn = !!(N.panels && N.panels.console());
    const mids = [];
    const wires = links
      .map((l, j) => {
        const p = outline(nodes.find((n) => n.id === l.a), w),
          q = outline(nodes.find((n) => n.id === l.b), w);
        const dx = q.x - p.x,
          dy = q.y - p.y;
        const ta = exit(p.poly, p.x, p.y, dx, dy),
          tb = exit(q.poly, q.x, q.y, -dx, -dy);
        const len = Math.hypot(dx, dy) || 1;
        const shift = Number(l.offset) || 0;
        const ox = (-dy / len) * shift,
          oy = (dx / len) * shift;
        const ax = p.x + dx * ta + ox,
          ay = p.y + dy * ta + oy,
          bx = q.x - dx * tb + ox,
          by = q.y - dy * tb + oy;
        const d = 'M' + ax + ' ' + ay + 'L' + bx + ' ' + by;
        const midX = (ax + bx) / 2,
          midY = (ay + by) / 2;
        mids.push([midX, midY]);
        const hot = has(step, l.id) || (step.packets || []).some((p) => p.link === l.id);
        const wired = consoleOn && (sc.params || []).some((p) => p.wire === l.id);
        const blocked = l.state === 'blocked' && !l.off;
        const tag = step.linkTags && step.linkTags[l.id] !== undefined ? step.linkTags[l.id] : l.label;
        const tagW = tag ? Math.max(46, Array.from(String(tag)).length * 14 + 16) : 0;
        return `<g class="wire ${l.off ? 'off' : blocked ? 'blocked' : hot ? 'active' : ''}"><path d="${d}" class="cable" id="link-${j}"/><path class="signal" d="${d}"/>
        ${l.off && !wired ? `<g transform="translate(${midX} ${midY}) scale(${u})"><circle r="12"/><path d="M-4 -4 4 4M4 -4 -4 4" stroke-width="2"/></g>` : ''}
        ${blocked ? `<g transform="translate(${midX} ${midY}) scale(${u})"><circle r="12"/><path d="M-5 0h10" stroke-width="2.2"/></g>` : ''}
        ${tag ? `<g class="link-tag" transform="translate(${midX} ${midY + (blocked || l.off ? 24 * u : 0)}) scale(${u})"><rect x="${-tagW / 2}" y="-12" width="${tagW}" height="24" rx="7"/><text y="5">${esc(String(tag))}</text></g>` : ''}</g>`;
      })
      .join('');
    const handles = consoleOn
      ? (sc.params || [])
          .filter((p) => p.wire)
          .map((p) => {
            const j = links.findIndex((l) => l.id === p.wire);
            if (j < 0) return '';
            const off = links[j].off,
              label = p.options.find((o) => o.id === N.params[p.id]).label;
            return `<g class="handle ${off ? 'off' : ''}" data-console="${esc(p.id)}" role="button" tabindex="0" aria-label="${esc(p.label)}：${esc(label)}，点击切换" transform="translate(${mids[j][0]} ${mids[j][1]}) scale(${u})"><circle r="14"/><path d="${off ? 'M-4 -4 4 4M4 -4 -4 4' : 'M-6 0h12'}" stroke-width="2"/></g>`;
          })
          .join('')
      : '';
    const packets = step.packets || [];
    root.innerHTML = `<svg class="network" viewBox="0 0 1600 900" aria-label="网络拓扑">
      ${wires}${handles}${nodes.map((n) => nodeSVG(n, step, w, u, i > 0 && step.highlight && step.highlight.length)).join('')}
      ${packets
        .map(
          (
            p,
            j
          ) => `<g data-inspect="flight${j}" class="flying ${p.proto}" visibility="hidden"><g transform="scale(${u})">
        <rect x="-51" y="-16" width="102" height="32" rx="8"/>
        <path d="M-42 -7h18v14h-18zM-42 -6l9 7 9-7" fill="none" stroke="#142033" stroke-width="1.6"/>
        <text x="11" y="5">${esc(p.label)}</text></g></g>`
        )
        .join('')}
      </svg>`;
    if (!packets.length) return null;
    const all = root.querySelectorAll('.flying');
    const entries = packets.map((p, j) => {
      const path = /** @type {SVGPathElement} */ (root.querySelector('#link-' + links.findIndex((l) => l.id === p.link)));
      const length = path.getTotalLength();
      return {
        path,
        length,
        el: all[j],
        duration: p.duration || Math.max(900, length * 2),
        start: p.delay || 0,
        reverse: p.reverse,
      };
    });
    // One playhead owns both queued and visible packets. Pausing never loses a delayed packet.
    const ms = Math.max(...entries.map((e) => e.start + e.duration));
    return {
      ms,
      hide: () => entries.forEach((e) => e.el.setAttribute('visibility', 'hidden')),
      draw: (f) =>
        entries.forEach((e) => {
          let t = (f * ms - e.start) / e.duration;
          if (f === 1 || t < 0 || t >= 1) {
            e.el.setAttribute('visibility', 'hidden');
            return;
          }
          t = t * t * (3 - 2 * t);
          const p = e.path.getPointAtLength(e.length * (e.reverse ? 1 - t : t));
          e.el.setAttribute('transform', 'translate(' + p.x + ' ' + p.y + ')');
          e.el.setAttribute('visibility', 'visible');
        }),
    };
  };
  N.unit = (root, max = 3.25) => {
    const style = getComputedStyle(root);
    const w = Math.max(1, root.clientWidth - (parseFloat(style.paddingLeft) || 0) - (parseFloat(style.paddingRight) || 0));
    const h = Math.max(1, root.clientHeight - (parseFloat(style.paddingTop) || 0) - (parseFloat(style.paddingBottom) || 0));
    const scale = Math.max(0.1, Math.min(w / W, h / H));
    const u = Math.min(max, 1 / scale) * (N.teacher ? 1.14 : 1);
    root.style.setProperty('--u', String(u));
    return u;
  };
})(NetViz);
