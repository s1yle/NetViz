// @ts-check
/* 设备矢量图：等距方台 + 玻璃体。形状用 class 上色，渐变按深浅主题各定义一套。 */
(function (N) {
  const stops = (id, list) =>
    list
      .map(
        ([offset, color, opacity], i) =>
          `<stop offset="${offset}" style="stop-color: var(--${id}-${i}, ${color})" stop-opacity="${opacity}"/>`
      )
      .join('');
  const gradient = (id, list, attrs) =>
    `<linearGradient id="${id}" ${attrs || 'x1="0" y1="0" x2=".35" y2="1"'}>${stops(id, list)}</linearGradient>`;
  const defs =
    gradient('nv-glass', [[0, '#fff', 0.38], [0.55, '#fff', 0.15], [1, '#fff', 0.08]]) +
    gradient('nv-screen', [[0, '#8f7bff', 0.65], [1, '#35d0ff', 0.22]], 'x1="0" y1="0" x2="1" y2="1"') +
    gradient('nv-ped-top', [[0, '#fff', 0.36], [1, '#fff', 0.12]], 'x1="0" y1="0" x2=".2" y2="1"') +
    gradient('nv-ped-left', [[0, '#aab6e0', 0.4], [1, '#6f7da8', 0.28]], 'x1="0" y1="0" x2="1" y2="1"') +
    gradient('nv-ped-right', [[0, '#2b3558', 0.55], [1, '#151b33', 0.6]], 'x1="0" y1="0" x2="1" y2="1"') +
    gradient('nv-step-top', [[0, '#fff', 0.5], [1, '#fff', 0.22]], 'x1="0" y1="0" x2=".2" y2="1"') +
    gradient('nv-step-left', [[0, '#c3cdf0', 0.5], [1, '#8b98c2', 0.36]], 'x1="0" y1="0" x2="1" y2="1"') +
    gradient('nv-step-right', [[0, '#3a4570', 0.55], [1, '#1d2540', 0.62]], 'x1="0" y1="0" x2="1" y2="1"') +
    gradient('nv-glass-l', [[0, '#fff', 0.98], [1, '#e9edf8', 0.92]]) +
    gradient('nv-screen-l', [[0, '#8f7bff', 0.6], [1, '#35d0ff', 0.3]], 'x1="0" y1="0" x2="1" y2="1"') +
    gradient('nv-ped-top-l', [[0, '#fff', 1], [1, '#eef1f9', 1]], 'x1="0" y1="0" x2=".2" y2="1"') +
    gradient('nv-ped-left-l', [[0, '#e6eaf5', 1], [1, '#d3d9ea', 1]], 'x1="0" y1="0" x2="1" y2="1"') +
    gradient('nv-ped-right-l', [[0, '#c9d0e4', 1], [1, '#b4bdd6', 1]], 'x1="0" y1="0" x2="1" y2="1"') +
    gradient('nv-step-top-l', [[0, '#fff', 1], [1, '#f3f5fb', 1]], 'x1="0" y1="0" x2=".2" y2="1"') +
    gradient('nv-step-left-l', [[0, '#f3f5fb', 1], [1, '#e2e7f3', 1]], 'x1="0" y1="0" x2="1" y2="1"') +
    gradient('nv-step-right-l', [[0, '#d5dbea', 1], [1, '#c1c9de', 1]], 'x1="0" y1="0" x2="1" y2="1"') +
    gradient(
      'nv-line',
      [[0, '#8f7bff', 1], [0.5, '#4d8bff', 1], [1, '#35d0ff', 1]],
      'gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="1600" y2="0"'
    );

  const art = {
    pc:
      '<rect class="glass" x="-70" y="-88" width="140" height="94" rx="12"/>' +
      '<rect class="glass-screen" x="-61" y="-79" width="122" height="76" rx="7"/>' +
      '<path class="glyph" d="M-44 -52l14 11-14 11M-24 -30h26"/>' +
      '<path class="shine" d="M-56 -73q30 -7 76 -3"/>' +
      '<path class="glass" d="M-13 6h26l7 17h-40z"/>' +
      '<rect class="glass" x="-44" y="23" width="88" height="9" rx="4.5"/>',
    switch:
      '<rect class="glass" x="-86" y="-42" width="172" height="58" rx="13"/>' +
      [-66, -32, 2, 36].map((x) => `<rect class="glass-dark" x="${x}" y="-24" width="24" height="16" rx="3.5"/>`).join('') +
      [-54, -20, 14, 48].map((x) => `<circle class="led" cx="${x}" cy="-16" r="2.6"/>`).join('') +
      '<path class="glyph" d="M-40 -64h80M-28 -75l-12 11 12 11M28 -75l12 11-12 11"/>' +
      '<path class="shine" d="M-74 -34q40 -8 104 -3"/>',
    router:
      '<ellipse class="glass" cx="0" cy="-34" rx="76" ry="46"/>' +
      '<path class="glyph" d="M0 -46v-18M-7 -57l7-7 7 7M0 -22v18M-7 -11l7 7 7-7M-16 -34h-18M-27 -41l-7 7 7 7M16 -34h18M27 -41l7 7-7 7"/>' +
      '<path class="shine" d="M-60 -54q26 -14 68 -10"/>' +
      '<circle class="led" cx="-12" cy="2" r="2.6"/><circle class="led" cx="0" cy="4" r="2.6"/><circle class="led" cx="12" cy="2" r="2.6"/>',
    server:
      '<rect class="glass" x="-42" y="-98" width="84" height="124" rx="12"/>' +
      '<path class="glyph-soft" d="M-26 -70h40M-26 -42h40M-26 -14h40"/>' +
      [-70, -42, -14].map((y) => `<circle class="led" cx="26" cy="${y}" r="2.6"/>`).join('') +
      '<path class="shine" d="M-34 -90q20 -6 48 -2"/>',
    block:
      '<rect class="glass" x="-66" y="-84" width="132" height="94" rx="16"/>' +
      '<path class="glyph" d="M-42 -36q11 -18 22 0t22 0t22 0"/>' +
      '<path class="shine" d="M-54 -74q26 -7 78 -3"/>' +
      [-52, -42].map((x) => `<circle class="led" cx="${x}" cy="-10" r="2.6"/>`).join(''),
    firewall:
      '<rect class="glass" x="-72" y="-88" width="144" height="98" rx="14"/>' +
      '<path class="glyph" d="M-48 -60h26v15h-26zM-22 -45h26v15h-26zM-48 -45h26v15h-26zM4 -60h26v15h-26zM4 -45h26v15h-26zM-22 -60h26v15h-26z"/>' +
      '<path class="shine" d="M-58 -78q30 -8 84 -3"/>' +
      [-52, -42].map((x) => `<circle class="led" cx="${x}" cy="-8" r="2.6"/>`).join(''),
    ap:
      '<ellipse class="glass" cx="0" cy="-46" rx="64" ry="28"/>' +
      '<rect class="glass" x="-36" y="-58" width="72" height="38" rx="12"/>' +
      '<path class="glyph" d="M-20 -38q20 -20 40 0M-11 -47q11 -11 22 0M-3 -56q3 -3 6 0"/>' +
      '<path class="shine" d="M-48 -54q24 -10 72 -6"/>' +
      '<circle class="led" cx="0" cy="-10" r="2.6"/>',
    ac:
      '<rect class="glass" x="-56" y="-90" width="112" height="100" rx="14"/>' +
      '<path class="glyph" d="M-34 -68h68M-34 -50h68M-22 -30q11 -12 22 0t22 0"/>' +
      '<path class="shine" d="M-44 -80q22 -7 64 -3"/>' +
      [-40, -30].map((x) => `<circle class="led" cx="${x}" cy="-8" r="2.6"/>`).join(''),
    sta:
      '<rect class="glass" x="-46" y="-78" width="92" height="70" rx="11"/>' +
      '<rect class="glass-screen" x="-36" y="-68" width="72" height="50" rx="6"/>' +
      '<path class="glyph" d="M-20 -48q20 -16 40 0M-12 -57q12 -9 24 0M-4 -66q4 -3 8 0"/>' +
      '<path class="shine" d="M-32 -63q22 -5 52 -2"/>' +
      '<rect class="glass" x="-24" y="-3" width="48" height="6" rx="3"/>',
  };

  // 等距方台：a/b 为顶面菱形的半对角线，h 为厚度。外台 + 内台阶两级。
  const PED = { a: 118, b: 59, y: 62, h: 18 };
  const STEP = { a: 88, b: 44, y: 52, h: 10 };
  const ICON_K = 1.2;
  const BASE_Y = { pc: 32, switch: 16, router: 12, server: 26, block: 10, firewall: 24, ap: 30, ac: 28, sta: 34 };
  const SCALE = { pc: 1, second: 1, switch: 1.05, router: 1, server: 1, block: 1, firewall: 1.05, ap: 1, ac: 1, sta: 0.88 };

  function slab(s, cls) {
    const { a, b, y, h } = s;
    return (
      `<path class="${cls}-left" d="M${-a} ${y}L0 ${y + b}V${y + b + h}L${-a} ${y + h}Z"/>` +
      `<path class="${cls}-right" d="M${a} ${y}L0 ${y + b}V${y + b + h}L${a} ${y + h}Z"/>` +
      `<path class="${cls}-top" d="M${-a} ${y}L0 ${y - b}L${a} ${y}L0 ${y + b}Z"/>` +
      `<path class="${cls}-edge" d="M${-a} ${y}L0 ${y + b}L${a} ${y}M0 ${y + b}V${y + b + h}"/>`
    );
  }

  function pedestal() {
    const { a, b, h } = PED,
      gy = PED.y + h;
    return (
      `<g class="ped">` +
      `<ellipse class="ped-glow" cx="0" cy="${gy + 4}" rx="${a + 16}" ry="${b + 8}"/>` +
      `<path class="ped-base" d="M${-a - 12} ${gy + 6}L0 ${gy - b + 2}L${a + 12} ${gy + 6}L0 ${gy + b + 14}Z"/>` +
      slab(PED, 'ped') +
      slab(STEP, 'step') +
      `<ellipse class="ped-shadow" cx="0" cy="${STEP.y - 1}" rx="52" ry="13"/>` +
      `<ellipse class="ped-pool" cx="0" cy="${STEP.y}" rx="${STEP.a - 20}" ry="${STEP.b - 11}"/>` +
      `</g>`
    );
  }

  N.pedestal = PED;
  N.deviceScale = (id, size) => (size / 298) * (SCALE[id] || 1);
  N.device = (id, size) => {
    const type = id === 'second' ? 'pc' : id;
    const ty = STEP.y - (BASE_Y[type] || 32) * ICON_K;
    return (
      `<g transform="scale(${N.deviceScale(id, size)})">${pedestal()}` +
      `<g class="dev" transform="translate(0 ${ty}) scale(${ICON_K})">${art[type] || art.pc}</g></g>`
    );
  };
  document.body.insertAdjacentHTML(
    'afterbegin',
    '<svg style="position:absolute;width:0;height:0" aria-hidden="true"><defs>' + defs + '</defs></svg>'
  );
})(NetViz);
