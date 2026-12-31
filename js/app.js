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
  function navigation() {
    const groups = new Map();
    Object.values(N.scenarios).forEach(({ meta: m }) => {
      if (!groups.has(m.chapter)) groups.set(m.chapter, []);
      groups.get(m.chapter).push(m);
    });
    $('#chapters').innerHTML = Array.from(
      groups,
      ([title, items], i) =>
        `<section><button class="chapter" data-chapter="${i}" aria-expanded="${!chaptersClosed.has(i)}"><span>${N.pad(i + 1)}</span>${esc(title)}${icon('down', 15)}</button>
       <div ${chaptersClosed.has(i) ? 'hidden' : ''}>${items.map((m) => `<button class="lesson ${m.id === sc().meta.id ? 'selected' : ''}" data-course="${m.id}" ${m.id === sc().meta.id ? 'aria-current="page"' : ''}>${icon(m.icon || 'book', 17)}<span>${esc(m.title)}</span><i></i></button>`).join('')}</div></section>`
    ).join('');
    progress();
  }
  function progress() {
    const all = Object.keys(N.scenarios);
    const pct = Math.round((100 * all.filter((k) => store.course(k).done).length) / all.length);
    $('#progress strong').textContent = pct + '%';
    $('#progress em').style.width = pct + '%';
    const wrong = all.reduce(
      (num, k) => num + store.course(k).wrong.length + Object.values(store.course(k).predict).filter((v) => !v).length,
      0
    );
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
        ? '<span><i></i>' + name + '</span><span>' + icon('mail', 16) + esc(color.toUpperCase()) + ' 报文</span>'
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
    N.params = Object.assign(N.defaults(base), custom || saved.params);
    N.current = N.build(base, N.params);
    N.progress.last = id;
    saved.params = N.params;
    Object.assign(ui, { tab: 'explain', card: 0, question: 0, table: 'PC1', changed: false, inspect: 'current' });
    classes.remove('drawer-open', 'nav-open');
    navigation();
    header();
    zoom(1);
    const i = at === null ? Math.min(saved.step, sc().steps.length - 1) : at;
    E.goTo(i, false, i > 0);
  }
  function apply(params) {
    const base = N.loadScenario(sc().meta.id);
    N.params = params;
    store.course().params = params;
    N.current = N.build(base, params);
    ui.changed = true;
    E.goTo(0);
    E.pause();
    panels.render();
  }
  function change(key, value) {
    const p = sc().params.find((p) => p.id === key);
    if (!p || !p.options.some((o) => o.id === value)) return;
    apply(Object.assign({}, N.params, { [key]: value }));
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
    if (!N.teacher && sc().steps[index].predict && !(predKey(index) in store.course().predict)) predict(index, auto);
    else E.goTo(index, auto);
  }
  function stage(key) {
    if (key === 'animate') panels.open('explain', 'current', false);
    else panels.open(key === 'concept' ? 'concept' : sc().params ? 'lab' : 'quiz');
    if (key === 'animate') classes.remove('drawer-open');
  }
  function hideDrawer() {
    classes.remove('drawer-open');
  }
  function goCourse(data) {
    L.close();
    if (data.repredict) {
      const { params, index } = L.predictionParams(N.loadScenario(data.course), data.repredict);
      load(data.course, params, Math.max(0, index - 1));
      predict(index, false);
      return;
    }
    load(data.course);
    if (data.recard !== undefined) {
      ui.card = +data.recard;
      panels.open('concept');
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
    run() {
      hideDrawer();
      ui.changed = false;
      E.goTo(0, true);
      panels.render();
    },
    reread() {
      $('#panel').scrollTop = 0;
    },
    continue() {
      const { index, auto } = N.pending;
      L.close();
      hideDrawer();
      E.goTo(index, auto);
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
    if (i === sc().steps.length - 1) {
      store.course().done = true;
      store.save();
    }
  });
  document.addEventListener('click', (e) => {
    if (e.target === $('#overlay')) {
      L.close();
      return;
    }
    if (!(e.target instanceof Element)) return;
    const el = /** @type {HTMLElement} */ (
      e.target.closest('button,[data-action],[data-node],[data-inspect],[data-jump]')
    );
    if (!el || el.hasAttribute('disabled')) return;
    const d = el.dataset;
    if (d.action) actions[d.action]();
    else if (d.course) goCourse(d);
    else if (d.chapter !== undefined) {
      const k = +d.chapter;
      if (chaptersClosed.has(k)) chaptersClosed.delete(k);
      else chaptersClosed.add(k);
      navigation();
    } else if (d.tab) panels.open(d.tab);
    else if (d.stage) stage(d.stage);
    else if (d.node) L.node(d.node);
    else if (d.part) {
      E.pause();
      panels.open('packet', d.part);
    } else if (d.inspect) {
      E.pause();
      panels.open('packet', d.inspect);
      el.classList.add('inspected');
    } else if (d.jump !== undefined) {
      hideDrawer();
      E.goTo(+d.jump);
    } else if (d.term) L.term(d.term);
    else if (d.option) change(d.option, d.value);
    else if (d.preset !== undefined) apply(Object.assign(N.defaults(sc()), sc().presets[+d.preset].values));
    else if (d.card !== undefined) {
      ui.card = +d.card;
      panels.open('concept');
    } else if (d.question !== undefined) {
      ui.question = +d.question;
      panels.open('quiz');
    } else if (d.table) {
      ui.table = d.table;
      $('#snapshot').innerHTML = panels.stateTables();
    }
  });
  document.addEventListener('submit', (e) => {
    e.preventDefault();
    const form = /** @type {HTMLFormElement} */ (e.target),
      kind = form.dataset.where;
    const q = kind === 'predict' ? N.pending.q : kind === 'card' ? sc().concepts[ui.card].check : sc().quiz[ui.question];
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
      el.parentNode.querySelector('.error').textContent = '请输入上方候选中的完整 IP 地址';
      return;
    }
    change(p.id, o.id);
  });
  document.addEventListener('input', (e) => {
    if (!(e.target instanceof HTMLInputElement) || e.target.id !== 'lookup') return;
    const query = e.target.value.toLowerCase().trim();
    document
      .querySelectorAll('.definition')
      .forEach((el) => el.toggleAttribute('hidden', !el.textContent.toLowerCase().includes(query)));
    $('#noTerm').hidden = !!$('.definition:not([hidden])');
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
    if ((code === 'Enter' || code === 'Space') && e.target.matches('[data-node],.message,.curve g[data-jump]')) {
      e.preventDefault();
      e.target.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      return;
    }
    if (code === 'Space' && e.target.matches('summary,button[data-action=continue]')) return;
    const action = { Space: 'play', ArrowLeft: 'prev', ArrowRight: 'next', KeyT: 'theme', KeyF: 'full' }[code];
    if (action) {
      e.preventDefault();
      if (!e.repeat || action === 'prev' || action === 'next') actions[action]();
    }
    if (/^Digit[1-4]$/.test(code)) panels.open(['explain', 'packet', 'lab', 'quiz'][+code[5] - 1]);
  });
  document.addEventListener('fullscreenchange', appearance);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && E.running) E.pause();
  });

  N.load = load;
  N.quiz.bind();
  classes.toggle('light', N.progress.theme === 'light');
  appearance();
  load(N.progress.last);
})(NetViz);
