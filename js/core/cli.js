// @ts-check
/* 受限命令行引擎（HCIA 特别模块）：声明式命令模板 + 配置状态机 + 可判分断言。
   不实现 VRP 全量语法；命令集、视图与参数均由剧本任务声明。 */
(function (N) {
  const clone = (v) => JSON.parse(JSON.stringify(v || {}));
  const lower = (s) => String(s).toLowerCase();
  const canonical = (t) => {
    const k = lower(t);
    if (k === 'g' || k === 'ge' || k === 'gigabitethernet') return 'GigabitEthernet';
    if (k === 'loopback') return 'LoopBack';
    if (k === 'vlanif') return 'Vlanif';
    return t;
  };
  // 把 "interface GigabitEthernet 0/0/1"、"ip route-static ... G 0/0/1 ..." 规整为单个接口名，
  // 让课件写法与连写写法都能通过同一命令模板。
  function tokenize(line) {
    const tokens = String(line).trim().split(/\s+/);
    const out = [];
    for (let i = 0; i < tokens.length; i++) {
      const t = tokens[i],
        k = lower(t);
      if (['g', 'ge', 'gigabitethernet'].includes(k) && i + 1 < tokens.length && /^\d+\/\d+\/\d+$/.test(tokens[i + 1])) {
        out.push('GigabitEthernet' + tokens[i + 1]);
        i++;
        continue;
      }
      if (
        k === 'interface' &&
        i + 2 < tokens.length &&
        /^(gigabitethernet|loopback|vlanif)$/.test(lower(tokens[i + 1])) &&
        /^(\d+\/\d+\/\d+|\d+)$/.test(tokens[i + 2])
      ) {
        out.push('interface', canonical(tokens[i + 1]) + tokens[i + 2]);
        i += 2;
        continue;
      }
      out.push(t);
    }
    return out;
  }
  const wordsMatch = (words, tokens) =>
    words.length <= tokens.length && words.every((w, i) => lower(w) === lower(tokens[i]));
  const viewMatches = (cmd, view) => {
    if (cmd.view === '*' || cmd.view === view) return true;
    if (cmd.view.endsWith('*')) return view.startsWith(cmd.view.slice(0, -1));
    return view.startsWith(cmd.view + ':');
  };
  function builtins(task) {
    const start = task.start || 'user',
      main = task.main || 'system';
    return [
      {
        id: '__sys',
        view: start,
        words: ['system-view'],
        to: main,
        run: () => ['Enter system view, return user view with Ctrl+Z.'],
      },
      { id: '__quit', view: '*', words: ['quit'], to: 'up', run: () => [] },
      { id: '__return', view: '*', words: ['return'], to: 'return', run: () => [] },
    ];
  }
  function parseArgs(cmd, rest) {
    const args = cmd.args || [];
    const hasRest = args.some((a) => a.rest);
    const min = args.filter((a) => !a.optional && !a.rest).length;
    if (rest.length < min || (!hasRest && rest.length > args.length))
      return {
        error: '参数数量不符：需要 ' + (min === args.length ? min : min + '–' + args.length) + ' 个参数，实际 ' + rest.length + ' 个。',
      };
    const values = {};
    for (let i = 0; i < rest.length; i++) {
      const a = args[i];
      if (!a) break;
      const raw = a.rest ? rest.slice(i).join(' ') : rest[i];
      if (a.rest) {
        if (a.pattern) {
          let re;
          try {
            re = new RegExp(a.pattern);
          } catch (e) {
            re = null;
          }
          if (re && !re.test(raw)) return { error: '参数 ' + a.name + ' 格式不正确' + (a.hint ? '：' + a.hint : '') };
        }
        values[a.name] = raw;
        break;
      }
      if (a.type === 'choice') {
        const hit = (a.candidates || []).find((c) => lower(c) === lower(raw));
        if (!hit) return { error: '参数 ' + a.name + ' 不在可选范围：' + (a.candidates || []).join(' / ') };
        values[a.name] = hit;
      } else {
        if (a.pattern) {
          let re;
          try {
            re = new RegExp(a.pattern);
          } catch (e) {
            re = null;
          }
          if (re && !re.test(raw)) return { error: '参数 ' + a.name + ' 格式不正确' + (a.hint ? '：' + a.hint : '') };
        }
        values[a.name] = raw;
      }
    }
    return { values };
  }
  function prompt(session) {
    const task = session.task,
      view = session.stack[session.stack.length - 1],
      host = (session.cfg && session.cfg.hostname) || 'Huawei';
    let tpl = task.views && task.views[view];
    if (tpl === undefined && view.includes(':')) tpl = task.views && task.views[view.split(':')[0]];
    if (tpl === undefined) tpl = '[' + host + ']';
    return String(tpl)
      .replace(/\{host\}/g, host)
      .replace(/\{arg\}/g, view.includes(':') ? view.slice(view.indexOf(':') + 1) : '');
  }
  function nextView(session, to, args, cfg) {
    if (!to) return;
    const target = typeof to === 'function' ? to(cfg, args, session) : to;
    if (!target) return;
    if (target === 'up') {
      if (session.stack.length > 1) session.stack.pop();
      return;
    }
    if (target === 'return') {
      session.stack = [session.task.start || 'user'];
      return;
    }
    session.stack.push(target);
  }
  function create(task) {
    return { task, cfg: clone(task.initial), stack: [task.start || 'user'], history: [] };
  }
  function exec(session, line) {
    const raw = String(line == null ? '' : line).trim();
    const entry = { prompt: prompt(session), line: raw, lines: [], error: false };
    if (!raw) return { lines: [], error: null, prompt: entry.prompt };
    session.history.push(entry);
    const tokens = tokenize(raw),
      view = session.stack[session.stack.length - 1],
      all = (session.task.commands || []).concat(builtins(session.task));
    const matches = all
      .filter((c) => viewMatches(c, view) && wordsMatch(c.words, tokens))
      .sort((a, b) => b.words.length - a.words.length);
    if (!matches.length) {
      const other = all.find((c) => wordsMatch(c.words, tokens));
      let msg = '命令不存在：本练习只支持任务中列出的命令。';
      if (other) {
        msg =
          other.id === '__sys'
            ? '视图不符：请先执行 system-view 进入系统视图。'
            : '视图不符：请在 ' + (other.view === '*' ? '当前可用视图' : other.view) + ' 视图下执行该命令。';
      }
      entry.lines = [msg];
      entry.error = true;
      return { lines: [msg], error: msg, prompt: prompt(session) };
    }
    let chosen = null,
      parsed = null,
      argError = '';
    for (const c of matches) {
      const p = parseArgs(c, tokens.slice(c.words.length));
      if (!p.error) {
        chosen = c;
        parsed = p;
        break;
      }
      if (!argError) argError = p.error;
    }
    if (!chosen) {
      entry.lines = [argError];
      entry.error = true;
      return { lines: [argError], error: argError, prompt: prompt(session) };
    }
    const trial = clone(session.cfg);
    let lines;
    try {
      const out = chosen.run
        ? chosen.run(trial, parsed.values, { session, task: session.task, view, host: trial.hostname || 'Huawei' })
        : [];
      lines = out == null ? [] : Array.isArray(out) ? out.map(String) : [String(out)];
    } catch (e) {
      const msg = '错误：' + ((e && e.message) || '命令执行失败');
      entry.lines = [msg];
      entry.error = true;
      return { lines: [msg], error: msg, prompt: prompt(session) };
    }
    session.cfg = trial;
    nextView(session, chosen.to, parsed.values, trial);
    entry.lines = lines;
    entry.promptAfter = prompt(session);
    return { lines, error: null, prompt: entry.promptAfter };
  }
  function checks(session) {
    return (session.task.checks || []).map((c) => {
      let ok = false;
      try {
        ok = !!c.test(session.cfg, { session, task: session.task, prompt: prompt(session) });
      } catch (e) {
        ok = false;
      }
      return { id: c.id, label: c.label, ok };
    });
  }
  function reset(session) {
    session.cfg = clone(session.task.initial);
    session.stack = [session.task.start || 'user'];
    session.history = [];
    return session;
  }
  N.cli = { create, exec, checks, reset, prompt, tokenize };
})(NetViz);
