/* Shelf: pull a book off the shelf and it opens to a two-page spread. The text comes from the plain list on the
   page (the same copy readers see without JavaScript). Esc, the Close button or a click outside closes it. */
(function () {
  var layer = document.getElementById('book-layer');
  if (!layer) return;
  var book = layer.querySelector('.book'), title = layer.querySelector('#bk-t'), closeBtn = layer.querySelector('.bk-close');
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var opener = null, timer = 0;

  function text(el, sel) { var n = el.querySelector(sel); return n ? n.textContent : ''; }

  function open(spine) {
    var i = spine.getAttribute('data-i');
    var item = document.querySelector('.pb[data-i="' + i + '"]');
    if (!item) return;
    clearTimeout(timer);
    opener = spine;
    var group = item.closest('.plain-group');
    title.textContent = text(item, '.t');
    layer.querySelector('.bk-a').textContent = text(item, '.a');
    layer.querySelector('.bk-cat').textContent = group ? text(group, 'h2') : '';
    layer.querySelector('.bk-why').textContent = text(item, '.why span');
    layer.querySelector('.bk-about').textContent = text(item, '.about span');
    layer.querySelector('.cv-t').textContent = text(item, '.t');
    layer.querySelector('.cv-a').textContent = text(item, '.a');
    book.style.setProperty('--tone', getComputedStyle(spine).getPropertyValue('--tone'));
    // start the book where its spine stands, so it seems to come off the shelf
    var r = spine.getBoundingClientRect();
    book.style.setProperty('--fx', (r.left + r.width / 2 - innerWidth / 2) + 'px');
    book.style.setProperty('--fy', (r.top + r.height / 2 - innerHeight / 2) + 'px');
    layer.classList.remove('on', 'closing');
    layer.hidden = false;
    spine.classList.add('out');
    document.documentElement.style.overflow = 'hidden';
    if (reduce) { layer.classList.add('on'); }
    else { book.getBoundingClientRect(); requestAnimationFrame(function () { layer.classList.add('on'); }); }
    title.focus({ preventScroll: true });
  }

  function close() {
    if (layer.hidden) return;
    var done = function () {
      layer.hidden = true;
      layer.classList.remove('on', 'closing');
      document.documentElement.style.overflow = '';
      if (opener) { opener.classList.remove('out'); opener.focus({ preventScroll: true }); }
    };
    if (reduce) return done();
    layer.classList.add('closing');
    timer = setTimeout(done, 230);
  }

  document.querySelectorAll('.spine').forEach(function (s) { s.addEventListener('click', function () { open(s); }); });
  layer.addEventListener('click', function (e) { if (e.target.closest('[data-close]')) close(); });
  document.addEventListener('keydown', function (e) {
    if (layer.hidden) return;
    if (e.key === 'Escape') { e.preventDefault(); close(); }
    if (e.key === 'Tab') {            // keep focus inside the open book: the title and the Close button
      e.preventDefault();
      (document.activeElement === closeBtn ? title : closeBtn).focus();
    }
  });
})();
