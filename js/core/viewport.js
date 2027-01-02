// @ts-check
(function (N) {
  const { $, engine: E } = N;
  let scale = 1,
    panX = 0,
    panY = 0,
    drag;
  function zoom(value) {
    scale = Math.min(2, Math.max(0.7, Math.round(value * 10) / 10));
    if (scale <= 1) panX = panY = 0;
    const width = $('#viewport').clientWidth,
      height = $('#viewport').clientHeight;
    panX = Math.min((width * (scale - 1)) / 2, Math.max((-width * (scale - 1)) / 2, panX)) * Number(scale > 1);
    panY = Math.min((height * (scale - 1)) / 2, Math.max((-height * (scale - 1)) / 2, panY)) * Number(scale > 1);
    $('#scene').style.transform = 'translate(' + panX + 'px,' + panY + 'px) scale(' + scale + ')';
    $('#scale').textContent = Math.round(scale * 100) + '%';
    $('#viewport').classList.toggle('zoomed', scale > 1);
  }
  const viewport = $('#viewport');
  viewport.onpointerdown = (e) => {
    if (scale <= 1 || e.target.closest('button,[data-node],[data-inspect],[data-console]')) return;
    drag = [e.clientX - panX, e.clientY - panY];
    viewport.setPointerCapture(e.pointerId);
  };
  viewport.onpointermove = (e) => {
    if (drag) {
      panX = e.clientX - drag[0];
      panY = e.clientY - drag[1];
      zoom(scale);
    }
  };
  viewport.onlostpointercapture = () => (drag = null);
  new ResizeObserver(() => {
    zoom(scale);
    E.redraw();
  }).observe(viewport);
  N.zoom = zoom;
  N.zoomBy = (delta) => zoom(scale + delta);
})(NetViz);
