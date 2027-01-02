// @ts-check
(function (N) {
  const { $, esc, icon, engine: E, store, panels, library: L, ui } = N;
  const narrow = () => window.innerWidth <= 1100;
  const body = document.body;
  const classes = body.classList;
  const chaptersClosed = new Set();
  const sc = () => N.current;
  const predKey = (i) => sc().key + ':' + i;
  const zoom = N.zoom;
  const PLAYBACK = ['reset', 'prev', 'next', 'play', 'repeat'];
  const KEYS = {
    animate: { Space: 'play', ArrowLeft: 'prev', ArrowRight: 'next' },
    practice: { KeyR: 'run', KeyP: 'play', Comma: 'prev', Period: 'next' },
  };
  const locked = (action) => {
    if (!PLAYBACK.includes(action)) return false;
    const stage = panels.stageOf();
    if (stage === 'animate') return false;
    return stage !== 'practice' || action === 'reset' || action === 'repeat';
  };
  function moduleCourses(id) {
    return Object.values(N.scenarios).filter(({ meta: m }) => (m.module || 'net') === id);
  }
  function moduleStats(mod) {
    const list = moduleCourses(mod.id),
      chapters = [];
    list.forEach(({ meta: m }) => {
      if (!chapters.includes(m.chapter)) chapters.push(m.chapter);
    });
    const done = list.filter(({ meta: m }) => store.course(m.id).done).length;
    const started = list.some(({ meta: m }) => {
      const c = store.course(m.id);
      return (
        c.done ||
        c.step > 0 ||
        c.wrong.length > 0 ||
        Object.keys(c.answers).length > 0 ||
        Object.keys(c.predict).length > 0 ||
        Object.keys(c.diag).length > 0 ||
        Object.keys(c.tables).length > 0 ||
        Object.keys(c.cli || {}).length > 0
      );
    });
    return { list, chapters, done, started, total: list.length };
  }
  function renderHome() {
    const host = $('#modules');
    if (!host) return;
    host.innerHTML = Object.values(N.modules)
      .map((mod) => {
        const st = moduleStats(mod),
          pct = st.total ? Math.round((100 * st.done) / st.total) : 0,
          empty = !st.total,
          preview = mod.status === 'preview' || empty,
          cta = empty ? '即将开放' : st.started ? '继续学习' : '开始学习',
          level = mod.level ? `<span class="module-level">难度 · ${esc(mod.level)}</span>` : '',
          advice = mod.advice ? `<span class="module-advice">${icon('info', 15)}<span>${esc(mod.advice)}</span></span>` : '';
        return `<button type="button" class="module-card${empty ? ' empty' : ''}" data-module="${esc(mod.id)}" style="--proto: var(--${esc(mod.color || 'ip')})" aria-label="${esc(mod.order)} ${esc(mod.title)}，${mod.level ? '难度' + esc(mod.level) + '，' : ''}${st.total} 课时，${cta}"${empty ? ' disabled' : ''}>
          <span class="module-top"><span class="module-order">${esc(mod.order)}</span><span class="module-badge${preview ? ' preview' : ''}">${esc(empty ? '筹备中' : mod.badge || '')}</span></span>
          <span class="module-icon">${icon(mod.icon || 'book', 28)}</span>
          <span class="module-title-row"><span class="module-title">${esc(mod.title)}</span>${level}</span>
          <span class="module-tagline">${esc(mod.tagline || '')}</span>
          <span class="module-desc">${esc(mod.desc || '')}</span>
          ${advice}
          <span class="module-stats"><span><b>${st.chapters.length}</b> 个章节</span><span><b>${st.total}</b> 课时</span><span><b>${st.done}</b> 已完成</span></span>
          <span class="module-bar" aria-hidden="true"><i style="width:${pct}%"></i></span>
          <span class="module-cta">${cta}${empty ? '' : icon('arrow', 17)}</span>
        </button>`;
      })
      .join('');
  }
  function showHome(focusId) {
    if (sc()) E.pause();
    L.close();
    classes.remove('drawer-open', 'nav-open');
    classes.add('view-home');
    delete body.dataset.module;
    const home = $('#home');
    if (home) {
      home.hidden = false;
      home.scrollTop = 0;
    }
    document.title = 'NetViz · 网络与通信可视化';
    renderHome();
    if (focusId) {
      const card = document.querySelector('#modules [data-module="' + focusId + '"]');
      if (card instanceof HTMLElement) card.focus({ preventScroll: true });
    }
  }
  function enterModule(id) {
    if (!N.modules[id]) return;
    const first = moduleCourses(id)[0];
    if (first) load(first.meta.id);
  }
  function navigation() {
    const mod = N.modules[N.module] || Object.values(N.modules)[0];
    if (!mod) return;
    const list = moduleCourses(mod.id),
      chapters = [];
    list.forEach(({ meta: m }) => {
      if (!chapters.includes(m.chapter)) chapters.push(m.chapter);
    });
    const info = $('#moduleInfo');
    if (info) {
      info.style.setProperty('--proto', 'var(--' + (mod.color || 'ip') + ')');
      info.innerHTML = `<span class="mod-order">${esc(mod.order)}</span><b>${esc(mod.title)}</b><small>${chapters.length} 个章节 · ${list.length} 课时${mod.level ? ` · <em class="mod-level">难度 ${esc(mod.level)}</em>` : ''}</small><button class="mod-switch" data-action="home" title="退出当前模块，返回模块选择">切换模块</button>`;
    }
    const groups = new Map();
    list.forEach(({ meta: m }) => {
      if (!groups.has(m.chapter)) groups.set(m.chapter, []);
      groups.get(m.chapter).push(m);
    });
    $('#chapters').innerHTML = Array.from(groups, ([title, items], i) => {
      const key = mod.id + ':' + i,
        closed = chaptersClosed.has(key);
      return `<section><button class="chapter" data-chapter="${esc(key)}" aria-expanded="${!closed}"><span>${N.pad(i + 1)}</span>${esc(title)}${icon('down', 15)}</button>
       <div ${closed ? 'hidden' : ''}>${items.map((m) => `<button class="lesson ${m.id === sc().meta.id ? 'selected' : ''}" data-course="${m.id}" ${m.id === sc().meta.id ? 'aria-current="page"' : ''}>${icon(m.icon || 'book', 17)}<span>${esc(m.title)}</span>${m.level ? `<em class="lv lv-${esc(m.level)}">${esc(m.level)}</em>` : ''}<i></i></button>`).join('')}</div></section>`;
    }).join('');
    progress();
  }
  function progress() {
    const all = Object.keys(N.scenarios);
    const ids = all.filter((k) => !N.module || (N.scenarios[k].meta.module || 'net') === N.module);
    const pct = ids.length ? Math.round((100 * ids.filter((k) => store.course(k).done).length) / ids.length) : 0;
    $('#progress strong').textContent = pct + '%';
    $('#progress em').style.width = pct + '%';
    const wrong = all.reduce((num, k) => {
      const c = store.course(k);
      return (
        num +
        c.wrong.length +
        Object.values(c.predict).filter((v) => !v).length +
        Object.values(c.diag).filter((v) => !v.cause || !v.fixed).length +
        Object.values(c.tables).filter((v) => !v).length
      );
    }, 0);
    $('#wrongCount').textContent = wrong || '';
    document.querySelectorAll('.lesson').forEach((b) => {
      const c = store.course(b.getAttribute('data-course'));
      b.querySelector('i').innerHTML = c.done ? icon('check', 15) : b.classList.contains('selected') ? '<s></s>' : '';
    });
  }
  function header() {
    const { meta: m, proto, mode } = sc();
    $('#title').textContent = m.title;
    document.title = m.title + ' · NetViz';
    $('#reference').innerHTML = icon('book', 15) + esc(m.reference);
    const color = ['arp', 'tcp', 'ip', 'icmp', 'udp', 'http', 'dns'].includes(proto) ? proto : 'ip';
    body.style.setProperty('--proto', 'var(--' + color + ')');
    const name = { topology: '通信链路', sequence: '时间向下', structure: '结构图' }[mode];
    $('#legend').innerHTML =
      mode === 'topology'
        ? '<span><i></i>' + name + '</span><span>' + icon('mail', 16) + esc(m.legend || color.toUpperCase() + ' 报文') + '</span>'
        : mode === 'sequence'
          ? '<span>' + icon('down', 15) + name + '</span><span>' + icon('arrow', 16) + '当前消息</span>'
          : '<span>' + icon('layer', 16) + name + '</span>';
    if (sc().steps[0].window)
      $('#legend').innerHTML = '<span>✓ 已确认</span><span>• 已发送</span><span>紫框为窗口</span>';
  }
  function load(id, custom = null, at = null) {
    if (sc()) E.pause();
    const base = N.loadScenario(id),
      saved = store.course(id);
    N.module = N.moduleOf(base);
    body.dataset.module = N.module;
    classes.remove('view-home');
    const home = $('#home');
    if (home) home.hidden = true;
    N.params = Object.assign(N.defaults(base), custom || saved.params);
    N.current = N.build(base, N.params);
    saved.params = N.params;
    Object.assign(ui, {
      tab: 'concept',
      card: 0,
      sec: 0,
      question: 0,
      table: 'PC1',
      changed: false,
      ran: false,
      inspect: 'current',
      diag: null,
      draft: {},
      revealed: {},
      cli: null,
      cliIndex: 0,
    });
    classes.remove('drawer-open', 'nav-open');
    navigation();
    header();
    zoom(1);
    const i = at === null ? Math.min(saved.step, sc().steps.length - 1) : at;
    E.goTo(i, false, i > 0);
    panels.render();
  }
  function apply(params) {
    const base = N.loadScenario(sc().meta.id);
    const next = N.build(base, params);
    if (next.key === sc().key) return;
    N.params = params;
    store.course().params = params;
    N.current = next;
    ui.changed = true;
    ui.ran = false;
    ui.revealed = {};
    ui.draft = {};
    E.goTo(0);
    E.hold();
    panels.render();
  }
  function change(key, value) {
    const p = sc().params.find((p) => p.id === key);
    if (!p || !p.options.some((o) => o.id === value)) return;
    apply(Object.assign({}, N.params, { [key]: value }));
  }
  const faultOf = () => (N.faults[sc().meta.id] || []).find((f) => ui.diag && f.id === ui.diag.id);
  function startFault(fault) {
    const base = N.loadScenario(sc().meta.id);
    N.params = Object.assign(N.defaults(base), fault.values);
    N.current = N.build(base, N.params);
    Object.assign(ui, { diag: { id: fault.id, phase: 'observe', failed: false }, changed: false, ran: false });
    ui.revealed = {};
    ui.draft = {};
    E.repeat = false;
    $('[data-action=repeat]').setAttribute('aria-pressed', 'false');
    // 故障组合的步骤数可能少于当前停在的步骤：先归零引擎序号，避免 panel 渲染读到越界步骤
    E.index = 0;
    panels.open('diag');
    E.goTo(0, true);
  }
  function leaveDiag() {
    if (!ui.diag) return;
    ui.diag = null;
    apply(Object.assign(N.defaults(N.loadScenario(sc().meta.id)), store.course().params));
  }
  function diagnose() {
    const pool = N.faults[sc().meta.id] || [];
    if (!pool.length) return;
    const rest = pool.filter((f) => !ui.diag || f.id !== ui.diag.id);
    const list = rest.length ? rest : pool;
    startFault(list[Math.floor(Math.random() * list.length)]);
  }
  function toggle(id) {
    const p = sc().params.find((p) => p.id === id);
    if (!p) return;
    const at = p.options.findIndex((o) => o.id === N.params[id]);
    change(id, p.options[(at + 1) % p.options.length].id);
  }
  function gradeFill() {
    const groups = new Map();
    for (const cell of panels.openCells()) {
      if (!groups.has(cell.fill)) groups.set(cell.fill, []);
      groups.get(cell.fill).push(cell);
    }
    let wrong = 0;
    const record = store.course();
    for (const [id, list] of groups) {
      const result = N.practice.grade(list, ui.draft);
      wrong += result.wrong;
      if (result.ok) ui.revealed[id] = true;
      record.tables[id] = result.ok;
    }
    store.save();
    panels.render();
    if (wrong) L.toast('还有 ' + wrong + ' 格不对，再想想');
  }
  function timeline() {
    const n = sc().steps.length;
    $('#timeline').innerHTML = sc()
      .steps.map(
        (s, i) =>
          `<button class="${i < E.index ? 'past' : i === E.index ? 'now' : ''}" data-jump="${i}" title="${esc(s.title)}" ${i === E.index ? 'aria-current="step"' : ''}><i>${i < E.index ? icon('check', 15) : i + 1}</i><span>${esc(s.short || s.title)}</span></button>`
      )
      .join('');
    $('#timeline').classList.toggle('dense', n > 6);
    $('#counter').innerHTML = '步骤 <b>' + (E.index + 1) + '</b> / ' + n;
    $('#prev').disabled = !E.index;
    $('#next').disabled = E.index === n - 1;
  }
  function transport() {
    if (!sc()) return;
    const label = E.running ? '暂停' : E.index === sc().steps.length - 1 ? '重播' : '播放';
    $('#play').innerHTML = icon(E.running ? 'pause' : 'play', 23);
    $('#play').title = label + ' (空格)';
    $('#play').setAttribute('aria-label', label);
  }
  function predict(index, auto) {
    const q = sc().steps[index].predict;
    N.pending = { index, auto, q };
    L.modal('预测下一步', N.quiz.html(q, 'predict'));
  }
  function advance(auto = false) {
    const index = E.index + 1;
    if (index >= sc().steps.length) {
      if (auto && E.repeat) E.goTo(0, true);
      else E.pause();
      return;
    }
    if (!N.teacher && panels.stageOf() === 'animate' && sc().steps[index].predict && !(predKey(index) in store.course().predict))
      predict(index, auto);
    else E.goTo(index, auto);
  }
  function stage(key) {
    if (key !== 'practice') leaveDiag();
    panels.stage(key);
    if (key !== 'practice') classes.remove('drawer-open');
  }
  function hideDrawer() {
    classes.remove('drawer-open');
  }
  function goCourse(data) {
    L.close();
    if (data.repredict) {
      const target = L.predictionParams(N.loadScenario(data.course), data.repredict);
      if (!target) return;
      load(data.course, target.params, Math.max(0, target.index - 1));
      stage('animate');
      predict(target.index, false);
      return;
    }
    load(data.course);
    if (data.repair) {
      const fault = (N.faults[data.course] || []).find((f) => f.id === data.repair);
      if (fault) {
        stage('practice');
        startFault(fault);
      }
      return;
    }
    if (data.refill !== undefined) {
      stage('practice');
      return;
    }
    if (data.recard !== undefined) {
      ui.card = +data.recard;
      panels.open('concept');
      panels.gotoSection(ui.card);
    }
    if (data.requiz !== undefined) {
      ui.question = +data.requiz;
      panels.open('quiz');
    }
  }
  function appearance() {
    $('[data-action=theme]').innerHTML = icon(classes.contains('light') ? 'moon' : 'sun', 20);
    $('[data-action=full]').innerHTML = icon(document.fullscreenElement ? 'contract' : 'expand', 19);
  }
  let lastNav = false;
  const actions = Object.assign({}, L.actions, {
    home() {
      showHome(N.module);
    },
    collapse() {
      classes.toggle(narrow() ? 'nav-open' : 'collapsed');
      hideDrawer();
    },
    drawer() {
      classes.toggle('drawer-open');
    },
    theme() {
      N.progress.theme = classes.toggle('light') ? 'light' : 'dark';
      store.save();
      appearance();
    },
    teacher() {
      N.teacher = classes.toggle('teacher');
      if (N.teacher) lastNav = classes.contains('collapsed');
      classes.toggle('collapsed', N.teacher || lastNav);
      $('[data-action=teacher]').setAttribute('aria-checked', N.teacher);
      panels.render();
      E.redraw();
      L.toast(N.teacher ? '教师模式已开启，自动跳过预测' : '已恢复自学模式');
    },
    reveal() {
      $('#description').innerHTML = '<p class="copy">' + panels.terms(sc().steps[E.index].explain) + '</p>';
    },
    async full() {
      try {
        if (document.fullscreenElement) await document.exitFullscreen();
        else await document.documentElement.requestFullscreen();
      } catch (e) {
        L.toast('当前窗口不支持全屏，请使用浏览器的全屏命令');
      }
    },
    fit: () => zoom(1),
    minus: () => N.zoomBy(-0.1),
    plus: () => N.zoomBy(0.1),
    reset() {
      E.goTo(0);
    },
    prev() {
      if (E.index) E.goTo(E.index - 1);
    },
    next() {
      advance();
    },
    play() {
      E.toggle();
    },
    repeat() {
      E.repeat = !E.repeat;
      $('[data-action=repeat]').setAttribute('aria-pressed', E.repeat);
      L.toast(E.repeat ? '循环播放已开启' : '循环播放已关闭');
    },
    default() {
      apply(N.defaults(sc()));
    },
    diagnose,
    newFault: diagnose,
    quitDiag() {
      leaveDiag();
      panels.open('lab');
    },
    run() {
      hideDrawer();
      ui.changed = false;
      ui.ran = false;
      E.repeat = false;
      $('[data-action=repeat]').setAttribute('aria-pressed', 'false');
      E.goTo(0, true);
      panels.render();
    },
    reread() {
      panels.gotoSection(ui.card);
    },
    continue() {
      const { index, auto } = N.pending;
      L.close();
      hideDrawer();
      E.goTo(index, auto);
    },
    cliReset() {
      panels.cliReset();
    },
    cliEffect() {
      const task = panels.cliTask();
      if (!task || !task.effect) return;
      load(sc().meta.id, Object.assign(N.defaults(sc()), task.effect), 0);
      stage('animate');
      L.toast('已按本任务参数载入动画演示');
    },
  });
  N.on('appearance', appearance);
  N.on('progress', progress);
  N.on('advance', advance);
  N.on('transport', transport);
  N.on('step', (_, i) => {
    store.course().step = i;
    timeline();
    store.save();
  });
  N.on('arrive', (i) => {
    if (i !== sc().steps.length - 1) return;
    store.course().done = true;
    store.save();
    if (ui.diag) {
      if (ui.diag.phase === 'fix') {
        const fault = faultOf();
        const fixed = N.practice.repaired(fault, N.params);
        const record = store.course();
        record.diag[fault.id] = Object.assign(record.diag[fault.id] || {}, { fixed });
        store.save();
        ui.diag.phase = fixed ? 'done' : 'fix';
        ui.diag.failed = !fixed;
        panels.render();
        if (narrow()) classes.add('drawer-open');
      }
      return;
    }
    if (!E.auto || ui.tab !== 'lab') return;
    ui.ran = true;
    panels.render();
    const result = $('#result');
    if (result) result.scrollIntoView({ block: 'nearest' });
    if (narrow()) classes.add('drawer-open');
  });
  document.addEventListener('click', (e) => {
    if (e.target === $('#overlay')) {
      L.close();
      return;
    }
    if (!(e.target instanceof Element)) return;
    const el = /** @type {HTMLElement} */ (
      e.target.closest('button,[data-action],[data-node],[data-inspect],[data-jump],[data-console],[data-evidence]')
    );
    if (!el || el.hasAttribute('disabled')) return;
    const d = el.dataset;
    if (d.action) {
      if (!locked(d.action)) actions[d.action]();
    } else if (d.module) enterModule(d.module);
    else if (d.course) goCourse(d);
    else if (d.chapter !== undefined) {
      const k = d.chapter;
      if (chaptersClosed.has(k)) chaptersClosed.delete(k);
      else chaptersClosed.add(k);
      navigation();
    } else if (d.tab) panels.open(d.tab);
    else if (d.cliTask !== undefined) panels.cliChoose(+d.cliTask);
    else if (d.stage) stage(d.stage);
    else if (d.node) {
      if (!panels.observing()) L.node(d.node);
    } else if (d.part) {
      if (panels.stageOf() === 'practice') return;
      E.pause();
      panels.open('packet', d.part);
    } else if (d.inspect) {
      if (panels.stageOf() === 'practice') return;
      E.pause();
      el.classList.add('inspected');
      setTimeout(() => el.classList.remove('inspected'), 1200);
      // 画布点击不自动切标签：动画演示档的右侧卡片统一留在「步骤讲解」，只有已经打开「报文」时才原地切换字段。
      if (ui.tab === 'packet') panels.open('packet', d.inspect);
    } else if (d.jump !== undefined) {
      if (panels.stageOf() === 'animate') {
        hideDrawer();
        E.goTo(+d.jump);
      }
    } else if (d.termToggle !== undefined) {
      const item = el.closest('.term-item'),
        body = item && item.querySelector('.term-body');
      if (item && body) {
        const open = body.hasAttribute('hidden');
        body.toggleAttribute('hidden', !open);
        el.setAttribute('aria-expanded', String(open));
        item.classList.toggle('open', open);
      }
    } else if (d.term) L.term(d.term);
    else if (d.console) toggle(d.console);
    else if (d.evidence !== undefined) {
      const i = +d.evidence,
        step = sc().steps[i];
      const data = step.inspector || (step.packets || []).map((p) => p.inspector).find(Boolean);
      if (data)
        L.modal(
          '第 ' + (i + 1) + ' 步报文',
          panels.fields(data, i ? sc().steps[i - 1].inspector : null) +
            '<p class="note">' +
            icon('info', 16) +
            '左侧亮条标出相对上一步有变化的字段。</p>'
        );
    } else if (d.option) change(d.option, d.value);
    else if (d.preset !== undefined) apply(Object.assign(N.defaults(sc()), sc().presets[+d.preset].values));
    else if (d.card !== undefined) {
      ui.card = +d.card;
      panels.open('concept');
    } else if (d.sec !== undefined) {
      panels.gotoSection(+d.sec);
    } else if (d.question !== undefined) {
      ui.question = +d.question;
      panels.open('quiz');
    } else if (d.table) {
      ui.table = d.table;
      $('#snapshot').innerHTML = ui.ran && ui.tab === 'lab' ? panels.resultTables() : panels.stateTables();
    }
  });
  document.addEventListener('submit', (e) => {
    e.preventDefault();
    const form = /** @type {HTMLFormElement} */ (e.target),
      kind = form.dataset.where;
    if (kind === 'fill') {
      gradeFill();
      return;
    }
    if (kind === 'cli') {
      const input = form.querySelector('input');
      panels.cliExec(input ? input.value : '');
      return;
    }
    const q =
      kind === 'predict'
        ? N.pending.q
        : kind === 'card'
          ? sc().concepts[ui.card].check
          : kind === 'diag'
            ? faultOf().cause
            : sc().quiz[ui.question];
    const input = N.quiz.value(form, q);
    if (input === null) {
      L.toast('请先填写答案');
      return;
    }
    const ok = N.quiz.check(q, input);
    if (kind === 'predict') {
      store.course().predict[predKey(N.pending.index)] = ok;
      store.save();
      L.modal(
        '预测与实际',
        `<div class="compare-predict"><div>你的预测<b>${esc(N.quiz.answerText(q, input))}</b></div><div>实际结果<b>${esc(N.quiz.answerText(q))}</b></div></div><p class="copy">${esc(q.explain)}</p><button class="primary" data-action="continue">${icon('play')}继续播放</button>`
      );
    } else if (kind === 'diag') {
      const fault = faultOf(),
        record = store.course();
      record.diag[fault.id] = Object.assign(record.diag[fault.id] || {}, { cause: ok, fixed: false });
      store.save();
      if (!ok) N.quiz.feedback(form, q, ok);
      else {
        ui.diag.phase = 'fix';
        ui.diag.failed = false;
        panels.render();
      }
    } else {
      store.mark(q, ok);
      N.quiz.feedback(form, q, ok);
      if ($('.score'))
        $('.score').textContent =
          '已答对 ' + sc().quiz.filter((v) => store.course().answers[v.id]).length + ' / ' + sc().quiz.length + ' 题';
      const current = $('.pages .selected');
      if (current) current.textContent = ok ? '✓' : String(1 + (kind === 'card' ? ui.card : ui.question));
    }
  });
  document.addEventListener('change', (e) => {
    const el = /** @type {HTMLInputElement|HTMLSelectElement} */ (e.target);
    if (el.id === 'speed') {
      E.speed = +el.value;
      el.blur();
    }
    if (!el.dataset.param) return;
    const p = sc().params.find((p) => p.id === el.dataset.param);
    const o =
      p.type === 'slider'
        ? p.options[+el.value]
        : p.options.find((o) => (p.type === 'text' ? o.label === el.value.trim() : o.id === el.value));
    if (!o) {
      el.setAttribute('aria-invalid', 'true');
      el.parentNode.querySelector('.error').textContent = '请输入上方列出的候选值';
      return;
    }
    change(p.id, o.id);
  });
  document.addEventListener('input', (e) => {
    if (!(e.target instanceof HTMLInputElement)) return;
    if (e.target.dataset.cell) ui.draft[e.target.dataset.cell] = e.target.value;
    if (e.target.id !== 'lookup') return;
    const list = $('#glossaryList');
    if (!list) return;
    const query = e.target.value.toLowerCase().trim(),
      items = Array.from(list.querySelectorAll('.term-item'));
    let shown = 0;
    items.forEach((item) => {
      const name = item.querySelector('.term-name'),
        text = item.querySelector('.term-text'),
        haystack = ((name ? name.textContent : '') + ' ' + (text ? text.textContent : '')).toLowerCase(),
        match = !query || haystack.includes(query);
      item.toggleAttribute('hidden', !match);
      if (match) shown++;
    });
    list.querySelectorAll('.glossary-lesson').forEach((lesson) => {
      const visible = lesson.querySelectorAll('.term-item:not([hidden])').length,
        badge = lesson.querySelector('.g-count');
      lesson.toggleAttribute('hidden', !visible);
      if (badge) badge.textContent = visible + (query ? ' 条匹配' : ' 条');
      if (query && visible) lesson.open = true;
    });
    list.querySelectorAll('.glossary-chapter').forEach((chapter) => {
      const visible = chapter.querySelectorAll('.term-item:not([hidden])').length,
        badge = chapter.querySelector('.g-count');
      chapter.toggleAttribute('hidden', !visible);
      if (badge) badge.textContent = visible + (query ? ' 条匹配' : ' 条');
      if (query && visible) chapter.open = true;
    });
    const count = $('#glossaryCount');
    if (count) count.textContent = query ? shown + ' / ' + items.length + ' 条术语' : items.length + ' 条术语';
    $('#noTerm').hidden = shown > 0;
  });
  document.addEventListener('keydown', (e) => {
    const code = e.code;
    if (!$('#overlay').hidden) {
      if (code === 'Escape') L.close();
      if (code === 'Tab') {
        const controls = Array.from(document.querySelectorAll('#dialog button,#dialog input,#dialog summary')).filter(
          (el) => el instanceof HTMLElement && el.offsetWidth
        );
        const first = controls[0],
          last = controls[controls.length - 1];
        if (e.shiftKey && e.target === first) {
          e.preventDefault();
          if (last instanceof HTMLElement) last.focus();
        } else if (!e.shiftKey && e.target === last) {
          e.preventDefault();
          if (first instanceof HTMLElement) first.focus();
        }
      }
      return;
    }
    if (classes.contains('view-home')) {
      const homeAction = { KeyT: 'theme', KeyF: 'full' }[code];
      if (homeAction) {
        e.preventDefault();
        actions[homeAction]();
      }
      return;
    }
    if (
      !(e.target instanceof Element) ||
      e.ctrlKey ||
      e.altKey ||
      e.metaKey ||
      ['INPUT', 'SELECT', 'TEXTAREA'].includes(e.target.tagName)
    )
      return;
    if (code === 'Escape') {
      hideDrawer();
      classes.remove('nav-open');
      return;
    }
    if ((code === 'Enter' || code === 'Space') && e.target.matches('[data-node],.message,.curve g[data-jump],[data-console]')) {
      e.preventDefault();
      e.target.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      return;
    }
    if (code === 'Space' && e.target.matches('summary,button[data-action=continue]')) return;
    const action = { KeyT: 'theme', KeyF: 'full' }[code] || (ui.tab === 'cli' ? null : (KEYS[panels.stageOf()] || {})[code]);
    if (action && !locked(action)) {
      e.preventDefault();
      if (!e.repeat || action === 'prev' || action === 'next') actions[action]();
    }
  });
  document.addEventListener('fullscreenchange', appearance);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && E.running) E.pause();
  });

  N.load = load;
  N.home = showHome;
  N.enterModule = enterModule;
  N.renderHome = renderHome;
  N.quiz.bind();
  classes.toggle('light', N.progress.theme === 'light');
  appearance();
  showHome();
})(NetViz);
