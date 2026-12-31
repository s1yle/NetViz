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
  function term(name) {
    modal(name, '<p class="copy">' + esc(N.glossary[name] || '未收录此术语') + '</p>');
  }
  function glossary() {
    modal(
      '术语手册',
      '<input aria-label="搜索术语" class="input" placeholder="搜索名称或释义" id="lookup">' +
        Object.entries(N.glossary)
          .map(
            ([key, value]) =>
              '<details class="definition"><summary>' + esc(key) + '</summary><p>' + esc(value) + '</p></details>'
          )
          .join('') +
        '<p hidden id="noTerm">未找到相关术语</p>'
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
        '<g transform="translate(140 120)">' +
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
      if (!p.options.some((o) => o.id === values[i])) return {};
      params[p.id] = values[i];
    }
    return { params, index: +num };
  }
  function records() {
    let rows = '';
    for (const sc of Object.values(N.scenarios)) {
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
    modal(
      '学习记录',
      `<div class="record-actions"><button data-action="export">${icon('download')}导出学习记录</button><button data-action="import">${icon('upload')}导入学习记录</button></div>
      <table><thead><tr><th>课程</th><th>演示</th><th>已答</th><th>待补题</th>${N.teacher ? '<th>最高答对</th>' : ''}</tr></thead><tbody>${rows}</tbody></table>
      <div class="record-actions"><button data-action="sceneFile">${icon('plus')}导入剧本</button><button data-action="print">${icon('print')}打印本课练习卷</button><button class="error" data-action="clear">重置进度</button></div>`,
      'records'
    );
  }
  function keys() {
    const keys = [
      ['空格', '播放或暂停'],
      ['← / →', '上一步或下一步'],
      ['1 / 2 / 3 / 4', '讲解、报文、实验、实践题'],
      ['T', '切换主题'],
      ['F', '进入或退出全屏'],
      ['Esc', '关闭弹层或抽屉'],
    ];
    modal(
      '键盘快捷键',
      '<div class="pairs">' + keys.map(([k, v]) => '<div><kbd>' + k + '</kbd>' + v + '</div>').join('') + '</div>'
    );
  }
  function print() {
    const sc = N.current,
      qs = sc.concepts.map((c) => c.check).concat(sc.quiz);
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
    N.load(data.last);
    N.emit('appearance');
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
