(function (global) {
  'use strict';

  const GB = (global.Gildenbuch = global.Gildenbuch || {});

  /* ========================================================================
     APPLICATION STATE
     ======================================================================== */
  const state = {
    data: GB.loadGuildData(),
    activeTab: 'schnellliste', // 'mitglieder' | 'schnellliste' | 'clan' | 'einstellungen'
    filter: 'alle',
    roleFilter: 'alle',
    sortBy: 'punkte_desc',
    sortLocked: false,
    lockedOrderIds: null,
    lockedVisibleIds: null,
    editingPointsId: null,
    searchQuery: '',
    compactDensity: '1line', // '1line' | '2line'
    announcementDismissed: false,

    // Clan & Chat Tab UI
    chatTemplate: 'abmeldungen',
    chatFormat: 'discord',
    confirmNewWeek: false,

    // Settings Tab UI
    showPasteBox: false,
    pasteJson: '',
    importError: '',
    confirmResetAll: false,

    // Modal UI
    modalType: null, // null | 'member' | 'bulk'
    modalEditingId: null,
    modalDraft: null,
    modalInitialNote: '',
    confirmDeleteMember: false,
  };

  let toastTimer = null;
  let inlinePointsFinalized = false;
  let inlinePointsRenderTimer = null;

  /* ========================================================================
     DERIVED COUNTS & FILTERING
     ======================================================================== */
  function computeCounts() {
    const today = GB.getTodayIso();
    const s = state.data.settings;
    const threshold = s.inactivityWarningDays || 5;
    const goal = s.weeklyPointGoal || 0;

    let active = 0;
    let trial = 0;
    let absent = 0;
    let expiredLeaves = 0;
    let kick = 0;
    let warned = 0;
    let inactive = 0;
    let activeToday = 0;
    let goalMet = 0;
    let goalNotMet = 0;
    let zeroPoints = 0;
    let totalPoints = 0;

    state.data.members.forEach(function (m) {
      totalPoints += m.weeklyPoints || 0;

      if (m.status === 'aktiv') active++;
      if (m.status === 'probezeit') trial++;
      if (m.status === 'abgemeldet') {
        absent++;
        if (GB.getLeaveStatusInfo(m.leaveUntil, today).isExpired) {
          expiredLeaves++;
        }
      }
      if (m.status === 'rauswurf') kick++;
      if (m.warnings > 0) warned++;
      if (m.weeklyPoints === 0 && m.status !== 'abgemeldet') zeroPoints++;
      if (goal > 0) {
        if (m.weeklyPoints >= goal) goalMet++;
        else goalNotMet++;
      }

      const rel = GB.getRelativeActiveInfo(m.lastActiveAt, today, threshold);
      if (rel.isToday) activeToday++;
      if (m.status !== 'abgemeldet' && rel.daysAgo >= threshold) inactive++;
    });

    return {
      all: state.data.members.length,
      active: active,
      trial: trial,
      absent: absent,
      expiredLeaves: expiredLeaves,
      kick: kick,
      warned: warned,
      inactive: inactive,
      activeToday: activeToday,
      goalMet: goalMet,
      goalNotMet: goalNotMet,
      zeroPoints: zeroPoints,
      totalPoints: totalPoints,
    };
  }

  function filterMembersRaw(members) {
    const today = GB.getTodayIso();
    const s = state.data.settings;
    const threshold = s.inactivityWarningDays || 5;
    const goal = s.weeklyPointGoal || 0;
    const q = state.searchQuery.trim().toLowerCase();

    return members.filter(function (m) {
      if (state.filter === 'aktiv' && m.status !== 'aktiv') return false;
      if (state.filter === 'probezeit' && m.status !== 'probezeit') return false;
      if (state.filter === 'abgemeldet' && m.status !== 'abgemeldet') return false;
      if (state.filter === 'rauswurf' && m.status !== 'rauswurf') return false;
      if (state.filter === 'verwarnt' && m.warnings <= 0) return false;
      if (state.filter === 'nullpunkte' && !(m.weeklyPoints === 0 && m.status !== 'abgemeldet')) return false;
      if (state.filter === 'ziel' && !(goal > 0 && m.weeklyPoints >= goal)) return false;
      if (state.filter === 'ziel_nicht' && !(goal > 0 && m.weeklyPoints < goal)) return false;
      if (state.filter === 'inaktiv') {
        if (m.status === 'abgemeldet') return false;
        if (GB.getRelativeActiveInfo(m.lastActiveAt, today, threshold).daysAgo < threshold) return false;
      }

      if (q) {
        const roleLabel = (GB.ROLE_META[m.role] && GB.ROLE_META[m.role].label) || '';
        const heroLabel = (GB.HERO_META[m.hero] && GB.HERO_META[m.hero].label) || '';
        const haystack = [
          m.name,
          roleLabel,
          heroLabel,
          m.discordName || '',
          m.inGameId || '',
          m.note || '',
          m.leaveReason || '',
          m.kickReason || '',
        ]
          .join(' ')
          .toLowerCase();
        if (haystack.indexOf(q) === -1) return false;
      }

      return true;
    });
  }

  function sortMembersList(list) {
    return list.slice().sort(function (a, b) {
      switch (state.sortBy) {
        case 'rolle': {
          const ra = (GB.ROLE_META[a.role] && GB.ROLE_META[a.role].rankOrder) || 99;
          const rb = (GB.ROLE_META[b.role] && GB.ROLE_META[b.role].rankOrder) || 99;
          return ra !== rb ? ra - rb : a.name.localeCompare(b.name, 'de');
        }
        case 'name':
          return a.name.localeCompare(b.name, 'de');
        case 'punkte_desc':
          return b.weeklyPoints - a.weeklyPoints || a.name.localeCompare(b.name, 'de');
        case 'punkte_asc':
          return a.weeklyPoints - b.weeklyPoints || a.name.localeCompare(b.name, 'de');
        case 'gesamt_desc':
          return (b.totalPoints || 0) - (a.totalPoints || 0) || a.name.localeCompare(b.name, 'de');
        case 'status': {
          const sa = (GB.STATUS_META[a.status] && GB.STATUS_META[a.status].sortOrder) || 99;
          const sb = (GB.STATUS_META[b.status] && GB.STATUS_META[b.status].sortOrder) || 99;
          return sa !== sb ? sa - sb : a.name.localeCompare(b.name, 'de');
        }
        case 'verwarnungen':
          return b.warnings - a.warnings || a.name.localeCompare(b.name, 'de');
        case 'aktivitaet':
          return (a.lastActiveAt || '').localeCompare(b.lastActiveAt || '') || a.name.localeCompare(b.name, 'de');
        default:
          return 0;
      }
    });
  }

  function unlockSortOrder() {
    state.sortLocked = false;
    state.lockedOrderIds = null;
    state.lockedVisibleIds = null;
  }

  function refreshLockedVisibility() {
    if (!state.sortLocked) return;
    state.lockedVisibleIds = filterMembersRaw(state.data.members).map(function (m) {
      return m.id;
    });
  }

  function toggleSortLock() {
    if (state.sortLocked) {
      unlockSortOrder();
      renderApp();
      showToast('Reihenfolge gelöst – Liste wird wieder automatisch sortiert.');
    } else {
      state.lockedOrderIds = sortMembersList(state.data.members).map(function (m) {
        return m.id;
      });
      state.lockedVisibleIds = filterMembersRaw(state.data.members).map(function (m) {
        return m.id;
      });
      state.sortLocked = true;
      renderApp();
      showToast('Reihenfolge festgesetzt – Spieler springen nicht beim Ändern.');
    }
  }

  function getFilteredMembers() {
    let filtered;
    if (state.sortLocked && Array.isArray(state.lockedVisibleIds)) {
      const visibleSet = new Set(state.lockedVisibleIds);
      filtered = state.data.members.filter(function (m) {
        return visibleSet.has(m.id);
      });
    } else {
      filtered = filterMembersRaw(state.data.members);
    }

    if (state.sortLocked && Array.isArray(state.lockedOrderIds)) {
      const orderMap = new Map();
      state.lockedOrderIds.forEach(function (id, idx) {
        orderMap.set(id, idx);
      });
      return filtered.slice().sort(function (a, b) {
        const ia = orderMap.has(a.id) ? orderMap.get(a.id) : Number.MAX_SAFE_INTEGER;
        const ib = orderMap.has(b.id) ? orderMap.get(b.id) : Number.MAX_SAFE_INTEGER;
        return ia !== ib ? ia - ib : a.name.localeCompare(b.name, 'de');
      });
    }

    return sortMembersList(filtered);
  }

  /* ========================================================================
     PERSISTENCE & TOAST
     ======================================================================== */
  function commitData(nextData, logType, logText) {
    let updated = Object.assign({}, nextData, { updatedAt: new Date().toISOString() });
    if (logText) {
      updated = GB.appendLogEntry(updated, logType || 'info', logText);
    }
    state.data = updated;
    GB.saveGuildData(state.data);
  }

  function showToast(msg) {
    const root = document.getElementById('toast-root');
    if (!root) return;
    if (toastTimer) clearTimeout(toastTimer);
    root.innerHTML =
      '<div class="toast-container"><div class="toast-pill" role="status">' +
      GB.icon('sparkles') +
      '<span>' +
      GB.escapeHtml(msg) +
      '</span></div></div>';
    toastTimer = setTimeout(function () {
      root.innerHTML = '';
    }, 2800);
  }

  function copyToClipboard(text, successMsg) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard
        .writeText(text)
        .then(function () {
          showToast(successMsg);
        })
        .catch(function () {
          fallbackCopy(text, successMsg);
        });
    } else {
      fallbackCopy(text, successMsg);
    }
  }

  function fallbackCopy(text, successMsg) {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.left = '-9999px';
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    try {
      document.execCommand('copy');
      showToast(successMsg);
    } catch (e) {
      showToast('Kopieren fehlgeschlagen – bitte manuell markieren.');
    }
    document.body.removeChild(ta);
  }

  /* ========================================================================
     RENDER CYCLE (WITH FOCUS PRESERVATION)
     ======================================================================== */
  function renderApp() {
    if (inlinePointsRenderTimer) {
      clearTimeout(inlinePointsRenderTimer);
      inlinePointsRenderTimer = null;
    }

    const appEl = document.getElementById('app');
    if (!appEl) return;

    // Preserve search input focus/caret if actively typing
    const activeEl = document.activeElement;
    const preserveId = activeEl && activeEl.id === 'roster-search-input' ? activeEl.id : null;
    const caretStart = preserveId ? activeEl.selectionStart : null;
    const caretEnd = preserveId ? activeEl.selectionEnd : null;

    const counts = computeCounts();
    const filteredMembers = getFilteredMembers();

    let tabHtml = '';
    if (state.activeTab === 'mitglieder') {
      tabHtml = GB.renderMembersTab(state, counts, filteredMembers);
    } else if (state.activeTab === 'schnellliste') {
      tabHtml = GB.renderQuickOverviewTab(state, counts, filteredMembers);
    } else if (state.activeTab === 'clan') {
      tabHtml = GB.renderClanTab(state, counts);
    } else {
      tabHtml = GB.renderSettingsTab(state);
    }

    appEl.innerHTML =
      GB.renderHeader(state, counts) +
      '<main class="container main-stack">' +
      GB.renderHeroBanner(state, counts) +
      GB.renderBanners(state) +
      tabHtml +
      '<footer class="app-footer">' +
      '<span>Privates, nicht-kommerzielles Fan-Projekt · Alle Daten lokal im Browser</span>' +
      '<button type="button" class="legal-link-btn" data-action="open-legal">Hinweis & Datenschutz</button>' +
      '</footer>' +
      '</main>' +
      GB.renderMobileBottomNav(state);

    if (preserveId) {
      const nextInput = document.getElementById(preserveId);
      if (nextInput) {
        nextInput.focus();
        if (caretStart !== null && nextInput.setSelectionRange) {
          try {
            nextInput.setSelectionRange(caretStart, caretEnd);
          } catch (e) {
            // Some input types ignore setSelectionRange
          }
        }
      }
    }
  }

  function renderModal() {
    const root = document.getElementById('modal-root');
    if (!root) return;

    if (!state.modalType) {
      root.innerHTML = '';
      document.body.style.overflow = '';
      return;
    }

    document.body.style.overflow = 'hidden';
    if (state.modalType === 'member' && state.modalDraft) {
      root.innerHTML = GB.renderMemberModal(state.modalDraft, Boolean(state.modalEditingId), state.confirmDeleteMember);
    } else if (state.modalType === 'bulk') {
      root.innerHTML = GB.renderBulkAddModal();
    }
  }

  function renderAll() {
    renderApp();
    renderModal();
  }

  /* ========================================================================
     MODAL HELPERS
     ======================================================================== */
  function openCreateMemberModal() {
    const today = GB.getTodayIso();
    state.modalType = 'member';
    state.modalEditingId = null;
    state.confirmDeleteMember = false;
    state.modalInitialNote = '';
    state.modalDraft = {
      name: '',
      role: 'mitglied',
      hero: 'flex',
      discordName: '',
      inGameId: '',
      joinedAt: today,
      status: 'aktiv',
      leaveFrom: today,
      leaveUntil: GB.addDaysIso(today, 7),
      leaveReason: '',
      kickReason: '',
      warnings: 0,
      badges: [],
      weeklyPoints: 0,
      totalPoints: 0,
      trophies: 0,
      lastActiveAt: today,
      note: '',
      noteUpdatedAt: undefined,
    };
    renderModal();
    const nameInput = document.getElementById('m-name');
    if (nameInput) nameInput.focus();
  }

  function openEditMemberModal(memberId) {
    const member = state.data.members.find(function (m) {
      return m.id === memberId;
    });
    if (!member) return;
    const today = GB.getTodayIso();
    state.modalType = 'member';
    state.modalEditingId = member.id;
    state.confirmDeleteMember = false;
    state.modalInitialNote = member.note || '';
    state.modalDraft = {
      name: member.name,
      role: member.role,
      hero: member.hero || 'flex',
      discordName: member.discordName || '',
      inGameId: member.inGameId || '',
      joinedAt: member.joinedAt || today,
      status: member.status,
      leaveFrom: member.leaveFrom || today,
      leaveUntil: member.leaveUntil || GB.addDaysIso(today, 7),
      leaveReason: member.leaveReason || '',
      kickReason: member.kickReason || '',
      warnings: member.warnings || 0,
      badges: Array.isArray(member.badges) ? member.badges.slice() : [],
      weeklyPoints: member.weeklyPoints || 0,
      totalPoints: member.totalPoints || 0,
      trophies: member.trophies || 0,
      lastActiveAt: member.lastActiveAt || today,
      note: member.note || '',
      noteUpdatedAt: member.noteUpdatedAt,
    };
    renderModal();
  }

  function openBulkAddModal() {
    state.modalType = 'bulk';
    state.modalEditingId = null;
    state.modalDraft = null;
    renderModal();
    const ta = document.getElementById('bulk-names');
    if (ta) ta.focus();
  }

  function closeModal() {
    state.modalType = null;
    state.modalEditingId = null;
    state.modalDraft = null;
    state.confirmDeleteMember = false;
    renderModal();
  }

  function syncDraftFromModalForm() {
    const form = document.getElementById('member-modal-form');
    if (!form || !state.modalDraft) return;
    const fd = new FormData(form);
    const d = state.modalDraft;

    if (fd.has('name')) d.name = String(fd.get('name'));
    if (fd.has('joinedAt')) d.joinedAt = String(fd.get('joinedAt'));
    if (fd.has('discordName')) d.discordName = String(fd.get('discordName'));
    if (fd.has('inGameId')) d.inGameId = String(fd.get('inGameId'));
    if (fd.has('trophies')) d.trophies = Math.max(0, Math.round(Number(fd.get('trophies')) || 0));
    if (fd.has('leaveFrom')) d.leaveFrom = String(fd.get('leaveFrom'));
    if (fd.has('leaveUntil')) d.leaveUntil = String(fd.get('leaveUntil'));
    if (fd.has('leaveReason')) d.leaveReason = String(fd.get('leaveReason'));
    if (fd.has('kickReason')) d.kickReason = String(fd.get('kickReason'));
    if (fd.has('weeklyPoints')) d.weeklyPoints = Math.max(0, Math.round(Number(fd.get('weeklyPoints')) || 0));
    if (fd.has('totalPoints')) d.totalPoints = Math.max(0, Math.round(Number(fd.get('totalPoints')) || 0));
    if (fd.has('lastActiveAt')) d.lastActiveAt = String(fd.get('lastActiveAt'));
    if (fd.has('note')) d.note = String(fd.get('note'));
  }

  /* ========================================================================
     DOMAIN ACTIONS
     ======================================================================== */
  function handleSaveMemberForm(e) {
    e.preventDefault();
    syncDraftFromModalForm();
    const d = state.modalDraft;
    if (!d) return;

    const trimmedName = (d.name || '').trim();
    if (!trimmedName) {
      showToast('Bitte gib einen Spielernamen ein.');
      const nameInput = document.getElementById('m-name');
      if (nameInput) nameInput.focus();
      return;
    }

    const today = GB.getTodayIso();
    const trimmedNote = (d.note || '').trim();
    const noteChanged = trimmedNote !== state.modalInitialNote.trim();
    const nextNoteUpdatedAt = noteChanged
      ? trimmedNote
        ? new Date().toISOString()
        : undefined
      : d.noteUpdatedAt;

    const weeklyPts = Math.max(0, Math.round(Number(d.weeklyPoints) || 0));
    let totalPts = Math.max(weeklyPts, Math.round(Number(d.totalPoints) || 0));

    if (state.modalEditingId) {
      const orig = state.data.members.find(function (m) {
        return m.id === state.modalEditingId;
      });
      if (orig && totalPts === (orig.totalPoints || 0) && weeklyPts !== (orig.weeklyPoints || 0)) {
        totalPts = Math.max(weeklyPts, (orig.totalPoints || 0) + (weeklyPts - (orig.weeklyPoints || 0)));
      }
    }

    const payload = {
      name: trimmedName,
      role: d.role || 'mitglied',
      hero: d.hero || 'flex',
      discordName: (d.discordName || '').trim(),
      inGameId: (d.inGameId || '').trim(),
      joinedAt: d.joinedAt || today,
      status: d.status || 'aktiv',
      leaveFrom: d.status === 'abgemeldet' ? d.leaveFrom || undefined : undefined,
      leaveUntil: d.status === 'abgemeldet' ? d.leaveUntil || undefined : undefined,
      leaveReason: d.status === 'abgemeldet' ? (d.leaveReason || '').trim() || undefined : undefined,
      kickReason: d.status === 'rauswurf' ? (d.kickReason || '').trim() || 'Inaktiv' : undefined,
      warnings: Math.min(3, Math.max(0, Number(d.warnings) || 0)),
      badges: Array.isArray(d.badges) ? d.badges.slice() : [],
      weeklyPoints: weeklyPts,
      totalPoints: totalPts,
      trophies: Math.max(0, Math.round(Number(d.trophies) || 0)),
      lastActiveAt: d.lastActiveAt || today,
      note: trimmedNote,
      noteUpdatedAt: nextNoteUpdatedAt,
    };

    if (state.modalEditingId) {
      const prevMember = state.data.members.find(function (m) {
        return m.id === state.modalEditingId;
      });
      const nextMembers = state.data.members.map(function (m) {
        if (m.id !== state.modalEditingId) return m;
        const keepPrevActive = m.lastActiveAt === payload.lastActiveAt ? m.prevLastActiveAt : undefined;
        return Object.assign({}, payload, { id: m.id, prevLastActiveAt: keepPrevActive });
      });

      let logText = null;
      if (prevMember) {
        if (prevMember.role !== payload.role) {
          logText = payload.name + ': Rang geändert auf ' + GB.ROLE_META[payload.role].label + '.';
        } else if (prevMember.status !== payload.status) {
          logText = payload.name + ': Status geändert auf ' + GB.STATUS_META[payload.status].label + '.';
        } else if (prevMember.warnings !== payload.warnings) {
          logText = payload.name + ': Verwarnungen auf ' + payload.warnings + '/3 gesetzt.';
        }
      }

      commitData(Object.assign({}, state.data, { members: nextMembers }), 'edit', logText);
      showToast('„' + payload.name + '“ gespeichert.');
    } else {
      const newMember = Object.assign({}, payload, {
        id: 'm-' + Date.now() + '-' + Math.random().toString(36).slice(2, 7),
      });
      commitData(
        Object.assign({}, state.data, {
          isSampleData: false,
          members: [newMember].concat(state.data.members),
        }),
        'join',
        newMember.name + ' wurde als ' + GB.ROLE_META[newMember.role].shortLabel + ' aufgenommen.'
      );
      if (state.sortLocked) {
        if (Array.isArray(state.lockedOrderIds)) state.lockedOrderIds.push(newMember.id);
        if (Array.isArray(state.lockedVisibleIds) && filterMembersRaw([newMember]).length > 0) {
          state.lockedVisibleIds.push(newMember.id);
        }
      }
      showToast('„' + payload.name + '“ zur Gilde hinzugefügt.');
    }

    closeModal();
    renderApp();
  }

  function handleBulkAddForm(e) {
    e.preventDefault();
    const form = e.target;
    const fd = new FormData(form);
    const rawNames = String(fd.get('names') || '');
    const role = String(fd.get('role') || 'neuling');
    const status = String(fd.get('status') || 'probezeit');

    const lines = rawNames
      .split(/\r?\n/)
      .map(function (l) {
        return l.trim();
      })
      .filter(Boolean);

    if (lines.length === 0) {
      showToast('Bitte mindestens einen Namen eingeben.');
      return;
    }

    const existingLower = new Set(
      state.data.members.map(function (m) {
        return m.name.toLowerCase();
      })
    );
    const today = GB.getTodayIso();
    const added = [];

    lines.forEach(function (name, idx) {
      const key = name.toLowerCase();
      if (existingLower.has(key)) return;
      existingLower.add(key);
      added.push({
        id: 'm-' + Date.now() + '-' + idx + '-' + Math.random().toString(36).slice(2, 5),
        name: name,
        role: GB.ROLE_OPTIONS.includes(role) ? role : 'neuling',
        hero: 'flex',
        discordName: '',
        inGameId: '',
        joinedAt: today,
        status: GB.STATUS_OPTIONS.includes(status) ? status : 'probezeit',
        warnings: 0,
        badges: [],
        note: '',
        weeklyPoints: 0,
        totalPoints: 0,
        trophies: 0,
        lastActiveAt: today,
      });
    });

    if (added.length === 0) {
      showToast('Alle eingegebenen Namen existieren bereits in der Gilde.');
      return;
    }

    commitData(
      Object.assign({}, state.data, {
        isSampleData: false,
        members: added.concat(state.data.members),
      }),
      'join',
      added.length + ' Mitglieder per Schnellaufnahme hinzugefügt.'
    );
    if (state.sortLocked) {
      added.forEach(function (nm) {
        if (Array.isArray(state.lockedOrderIds)) state.lockedOrderIds.push(nm.id);
        if (Array.isArray(state.lockedVisibleIds) && filterMembersRaw([nm]).length > 0) {
          state.lockedVisibleIds.push(nm.id);
        }
      });
    }
    closeModal();
    renderApp();
    showToast(added.length + ' ' + (added.length === 1 ? 'Mitglied' : 'Mitglieder') + ' aufgenommen.');
  }

  function handleAdjustPoints(memberId, delta) {
    const nextMembers = state.data.members.map(function (m) {
      if (m.id !== memberId) return m;
      const nextWeekly = Math.max(0, (m.weeklyPoints || 0) + delta);
      const actualDiff = nextWeekly - (m.weeklyPoints || 0);
      const nextTotal = Math.max(nextWeekly, (m.totalPoints || 0) + actualDiff);
      return Object.assign({}, m, {
        weeklyPoints: nextWeekly,
        totalPoints: nextTotal,
      });
    });
    commitData(Object.assign({}, state.data, { members: nextMembers }));
    renderApp();
  }

  function saveInlinePointsValue(memberId, rawValue) {
    const raw = String(rawValue == null ? '' : rawValue).trim().replace(',', '.');
    if (raw === '') return false;
    const parsed = Number(raw);
    if (!Number.isFinite(parsed)) return false;

    const nextWeekly = Math.max(0, Math.round(parsed));
    const target = state.data.members.find(function (m) {
      return m.id === memberId;
    });
    if (!target || (target.weeklyPoints || 0) === nextWeekly) return false;

    const nextMembers = state.data.members.map(function (m) {
      if (m.id !== memberId) return m;
      const prevWeekly = m.weeklyPoints || 0;
      const diff = nextWeekly - prevWeekly;
      const nextTotal = Math.max(nextWeekly, (m.totalPoints || 0) + diff);
      return Object.assign({}, m, {
        weeklyPoints: nextWeekly,
        totalPoints: nextTotal,
      });
    });
    commitData(Object.assign({}, state.data, { members: nextMembers }));
    return true;
  }

  function startInlinePointsEdit(memberId) {
    if (!memberId) return;
    state.editingPointsId = memberId;
    inlinePointsFinalized = false;
    renderApp();
    const input = document.getElementById('inline-points-input');
    if (input) {
      input.focus();
      try {
        input.select();
      } catch (err) {
        // Ignore selection errors on unsupported input types
      }
    }
  }

  function commitInlinePointsInput(inputEl, renderNow) {
    if (!inputEl) return;
    const memberId = inputEl.getAttribute('data-id');
    saveInlinePointsValue(memberId, inputEl.value);
    state.editingPointsId = null;
    if (renderNow) {
      inlinePointsFinalized = true;
      renderApp();
      inlinePointsFinalized = false;
    } else {
      if (inlinePointsRenderTimer) clearTimeout(inlinePointsRenderTimer);
      inlinePointsRenderTimer = setTimeout(function () {
        inlinePointsRenderTimer = null;
        renderApp();
      }, 0);
    }
  }

  function cancelInlinePointsEdit() {
    state.editingPointsId = null;
    inlinePointsFinalized = true;
    renderApp();
    inlinePointsFinalized = false;
  }

  function handleMarkActiveToday(memberId) {
    const today = GB.getTodayIso();
    const target = state.data.members.find(function (m) {
      return m.id === memberId;
    });
    if (!target) return;

    const wasActiveToday = GB.getRelativeActiveInfo(target.lastActiveAt, today).isToday;
    const nextMembers = state.data.members.map(function (m) {
      if (m.id !== memberId) return m;
      if (wasActiveToday) {
        const restoredDate =
          m.prevLastActiveAt && m.prevLastActiveAt < today ? m.prevLastActiveAt : GB.addDaysIso(today, -1);
        return Object.assign({}, m, {
          lastActiveAt: restoredDate,
          prevLastActiveAt: undefined,
        });
      }
      return Object.assign({}, m, {
        prevLastActiveAt: m.lastActiveAt && m.lastActiveAt < today ? m.lastActiveAt : m.prevLastActiveAt,
        lastActiveAt: today,
      });
    });
    commitData(Object.assign({}, state.data, { members: nextMembers }));
    renderApp();
    if (wasActiveToday) {
      showToast('„' + target.name + '“: „Heute aktiv“ deaktiviert.');
    } else {
      showToast('„' + target.name + '“ als heute aktiv markiert.');
    }
  }

  function handleMarkAllActiveToday() {
    const today = GB.getTodayIso();
    let changed = 0;
    const nextMembers = state.data.members.map(function (m) {
      if (m.status === 'aktiv' || m.status === 'probezeit') {
        if (m.lastActiveAt !== today) {
          changed++;
          return Object.assign({}, m, {
            prevLastActiveAt: m.lastActiveAt && m.lastActiveAt < today ? m.lastActiveAt : m.prevLastActiveAt,
            lastActiveAt: today,
          });
        }
        return m;
      }
      return m;
    });
    commitData(
      Object.assign({}, state.data, { members: nextMembers }),
      'info',
      changed > 0 ? changed + ' aktive Mitglieder als heute aktiv markiert.' : null
    );
    renderApp();
    showToast(changed > 0 ? changed + ' Mitglieder als heute aktiv markiert.' : 'Alle aktiven Mitglieder sind bereits für heute markiert.');
  }

  function handleQuickEndLeave(memberId) {
    const today = GB.getTodayIso();
    const target = state.data.members.find(function (m) {
      return m.id === memberId;
    });
    const nextMembers = state.data.members.map(function (m) {
      if (m.id !== memberId) return m;
      return Object.assign({}, m, {
        status: 'aktiv',
        leaveFrom: undefined,
        leaveUntil: undefined,
        leaveReason: undefined,
        lastActiveAt: today,
      });
    });
    commitData(
      Object.assign({}, state.data, { members: nextMembers }),
      'info',
      target ? target.name + ': Abmeldung beendet (wieder aktiv).' : null
    );
    renderApp();
    if (target) showToast('Abmeldung von „' + target.name + '“ beendet.');
  }

  function handleStartNewWeek() {
    const today = GB.getTodayIso();
    const members = state.data.members;
    const s = state.data.settings;
    const totalPts = members.reduce(function (sum, m) {
      return sum + (m.weeklyPoints || 0);
    }, 0);
    const goalMetCount =
      s.weeklyPointGoal > 0
        ? members.filter(function (m) {
            return m.weeklyPoints >= s.weeklyPointGoal;
          }).length
        : 0;

    const sorted = members.slice().sort(function (a, b) {
      return b.weeklyPoints - a.weeklyPoints;
    });
    const mvp = sorted[0];

    const historyEntry = {
      id: 'wh-' + Date.now(),
      weekStart: s.weekStartedAt || today,
      weekEnd: s.weekEndedAt || today,
      totalPoints: totalPts,
      memberCount: members.length,
      goalMetCount: goalMetCount,
      mvpName: mvp ? mvp.name : '–',
      mvpPoints: mvp ? mvp.weeklyPoints : 0,
    };

    const nextHistory = [historyEntry].concat(state.data.weekHistory || []).slice(0, 24);
    const nextMembers = members.map(function (m) {
      return Object.assign({}, m, {
        totalPoints: Math.max(m.totalPoints || 0, m.weeklyPoints || 0),
        weeklyPoints: 0,
      });
    });

    state.confirmNewWeek = false;
    commitData(
      Object.assign({}, state.data, {
        settings: Object.assign({}, s, {
          weekStartedAt: today,
          weekEndedAt: GB.addDaysIso(today, 6),
        }),
        members: nextMembers,
        weekHistory: nextHistory,
      }),
      'week',
      'Neue Woche gestartet! Vorwoche archiviert (' +
        totalPts +
        ' Pkt.' +
        (mvp && mvp.weeklyPoints > 0 ? ', MVP: ' + mvp.name : '') +
        ').'
    );
    renderApp();
    showToast('Neue Woche gestartet & Vorwoche im Archiv gespeichert.');
  }

  function handleProcessImport(rawText) {
    state.importError = '';
    const res = GB.parseGuildBackupJson(rawText);
    if (!res.ok) {
      state.importError = res.error;
      renderApp();
      return;
    }
    state.showPasteBox = false;
    state.pasteJson = '';
    unlockSortOrder();
    commitData(res.data, 'info', 'JSON-Backup wiederhergestellt (' + res.data.members.length + ' Mitglieder).');
    renderApp();
    showToast('Backup wiederhergestellt (' + res.data.members.length + ' Mitglieder geladen).');
  }

  /* ========================================================================
     EVENT DELEGATION
     ======================================================================== */
  function handleClick(e) {
    const target = e.target.closest('[data-action]');
    if (!target) return;

    const action = target.getAttribute('data-action');

    // Close modal only if clicking directly on the backdrop
    if (action === 'close-modal-backdrop') {
      if (e.target === target) closeModal();
      return;
    }

    switch (action) {
      case 'switch-tab':
        state.activeTab = target.getAttribute('data-tab') || 'mitglieder';
        state.editingPointsId = null;
        state.confirmNewWeek = false;
        state.confirmResetAll = false;
        renderApp();
        window.scrollTo({ top: 0, behavior: 'smooth' });
        break;

      case 'kpi-filter': {
        const nextF = target.getAttribute('data-filter') || 'alle';
        state.filter = nextF;
        refreshLockedVisibility();
        if (state.activeTab !== 'mitglieder' && state.activeTab !== 'schnellliste') {
          state.activeTab = 'mitglieder';
        }
        renderApp();
        break;
      }

      case 'set-filter':
        state.filter = target.getAttribute('data-filter') || 'alle';
        refreshLockedVisibility();
        renderApp();
        break;

      case 'set-role-filter':
        state.roleFilter = target.getAttribute('data-role') || 'alle';
        renderApp();
        break;

      case 'set-density':
        state.compactDensity = target.getAttribute('data-density') === '1line' ? '1line' : '2line';
        renderApp();
        break;

      case 'toggle-sort-lock':
        toggleSortLock();
        break;

      case 'edit-points-inline':
        startInlinePointsEdit(target.getAttribute('data-id'));
        break;

      case 'clear-search':
        state.searchQuery = '';
        refreshLockedVisibility();
        renderApp();
        break;

      case 'reset-filters':
        state.filter = 'alle';
        state.roleFilter = 'alle';
        state.searchQuery = '';
        refreshLockedVisibility();
        renderApp();
        break;

      case 'dismiss-announcement':
        state.announcementDismissed = true;
        renderApp();
        break;

      case 'open-create':
        openCreateMemberModal();
        break;

      case 'open-bulk-add':
        openBulkAddModal();
        break;

      case 'open-edit':
        openEditMemberModal(target.getAttribute('data-id'));
        break;

      case 'close-modal':
        closeModal();
        break;

      case 'adj-points':
        handleAdjustPoints(target.getAttribute('data-id'), Number(target.getAttribute('data-delta')) || 0);
        break;

      case 'mark-active':
        handleMarkActiveToday(target.getAttribute('data-id'));
        break;

      case 'mark-all-active-today':
        handleMarkAllActiveToday();
        break;

      case 'end-leave':
        handleQuickEndLeave(target.getAttribute('data-id'));
        break;

      case 'print-page':
        window.print();
        break;

      case 'lock-app':
        closeModal();
        if (GB.Gate && GB.Gate.lock) GB.Gate.lock();
        break;

      case 'open-legal':
        if (GB.Gate && GB.Gate.openLegalModal) GB.Gate.openLegalModal();
        break;

      // Modal Draft Interactions
      case 'draft-set': {
        syncDraftFromModalForm();
        const field = target.getAttribute('data-field');
        let val = target.getAttribute('data-val');
        if (field === 'warnings') val = Number(val) || 0;
        if (state.modalDraft && field) {
          state.modalDraft[field] = val;
          renderModal();
        }
        break;
      }

      case 'draft-toggle-badge': {
        syncDraftFromModalForm();
        const badge = target.getAttribute('data-badge');
        if (state.modalDraft && badge) {
          const list = Array.isArray(state.modalDraft.badges) ? state.modalDraft.badges.slice() : [];
          const idx = list.indexOf(badge);
          if (idx >= 0) list.splice(idx, 1);
          else list.push(badge);
          state.modalDraft.badges = list;
          renderModal();
        }
        break;
      }

      case 'draft-today':
        syncDraftFromModalForm();
        if (state.modalDraft) {
          state.modalDraft.lastActiveAt = GB.getTodayIso();
          renderModal();
        }
        break;

      case 'ask-delete-member':
        syncDraftFromModalForm();
        state.confirmDeleteMember = true;
        renderModal();
        break;

      case 'cancel-delete-member':
        syncDraftFromModalForm();
        state.confirmDeleteMember = false;
        renderModal();
        break;

      case 'confirm-delete-member': {
        const delId = state.modalEditingId;
        const targetMember = state.data.members.find(function (m) {
          return m.id === delId;
        });
        const nextMembers = state.data.members.filter(function (m) {
          return m.id !== delId;
        });
        commitData(
          Object.assign({}, state.data, { members: nextMembers }),
          'leave',
          targetMember ? targetMember.name + ' wurde aus der Gilde entfernt.' : null
        );
        closeModal();
        renderApp();
        if (targetMember) showToast('„' + targetMember.name + '“ aus der Gilde entfernt.');
        break;
      }

      // Clan & Chat Tab Actions
      case 'set-chat-format':
        state.chatFormat = target.getAttribute('data-format') === 'ingame' ? 'ingame' : 'discord';
        renderApp();
        break;

      case 'set-chat-template':
        state.chatTemplate = target.getAttribute('data-template') || 'abmeldungen';
        renderApp();
        break;

      case 'copy-generated-msg': {
        const pre = document.getElementById('generated-message-box');
        if (pre) copyToClipboard(pre.textContent || '', 'Nachricht in die Zwischenablage kopiert.');
        break;
      }

      case 'ask-new-week':
        state.confirmNewWeek = true;
        renderApp();
        break;

      case 'cancel-new-week':
        state.confirmNewWeek = false;
        renderApp();
        break;

      case 'confirm-new-week':
        handleStartNewWeek();
        break;

      case 'clear-log':
        commitData(Object.assign({}, state.data, { activityLog: [] }));
        renderApp();
        showToast('Clan-Chronik geleert.');
        break;

      // Settings & Backup Actions
      case 'download-json':
        GB.downloadGuildBackup(state.data);
        showToast('JSON-Backup wurde heruntergeladen.');
        break;

      case 'copy-json':
        copyToClipboard(JSON.stringify(state.data, null, 2), 'Backup-JSON in Zwischenablage kopiert.');
        break;

      case 'download-csv':
        GB.downloadGuildCsv(state.data);
        showToast('CSV-Tabelle wurde heruntergeladen.');
        break;

      case 'trigger-file-import': {
        const fi = document.getElementById('json-file-input');
        if (fi) fi.click();
        break;
      }

      case 'toggle-paste-box':
        state.showPasteBox = !state.showPasteBox;
        state.importError = '';
        renderApp();
        break;

      case 'import-pasted-json': {
        const ta = document.getElementById('paste-json-input');
        const txt = ta ? ta.value : state.pasteJson;
        handleProcessImport(txt);
        break;
      }

      case 'pick-setting-step': {
        const stepVal = Number(target.getAttribute('data-step')) || 10;
        const hidden = document.getElementById('set-point-step');
        if (hidden) hidden.value = String(stepVal);
        document.querySelectorAll('[data-action="pick-setting-step"]').forEach(function (btn) {
          btn.classList.toggle('selected', Number(btn.getAttribute('data-step')) === stepVal);
        });
        break;
      }

      case 'clear-sample':
        state.filter = 'alle';
        state.roleFilter = 'alle';
        unlockSortOrder();
        commitData(
          Object.assign({}, state.data, { members: [], weekHistory: [], isSampleData: false }),
          'info',
          'Beispieldaten gelöscht.'
        );
        renderApp();
        showToast('Beispieldaten gelöscht – bereit für deine eigene Gilde.');
        break;

      case 'load-sample':
        state.filter = 'alle';
        state.roleFilter = 'alle';
        unlockSortOrder();
        commitData(
          Object.assign({}, state.data, {
            members: GB.createSampleMembers(),
            isSampleData: true,
          }),
          'info',
          '7 Beispiel-Mitglieder geladen.'
        );
        renderApp();
        showToast('7 Beispiel-Mitglieder geladen.');
        break;

      case 'ask-reset-all':
        state.confirmResetAll = true;
        renderApp();
        break;

      case 'cancel-reset-all':
        state.confirmResetAll = false;
        renderApp();
        break;

      case 'confirm-reset-all':
        state.confirmResetAll = false;
        state.filter = 'alle';
        state.roleFilter = 'alle';
        unlockSortOrder();
        commitData(
          Object.assign({}, state.data, { members: [], isSampleData: false }),
          'leave',
          'Alle Mitglieder wurden entfernt.'
        );
        renderApp();
        showToast('Alle Mitglieder wurden entfernt.');
        break;

      default:
        break;
    }
  }

  function handleInput(e) {
    if (e.target.id === 'roster-search-input') {
      state.searchQuery = e.target.value;
      refreshLockedVisibility();
      renderApp();
    } else if (e.target.id === 'paste-json-input') {
      state.pasteJson = e.target.value;
    }
  }

  function handleChange(e) {
    if (e.target.id === 'roster-sort-select') {
      const wasLocked = state.sortLocked;
      state.sortBy = e.target.value;
      if (wasLocked) unlockSortOrder();
      renderApp();
      if (wasLocked) showToast('Sortierung geändert – Reihenfolge gelöst.');
    } else if (e.target.id === 'json-file-input') {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = function () {
        if (typeof reader.result === 'string') {
          handleProcessImport(reader.result);
        }
      };
      reader.onerror = function () {
        state.importError = 'Die ausgewählte Datei konnte nicht gelesen werden.';
        renderApp();
      };
      reader.readAsText(file);
      e.target.value = '';
    } else if (e.target.id === 'm-leave-until') {
      syncDraftFromModalForm();
      renderModal();
    } else if (e.target.id === 'clan-week-start' || e.target.id === 'clan-week-end') {
      const startEl = document.getElementById('clan-week-start');
      const endEl = document.getElementById('clan-week-end');
      const nextStart = (startEl && startEl.value) || state.data.settings.weekStartedAt || GB.getTodayIso();
      let nextEnd = (endEl && endEl.value) || '';
      if (nextEnd && nextEnd < nextStart) {
        nextEnd = GB.addDaysIso(nextStart, 6);
      }
      const nextSettings = Object.assign({}, state.data.settings, {
        weekStartedAt: nextStart,
        weekEndedAt: nextEnd,
      });
      commitData(
        Object.assign({}, state.data, { settings: nextSettings }),
        'info',
        'Wochenzeitraum geändert: ' +
          GB.formatDateShort(nextStart) +
          (nextEnd ? ' – ' + GB.formatDateShort(nextEnd) : ' (ohne Enddatum)') +
          '.'
      );
      renderApp();
      showToast('Wochenzeitraum gespeichert.');
    }
  }

  function handleSubmit(e) {
    if (e.target.id === 'member-modal-form') {
      handleSaveMemberForm(e);
    } else if (e.target.id === 'bulk-add-form') {
      handleBulkAddForm(e);
    } else if (e.target.id === 'pinnwand-form') {
      e.preventDefault();
      const fd = new FormData(e.target);
      const nextSettings = Object.assign({}, state.data.settings, {
        announcement: String(fd.get('announcement') || '').trim(),
        clanRules: String(fd.get('clanRules') || '').trim(),
      });
      state.announcementDismissed = false;
      commitData(Object.assign({}, state.data, { settings: nextSettings }), 'info', 'Pinnwand & Gilden-Regeln aktualisiert.');
      renderApp();
      showToast('Pinnwand & Regeln gespeichert.');
    } else if (e.target.id === 'settings-form') {
      e.preventDefault();
      const fd = new FormData(e.target);
      const cap = Math.min(200, Math.max(5, Math.round(Number(fd.get('maxCapacity')) || 30)));
      const goal = Math.max(0, Math.round(Number(fd.get('weeklyPointGoal')) || 0));
      const chestGoal = Math.max(0, Math.round(Number(fd.get('guildChestGoal')) || 0));
      const inact = Math.min(60, Math.max(1, Math.round(Number(fd.get('inactivityWarningDays')) || 5)));
      const step = Math.min(500, Math.max(1, Math.round(Number(fd.get('pointStep')) || 10)));

      const weekStart = String(fd.get('weekStartedAt') || '').trim() || state.data.settings.weekStartedAt || GB.getTodayIso();
      let weekEnd = String(fd.get('weekEndedAt') || '').trim();
      if (weekEnd && weekEnd < weekStart) {
        weekEnd = GB.addDaysIso(weekStart, 6);
      }

      const nextSettings = Object.assign({}, state.data.settings, {
        guildName: String(fd.get('guildName') || '').trim() || 'Meine Gilde',
        guildTag: String(fd.get('guildTag') || '').trim().toUpperCase().slice(0, 6),
        guildMotto: String(fd.get('guildMotto') || '').trim(),
        guildLevel: String(fd.get('guildLevel') || '').trim(),
        guildRegion: String(fd.get('guildRegion') || '').trim(),
        discordInvite: String(fd.get('discordInvite') || '').trim(),
        maxCapacity: cap,
        weeklyPointGoal: goal,
        guildChestGoal: chestGoal,
        inactivityWarningDays: inact,
        pointStep: step,
        weekStartedAt: weekStart,
        weekEndedAt: weekEnd,
        recruitmentNote: String(fd.get('recruitmentNote') || '').trim(),
      });

      commitData(Object.assign({}, state.data, { settings: nextSettings }), 'info', 'Clan-Einstellungen gespeichert.');
      renderApp();
      showToast('Clan-Einstellungen gespeichert.');
    }
  }

  function handleKeydown(e) {
    if (e.target && e.target.id === 'inline-points-input') {
      if (e.key === 'Enter') {
        e.preventDefault();
        commitInlinePointsInput(e.target, true);
      } else if (e.key === 'Escape') {
        e.preventDefault();
        cancelInlinePointsEdit();
      }
      return;
    }

    if (e.key === 'Escape' && state.modalType) {
      closeModal();
    }
  }

  function handleFocusout(e) {
    if (e.target && e.target.id === 'inline-points-input') {
      if (inlinePointsFinalized) return;
      if (e.relatedTarget && e.relatedTarget.id === 'roster-sort-select') {
        saveInlinePointsValue(e.target.getAttribute('data-id'), e.target.value);
        state.editingPointsId = null;
        e.relatedTarget.addEventListener(
          'blur',
          function () {
            renderApp();
          },
          { once: true }
        );
        return;
      }
      commitInlinePointsInput(e.target, false);
    }
  }

  /* ========================================================================
     BOOTSTRAP
     ======================================================================== */
  let listenersBound = false;

  function bootApp() {
    if (!listenersBound) {
      document.addEventListener('click', handleClick);
      document.addEventListener('input', handleInput);
      document.addEventListener('change', handleChange);
      document.addEventListener('submit', handleSubmit);
      document.addEventListener('keydown', handleKeydown);
      document.addEventListener('focusout', handleFocusout);
      listenersBound = true;
    }
    renderAll();
  }

  document.addEventListener('DOMContentLoaded', function () {
    // Register Service Worker on HTTPS/localhost for Chrome PWA installation & offline support
    // (Skipped automatically when opening index.html locally via file://)
    if (
      'serviceWorker' in navigator &&
      (location.protocol === 'https:' ||
        location.hostname === 'localhost' ||
        location.hostname === '127.0.0.1')
    ) {
      navigator.serviceWorker.register('./sw.js').catch(function () {
        // Ignore registration errors gracefully
      });
    }

    if (GB.Gate && GB.Gate.init) {
      GB.Gate.init(bootApp);
    } else {
      bootApp();
    }
  });
})(window);
