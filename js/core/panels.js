// @ts-check
(function (N) {
  const { $, esc, icon, engine: E } = N,
    ui = (N.ui = {
      tab: 'explain',
      card: 0,
      sec: 0,
      question: 0,
      table: 'PC1',
      arrived: true,
      changed: false,
      ran: false,
      inspect: 'current',
      diag: null,
      draft: {},
      revealed: {},
      cli: null,
      cliIndex: 0,
    });
  const STAGES = { concept: ['concept'], animate: ['explain', 'packet'], practice: ['lab', 'diag', 'cli', 'quiz'] };
  const STAGE_OF = {
    concept: 'concept',
    explain: 'animate',
    packet: 'animate',
    lab: 'practice',
    diag: 'practice',
    cli: 'practice',
    quiz: 'practice',
  };
  const observing = () => !!ui.diag && (ui.diag.phase === 'observe' || ui.diag.phase === 'cause');
  const terms = (s) =>
    esc(s).replace(
      /\[\[([^\]]+)\]\]/g,
      (_, term) => '<button class="term" data-term="' + term + '">' + term + '</button>'
    );
  function block([kind, a, b, caption]) {
    if (kind === 'p') return `<p class="copy">${terms(a)}</p>`;
    if (kind === 'ul') return `<ul class="points">${a.map((t) => `<li>${terms(t)}</li>`).join('')}</ul>`;
    if (kind === 'table')
      return `<table><thead><tr>${a.map((h) => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${b
        .map((row) => `<tr>${row.map((cell) => `<td>${terms(cell)}</td>`).join('')}</tr>`)
        .join('')}</tbody></table>`;
    if (kind === 'note') return `<p class="note">${icon('info', 16)}${terms(a)}</p>`;
    if (kind === 'code') return `<pre class="sample">${esc(a)}</pre>`;
    if (kind === 'figure') {
      const layout = N.current.layout;
      const draw = layout && layout.kind === a ? N.figures[a] : null;
      if (!draw) return '';
      const at = b < 0 && layout.points ? layout.points.length - 1 : b;
      return `<figure class="fig"><div class="structure">${draw(layout, at)}</div>${caption ? `<figcaption>${esc(caption)}</figcaption>` : ''}</figure>`;
    }
    return '';
  }
  function reader() {
    const sc = N.current,
      n = sc.concepts.length;
    return `<div class="reader-head">
      <div class="reader-meta">
        <div class="eyebrow">知识讲解 <span>/ ${n} 个知识点</span>${sc.meta.level ? `<em class="level">难度 · ${esc(sc.meta.level)}</em>` : ''}</div>
        <ul class="goal-list">${sc.meta.goals.map((g) => `<li>${esc(g)}</li>`).join('')}</ul>
      </div>
      <div class="sections">${sc.concepts.map((c, i) => `<button data-sec="${i}"><i>${i + 1}</i>${esc(c.title)}</button>`).join('')}</div>
    </div>
    <div class="reader-body">${sc.concepts
      .map(
        (c, i) => `<section class="sec" id="sec-${i}">
        <h3><i>${i + 1}</i>${esc(c.title)}</h3>
        <p class="lead">${terms(c.explain)}</p>
        ${(c.body || []).map(block).join('')}
      </section>`
      )
      .join('')}
      <button class="primary" data-stage="animate">${icon('playBox')}观看动画演示</button>
    </div>`;
  }
  function mountReader() {
    const root = $('#reader');
    root.innerHTML = reader();
    root.dataset.course = N.current.meta.id;
    root.dataset.key = N.current.key;
    root.querySelectorAll('.fig [data-inspect], .fig [data-jump]').forEach((el) => {
      el.removeAttribute('data-inspect');
      el.removeAttribute('data-jump');
    });
    root.querySelectorAll('.fig .current').forEach((el) => el.classList.remove('current'));
    const body = root.querySelector('.reader-body');
    body.addEventListener('scroll', spy, { passive: true });
    body.scrollTop = 0;
    ui.sec = 0;
    fitFigures();
  }
  function fitFigures() {
    $('#reader')
      .querySelectorAll('.fig .structure')
      .forEach((el) => el.querySelector('svg') && N.unit(el));
  }
  new ResizeObserver(fitFigures).observe($('#reader'));
  function syncSection() {
    const root = $('#reader');
    root.querySelectorAll('.sections button').forEach((b, i) => b.classList.toggle('selected', i === ui.sec));
    root.querySelectorAll('.sec').forEach((s, i) => s.classList.toggle('current', i === ui.sec));
  }
  let settling = 0;
  function gotoSection(i = ui.sec) {
    const body = $('#reader .reader-body'),
      sec = body && body.querySelector('#sec-' + i);
    if (!sec) return;
    ui.sec = i;
    syncSection();
    settling = Date.now();
    body.scrollTop = sec.offsetTop - 8;
  }
  function spy() {
    const body = $('#reader .reader-body');
    if (!body || Date.now() - settling < 350) return;
    const secs = body.querySelectorAll('.sec');
    let at = 0;
    secs.forEach((s, k) => {
      if (s.offsetTop - body.scrollTop <= 120) at = k;
    });
    if (body.scrollTop + body.clientHeight >= body.scrollHeight - 2) at = secs.length - 1;
    if (at !== ui.sec) {
      ui.sec = at;
      syncSection();
    }
  }
  const changes = (now, old) => (old !== undefined && JSON.stringify(now) !== JSON.stringify(old) ? 'changed' : '');
  const meta = (label, i, n) =>
    label === 'STEP'
      ? `<div class="eyebrow">第 ${i + 1} 步 <span>/ 共 ${n} 步</span></div>`
      : `<div class="eyebrow">${label} ${i + 1} <span>/ ${n}</span></div>`;
  function openCells() {
    return (N.fills[N.current.meta.id] || [])
      .filter((f) => !ui.revealed[f.id])
      .flatMap((f) => N.practice.fillCells(N.current, f));
  }
  function stateTables(cells = null, index = E.index) {
    const i = index,
      steps = N.current.steps,
      old = i ? steps[i - 1].state : {};
    const state = index !== E.index || ui.arrived || !i ? steps[i].state : old;
    const holeAt = (id) => (cells ? cells.find((c) => c.id === id) : null);
    const value = (id, v) => {
      const hole = holeAt(id);
      if (!hole) return esc(v);
      return (
        `<span class="hole"><input class="input" data-cell="${esc(id)}" value="${esc(ui.draft[id] || '')}" aria-label="待填单元格" autocomplete="off" maxlength="120">` +
        (hole.suffix ? `<i>${esc(hole.suffix)}</i>` : '') +
        '</span>'
      );
    };
    return Object.entries(state)
      .map(([title, table]) => {
        const before = old[title] || {};
        if (title === 'ARP 缓存表') {
          const locked = cells && cells.find((c) => c.table === title);
          const key = locked ? locked.key : ui.table,
            rows = Array.isArray(table[key]) ? table[key] : [];
          return `<section class="state"><div class="state-title">${icon('db', 17)}<b>ARP 缓存表</b>
          ${
            locked
              ? ''
              : `<div class="mini">${Object.keys(table)
                  .map((k) => `<button class="${k === key ? 'selected' : ''}" data-table="${esc(k)}">${esc(k)}</button>`)
                  .join('')}</div>`
          }</div>
          <table class="arp-cache"><thead><tr><th>IP 地址</th><th>MAC 地址</th></tr></thead><tbody>
          ${rows.length ? rows.map((r, j) => `<tr class="${i && changes(r, (before[key] && before[key][j]) || null)}">${r.map((v, c) => '<td>' + value([i, title, key, j, c].join('|'), v) + '</td>').join('')}</tr>`).join('') : '<tr><td colspan="2"><div class="empty">' + icon('inbox', 30) + '暂无缓存记录</div></td></tr>'}
          </tbody></table></section>`;
        }
        return `<section class="state"><div class="state-title">${icon('db', 17)}<b>${esc(title)}</b></div><div class="pairs">
        ${Object.entries(table)
          .map(([key, v]) => {
            const id = [i, title, key, '', ''].join('|');
            return `<div class="${holeAt(id) ? '' : changes(v, before[key])}"><span>${esc(key)}</span><strong>${value(id, v)}</strong></div>`;
          })
          .join('')}
      </div></section>`;
      })
      .join('');
  }
  function resultTables() {
    const fills = (N.fills[N.current.meta.id] || []).filter((f) => !ui.revealed[f.id]);
    const cells = fills.flatMap((f) => N.practice.fillCells(N.current, f));
    const last = N.current.steps.length - 1;
    const earlier = [...new Set(cells.map((c) => c.step))].filter((at) => at !== last).sort((a, b) => a - b);
    return [
      stateTables(cells.filter((c) => c.step === last), last),
      ...earlier.map(
        (at) =>
          `<h3>第 ${at + 1} 步 · ${esc(N.current.steps[at].title)}</h3>` +
          stateTables(cells.filter((c) => c.step === at), at)
      ),
    ].join('');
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
      fields(data, old) +
      '<p class="note">' +
      icon('info', 16) +
      '左侧亮条标出相对上一份报文有变化的字段。</p>'
    );
  }
  function fields(data, old) {
    return (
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
      '</div>'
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
      control = `<input class="input" ${attrs} list="allowed-${esc(p.id)}" value="${esc(p.options[active].label)}"><datalist id="allowed-${esc(p.id)}">${p.options.map((o) => '<option value="' + esc(o.label) + '"></option>').join('')}</datalist><small>可选 ${p.options.map((o) => esc(o.label)).join('、')}</small><small class="error" role="alert"></small>`;
    return `<div class="param"><b>${esc(p.label)}</b>${control}</div>`;
  }
  function lab() {
    const sc = N.current;
    const cells = ui.ran ? openCells() : [];
    const result = !ui.ran
      ? '<p class="note">' + icon('info', 16) + '播放实验后揭晓结果</p>'
      : cells.length
        ? `<div id="result"><h3>实际结果</h3><div id="snapshot">${resultTables()}</div>
      <form class="question" data-where="fill"><p class="note">${icon('info', 16)}根据刚才的实验现象填写空格，全部填对后揭晓实际值。</p>
      <div class="feedback" aria-live="polite"></div><button class="primary" type="submit">提交填写</button></form></div>`
        : `<div id="result"><h3>实际结果</h3><div id="snapshot">${resultTables()}</div>
      <div class="hint"><b>${icon('bulb')}预期结果</b><p>${esc(sc.expected)}</p></div></div>`;
    return `<div class="row"><h2>实验参数</h2><button class="link" data-action="default">${icon('reset', 15)}恢复默认</button></div>
      ${ui.changed ? '<div class="notice">参数已变更，动画已回到第 1 步。</div>' : ''}
      ${sc.params.map((p) => paramControl(p)).join('')}
      ${sc.presets && sc.presets.length ? '<h3>实验预设</h3><div class="presets">' + sc.presets.map((p, i) => '<button data-preset="' + i + '">' + esc(p.label) + '</button>').join('') + '</div>' : ''}
      ${result}
      <button class="primary" data-action="run">${icon('play')}播放实验</button>
      <button class="secondary" data-tab="quiz">动手做题 ${icon('arrow')}</button>`;
  }
  function diag() {
    const sc = N.current;
    const d = ui.diag;
    if (!d) {
      return `<div class="row"><h2>排错挑战</h2></div>
      <p class="copy">工具会先把实验跑完，只留下现象。你要判断病因、把参数改回正确值，再跑一次验证。</p>
      <button class="primary" data-action="diagnose">${icon('pulse')}开始排错</button>`;
    }
    const fault = (N.faults[sc.meta.id] || []).find((f) => f.id === d.id);
    const swap = '<button class="link" data-action="newFault">' + icon('reset', 15) + '换一题</button>';
    if (d.phase === 'done') {
      return `<div class="row"><h2>已修好</h2>${swap}</div>
      <div id="result"><h3>实际结果</h3><div id="snapshot">${stateTables()}</div>
      <div class="hint"><b>${icon('bulb')}预期结果</b><p>${esc(sc.expected)}</p></div></div>
      <button class="secondary" data-action="diagnose">再来一题</button>`;
    }
    if (d.phase === 'fix') {
      return `<div class="row"><h2>修复</h2>${swap}</div>
      <p class="copy">${terms(fault.cause.explain)}</p>
      ${ui.changed ? '<div class="notice">参数已变更，动画已回到第 1 步。</div>' : ''}
      ${d.failed ? '<p class="note">' + icon('info', 16) + '实验仍未恢复正常，再检查一下参数。</p>' : ''}
      <button class="primary" data-action="run">${icon('play')}播放实验验证</button>
      <button class="secondary" data-action="quitDiag">放弃这题</button>`;
    }
    const evidence = sc.steps
      .map((s, i) => (s.inspector ? `<button class="secondary" data-evidence="${i}">第 ${i + 1} 步报文</button>` : ''))
      .join('');
    return `<div class="row"><h2>观察现象</h2>${swap}</div>
      <p class="copy">实验已经跑完，参数已隐藏。观察舞台与下方状态表，判断问题出在哪里。</p>
      <div id="snapshot">${stateTables()}</div>
      ${evidence ? '<h3>证据</h3><div class="presets">' + evidence + '</div>' : ''}
      <h3>病因判断</h3>${N.quiz.html(fault.cause, 'diag')}
      <button class="secondary" data-action="quitDiag">放弃这题</button>`;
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
      ? `<p class="qfrom">${icon('book', 15)}${esc(sc.concepts[i].title)}</p>`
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
      <button class="link" ${action}>${label}${icon('right')}</button></div>`;
  }
  function cliTask() {
    const list = N.current.cli || [];
    const i = Math.min(ui.cliIndex || 0, Math.max(0, list.length - 1));
    return list[i] || null;
  }
  function cliSession() {
    const task = cliTask();
    if (!task) return null;
    const key = N.current.meta.id + '|' + task.id;
    if (!ui.cli || ui.cli.key !== key) ui.cli = { key, session: N.cli.create(task) };
    return ui.cli.session;
  }
  function cliLog(session) {
    return session.history
      .map((entry) => {
        const head = `<div class="cli-line"><span class="cli-prompt">${esc(entry.prompt)}</span><span>${esc(entry.line)}</span></div>`;
        const out = (entry.lines || [])
          .map((l) => `<div class="cli-out${entry.error ? ' error' : ''}">${esc(l)}</div>`)
          .join('');
        return head + out;
      })
      .join('');
  }
  function cli() {
    const sc = N.current,
      tasks = sc.cli || [],
      task = cliTask(),
      session = cliSession();
    if (!task || !session) return '';
    const results = N.cli.checks(session);
    const done = results.length > 0 && results.every((c) => c.ok);
    return `<div class="row"><h2>命令行练习</h2><button class="link" data-action="cliReset">${icon('reset', 15)}重置任务</button></div>
      ${tasks.length > 1 ? '<div class="choices cli-tasks">' + tasks.map((t, i) => `<button class="${i === (ui.cliIndex || 0) ? 'selected' : ''}" data-cli-task="${i}">${esc(t.title)}</button>`).join('') + '</div>' : ''}
      <p class="copy">${terms(task.brief)}</p>
      <p class="note">${icon('info', 16)}设备：${esc(task.device)}；本练习只支持任务列出的命令。</p>
      <div class="cli-term">
        <div class="cli-log" aria-live="polite">${cliLog(session) || '<p class="cli-empty">输入命令后按回车执行。</p>'}</div>
        <form class="cli-form" data-where="cli"><span class="cli-prompt">${esc(N.cli.prompt(session))}</span><input class="input" name="line" aria-label="命令输入" autocomplete="off" spellcheck="false" placeholder="输入命令"><button class="primary" type="submit">执行</button></form>
      </div>
      <h3>验收清单${done ? ' · 已完成' : ''}</h3>
      <ul class="cli-checks">${results.map((c) => `<li class="${c.ok ? 'ok' : ''}">${icon(c.ok ? 'check' : 'close', 15)}<span>${esc(c.label)}</span></li>`).join('')}</ul>
      ${task.effect ? '<button class="secondary" data-action="cliEffect">' + icon('play') + '观看效果（载入动画演示）</button>' : ''}`;
  }
  function cliExec(line) {
    const session = cliSession();
    if (!session) return;
    N.cli.exec(session, line);
    const results = N.cli.checks(session);
    if (results.length && results.every((c) => c.ok)) {
      const record = N.store.course();
      if (!record.cli) record.cli = {};
      if (!record.cli[session.task.id]) {
        record.cli[session.task.id] = true;
        N.store.save();
      }
    }
    render();
    focusCli();
  }
  function cliReset() {
    const session = cliSession();
    if (!session) return;
    N.cli.reset(session);
    render();
    focusCli();
  }
  function cliChoose(i) {
    ui.cliIndex = i;
    ui.cli = null;
    render();
    focusCli();
  }
  function focusCli() {
    const input = $('#panel .cli-form input');
    if (input instanceof HTMLElement) input.focus({ preventScroll: true });
  }
  function render() {
    const sc = N.current,
      tab = ui.tab,
      stage = STAGE_OF[tab];
    let visible = 0;
    document.querySelectorAll('#tabs button').forEach((b) => {
      if (!(b instanceof HTMLElement)) return;
      const t = b.dataset.tab || '';
      b.hidden =
        !STAGES[stage].includes(t) ||
        (t === 'lab' && (!sc.params || observing())) ||
        (t === 'diag' && !N.faults[sc.meta.id]) ||
        (t === 'cli' && !(sc.cli && sc.cli.length));
      if (!b.hidden) visible++;
      b.classList.toggle('selected', t === tab);
      b.setAttribute('aria-pressed', String(t === tab));
    });
    $('#tabs').toggleAttribute('data-single', visible === 1);
    document.querySelectorAll('#stages button').forEach((b) => {
      if (!(b instanceof HTMLElement)) return;
      const selected = b.dataset.stage === stage;
      b.classList.toggle('selected', selected);
      b.setAttribute('aria-pressed', String(selected));
    });
    $('#slots').innerHTML =
      stage === 'practice' && sc.params && !observing()
        ? sc.params
            .map((p) => {
              if (['attach', 'link'].includes(p.type) && !p.wire) return paramControl(p, true);
              const value = p.options.find((o) => o.id === N.params[p.id]).label;
              return `<span class="chip"><b>${esc(p.label)}</b>${esc(value)}</span>`;
            })
            .join('')
        : '';
    $('#panel').innerHTML =
      tab === 'lab'
        ? lab()
        : tab === 'diag'
          ? diag()
          : tab === 'explain'
            ? explain()
            : tab === 'packet'
              ? packet()
              : tab === 'cli'
                ? cli()
                : quiz(tab === 'concept');
    $('#panel').scrollTop = 0;
    const root = $('#reader');
    root.hidden = stage !== 'concept';
    $('#scene').hidden = stage === 'concept';
    $('.transport').hidden = stage !== 'animate';
    $('.boardfoot').hidden = stage === 'concept';
    if (stage === 'concept') {
      N.zoom(1);
      if (root.dataset.course !== sc.meta.id || root.dataset.key !== sc.key) mountReader();
      syncSection();
    }
    const hint = $('footer [data-action=keys]');
    hint.hidden = stage === 'concept';
    hint.innerHTML =
      icon('keyboard') +
      (stage === 'animate'
        ? '<kbd>空格</kbd>播放 / 暂停 <kbd>←</kbd><kbd>→</kbd>步进'
        : '<kbd>R</kbd>重跑实验 <kbd>P</kbd>播放 / 暂停 <kbd>,</kbd><kbd>.</kbd>步进');
    drawerTitle();
  }
  function drawerTitle() {
    const title =
      STAGE_OF[ui.tab] === 'concept' ? N.current.concepts[ui.card].title : N.current.steps[E.index].title;
    $('#drawer').innerHTML = icon('text') + '<b>' + esc(title) + '</b>' + icon('up');
  }
  function open(tab, inspect = 'current', expand = true) {
    const sc = N.current;
    if (tab === 'lab' && (!sc.params || observing())) tab = sc.params ? 'diag' : 'quiz';
    if (tab === 'diag' && !N.faults[sc.meta.id]) tab = sc.params ? 'lab' : 'quiz';
    if (tab === 'cli' && !(sc.cli && sc.cli.length)) tab = sc.params ? 'lab' : 'quiz';
    ui.tab = tab;
    ui.inspect = inspect;
    if (STAGE_OF[ui.tab] !== 'animate') E.pause();
    if (expand) document.body.classList.add('drawer-open');
    render();
  }
  const stage = (key, expand = key === 'practice') => {
    if (key === 'practice') ui.ran = false;
    open(STAGES[key][0], 'current', expand);
    if (key !== 'concept') E.redraw();
  };
  N.on('step', () => {
    if (E.index !== 0 && ui.changed) {
      ui.changed = false;
      const notice = $('.notice');
      if (notice) notice.remove();
    }
    ui.arrived = false;
    ui.inspect = 'current';
    if (STAGE_OF[ui.tab] === 'animate') render();
    else drawerTitle();
  });
  N.on('arrive', () => {
    ui.arrived = true;
    if ($('#snapshot')) $('#snapshot').innerHTML = ui.ran && ui.tab === 'lab' ? resultTables() : stateTables();
  });
  N.panels = {
    open,
    stage,
    render,
    terms,
    stateTables,
    resultTables,
    gotoSection,
    fields,
    openCells,
    observing,
    cliExec,
    cliReset,
    cliChoose,
    cliTask,
    stageOf: () => STAGE_OF[ui.tab],
    console: () => STAGE_OF[ui.tab] === 'practice' && !observing(),
  };
})(NetViz);
