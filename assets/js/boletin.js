/* Boletín page (boletines-semanales/boletin/?f=2026-12-20): the text version of
   one weekly bulletin, from boletines/<fecha>.json, with the original PDF
   linked at the bottom. A bulletin without a text version shows just the
   PDF link. Needs main.js (PIBF); biblia-libros.js + biblia-ref.js turn the
   reading plan into Bible links when present. */
(function () {
  'use strict';
  var root = document.getElementById('boletin');
  var P = window.PIBF, B = window.BIBLIA;
  if (!root || !P) return;
  var esc = P.esc;
  // On the main Boletines page (data-home) this shows the latest bulletin,
  // with every past bulletin listed underneath.
  var home = root.hasAttribute('data-home');
  var DIAS7 = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
  var I = {
    pdf: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M12 18v-6M9 15l3 3 3-3"/></svg>',
    book: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2zM22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/></svg>',
    cake: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 21v-8a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8M4 16s.5-1 2-1 2.5 2 4 2 2.5-2 4-2 2.5 2 4 2 2-1 2-1M2 21h20M7 8v3M12 8v3M17 8v3M7 4h.01M12 4h.01M17 4h.01"/></svg>',
    clock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/></svg>',
    mega: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 11v2a1 1 0 0 0 1 1h2l5 4V6L6 10H4a1 1 0 0 0-1 1zM16 8a5 5 0 0 1 0 8M19 5a9 9 0 0 1 0 14"/></svg>',
    note: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/></svg>',
    ext: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6M15 3h6v6M10 14 21 3"/></svg>'
  };

  var f = (new URLSearchParams(location.search).get('f') || '').replace(/[^0-9-]/g, '');

  function longDate(iso) {
    var d = P.parseDate(iso);
    return DIAS7[d.getDay()] + ', ' + d.getDate() + ' de ' + P.MESES[d.getMonth()] + ' de ' + d.getFullYear();
  }
  // The reading plan runs Monday to Sunday of the week after the bulletin,
  // e.g. "Lunes" in the Dec 27 bulletin is Monday, Dec 28.
  function readingDate(iso, dia) {
    var k = DIAS7.map(function (x) { return x.toLowerCase(); }).indexOf(String(dia).trim().toLowerCase());
    if (k < 0) return '';
    var d = P.parseDate(iso);
    d.setDate(d.getDate() + (k === 0 ? 7 : k));
    return d.getDate() + ' de ' + P.MESES[d.getMonth()].toLowerCase();
  }
  function link(b) { return (home ? 'boletin/' : '') + '?f=' + b.archivo.replace(/^.*\//, '').replace(/\.pdf$/, ''); }

  // Bible links for a reading-plan line, e.g. "Mateo: capitulo 1, capitulo 2"
  function chips(text) {
    if (!B) return '';
    var refs = B.parse(String(text).replace(/:\s*cap[ií]tulos?/gi, ' ').replace(/\bcap[ií]tulos?\s*/gi, ''));
    if (!refs.length || refs.bad.length) return '';
    var out = [];
    refs.forEach(function (r) {
      var single = B.book(r.code)[3].length === 1;
      if (r.vers) return out.push([r.code, r.cap, r.vers, B.label(r)]);
      for (var c = r.cap; c <= (r.capFin || r.cap); c++) out.push([r.code, c, null, single ? r.nombre : r.nombre + ' ' + c]);
    });
    return out.map(function (c) {
      return '<a class="bib-chip" href="' + esc(B.url(c[0], c[1], c[2])) + '" target="_blank" rel="noopener">' + esc(c[3]) + I.ext + '</a>';
    }).join('');
  }
  function verseLink(ref) {
    if (!B) return esc(ref);
    var r = B.parse(String(ref).replace(/\s+y\s+\d+$/, ''))[0];
    return r ? '<a href="' + esc(B.url(r.code, r.cap, r.vers)) + '" target="_blank" rel="noopener">' + esc(ref) + ' ' + I.ext + '</a>' : esc(ref);
  }

  function section(icon, title, body, cls) {
    return '<section class="bol-card' + (cls ? ' ' + cls : '') + '"><h2>' + icon + '<span>' + esc(title) + '</span></h2>' + body + '</section>';
  }

  function render(entry, list, d) {
    var i = list.indexOf(entry);
    var newer = list[i - 1], older = list[i + 1];
    var iso = f;
    if (!home) document.title = 'Boletín del ' + P.parseDate(iso).getDate() + ' de ' + P.MESES[P.parseDate(iso).getMonth()] + ' de ' + P.parseDate(iso).getFullYear() + ' - Primera Iglesia Bautista Fundamental';
    var pdf = P.imageUrl(entry.archivo);
    var h = '<header class="bol-head">' +
      (home ? '<p class="bol-kicker">Boletín de esta semana</p>' : '<p class="bol-kicker"><a href="../">Boletines Semanales</a></p>') +
      (home ? '<h2 class="bol-title">' + esc(longDate(iso)) + '</h2>' : '<h1 class="bol-title">' + esc(longDate(iso)) + '</h1>') +
      '<p class="bol-head-pdf"><a href="' + esc(pdf) + '" target="_blank" rel="noopener">' + I.pdf + ' Descargar PDF</a></p>' +
      (d && d.bienvenida ? '<p class="bol-welcome">' + esc(d.bienvenida) + '</p>' : '') +
      '</header>';
    if (!d) {
      h += '<p class="bol-none">Este boletín está disponible solamente en PDF.</p>';
    } else {
      if (d.destacado) h += '<p class="bol-highlight">' + esc(d.destacado) + '</p>';
      if (d.versiculo && d.versiculo.texto) {
        h += '<figure class="bol-verse"><blockquote>“' + esc(d.versiculo.texto) + '”</blockquote>' +
          '<figcaption>' + verseLink(d.versiculo.ref) + '</figcaption></figure>';
      }
      var main = '', side = '';
      if (d.anuncios && d.anuncios.length) {
        main += section(I.mega, 'Anuncios', d.anuncios.map(function (a) {
          return '<div class="bol-ann">' + (a.titulo ? '<h3>' + esc(a.titulo) + '</h3>' : '') + '<p>' + esc(a.texto) + '</p></div>';
        }).join(''));
      }
      if (d.notas && d.notas.length) {
        main += section(I.note, 'Notas', '<ul class="bol-notes">' + d.notas.map(function (n) { return '<li>' + esc(n) + '</li>'; }).join('') + '</ul>', 'bol-card-notes');
      }
      if (d.lectura && d.lectura.dias && d.lectura.dias.length) {
        side += section(I.book, 'Lectura bíblica de la semana',
          (d.lectura.titulo ? '<p class="bol-sub">' + esc(d.lectura.titulo) + '</p>' : '') +
          '<ol class="bol-read">' + d.lectura.dias.map(function (x) {
            var c = chips(x.texto);
            var dd = readingDate(iso, x.dia);
            return '<li><strong>' + esc(x.dia) + (dd ? '<small>' + esc(dd) + '</small>' : '') + '</strong><span class="bib-chips">' + (c || esc(x.texto)) + '</span></li>';
          }).join('') + '</ol>');
      }
      if (d.cumpleanos && d.cumpleanos.length) {
        side += section(I.cake, 'Feliz cumpleaños', '<ul class="bol-bdays">' + d.cumpleanos.map(function (b) {
          return '<li><span>' + esc(b.nombre) + '</span><span>' + esc(b.fecha) + '</span></li>';
        }).join('') + '</ul>');
      }
      if (d.actividades && d.actividades.length) {
        side += section(I.clock, 'Actividades de la semana', d.actividades.map(function (a) {
          return '<h3>' + esc(a.dia) + '</h3><ul class="bol-acts">' + a.items.map(function (it) {
            return '<li><span>' + esc(it.nombre) + '</span><span>' + esc(it.hora) + '</span></li>';
          }).join('') + '</ul>';
        }).join(''));
      }
      h += '<div class="bol-grid"><div class="bol-col">' + main + '</div><div class="bol-col">' + side + '</div></div>';
    }
    h += '<div class="bol-pdf"><a class="btn btn-bold" href="' + esc(pdf) + '" target="_blank" rel="noopener">' + I.pdf + ' Ver el boletín original (PDF)</a></div>' +
(home ? archive(list, entry) :       '<nav class="bol-nav" aria-label="Otros boletines">' +
      (older ? '<a href="' + link(older) + '" rel="prev">‹ ' + esc(older.fecha) + '</a>' : '<span></span>') +
      (newer ? '<a href="' + link(newer) + '" rel="next">' + esc(newer.fecha) + ' ›</a>' : '<span></span>') +
      '</nav>');
    root.innerHTML = h;
  }

  function archive(list, current) {
    var past = list.filter(function (b) { return b !== current; });
    if (!past.length) return '';
    var byYear = {}, years = [];
    past.forEach(function (b) {
      var y = (b.fecha.match(/\d{4}/) || ['Otros'])[0];
      if (!byYear[y]) { byYear[y] = []; years.push(y); }
      byYear[y].push(b);
    });
    return '<section class="bol-archive" aria-labelledby="bol-archive-h"><h2 id="bol-archive-h">Boletines anteriores</h2>' +
      years.map(function (y) {
        return '<h3>' + esc(y) + '</h3><ul>' + byYear[y].map(function (b) {
          return '<li><a href="' + esc(link(b)) + '">' + esc(b.fecha.replace(/,\s*\d{4}$/, '')) + '</a>' +
            '<a class="bol-archive-pdf" href="' + esc(P.imageUrl(b.archivo)) + '" target="_blank" rel="noopener" aria-label="PDF del ' + esc(b.fecha) + '">PDF</a></li>';
        }).join('') + '</ul>';
      }).join('') + '</section>';
  }

  P.loadData('boletines.json').then(function (list) {
    list = list || [];
    if (!f && list.length) f = list[0].archivo.replace(/^.*\//, '').replace(/\.pdf$/, '');
    var entry = list.filter(function (b) { return b.archivo === 'boletines/' + f + '.pdf'; })[0];
    if (!entry) { root.innerHTML = '<p class="bol-none">No se encontró ese boletín. <a href="' + (home ? './' : '../') + '">Ver todos los boletines</a></p>'; return; }
    fetch(P.imageUrl('boletines/' + f + '.json'), { cache: 'no-cache' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .catch(function () { return null; })
      .then(function (d) { render(entry, list, d); });
  }).catch(function () {
    root.innerHTML = '<p class="bol-none">No se pudo cargar el boletín. Intente de nuevo más tarde.</p>';
  });
})();
