(function (global) {
  'use strict';

  const GB = (global.Gildenbuch = global.Gildenbuch || {});

  // Keep the exact original key so existing user data in localStorage seamlessly migrates!
  GB.STORAGE_KEY = 'gildenbuch_backpack_brawl_v1';

  const VALID_ROLES = GB.ROLE_OPTIONS;
  const VALID_STATUSES = GB.STATUS_OPTIONS;
  const VALID_HEROES = GB.HERO_OPTIONS;
  const VALID_BADGES = GB.BADGE_OPTIONS;

  function sanitizeMember(raw, idx) {
    if (!raw || typeof raw !== 'object') return null;
    const name = typeof raw.name === 'string' ? raw.name.trim() : '';
    if (!name) return null;

    const role = VALID_ROLES.includes(raw.role) ? raw.role : 'mitglied';
    const status = VALID_STATUSES.includes(raw.status) ? raw.status : 'aktiv';
    const hero = VALID_HEROES.includes(raw.hero) ? raw.hero : 'flex';

    const today = GB.getTodayIso();
    const warningsRaw = Number(raw.warnings);
    const warnings = Number.isFinite(warningsRaw) ? Math.min(3, Math.max(0, Math.round(warningsRaw))) : 0;

    const pointsRaw = Number(raw.weeklyPoints);
    const weeklyPoints = Number.isFinite(pointsRaw) ? Math.max(0, Math.round(pointsRaw)) : 0;

    const totalRaw = Number(raw.totalPoints);
    const totalPoints = Number.isFinite(totalRaw) ? Math.max(weeklyPoints, Math.round(totalRaw)) : weeklyPoints;

    const trophiesRaw = Number(raw.trophies);
    const trophies = Number.isFinite(trophiesRaw) && trophiesRaw >= 0 ? Math.round(trophiesRaw) : 0;

    const badges = Array.isArray(raw.badges)
      ? raw.badges.filter(function (b) {
          return VALID_BADGES.includes(b);
        })
      : [];

    return {
      id: typeof raw.id === 'string' && raw.id.trim() ? raw.id : 'imported-' + Date.now() + '-' + idx,
      name: name,
      role: role,
      hero: hero,
      discordName: typeof raw.discordName === 'string' ? raw.discordName.trim() : '',
      inGameId: typeof raw.inGameId === 'string' ? raw.inGameId.trim() : '',
      joinedAt: typeof raw.joinedAt === 'string' && raw.joinedAt ? raw.joinedAt : today,
      status: status,
      leaveFrom: typeof raw.leaveFrom === 'string' && raw.leaveFrom ? raw.leaveFrom : undefined,
      leaveUntil: typeof raw.leaveUntil === 'string' && raw.leaveUntil ? raw.leaveUntil : undefined,
      leaveReason: typeof raw.leaveReason === 'string' && raw.leaveReason.trim() ? raw.leaveReason.trim() : undefined,
      kickReason: typeof raw.kickReason === 'string' && raw.kickReason.trim() ? raw.kickReason.trim() : undefined,
      warnings: warnings,
      badges: badges,
      note: typeof raw.note === 'string' ? raw.note : '',
      noteUpdatedAt: typeof raw.noteUpdatedAt === 'string' ? raw.noteUpdatedAt : undefined,
      weeklyPoints: weeklyPoints,
      totalPoints: totalPoints,
      trophies: trophies,
      lastActiveAt: typeof raw.lastActiveAt === 'string' && raw.lastActiveAt ? raw.lastActiveAt : today,
      prevLastActiveAt:
        typeof raw.prevLastActiveAt === 'string' && raw.prevLastActiveAt ? raw.prevLastActiveAt : undefined,
    };
  }

  function sanitizeWeekHistory(rawList) {
    if (!Array.isArray(rawList)) return [];
    return rawList
      .filter(function (item) {
        return item && typeof item === 'object';
      })
      .slice(0, 24)
      .map(function (item, idx) {
        return {
          id: typeof item.id === 'string' ? item.id : 'wh-' + idx,
          weekStart: typeof item.weekStart === 'string' ? item.weekStart : '',
          weekEnd: typeof item.weekEnd === 'string' ? item.weekEnd : '',
          totalPoints: Number.isFinite(Number(item.totalPoints)) ? Math.max(0, Math.round(Number(item.totalPoints))) : 0,
          memberCount: Number.isFinite(Number(item.memberCount)) ? Math.max(0, Math.round(Number(item.memberCount))) : 0,
          goalMetCount: Number.isFinite(Number(item.goalMetCount)) ? Math.max(0, Math.round(Number(item.goalMetCount))) : 0,
          mvpName: typeof item.mvpName === 'string' ? item.mvpName : '–',
          mvpPoints: Number.isFinite(Number(item.mvpPoints)) ? Math.max(0, Math.round(Number(item.mvpPoints))) : 0,
        };
      });
  }

  function sanitizeActivityLog(rawList) {
    if (!Array.isArray(rawList)) return [];
    return rawList
      .filter(function (item) {
        return item && typeof item === 'object' && typeof item.text === 'string' && item.text.trim();
      })
      .slice(0, 40)
      .map(function (item, idx) {
        return {
          id: typeof item.id === 'string' ? item.id : 'log-' + idx,
          at: typeof item.at === 'string' ? item.at : new Date().toISOString(),
          type: typeof item.type === 'string' ? item.type : 'info',
          text: item.text.trim(),
        };
      });
  }

  GB.parseGuildBackupJson = function (rawText) {
    try {
      const parsed = JSON.parse(rawText);
      if (!parsed || typeof parsed !== 'object') {
        return { ok: false, error: 'Die JSON-Daten enthalten kein gültiges Gilden-Objekt.' };
      }

      if (!Array.isArray(parsed.members)) {
        return { ok: false, error: 'Im Backup fehlt die Mitglieder-Liste ("members").' };
      }

      const members = parsed.members
        .map(function (item, idx) {
          return sanitizeMember(item, idx);
        })
        .filter(Boolean);

      const defaults = GB.createDefaultSettings();
      const rawSettings = parsed.settings && typeof parsed.settings === 'object' ? parsed.settings : {};

      const maxCap = Number(rawSettings.maxCapacity);
      const goal = Number(rawSettings.weeklyPointGoal);
      const guildGoal = Number(rawSettings.guildChestGoal);
      const step = Number(rawSettings.pointStep);
      const inactDays = Number(rawSettings.inactivityWarningDays);

      const resolvedWeekStart =
        typeof rawSettings.weekStartedAt === 'string' && rawSettings.weekStartedAt
          ? rawSettings.weekStartedAt
          : defaults.weekStartedAt;

      const settings = {
        guildName:
          typeof rawSettings.guildName === 'string' && rawSettings.guildName.trim()
            ? rawSettings.guildName.trim()
            : defaults.guildName,
        guildTag:
          typeof rawSettings.guildTag === 'string'
            ? rawSettings.guildTag.trim().toUpperCase().slice(0, 6)
            : defaults.guildTag,
        guildMotto:
          typeof rawSettings.guildMotto === 'string' ? rawSettings.guildMotto.trim() : defaults.guildMotto,
        guildLevel:
          typeof rawSettings.guildLevel === 'string' ? rawSettings.guildLevel.trim() : defaults.guildLevel,
        guildRegion:
          typeof rawSettings.guildRegion === 'string' ? rawSettings.guildRegion.trim() : defaults.guildRegion,
        discordInvite:
          typeof rawSettings.discordInvite === 'string'
            ? rawSettings.discordInvite.trim()
            : defaults.discordInvite,
        maxCapacity:
          Number.isFinite(maxCap) && maxCap >= 5 && maxCap <= 200 ? Math.round(maxCap) : defaults.maxCapacity,
        weeklyPointGoal: Number.isFinite(goal) && goal >= 0 ? Math.round(goal) : defaults.weeklyPointGoal,
        guildChestGoal:
          Number.isFinite(guildGoal) && guildGoal >= 0 ? Math.round(guildGoal) : defaults.guildChestGoal,
        inactivityWarningDays:
          Number.isFinite(inactDays) && inactDays >= 1 && inactDays <= 60
            ? Math.round(inactDays)
            : defaults.inactivityWarningDays,
        pointStep: Number.isFinite(step) && step >= 1 && step <= 500 ? Math.round(step) : defaults.pointStep,
        recruitmentNote:
          typeof rawSettings.recruitmentNote === 'string'
            ? rawSettings.recruitmentNote
            : defaults.recruitmentNote,
        announcement:
          typeof rawSettings.announcement === 'string' ? rawSettings.announcement : defaults.announcement,
        clanRules: typeof rawSettings.clanRules === 'string' ? rawSettings.clanRules : defaults.clanRules,
        weekStartedAt: resolvedWeekStart,
        weekEndedAt:
          typeof rawSettings.weekEndedAt === 'string'
            ? rawSettings.weekEndedAt
            : GB.addDaysIso(resolvedWeekStart, 6),
      };

      return {
        ok: true,
        data: {
          version: 2,
          settings: settings,
          members: members,
          weekHistory: sanitizeWeekHistory(parsed.weekHistory),
          activityLog: sanitizeActivityLog(parsed.activityLog),
          isSampleData: false,
          updatedAt: new Date().toISOString(),
        },
      };
    } catch (e) {
      return {
        ok: false,
        error: 'Ungültiges JSON-Format. Bitte prüfe, ob der gesamte Backup-Text vollständig kopiert wurde.',
      };
    }
  };

  GB.loadGuildData = function () {
    try {
      const raw = global.localStorage.getItem(GB.STORAGE_KEY);
      if (!raw) {
        const initial = GB.createInitialGuildData();
        GB.saveGuildData(initial);
        return initial;
      }
      const result = GB.parseGuildBackupJson(raw);
      if (result.ok) {
        const parsedRaw = JSON.parse(raw);
        result.data.isSampleData = Boolean(parsedRaw.isSampleData);
        return result.data;
      }
    } catch (e) {
      // Fallback if localStorage is blocked or corrupted
    }
    return GB.createInitialGuildData();
  };

  GB.saveGuildData = function (data) {
    try {
      global.localStorage.setItem(GB.STORAGE_KEY, JSON.stringify(data));
    } catch (e) {
      // Ignore quota / private browsing errors gracefully
    }
  };

  GB.appendLogEntry = function (data, type, text) {
    const entry = {
      id: 'log-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6),
      at: new Date().toISOString(),
      type: type || 'info',
      text: text,
    };
    const nextLog = [entry].concat(data.activityLog || []).slice(0, 40);
    return Object.assign({}, data, { activityLog: nextLog });
  };

  function safeSlug(text) {
    return (
      String(text || 'gilde')
        .toLowerCase()
        .replace(/[^a-z0-9äöüß]+/gi, '-')
        .replace(/^-|-$/g, '') || 'gilde'
    );
  }

  function getFileTimestamp() {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    const hh = String(now.getHours()).padStart(2, '0');
    const min = String(now.getMinutes()).padStart(2, '0');
    return y + '-' + m + '-' + d + '-' + hh + '-' + min;
  }

  GB.downloadGuildBackup = function (data) {
    const payload = JSON.stringify(
      Object.assign({}, data, { exportedAt: new Date().toISOString() }),
      null,
      2
    );
    const blob = new Blob([payload], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'gildenbuch-' + safeSlug(data.settings.guildName) + '-' + getFileTimestamp() + '.json';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () {
      URL.revokeObjectURL(url);
    }, 1000);
  };

  GB.downloadGuildCsv = function (data) {
    const headers = [
      'Name',
      'Rolle',
      'Held',
      'Status',
      'Truhenpunkte (Woche)',
      'Gesamt-Punkte',
      'Trophäen',
      'Verwarnungen',
      'Zuletzt aktiv',
      'Beitritt',
      'Discord',
      'Spieler-ID',
      'Abgemeldet von',
      'Abgemeldet bis',
      'Abmeldegrund',
      'Rauswurfgrund',
      'Notiz',
    ];

    function csvCell(val) {
      const s = val === null || val === undefined ? '' : String(val);
      return '"' + s.replace(/"/g, '""').replace(/\r?\n/g, ' ') + '"';
    }

    const rows = [headers.map(csvCell).join(';')];
    data.members.forEach(function (m) {
      const roleLabel = (GB.ROLE_META[m.role] && GB.ROLE_META[m.role].label) || m.role;
      const heroLabel = (GB.HERO_META[m.hero] && GB.HERO_META[m.hero].label) || m.hero || '';
      const statusLabel = (GB.STATUS_META[m.status] && GB.STATUS_META[m.status].label) || m.status;
      rows.push(
        [
          m.name,
          roleLabel,
          heroLabel,
          statusLabel,
          m.weeklyPoints,
          m.totalPoints || 0,
          m.trophies || 0,
          m.warnings,
          m.lastActiveAt || '',
          m.joinedAt || '',
          m.discordName || '',
          m.inGameId || '',
          m.leaveFrom || '',
          m.leaveUntil || '',
          m.leaveReason || '',
          m.kickReason || '',
          m.note || '',
        ]
          .map(csvCell)
          .join(';')
      );
    });

    // UTF-8 BOM for clean Excel opening with German umlauts
    const blob = new Blob(['\uFEFF' + rows.join('\n')], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'gildenbuch-' + safeSlug(data.settings.guildName) + '-' + GB.getTodayIso() + '.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () {
      URL.revokeObjectURL(url);
    }, 1000);
  };
})(window);
