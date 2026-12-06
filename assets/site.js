/* Every page: the light/dark button. The home page also gets the cursor glow; entries get the word-by-word headline.
   Everything here is an enhancement: the pages read fully without it. */
(function () {
  var root = document.documentElement;
  var btn = document.getElementById('theme');
  if (btn) {
    var label = function () { btn.textContent = root.getAttribute('data-theme') === 'light' ? 'Dark' : 'Light'; };
    btn.addEventListener('click', function () {
      var next = root.getAttribute('data-theme') === 'light' ? 'dark' : 'light';
      root.setAttribute('data-theme', next);
      try { localStorage.setItem('rg-theme', next); } catch (e) {}
      label();
    });
    label();
  }
  var menu = document.querySelector('.menu');
  if (menu) document.addEventListener('click', function (e) { if (!menu.contains(e.target)) menu.removeAttribute('open'); });

  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  var h = document.querySelector('.kinetic');
  if (h) {
    h.innerHTML = h.textContent.split(' ').map(function (w, i) { return '<span class="w" style="--i:' + i + '">' + w + '</span>'; }).join(' ');
    h.classList.add('kin');
  }
  var glow = document.getElementById('glow');
  if (glow && matchMedia('(hover: hover) and (pointer: fine)').matches) {
    var x = 0, y = 0, queued = false;
    addEventListener('pointermove', function (e) {
      x = e.clientX; y = e.clientY; glow.classList.add('on');
      if (!queued) { queued = true; requestAnimationFrame(function () { glow.style.transform = 'translate(' + x + 'px,' + y + 'px)'; queued = false; }); }
    }, { passive: true });
    document.addEventListener('pointerleave', function () { glow.classList.remove('on'); });
  }
})();
