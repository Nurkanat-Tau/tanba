/* TAÑBA — логика страницы: языки, форма листа ожидания, WhatsApp. Тексты берутся из content.js. */
(function () {
  'use strict';

  var CONTENT = window.TANBA_CONTENT;
  var CONFIG = window.TANBA_CONFIG || {};
  var LANGS = ['kk', 'ru'];
  var STORAGE_KEY = 'tanba-lang';

  var params = new URLSearchParams(location.search);
  var isDraft = params.get('draft') === '1';
  var isLocal = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  // utm_source: какая ссылка привела человека (ваш Instagram, Instagram брата и т.д.)
  var source = (params.get('utm_source') || '').replace(/[^\w.\-]/g, '').slice(0, 60);

  var lang = 'kk';
  var t = CONTENT.kk;

  document.documentElement.classList.add('js');

  /* ---------- Вспомогательное ---------- */

  function $(id) { return document.getElementById(id); }
  function get(obj, path) {
    return path.split('.').reduce(function (o, k) { return o == null ? o : o[k]; }, obj);
  }
  function storageGet() { try { return localStorage.getItem(STORAGE_KEY); } catch (e) { return null; } }
  function storageSet(v) { try { localStorage.setItem(STORAGE_KEY, v); } catch (e) { /* Instagram может запрещать */ } }

  // Пишет текст в элемент. В режиме ?draft=1 подсвечивает [заглушки].
  function setText(node, text) {
    text = text == null ? '' : String(text);
    if (!isDraft || text.indexOf('[') === -1) { node.textContent = text; return; }
    node.textContent = '';
    text.split(/(\[[^\]]*\])/).forEach(function (part) {
      if (!part) return;
      if (part.charAt(0) === '[') {
        var m = document.createElement('mark');
        m.className = 'draft';
        m.textContent = part;
        node.appendChild(m);
      } else {
        node.appendChild(document.createTextNode(part));
      }
    });
  }

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) setText(n, text);
    return n;
  }

  // В обычном режиме строки-заглушки целиком в скобках не показываем, в ?draft=1 — показываем.
  function isPlaceholder(s) { return /^\s*\[[^\]]*\]\s*$/.test(s || ''); }

  function waLink(text) {
    var num = String(CONFIG.whatsappNumber || '').replace(/\D/g, '');
    return 'https://wa.me/' + num + '?text=' + encodeURIComponent(text);
  }

  function imageSrc(key) { return (CONFIG.images && CONFIG.images[key]) || ''; }

  /* ---------- Списки из content.js ---------- */

  var openFaq = {};
  var renderers = {
    'hero.facts': function (box, items) {
      items.forEach(function (f) { box.appendChild(el('li', null, f)); });
    },
    'words.items': function (box, items) {
      items.forEach(function (it) {
        var row = el('div');
        var dt = el('dt', null, it.word);
        var kind = el('span', 'kind', it.kind);
        dt.appendChild(kind);
        row.appendChild(dt);
        row.appendChild(el('dd', null, it.text));
        box.appendChild(row);
      });
    },
    'features.items': function (box, items) {
      items.forEach(function (it) {
        var row = el('div');
        row.appendChild(el('dt', null, it.title));
        row.appendChild(el('dd', null, it.text));
        box.appendChild(row);
      });
    },
    'versions.items': function (box, items) {
      items.forEach(function (it) {
        var card = el('article', 'version-card');
        var img = document.createElement('img');
        img.src = imageSrc(it.id);
        img.width = 1000; img.height = 1100;
        img.loading = 'lazy'; img.decoding = 'async';
        img.alt = it.imageAlt;
        card.appendChild(img);
        card.appendChild(el('h3', null, it.title));
        card.appendChild(el('p', null, it.text));
        if (it.diff && (isDraft || !isPlaceholder(it.diff))) card.appendChild(el('p', 'diff', it.diff));
        box.appendChild(card);
      });
    },
    'edition.steps': function (box, items) {
      items.forEach(function (s) { box.appendChild(el('li', null, s)); });
    },
    'faq.items': function (box, items) {
      items.forEach(function (it, i) {
        var d = document.createElement('details');
        d.appendChild(el('summary', null, it.q));
        var a = el('div', 'answer');
        a.appendChild(el('p', null, it.a));
        d.appendChild(a);
        if (openFaq[i]) d.open = true;
        d.addEventListener('toggle', function () { openFaq[i] = d.open; });
        box.appendChild(d);
      });
    },
    'privacy.sections': function (box, items) {
      items.forEach(function (s) {
        box.appendChild(el('h2', null, s.h));
        box.appendChild(el('p', null, s.p));
      });
    },
  };

  /* ---------- Применение языка ---------- */

  function applyLang(next) {
    lang = LANGS.indexOf(next) === -1 ? 'kk' : next;
    t = CONTENT[lang];

    document.documentElement.lang = lang;
    var page = document.body.getAttribute('data-page');
    document.title = page === 'privacy' ? t.privacy.title + ' — TAÑBA' : t.meta.title;
    var md = document.querySelector('meta[name="description"]');
    if (md) md.setAttribute('content', t.meta.description);

    document.querySelectorAll('[data-t]').forEach(function (node) {
      setText(node, get(t, node.getAttribute('data-t')));
    });
    document.querySelectorAll('[data-t-attr]').forEach(function (node) {
      node.getAttribute('data-t-attr').split(';').forEach(function (pair) {
        var bits = pair.split(':');
        node.setAttribute(bits[0].trim(), get(t, bits[1].trim()) || '');
      });
    });
    document.querySelectorAll('[data-list]').forEach(function (box) {
      var key = box.getAttribute('data-list');
      box.textContent = '';
      renderers[key](box, get(t, key) || []);
    });

    document.querySelectorAll('.lang-switch button').forEach(function (b) {
      var code = b.getAttribute('data-lang');
      b.textContent = CONTENT.langButtons[code];
      b.setAttribute('aria-pressed', code === lang ? 'true' : 'false');
    });

    document.querySelectorAll('.js-wa').forEach(function (a) { a.href = waLink(t.whatsappText); });
    document.querySelectorAll('.js-wa-gift').forEach(function (a) { a.href = waLink(t.gifts.whatsappText); });

    // Заглушки, которые целиком в скобках, в обычном режиме прячем (например, примечание про тиснение).
    document.querySelectorAll('[data-hide-placeholder]').forEach(function (node) {
      node.hidden = !isDraft && isPlaceholder(node.textContent);
    });

    var insta = $('insta-link');
    if (insta) {
      if (CONFIG.instagramUrl) {
        insta.href = CONFIG.instagramUrl; insta.textContent = t.footer.instagram; insta.hidden = false;
      } else if (isDraft) {
        insta.removeAttribute('href'); setText(insta, t.footer.instagramMissing); insta.hidden = false;
      } else {
        insta.hidden = true;
      }
    }

    var founders = $('founders');
    if (founders) {
      var ft = t.founders.text;
      if (ft) { setText($('founders-text'), ft); founders.hidden = false; }
      else if (isDraft) { setText($('founders-text'), t.founders.draftPlaceholder); founders.hidden = false; }
      else founders.hidden = true;
    }

    if (form) { renderFormOptions(); refreshFormMessages(); }
  }

  function setLang(next) {
    applyLang(next);
    storageSet(lang);
    if (params.has('lang')) {
      params.set('lang', lang);
      try { history.replaceState(null, '', location.pathname + '?' + params.toString() + location.hash); } catch (e) { /* ничего */ }
    }
  }

  document.querySelectorAll('.lang-switch button').forEach(function (b) {
    b.addEventListener('click', function () { setLang(b.getAttribute('data-lang')); });
  });

  // Картинки из config.js
  document.querySelectorAll('[data-img]').forEach(function (img) { img.src = imageSrc(img.getAttribute('data-img')); });
  if (CONFIG.showSketchNote === false) document.querySelectorAll('.sketch-note').forEach(function (n) { n.hidden = true; });

  /* ---------- Форма ---------- */

  var form = $('waitlist-form');
  var nameInput, phoneInput, citySelect, consentInput, honeypot, submitBtn, summary, successBox, failBox;
  var errors = {};
  var sending = false;
  var lastResult = null;

  function choiceGroup(boxId, name, options, order) {
    var box = $(boxId);
    var checked = (form.querySelector('input[name="' + name + '"]:checked') || {}).value;
    box.textContent = '';
    order.forEach(function (key) {
      var label = el('label', 'choice');
      var input = document.createElement('input');
      input.type = 'radio'; input.name = name; input.value = key;
      if (checked === key) input.checked = true;
      label.appendChild(input);
      label.appendChild(el('span', null, options[key]));
      box.appendChild(label);
    });
  }

  // Город: значение — русское название (одинаковое в таблице для обоих языков).
  function renderFormOptions() {
    var selected = citySelect.selectedIndex;
    citySelect.textContent = '';
    var ph = document.createElement('option');
    ph.value = ''; ph.textContent = t.form.cityPlaceholder;
    citySelect.appendChild(ph);
    t.cities.forEach(function (label, i) {
      var o = document.createElement('option');
      o.value = CONTENT.ru.cities[i];
      o.textContent = label;
      citySelect.appendChild(o);
    });
    if (selected > 0) citySelect.selectedIndex = selected;
    choiceGroup('version-choices', 'version', t.form.versionOptions, ['teacher', 'student', 'unsure']);
    choiceGroup('purpose-choices', 'purpose', t.form.purposeOptions, ['self', 'gift', 'company']);
  }

  // Маска номера: +7 7XX XXX XX XX. Принимает и 8 708…, и +7708…, и 708…
  function phoneDigits(value) {
    var d = String(value).replace(/\D/g, '');
    if (/^\s*\+\s*7/.test(value)) d = d.slice(1);
    while (d.length > 10 && (d[0] === '7' || d[0] === '8')) d = d.slice(1);
    return d.slice(0, 10);
  }
  function formatPhone(d) {
    if (!d) return '';
    var out = '+7 ' + d.slice(0, 3);
    if (d.length > 3) out += ' ' + d.slice(3, 6);
    if (d.length > 6) out += ' ' + d.slice(6, 8);
    if (d.length > 8) out += ' ' + d.slice(8, 10);
    return out;
  }

  function validate(fields) {
    fields = fields || ['name', 'phone', 'consent'];
    fields.forEach(function (f) { delete errors[f]; });
    if (fields.indexOf('name') > -1 && !nameInput.value.trim()) errors.name = 'name';
    if (fields.indexOf('phone') > -1) {
      var d = phoneDigits(phoneInput.value);
      if (!d) errors.phone = 'phoneEmpty';
      else if (!/^7\d{9}$/.test(d)) errors.phone = 'phoneInvalid';
    }
    if (fields.indexOf('consent') > -1 && !consentInput.checked) errors.consent = 'consent';
    refreshFormMessages();
    return Object.keys(errors).length === 0;
  }

  function refreshFormMessages() {
    [['name', nameInput], ['phone', phoneInput], ['consent', consentInput]].forEach(function (pair) {
      var key = errors[pair[0]];
      var box = $('err-' + pair[0]);
      if (key) { box.textContent = t.form.errors[key]; box.hidden = false; pair[1].setAttribute('aria-invalid', 'true'); }
      else { box.hidden = true; box.textContent = ''; pair[1].removeAttribute('aria-invalid'); }
    });
    if (!summary.hidden) summary.textContent = t.form.errors.summary;
    submitBtn.textContent = sending ? t.form.sending : t.form.submit;
    if (lastResult) $('success-text').textContent = lastResult === 'dup' ? t.form.duplicateText : t.form.successText;
    updateFailLink();
  }

  function radioValue(name) { return (form.querySelector('input[name="' + name + '"]:checked') || {}).value || ''; }

  function updateFailLink() {
    var cityLabel = citySelect.selectedIndex > 0 ? citySelect.options[citySelect.selectedIndex].textContent : t.form.notSpecified;
    var v = radioValue('version');
    var text = t.form.failWhatsappText
      .replace('{name}', nameInput.value.trim() || t.form.notSpecified)
      .replace('{city}', cityLabel)
      .replace('{version}', v ? t.form.versionOptions[v] : t.form.notSpecified);
    $('fail-wa').href = waLink(text);
  }

  function scriptUrl() {
    // Для проверки на своём компьютере: ?testScript=/__mock-script?mode=ok (работает только на localhost)
    var test = params.get('testScript');
    if (isLocal && test && test.charAt(0) === '/') return test;
    return CONFIG.appsScriptUrl;
  }

  function showSuccess(dup) {
    lastResult = dup ? 'dup' : 'ok';
    form.hidden = true;
    failBox.hidden = true;
    refreshFormMessages();
    successBox.hidden = false;
    successBox.focus();
  }

  function showFail() {
    updateFailLink();
    failBox.hidden = false;
    failBox.focus();
  }

  if (form) {
    nameInput = $('f-name'); phoneInput = $('f-phone'); citySelect = $('f-city');
    consentInput = $('f-consent'); honeypot = $('f-website'); submitBtn = $('f-submit');
    summary = $('form-summary'); successBox = $('form-success'); failBox = $('form-fail');

    phoneInput.addEventListener('input', function () {
      phoneInput.value = formatPhone(phoneDigits(phoneInput.value));
      if (errors.phone) validate(['phone']);
    });
    phoneInput.addEventListener('focus', function () { if (!phoneInput.value) phoneInput.value = '+7 '; });
    phoneInput.addEventListener('blur', function () { if (phoneInput.value.trim() === '+7') phoneInput.value = ''; });
    nameInput.addEventListener('input', function () { if (errors.name) validate(['name']); });
    consentInput.addEventListener('change', function () { if (errors.consent) validate(['consent']); });
    form.addEventListener('change', updateFailLink);

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (sending) return;
      failBox.hidden = true;

      if (!validate()) {
        summary.hidden = false;
        summary.textContent = t.form.errors.summary;
        (errors.name ? nameInput : errors.phone ? phoneInput : consentInput).focus();
        return;
      }
      summary.hidden = true;

      // Бот заполнил скрытое поле — делаем вид, что всё хорошо, и ничего не отправляем.
      if (honeypot.value) { showSuccess(false); return; }

      var url = scriptUrl();
      var payload = {
        name: nameInput.value.trim().slice(0, 80),
        phone: '+7' + phoneDigits(phoneInput.value),
        city: citySelect.value,
        version: radioValue('version'),
        purpose: radioValue('purpose'),
        lang: lang,
        source: source,
        website: honeypot.value,
      };

      sending = true;
      submitBtn.disabled = true;
      refreshFormMessages();

      var controller = 'AbortController' in window ? new AbortController() : null;
      var timer = setTimeout(function () { if (controller) controller.abort(); }, 15000);

      var request = url
        ? fetch(url, {
            method: 'POST',
            // text/plain — чтобы Google Apps Script принял запрос без лишних проверок браузера (CORS)
            headers: { 'Content-Type': 'text/plain;charset=utf-8' },
            body: JSON.stringify(payload),
            signal: controller ? controller.signal : undefined,
          }).then(function (r) {
            if (!r.ok) throw new Error('HTTP ' + r.status);
            return r.json();
          })
        : Promise.reject(new Error('appsScriptUrl не указан в config.js'));

      // Успех показываем только по ответу сервера — в браузере Instagram форма может «молча» не уйти.
      request.then(function (data) {
        if (!data || data.ok !== true) throw new Error((data && data.error) || 'bad response');
        showSuccess(!!data.duplicate);
      }).catch(function (err) {
        if (window.console) console.warn('Форма не отправлена:', err);
        showFail();
      }).then(function () {
        clearTimeout(timer);
        sending = false;
        submitBtn.disabled = false;
        refreshFormMessages();
      });
    });
  }

  /* ---------- Шапка, плавающая кнопка ---------- */

  var header = document.querySelector('.site-header');
  function onScroll() { header.classList.toggle('is-scrolled', window.scrollY > 8); }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  var floatBtn = document.querySelector('.wa-float');
  if (floatBtn && 'IntersectionObserver' in window) {
    // Прячем плавающую кнопку там, где уже есть своя кнопка WhatsApp или форма.
    var hideFor = {};
    var watched = ['waitlist', 'gifts'].map($).concat([document.querySelector('.site-footer')]).filter(Boolean);
    var floatObserver = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { hideFor[en.target.id || 'footer'] = en.isIntersecting; });
      floatBtn.classList.toggle('is-hidden', Object.keys(hideFor).some(function (k) { return hideFor[k]; }));
    }, { threshold: 0.05 });
    watched.forEach(function (n) { floatObserver.observe(n); });
  }

  var year = $('year');
  if (year) year.textContent = new Date().getFullYear();

  /* ---------- Старт: ?lang= → сохранённый выбор → казахский ---------- */
  var fromUrl = params.get('lang');
  var saved = storageGet();
  var initial = LANGS.indexOf(fromUrl) > -1 ? fromUrl : (LANGS.indexOf(saved) > -1 ? saved : 'kk');
  if (LANGS.indexOf(fromUrl) > -1) storageSet(fromUrl);
  applyLang(initial);
})();
