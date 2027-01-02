// @ts-check
(function (N) {
  const cellId = (at, c) =>
    [at, c.table, c.key || '', c.row === undefined ? '' : c.row, c.col === undefined ? '' : c.col].join('|');
  function fillCells(sc, fill) {
    const steps = sc.steps;
    const at = fill.step === undefined ? steps.length - 1 : fill.step < 0 ? steps.length + fill.step : fill.step;
    const state = steps[at].state;
    const cells = [];
    for (const c of fill.cells) {
      const table = state[c.table];
      if (!table) continue;
      const rows = table[c.key];
      const value =
        c.row === undefined
          ? rows
          : Array.isArray(rows) && Array.isArray(rows[c.row])
            ? rows[c.row][c.col]
            : undefined;
      if (value === undefined || value === null) continue;
      const text = String(value);
      const suffix = c.suffix || '';
      cells.push({
        id: cellId(at, c),
        fill: fill.id,
        step: at,
        table: c.table,
        key: c.key,
        suffix,
        answer: suffix && text.endsWith(suffix) ? text.slice(0, -suffix.length) : text,
      });
    }
    return cells;
  }
  function grade(cells, draft) {
    const wrong = cells.filter((c) => N.quiz.normalize(draft[c.id] || '') !== N.quiz.normalize(c.answer)).length;
    return { total: cells.length, wrong, ok: cells.length > 0 && !wrong };
  }
  const repaired = (fault, params) => fault.fixed.some((f) => Object.entries(f).every(([k, v]) => params[k] === v));
  N.practice = { fillCells, grade, repaired };
})(NetViz);
