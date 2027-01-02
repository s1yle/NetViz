// @ts-check
(function (N) {
  const { $, esc, icon, store } = N;
  let toastTimer,
    focusBefore = null,
    fileType = '';
  function toast(msg) {
    clearTimeout(toastTimer);
    $('#toast').textContent = msg;
    $('#toast').hidden = false;
    toastTimer = setTimeout(() => ($('#toast').hidden = true), 2700);
  }
  function close() {
    $('#overlay').hidden = true;
    $('#dialog').innerHTML = '';
    N.pending = null;
    if (focusBefore && focusBefore.isConnected) focusBefore.focus({ preventScroll: true });
    focusBefore = null;
  }
  function modal(title, body, kind = '') {
    N.engine.pause();
    if ($('#overlay').hidden) focusBefore = document.activeElement;
    $('#dialog').className = kind;
    $('#dialog').innerHTML =
      `<div class="modal-head"><h2 id="dialogTitle">${esc(title)}</h2><button class="icon" data-action="close" aria-label="关闭">${icon('close', 22)}</button></div><div class="modal-body">${body}</div>`;
    $('#overlay').hidden = false;
    $('#dialog button').focus({ preventScroll: true });
  }
  function termInfo(name) {
    const ref = N.glossaryRefs && N.glossaryRefs[name];
    if (!ref) return null;
    const sc = N.scenarios[ref[0]],
      concept = sc && sc.concepts[ref[1]],
      moduleId = sc && N.moduleOf(sc),
      mod = moduleId && N.modules[moduleId];
    if (!sc || !concept || !mod) return null;
    const courses = Object.keys(N.scenarios).filter((id) => N.moduleOf(N.scenarios[id]) === moduleId);
    return {
      course: sc.meta.id,
      lesson: sc.meta.title,
      lessonIndex: courses.indexOf(sc.meta.id) + 1,
      chapter: sc.meta.chapter,
      chapterIndex: mod.chapters.indexOf(sc.meta.chapter) + 1,
      concept: ref[1],
      conceptTitle: concept.title,
      moduleId,
    };
  }
  function termPath(info) {
    return (
      '<span class="term-path"><span>第 ' +
      info.chapterIndex +
      ' 章 <b>' +
      esc(info.chapter) +
      '</b></span><i></i><span>第 ' +
      info.lessonIndex +
      ' 课 <b>' +
      esc(info.lesson) +
      '</b></span><i></i><span>知识点 <b>' +
      esc(info.conceptTitle) +
      '</b></span></span>'
    );
  }
  function termJump(info, full) {
    return (
      '<button type="button" class="term-jump' +
      (full ? ' full' : '') +
      '" data-course="' +
      esc(info.course) +
      '" data-recard="' +
      info.concept +
      '" title="前往知识点：' +
      esc(info.lesson + ' · ' + info.conceptTitle) +
      '">' +
      (full ? '查看知识点：' + esc(info.conceptTitle) : '查看知识点') +
      icon('right', 14) +
      '</button>'
    );
  }
  function termItem(info, name, text) {
    return (
      '<div class="term-item">' +
      '<div class="term-row">' +
      '<button type="button" class="term-toggle" aria-expanded="false" data-term-toggle>' +
      '<span class="term-caret" aria-hidden="true"></span><span class="term-name">' +
      esc(name) +
      '</span></button>' +
      termJump(info, false) +
      '</div>' +
      '<div class="term-body" hidden>' +
      '<p class="copy term-text">' +
      N.panels.terms(text) +
      '</p>' +
      '<div class="term-foot">' +
      termPath(info) +
      '</div>' +
      '</div>' +
      '</div>'
    );
  }
  function term(name) {
    const info = termInfo(name);
    modal(
      name,
      '<div class="term-single"><p class="copy">' +
        N.panels.terms(N.glossary[name] || '未收录此术语') +
        '</p>' +
        (info
          ? '<div class="term-foot">' + termPath(info) + '</div><div class="term-actions">' + termJump(info, true) + '</div>'
          : '') +
        '</div>'
    );
  }
  function glossaryGroups(moduleId) {
    const mod = N.modules[moduleId];
    if (!mod) return [];
    const courses = Object.keys(N.scenarios).filter((id) => N.moduleOf(N.scenarios[id]) === moduleId);
    const chapters = new Map();
    Object.keys(N.glossary).forEach((name, order) => {
      const info = termInfo(name);
      if (!info || info.moduleId !== moduleId) return;
      let chapter = chapters.get(info.chapter);
      if (!chapter) {
        chapter = { title: info.chapter, index: info.chapterIndex, lessons: new Map() };
        chapters.set(info.chapter, chapter);
      }
      let lesson = chapter.lessons.get(info.course);
      if (!lesson) {
        lesson = { id: info.course, title: info.lesson, index: info.lessonIndex, terms: [] };
        chapter.lessons.set(info.course, lesson);
      }
      lesson.terms.push({ name, text: N.glossary[name], info, order });
    });
    return mod.chapters
      .map((title) => {
        const chapter = chapters.get(title);
        if (!chapter) return null;
        return {
          title,
          index: chapter.index,
          lessons: courses
            .filter((id) => chapter.lessons.has(id))
            .map((id) => {
              const lesson = chapter.lessons.get(id);
              lesson.terms.sort((a, b) => a.info.concept - b.info.concept || a.order - b.order);
              return lesson;
            }),
        };
      })
      .filter(Boolean);
  }
  function glossary() {
    const moduleId = N.module && N.modules[N.module] ? N.module : Object.keys(N.modules)[0],
      mod = N.modules[moduleId],
      groups = glossaryGroups(moduleId),
      count = (terms) => terms.length,
      total = groups.reduce((sum, ch) => sum + ch.lessons.reduce((n, l) => n + count(l.terms), 0), 0);
    modal(
      '术语手册',
      '<div class="glossary-scope">' +
        '<span class="g-module" style="--proto: var(--' +
        esc(mod.color || 'ip') +
        ')"><i></i>' +
        esc(mod.order) +
        ' · ' +
        esc(mod.title) +
        '</span><span id="glossaryCount">' +
        total +
        ' 条术语</span></div>' +
        '<input aria-label="搜索术语" class="input" placeholder="搜索名称或释义" id="lookup" autocomplete="off">' +
        '<div class="glossary-list" id="glossaryList">' +
        groups
          .map(
            (ch) =>
              '<details class="glossary-chapter" open data-total="' +
              ch.lessons.reduce((n, l) => n + count(l.terms), 0) +
              '"><summary><span class="g-index">第 ' +
              ch.index +
              ' 章</span><strong>' +
              esc(ch.title) +
              '</strong><small class="g-count">' +
              ch.lessons.reduce((n, l) => n + count(l.terms), 0) +
              ' 条</small></summary><div class="glossary-lessons">' +
              ch.lessons
                .map(
                  (l) =>
                    '<details class="glossary-lesson" open data-total="' +
                    count(l.terms) +
                    '"><summary><span class="g-index">第 ' +
                    l.index +
                    ' 课</span><strong>' +
                    esc(l.title) +
                    '</strong><small class="g-count">' +
                    count(l.terms) +
                    ' 条</small></summary><div class="term-list">' +
                    l.terms.map((t) => termItem(t.info, t.name, t.text)).join('') +
                    '</div></details>'
                )
                .join('') +
              '</div></details>'
          )
          .join('') +
        (total ? '' : '<p class="empty">本模块暂无术语</p>') +
        '</div><p hidden id="noTerm">未找到相关术语</p>',
      'glossary'
    );
    $('#lookup').focus();
  }
  function node(id) {
    const n = N.current.topology.nodes.find((n) => n.id === id);
    const links = N.current.topology.links.filter((l) => l.a === id || l.b === id);
    const info = Object.assign({}, n.info, { 接通链路: links.filter((l) => !l.off).length + ' / ' + links.length });
    modal(
      n.label + ' · 设备信息',
      '<svg viewBox="0 0 280 240" height="122" width="100%">' +
        '<g transform="translate(140 100)">' +
        N.device(n.type === 'pc' && n.x > 0.5 ? 'second' : n.type, 250, false) +
        '</g>' +
        '</svg><div class="pairs">' +
        Object.entries(info)
          .map(([k, v]) => '<div><span>' + esc(k) + '</span><strong>' + esc(v) + '</strong></div>')
          .join('') +
        '</div>' +
        (N.current.params ? '<button class="primary" data-action="openlab">调整实验参数</button>' : '')
    );
  }
  function review() {
    let html = '';
    for (const sc of Object.values(N.scenarios)) {
      const id = sc.meta.id,
        record = store.course(id);
      let rows = '';
      const row = (kind, title, target) =>
        '<button class="review-item" data-course="' +
        id +
        '" ' +
        target +
        '><small>' +
        kind +
        '</small><span>' +
        esc(title) +
        '</span>' +
        icon('right') +
        '</button>';
      sc.concepts.forEach((c, j) => {
        if (record.wrong.includes(c.check.id)) rows += row('知识点', c.check.stem, 'data-recard="' + j + '"');
      });
      sc.quiz.forEach((q, j) => {
        if (record.wrong.includes(q.id)) rows += row('实践题', q.stem, 'data-requiz="' + j + '"');
      });
      for (const [key, v] of Object.entries(record.predict)) {
        if (v) continue;
        const { params, index } = predictionParams(sc, key);
        if (!params) continue;
        const step = N.build(sc, params).steps[index];
        if (step && step.predict) rows += row('预测', step.predict.stem, 'data-repredict="' + esc(key) + '"');
      }
      for (const [key, v] of Object.entries(record.diag || {})) {
        if (v.cause && v.fixed) continue;
        const fault = (N.faults[id] || []).find((f) => f.id === key);
        if (fault) rows += row('排错', fault.cause.stem, 'data-repair="' + esc(key) + '"');
      }
      for (const [key, v] of Object.entries(record.tables || {})) {
        if (v) continue;
        rows += row('填空', '状态表填空未通过', 'data-refill="' + esc(key) + '"');
      }
      if (rows) html += '<h3>' + esc(sc.meta.title) + '</h3>' + rows;
    }
    modal(
      '待补清单',
      html ||
        '<div class="empty">' +
          icon('check', 34) +
          '暂无待补内容</div><p class="copy">答错的知识点、实践题和预测会出现在这里。重做答对后会自动移出。</p>'
    );
  }
  function predictionParams(sc, key) {
    const [combo, num] = key.split(':'),
      values = combo.split('|'),
      params = N.defaults(sc);
    for (const [i, p] of (sc.params || []).entries()) {
      if (!p.options.some((o) => o.id === values[i])) return null;
      params[p.id] = values[i];
    }
    return { params, index: +num };
  }
  function records() {
    let rows = '';
    const cols = N.teacher ? 5 : 4;
    for (const mod of Object.values(N.modules)) {
      const list = Object.values(N.scenarios).filter(({ meta: m }) => (m.module || 'net') === mod.id);
      if (!list.length) continue;
      rows +=
        '<tr class="record-module"><th colspan="' +
        cols +
        '">' +
        esc(mod.order) +
        ' · ' +
        esc(mod.title) +
        '</th></tr>';
      for (const sc of list) {
        const c = store.course(sc.meta.id);
        rows +=
          '<tr><td><button class="link" data-course="' +
          sc.meta.id +
          '">' +
          esc(sc.meta.title) +
          '</button></td><td>' +
          (c.done ? '已完成' : c.step ? '第 ' + (c.step + 1) + ' 步' : '—') +
          '</td><td>' +
          Object.keys(c.answers).length +
          ' / ' +
          (sc.quiz.length + sc.concepts.length) +
          '</td><td>' +
          c.wrong.length +
          '</td>' +
          (N.teacher ? '<td>' + c.score + '</td>' : '') +
          '</tr>';
      }
    }
    const inCourse = !document.body.classList.contains('view-home') && N.current;
    modal(
      '学习记录',
      `<div class="record-actions"><button data-action="export">${icon('download')}导出学习记录</button><button data-action="import">${icon('upload')}导入学习记录</button></div>
      <table><thead><tr><th>课程</th><th>演示</th><th>已答</th><th>待补题</th>${N.teacher ? '<th>最高答对</th>' : ''}</tr></thead><tbody>${rows}</tbody></table>
      <div class="record-actions"><button data-action="sceneFile">${icon('plus')}导入剧本</button>${inCourse ? '<button data-action="print">' + icon('print') + '打印本课练习卷</button>' : ''}</div>`,
      'records'
    );
  }
  function keys() {
    const groups = [
      { title: '动画演示', rows: [['空格', '播放或暂停'], ['← / →', '上一步或下一步']] },
      { title: '交互实践', rows: [['R', '重跑实验'], ['P', '播放或暂停'], [', / .', '上一步或下一步']] },
      { title: '任何档位', rows: [['T', '切换主题'], ['F', '进入或退出全屏'], ['Esc', '关闭弹层或抽屉']] },
    ];
    modal(
      '键盘快捷键',
      groups
        .map(
          (group) =>
            '<h3>' +
            esc(group.title) +
            '</h3><div class="pairs">' +
            group.rows.map(([k, v]) => '<div><kbd>' + k + '</kbd>' + v + '</div>').join('') +
            '</div>'
        )
        .join('')
    );
  }
  function print() {
    const sc = N.current;
    if (!sc) {
      toast('请先进入一个课时，再打印练习卷');
      return;
    }
    const qs = sc.concepts.map((c) => c.check).concat(sc.quiz);
    const page = document.createElement('article');
    page.id = 'paper';
    page.innerHTML =
      '<h1>' +
      esc(sc.meta.title) +
      ' · 练习卷</h1><p>姓名 _____________　日期 _____________</p>' +
      qs
        .map(
          (q, i) =>
            `<section><h3>${i + 1}. [${{ single: '单选', multi: '多选', order: '排序', blank: '填空' }[q.type]}] ${esc(q.stem)}</h3>${(q.options || []).map((o, j) => '<div>' + String.fromCharCode(65 + j) + '. ' + esc(o) + '</div>').join('')}<p>作答 _________________________</p></section>`
        )
        .join('');
    document.body.appendChild(page);
    window.print();
    page.remove();
  }
  function choose(type) {
    fileType = type;
    $('#file').value = '';
    $('#file').click();
  }
  $('#file').addEventListener('change', () => {
    const file = $('#file').files[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      toast('请选择 2 MB 以内的 JSON 文件');
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => toast('无法读取文件');
    reader.onload = () => {
      try {
        if (fileType === 'scene') {
          const base = JSON.parse(String(reader.result));
          if (base && base.meta && typeof base.meta === 'object' && !N.modules[base.meta.module])
            base.meta.module = N.module || 'net';
          N.validate(base, true);
          if (N.scenarios[base.meta.id]) throw Error('课程 ID 已存在，请更换 ID');
          N.scenarios[base.meta.id] = base;
          close();
          N.load(base.meta.id);
          toast('剧本已导入，刷新后需重新导入');
        } else {
          const safe = store.sanitize(String(reader.result));
          N.imported = safe;
          modal(
            '导入学习记录',
            '<p class="copy">导入将替换当前设备上的学习记录。可先导出原有记录留存。</p><button class="secondary" data-action="export">导出当前记录</button><button class="primary" data-action="confirmImport">确认导入</button>'
          );
        }
      } catch (e) {
        toast('导入失败 · ' + e.message);
      }
    };
    reader.readAsText(file);
  });
  function download() {
    const blob = new Blob([JSON.stringify(N.progress, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'NetViz-学习记录-' + new Date().toISOString().slice(0, 10) + '.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  function replace(data) {
    close();
    N.progress = data;
    document.body.classList.toggle('light', data.theme === 'light');
    store.save();
    N.emit('appearance');
    N.home();
  }
  N.library = {
    close,
    toast,
    modal,
    term,
    node,
    predictionParams,
    actions: {
      review,
      records,
      keys,
      glossary,
      print,
      close,
      export: download,
      import: () => choose('record'),
      sceneFile: () => choose('scene'),
      confirmImport: () => replace(N.imported),
      clear: () =>
        modal(
          '重置学习进度',
          '<p class="copy">将清空本机的课程进度、作答记录和待补清单。此操作无法撤销。</p><button class="primary" data-action="confirmClear">确认重置</button><button class="secondary" data-action="close">取消</button>'
        ),
      confirmClear: () => replace(store.empty()),
      openlab: () => {
        close();
        N.panels.open('lab');
      },
    },
  };
})(NetViz);
