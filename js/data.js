(function (global) {
  'use strict';

  const GB = (global.Gildenbuch = global.Gildenbuch || {});

  /* =========================================================
     ROLE DEFINITIONS (Backpack Brawl Rarity System)
     ========================================================= */
  GB.ROLE_META = {
    gildenmeister: {
      id: 'gildenmeister',
      label: 'Gildenmeister',
      shortLabel: 'Meister',
      rarityLabel: 'Legendär',
      rankOrder: 1,
      icon: 'crown',
      accent: '#E2B352',
      classKey: 'role-meister',
    },
    offizier: {
      id: 'offizier',
      label: 'Vize / Offizier',
      shortLabel: 'Offizier',
      rarityLabel: 'Episch',
      rankOrder: 2,
      icon: 'star',
      accent: '#A363D4',
      classKey: 'role-offizier',
    },
    veteran: {
      id: 'veteran',
      label: 'Veteran',
      shortLabel: 'Veteran',
      rarityLabel: 'Selten',
      rankOrder: 3,
      icon: 'shield',
      accent: '#4A8FE0',
      classKey: 'role-veteran',
    },
    mitglied: {
      id: 'mitglied',
      label: 'Mitglied',
      shortLabel: 'Mitglied',
      rarityLabel: 'Gewöhnlich',
      rankOrder: 4,
      icon: 'swords',
      accent: '#8E867B',
      classKey: 'role-mitglied',
    },
    neuling: {
      id: 'neuling',
      label: 'Neuling',
      shortLabel: 'Neuling',
      rarityLabel: 'Rekrut',
      rankOrder: 5,
      icon: 'sprout',
      accent: '#5B9A58',
      classKey: 'role-neuling',
    },
  };

  GB.ROLE_OPTIONS = ['gildenmeister', 'offizier', 'veteran', 'mitglied', 'neuling'];

  /* =========================================================
     STATUS DEFINITIONS (Including Probezeit!)
     ========================================================= */
  GB.STATUS_META = {
    aktiv: {
      id: 'aktiv',
      label: 'Aktiv',
      shortLabel: 'Aktiv',
      icon: 'checkCircle',
      sortOrder: 4,
    },
    probezeit: {
      id: 'probezeit',
      label: 'Probezeit',
      shortLabel: 'Probe',
      icon: 'hourglass',
      sortOrder: 3,
    },
    abgemeldet: {
      id: 'abgemeldet',
      label: 'Abgemeldet',
      shortLabel: 'Abgem.',
      icon: 'calendarClock',
      sortOrder: 2,
    },
    rauswurf: {
      id: 'rauswurf',
      label: 'Rauswurf vorgemerkt',
      shortLabel: 'Rauswurf',
      icon: 'shieldAlert',
      sortOrder: 1,
    },
  };

  GB.STATUS_OPTIONS = ['aktiv', 'probezeit', 'abgemeldet', 'rauswurf'];

  /* =========================================================
     BACKPACK BRAWL HERO / CLASS ICONS
     ========================================================= */
  GB.HERO_META = {
    flex: { id: 'flex', label: 'Allrounder', icon: 'heroFlex', color: '#C9A25B', bg: '#3B2B1C' },
    ronan: { id: 'ronan', label: 'Ronan (Ritter)', icon: 'heroRonan', color: '#8CC4FF', bg: '#1D334D' },
    chana: { id: 'chana', label: 'Chana (Feuermagie)', icon: 'heroChana', color: '#FF9854', bg: '#4A2112' },
    nymphedora: { id: 'nymphedora', label: 'Nymphedora (Natur)', icon: 'heroNymphedora', color: '#7EE081', bg: '#1B3D22' },
    harkon: { id: 'harkon', label: 'Harkon (Berserker)', icon: 'heroHarkon', color: '#F27470', bg: '#4B1918' },
    buzz: { id: 'buzz', label: 'Buzz (Imker)', icon: 'heroBuzz', color: '#F7CE5B', bg: '#47360E' },
    tink: { id: 'tink', label: 'Tink (Erfinderin)', icon: 'heroTink', color: '#F4A656', bg: '#422813' },
    sage: { id: 'sage', label: 'Sage (Assassinin)', icon: 'heroSage', color: '#C68BF5', bg: '#331B4A' },
    enoch: { id: 'enoch', label: 'Enoch (Sensenmann)', icon: 'heroEnoch', color: '#B4A7E8', bg: '#272042' },
    celeste: { id: 'celeste', label: 'Celeste (Sturm)', icon: 'heroCeleste', color: '#6CE0F5', bg: '#123845' },
    morrow: { id: 'morrow', label: 'Morrow (Tiefsee)', icon: 'heroMorrow', color: '#5FD1B8', bg: '#123A36' },
    dorf: { id: 'dorf', label: 'Dorf (Schmied)', icon: 'heroDorf', color: '#E0A97B', bg: '#422A1A' },
  };

  GB.HERO_OPTIONS = Object.keys(GB.HERO_META);

  /* =========================================================
     MEMBER BADGES / AUSZEICHNUNGEN
     ========================================================= */
  GB.BADGE_META = {
    mvp: { id: 'mvp', label: 'Truhen-MVP', icon: 'trophy', tone: 'gold' },
    stamm: { id: 'stamm', label: 'Stammspieler', icon: 'shieldCheck', tone: 'green' },
    helfer: { id: 'helfer', label: 'Helfer', icon: 'sparkles', tone: 'purple' },
    discord: { id: 'discord', label: 'Discord aktiv', icon: 'discord', tone: 'blue' },
    rekrutierer: { id: 'rekrutierer', label: 'Rekrutierer', icon: 'megaphone', tone: 'amber' },
  };

  GB.BADGE_OPTIONS = Object.keys(GB.BADGE_META);

  GB.KICK_REASON_PRESETS = [
    'Inaktiv',
    '0 Truhenpunkte',
    'Truhen-Pflicht verfehlt',
    'Regelverstoß',
    'Keine Rückmeldung',
    'Probezeit nicht bestanden',
  ];

  GB.LEAVE_REASON_PRESETS = [
    'Urlaub',
    'Arbeit / Stress',
    'Prüfungsphase',
    'Krankheit',
    'Spielpause',
    'Familie / Privat',
  ];

  GB.STEP_CHOICES = [1, 5, 10, 25, 50];

  /* =========================================================
     DATE & FORMATTING HELPERS
     ========================================================= */
  GB.escapeHtml = function (str) {
    if (str === null || str === undefined) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  };

  GB.getTodayIso = function () {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return y + '-' + m + '-' + d;
  };

  GB.addDaysIso = function (baseIso, deltaDays) {
    const parts = (baseIso || GB.getTodayIso()).split('-').map(Number);
    const dt = new Date(parts[0], (parts[1] || 1) - 1, parts[2] || 1);
    dt.setDate(dt.getDate() + deltaDays);
    const ry = dt.getFullYear();
    const rm = String(dt.getMonth() + 1).padStart(2, '0');
    const rd = String(dt.getDate()).padStart(2, '0');
    return ry + '-' + rm + '-' + rd;
  };

  GB.diffCalendarDays = function (fromIso, toIso) {
    if (!fromIso || !toIso) return 0;
    const f = fromIso.split('-').map(Number);
    const t = toIso.split('-').map(Number);
    const fromUtc = Date.UTC(f[0], (f[1] || 1) - 1, f[2] || 1);
    const toUtc = Date.UTC(t[0], (t[1] || 1) - 1, t[2] || 1);
    return Math.round((toUtc - fromUtc) / 86400000);
  };

  GB.formatDateShort = function (iso) {
    if (!iso) return '–';
    const parts = iso.split('-');
    if (parts.length !== 3) return iso;
    return parts[2] + '.' + parts[1] + '.';
  };

  GB.formatDateFull = function (iso) {
    if (!iso) return '–';
    const parts = iso.split('-');
    if (parts.length !== 3) return iso;
    return parts[2] + '.' + parts[1] + '.' + parts[0];
  };

  GB.formatDateTimeDe = function (isoDateTime) {
    if (!isoDateTime) return '';
    const dt = new Date(isoDateTime);
    if (Number.isNaN(dt.getTime())) return '';
    const dd = String(dt.getDate()).padStart(2, '0');
    const mm = String(dt.getMonth() + 1).padStart(2, '0');
    const yyyy = dt.getFullYear();
    const hh = String(dt.getHours()).padStart(2, '0');
    const min = String(dt.getMinutes()).padStart(2, '0');
    return dd + '.' + mm + '.' + yyyy + ', ' + hh + ':' + min + ' Uhr';
  };

  GB.getLeaveStatusInfo = function (leaveUntil, todayIso) {
    const today = todayIso || GB.getTodayIso();
    if (!leaveUntil) {
      return {
        hasEndDate: false,
        isExpired: false,
        daysRemaining: 0,
        daysOverdue: 0,
        shortBadge: 'Offen',
        summaryText: 'Abgemeldet (ohne Enddatum)',
      };
    }

    const diff = GB.diffCalendarDays(today, leaveUntil);
    const shortEnd = GB.formatDateShort(leaveUntil);

    if (diff < 0) {
      const overdue = Math.abs(diff);
      return {
        hasEndDate: true,
        isExpired: true,
        daysRemaining: 0,
        daysOverdue: overdue,
        shortBadge: overdue + 'T drüber!',
        summaryText: 'Abmeldung abgelaufen (bis ' + shortEnd + ') – prüfen!',
      };
    }

    if (diff === 0) {
      return {
        hasEndDate: true,
        isExpired: false,
        daysRemaining: 0,
        daysOverdue: 0,
        shortBadge: 'Endet heute',
        summaryText: 'Abgemeldet bis ' + shortEnd + ' · endet heute',
      };
    }

    const dayWord = diff === 1 ? 'Tag' : 'Tage';
    return {
      hasEndDate: true,
      isExpired: false,
      daysRemaining: diff,
      daysOverdue: 0,
      shortBadge: 'noch ' + diff + 'T',
      summaryText: 'Abgemeldet bis ' + shortEnd + ' · noch ' + diff + ' ' + dayWord,
    };
  };

  GB.getRelativeActiveInfo = function (lastActiveAt, todayIso, thresholdDays) {
    const today = todayIso || GB.getTodayIso();
    const warnDays = typeof thresholdDays === 'number' && thresholdDays > 0 ? thresholdDays : 5;
    if (!lastActiveAt) {
      return { isToday: false, daysAgo: 999, level: 'danger', label: 'Unbekannt', shortLabel: '?' };
    }
    const diff = GB.diffCalendarDays(lastActiveAt, today);
    if (diff <= 0) {
      return { isToday: true, daysAgo: 0, level: 'ok', label: 'Heute aktiv', shortLabel: 'Heute' };
    }
    if (diff === 1) {
      return { isToday: false, daysAgo: 1, level: 'ok', label: 'Gestern', shortLabel: 'Gestern' };
    }
    const level = diff >= warnDays ? 'danger' : diff >= Math.max(2, Math.floor(warnDays / 2)) ? 'warn' : 'ok';
    return {
      isToday: false,
      daysAgo: diff,
      level: level,
      label: 'vor ' + diff + ' Tagen',
      shortLabel: diff + 'T',
    };
  };

  GB.getWeekRangeInfo = function (weekStartedAt, weekEndedAt, todayIso) {
    const today = todayIso || GB.getTodayIso();
    const startShort = GB.formatDateShort(weekStartedAt);
    const startFull = GB.formatDateFull(weekStartedAt);
    if (!weekEndedAt) {
      return {
        hasEnd: false,
        isEnded: false,
        endsToday: false,
        daysLeft: 0,
        shortLabel: 'Woche seit ' + startShort,
        fullLabel: 'Woche seit ' + startFull,
        countdownText: '',
      };
    }

    const endShort = GB.formatDateShort(weekEndedAt);
    const endFull = GB.formatDateFull(weekEndedAt);
    const diff = GB.diffCalendarDays(today, weekEndedAt);

    if (diff < 0) {
      return {
        hasEnd: true,
        isEnded: true,
        endsToday: false,
        daysLeft: 0,
        shortLabel: 'Woche ' + startShort + '–' + endShort + ' · beendet',
        fullLabel: startFull + ' – ' + endFull,
        countdownText: 'Woche beendet',
      };
    }

    if (diff === 0) {
      return {
        hasEnd: true,
        isEnded: false,
        endsToday: true,
        daysLeft: 0,
        shortLabel: 'Woche ' + startShort + '–' + endShort + ' · endet heute',
        fullLabel: startFull + ' – ' + endFull,
        countdownText: 'Endet heute',
      };
    }

    const dayWord = diff === 1 ? 'Tag' : 'Tage';
    return {
      hasEnd: true,
      isEnded: false,
      endsToday: false,
      daysLeft: diff,
      shortLabel: 'Woche ' + startShort + '–' + endShort + ' · noch ' + diff + ' ' + dayWord,
      fullLabel: startFull + ' – ' + endFull,
      countdownText: 'noch ' + diff + ' ' + dayWord,
    };
  };

  /* =========================================================
     DEFAULT SETTINGS & SAMPLE DATA
     ========================================================= */
  GB.createDefaultSettings = function () {
    const today = GB.getTodayIso();
    const weekStart = GB.addDaysIso(today, -3);
    return {
      guildName: 'Eiserne Rucksäcke',
      guildTag: 'ERB',
      guildMotto: 'Gemeinsam jede Gildentruhe knacken!',
      guildLevel: 'Stufe 8 · Gold-Liga',
      guildRegion: 'DE / DACH',
      discordInvite: 'discord.gg/eiserne-rucksaecke',
      maxCapacity: 30,
      weeklyPointGoal: 100,
      guildChestGoal: 1500,
      inactivityWarningDays: 5,
      pointStep: 10,
      recruitmentNote: 'Aktiv bei Gildentruhen, freundlicher Umgang & kurze Abmeldung bei Urlaub.',
      announcement: 'Truhen-Woche läuft! Bitte bis Sonntagabend mindestens 100 Punkte einsammeln.',
      clanRules:
        '1. Mindestens 100 Truhenpunkte pro Woche.\n2. Bei Urlaub oder Pause ab 3 Tagen kurz abmelden.\n3. Respektvoller Umgang im Gildenchat & Discord.\n4. Bei 3 Verwarnungen folgt der Rauswurf.',
      weekStartedAt: weekStart,
      weekEndedAt: GB.addDaysIso(weekStart, 6),
    };
  };

  GB.createSampleMembers = function () {
    const today = GB.getTodayIso();
    const nowIso = new Date().toISOString();

    return [
      {
        id: 'sample-1',
        name: 'Thorben Eisenfaust',
        role: 'gildenmeister',
        hero: 'ronan',
        discordName: '@thorben',
        inGameId: 'ERB-001',
        joinedAt: GB.addDaysIso(today, -142),
        status: 'aktiv',
        warnings: 0,
        badges: ['mvp', 'stamm', 'discord'],
        note: 'Organisiert die wöchentlichen Truhen-Events und pflegt den Discord-Server.',
        noteUpdatedAt: nowIso,
        weeklyPoints: 240,
        totalPoints: 3420,
        trophies: 1480,
        lastActiveAt: today,
      },
      {
        id: 'sample-2',
        name: 'Maren Silberklinge',
        role: 'offizier',
        hero: 'chana',
        discordName: '@maren_sk',
        inGameId: 'ERB-004',
        joinedAt: GB.addDaysIso(today, -118),
        status: 'aktiv',
        warnings: 0,
        badges: ['helfer', 'rekrutierer', 'discord'],
        note: 'Kümmert sich um neue Bewerbungen und trägt Abmeldungen ein.',
        noteUpdatedAt: nowIso,
        weeklyPoints: 180,
        totalPoints: 2890,
        trophies: 1320,
        lastActiveAt: today,
      },
      {
        id: 'sample-3',
        name: 'Kaelen Fuchs',
        role: 'veteran',
        hero: 'nymphedora',
        discordName: '@kaelen',
        inGameId: '',
        joinedAt: GB.addDaysIso(today, -84),
        status: 'abgemeldet',
        leaveFrom: GB.addDaysIso(today, -2),
        leaveUntil: GB.addDaysIso(today, 5),
        leaveReason: 'Urlaub in den Bergen',
        warnings: 0,
        badges: ['stamm'],
        note: 'Hat vorab im Discord Bescheid gegeben, ab nächster Woche wieder voll dabei.',
        noteUpdatedAt: nowIso,
        weeklyPoints: 90,
        totalPoints: 1940,
        trophies: 1190,
        lastActiveAt: GB.addDaysIso(today, -2),
      },
      {
        id: 'sample-4',
        name: 'Sina Funkenflug',
        role: 'veteran',
        hero: 'tink',
        discordName: '@sina_tink',
        inGameId: '',
        joinedAt: GB.addDaysIso(today, -65),
        status: 'aktiv',
        warnings: 0,
        badges: ['stamm', 'helfer'],
        note: 'Teilt regelmäßig starke Build-Tipps für Tink & Buzz im Gildenchat.',
        noteUpdatedAt: nowIso,
        weeklyPoints: 150,
        totalPoints: 1620,
        trophies: 1240,
        lastActiveAt: today,
      },
      {
        id: 'sample-5',
        name: 'Lukas Brauer',
        role: 'mitglied',
        hero: 'dorf',
        discordName: '',
        inGameId: '',
        joinedAt: GB.addDaysIso(today, -46),
        status: 'abgemeldet',
        leaveFrom: GB.addDaysIso(today, -9),
        leaveUntil: GB.addDaysIso(today, -2),
        leaveReason: 'Prüfungsphase',
        warnings: 1,
        badges: [],
        note: 'Spielt meist nur am Wochenende. Kurz nachfragen, ob die Pause vorbei ist.',
        noteUpdatedAt: nowIso,
        weeklyPoints: 20,
        totalPoints: 740,
        trophies: 880,
        lastActiveAt: GB.addDaysIso(today, -6),
      },
      {
        id: 'sample-6',
        name: 'Elara Sturmwind',
        role: 'neuling',
        hero: 'celeste',
        discordName: '@elara',
        inGameId: '',
        joinedAt: GB.addDaysIso(today, -4),
        status: 'probezeit',
        warnings: 0,
        badges: ['discord'],
        note: 'Sehr guter Start in der Probezeit, schon fast am Wochenziel.',
        noteUpdatedAt: nowIso,
        weeklyPoints: 80,
        totalPoints: 80,
        trophies: 610,
        lastActiveAt: today,
      },
      {
        id: 'sample-7',
        name: 'Ragnar Beutelgreif',
        role: 'neuling',
        hero: 'harkon',
        discordName: '',
        inGameId: '',
        joinedAt: GB.addDaysIso(today, -19),
        status: 'rauswurf',
        kickReason: '0 Truhenpunkte',
        warnings: 2,
        badges: [],
        note: 'Zweite Woche in Folge ohne Truhenbeitrag, keine Rückmeldung im Gildenchat.',
        noteUpdatedAt: nowIso,
        weeklyPoints: 0,
        totalPoints: 110,
        trophies: 540,
        lastActiveAt: GB.addDaysIso(today, -9),
      },
    ];
  };

  GB.createInitialGuildData = function () {
    const today = GB.getTodayIso();
    return {
      version: 2,
      settings: GB.createDefaultSettings(),
      members: GB.createSampleMembers(),
      weekHistory: [
        {
          id: 'wh-sample-1',
          weekStart: GB.addDaysIso(today, -10),
          weekEnd: GB.addDaysIso(today, -4),
          totalPoints: 1420,
          memberCount: 7,
          goalMetCount: 5,
          mvpName: 'Thorben Eisenfaust',
          mvpPoints: 310,
        },
      ],
      activityLog: [
        {
          id: 'log-sample-1',
          at: new Date().toISOString(),
          type: 'info',
          text: 'Willkommen im neuen Gildenbuch! Beispieldaten wurden geladen.',
        },
      ],
      isSampleData: true,
      updatedAt: new Date().toISOString(),
    };
  };
})(window);
