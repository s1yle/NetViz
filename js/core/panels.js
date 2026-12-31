// @ts-check
(function (N) {
  const { $, esc, icon, pad, engine: E } = N,
    ui = (N.ui = {
      tab: 'explain',
      card: 0,
      question: 0,
      table: 'PC1',
      arrived: true,
      changed: false,
      inspect: 'current',
    });
  const terms = (s) =>
    esc(s).replace(
      /\[\[([^\]]+)\]\]/g,
      (_, term) => '<button class="term" data-term="' + term + '">' + term + '</button>'
    );
  const changes = (now, old) => (old !== undefined && JSON.stringify(now) !== JSON.stringify(old) ? 'changed' : '');
  const meta = (label, i, n) => `<div class="eyebrow">${label} ${pad(i + 1)} <span>/ ${pad(n)}</span></div>`;
  function stateTables() {
    const i = E.index,
      steps = N.current.steps,
      old = i ? steps[i - 1].state : {};
    const state = ui.arrived || !i ? steps[i].state : old;
    return Object.entries(state)
      .map(([title, table]) => {
        const before = old[title] || {};
        if (title === 'ARP 缓存表') {
          const key = ui.table,
            rows = Array.isArray(table[key]) ? table[key] : [];
          return `<section class="state"><div class="state-title">${icon('db', 17)}<b>ARP 缓存表</b>
          <div class="mini">${Object.keys(table)
            .map((k) => `<button class="${k === key ? 'selected' : ''}" data-table="${esc(k)}">${esc(k)}</button>`)
            .join('')}</div></div>
          <table class="arp-cache"><thead><tr><th>IP 地址</th><th>MAC 地址</th></tr></thead><tbody>
          ${rows.length ? rows.map((r, j) => `<tr class="${i && changes(r, (before[key] && before[key][j]) || null)}">${r.map((v) => '<td>' + esc(v) + '</td>').join('')}</tr>`).join('') : '<tr><td colspan="2"><div class="empty">' + icon('inbox', 30) + '暂无缓存记录</div></td></tr>'}
          </tbody></table></section>`;
        }
        return `<section class="state"><div class="state-title">${icon('db', 17)}<b>${esc(title)}</b></div><div class="pairs">
        ${Object.entries(table)
          .map(
            ([key, v]) =>
              `<div class="${changes(v, before[key])}"><span>${esc(key)}</span><strong>${esc(v)}</strong></div>`
          )
          .join('')}
      </div></section>`;
      })
      .join('');
  }
  function explain() {
    const i = E.index,
      steps = N.current.steps,
      s = steps[i];
    const details = N.teacher
      ? '<button class="secondary" data-action="reveal">' + icon('text') + ' 显示本步讲解</button>'
      : '<p class="copy">' + terms(s.explain) + '</p>';
    return `${meta('STEP', i, steps.length)}<h2>${esc(s.title)}</h2>
      <div id="description">${details}</div>
      <div id="snapshot">${stateTables()}</div>
      ${s.hint && !N.teacher ? `<details class="hint"><summary><span>${icon('bulb', 19)}想一想${icon('down', 16)}</span>${esc(s.hint[0])}</summary><p>${esc(s.hint[1])}</p></details>` : ''}
      ${s.note && !N.teacher ? '<p class="note">' + icon('info', 16) + esc(s.note) + '</p>' : ''}
      ${i === steps.length - 1 ? '<button class="primary" data-stage="practice">进入交互实践 ' + icon('arrow') + '</button>' : ''}`;
  }
  function packet() {
    const sc = N.current,
      steps = sc.steps,
      target = ui.inspect;
    const layer = target.startsWith('layer'),
      flight = target.startsWith('flight');
    const index = target === 'current' || layer || flight ? E.index : +target;
    const step = steps[index];
    const packets = step.packets || [];
    const active = flight ? +target.slice(6) : packets.length - 1;
    const data = layer
      ? sc.layout.fields[+target.slice(5)]
      : (packets[active] && packets[active].inspector) || step.inspector;
    const selector =
      packets.length > 1 && packets.some((p) => p.inspector)
        ? '<div class="choices packet-choice">' +
          packets
            .map(
              (p, i) =>
                '<button data-part="flight' +
                i +
                '" class="' +
                (i === active ? 'selected' : '') +
                '">' +
                (i + 1) +
                ' · ' +
                esc(p.label) +
                '</button>'
            )
            .join('') +
          '</div>'
        : '';

    const old =
      active > 0 && packets[active - 1].inspector
        ? packets[active - 1].inspector
        : index && !layer
          ? steps[index - 1].inspector
          : null;
    if (!data) {
      const next = steps.findIndex((s, i) => i > index && s.inspector);
      return (
        meta('STEP', index, steps.length) +
        '<h2>当前没有报文</h2><p class="copy">这一步没有可检查的报文。可跳到有报文的步骤查看字段。</p>' +
        (next < 0
          ? ''
          : '<button class="secondary" data-jump="' +
            next +
            '">查看第 ' +
            (next + 1) +
            ' 步报文 ' +
            icon('arrow') +
            '</button>')
      );
    }
    return (
      meta('STEP', index, steps.length) +
      selector +
      '<h2>' +
      esc(data.layer) +
      '</h2><div class="inspect">' +
      data.fields
        .map((f) => {
          const prev = old && old.fields.find((p) => p.name === f.name);
          const difference = prev && String(prev.value) !== String(f.value);
          const before = difference ? '<small class="previous">原值 ' + esc(prev.value) + '</small>' : '';
          return `<div class="${difference || f.changed ? 'changed' : ''}"><div>${esc(f.name)}<b>${esc(f.value)}</b></div>${before}<small>${esc(f.note || '')}</small></div>`;
        })
        .join('') +
      '</div><p class="note">' +
      icon('info', 16) +
      '左侧亮条标出相对上一份报文有变化的字段。</p>'
    );
  }
  function paramControl(p, small = false) {
    const selected = N.params[p.id],
      active = p.options.findIndex((o) => o.id === selected);
    const attrs = 'aria-label="' + esc(p.label) + '" data-param="' + p.id + '"';
    const options = p.options
      .map((o) => `<option value="${esc(o.id)}" ${o.id === selected ? 'selected' : ''}>${esc(o.label)}</option>`)
      .join('');
    if (small) return '<label>' + esc(p.label) + '<select ' + attrs + '>' + options + '</select></label>';
    let control =
      '<div class="choices">' +
      p.options
        .map(
          (o) =>
            `<button class="${o.id === selected ? 'selected' : ''}" data-option="${p.id}" data-value="${esc(o.id)}">${esc(o.label)}</button>`
        )
        .join('') +
      '</div>';
    if (p.type === 'slider')
      control = `<input type="range" ${attrs} min="0" max="${p.options.length - 1}" step="1" value="${active}"><strong>${esc(p.options[active].label)}</strong>`;
    if (p.type === 'text')
      control = `<input class="input" ${attrs} list="allowed" value="${esc(p.options[active].label)}"><datalist id="allowed">${p.options.map((o) => '<option value="' + esc(o.label) + '"></option>').join('')}</datalist><small>可选 ${p.options.map((o) => esc(o.label)).join('、')}</small><small class="error" role="alert"></small>`;
    return `<div class="param"><b>${esc(p.label)}</b>${control}</div>`;
  }
  function lab() {
    const sc = N.current;
    return `<div class="row"><h2>实验参数</h2><button class="link" data-action="default">${icon('reset', 15)}恢复默认</button></div>
      ${ui.changed ? '<div class="notice">参数已变更，动画已回到第 1 步。</div>' : ''}
      ${sc.params.map((p) => paramControl(p)).join('')}
      ${sc.presets && sc.presets.length ? '<h3>实验预设</h3><div class="presets">' + sc.presets.map((p, i) => '<button data-preset="' + i + '">' + esc(p.label) + '</button>').join('') + '</div>' : ''}
      <div class="hint"><b>${icon('bulb')}预期结果</b><p>${esc(sc.expected)}</p></div>
      <button class="primary" data-action="run">${icon('play')}播放实验</button>
      <button class="secondary" data-tab="quiz">动手做题 ${icon('arrow')}</button>`;
  }
  function quiz(concept) {
    const sc = N.current,
      list = concept ? sc.concepts : sc.quiz,
      i = concept ? ui.card : ui.question,
      item = list[i];
    const q = 'check' in item ? item.check : item;
    const answers = N.store.course().answers;
    const page = concept ? 'card' : 'question';
    const head = concept
      ? `<h2>${esc(sc.concepts[i].title)}</h2><p class="copy">${terms(item.explain)}</p>`
      : `<h2>实践题</h2><div class="score">已答对 ${sc.quiz.filter((v) => answers[v.id]).length} / ${list.length} 题</div>`;
    const action =
      i + 1 < list.length
        ? 'data-' + page + '="' + (i + 1) + '"'
        : concept
          ? 'data-stage="animate"'
          : 'data-action="review"';
    const label = i + 1 < list.length ? (concept ? '下一张' : '下一题') : concept ? '观看动画' : '查看待补清单';
    return `<div class="row">${meta(concept ? '知识点' : '练习', i, list.length)}
      <div class="pages">${list.map((v, k) => `<button class="${i === k ? 'selected' : ''}" data-${page}="${k}">${answers['check' in v ? v.check.id : v.id] ? '✓' : k + 1}</button>`).join('')}</div></div>
      ${head}${N.quiz.html(q, page)}
      <div class="row tail">${i ? '<button data-' + page + '="' + (i - 1) + '">' + icon('left') + '上一' + (concept ? '张' : '题') + '</button>' : ''}
      <button class="link" ${action}>${label}${icon('right')}</button></div>
      ${concept ? '<details class="goals"><summary>学习目标</summary>' + sc.meta.goals.map((g) => '<p>' + esc(g) + '</p>').join('') + '</details>' : ''}`;
  }
  function render() {
    const sc = N.current,
      tab = ui.tab;
    const practice = ['quiz', 'lab'].includes(tab);
    document.querySelectorAll('#tabs button').forEach((b) => {
      if (!(b instanceof HTMLElement)) return;
      b.hidden = b.dataset.tab === 'lab' && !sc.params;
      b.classList.toggle('selected', b.dataset.tab === tab);
      b.setAttribute('aria-pressed', String(b.dataset.tab === tab));
    });
    document.querySelectorAll('#stages button').forEach((b) => {
      if (!(b instanceof HTMLElement)) return;
      const selected = b.dataset.stage === (practice ? 'practice' : tab === 'concept' ? 'concept' : 'animate');
      b.classList.toggle('selected', selected);
      b.setAttribute('aria-pressed', String(selected));
    });
    $('#slots').innerHTML =
      tab === 'lab'
        ? sc.params
            .filter((p) => ['attach', 'link'].includes(p.type))
            .map((p) => paramControl(p, true))
            .join('')
        : '';
    $('#panel').innerHTML =
      tab === 'lab' ? lab() : tab === 'explain' ? explain() : tab === 'packet' ? packet() : quiz(tab === 'concept');
    $('#panel').scrollTop = 0;
    drawerTitle();
  }
  function drawerTitle() {
    $('#drawer').innerHTML = icon('text') + '<b>' + esc(N.current.steps[E.index].title) + '</b>' + icon('up');
  }
  function open(tab, inspect = 'current', expand = true) {
    ui.tab = tab === 'lab' && !N.current.params ? 'quiz' : tab;
    ui.inspect = inspect;
    if (['concept', 'quiz', 'lab'].includes(ui.tab)) E.pause();
    if (expand) document.body.classList.add('drawer-open');
    render();
  }
  N.on('step', () => {
    if (E.index !== 0 && ui.changed) {
      ui.changed = false;
      const notice = $('.notice');
      if (notice) notice.remove();
    }
    ui.arrived = false;
    ui.inspect = 'current';
    if (['explain', 'packet'].includes(ui.tab)) render();
    else drawerTitle();
  });
  N.on('arrive', () => {
    ui.arrived = true;
    if ($('#snapshot')) $('#snapshot').innerHTML = stateTables();
  });
  N.panels = { open, render, terms, stateTables };
})(NetViz);
