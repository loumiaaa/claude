/* ==========================================================================
   Plateforme de suivi - Lamia — Maquette · briques d'interface communes
   - gabarits (chips, priorités, étiquettes, échéances, durées) ;
   - couches : modales et tiroir (focus piégé puis restitué, Échap, inert) ;
   - menus contextuels (« Déplacer vers… »), toasts, annonces lecteur d'écran ;
   - icônes illustratives au trait (design/icons.js).
   ========================================================================== */
(function (L) {
  'use strict';

  var D = L.dates;
  var NB = D.NBSP;

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function icon(name, opts) {
    return window.LamiaIcons ? window.LamiaIcons.svg(name, opts || {}) : '';
  }

  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

  function plural(n, one, many) { return n + NB + (n > 1 ? (many || one + 's') : one); }

  /* --- Couleurs de catégories (tokens uniquement, cf. app.css .hue--*) --- */
  var PALETTE = [
    { id: 'flowline', label: 'Bleu Flow Line' },
    { id: 'carnet', label: 'Violet Carnet' },
    { id: 'auto', label: 'Aqua' },
    { id: 'blue', label: 'Bleu soutenu' },
    { id: 'violet', label: 'Violet soutenu' },
    { id: 'periwinkle', label: 'Pervenche' },
    { id: 'lilac', label: 'Lilas' },
    { id: 'mint', label: 'Menthe' },
    { id: 'lavender', label: 'Lavande grise' }
  ];
  var DA_CHIPS = { flowline: 'chip--flowline', carnet: 'chip--carnet', auto: 'chip--auto' };

  // Couleur libre (#RRGGBB) : une classe .hue--x<hex> est créée à la volée
  var HEX_RE = /^#[0-9a-f]{6}$/i, customHues = {}, hueSheet = null;
  function isHex(col) { return typeof col === 'string' && HEX_RE.test(col); }
  function ensureHue(k) {
    if (customHues[k]) return;
    customHues[k] = 1;
    // CSSOM (insertRule) : permis par la CSP, contrairement à une balise <style>
    var rule = '.hue--x' + k + ' { --hue: #' + k + '; --hue-soft: color-mix(in srgb, #' + k + ' 18%, transparent); --hue-ink: color-mix(in srgb, #' + k + ' 52%, var(--color-text)); }';
    try {
      if (!hueSheet) {
        if (typeof CSSStyleSheet === 'function' && 'adoptedStyleSheets' in document) {
          hueSheet = new CSSStyleSheet();
          document.adoptedStyleSheets = Array.prototype.slice.call(document.adoptedStyleSheets).concat([hueSheet]);
        } else {
          hueSheet = Array.prototype.filter.call(document.styleSheets, function (x) { try { return !!x.cssRules; } catch (e) { return false; } }).pop();
        }
      }
      if (hueSheet) hueSheet.insertRule(rule, hueSheet.cssRules.length);
    } catch (e) { /* couleur par défaut */ }
  }
  function hue(c) {
    var col = c ? c.color : 'flowline';
    if (isHex(col)) { var k = col.slice(1).toLowerCase(); ensureHue(k); return 'hue--x' + k; }
    return 'hue--' + (col || 'flowline');
  }

  // Pastilles de couleur + couleur personnalisée (sélecteur du système)
  function paletteHTML(cur, label, keyPrefix) {
    var custom = isHex(cur);
    return '<div class="palette" role="group" aria-label="' + esc(label || 'Couleur') + '">' +
      PALETTE.map(function (p) {
        return '<button type="button" class="palette__swatch hue--' + p.id + '" data-color="' + p.id + '"' + (keyPrefix ? ' data-focus-key="' + keyPrefix + p.id + '"' : '') +
          ' aria-pressed="' + (cur === p.id) + '" title="' + esc(p.label) + '"><span class="sr-only">' + esc(p.label) + '</span></button>';
      }).join('') +
      '<label class="palette__swatch palette__custom' + (custom ? ' is-on' : '') + '" title="Autre couleur…"' + (custom ? ' style="--hue:' + cur + '"' : '') + '>' +
        '<span class="sr-only">Autre couleur</span>' + icon('pencil', { size: 13 }) +
        '<input type="color" data-color-custom value="' + (custom ? cur.toLowerCase() : '#1764f2') + '"' + (keyPrefix ? ' data-focus-key="' + keyPrefix + 'custom"' : '') + '></label>' +
    '</div>';
  }

  // Créer ou modifier une catégorie : nom libre, couleur libre, pôle d'heures
  function categoryDialog(o) {
    o = o || {};
    var S = L.store, c = o.cat || null, st = S.get();
    var used = st.categories.map(function (x) { return x.color; });
    var color = c ? c.color : ((PALETTE.filter(function (p) { return used.indexOf(p.id) < 0; })[0] || {}).id || '#1764F2');
    var group = c ? c.group : (o.group || 'auto-entreprise');
    function preview() { return '<span class="chip chip--cat ' + hue({ color: color }) + '" data-cat-preview>' + esc((c && c.name) || 'Ma catégorie') + '</span>'; }
    dialog({
      title: c ? 'Modifier la catégorie' : 'Nouvelle catégorie', returnTo: o.returnTo,
      desc: c ? '' : 'Un client, un projet, une activité… avec la couleur de ton choix.',
      body:
        '<div class="field"><label class="label" for="cd-name">Nom</label>' +
          '<input class="input" id="cd-name" name="name" maxlength="40" autocomplete="off" value="' + esc(c ? c.name : '') + '" placeholder="Ex. Studio Mila, Formation, Perso…">' +
          '<p class="hint" data-cd-err hidden>Donne-lui un nom.</p></div>' +
        '<div class="field"><span class="label">Couleur</span><div data-cd-palette>' + paletteHTML(color, 'Couleur de la catégorie') + '</div></div>' +
        '<div class="field"><label class="label" for="cd-group">Heures comptées dans</label><select class="select" id="cd-group" name="group">' +
          [['flowline', S.groupName('flowline')], ['auto-entreprise', S.groupName('auto-entreprise')]].map(function (g) {
            return '<option value="' + g[0] + '"' + (g[0] === group ? ' selected' : '') + '>' + esc(g[1]) + '</option>';
          }).join('') + '</select></div>' +
        '<div class="cat-preview"><span class="text-sm text-muted">Aperçu</span><span data-cd-prev>' + preview() + '</span></div>',
      confirmLabel: c ? 'Enregistrer' : 'Créer la catégorie',
      initialFocus: '#cd-name',
      onMount: function (form) {
        var pal = form.querySelector('[data-cd-palette]'), prev = form.querySelector('[data-cd-prev]'), name = form.name;
        function paint() {
          prev.innerHTML = preview();
          prev.firstChild.textContent = name.value.trim() || (c && c.name) || 'Ma catégorie';
          $$('[data-color]', pal).forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-color') === color)); });
          var cu = pal.querySelector('.palette__custom');
          cu.classList.toggle('is-on', isHex(color));
          if (isHex(color)) cu.style.setProperty('--hue', color);
        }
        pal.addEventListener('click', function (e) { var b = e.target.closest('[data-color]'); if (b) { color = b.getAttribute('data-color'); paint(); } });
        pal.addEventListener('input', function (e) { if (e.target.hasAttribute('data-color-custom')) { color = e.target.value.toUpperCase(); paint(); } });
        name.addEventListener('input', function () { form.querySelector('[data-cd-err]').hidden = true; paint(); });
      },
      onConfirm: function (form) {
        var n = form.name.value.trim();
        if (!n) { form.querySelector('[data-cd-err]').hidden = false; form.name.focus(); return false; }
        var res;
        if (c) { S.updateCategory(c.id, { name: n, color: color, group: form.group.value }); res = S.category(c.id); }
        else res = S.addCategory({ name: n, color: color, group: form.group.value });
        announce(c ? 'Catégorie modifiée : ' + n : 'Catégorie créée : ' + n);
        if (o.onSave) setTimeout(function () { o.onSave(res); }, 0);
      }
    });
  }

  function catChip(c, extra) {
    if (!c) return '';
    return '<span class="chip chip--cat ' + (DA_CHIPS[c.color] || '') + ' ' + hue(c) + (extra ? ' ' + extra : '') + '">' + esc(c.name) + '</span>';
  }

  function catDot(c) { return '<span class="cat-dot ' + hue(c) + '" aria-hidden="true"></span>'; }

  function statusChip(s) { return '<span class="chip chip--' + s + '">' + esc(L.q.statusLabel(s)) + '</span>'; }

  function prio(p, opts) {
    return '<span class="prio prio--' + p + '"' + (opts && opts.title ? ' title="Priorité ' + esc(L.q.prioLabel(p).toLowerCase()) + '"' : '') + '>' +
      (opts && opts.long ? 'Priorité ' + esc(L.q.prioLabel(p).toLowerCase()) : esc(L.q.prioLabel(p))) + '</span>';
  }

  function tags(list, max) {
    if (!list || !list.length) return '';
    var shown = max ? list.slice(0, max) : list;
    return shown.map(function (g) { return '<span class="tag">' + esc(g) + '</span>'; }).join('') +
      (max && list.length > max ? '<span class="tag tag--more">+' + (list.length - max) + '</span>' : '');
  }

  function progress(v, cls) {
    return '<span class="progress ' + (cls || '') + '" style="--value:' + Math.round(v) + '" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + Math.round(v) + '" aria-label="Avancement ' + Math.round(v) + NB + '%"></span>';
  }

  // Échéance : ton doux, jamais alarmant (« à replanifier »)
  function due(t) {
    if (!t.endDate) return null;
    var today = D.today();
    if (t.status === 'done') return { tone: 'done', text: D.dayMonth(t.endDate), long: 'Échéance ' + D.short(t.endDate) };
    // En pause : la date reste visible, sans relance ni « à replanifier »
    if (t.status === 'paused') return { tone: 'normal', text: D.dayMonth(t.endDate), long: 'Échéance ' + D.dayMonthLong(t.endDate) + ' (en pause)' };
    var n = D.diff(today, t.endDate);
    if (n < 0) return { tone: 'late', text: 'À replanifier', long: 'Échéance passée (' + D.short(t.endDate) + '), à replanifier' };
    if (n === 0) return { tone: 'today', text: 'Aujourd’hui', long: 'Échéance aujourd’hui' };
    if (n <= 2) return { tone: 'soon', text: D.relative(t.endDate), long: 'Échéance ' + D.dayMonthLong(t.endDate) };
    if (n < 7) return { tone: 'week', text: D.relative(t.endDate), long: 'Échéance ' + D.dayMonthLong(t.endDate) };
    return { tone: 'normal', text: D.dayMonth(t.endDate), long: 'Échéance ' + D.dayMonthLong(t.endDate) };
  }

  function dueBadge(t) {
    var d = due(t);
    if (!d) return '';
    return '<span class="due due--' + d.tone + '" title="' + esc(d.long) + '">' + icon(d.tone === 'late' ? 'refresh' : 'calendar') +
      '<span>' + esc(d.text) + '</span><span class="sr-only">, ' + esc(d.long) + '</span></span>';
  }

  /* --- Icônes illustratives (au trait, dessinées pour la plateforme) ------------
     scale 1 : icône dans le texte ; 2 : pastille ronde (cartes) ; 3 : grande pastille. */
  var ICO_SIZE = { 1: 18, 2: 20, 3: 26 };
  function pixelImg(name, scale, cls, alt) {
    var s = scale >= 3 ? 3 : scale >= 2 ? 2 : 1;
    var n = window.LamiaIcons && window.LamiaIcons.has(name) ? name : 'sparkle';
    var mood = /^mood-[1-5]$/.test(name) ? ' ico--' + name : '';
    return '<span class="ico ico--s' + s + mood + ' ' + (cls || '') + '"' + (alt ? '' : ' aria-hidden="true"') + '>' + icon(n, { size: ICO_SIZE[s], title: alt || '' }) + '</span>';
  }
  function px(name, scale, alt) { return pixelImg(name, scale || 1, 'px-ico', alt || ''); }
  // Icône pour un graphique SVG (humeurs de la courbe) : <svg> imbriqué, placé en x, y
  function chartIcon(name, x, y, size) {
    var svg = icon(name, { size: size || 16 });
    return svg.replace('<svg ', '<svg x="' + x + '" y="' + y + '" class="chart__ico ico--' + name + '" ');
  }

  /* --- Humeur ------------------------------------------------------------ */
  var MOODS = [
    { level: 1, label: 'Au plus bas' },
    { level: 2, label: 'Bof' },
    { level: 3, label: 'Ça va' },
    { level: 4, label: 'Bien' },
    { level: 5, label: 'Au top' }
  ];
  function moodLabel(level) { return (MOODS[level - 1] || {}).label || ''; }

  /* --- Annonces (lecteur d'écran) ----------------------------------------- */
  function announce(text) {
    var el = document.getElementById('sr-live');
    if (!el) return;
    el.textContent = '';
    setTimeout(function () { el.textContent = text; }, 30);
  }

  /* --- Toasts ------------------------------------------------------------- */
  function toast(o) {
    var region = document.getElementById('toasts');
    if (!region) return null;
    var el = document.createElement('div');
    el.className = 'toast' + (o.kind ? ' toast--' + o.kind : '');
    el.setAttribute('role', o.kind === 'warning' ? 'alert' : 'status');
    var actions = (o.actions || []).map(function (a, i) {
      return '<button type="button" class="btn btn--soft btn--sm" data-toast-action="' + i + '">' + esc(a.label) + '</button>';
    }).join('');
    el.innerHTML = '<span class="toast__icon">' + icon(o.icon || (o.kind === 'success' ? 'check' : 'info')) + '</span>' +
      '<div class="toast__body"><div class="toast__title">' + esc(o.title) + '</div>' +
      (o.text ? '<div class="toast__text">' + esc(o.text) + '</div>' : '') +
      (actions ? '<div class="toast__actions">' + actions + '</div>' : '') + '</div>' +
      '<button type="button" class="btn btn--ghost btn--icon btn--sm" data-toast-close aria-label="Fermer la notification">' + icon('close') + '</button>';
    typo(el);
    var timer = null;
    function close() {
      clearTimeout(timer);
      if (!el.parentNode) return;
      el.classList.add('is-leaving');
      setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 180);
    }
    el.addEventListener('click', function (e) {
      var a = e.target.closest('[data-toast-action]');
      if (a) { var act = o.actions[+a.getAttribute('data-toast-action')]; close(); if (act && act.fn) act.fn(); return; }
      if (e.target.closest('[data-toast-close]')) close();
    });
    function arm() { timer = setTimeout(close, o.duration || 5000); }
    el.addEventListener('mouseenter', function () { clearTimeout(timer); });
    el.addEventListener('mouseleave', arm);
    el.addEventListener('focusin', function () { clearTimeout(timer); });
    region.appendChild(el);
    while (region.children.length > 4) region.removeChild(region.firstChild);
    arm();
    return { close: close, el: el };
  }

  /* --- Couches : modales et tiroir --------------------------------------- */
  var stack = [];
  var FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

  function visible(el) { return !!(el.offsetWidth || el.offsetHeight || el.getClientRects().length); }
  function focusables(root) { return $$(FOCUSABLE, root).filter(visible); }

  function setInert() {
    var top = stack[stack.length - 1];
    $$('[data-inert-root]').forEach(function (el) { el.inert = stack.length > 0; });
    stack.forEach(function (layer) { layer.el.inert = layer !== top; });
  }

  function openLayer(overlay, opts) {
    opts = opts || {};
    if (stack.some(function (l) { return l.el === overlay; })) return;
    var layer = { el: overlay, returnTo: opts.returnTo || document.activeElement, onClose: opts.onClose, fallbackFocus: opts.fallbackFocus, scrollY: window.scrollY };
    stack.push(layer);
    overlay.hidden = false;
    document.documentElement.classList.add('has-layer');
    setInert();
    var target = opts.initialFocus ? (typeof opts.initialFocus === 'string' ? $(opts.initialFocus, overlay) : opts.initialFocus) : null;
    target = target || focusables(overlay)[0];
    if (target) setTimeout(function () { target.focus(); }, 20);
  }

  function focusViewTitle() {
    var h = document.querySelector('.view:not([hidden]) h1');
    if (h) h.focus({ preventScroll: true });
  }

  // focusTarget (facultatif) : élément à focaliser à la place de l'origine (qui a pu disparaître)
  function closeLayer(overlay, reason, focusTarget) {
    var i = -1;
    stack.forEach(function (l, k) { if (l.el === overlay) i = k; });
    if (i < 0) return;
    var layer = stack.splice(i, 1)[0];
    overlay.hidden = true;
    if (!stack.length) document.documentElement.classList.remove('has-layer');
    setInert();
    if (layer.onClose) layer.onClose(reason);
    restoreFocus(layer, focusTarget);
    // La page reste là où on l'avait laissée (le focus ne la fait jamais remonter)
    if (!stack.length && layer.scrollY != null) keepScroll(layer.scrollY);
  }
  function restoreFocus(layer, focusTarget) {
    var quiet = { preventScroll: true };
    var back = focusTarget || layer.returnTo;
    if (!back || back === document.body || back === document.documentElement) {
      // Ouverte au chargement (humeur du matin) : on rend le focus au titre de l'onglet
      focusViewTitle();
      return;
    }
    if (document.contains(back) && visible(back)) { back.focus(quiet); return; }
    // L'origine a été re-rendue : on la retrouve par sa clé ; sinon repli explicite, puis titre de l'onglet (QA-03)
    var key = back.getAttribute && back.getAttribute('data-focus-key');
    var again = key ? document.querySelector('[data-focus-key="' + key + '"]') : null;
    if (again && visible(again)) { again.focus(quiet); return; }
    var fb = layer.fallbackFocus ? layer.fallbackFocus() : null;
    if (fb && document.contains(fb)) { fb.focus(quiet); return; }
    focusViewTitle();
  }
  // Remet la page à une position, sans animation (aussi après le rendu suivant)
  function keepScroll(y) {
    var hash = location.hash;
    var go = function () { if (location.hash === hash && Math.abs(window.scrollY - y) > 1) window.scrollTo({ top: y, left: 0, behavior: 'instant' }); };
    go();
    if (window.requestAnimationFrame) requestAnimationFrame(go);
  }

  function topLayer() { return stack[stack.length - 1] || null; }

  document.addEventListener('keydown', function (e) {
    var top = topLayer();
    if (!top) return;
    if (e.key === 'Escape') {
      if (document.querySelector('.menu:not([hidden])')) return;   // le menu se ferme d'abord
      e.preventDefault();
      closeLayer(top.el, 'escape');
      return;
    }
    if (e.key === 'Tab') {
      var f = focusables(top.el);
      if (!f.length) { e.preventDefault(); return; }
      var first = f[0], last = f[f.length - 1];
      if (e.shiftKey && (document.activeElement === first || !top.el.contains(document.activeElement))) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && (document.activeElement === last || !top.el.contains(document.activeElement))) { e.preventDefault(); first.focus(); }
    }
  });

  document.addEventListener('mousedown', function (e) {
    var top = topLayer();
    if (top && e.target === top.el) top.pendingBackdrop = true;
  });
  document.addEventListener('click', function (e) {
    var top = topLayer();
    if (top && e.target === top.el && top.pendingBackdrop) closeLayer(top.el, 'backdrop');
    if (top) top.pendingBackdrop = false;
  });

  /* --- Fenêtre de confirmation / saisie générique -------------------------- */
  function dialog(o) {
    var ov = document.getElementById('overlay-dialog');
    var body = o.body || (o.text ? '<p class="text-muted">' + esc(o.text) + '</p>' : '');
    ov.innerHTML =
      '<div class="modal ' + (o.size === 'lg' ? 'modal--lg' : o.size === 'md' ? 'modal--md' : 'modal--sm') + '" role="dialog" aria-modal="true" aria-labelledby="dlg-title"' + (o.text ? ' aria-describedby="dlg-desc"' : '') + '>' +
        '<form class="dialog-form" novalidate>' +
          '<div class="modal__header"><div><h2 class="modal__title" id="dlg-title">' + esc(o.title) + '</h2>' +
            (o.desc ? '<p class="modal__desc">' + esc(o.desc) + '</p>' : '') + '</div>' +
            '<button type="button" class="btn btn--ghost btn--icon" data-dlg-cancel aria-label="Fermer">' + icon('close') + '</button></div>' +
          '<div class="modal__body" id="dlg-desc">' + body + '</div>' +
          '<div class="modal__footer">' +
            (o.cancel === false ? '' : '<button type="button" class="btn btn--ghost" data-dlg-cancel>' + esc(o.cancelLabel || 'Annuler') + '</button>') +
            '<button type="submit" class="btn ' + (o.danger ? 'btn--danger' : 'btn--primary') + '">' + esc(o.confirmLabel || 'Valider') + '</button>' +
          '</div>' +
        '</form>' +
      '</div>';
    var form = ov.querySelector('form');
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (o.onConfirm && o.onConfirm(form) === false) return;
      closeLayer(ov, 'confirm');
    });
    $$('[data-dlg-cancel]', ov).forEach(function (b) { b.addEventListener('click', function () { closeLayer(ov, 'cancel'); }); });
    if (o.onMount) o.onMount(form);
    typo(ov);
    openLayer(ov, { initialFocus: o.initialFocus || 'input, select, [type="submit"]', returnTo: o.returnTo, fallbackFocus: o.fallbackFocus });
  }

  /* --- Menu contextuel (direct enfant de <body>) -------------------------- */
  var menuEl = null, menuAnchor = null, menuItems = null;

  function closeMenu(restore) {
    if (!menuEl || menuEl.hidden) return;
    menuEl.hidden = true;
    if (menuAnchor) menuAnchor.setAttribute('aria-expanded', 'false');
    if (restore !== false && menuAnchor && document.contains(menuAnchor)) menuAnchor.focus();
    menuAnchor = null;
  }

  function openMenu(anchor, items, opts) {
    opts = opts || {};
    if (!menuEl) {
      menuEl = document.createElement('div');
      menuEl.className = 'glass glass--strong menu';
      menuEl.setAttribute('role', 'menu');
      menuEl.hidden = true;
      document.body.appendChild(menuEl);
      menuEl.addEventListener('click', function (e) {
        var b = e.target.closest('[data-menu-i]');
        if (!b || b.getAttribute('aria-disabled') === 'true') return;
        var item = menuItems[+b.getAttribute('data-menu-i')];
        closeMenu(!item.keepFocusOff);
        if (item.onSelect) item.onSelect();
      });
      menuEl.addEventListener('keydown', function (e) {
        var list = $$('[data-menu-i]', menuEl);
        var i = list.indexOf(document.activeElement);
        if (e.key === 'ArrowDown') { e.preventDefault(); list[(i + 1) % list.length].focus(); }
        else if (e.key === 'ArrowUp') { e.preventDefault(); list[(i - 1 + list.length) % list.length].focus(); }
        else if (e.key === 'Home') { e.preventDefault(); list[0].focus(); }
        else if (e.key === 'End') { e.preventDefault(); list[list.length - 1].focus(); }
        else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeMenu(); }
        else if (e.key === 'Tab') { closeMenu(); }
      });
      document.addEventListener('pointerdown', function (e) {
        if (menuEl.hidden) return;
        if (!menuEl.contains(e.target) && !(menuAnchor && menuAnchor.contains(e.target))) closeMenu(false);
      });
      window.addEventListener('resize', function () { closeMenu(false); });
      document.addEventListener('scroll', function () { closeMenu(false); }, true);
    }
    if (menuAnchor === anchor && !menuEl.hidden) { closeMenu(); return; }
    menuItems = items;
    menuAnchor = anchor;
    menuEl.setAttribute('aria-label', opts.label || 'Actions');
    menuEl.innerHTML = items.map(function (it, i) {
      if (it.separator) return '<div class="menu__sep" role="separator"></div>';
      if (it.heading) return '<div class="menu__heading" role="presentation">' + esc(it.heading) + '</div>';
      var role = it.checked != null ? 'menuitemradio' : 'menuitem';
      return '<button type="button" class="menu__item' + (it.danger ? ' menu__item--danger' : '') + '" role="' + role + '" tabindex="-1" data-menu-i="' + i + '"' +
        (it.checked != null ? ' aria-checked="' + !!it.checked + '"' : '') + (it.disabled ? ' aria-disabled="true"' : '') + '>' +
        (it.icon ? icon(it.icon) : '<span class="menu__spacer"></span>') + '<span>' + esc(it.label) + '</span>' +
        (it.checked ? '<span class="menu__check">' + icon('check') + '</span>' : '') + (it.hint ? '<span class="menu__hint">' + esc(it.hint) + '</span>' : '') +
        '</button>';
    }).join('');
    // Rattacher au calque ouvert pour rester utilisable (le reste est inert)
    var top = topLayer();
    var host = top ? top.el : (document.getElementById('main') || document.body);   // QA-13 : dans un repère
    if (menuEl.parentNode !== host) host.appendChild(menuEl);
    menuEl.hidden = false;
    anchor.setAttribute('aria-expanded', 'true');
    var r = anchor.getBoundingClientRect();
    var mw = menuEl.offsetWidth, mh = menuEl.offsetHeight;
    var x = Math.min(window.innerWidth - mw - 12, Math.max(12, (opts.align === 'left' ? r.left : r.right - mw)));
    var y = r.bottom + 6;
    if (y + mh > window.innerHeight - 12) y = Math.max(12, r.top - mh - 6);
    menuEl.style.left = Math.round(x) + 'px';
    menuEl.style.top = Math.round(y) + 'px';
    var first = $$('[data-menu-i]:not([aria-disabled="true"])', menuEl)[0];
    if (first) first.focus();
  }

  /* --- Divers -------------------------------------------------------------- */
  function debounce(fn, ms) {
    var t = null;
    return function () { var a = arguments, self = this; clearTimeout(t); t = setTimeout(function () { fn.apply(self, a); }, ms); };
  }

  // Conserve le focus lors d'un re-rendu (clé data-focus-key)
  // Re-rendu d'une vue : le champ actif garde le focus et la page ne bouge pas
  function keepFocus(container, render) {
    var a = document.activeElement;
    var key = a && container.contains(a) ? a.getAttribute('data-focus-key') : null;
    var sel = a && key && (a.selectionStart != null) ? [a.selectionStart, a.selectionEnd] : null;
    var y = window.scrollY;
    // La hauteur ne s'effondre pas pendant le remplacement du contenu (sinon le navigateur remonte)
    container.style.minHeight = container.offsetHeight + 'px';
    render();
    if (key) {
      var el = container.querySelector('[data-focus-key="' + key + '"]');
      if (el) { el.focus({ preventScroll: true }); if (sel && el.setSelectionRange) try { el.setSelectionRange(sel[0], sel[1]); } catch (e) { /* rien */ } }
    }
    if (!stack.length) keepScroll(y);
    setTimeout(function () { container.style.minHeight = ''; }, 400);
  }

  function reducedMotion() {
    return window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  function download(filename, content, mime) {
    var blob = new Blob([content], { type: mime || 'text/plain;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url; a.download = filename; a.rel = 'noopener';
    document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(url); a.remove(); }, 400);
  }

  // Typographie française sur les nœuds texte rendus : espaces insécables
  // avant « : ; ! ? » et à l'intérieur des guillemets.
  function typoString(s) {
    return s.replace(/ ([:;!?»])/g, NB + '$1').replace(/« /g, '«' + NB).replace(/'/g, '’');
  }
  function typo(root) {
    if (!root) return;
    var w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode: function (n) {
        var p = n.parentNode;
        if (!p || p.nodeName === 'SCRIPT' || p.nodeName === 'STYLE' || p.nodeName === 'TEXTAREA') return NodeFilter.FILTER_REJECT;
        return /[ ][:;!?»]|« |'/.test(n.nodeValue) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP;
      }
    });
    var list = [];
    while (w.nextNode()) list.push(w.currentNode);
    list.forEach(function (n) { n.nodeValue = typoString(n.nodeValue); });
  }

  L.ui = {
    esc: esc, icon: icon, $: $, $$: $$, plural: plural, NB: NB, typo: typo, typoString: typoString,
    PALETTE: PALETTE, hue: hue, isHex: isHex, paletteHTML: paletteHTML, categoryDialog: categoryDialog, catChip: catChip, catDot: catDot, statusChip: statusChip, prio: prio, tags: tags,
    progress: progress, due: due, dueBadge: dueBadge,
    pixelImg: pixelImg, px: px, chartIcon: chartIcon, MOODS: MOODS, moodLabel: moodLabel,
    announce: announce, toast: toast, openLayer: openLayer, closeLayer: closeLayer, topLayer: topLayer, focusables: focusables,
    dialog: dialog, openMenu: openMenu, closeMenu: closeMenu, debounce: debounce, keepFocus: keepFocus,
    reducedMotion: reducedMotion, download: download
  };
})(window.Lamia = window.Lamia || {});
