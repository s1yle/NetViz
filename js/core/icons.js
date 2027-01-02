// @ts-check
(function (N) {
  const paths = {
    home: 'M3 11.5 12 3l9 8.5M5.5 10v10h4.5v-6h4v6h4.5V10',
    signal: 'M12 21v-3M12 18v.2M8.5 15.5a5 5 0 0 1 7 0M5.5 12.5a9 9 0 0 1 13 0M2.5 9.5a13 13 0 0 1 19 0',
    sidebar: 'M3 4h18v16H3zM9 4v16',
    history: 'M3 11a9 9 0 1 1 2 7M3 5v6h6M12 7v5l3 2',
    sun: 'M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5',
    moon: 'M20.8 14a9 9 0 0 1-11-11A9 9 0 1 0 20.8 14Z',
    expand: 'M3 9V3h6m6 0h6v6M3 15v6h6m6 0h6v-6',
    contract: 'M3 9h6V3m6 0v6h6M3 15h6v6m6 0v-6h6',
    layer: 'm12 2 10 5-10 5L2 7zM2 12l10 5 10-5M2 17l10 5 10-5',
    network: 'M9 3h6v5H9zM3 16h6v5H3zm12 0h6v5h-6zM12 8v4m-6 4v-4h12v4',
    nodes: 'M9 4h6v5H9zM2 15h6v5H2zm14 0h6v5h-6zM9 9l-3 6m9-6 3 6M8 18h8',
    pulse: 'M2 12h5l3-9 4 18 3-9h5',
    route:
      'M7 6a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0m15 12a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0M7 6h10a3 3 0 0 1 0 6H7a3 3 0 0 0 0 6h10',
    swap: 'M3 7h18l-4-4M21 17H3l4 4',
    window: 'M2 5h20v14H2zM7 5v14m5 0V5m5 0v14',
    chart: 'M3 3v18h18M6 15l5-7 4 5 6-9',
    box: 'M12 2 2.8 7v10L12 22l9.2-5V7zM3 7l9 5 9-5m-9 5v10M7.5 4.5l9.2 5',
    globe: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M2 12h20M12 2c-6 5-6 15 0 20 6-5 6-15 0-20',
    browser: 'M2 4h20v16H2zM2 9h20M5 6.5h.1M8 6.5h.1m1 7-2 1.5L9 16.5m6-3 2 1.5-2 1.5',
    book: 'M12 6Q7 3 2 5v15q5-2 10 0 5-2 10 0V5q-5-2-10 1v14',
    bookmark: 'M5 3h14v18l-7-4-7 4ZM9 8h6',
    playBox: 'M3 4h18v16H3zM10 9v6l5-3z',
    flask: 'M9 3h6m-5 0v7l-7 10q0 1 2 1h14q2 0 2-1l-7-10V3M7 15h10',
    minus: 'M5 12h14',
    plus: 'M5 12h14M12 5v14',
    focus: 'M3 8V4h5m8 0h5v4M3 16v4h5m8 0h5v-4M8 9h8v6H8z',
    reset: 'M3 11a9 9 0 1 1 2 7M3 5v6h6',
    repeat: 'M3 11V8a2 2 0 0 1 2-2h15l-3-3m3 3-3 3M21 13v3a2 2 0 0 1-2 2H4l3 3m-3-3 3-3',
    prev: 'M5 5v14M19 5 8 12l11 7Z',
    next: 'M19 5v14M5 5l11 7L5 19Z',
    play: 'M7 4 20 12 7 20Z',
    pause: 'M6 5h3v14H6zm9 0h3v14h-3z',
    down: 'm6 9 6 6 6-6',
    up: 'm6 15 6-6 6 6',
    right: 'm9 6 6 6-6 6',
    left: 'm15 6-6 6 6 6',
    text: 'M5 3h10l4 4v14H5zM14 3v5h5M8 12h8m-8 4h6',
    quiz: 'M8 5H5v16h14V5h-3M9 3h6v4H9zM8.5 14l2.5 2.5 5-5',
    keyboard:
      'M2 5h20v14H2zM5 9h.1m3.4 0h.1m3.4 0h.1m3.4 0h.1m3.4 0h.1M5 12h.1m3.4 0h.1m3.4 0h.1m3.4 0h.1m3.4 0h.1M9 15h6',
    project: 'M2 4h20v2H2zm2 2v11h16V6m-8 11v4m-3 0h6M7 13l4-3 3 2 3-3',
    db: 'M20 6c0 4-16 4-16 0s16-4 16 0v12c0 4-16 4-16 0V6m0 6c0 4 16 4 16 0',
    bulb: 'M9 18h6c0-4 4-4 4-9a7 7 0 0 0-14 0c0 5 4 5 4 9Zm1 3h4',
    check: 'm4 12 5 5L20 6',
    close: 'M6 6l12 12M6 18 18 6',
    saved: 'M7 18H6a4 4 0 1 1 0-8 6 6 0 0 1 12-1 4.5 4.5 0 0 1 0 9h-1m-9-4 3 3 5-6',
    mail: 'M2 5h20v14H2zm1 1 9 7 9-7',
    download: 'M12 3v13m-5-5 5 5 5-5M4 15v6h16v-6',
    upload: 'M12 16V3m-5 5 5-5 5 5M4 15v6h16v-6',
    print: 'M6 9V3h12v6m0 8h3V9H3v8h3m0-3h12v7H6z',
    inbox: 'M3 13 7 5h10l4 8v6H3zM3 13h5l2 3h4l2-3h5',
    info: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 11v5m0-9v.3',
    drag: 'M9 5v.2M15 5v.2M9 12v.2M15 12v.2M9 19v.2M15 19v.2',
    arrow: 'M4 12h16m-6-6 6 6-6 6',
  };
  N.icon = (name, size = 18) => {
    const filled = ['prev', 'next', 'play', 'pause'].includes(name);
    return (
      '<svg aria-hidden="true" width="' +
      size +
      '" height="' +
      size +
      '" viewBox="0 0 24 24" fill="' +
      (filled ? 'currentColor' : 'none') +
      '" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="' +
      (paths[name] || paths.book) +
      '"/></svg>'
    );
  };
  document.querySelectorAll('[data-icon]').forEach((el) => {
    if (!(el instanceof HTMLElement)) return;
    el.insertAdjacentHTML('afterbegin', N.icon(el.dataset.icon));
    if (el.title) el.setAttribute('aria-label', el.title);
  });
})(NetViz);
