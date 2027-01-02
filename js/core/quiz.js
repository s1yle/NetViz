// @ts-check
(function (N) {
  const { esc, icon } = N;
  const normalize = (s) =>
    String(s)
      .normalize('NFKC')
      .toLowerCase()
      .replace(/[\s:\-]/g, '');
  function check(q, input) {
    const a = q.answer;
    switch (q.type) {
      case 'single':
        return input === a;
      case 'multi':
        return input.length === a.length && a.every((k) => input.includes(k));
      case 'order':
        return input.join(',') === a.join(',');
      case 'blank':
        return q.answer.some((v) => normalize(v) === normalize(input));
      default:
        return false;
    }
  }
  const label = { single: '单选题', multi: '多选题', blank: '填空题', order: '排序题' };
  const answerText = (q, val = q.answer) =>
    q.type === 'blank'
      ? q.answer[0]
      : (Array.isArray(val) ? val : [val]).map((i) => q.options[i]).join(q.type === 'order' ? ' → ' : '、');
  function html(q, where) {
    const sort = q.type === 'order';
    const body =
      q.type === 'blank'
        ? '<input class="input" name="answer" aria-label="答案" placeholder="在此输入答案" autocomplete="off" maxlength="120">'
        : q.options
            .map((opt, i) => {
              if (sort)
                return `<div draggable="true" class="order" data-pos="${i}">${icon('drag')}<span>${esc(opt)}</span><button type="button" data-move="-1" aria-label="上移">${icon('up')}</button><button type="button" data-move="1" aria-label="下移">${icon('down')}</button></div>`;
              return `<label class="option"><input name="answer" type="${q.type === 'single' ? 'radio' : 'checkbox'}" value="${i}"><span><i>${String.fromCharCode(65 + i)}</i>${esc(opt)}</span></label>`;
            })
            .join('');
    return `<form class="question" data-where="${where}">
      <div class="qtype">${where === 'predict' ? '先预测，再验证' : label[q.type]}${sort ? ' · 拖动或点击箭头调整顺序' : ''}</div>
      <h3>${esc(q.stem)}</h3><div class="options">${body}</div>
      <div class="feedback" aria-live="polite"></div>
      <button class="primary" type="submit">${where === 'predict' ? '提交预测' : '提交答案'}</button>
    </form>`;
  }
  function value(form, q) {
    if (q.type === 'order') return Array.from(form.querySelectorAll('.order'), (el) => +el.dataset.pos);
    if (q.type === 'blank') return form.elements.answer.value.trim() || null;
    const arr = Array.from(form.querySelectorAll('input:checked'), (el) => +el.value);
    return !arr.length ? null : q.type === 'single' ? arr[0] : arr;
  }
  function feedback(form, q, passed) {
    const area = form.querySelector('.feedback');
    area.innerHTML = `<div class="result ${passed ? 'good' : 'retry'}"><b>${passed ? '回答正确' : '再看一下'}</b><p>${esc(q.explain)}</p>
      ${passed ? '' : '<p>参考答案　' + esc(answerText(q)) + '</p>'}
      ${!passed && form.dataset.where === 'card' ? '<button type="button" class="link" data-action="reread">回看本卡讲解 ↑</button>' : ''}</div>`;
    if (q.type === 'order') {
      const rows = new Map(Array.from(form.querySelectorAll('.order'), (el) => [+el.dataset.pos, el]));
      q.answer.forEach((pos, j) => {
        const row = rows.get(pos);
        row.parentElement.appendChild(row);
        row.style.animation = 'enter .28s ' + j * 0.06 + 's both';
      });
    }
    form.querySelector('[type=submit]').textContent = '重新作答';
    area.scrollIntoView({ block: 'nearest' });
  }
  function bind() {
    let drag = null;
    document.addEventListener('click', (e) => {
      const button = /** @type {HTMLElement} */ (e.target).closest('[data-move]');
      if (!(button instanceof HTMLElement)) return;
      const row = button.closest('.order');
      if (+button.dataset.move === -1 && row.previousElementSibling)
        row.parentElement.insertBefore(row, row.previousElementSibling);
      else if (+button.dataset.move === 1 && row.nextElementSibling)
        row.parentElement.insertBefore(row.nextElementSibling, row);
      button.focus();
    });
    document.addEventListener('dragstart', (e) => {
      drag = /** @type {HTMLElement} */ (e.target).closest('.order');
      if (drag instanceof HTMLElement) e.dataTransfer.setData('text/plain', drag.dataset.pos);
    });
    document.addEventListener('dragover', (e) => {
      const row = /** @type {HTMLElement} */ (e.target).closest('.order');
      if (!row || !drag || drag.parentElement !== row.parentElement) return;
      e.preventDefault();
      const rect = row.getBoundingClientRect();
      row.parentElement.insertBefore(drag, e.clientY > rect.top + rect.height / 2 ? row.nextElementSibling : row);
    });
    document.addEventListener('drop', (e) => {
      if (drag) e.preventDefault();
    });
    document.addEventListener('dragend', () => {
      drag = null;
    });
  }
  N.quiz = { check, html, feedback, answerText, value, bind, normalize };
})(NetViz);
