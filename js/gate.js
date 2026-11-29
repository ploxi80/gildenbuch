(function (global) {
  'use strict';

  const GB = (global.Gildenbuch = global.Gildenbuch || {});

  const ACCESS_CODE = '2876';
  const STORAGE_KEY = 'gildenbuch_gate_unlocked_v1';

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

  function renderSplash(shake) {
    const root = document.getElementById('splash-gate');
    if (!root) return;

    let slotsHtml = '';
    for (let i = 0; i < ACCESS_CODE.length; i++) {
      const filled = i < entered.length;
      const active = i === entered.length && !unlocking;
      slotsHtml +=
        '<div class="pin-slot' +
        (filled ? ' is-filled' : '') +
        (active ? ' is-active' : '') +
        (unlocking ? ' is-ok' : '') +
        (shake ? ' is-error' : '') +
        '" aria-hidden="true">' +
        (filled ? '<span class="pin-dot"></span>' : '') +
        '</div>';
    }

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
      slotsHtml +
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
      '</div>' +
      '</div>';

    bindSplashDomEvents();
  }

  function tryVerify() {
    if (unlocking) return;
    if (entered.length < ACCESS_CODE.length) {
      errorMsg = 'Bitte 4-stelligen Code eingeben.';
      renderSplash(true);
      return;
    }

    if (entered === ACCESS_CODE) {
      errorMsg = '';
      unlocking = true;
      persistUnlock();
      renderSplash(false);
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
      renderSplash(true);
      setTimeout(function () {
        entered = '';
        renderSplash(false);
      }, 420);
    }
  }

  function appendDigit(digit) {
    if (unlocking) return;
    if (entered.length >= ACCESS_CODE.length) return;
    errorMsg = '';
    entered += digit;
    renderSplash(false);
    if (entered.length === ACCESS_CODE.length) {
      setTimeout(tryVerify, 120);
    }
  }

  function removeDigit() {
    if (unlocking || entered.length === 0) return;
    errorMsg = '';
    entered = entered.slice(0, -1);
    renderSplash(false);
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
        const cleaned = hiddenInput.value.replace(/[^0-9]/g, '').slice(0, ACCESS_CODE.length);
        if (cleaned !== entered) {
          entered = cleaned;
          errorMsg = '';
          renderSplash(false);
          if (entered.length === ACCESS_CODE.length) {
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
  }

  function handleGlobalKeydown(e) {
    const root = document.getElementById('splash-gate');
    if (!root || !root.innerHTML) return;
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

  GB.Gate = {
    isUnlocked: isUnlocked,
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
