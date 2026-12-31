// @ts-check
(function (N) {
  const { esc } = N;
  N.renderers.sequence = (root, sc, index) => {
    N.unit(root);
    const step = sc.steps[index],
      messages = sc.steps.filter((s) => s.message);
    const states = Object.values(Object.values(step.state)[0]);
    const win = step.window;
    const limit = win ? 735 : 872;
    const gap = Math.min(175, (limit - 138) / messages.length);
    let row = 0;
    const lines = sc.lifelines
      .map((label, i) => {
        const x = i ? 1340 : 260;
        return `<g>
        <path d="M${x} 110V${limit}" stroke="var(--border2)" stroke-width="4" stroke-dasharray="10 10"/>
        <rect x="${x - 225}" width="450" height="114" rx="21" fill="var(--card)" stroke="var(--border2)" stroke-width="2"/>
        <text x="${x}" y="43" class="name">${esc(label)}</text>
        <text x="${x}" y="88" class="ip" style="fill:var(--accent)">${esc(win ? (i ? 'rwnd = 400 B' : '起点 ' + win.base) : states[i])}</text>
      </g>`;
      })
      .join('');
    const arrows = sc.steps
      .map((s, i) => {
        if (!s.message) return '';
        const m = s.message,
          y = 142 + (row++ + 0.64) * gap,
          left = m.back ? 1340 : 260,
          right = m.back ? 260 : 1340;
        if (i > index) return '';
        const c = m.lost ? 'var(--danger)' : i === index ? 'var(--proto)' : 'var(--muted)';
        const span = (right - left) * (m.lost ? 0.68 : 1);
        return `<g class="message" data-inspect="${i}" role="button" tabindex="0" style="color:${c}">
        <text x="800" y="${y - 14}" class="code" fill="currentColor">${esc(m.label)}</text>
        <g ${i === index ? 'id="moving"' : ''} transform="translate(${left} ${y})">
        <path d="M0 0h${span}" stroke="currentColor" stroke-width="5" ${m.lost ? 'stroke-dasharray="14 8"' : ''}/>
        <path transform="translate(${span} 0) scale(${m.back ? -1 : 1} 1)" d="${m.lost ? 'M-11-11L11 11M-11 11L11-11' : 'M-23-12 0 0-23 12Z'}" stroke-width="5" stroke="currentColor" fill="currentColor"/>
        ${m.both ? '<path d="M23 -12 0 0 23 12Z" fill="currentColor"/>' : ''}</g></g>`;
      })
      .join('');
    const slots = win
      ? Array.from({ length: 8 }, (_, i) => {
          const start = (win.base - 1) / 100,
            x = 180 + i * 156;
          const c = i < start ? 'var(--accent)' : i < start + win.width ? 'var(--tcp)' : 'var(--border2)';
          return `<g><rect x="${x}" y="786" width="143" height="70" rx="12" stroke="${c}" fill="${c}" fill-opacity=".13" stroke-width="3"/>
        <text x="${x + 71}" y="832" class="code" fill="${c}">${i < start ? '✓ ' : i < win.end ? '• ' : ''}${i + 1}</text></g>`;
        }).join('')
      : '';
    root.innerHTML = `<svg viewBox="0 0 1600 900">${lines}${arrows}${slots}</svg>`;
    const moving = root.querySelector('#moving');
    if (!moving) return null;
    const origin = moving.getAttribute('transform');
    return { ms: 1650, draw: (f) => moving.setAttribute('transform', origin + ' scale(' + f + ' 1)') };
  };
})(NetViz);
