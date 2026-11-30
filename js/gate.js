(function (global) {
  'use strict';

  const GB = (global.Gildenbuch = global.Gildenbuch || {});

  const CODE_LENGTH = 4;
  const GATE_SALT = 'gb_tavern_9f3c2a1e:';
  const HASH_ROUNDS = 2048;
  const CODE_HASH = '0c69b68bbcf257eeb937e2fe9eecd64760f60ee3282abe2e0dab044083242a8f';
  const STORAGE_KEY = 'gildenbuch_gate_unlocked_v1';

  // Pure-JS SHA-256 (works identically on HTTPS, localhost & local file://)
  function sha256(ascii) {
    function rightRotate(value, amount) {
      return (value >>> amount) | (value << (32 - amount));
    }
    const maxWord = Math.pow(2, 32);
    let result = '';
    const words = [];
    const asciiBitLength = ascii.length * 8;
    const hash = [];
    const k = [];
    let primeCounter = 0;
    const isComposite = {};

    for (let candidate = 2; primeCounter < 64; candidate++) {
      if (!isComposite[candidate]) {
        for (let i = 0; i < 313; i += candidate) isComposite[i] = candidate;
        hash[primeCounter] = (Math.pow(candidate, 0.5) * maxWord) | 0;
        k[primeCounter++] = (Math.pow(candidate, 1 / 3) * maxWord) | 0;
      }
    }

    ascii += '\x80';
    while ((ascii.length % 64) - 56) ascii += '\x00';
    for (let i = 0; i < ascii.length; i++) {
      const j = ascii.charCodeAt(i);
      words[i >> 2] |= j << (((3 - i) % 4) * 8);
    }
    words[words.length] = (asciiBitLength / maxWord) | 0;
    words[words.length] = asciiBitLength;

    for (let j = 0; j < words.length; ) {
      const w = words.slice(j, (j += 16));
      const oldHash = hash.slice(0);
      for (let i = 0; i < 64; i++) {
        const w15 = w[i - 15];
        const w2 = w[i - 2];
        const a = hash[0];
        const e = hash[4];
        const temp1 =
          hash[7] +
          (rightRotate(e, 6) ^ rightRotate(e, 11) ^ rightRotate(e, 25)) +
          ((e & hash[5]) ^ (~e & hash[6])) +
          k[i] +
          (w[i] =
            i < 16
              ? w[i]
              : (w[i - 16] +
                  (rightRotate(w15, 7) ^ rightRotate(w15, 18) ^ (w15 >>> 3)) +
                  w[i - 7] +
                  (rightRotate(w2, 17) ^ rightRotate(w2, 19) ^ (w2 >>> 10))) |
                0);
        const temp2 =
          (rightRotate(a, 2) ^ rightRotate(a, 13) ^ rightRotate(a, 22)) +
          ((a & hash[1]) ^ (a & hash[2]) ^ (hash[1] & hash[2]));
        hash.unshift((temp1 + temp2) | 0);
        hash[4] = (hash[4] + temp1) | 0;
        hash.pop();
      }
      for (let i = 0; i < 8; i++) hash[i] = (hash[i] + oldHash[i]) | 0;
    }

    for (let i = 0; i < 8; i++) {
      for (let j = 3; j + 1; j--) {
        const b = (hash[i] >> (j * 8)) & 255;
        result += (b < 16 ? '0' : '') + b.toString(16);
      }
    }
    return result;
  }

  function verifyCode(input) {
    let h = GATE_SALT + input;
    for (let r = 0; r < HASH_ROUNDS; r++) {
      h = sha256(GATE_SALT + h);
    }
    return h === CODE_HASH;
  }

  let entered = '';
  let rememberDevice = false;
  let errorMsg = '';
  let unlocking = false;
  let unlockCallback = null;
  let keyListenerBound = false;

  function isUnlocked() {
    try {
      if (global.sessionStorage && global.sessionStorage.getItem(STORAGE_KEY) === '1') {
        return true;
      }
      if (global.localStorage && global.localStorage.getItem(STORAGE_KEY) === '1') {
        return true;
      }
    } catch (e) {
      // Ignore storage access errors
    }
    return false;
  }

  function persistUnlock() {
    try {
      if (global.sessionStorage) global.sessionStorage.setItem(STORAGE_KEY, '1');
      if (rememberDevice && global.localStorage) {
        global.localStorage.setItem(STORAGE_KEY, '1');
      }
    } catch (e) {
      // Ignore storage access errors
    }
  }

  function clearUnlock() {
    try {
      if (global.sessionStorage) global.sessionStorage.removeItem(STORAGE_KEY);
      if (global.localStorage) global.localStorage.removeItem(STORAGE_KEY);
    } catch (e) {
      // Ignore storage access errors
    }
  }

  function buildSlotsHtml(isError) {
    let slotsHtml = '';
    for (let i = 0; i < CODE_LENGTH; i++) {
      const filled = i < entered.length;
      const active = i === entered.length && !unlocking;
      slotsHtml +=
        '<div class="pin-slot' +
        (filled ? ' is-filled' : '') +
        (active ? ' is-active' : '') +
        (unlocking ? ' is-ok' : '') +
        (isError ? ' is-error' : '') +
        '" aria-hidden="true">' +
        (filled ? '<span class="pin-dot"></span>' : '') +
        '</div>';
    }
    return slotsHtml;
  }

  function updateSplashUi(shake) {
    const root = document.getElementById('splash-gate');
    if (!root) return;
    if (!root.querySelector('.splash-overlay')) {
      renderSplash(shake);
      return;
    }

    const overlay = root.querySelector('.splash-overlay');
    const card = root.querySelector('.splash-card');
    const slotsEl = root.querySelector('.pin-slots');
    const errEl = root.querySelector('.splash-error');
    const lockBadge = root.querySelector('.splash-lock-badge');
    const hiddenInput = document.getElementById('splash-pin-input');

    if (overlay) {
      overlay.classList.toggle('is-leaving', unlocking);
    }
    if (slotsEl) {
      slotsEl.innerHTML = buildSlotsHtml(Boolean(shake));
    }
    if (errEl) {
      errEl.innerHTML = errorMsg ? GB.escapeHtml(errorMsg) : '&nbsp;';
    }
    if (lockBadge) {
      lockBadge.innerHTML = GB.icon(unlocking ? 'unlock' : 'lock', '', 2.3);
    }
    if (hiddenInput && hiddenInput.value !== entered) {
      hiddenInput.value = entered;
    }
    if (card) {
      card.classList.remove('shake');
      if (shake) {
        // Force reflow so consecutive wrong attempts replay the shake animation cleanly
        void card.offsetWidth;
        card.classList.add('shake');
      }
    }
  }

  function renderSplash(shake) {
    const root = document.getElementById('splash-gate');
    if (!root) return;

    const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'back', '0', 'submit'];
    const keypadHtml = keys
      .map(function (k) {
        if (k === 'back') {
          return (
            '<button type="button" class="pin-key pin-key-util" data-pin-key="back" aria-label="Löschen">' +
            GB.icon('deleteKey') +
            '</button>'
          );
        }
        if (k === 'submit') {
          return (
            '<button type="button" class="pin-key pin-key-enter" data-pin-key="submit" aria-label="Bestätigen">' +
            GB.icon('check', '', 2.6) +
            '</button>'
          );
        }
        return (
          '<button type="button" class="pin-key mono" data-pin-key="' +
          k +
          '">' +
          k +
          '</button>'
        );
      })
      .join('');

    root.innerHTML =
      '<div class="splash-overlay' +
      (unlocking ? ' is-leaving' : '') +
      '" role="dialog" aria-modal="true" aria-labelledby="splash-title">' +
      '<img class="splash-bg-img" src="assets/images/tavern_wood_banner.jpg" alt="" aria-hidden="true" onerror="this.style.display=\'none\'" />' +
      '<div class="splash-vignette"></div>' +
      '<div class="splash-card' +
      (shake ? ' shake' : '') +
      '">' +
      '<div class="splash-crest-wrap">' +
      '<div class="splash-crest">' +
      '<img src="assets/images/guild_emblem.jpg" alt="Gildenwappen" onerror="this.style.display=\'none\';this.nextElementSibling.style.display=\'inline-flex\'" />' +
      '<span style="display:none;color:#e6ba58;font-size:32px">' +
      GB.icon('backpack') +
      '</span>' +
      '</div>' +
      '<span class="splash-lock-badge">' +
      GB.icon(unlocking ? 'unlock' : 'lock', '', 2.3) +
      '</span>' +
      '</div>' +
      '<h1 id="splash-title" class="splash-title display-font">Gildenbuch</h1>' +
      '<p class="splash-subtitle">Privater Clan-Bereich · Bitte Zugangs-Code eingeben</p>' +
      '<form id="splash-pin-form" autocomplete="off">' +
      '<input id="splash-pin-input" class="sr-only" type="password" inputmode="numeric" pattern="[0-9]*" maxlength="4" value="' +
      GB.escapeHtml(entered) +
      '" aria-label="4-stelliger Zugangs-Code" />' +
      '<div class="pin-slots" data-pin-focus="1">' +
      buildSlotsHtml(Boolean(shake)) +
      '</div>' +
      '<div class="splash-error" role="alert">' +
      (errorMsg ? GB.escapeHtml(errorMsg) : '&nbsp;') +
      '</div>' +
      '<div class="pin-keypad">' +
      keypadHtml +
      '</div>' +
      '<label class="splash-remember">' +
      '<input id="splash-remember-check" type="checkbox"' +
      (rememberDevice ? ' checked' : '') +
      ' />' +
      '<span>Auf diesem Gerät entsperrt lassen</span>' +
      '</label>' +
      '</form>' +
      '<div class="splash-legal-row">' +
      '<button type="button" class="legal-link-btn" data-open-legal="1">Hinweis & Datenschutz</button>' +
      '</div>' +
      '</div>' +
      '</div>';

    bindSplashDomEvents();
  }

  function tryVerify() {
    if (unlocking) return;
    if (entered.length < CODE_LENGTH) {
      errorMsg = 'Bitte 4-stelligen Code eingeben.';
      updateSplashUi(true);
      return;
    }

    if (verifyCode(entered)) {
      errorMsg = '';
      unlocking = true;
      persistUnlock();
      updateSplashUi(false);
      setTimeout(function () {
        const root = document.getElementById('splash-gate');
        if (root) root.innerHTML = '';
        unlocking = false;
        entered = '';
        if (typeof unlockCallback === 'function') {
          unlockCallback();
        }
      }, 260);
    } else {
      errorMsg = 'Falscher Code – bitte erneut versuchen.';
      updateSplashUi(true);
      setTimeout(function () {
        entered = '';
        updateSplashUi(false);
      }, 420);
    }
  }

  function appendDigit(digit) {
    if (unlocking) return;
    if (entered.length >= CODE_LENGTH) return;
    errorMsg = '';
    entered += digit;
    updateSplashUi(false);
    if (entered.length === CODE_LENGTH) {
      setTimeout(tryVerify, 120);
    }
  }

  function removeDigit() {
    if (unlocking || entered.length === 0) return;
    errorMsg = '';
    entered = entered.slice(0, -1);
    updateSplashUi(false);
  }

  function bindSplashDomEvents() {
    const root = document.getElementById('splash-gate');
    if (!root) return;

    root.querySelectorAll('[data-pin-key]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const key = btn.getAttribute('data-pin-key');
        if (key === 'back') removeDigit();
        else if (key === 'submit') tryVerify();
        else if (/^[0-9]$/.test(key)) appendDigit(key);
      });
    });

    const slotsEl = root.querySelector('[data-pin-focus]');
    const hiddenInput = document.getElementById('splash-pin-input');
    if (slotsEl && hiddenInput) {
      slotsEl.addEventListener('click', function () {
        hiddenInput.focus();
      });
    }

    if (hiddenInput) {
      hiddenInput.addEventListener('input', function () {
        const cleaned = hiddenInput.value.replace(/[^0-9]/g, '').slice(0, CODE_LENGTH);
        if (cleaned !== entered) {
          entered = cleaned;
          errorMsg = '';
          updateSplashUi(false);
          if (entered.length === CODE_LENGTH) {
            setTimeout(tryVerify, 120);
          }
        }
      });
    }

    const form = document.getElementById('splash-pin-form');
    if (form) {
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        tryVerify();
      });
    }

    const rememberEl = document.getElementById('splash-remember-check');
    if (rememberEl) {
      rememberEl.addEventListener('change', function () {
        rememberDevice = Boolean(rememberEl.checked);
      });
    }

    const legalBtn = root.querySelector('[data-open-legal]');
    if (legalBtn) {
      legalBtn.addEventListener('click', function () {
        GB.Gate.openLegalModal();
      });
    }
  }

  function handleGlobalKeydown(e) {
    if (e.key === 'Escape' && document.getElementById('legal-modal-backdrop')) {
      closeLegalModal();
      return;
    }
    const root = document.getElementById('splash-gate');
    if (!root || !root.innerHTML) return;
    if (document.getElementById('legal-modal-backdrop')) return;
    if (e.metaKey || e.ctrlKey || e.altKey) return;

    if (/^[0-9]$/.test(e.key)) {
      e.preventDefault();
      appendDigit(e.key);
    } else if (e.key === 'Backspace') {
      e.preventDefault();
      removeDigit();
    } else if (e.key === 'Enter') {
      e.preventDefault();
      tryVerify();
    }
  }

  function closeLegalModal() {
    const existing = document.getElementById('legal-modal-backdrop');
    if (existing && existing.parentNode) {
      existing.parentNode.removeChild(existing);
    }
  }

  function openLegalModal() {
    closeLegalModal();
    const wrap = document.createElement('div');
    wrap.id = 'legal-modal-backdrop';
    wrap.className = 'modal-backdrop legal-backdrop';
    wrap.setAttribute('role', 'dialog');
    wrap.setAttribute('aria-modal', 'true');
    wrap.setAttribute('aria-labelledby', 'legal-modal-title');
    wrap.innerHTML =
      '<div class="modal-sheet" style="max-width:560px">' +
      '<div class="modal-header leather-panel">' +
      '<div style="display:flex;align-items:center;gap:10px">' +
      '<span class="role-emblem size-sm role-veteran">' +
      GB.icon('shieldCheck') +
      '</span>' +
      '<h2 id="legal-modal-title" class="display-font" style="margin:0;font-size:18px">Rechtlicher Hinweis & Datenschutz</h2>' +
      '</div>' +
      '<button type="button" class="btn btn-leather btn-icon" data-close-legal="1" aria-label="Schließen">' +
      GB.icon('x') +
      '</button>' +
      '</div>' +
      '<div class="modal-body legal-copy">' +
      '<section>' +
      '<h3>1. Privates, nicht-kommerzielles Projekt</h3>' +
      '<p>Diese Anwendung ist ein rein privates, nicht-kommerzielles Hilfstool für eine geschlossene Spielergruppe. Es werden keine Waren oder Dienstleistungen angeboten, keine Werbung geschaltet und keine Gewinnerzielungsabsicht verfolgt.</p>' +
      '</section>' +
      '<section>' +
      '<h3>2. Lokale Datenspeicherung (kein eigener Server)</h3>' +
      '<p>Alle im Gildenbuch eingetragenen Daten (Mitglieder, Punkte, Abmeldungen, Notizen und Einstellungen) werden ausschließlich <strong>lokal im Browser deines eigenen Geräts</strong> (<code>localStorage</code> / <code>sessionStorage</code>) gespeichert. Es findet keine Übertragung dieser Inhalte an einen eigenen Server statt.</p>' +
      '<p>Es werden <strong>keine Tracking-Cookies</strong>, <strong>keine Analyse-Tools</strong> und <strong>keine externen Schriftarten</strong> (wie Google Fonts) eingebunden.</p>' +
      '</section>' +
      '<section>' +
      '<h3>3. Hosting über GitHub Pages</h3>' +
      '<p>Diese statische Webseite wird über <strong>GitHub Pages</strong> (GitHub, Inc., 88 Colin P Kelly Jr St, San Francisco, CA 94107, USA) bereitgestellt. Beim Aufruf der Seite verarbeitet GitHub aus technischen Gründen automatisch Verbindungsdaten (z. B. IP-Adresse, Zeitstempel und Browser-Informationen) in Server-Logfiles zur Auslieferung und Sicherheit der Webseite.</p>' +
      '<p>Weitere Informationen zur Datenverarbeitung durch GitHub findest du in der <a href="https://docs.github.com/de/site-policy/privacy-policies/github-general-privacy-statement" target="_blank" rel="noopener noreferrer">GitHub-Datenschutzerklärung</a>.</p>' +
      '</section>' +
      '<section>' +
      '<h3>4. Inoffizielles Fan-Projekt</h3>' +
      '<p>Dieses Gildenbuch ist ein privates Fan-Tool und steht in keiner Verbindung zu den Entwicklern oder Markeninhabern von <em>Backpack Brawl</em>.</p>' +
      '</section>' +
      '</div>' +
      '<div class="modal-footer">' +
      '<button type="button" class="btn btn-brass" data-close-legal="1">Verstanden & schließen</button>' +
      '</div>' +
      '</div>';

    wrap.addEventListener('click', function (e) {
      if (e.target === wrap || e.target.closest('[data-close-legal]')) {
        closeLegalModal();
      }
    });

    document.body.appendChild(wrap);
  }

  GB.Gate = {
    isUnlocked: isUnlocked,
    openLegalModal: openLegalModal,
    closeLegalModal: closeLegalModal,
    init: function (onUnlock) {
      unlockCallback = onUnlock;
      if (!keyListenerBound) {
        document.addEventListener('keydown', handleGlobalKeydown);
        keyListenerBound = true;
      }
      if (isUnlocked()) {
        if (typeof onUnlock === 'function') onUnlock();
      } else {
        entered = '';
        errorMsg = '';
        unlocking = false;
        const appEl = document.getElementById('app');
        if (appEl) appEl.innerHTML = '';
        renderSplash(false);
      }
    },
    lock: function () {
      clearUnlock();
      entered = '';
      errorMsg = '';
      unlocking = false;
      const appEl = document.getElementById('app');
      const modalEl = document.getElementById('modal-root');
      if (appEl) appEl.innerHTML = '';
      if (modalEl) modalEl.innerHTML = '';
      document.body.style.overflow = '';
      renderSplash(false);
    },
  };
})(window);
