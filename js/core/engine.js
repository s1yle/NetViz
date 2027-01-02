// @ts-check
(function (N) {
  let raf = 0,
    previous = 0,
    elapsed = 0,
    motion,
    notified = false;
  const engine = (N.engine = {
    index: 0,
    speed: 1,
    repeat: false,
    auto: false,
    running: false,
    settled: false,
    goTo,
    play,
    pause,
    hold,
    toggle,
    redraw,
  });
  const scene = () => N.$('#scene');
  function stopFrame() {
    cancelAnimationFrame(raf);
    raf = previous = 0;
    engine.running = false;
  }
  function pause() {
    stopFrame();
    engine.auto = false;
    N.emit('transport');
  }
  function hold() {
    stopFrame();
    engine.auto = false;
    if (motion && motion.hide) motion.hide();
    N.emit('transport');
  }
  function goTo(i, auto = false, instant = false) {
    if (i < 0 || i >= N.current.steps.length) return;
    stopFrame();
    engine.auto = auto;
    engine.index = i;
    engine.settled = notified = false;
    elapsed = 0;
    const step = N.current.steps[i];
    scene().innerHTML = '';
    motion = N.renderers[N.current.mode](scene(), N.current, i);
    if (!motion) motion = { ms: 0, draw: () => {} };
    motion.end = motion.ms ? motion.ms + 1000 : step.dwell || 2600;
    engine.running = !instant && (auto || !!motion.ms);
    N.emit('step', step, i);
    if (instant) elapsed = motion.end;
    engine.settled = instant || (!engine.running && i === N.current.steps.length - 1);
    update();
    if (engine.running) raf = requestAnimationFrame(tick);
    N.emit('transport');
  }
  function update() {
    motion.draw(motion.ms ? Math.min(1, elapsed / motion.ms) : 1);
    if (!notified && elapsed >= motion.ms) {
      notified = true;
      N.emit('arrive', engine.index);
    }
  }
  function tick(time) {
    if (!engine.running) return;
    elapsed += previous ? Math.min(100, time - previous) * engine.speed : 0;
    previous = time;
    update();
    if (elapsed >= (engine.auto ? motion.end : motion.ms)) {
      stopFrame();
      engine.settled = true;
      if (engine.auto) N.emit('advance', true);
      else N.emit('transport');
    } else raf = requestAnimationFrame(tick);
  }
  function play() {
    if (engine.settled || elapsed >= motion.end) {
      if (engine.index === N.current.steps.length - 1) goTo(0, true);
      else N.emit('advance', true);
      return;
    }
    engine.running = engine.auto = true;
    if (!raf) raf = requestAnimationFrame(tick);
    N.emit('transport');
  }
  function toggle() {
    if (engine.running) pause();
    else play();
  }
  function redraw() {
    if (!motion) return;
    const end = motion.end;
    motion = N.renderers[N.current.mode](scene(), N.current, engine.index) || { ms: 0, draw: () => {} };
    motion.end = end;
    update();
  }
})(NetViz);
