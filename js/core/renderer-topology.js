// @ts-check
(function (N) {
  const { esc, device } = N;
  const W = 1600,
    H = 900;
  const xy = (n) => [W * n.x, H * n.y];
  function plate(x, y, w, lit) {
    const points = '0,-43 102,-7 102,5 0,51 -102,13 -102,-2';
    return `<g transform="translate(${x} ${y}) scale(${w / 190})" class="plate ${lit ? 'lit' : ''}">
      <polygon points="${points}" fill="var(--floor)" stroke="currentColor" stroke-width="1.2"/>
      <path d="M-102-2 0 38 102-7 0-48Z" stroke="currentColor" stroke-width="1.7" fill="var(--surface)"/>
      <path d="M-94-2 0 34 94-7 0-43Z" stroke="currentColor" stroke-width="1" fill="none" opacity=".55"/>
    </g>`;
  }
  const has = (step, id) => (step.highlight || []).includes(id);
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
      ${plate(x, y + w * (sw ? 0.176 : 0.285), w * (sw ? 1.19 : 1.03), hot)}
      <g transform="translate(${x} ${y})">${device(second ? 'second' : n.type, w * (sw ? 1.26 : 1), second)}</g>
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
    const wires = links
      .map((l, j) => {
        const [ax, ay] = xy(nodes.find((n) => n.id === l.a)),
          [bx, by] = xy(nodes.find((n) => n.id === l.b));
        const d = 'M' + ax + ' ' + ay + 'L' + bx + ' ' + by;
        const midX = (ax + bx) / 2,
          midY = (ay + by) / 2;
        const hot = has(step, l.id) || (step.packets || []).some((p) => p.link === l.id);
        return `<g class="wire ${l.off ? 'off' : hot ? 'active' : ''}"><path d="${d}" class="cable" id="link-${j}"/><path class="signal" d="${d}"/>
        ${l.off ? `<g transform="translate(${midX} ${midY}) scale(${u})"><circle r="12"/><path d="M-4 -4 4 4M4 -4 -4 4" stroke-width="2"/></g>` : ''}</g>`;
      })
      .join('');
    const packets = step.packets || [];
    root.innerHTML = `<svg class="network" viewBox="0 0 1600 900" aria-label="网络拓扑">
      ${wires}${nodes.map((n) => nodeSVG(n, step, w, u, i > 0 && step.highlight && step.highlight.length)).join('')}
      ${packets
        .map(
          (
            p,
            j
          ) => `<g data-inspect="flight${j}" class="flying ${p.proto}" visibility="hidden"><g transform="scale(${u})">
        <rect x="-51" y="-16" width="102" height="32" rx="8"/>
        <path d="M-42 -7h18v14h-18zM-42-6l9 7 9-7" fill="none" stroke="#142033" stroke-width="1.6"/>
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
    const scale = Math.max(0.1, Math.min(root.clientWidth / W, root.clientHeight / H));
    const u = Math.min(max, 1 / scale) * (N.teacher ? 1.14 : 1);
    root.style.setProperty('--u', String(u));
    return u;
  };
})(NetViz);
