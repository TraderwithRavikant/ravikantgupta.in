/* "Daylight" hero: a terrain shaped from NIFTY's daily move on every trading day since August 2018 (moves.js),
   lit by a slow daylight sweep. Plain WebGL, no library. Pauses off screen and in hidden tabs.
   Reduced motion: one still frame. No WebGL: an SVG ridgeline drawn from the same data. */
(function () {
  if (!window.RG_MOVES) return;
  document.querySelectorAll('.landscape').forEach(function (host) {   // the home hero, and small accents such as section dividers
  var data = RG_MOVES.pct, COLS = 62, ROWS = Math.ceil(data.length / COLS);
  var still = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Height field: daily move % compressed with tanh so the 2020 crash (−13% to +9.5%) doesn't flatten
  // everything else, then lightly smoothed so ridges read as a landscape rather than noise.
  var H = [];
  for (var r = 0; r < ROWS; r++) {
    H[r] = [];
    for (var c = 0; c < COLS; c++) {
      var v = data[r * COLS + c]; if (v === undefined) v = 0;
      H[r][c] = Math.tanh(v / 1.6);
    }
  }
  function smooth(a) {
    return a.map(function (row, r) { return row.map(function (v, c) {
      var s = 0, w = 0;
      for (var dr = -1; dr <= 1; dr++) for (var dc = -2; dc <= 2; dc++) {
        var rr = r + dr, cc = c + dc; if (rr < 0 || rr >= ROWS || cc < 0 || cc >= COLS) continue;
        var k = (dr === 0 ? 2 : 1) * (3 - Math.abs(dc)); s += a[rr][cc] * k; w += k;
      }
      return s / w;
    }); });
  }
  H = smooth(H);

  function themeColors() {
    var cs = getComputedStyle(document.documentElement);
    function rgb(name) { var p = document.createElement('i'); p.style.color = 'var(' + name + ')'; document.body.appendChild(p); var m = getComputedStyle(p).color.match(/\d+/g).map(Number); p.remove(); return m.slice(0, 3).map(function (x) { return x / 255; }); }
    return { paper: rgb('--paper'), accent: rgb('--accent'), up: rgb('--up'), grid: rgb('--grid') };
  }

  var canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  var gl = canvas.getContext('webgl', { antialias: true, alpha: false, powerPreference: 'low-power' });
  if (!gl) { svgFallback(); return; }
  host.appendChild(canvas);
  host.classList.add('has-gl');

  // Mesh: x across the 62 sessions in a row, z through time (oldest at the back), y = height.
  var pos = [], nrm = [], idx = [], line = [];
  function P(r, c) { return [c / (COLS - 1) * 3.0 - 1.5, H[r][c] * 0.21, r / (ROWS - 1) * 2.6 - 1.8]; }
  for (var r2 = 0; r2 < ROWS; r2++) for (var c2 = 0; c2 < COLS; c2++) {
    var p = P(r2, c2), l = P(r2, Math.max(c2 - 1, 0)), rt = P(r2, Math.min(c2 + 1, COLS - 1)), u = P(Math.max(r2 - 1, 0), c2), d = P(Math.min(r2 + 1, ROWS - 1), c2);
    var dx = [rt[0] - l[0], rt[1] - l[1], rt[2] - l[2]], dz = [d[0] - u[0], d[1] - u[1], d[2] - u[2]];
    var n = [dz[1] * dx[2] - dz[2] * dx[1], dz[2] * dx[0] - dz[0] * dx[2], dz[0] * dx[1] - dz[1] * dx[0]];
    var len = Math.hypot(n[0], n[1], n[2]) || 1; if (n[1] < 0) len = -len;
    pos.push(p[0], p[1], p[2]); nrm.push(n[0] / len, n[1] / len, n[2] / len);
  }
  for (var r3 = 0; r3 < ROWS - 1; r3++) for (var c3 = 0; c3 < COLS - 1; c3++) {
    var a = r3 * COLS + c3, b = a + 1, e = a + COLS, f = e + 1;
    idx.push(a, e, b, b, e, f);
  }
  for (var r4 = 0; r4 < ROWS; r4++) for (var c4 = 0; c4 < COLS - 1; c4++) { var s = r4 * COLS + c4; line.push(s, s + 1); }

  var VS = 'attribute vec3 p;attribute vec3 n;uniform mat4 m;uniform float lift;varying vec3 vn;varying vec3 vp;' +
    'void main(){vn=n;vp=p;gl_Position=m*vec4(p.x,p.y+lift,p.z,1.0);}';
  var FS = 'precision mediump float;varying vec3 vn;varying vec3 vp;uniform vec3 sun;uniform float sweep;uniform vec3 ink;uniform vec3 acc;uniform vec3 hi;uniform float lineMode;' +
    'void main(){float d=max(dot(normalize(vn),normalize(sun)),0.0);' +
    'float band=exp(-pow((vp.x-sweep)/0.45,2.0));' +
    'float fog=smoothstep(-1.8,0.8,vp.z);' +
    'float k=(0.22+0.85*d*band)*mix(0.4,1.0,fog);' +
    'vec3 c=lineMode>0.5?mix(ink,mix(acc,hi,band*d),0.25+0.75*k):mix(ink,acc,k*0.55);' +
    'gl_FragColor=vec4(c,1.0);}';
  function sh(t, src) { var o = gl.createShader(t); gl.shaderSource(o, src); gl.compileShader(o); return o; }
  var prog = gl.createProgram(); gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { canvas.remove(); host.classList.remove('has-gl'); svgFallback(); return; }
  gl.useProgram(prog);
  function buf(t, arr) { var b = gl.createBuffer(); gl.bindBuffer(t, b); gl.bufferData(t, arr, gl.STATIC_DRAW); return b; }
  buf(gl.ARRAY_BUFFER, new Float32Array(pos)); var lp = gl.getAttribLocation(prog, 'p'); gl.enableVertexAttribArray(lp); gl.vertexAttribPointer(lp, 3, gl.FLOAT, false, 0, 0);
  buf(gl.ARRAY_BUFFER, new Float32Array(nrm)); var ln = gl.getAttribLocation(prog, 'n'); gl.enableVertexAttribArray(ln); gl.vertexAttribPointer(ln, 3, gl.FLOAT, false, 0, 0);
  var triBuf = buf(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(idx)), lineBuf = buf(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(line));
  var U = {}; ['m', 'lift', 'sun', 'sweep', 'ink', 'acc', 'hi', 'lineMode'].forEach(function (k) { U[k] = gl.getUniformLocation(prog, k); });
  gl.enable(gl.DEPTH_TEST);

  function mul(a, b) { var o = new Float32Array(16); for (var i = 0; i < 4; i++) for (var j = 0; j < 4; j++) { var s = 0; for (var k = 0; k < 4; k++) s += a[k * 4 + j] * b[i * 4 + k]; o[i * 4 + j] = s; } return o; }
  function persp(fov, asp, nr, fr) { var f = 1 / Math.tan(fov / 2); return new Float32Array([f / asp, 0, 0, 0, 0, f, 0, 0, 0, 0, (fr + nr) / (nr - fr), -1, 0, 0, 2 * fr * nr / (nr - fr), 0]); }
  function lookAt(e, t) { var z = [e[0] - t[0], e[1] - t[1], e[2] - t[2]], zl = Math.hypot.apply(0, z); z = z.map(function (v) { return v / zl; });
    var x = [z[2], 0, -z[0]], xl = Math.hypot.apply(0, x); x = x.map(function (v) { return v / xl; }); var y = [z[1] * x[2] - z[2] * x[1], z[2] * x[0] - z[0] * x[2], z[0] * x[1] - z[1] * x[0]];
    return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -(x[0] * e[0] + x[1] * e[1] + x[2] * e[2]), -(y[0] * e[0] + y[1] * e[1] + y[2] * e[2]), -(z[0] * e[0] + z[1] * e[1] + z[2] * e[2]), 1]); }

  var col = themeColors();
  new MutationObserver(function () { col = themeColors(); if (!running) frame(lastT); }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  function size() {
    var dpr = Math.min(window.devicePixelRatio || 1, innerWidth < 760 ? 1 : 1.5), w = host.clientWidth, h = host.clientHeight;   // lighter on phones
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); gl.viewport(0, 0, canvas.width, canvas.height);
  }
  // Scroll: progress through the hero (0 at the top, 1 when it has scrolled away).
  var heroEl = host.parentNode, scrollP = 0, lastScroll = -1e9, sweepNow = 0;
  function readScroll() { var r = heroEl.getBoundingClientRect(); scrollP = Math.min(Math.max(-r.top / Math.max(r.height, 1), 0), 1); }
  addEventListener('scroll', function () { readScroll(); lastScroll = performance.now(); }, { passive: true });
  readScroll();

  var lastT = 9000;
  function frame(t) {
    lastT = t;
    var asp = canvas.width / canvas.height, s = t / 1000, glide = still ? 0 : scrollP * 1.1;
    var m = asp < 0.9   // phones: look down more steeply so the terrain fills the tall hero
      ? mul(persp(0.95, asp, 0.1, 10), lookAt([0, 1.25, 0.95 - glide], [0, -0.1, -0.35 - glide]))
      : mul(persp(0.7, asp, 0.1, 10), lookAt([0, 0.78 - glide * 0.15, 1.42 - glide], [0, -0.05, -0.32 - glide]));
    // Idle: the daylight crosses the landscape about every 50 s. While scrolling it follows the scroll, then eases back.
    var scrolling = !still && t - lastScroll < 1500;
    var target = scrolling ? -1.4 + 2.8 * scrollP : Math.sin(s * 0.12) * 1.4;
    sweepNow = still ? target : sweepNow + (target - sweepNow) * 0.05;
    var sweep = sweepNow;
    gl.clearColor(col.paper[0], col.paper[1], col.paper[2], 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniformMatrix4fv(U.m, false, m);
    gl.uniform3f(U.sun, Math.sin(s * 0.12) * 0.9, 0.55, 0.35); gl.uniform1f(U.sweep, sweep);
    gl.uniform3fv(U.ink, col.paper); gl.uniform3fv(U.acc, col.accent); gl.uniform3fv(U.hi, col.up);
    gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1, 1);
    gl.uniform1f(U.lineMode, 0); gl.uniform1f(U.lift, 0); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, triBuf); gl.drawElements(gl.TRIANGLES, idx.length, gl.UNSIGNED_SHORT, 0);
    gl.disable(gl.POLYGON_OFFSET_FILL);
    gl.uniform1f(U.lineMode, 1); gl.uniform1f(U.lift, 0.002); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, lineBuf); gl.drawElements(gl.LINES, line.length, gl.UNSIGNED_SHORT, 0);
  }
  var running = false, visible = true, raf = 0;
  function loop(t) { frame(t); raf = running ? requestAnimationFrame(loop) : 0; }
  function update() {
    var go = !still && visible && !document.hidden;
    if (go && !running) { running = true; raf = requestAnimationFrame(loop); }
    if (!go) { running = false; cancelAnimationFrame(raf); }
  }
  size(); sweepNow = Math.sin(lastT / 1000 * 0.12) * 1.4; frame(lastT);
  addEventListener('resize', function () { size(); sweepNow = Math.sin(lastT / 1000 * 0.12) * 1.4; frame(lastT); });
  new IntersectionObserver(function (es) { visible = es[0].isIntersecting; update(); }).observe(host);
  document.addEventListener('visibilitychange', update);
  update();

  function svgFallback() {
    // Same data as ridgelines, one line per block of 62 sessions, oldest at the top.
    var NS = 'http://www.w3.org/2000/svg', W = 1000, Hh = 420, svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + Hh); svg.setAttribute('preserveAspectRatio', 'xMidYMid slice'); svg.setAttribute('aria-hidden', 'true');
    for (var r = 0; r < ROWS; r++) {
      var y0 = 40 + r * (Hh - 70) / (ROWS - 1), d = '';
      for (var c = 0; c < COLS; c++) d += (c ? 'L' : 'M') + (c / (COLS - 1) * W).toFixed(1) + ' ' + (y0 - H[r][c] * 22).toFixed(1);
      var pth = document.createElementNS(NS, 'path'); pth.setAttribute('d', d); pth.setAttribute('fill', 'none');
      pth.setAttribute('stroke', 'var(--accent)'); pth.setAttribute('stroke-width', '1'); pth.setAttribute('opacity', (0.25 + 0.6 * r / ROWS).toFixed(2));
      svg.appendChild(pth);
    }
    host.appendChild(svg); host.classList.add('has-svg');
  }
  });
})();
