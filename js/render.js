(function (global) {
  'use strict';

  const GB = (global.Gildenbuch = global.Gildenbuch || {});
  const esc = function (s) {
    return GB.escapeHtml(s);
  };

  /* ========================================================================
     SHARED MICRO-COMPONENTS
     ======================================================================== */
  GB.renderRoleEmblem = function (role, size) {
    const meta = GB.ROLE_META[role] || GB.ROLE_META.mitglied;
    const sz = size || 'md';
    return (
      '<span class="role-emblem size-' +
      sz +
      ' ' +
      meta.classKey +
      '" title="' +
      esc(meta.label + ' (' + meta.rarityLabel + ')') +
      '">' +
      GB.icon(meta.icon, '', 2.2) +
      '</span>'
    );
  };

  GB.renderHeroBadge = function (heroId, size) {
    const hero = GB.HERO_META[heroId] || GB.HERO_META.flex;
    const szClass = size === 'sm' ? ' size-sm' : '';
    return (
      '<span class="hero-icon-badge' +
      szClass +
      '" style="background:' +
      hero.bg +
      ';color:' +
      hero.color +
      ';border-color:' +
      hero.color +
      '55" title="Held: ' +
      esc(hero.label) +
      '">' +
      GB.icon(hero.icon, '', 2.1) +
      '</span>'
    );
  };

  GB.renderWarningCards = function (count) {
    const clamped = Math.min(3, Math.max(0, Number(count) || 0));
    let slots = '';
    for (let i = 1; i <= 3; i++) {
      let cls = 'warn-card-slot';
      if (i <= clamped) {
        cls += i === 3 || clamped === 3 ? ' active-red' : ' active-yellow';
      }
      slots += '<span class="' + cls + '"></span>';
    }
    return (
      '<span class="warning-cards" title="' +
      clamped +
      ' von 3 Verwarnungen" aria-label="' +
      clamped +
      ' von 3 Verwarnungen">' +
      slots +
      '<span class="warn-count">' +
      clamped +
      '/3</span></span>'
    );
  };

  GB.renderStatusPill = function (member, leaveInfo, iconOnly) {
    const iconCls = iconOnly ? ' status-icon-only' : '';
    if (member.status === 'aktiv') {
      if (iconOnly) {
        return (
          '<span class="status-pill st-aktiv' +
          iconCls +
          '" title="Status: Aktiv" aria-label="Status: Aktiv">' +
          GB.icon('checkCircle', '', 2.3) +
          '</span>'
        );
      }
      return (
        '<span class="status-pill st-aktiv">' +
        GB.icon('checkCircle', '', 2.2) +
        '<span>Aktiv</span></span>'
      );
    }
    if (member.status === 'probezeit') {
      if (iconOnly) {
        return (
          '<span class="status-pill st-probezeit' +
          iconCls +
          '" title="Status: Probezeit" aria-label="Status: Probezeit">' +
          GB.icon('hourglass', '', 2.3) +
          '</span>'
        );
      }
      return (
        '<span class="status-pill st-probezeit">' +
        GB.icon('hourglass', '', 2.2) +
        '<span>Probezeit</span></span>'
      );
    }
    if (member.status === 'abgemeldet') {
      const expired = leaveInfo && leaveInfo.isExpired;
      const summary = leaveInfo ? leaveInfo.summaryText : 'Abgemeldet';
      if (iconOnly) {
        return (
          '<span class="status-pill ' +
          (expired ? 'st-abgemeldet-expired' : 'st-abgemeldet') +
          iconCls +
          '" title="' +
          esc(summary) +
          '" aria-label="' +
          esc(summary) +
          '">' +
          GB.icon(expired ? 'alertTriangle' : 'calendarClock', '', 2.3) +
          '</span>'
        );
      }
      const text = expired ? 'Prüfen!' : 'Abgemeldet';
      return (
        '<span class="status-pill ' +
        (expired ? 'st-abgemeldet-expired' : 'st-abgemeldet') +
        '" title="' +
        esc(summary) +
        '">' +
        GB.icon(expired ? 'alertTriangle' : 'calendarClock', '', 2.2) +
        '<span>' +
        esc(text) +
        '</span></span>'
      );
    }
    const kickTitle = member.kickReason ? 'Rauswurf: ' + member.kickReason : 'Rauswurf vorgemerkt';
    if (iconOnly) {
      return (
        '<span class="status-pill st-rauswurf' +
        iconCls +
        '" title="' +
        esc(kickTitle) +
        '" aria-label="' +
        esc(kickTitle) +
        '">' +
        GB.icon('shieldAlert', '', 2.3) +
        '</span>'
      );
    }
    return (
      '<span class="status-pill st-rauswurf" title="' +
      esc(kickTitle) +
      '">' +
      GB.icon('shieldAlert', '', 2.2) +
      '<span>Rauswurf</span></span>'
    );
  };

  GB.renderBadgeChips = function (badges, iconsOnly) {
    if (!Array.isArray(badges) || badges.length === 0) return '';
    return badges
      .map(function (bKey) {
        const b = GB.BADGE_META[bKey];
        if (!b) return '';
        if (iconsOnly) {
          return (
            '<span class="badge-chip tone-' +
            b.tone +
            '" title="' +
            esc(b.label) +
            '">' +
            GB.icon(b.icon, '', 2.1) +
            '</span>'
          );
        }
        return (
          '<span class="badge-chip tone-' +
          b.tone +
          '">' +
          GB.icon(b.icon, '', 2.1) +
          '<span>' +
          esc(b.label) +
          '</span></span>'
        );
      })
      .join('');
  };

  /* ========================================================================
     HEADER & NAVIGATION
     ======================================================================== */
  GB.renderHeader = function (state, counts) {
    const s = state.data.settings;
    const tab = state.activeTab;

    const navItems = [
      { id: 'mitglieder', label: 'Mitglieder', icon: 'users', badge: counts.all },
      { id: 'schnellliste', label: 'Auf einen Blick', icon: 'layoutList', badge: null },
      { id: 'clan', label: 'Clan & Chat', icon: 'messageSquare', badge: null },
      { id: 'einstellungen', label: 'Backup & Setup', icon: 'settings', badge: null },
    ];

    const desktopNavHtml = navItems
      .map(function (item) {
        return (
          '<button type="button" class="desktop-nav-btn' +
          (tab === item.id ? ' active' : '') +
          '" data-action="switch-tab" data-tab="' +
          item.id +
          '">' +
          GB.icon(item.icon, '', 2.1) +
          '<span>' +
          item.label +
          '</span>' +
          (item.badge !== null ? '<span class="nav-badge">' + item.badge + '</span>' : '') +
          '</button>'
        );
      })
      .join('');

    return (
      '<header class="top-header">' +
      '<div class="container header-inner">' +
      '<div class="brand-group">' +
      '<div class="crest-frame">' +
      '<img src="assets/images/guild_emblem.jpg" alt="Gildenwappen" onerror="this.style.display=\'none\';this.nextElementSibling.style.display=\'inline-flex\'" />' +
      '<span style="display:none;color:#e6ba58;font-size:22px">' +
      GB.icon('backpack') +
      '</span>' +
      '</div>' +
      '<div class="brand-text">' +
      '<div class="brand-title-row">' +
      '<h1 class="brand-name truncate">' +
      esc(s.guildName) +
      '</h1>' +
      (s.guildTag ? '<span class="clan-tag-pill">[' + esc(s.guildTag) + ']</span>' : '') +
      '</div>' +
      (s.guildMotto
        ? '<p class="brand-sub truncate">' + esc(s.guildMotto) + '</p>'
        : '<p class="brand-sub truncate">Backpack Brawl · Gildenbuch</p>') +
      '</div>' +
      '</div>' +
      '<nav class="desktop-nav" aria-label="Hauptnavigation">' +
      desktopNavHtml +
      '</nav>' +
      '<div class="header-actions">' +
      '<button type="button" class="btn btn-leather btn-icon-sm" data-action="lock-app" title="Gildenbuch sperren" aria-label="Gildenbuch sperren">' +
      GB.icon('lock', '', 2.1) +
      '</button>' +
      '<button type="button" class="btn btn-leather btn-sm hide-xs" data-action="open-bulk-add" title="Mehrere Mitglieder auf einmal anlegen">' +
      GB.icon('userPlus', '', 2.2) +
      '<span>Mehrere</span>' +
      '</button>' +
      '<button type="button" class="btn btn-brass" data-action="open-create">' +
      GB.icon('plus', '', 2.6) +
      '<span>Mitglied</span>' +
      '</button>' +
      '</div>' +
      '</div>' +
      '</header>'
    );
  };

  GB.renderMobileBottomNav = function (state) {
    const tab = state.activeTab;
    const navItems = [
      { id: 'mitglieder', label: 'Mitglieder', icon: 'users' },
      { id: 'schnellliste', label: 'Auf einen Blick', icon: 'layoutList' },
      { id: 'clan', label: 'Clan & Chat', icon: 'messageSquare' },
      { id: 'einstellungen', label: 'Setup', icon: 'settings' },
    ];

    return (
      '<nav class="mobile-bottom-nav leather-panel" aria-label="Mobile Navigation">' +
      '<div class="mobile-nav-grid">' +
      navItems
        .map(function (item) {
          return (
            '<button type="button" class="mobile-nav-btn' +
            (tab === item.id ? ' active' : '') +
            '" data-action="switch-tab" data-tab="' +
            item.id +
            '">' +
            GB.icon(item.icon, '', 2.1) +
            '<span class="truncate">' +
            item.label +
            '</span>' +
            '</button>'
          );
        })
        .join('') +
      '</div>' +
      '</nav>'
    );
  };

  /* ========================================================================
     HERO STATUS BANNER
     ======================================================================== */
  GB.renderHeroBanner = function (state, counts) {
    const s = state.data.settings;
    const fillPct = Math.min(100, Math.round((counts.all / Math.max(1, s.maxCapacity)) * 100));
    const freeSlots = Math.max(0, s.maxCapacity - counts.all);
    const chestGoal = Math.max(0, Number(s.guildChestGoal) || 0);
    const chestPct = chestGoal > 0 ? Math.min(100, Math.round((counts.totalPoints / chestGoal) * 100)) : 0;
    const onListTab = state.activeTab === 'mitglieder' || state.activeTab === 'schnellliste';
    const af = onListTab ? state.filter : '';
    const weekInfo = GB.getWeekRangeInfo(s.weekStartedAt, s.weekEndedAt);

    return (
      '<section class="hero-banner" aria-label="Gilden-Statusübersicht">' +
      '<img class="hero-bg-img" src="assets/images/tavern_wood_banner.jpg" alt="" aria-hidden="true" onerror="this.style.display=\'none\'" />' +
      '<div class="hero-overlay"></div>' +
      '<div class="hero-content">' +
      '<div class="hero-top-row">' +
      '<div class="hero-meta-pills">' +
      (s.guildLevel
        ? '<span class="meta-chip">' + GB.icon('award') + '<span>' + esc(s.guildLevel) + '</span></span>'
        : '') +
      (s.guildRegion
        ? '<span class="meta-chip">' + GB.icon('flag') + '<span>' + esc(s.guildRegion) + '</span></span>'
        : '') +
      '<span class="meta-chip"' +
      (weekInfo.isEnded
        ? ' style="border-color:rgba(238,104,98,0.65);color:#ffd2cf"'
        : weekInfo.endsToday
          ? ' style="border-color:rgba(244,194,94,0.75);color:#ffe7b0"'
          : '') +
      ' title="' +
      esc(weekInfo.fullLabel) +
      '">' +
      GB.icon('calendarClock') +
      '<span>' +
      esc(weekInfo.shortLabel) +
      '</span></span>' +
      '</div>' +
      (chestGoal > 0
        ? '<div class="chest-goal-wrap">' +
          '<div class="chest-goal-head">' +
          '<span>' +
          GB.icon('chest') +
          ' Gilden-Truhenziel</span>' +
          '<span class="mono gold-num">' +
          counts.totalPoints +
          ' / ' +
          chestGoal +
          ' Pkt. (' +
          chestPct +
          '%)</span>' +
          '</div>' +
          '<div class="progress-track"><div class="progress-fill' +
          (chestPct >= 100 ? ' green' : '') +
          '" style="width:' +
          chestPct +
          '%"></div></div>' +
          '</div>'
        : '') +
      '</div>' +
      '<div class="kpi-grid">' +
      // KPI 1: Plätze
      '<button type="button" class="kpi-tile' +
      (af === 'alle' ? ' is-active' : '') +
      '" data-action="kpi-filter" data-filter="alle">' +
      '<div class="kpi-head"><span>Plätze</span><span style="color:#e6ba58">' +
      GB.icon('users') +
      '</span></div>' +
      '<div class="kpi-value">' +
      counts.all +
      '<small>/' +
      s.maxCapacity +
      '</small></div>' +
      '<div class="progress-track" style="height:5px"><div class="progress-fill" style="width:' +
      fillPct +
      '%"></div></div>' +
      '<div class="kpi-sub truncate">' +
      (freeSlots > 0 ? freeSlots + ' Plätze frei' : 'Voll besetzt') +
      '</div>' +
      '</button>' +
      // KPI 2: Heute aktiv
      '<button type="button" class="kpi-tile kpi-green' +
      (af === 'aktiv' ? ' is-active' : '') +
      '" data-action="kpi-filter" data-filter="' +
      (af === 'aktiv' ? 'alle' : 'aktiv') +
      '">' +
      '<div class="kpi-head"><span>Heute aktiv</span><span style="color:#69cf65">' +
      GB.icon('checkCircle') +
      '</span></div>' +
      '<div class="kpi-value">' +
      counts.activeToday +
      '<small>/' +
      counts.all +
      '</small></div>' +
      '<div class="kpi-sub truncate">Ziel erreicht: ' +
      counts.goalMet +
      '</div>' +
      '</button>' +
      // KPI 3: Abgemeldet
      '<button type="button" class="kpi-tile kpi-blue' +
      (af === 'abgemeldet' ? ' is-active' : '') +
      '" data-action="kpi-filter" data-filter="' +
      (af === 'abgemeldet' ? 'alle' : 'abgemeldet') +
      '">' +
      '<div class="kpi-head"><span>Abgemeldet</span><span style="color:#6eb0f5">' +
      GB.icon('calendarClock') +
      '</span></div>' +
      '<div class="kpi-value">' +
      counts.absent +
      '</div>' +
      '<div class="kpi-sub truncate' +
      (counts.expiredLeaves > 0 ? ' alert-text' : '') +
      '">' +
      (counts.expiredLeaves > 0 ? counts.expiredLeaves + ' abgelaufen!' : 'Urlaub / Pause') +
      '</div>' +
      '</button>' +
      // KPI 4: Rauswurf
      '<button type="button" class="kpi-tile' +
      (counts.kick > 0 ? ' kpi-red' : '') +
      (af === 'rauswurf' ? ' is-active' : '') +
      '" data-action="kpi-filter" data-filter="' +
      (af === 'rauswurf' ? 'alle' : 'rauswurf') +
      '">' +
      '<div class="kpi-head"><span>Rauswurf</span><span style="color:#ee6862">' +
      GB.icon('shieldAlert') +
      '</span></div>' +
      '<div class="kpi-value">' +
      counts.kick +
      '</div>' +
      '<div class="kpi-sub truncate">' +
      (counts.kick > 0 ? 'Vorgemerkt' : 'Niemand') +
      '</div>' +
      '</button>' +
      // KPI 5: Verwarnt / Inaktiv
      '<button type="button" class="kpi-tile kpi-amber' +
      (af === 'verwarnt' ? ' is-active' : '') +
      '" data-action="kpi-filter" data-filter="' +
      (af === 'verwarnt' ? 'alle' : 'verwarnt') +
      '">' +
      '<div class="kpi-head"><span>Verwarnt</span><span style="color:#f0b53e">' +
      GB.icon('alertTriangle') +
      '</span></div>' +
      '<div class="kpi-value">' +
      counts.warned +
      '</div>' +
      '<div class="kpi-sub truncate' +
      (counts.inactive > 0 ? ' alert-text' : '') +
      '">' +
      (counts.inactive > 0 ? counts.inactive + ' inaktiv ≥' + (s.inactivityWarningDays || 5) + 'T' : counts.trial + ' in Probezeit') +
      '</div>' +
      '</button>' +
      '</div>' +
      '</div>' +
      '</section>'
    );
  };

  GB.renderBanners = function (state) {
    let html = '';
    const s = state.data.settings;

    if (s.announcement && s.announcement.trim() && !state.announcementDismissed) {
      html +=
        '<div class="notice-banner">' +
        '<div class="notice-banner-left">' +
        GB.icon('pin') +
        '<span><strong>Pinnwand:</strong> ' +
        esc(s.announcement.trim()) +
        '</span>' +
        '</div>' +
        '<button type="button" class="btn btn-leather btn-icon-sm" data-action="dismiss-announcement" title="Ausblenden">' +
        GB.icon('x') +
        '</button>' +
        '</div>';
    }

    if (state.data.isSampleData && (state.activeTab === 'mitglieder' || state.activeTab === 'schnellliste')) {
      html +=
        '<div class="notice-banner sample-banner">' +
        '<div class="notice-banner-left">' +
        GB.icon('sparkles') +
        '<span><strong>Beispieldaten aktiv:</strong> ' +
        state.data.members.length +
        ' Demo-Mitglieder zum Ausprobieren geladen.</span>' +
        '</div>' +
        '<button type="button" class="btn btn-leather btn-sm" data-action="clear-sample" style="color:#f7c6ba">' +
        GB.icon('trash') +
        '<span>Beispieldaten löschen</span>' +
        '</button>' +
        '</div>';
    }

    return html;
  };

  /* ========================================================================
     SHARED TOOLBAR (SEARCH + SORT + FILTER CHIPS)
     ======================================================================== */
  GB.renderRosterToolbar = function (state, counts) {
    const threshold = state.data.settings.inactivityWarningDays || 5;
    const chips = [
      { id: 'alle', label: 'Alle', count: counts.all },
      { id: 'aktiv', label: 'Aktiv', count: counts.active },
      { id: 'probezeit', label: 'Probezeit', count: counts.trial },
      { id: 'abgemeldet', label: 'Abgemeldet', count: counts.absent },
      { id: 'rauswurf', label: 'Rauswurf', count: counts.kick },
      { id: 'verwarnt', label: 'Verwarnt', count: counts.warned },
      { id: 'inaktiv', label: 'Inaktiv ≥' + threshold + 'T', count: counts.inactive },
      { id: 'nullpunkte', label: '0 Punkte', count: counts.zeroPoints },
      { id: 'ziel', label: 'Ziel erreicht', count: counts.goalMet },
      { id: 'ziel_nicht', label: 'Ziel nicht erreicht', count: counts.goalNotMet },
    ];

    return (
      '<div class="toolbar-row">' +
      '<div class="search-box">' +
      '<span class="search-icon">' +
      GB.icon('search') +
      '</span>' +
      '<input id="roster-search-input" type="search" class="dark-input" value="' +
      esc(state.searchQuery) +
      '" placeholder="Mitglied, Held, Rolle, Discord oder Notiz suchen..." aria-label="Mitglieder durchsuchen" />' +
      (state.searchQuery
        ? '<button type="button" class="search-clear-btn" data-action="clear-search" aria-label="Suche leeren">' +
          GB.icon('x') +
          '</button>'
        : '') +
      '</div>' +
      '<div class="sort-controls">' +
      '<div class="sort-box' +
      (state.sortLocked ? ' is-locked' : '') +
      '">' +
      '<span class="sort-icon">' +
      GB.icon('arrowUpDown') +
      '</span>' +
      '<select id="roster-sort-select" class="dark-select" aria-label="Mitglieder sortieren">' +
      '<option value="rolle"' + (state.sortBy === 'rolle' ? ' selected' : '') + '>Sortieren: Rolle</option>' +
      '<option value="name"' + (state.sortBy === 'name' ? ' selected' : '') + '>Sortieren: Name (A–Z)</option>' +
      '<option value="punkte_desc"' + (state.sortBy === 'punkte_desc' ? ' selected' : '') + '>Truhenpunkte (hoch → tief)</option>' +
      '<option value="punkte_asc"' + (state.sortBy === 'punkte_asc' ? ' selected' : '') + '>Truhenpunkte (tief → hoch)</option>' +
      '<option value="gesamt_desc"' + (state.sortBy === 'gesamt_desc' ? ' selected' : '') + '>Gesamtpunkte (hoch → tief)</option>' +
      '<option value="status"' + (state.sortBy === 'status' ? ' selected' : '') + '>Sortieren: Status</option>' +
      '<option value="verwarnungen"' + (state.sortBy === 'verwarnungen' ? ' selected' : '') + '>Sortieren: Verwarnungen</option>' +
      '<option value="aktivitaet"' + (state.sortBy === 'aktivitaet' ? ' selected' : '') + '>Zuletzt aktiv (älteste)</option>' +
      '</select>' +
      '</div>' +
      '<button type="button" class="sort-lock-btn' +
      (state.sortLocked ? ' is-locked' : '') +
      '" data-action="toggle-sort-lock" aria-pressed="' +
      (state.sortLocked ? 'true' : 'false') +
      '" title="' +
      (state.sortLocked
        ? 'Reihenfolge ist festgesetzt – klicken zum Lösen'
        : 'Aktuelle Reihenfolge festsetzen (kein Umspringen beim Punkte ändern)') +
      '" aria-label="' +
      (state.sortLocked ? 'Reihenfolge lösen' : 'Reihenfolge festsetzen') +
      '">' +
      GB.icon(state.sortLocked ? 'lock' : 'unlock', '', 2.2) +
      '</button>' +
      '</div>' +
      '</div>' +
      '<div class="filter-bar" role="group" aria-label="Schnellfilter">' +
      chips
        .map(function (c) {
          return (
            '<button type="button" class="filter-chip' +
            (state.filter === c.id ? ' active' : '') +
            '" data-action="set-filter" data-filter="' +
            c.id +
            '">' +
            '<span>' +
            esc(c.label) +
            '</span>' +
            '<span class="chip-count">' +
            c.count +
            '</span>' +
            '</button>'
          );
        })
        .join('') +
      '</div>'
    );
  };

  /* ========================================================================
     TAB 1: DETAILED MEMBER CARDS
     ======================================================================== */
  GB.renderMemberCard = function (member, settings, isEditingPoints) {
    const roleMeta = GB.ROLE_META[member.role] || GB.ROLE_META.mitglied;
    const heroMeta = GB.HERO_META[member.hero] || GB.HERO_META.flex;
    const leaveInfo = member.status === 'abgemeldet' ? GB.getLeaveStatusInfo(member.leaveUntil) : null;
    const threshold = settings.inactivityWarningDays || 5;
    const activeInfo = GB.getRelativeActiveInfo(member.lastActiveAt, null, threshold);
    const goal = settings.weeklyPointGoal || 0;
    const goalReached = goal > 0 && member.weeklyPoints >= goal;
    const goalPct = goal > 0 ? Math.min(100, Math.round((member.weeklyPoints / goal) * 100)) : 0;
    const step = settings.pointStep || 10;

    let borderClass = '';
    if (member.status === 'rauswurf') borderClass = ' border-kick';
    else if (leaveInfo && leaveInfo.isExpired) borderClass = ' border-expired';
    else if (member.status === 'abgemeldet') borderClass = ' border-leave';
    else if (member.status === 'probezeit') borderClass = ' border-trial';

    return (
      '<article class="parchment-card member-card' +
      borderClass +
      '">' +
      '<div class="member-card-body">' +
      '<div class="member-card-top">' +
      '<button type="button" class="member-identity-btn" data-action="open-edit" data-id="' +
      esc(member.id) +
      '">' +
      GB.renderRoleEmblem(member.role, 'md') +
      '<div style="min-width:0;flex:1">' +
      '<div class="member-name-row">' +
      '<h3 class="member-name truncate">' +
      esc(member.name) +
      '</h3>' +
      GB.renderHeroBadge(member.hero, 'sm') +
      '</div>' +
      '<div class="member-meta-line">' +
      '<span class="role-text ' +
      roleMeta.classKey +
      '" style="font-weight:700">' +
      esc(roleMeta.label) +
      '</span>' +
      '<span>·</span>' +
      '<span>' +
      esc(heroMeta.label.split(' ')[0]) +
      '</span>' +
      '<span>·</span>' +
      '<span class="mono">seit ' +
      GB.formatDateShort(member.joinedAt) +
      '</span>' +
      '<span>·</span>' +
      GB.renderWarningCards(member.warnings) +
      '</div>' +
      (member.discordName || (member.badges && member.badges.length > 0) || member.trophies > 0
        ? '<div class="member-badges-row">' +
          (member.trophies > 0
            ? '<span class="badge-chip tone-gold">' + GB.icon('trophy') + '<span>' + member.trophies + '</span></span>'
            : '') +
          (member.discordName
            ? '<span class="badge-chip tone-blue">' + GB.icon('discord') + '<span>' + esc(member.discordName) + '</span></span>'
            : '') +
          GB.renderBadgeChips(member.badges, false) +
          '</div>'
        : '') +
      '</div>' +
      '</button>' +
      '<div class="member-right-actions">' +
      GB.renderStatusPill(member, leaveInfo, false) +
      '<button type="button" class="btn btn-parchment btn-icon" data-action="open-edit" data-id="' +
      esc(member.id) +
      '" aria-label="' +
      esc(member.name) +
      ' bearbeiten" title="Bearbeiten">' +
      GB.icon('pencil') +
      '</button>' +
      '</div>' +
      '</div>' +
      // Leave Banner
      (member.status === 'abgemeldet' && leaveInfo
        ? '<div class="card-banner ' +
          (leaveInfo.isExpired ? 'banner-expired' : 'banner-leave') +
          '">' +
          '<div style="display:flex;align-items:flex-start;gap:8px;min-width:0">' +
          GB.icon(leaveInfo.isExpired ? 'alertTriangle' : 'calendarClock') +
          '<div style="min-width:0"><div>' +
          esc(leaveInfo.summaryText) +
          '</div>' +
          (member.leaveReason
            ? '<div style="font-size:11px;opacity:0.85;margin-top:2px">Grund: ' + esc(member.leaveReason) + '</div>'
            : '') +
          '</div></div>' +
          (leaveInfo.isExpired
            ? '<button type="button" class="btn btn-parchment btn-sm" data-action="end-leave" data-id="' +
              esc(member.id) +
              '">' +
              GB.icon('rotateCcw') +
              '<span>Aktiv</span></button>'
            : '') +
          '</div>'
        : '') +
      // Kick Banner
      (member.status === 'rauswurf'
        ? '<div class="card-banner banner-kick">' +
          '<div style="display:flex;align-items:center;gap:8px;min-width:0">' +
          GB.icon('shieldAlert') +
          '<span class="truncate">Vorgemerkt: ' +
          esc(member.kickReason || 'Kein Grund eingetragen') +
          '</span>' +
          '</div></div>'
        : '') +
      // Note Preview
      (member.note && member.note.trim()
        ? '<button type="button" class="card-note-box" data-action="open-edit" data-id="' +
          esc(member.id) +
          '">' +
          '<span style="color:#866847;margin-top:2px">' +
          GB.icon('fileText') +
          '</span>' +
          '<span class="card-note-text">' +
          esc(member.note) +
          '</span></button>'
        : '') +
      '</div>' +
      // Footer
      '<div class="member-card-footer">' +
      '<div class="points-stepper">' +
      '<button type="button" class="btn btn-parchment btn-icon" data-action="adj-points" data-id="' +
      esc(member.id) +
      '" data-delta="' +
      -step +
      '"' +
      (member.weeklyPoints <= 0 ? ' disabled' : '') +
      ' aria-label="Punkte verringern">' +
      GB.icon('minus') +
      '</button>' +
      (isEditingPoints
        ? '<div class="points-display is-editing' +
          (goalReached ? ' goal-met' : '') +
          '">' +
          '<span class="points-display-top">' +
          '<span style="color:' +
          (goalReached ? '#c28612' : '#8d714d') +
          '">' +
          GB.icon('trophy') +
          '</span>' +
          '<input id="inline-points-input" type="number" inputmode="numeric" min="0" step="1" class="inline-points-input mono" data-id="' +
          esc(member.id) +
          '" value="' +
          member.weeklyPoints +
          '" aria-label="Wochenpunkte für ' +
          esc(member.name) +
          '" />' +
          '</span>' +
          '</div>'
        : '<button type="button" class="points-display' +
          (goalReached ? ' goal-met' : '') +
          '" data-action="edit-points-inline" data-id="' +
          esc(member.id) +
          '" title="Wochenpunkte direkt eingeben (Gesamt: ' +
          (member.totalPoints || 0) +
          ' Pkt.)" aria-label="Wochenpunkte von ' +
          esc(member.name) +
          ' ändern (' +
          member.weeklyPoints +
          ')">' +
          '<span class="points-display-top">' +
          '<span style="color:' +
          (goalReached ? '#c28612' : '#8d714d') +
          '">' +
          GB.icon('trophy') +
          '</span>' +
          '<span>' +
          member.weeklyPoints +
          (goal > 0 ? '<small style="font-weight:500;opacity:0.75">/' + goal + '</small>' : '') +
          '</span>' +
          '</span>' +
          (goal > 0
            ? '<div class="points-mini-bar' +
              (goalReached ? ' goal-met' : '') +
              '"><span style="width:' +
              goalPct +
              '%"></span></div>'
            : '<span style="font-size:10px;opacity:0.75;margin-top:2px">Truhenpkt.</span>') +
          '</button>') +
      '<button type="button" class="btn btn-parchment btn-icon" data-action="adj-points" data-id="' +
      esc(member.id) +
      '" data-delta="' +
      step +
      '" aria-label="Punkte erhöhen">' +
      GB.icon('plus') +
      '</button>' +
      '</div>' +
      '<div class="active-action-group">' +
      (!activeInfo.isToday
        ? '<span class="recency-label' +
          (activeInfo.level === 'danger' ? ' is-overdue' : '') +
          '"><span class="activity-dot lvl-' +
          activeInfo.level +
          '"></span><span>' +
          esc(activeInfo.label) +
          '</span></span>'
        : '') +
      '<button type="button" class="btn ' +
      (activeInfo.isToday ? 'btn-ok' : 'btn-leather') +
      '" data-action="mark-active" data-id="' +
      esc(member.id) +
      '" aria-pressed="' +
      (activeInfo.isToday ? 'true' : 'false') +
      '" title="' +
      (activeInfo.isToday ? 'Heute aktiv wieder deaktivieren' : 'Als heute aktiv markieren') +
      '">' +
      GB.icon('check', '', 2.5) +
      '<span>Heute aktiv</span>' +
      '</button>' +
      '</div>' +
      '</div>' +
      '</article>'
    );
  };

  GB.renderEmptyMembers = function (state) {
    const isTotallyEmpty = state.data.members.length === 0;
    return (
      '<div class="parchment-card empty-state">' +
      '<div class="empty-icon">' +
      GB.icon('users') +
      '</div>' +
      '<h3>' +
      (isTotallyEmpty ? 'Noch keine Gildenmitglieder eingetragen' : 'Keine Mitglieder für diesen Filter') +
      '</h3>' +
      '<p>' +
      (isTotallyEmpty
        ? 'Füge dein erstes Mitglied hinzu, importiere mehrere Namen auf einmal oder spiele ein JSON-Backup ein.'
        : 'Passe den Suchbegriff, die Rollenauswahl oder den aktiven Filter an.') +
      '</p>' +
      '<div style="display:flex;flex-wrap:wrap;justify-content:center;gap:10px">' +
      (isTotallyEmpty
        ? '<button type="button" class="btn btn-brass" data-action="open-create">' +
          GB.icon('userPlus') +
          '<span>Erstes Mitglied hinzufügen</span></button>' +
          '<button type="button" class="btn btn-leather" data-action="open-bulk-add">' +
          GB.icon('users') +
          '<span>Mehrere auf einmal</span></button>'
        : '<button type="button" class="btn btn-leather" data-action="reset-filters">' +
          GB.icon('rotateCcw') +
          '<span>Filter zurücksetzen</span></button>') +
      '</div>' +
      '</div>'
    );
  };

  GB.renderMembersTab = function (state, counts, filteredMembers) {
    return (
      '<section class="stack-16" aria-label="Mitgliederliste">' +
      GB.renderRosterToolbar(state, counts) +
      (filteredMembers.length > 0
        ? '<div class="member-grid">' +
          filteredMembers
            .map(function (m) {
              return GB.renderMemberCard(m, state.data.settings, state.editingPointsId === m.id);
            })
            .join('') +
          '</div>'
        : GB.renderEmptyMembers(state)) +
      '</section>'
    );
  };

  /* ========================================================================
     TAB 2: EXTRA KOMPAKT-ÜBERSICHT ("AUF EINEN BLICK" — 1- BIS 2-ZEILER)
     ======================================================================== */
  GB.renderQuickOverviewTab = function (state, counts, filteredMembers) {
    const s = state.data.settings;
    const threshold = s.inactivityWarningDays || 5;
    const goal = s.weeklyPointGoal || 0;
    const step = s.pointStep || 10;
    const twoLines = state.compactDensity === '2line';

    // Role count distribution
    const roleCounts = {};
    GB.ROLE_OPTIONS.forEach(function (r) {
      roleCounts[r] = 0;
    });
    state.data.members.forEach(function (m) {
      if (roleCounts[m.role] !== undefined) roleCounts[m.role]++;
    });

    // Apply optional role sub-filter
    const roleFiltered =
      state.roleFilter && state.roleFilter !== 'alle'
        ? filteredMembers.filter(function (m) {
            return m.role === state.roleFilter;
          })
        : filteredMembers;

    const roleLegendHtml =
      '<div class="role-legend-strip" role="group" aria-label="Nach Rolle filtern">' +
      '<button type="button" class="role-pill-btn' +
      (state.roleFilter === 'alle' ? ' active' : '') +
      '" data-action="set-role-filter" data-role="alle">' +
      GB.icon('users') +
      '<span>Alle Rollen</span><span class="mono" style="opacity:0.8">' +
      state.data.members.length +
      '</span></button>' +
      GB.ROLE_OPTIONS.map(function (rKey) {
        const meta = GB.ROLE_META[rKey];
        return (
          '<button type="button" class="role-pill-btn' +
          (state.roleFilter === rKey ? ' active' : '') +
          '" data-action="set-role-filter" data-role="' +
          rKey +
          '">' +
          GB.renderRoleEmblem(rKey, 'xs') +
          '<span>' +
          esc(meta.shortLabel) +
          '</span>' +
          '<span class="mono" style="opacity:0.8">' +
          roleCounts[rKey] +
          '</span>' +
          '</button>'
        );
      }).join('') +
      '</div>';

    const rowsHtml = roleFiltered
      .map(function (m) {
        const roleMeta = GB.ROLE_META[m.role] || GB.ROLE_META.mitglied;
        const heroMeta = GB.HERO_META[m.hero] || GB.HERO_META.flex;
        const leaveInfo = m.status === 'abgemeldet' ? GB.getLeaveStatusInfo(m.leaveUntil) : null;
        const activeInfo = GB.getRelativeActiveInfo(m.lastActiveAt, null, threshold);
        const goalReached = goal > 0 && m.weeklyPoints >= goal;

        const accentClass = ' accent-' + roleMeta.classKey.replace('role-', '');
        let stateClass = '';
        if (m.status === 'rauswurf') stateClass = ' row-kick';
        else if (leaveInfo && leaveInfo.isExpired) stateClass = ' row-expired';

        // Second line detail text
        let detailSnippet = '';
        if (m.status === 'rauswurf' && m.kickReason) {
          detailSnippet =
            '<span style="color:#8f1815;font-weight:700">' +
            GB.icon('shieldAlert') +
            ' ' +
            esc(m.kickReason) +
            '</span>';
        } else if (m.status === 'abgemeldet' && leaveInfo) {
          detailSnippet =
            '<span style="color:' +
            (leaveInfo.isExpired ? '#7d4402' : '#16457a') +
            ';font-weight:600">' +
            GB.icon('calendarClock') +
            ' ' +
            esc(leaveInfo.summaryText) +
            (m.leaveReason ? ' (' + esc(m.leaveReason) + ')' : '') +
            '</span>';
        } else if (m.note && m.note.trim()) {
          detailSnippet =
            '<span class="compact-note-inline truncate">' +
            GB.icon('fileText') +
            ' ' +
            esc(m.note.trim()) +
            '</span>';
        }

        return (
          '<div class="compact-row' +
          accentClass +
          stateClass +
          '">' +
          // LINE 1
          '<div class="compact-line-1">' +
          '<div class="compact-left">' +
          GB.renderRoleEmblem(m.role, 'xs') +
          GB.renderHeroBadge(m.hero, 'sm') +
          '<button type="button" class="compact-name-btn truncate" data-action="open-edit" data-id="' +
          esc(m.id) +
          '">' +
          '<span class="truncate">' +
          esc(m.name) +
          '</span>' +
          '</button>' +
          (m.badges && m.badges.length > 0 ? GB.renderBadgeChips(m.badges, true) : '') +
          '</div>' +
          '<div class="compact-right">' +
          GB.renderStatusPill(m, leaveInfo, true) +
          '<span class="compact-activity-pill' +
          (activeInfo.level === 'danger' ? ' lvl-danger' : '') +
          '" title="Zuletzt aktiv: ' +
          esc(activeInfo.label) +
          '">' +
          '<span class="activity-dot lvl-' +
          activeInfo.level +
          '"></span>' +
          '<span>' +
          esc(activeInfo.shortLabel) +
          '</span>' +
          '</span>' +
          GB.renderWarningCards(m.warnings) +
          (state.editingPointsId === m.id
            ? '<div class="compact-points-pill is-editing' +
              (goalReached ? ' goal-met' : '') +
              '">' +
              '<span style="color:' +
              (goalReached ? '#c28612' : '#8c6f4b') +
              '">' +
              GB.icon('trophy') +
              '</span>' +
              '<input id="inline-points-input" type="number" inputmode="numeric" min="0" step="1" class="inline-points-input compact mono" data-id="' +
              esc(m.id) +
              '" value="' +
              m.weeklyPoints +
              '" aria-label="Wochenpunkte für ' +
              esc(m.name) +
              '" />' +
              '</div>'
            : '<button type="button" class="compact-points-pill' +
              (goalReached ? ' goal-met' : '') +
              '" data-action="edit-points-inline" data-id="' +
              esc(m.id) +
              '" title="Wochenpunkte direkt eingeben (Gesamt: ' +
              (m.totalPoints || 0) +
              ' Pkt.)" aria-label="Wochenpunkte von ' +
              esc(m.name) +
              ' ändern (' +
              m.weeklyPoints +
              ')">' +
              '<span style="color:' +
              (goalReached ? '#c28612' : '#8c6f4b') +
              '">' +
              GB.icon('trophy') +
              '</span>' +
              '<span>' +
              m.weeklyPoints +
              (goal > 0 ? '/' + goal : '') +
              '</span>' +
              '</button>') +
          '<div class="compact-quick-btns">' +
          '<button type="button" class="btn btn-parchment btn-icon-sm" data-action="adj-points" data-id="' +
          esc(m.id) +
          '" data-delta="' +
          step +
          '" title="+' +
          step +
          ' Truhenpunkte">' +
          GB.icon('plus', '', 2.4) +
          '</button>' +
          '<button type="button" class="btn ' +
          (activeInfo.isToday ? 'btn-ok' : 'btn-leather') +
          ' btn-icon-sm" data-action="mark-active" data-id="' +
          esc(m.id) +
          '" aria-pressed="' +
          (activeInfo.isToday ? 'true' : 'false') +
          '" aria-label="' +
          (activeInfo.isToday ? 'Heute aktiv wieder deaktivieren' : 'Als heute aktiv markieren') +
          '" title="' +
          (activeInfo.isToday ? 'Heute aktiv wieder deaktivieren' : 'Als heute aktiv markieren') +
          '">' +
          GB.icon('check', '', 2.5) +
          '</button>' +
          '<button type="button" class="btn btn-parchment btn-icon-sm" data-action="open-edit" data-id="' +
          esc(m.id) +
          '" title="Bearbeiten">' +
          GB.icon('pencil') +
          '</button>' +
          '</div>' +
          '</div>' +
          '</div>' +
          // LINE 2 (optional in 2-Zeiler mode)
          (twoLines
            ? '<div class="compact-line-2">' +
              '<div class="compact-line-2-meta">' +
              '<span class="role-text ' +
              roleMeta.classKey +
              '" style="font-weight:700">' +
              esc(roleMeta.label) +
              '</span>' +
              '<span>·</span>' +
              '<span>' +
              esc(heroMeta.label) +
              '</span>' +
              '<span>·</span>' +
              '<span class="mono">seit ' +
              GB.formatDateShort(m.joinedAt) +
              '</span>' +
              '<span>·</span>' +
              '<span class="mono">Gesamt: ' +
              (m.totalPoints || 0) +
              ' Pkt.</span>' +
              (m.discordName ? '<span>·</span><span>' + GB.icon('discord') + ' ' + esc(m.discordName) + '</span>' : '') +
              '</div>' +
              (detailSnippet ? '<div style="min-width:0;max-width:100%">' + detailSnippet + '</div>' : '') +
              '</div>'
            : '') +
          '</div>'
        );
      })
      .join('');

    return (
      '<section class="stack-16" aria-label="Kompakte Mitglieder-Übersicht auf einen Blick">' +
      '<div class="quick-overview-header">' +
      '<div class="quick-overview-title">' +
      '<span class="role-emblem size-sm role-meister">' +
      GB.icon('eye') +
      '</span>' +
      '<div>' +
      '<h2>Mitglieder auf einen Blick</h2>' +
      '<p>Kompakte Icon-Liste (' +
      roleFiltered.length +
      ' von ' +
      state.data.members.length +
      ' angezeigt) · Rolle, Held, Status, Aktivität, Verwarnungen & Truhenpunkte</p>' +
      '</div>' +
      '</div>' +
      '<div class="quick-overview-controls">' +
      '<div class="density-toggle" role="group" aria-label="Zeilendichte">' +
      '<button type="button" class="density-btn' +
      (!twoLines ? ' active' : '') +
      '" data-action="set-density" data-density="1line">' +
      GB.icon('rows1') +
      '<span>1-Zeiler</span>' +
      '</button>' +
      '<button type="button" class="density-btn' +
      (twoLines ? ' active' : '') +
      '" data-action="set-density" data-density="2line">' +
      GB.icon('rows2') +
      '<span>2-Zeiler</span>' +
      '</button>' +
      '</div>' +
      '<button type="button" class="btn btn-leather btn-sm" data-action="mark-all-active-today" title="Alle aktiven Mitglieder heute abhaken">' +
      GB.icon('checkCircle') +
      '<span>Alle Aktiven ✓</span>' +
      '</button>' +
      '<button type="button" class="btn btn-leather btn-sm" data-action="print-page" title="Übersicht drucken">' +
      GB.icon('printer') +
      '<span>Drucken</span>' +
      '</button>' +
      '</div>' +
      '</div>' +
      roleLegendHtml +
      GB.renderRosterToolbar(state, counts) +
      (roleFiltered.length > 0
        ? '<div class="compact-roster-list">' + rowsHtml + '</div>'
        : GB.renderEmptyMembers(state)) +
      '</section>'
    );
  };

  /* ========================================================================
     TAB 3: CLAN HUB, PINNWAND, CHRONIK & CHAT-GENERATOR
     ======================================================================== */
  GB.renderClanTab = function (state, counts) {
    const members = state.data.members;
    const settings = state.data.settings;
    const tpl = state.chatTemplate;
    const fmt = state.chatFormat;

    const topContributors = members
      .slice()
      .sort(function (a, b) {
        return b.weeklyPoints - a.weeklyPoints;
      })
      .slice(0, 5);

    const zeroWithoutLeave = members.filter(function (m) {
      return m.weeklyPoints === 0 && m.status !== 'abgemeldet';
    });

    let generatedText = '';
    if (tpl === 'abmeldungen') generatedText = GB.generateLeaveListMessage(members, settings, fmt);
    else if (tpl === 'rauswurf') generatedText = GB.generateKickWarningListMessage(members, settings, fmt);
    else if (tpl === 'rekrutierung') generatedText = GB.generateRecruitmentMessage(members, settings, fmt);
    else if (tpl === 'woche') generatedText = GB.generateWeeklySummaryMessage(members, settings, fmt);
    else generatedText = GB.generateRulesAnnouncementMessage(members, settings, fmt);

    const templates = [
      { id: 'abmeldungen', label: 'Abmeldungen', icon: 'calendarClock', activeCls: 'active-blue' },
      { id: 'rauswurf', label: 'Rauswurf / Warn.', icon: 'shieldAlert', activeCls: 'active-red' },
      { id: 'rekrutierung', label: 'Rekrutierung', icon: 'megaphone', activeCls: 'active-gold' },
      { id: 'woche', label: 'Wochen-Bilanz', icon: 'trophy', activeCls: 'active-green' },
      { id: 'regeln', label: 'Regeln & Info', icon: 'scroll', activeCls: 'active-purple' },
    ];

    const history = state.data.weekHistory || [];
    const logs = state.data.activityLog || [];
    const weekInfo = GB.getWeekRangeInfo(settings.weekStartedAt, settings.weekEndedAt);

    return (
      '<div class="grid-12">' +
      // LEFT COLUMN
      '<div class="col-5 stack-16">' +
      // Weekly Chest Card
      '<section class="parchment-card section-pad">' +
      '<div class="section-header">' +
      '<div>' +
      '<h2 class="section-title">Wochen-Truhen & Aktivität</h2>' +
      '<p class="section-subtitle">' +
      esc(weekInfo.fullLabel) +
      (weekInfo.countdownText
        ? ' · <strong style="color:' +
          (weekInfo.isEnded ? '#a6221e' : weekInfo.endsToday ? '#8c5304' : '#3a220e') +
          '">' +
          esc(weekInfo.countdownText) +
          '</strong>'
        : '') +
      '</p>' +
      '</div>' +
      '<span style="font-size:24px;color:#b9821e">' +
      GB.icon('trophy') +
      '</span>' +
      '</div>' +
      '<div class="inset-box" style="margin-top:12px">' +
      '<div class="form-grid cols-2" style="gap:10px">' +
      '<div>' +
      '<label class="field-label" for="clan-week-start" style="margin-bottom:4px">Woche begonnen am</label>' +
      '<input id="clan-week-start" type="date" class="parchment-input mono" style="min-height:38px;padding:6px 10px;font-size:12.5px" value="' +
      esc(settings.weekStartedAt || '') +
      '" />' +
      '</div>' +
      '<div>' +
      '<label class="field-label" for="clan-week-end" style="margin-bottom:4px">Woche endet am</label>' +
      '<input id="clan-week-end" type="date" class="parchment-input mono" style="min-height:38px;padding:6px 10px;font-size:12.5px" value="' +
      esc(settings.weekEndedAt || '') +
      '" />' +
      '</div>' +
      '</div>' +
      '</div>' +
      '<div class="stat-boxes-2">' +
      '<div class="inset-box">' +
      '<div class="inset-box-label">Gesamt-Punkte</div>' +
      '<div class="inset-box-val">' +
      counts.totalPoints +
      '</div>' +
      '<div class="inset-box-sub">Ziel: ' +
      settings.weeklyPointGoal +
      ' Pkt./Mitglied</div>' +
      '</div>' +
      '<div class="inset-box">' +
      '<div class="inset-box-label">Heute aktiv</div>' +
      '<div class="inset-box-val" style="color:#1b4d18">' +
      counts.activeToday +
      '<small style="font-size:14px;color:#6c543e">/' +
      members.length +
      '</small></div>' +
      '<div class="inset-box-sub">Wochenziel erreicht: ' +
      counts.goalMet +
      '</div>' +
      '</div>' +
      '</div>' +
      (topContributors.length > 0
        ? '<hr class="divider" />' +
          '<div style="font-size:12px;font-weight:700;color:#4d3725">Top-Sammler dieser Woche</div>' +
          '<ul class="top-list">' +
          topContributors
            .map(function (m, idx) {
              const medalCls = idx === 0 ? 'r1' : idx === 1 ? 'r2' : idx === 2 ? 'r3' : 'rx';
              return (
                '<li class="top-list-item">' +
                '<div style="display:flex;align-items:center;gap:8px;min-width:0">' +
                '<span class="rank-medal ' +
                medalCls +
                '">' +
                (idx + 1) +
                '</span>' +
                GB.renderRoleEmblem(m.role, 'xs') +
                GB.renderHeroBadge(m.hero, 'sm') +
                '<div style="min-width:0">' +
                '<div class="truncate" style="font-size:13.5px;font-weight:700">' +
                esc(m.name) +
                '</div>' +
                '<div style="font-size:11px;color:#664e3a">Gesamt: ' +
                (m.totalPoints || 0) +
                ' Pkt.</div>' +
                '</div>' +
                '</div>' +
                '<span class="mono" style="font-size:13.5px;font-weight:700;color:#6e4907;flex-shrink:0">' +
                m.weeklyPoints +
                ' Pkt.</span>' +
                '</li>'
              );
            })
            .join('') +
          '</ul>'
        : '') +
      (zeroWithoutLeave.length > 0
        ? '<div class="card-banner banner-expired" style="margin-top:12px;display:block">' +
          '<div style="display:flex;align-items:center;gap:6px;font-weight:700">' +
          GB.icon('alertTriangle') +
          '<span>' +
          zeroWithoutLeave.length +
          ' ' +
          (zeroWithoutLeave.length === 1 ? 'Mitglied' : 'Mitglieder') +
          ' mit 0 Punkten (nicht abgemeldet)</span></div>' +
          '<div style="margin-top:4px;font-size:11.5px;opacity:0.9">' +
          esc(
            zeroWithoutLeave
              .map(function (m) {
                return m.name;
              })
              .join(', ')
          ) +
          '</div></div>'
        : '') +
      '<hr class="divider" />' +
      (!state.confirmNewWeek
        ? '<button type="button" class="btn btn-leather" style="width:100%" data-action="ask-new-week">' +
          '<span style="color:#e6ba58">' +
          GB.icon('rotateCcw') +
          '</span>' +
          '<span>Neue Woche starten & archivieren</span>' +
          '</button>'
        : '<div class="confirm-box amber">' +
          '<div>Die aktuelle Woche (' +
          counts.totalPoints +
          ' Pkt.) wird im <strong>Wochen-Archiv</strong> gespeichert, die Punkte zu den Gesamtpunkten addiert und alle Wochenpunkte auf <strong>0</strong> gesetzt.</div>' +
          '<div class="confirm-actions">' +
          '<button type="button" class="btn btn-parchment btn-sm" data-action="cancel-new-week">Abbrechen</button>' +
          '<button type="button" class="btn btn-brass btn-sm" data-action="confirm-new-week">Ja, neue Woche starten</button>' +
          '</div></div>') +
      '</section>' +
      // Clan Pinnwand & Regeln Card
      '<section class="parchment-card section-pad">' +
      '<div class="section-header">' +
      '<div>' +
      '<h2 class="section-title">Gilden-Pinnwand & Regeln</h2>' +
      '<p class="section-subtitle">Wird im Banner angezeigt und für Discord-Vorlagen genutzt.</p>' +
      '</div>' +
      '<span style="font-size:20px;color:#9b6b17">' +
      GB.icon('scroll') +
      '</span>' +
      '</div>' +
      '<form id="pinnwand-form" class="stack-16" style="margin-top:12px;gap:12px">' +
      '<div>' +
      '<label class="field-label" for="pinnwand-announcement">Aktuelle Ankündigung (oben angepinnt)</label>' +
      '<input id="pinnwand-announcement" name="announcement" type="text" class="parchment-input" value="' +
      esc(settings.announcement || '') +
      '" placeholder="z. B. Truhen-Event bis Sonntagabend!" />' +
      '</div>' +
      '<div>' +
      '<label class="field-label" for="pinnwand-rules">Gilden-Regeln</label>' +
      '<textarea id="pinnwand-rules" name="clanRules" rows="4" class="parchment-textarea" placeholder="1. Wochenziel...">' +
      esc(settings.clanRules || '') +
      '</textarea>' +
      '</div>' +
      '<button type="submit" class="btn btn-brass" style="width:100%">' +
      GB.icon('save') +
      '<span>Pinnwand & Regeln speichern</span>' +
      '</button>' +
      '</form>' +
      '</section>' +
      '</div>' +
      // RIGHT COLUMN
      '<div class="col-7 stack-16">' +
      // Message Generator
      '<section class="parchment-card section-pad" style="display:flex;flex-direction:column">' +
      '<div class="section-header" style="flex-wrap:wrap">' +
      '<div>' +
      '<h2 class="section-title">Nachrichten-Generator (Chat & Discord)</h2>' +
      '<p class="section-subtitle">Erzeugt automatisch kopierfertige Listen aus deinen aktuellen Clan-Daten.</p>' +
      '</div>' +
      '<div class="segmented-control">' +
      '<button type="button" class="seg-btn' +
      (fmt === 'discord' ? ' active' : '') +
      '" data-action="set-chat-format" data-format="discord">Discord</button>' +
      '<button type="button" class="seg-btn' +
      (fmt === 'ingame' ? ' active' : '') +
      '" data-action="set-chat-format" data-format="ingame">In-Game Chat</button>' +
      '</div>' +
      '</div>' +
      '<div class="template-tabs">' +
      templates
        .map(function (t) {
          return (
            '<button type="button" class="tpl-btn' +
            (tpl === t.id ? ' ' + t.activeCls : '') +
            '" data-action="set-chat-template" data-template="' +
            t.id +
            '">' +
            GB.icon(t.icon) +
            '<span>' +
            t.label +
            '</span>' +
            '</button>'
          );
        })
        .join('') +
      '</div>' +
      '<pre id="generated-message-box" class="message-preview">' +
      esc(generatedText) +
      '</pre>' +
      '<button type="button" class="btn btn-brass" style="width:100%;margin-top:12px" data-action="copy-generated-msg">' +
      GB.icon('copy') +
      '<span>Text für Chat / Discord kopieren</span>' +
      '</button>' +
      '</section>' +
      // Week History & Activity Chronik
      '<section class="parchment-card section-pad">' +
      '<div class="section-header">' +
      '<div>' +
      '<h2 class="section-title">Wochen-Archiv & Clan-Chronik</h2>' +
      '<p class="section-subtitle">Vergangene Truhen-Wochen und aktuelle Gilden-Ereignisse.</p>' +
      '</div>' +
      '<span style="font-size:20px;color:#9b6b17">' +
      GB.icon('history') +
      '</span>' +
      '</div>' +
      (history.length > 0
        ? '<div style="margin-top:12px;font-size:12px;font-weight:700;color:#4d3725">Abgeschlossene Wochen</div>' +
          '<ul class="top-list">' +
          history
            .slice(0, 6)
            .map(function (w) {
              return (
                '<li class="top-list-item">' +
                '<div>' +
                '<div style="font-size:12.5px;font-weight:700">' +
                GB.formatDateShort(w.weekStart) +
                ' – ' +
                GB.formatDateShort(w.weekEnd) +
                '</div>' +
                '<div style="font-size:11px;color:#664e3a">MVP: <strong>' +
                esc(w.mvpName) +
                '</strong> (' +
                w.mvpPoints +
                ' Pkt.) · Ziel: ' +
                w.goalMetCount +
                '/' +
                w.memberCount +
                '</div>' +
                '</div>' +
                '<span class="mono" style="font-size:13.5px;font-weight:700;color:#6e4907">' +
                w.totalPoints +
                ' Pkt.</span>' +
                '</li>'
              );
            })
            .join('') +
          '</ul>'
        : '') +
      '<hr class="divider" />' +
      '<div style="display:flex;align-items:center;justify-content:space-between">' +
      '<span style="font-size:12px;font-weight:700;color:#4d3725">Letzte Aktivitäten (' +
      logs.length +
      ')</span>' +
      (logs.length > 0
        ? '<button type="button" class="btn btn-parchment btn-sm" data-action="clear-log">Chronik leeren</button>'
        : '') +
      '</div>' +
      (logs.length > 0
        ? '<ul class="chronik-list">' +
          logs
            .slice(0, 20)
            .map(function (l) {
              return (
                '<li class="chronik-item">' +
                '<span>' +
                esc(l.text) +
                '</span>' +
                '<span class="chronik-time">' +
                esc(GB.formatDateTimeDe(l.at).replace(' Uhr', '')) +
                '</span>' +
                '</li>'
              );
            })
            .join('') +
          '</ul>'
        : '<p style="margin:10px 0 0;font-size:12px;color:#6d5540">Noch keine Einträge in der Chronik.</p>') +
      '</section>' +
      '</div>' +
      '</div>'
    );
  };

  /* ========================================================================
     TAB 4: BACKUP & CLAN-EINSTELLUNGEN
     ======================================================================== */
  GB.renderSettingsTab = function (state) {
    const s = state.data.settings;
    const data = state.data;

    return (
      '<div class="grid-12">' +
      // LEFT: Backup, Export & Data Management
      '<div class="col-6 stack-16">' +
      '<section class="parchment-card section-pad">' +
      '<div class="section-header">' +
      '<div>' +
      '<h2 class="section-title">JSON-Backup, CSV & Übertragung</h2>' +
      '<p class="section-subtitle">Deine Daten werden automatisch lokal im Browser gespeichert. Mit einem JSON-Backup kannst du sie jederzeit sichern oder auf ein anderes Gerät übertragen.</p>' +
      '</div>' +
      '<span class="role-emblem size-sm role-meister">' +
      GB.icon('fileJson') +
      '</span>' +
      '</div>' +
      '<div class="form-grid cols-2" style="margin-top:14px">' +
      '<button type="button" class="btn btn-brass" data-action="download-json">' +
      GB.icon('download') +
      '<span>Als .json speichern</span>' +
      '</button>' +
      '<button type="button" class="btn btn-leather" data-action="copy-json">' +
      GB.icon('copy') +
      '<span>JSON kopieren</span>' +
      '</button>' +
      '</div>' +
      '<button type="button" class="btn btn-parchment" style="width:100%;margin-top:10px" data-action="download-csv">' +
      GB.icon('fileSpreadsheet') +
      '<span>Mitgliederliste als Excel / CSV exportieren</span>' +
      '</button>' +
      '<hr class="divider" />' +
      '<div class="field-label">Backup wiederherstellen (auch alte v1-Backups kompatibel)</div>' +
      '<input id="json-file-input" type="file" accept=".json,application/json" style="display:none" />' +
      '<div class="form-grid cols-2">' +
      '<button type="button" class="btn btn-parchment" data-action="trigger-file-import">' +
      GB.icon('upload') +
      '<span>JSON-Datei laden</span>' +
      '</button>' +
      '<button type="button" class="btn btn-parchment" data-action="toggle-paste-box">' +
      GB.icon('fileJson') +
      '<span>' +
      (state.showPasteBox ? 'Eingabefeld schließen' : 'Per Copy & Paste') +
      '</span>' +
      '</button>' +
      '</div>' +
      (state.showPasteBox
        ? '<div style="margin-top:12px;display:flex;flex-direction:column;gap:8px">' +
          '<textarea id="paste-json-input" rows="5" class="parchment-textarea mono" style="font-size:12px" placeholder=\'Hier den kopierten Backup-JSON-Text einfügen (beginnt mit "{")...\'>' +
          esc(state.pasteJson || '') +
          '</textarea>' +
          '<button type="button" class="btn btn-brass" data-action="import-pasted-json">' +
          GB.icon('upload') +
          '<span>Backup jetzt einspielen</span>' +
          '</button>' +
          '</div>'
        : '') +
      (state.importError
        ? '<div class="confirm-box" style="margin-top:10px">' + esc(state.importError) + '</div>'
        : '') +
      '</section>' +
      // Data Management Card
      '<section class="parchment-card section-pad">' +
      '<h2 class="section-title">Beispieldaten & Datenverwaltung</h2>' +
      '<p class="section-subtitle">Standalone HTML/JS-Anwendung — läuft komplett lokal ohne Server, ohne Account und ohne Cloud.</p>' +
      '<div style="margin-top:14px;display:flex;flex-wrap:wrap;gap:9px">' +
      (data.isSampleData
        ? '<button type="button" class="btn btn-crimson btn-sm" data-action="clear-sample">' +
          GB.icon('trash') +
          '<span>Beispieldaten löschen</span></button>'
        : '') +
      (data.members.length === 0
        ? '<button type="button" class="btn btn-parchment btn-sm" data-action="load-sample">' +
          GB.icon('rotateCcw') +
          '<span>7 Beispiel-Mitglieder laden</span></button>'
        : '') +
      (!state.confirmResetAll
        ? '<button type="button" class="btn btn-parchment btn-sm" style="color:#851916" data-action="ask-reset-all">' +
          GB.icon('trash') +
          '<span>Alle Mitglieder leeren</span></button>'
        : '<div class="confirm-box" style="width:100%">' +
          '<div>Wirklich alle ' +
          data.members.length +
          ' Mitglieder dauerhaft entfernen?</div>' +
          '<div class="confirm-actions">' +
          '<button type="button" class="btn btn-parchment btn-sm" data-action="cancel-reset-all">Abbrechen</button>' +
          '<button type="button" class="btn btn-crimson btn-sm" data-action="confirm-reset-all">Ja, alles leeren</button>' +
          '</div></div>') +
      '</div>' +
      '</section>' +
      '</div>' +
      // RIGHT: Clan Settings Form
      '<div class="col-6">' +
      '<form id="settings-form" class="parchment-card section-pad stack-16" style="gap:14px">' +
      '<div class="section-header">' +
      '<div>' +
      '<h2 class="section-title">Clan-Profil & Einstellungen</h2>' +
      '<p class="section-subtitle">Passe Name, Clan-Tag, Liga, Truhenziele und Warn-Schwellen an.</p>' +
      '</div>' +
      '<span style="font-size:20px;color:#9b6b17">' +
      GB.icon('settings') +
      '</span>' +
      '</div>' +
      '<div class="form-grid cols-3">' +
      '<div class="col-span-2">' +
      '<label class="field-label" for="set-guild-name">Gildenname</label>' +
      '<input id="set-guild-name" name="guildName" type="text" class="parchment-input" value="' +
      esc(s.guildName) +
      '" required />' +
      '</div>' +
      '<div>' +
      '<label class="field-label" for="set-guild-tag">Clan-Tag</label>' +
      '<input id="set-guild-tag" name="guildTag" type="text" maxlength="6" class="parchment-input mono" value="' +
      esc(s.guildTag || '') +
      '" placeholder="z. B. ERB" />' +
      '</div>' +
      '</div>' +
      '<div>' +
      '<label class="field-label" for="set-guild-motto">Gilden-Motto / Leitspruch</label>' +
      '<input id="set-guild-motto" name="guildMotto" type="text" class="parchment-input" value="' +
      esc(s.guildMotto || '') +
      '" placeholder="z. B. Gemeinsam jede Truhe knacken!" />' +
      '</div>' +
      '<div class="form-grid cols-2">' +
      '<div>' +
      '<label class="field-label" for="set-guild-level">Clan-Stufe / Liga</label>' +
      '<input id="set-guild-level" name="guildLevel" type="text" class="parchment-input" value="' +
      esc(s.guildLevel || '') +
      '" placeholder="z. B. Stufe 8 · Gold-Liga" />' +
      '</div>' +
      '<div>' +
      '<label class="field-label" for="set-guild-region">Sprache / Region</label>' +
      '<input id="set-guild-region" name="guildRegion" type="text" class="parchment-input" value="' +
      esc(s.guildRegion || '') +
      '" placeholder="z. B. DE / DACH" />' +
      '</div>' +
      '</div>' +
      '<div>' +
      '<label class="field-label" for="set-discord">Discord-Server / Einladungslink</label>' +
      '<input id="set-discord" name="discordInvite" type="text" class="parchment-input" value="' +
      esc(s.discordInvite || '') +
      '" placeholder="z. B. discord.gg/meine-gilde" />' +
      '</div>' +
      '<div class="form-grid cols-2">' +
      '<div>' +
      '<label class="field-label" for="set-cap">Max. Plätze (5–200)</label>' +
      '<input id="set-cap" name="maxCapacity" type="number" min="5" max="200" class="parchment-input mono" value="' +
      s.maxCapacity +
      '" />' +
      '</div>' +
      '<div>' +
      '<label class="field-label" for="set-goal">Wochenziel pro Mitglied</label>' +
      '<input id="set-goal" name="weeklyPointGoal" type="number" min="0" step="5" class="parchment-input mono" value="' +
      s.weeklyPointGoal +
      '" />' +
      '</div>' +
      '</div>' +
      '<div class="form-grid cols-2">' +
      '<div>' +
      '<label class="field-label" for="set-chest-goal">Gilden-Truhenziel (Gesamt)</label>' +
      '<input id="set-chest-goal" name="guildChestGoal" type="number" min="0" step="50" class="parchment-input mono" value="' +
      (s.guildChestGoal || 0) +
      '" />' +
      '</div>' +
      '<div>' +
      '<label class="field-label" for="set-inactivity">Inaktiv-Warnung ab (Tagen)</label>' +
      '<input id="set-inactivity" name="inactivityWarningDays" type="number" min="1" max="60" class="parchment-input mono" value="' +
      (s.inactivityWarningDays || 5) +
      '" />' +
      '</div>' +
      '</div>' +
      '<div class="form-grid cols-2">' +
      '<div>' +
      '<label class="field-label" for="set-week-start">Aktuelle Woche begonnen am</label>' +
      '<input id="set-week-start" name="weekStartedAt" type="date" class="parchment-input mono" value="' +
      esc(s.weekStartedAt || '') +
      '" />' +
      '</div>' +
      '<div>' +
      '<label class="field-label" for="set-week-end">Aktuelle Woche endet am</label>' +
      '<input id="set-week-end" name="weekEndedAt" type="date" class="parchment-input mono" value="' +
      esc(s.weekEndedAt || '') +
      '" />' +
      '</div>' +
      '</div>' +
      '<div>' +
      '<span class="field-label">Schrittweite der +/- Truhenpunkte-Buttons</span>' +
      '<input type="hidden" id="set-point-step" name="pointStep" value="' +
      s.pointStep +
      '" />' +
      '<div class="choice-grid cols-5">' +
      GB.STEP_CHOICES.map(function (st) {
        return (
          '<button type="button" class="choice-btn mono' +
          (s.pointStep === st ? ' selected' : '') +
          '" data-action="pick-setting-step" data-step="' +
          st +
          '">±' +
          st +
          '</button>'
        );
      }).join('') +
      '</div>' +
      '</div>' +
      '<div>' +
      '<label class="field-label" for="set-recruit">Hinweis für Rekrutierungs-Text</label>' +
      '<textarea id="set-recruit" name="recruitmentNote" rows="2" class="parchment-textarea">' +
      esc(s.recruitmentNote || '') +
      '</textarea>' +
      '</div>' +
      '<button type="submit" class="btn btn-brass" style="width:100%">' +
      GB.icon('save') +
      '<span>Alle Einstellungen speichern</span>' +
      '</button>' +
      '</form>' +
      '</div>' +
      '</div>'
    );
  };

  /* ========================================================================
     MODALS (MEMBER CREATE / EDIT + BULK ADD)
     ======================================================================== */
  GB.renderMemberModal = function (draft, isEdit, confirmDelete) {
    const leavePreview = draft.status === 'abgemeldet' ? GB.getLeaveStatusInfo(draft.leaveUntil) : null;

    return (
      '<div class="modal-backdrop" data-action="close-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="member-modal-title">' +
      '<div class="modal-sheet">' +
      '<div class="modal-header leather-panel">' +
      '<div style="display:flex;align-items:center;gap:10px;min-width:0">' +
      GB.renderRoleEmblem(draft.role, 'sm') +
      '<h2 id="member-modal-title" class="display-font truncate" style="margin:0;font-size:18px">' +
      (isEdit ? 'Mitglied bearbeiten' : 'Neues Mitglied aufnehmen') +
      '</h2>' +
      '</div>' +
      '<button type="button" class="btn btn-leather btn-icon" data-action="close-modal" aria-label="Schließen">' +
      GB.icon('x') +
      '</button>' +
      '</div>' +
      '<form id="member-modal-form" class="modal-body">' +
      // Name + Joined
      '<div class="form-grid cols-3">' +
      '<div class="col-span-2">' +
      '<label class="field-label" for="m-name">Spielername *</label>' +
      '<input id="m-name" name="name" type="text" class="parchment-input" value="' +
      esc(draft.name) +
      '" placeholder="z. B. Thorben Eisenfaust" autocomplete="off" required />' +
      '</div>' +
      '<div>' +
      '<label class="field-label" for="m-joined">Beitrittsdatum</label>' +
      '<input id="m-joined" name="joinedAt" type="date" class="parchment-input mono" value="' +
      esc(draft.joinedAt) +
      '" />' +
      '</div>' +
      '</div>' +
      // Discord + In-Game ID + Trophies
      '<div class="form-grid cols-3">' +
      '<div>' +
      '<label class="field-label" for="m-discord">Discord (optional)</label>' +
      '<input id="m-discord" name="discordName" type="text" class="parchment-input" value="' +
      esc(draft.discordName || '') +
      '" placeholder="@spieler" />' +
      '</div>' +
      '<div>' +
      '<label class="field-label" for="m-igid">Spieler-ID (optional)</label>' +
      '<input id="m-igid" name="inGameId" type="text" class="parchment-input mono" value="' +
      esc(draft.inGameId || '') +
      '" placeholder="z. B. ERB-007" />' +
      '</div>' +
      '<div>' +
      '<label class="field-label" for="m-trophies">Trophäen / Rang</label>' +
      '<input id="m-trophies" name="trophies" type="number" min="0" class="parchment-input mono" value="' +
      (draft.trophies || 0) +
      '" />' +
      '</div>' +
      '</div>' +
      // Role Selector
      '<div>' +
      '<span class="field-label">Rolle & Rang</span>' +
      '<div class="choice-grid cols-auto">' +
      GB.ROLE_OPTIONS.map(function (rKey) {
        const meta = GB.ROLE_META[rKey];
        const sel = draft.role === rKey;
        return (
          '<button type="button" class="choice-btn' +
          (sel ? ' selected' : '') +
          '" style="justify-content:flex-start" data-action="draft-set" data-field="role" data-val="' +
          rKey +
          '">' +
          GB.renderRoleEmblem(rKey, 'xs') +
          '<span class="truncate">' +
          esc(meta.shortLabel) +
          '</span>' +
          '</button>'
        );
      }).join('') +
      '</div>' +
      '</div>' +
      // Hero Selector
      '<div>' +
      '<span class="field-label">Lieblings-Held / Klasse (Icon)</span>' +
      '<div class="choice-grid cols-auto">' +
      GB.HERO_OPTIONS.map(function (hKey) {
        const h = GB.HERO_META[hKey];
        const sel = (draft.hero || 'flex') === hKey;
        return (
          '<button type="button" class="choice-btn' +
          (sel ? ' selected' : '') +
          '" style="justify-content:flex-start;min-height:38px" data-action="draft-set" data-field="hero" data-val="' +
          hKey +
          '">' +
          GB.renderHeroBadge(hKey, 'sm') +
          '<span class="truncate" style="font-size:11.5px">' +
          esc(h.label.split(' ')[0]) +
          '</span>' +
          '</button>'
        );
      }).join('') +
      '</div>' +
      '</div>' +
      // Status Switcher (4 Statuses!)
      '<div style="border-top:1px solid #d5bf9b;padding-top:14px">' +
      '<span class="field-label">Aktueller Status</span>' +
      '<div class="choice-grid cols-4 status-choice-grid">' +
      '<button type="button" class="choice-btn' +
      (draft.status === 'aktiv' ? ' selected-green' : '') +
      '" style="flex-direction:column;gap:3px;min-height:50px" data-action="draft-set" data-field="status" data-val="aktiv">' +
      GB.icon('checkCircle') +
      '<span>Aktiv</span></button>' +
      '<button type="button" class="choice-btn' +
      (draft.status === 'probezeit' ? ' selected-purple' : '') +
      '" style="flex-direction:column;gap:3px;min-height:50px" data-action="draft-set" data-field="status" data-val="probezeit">' +
      GB.icon('hourglass') +
      '<span>Probezeit</span></button>' +
      '<button type="button" class="choice-btn' +
      (draft.status === 'abgemeldet' ? ' selected-blue' : '') +
      '" style="flex-direction:column;gap:3px;min-height:50px" data-action="draft-set" data-field="status" data-val="abgemeldet">' +
      GB.icon('calendarClock') +
      '<span>Abgemeldet</span></button>' +
      '<button type="button" class="choice-btn' +
      (draft.status === 'rauswurf' ? ' selected-red' : '') +
      '" style="flex-direction:column;gap:3px;min-height:50px" data-action="draft-set" data-field="status" data-val="rauswurf">' +
      GB.icon('shieldAlert') +
      '<span>Rauswurf</span></button>' +
      '</div>' +
      // Conditional Leave Block
      (draft.status === 'abgemeldet'
        ? '<div class="inset-box" style="margin-top:12px;background:#e6f1fc;border-color:#689cd6;color:#143b6b">' +
          '<div class="form-grid cols-2">' +
          '<div><label class="field-label" style="color:#143b6b" for="m-leave-from">Abgemeldet von</label>' +
          '<input id="m-leave-from" name="leaveFrom" type="date" class="parchment-input mono" style="background:#fff;border-color:#8bb5e3" value="' +
          esc(draft.leaveFrom || '') +
          '" /></div>' +
          '<div><label class="field-label" style="color:#143b6b" for="m-leave-until">Bis einschließlich</label>' +
          '<input id="m-leave-until" name="leaveUntil" type="date" class="parchment-input mono" style="background:#fff;border-color:#8bb5e3" value="' +
          esc(draft.leaveUntil || '') +
          '" /></div>' +
          '</div>' +
          (leavePreview
            ? '<div style="margin-top:8px;padding:6px 10px;border-radius:8px;font-size:12px;font-weight:700;background:' +
              (leavePreview.isExpired ? '#fce5a8;color:#693a02' : '#cfe4fa;color:#143b6b') +
              '">' +
              esc(leavePreview.summaryText) +
              '</div>'
            : '') +
          '<div style="margin-top:10px"><label class="field-label" style="color:#143b6b" for="m-leave-reason">Grund (optional)</label>' +
          '<div class="preset-chips">' +
          GB.LEAVE_REASON_PRESETS.map(function (p) {
            return (
              '<button type="button" class="preset-chip' +
              (draft.leaveReason === p ? ' active-blue' : '') +
              '" data-action="draft-set" data-field="leaveReason" data-val="' +
              esc(p) +
              '">' +
              esc(p) +
              '</button>'
            );
          }).join('') +
          '</div>' +
          '<input id="m-leave-reason" name="leaveReason" type="text" class="parchment-input" style="background:#fff;border-color:#8bb5e3" value="' +
          esc(draft.leaveReason || '') +
          '" placeholder="Eigener Grund..." />' +
          '</div></div>'
        : '') +
      // Conditional Kick Block
      (draft.status === 'rauswurf'
        ? '<div class="inset-box" style="margin-top:12px;background:#fce6e5;border-color:#c85a56;color:#7a1411">' +
          '<label class="field-label" style="color:#7a1411" for="m-kick-reason">Grund für Rauswurf-Vormerkung</label>' +
          '<div class="preset-chips">' +
          GB.KICK_REASON_PRESETS.map(function (p) {
            return (
              '<button type="button" class="preset-chip' +
              (draft.kickReason === p ? ' active-red' : '') +
              '" data-action="draft-set" data-field="kickReason" data-val="' +
              esc(p) +
              '">' +
              esc(p) +
              '</button>'
            );
          }).join('') +
          '</div>' +
          '<input id="m-kick-reason" name="kickReason" type="text" class="parchment-input" style="background:#fff;border-color:#dc8d8a" value="' +
          esc(draft.kickReason || '') +
          '" placeholder="Grund eingeben..." />' +
          '</div>'
        : '') +
      '</div>' +
      // Warnings
      '<div style="border-top:1px solid #d5bf9b;padding-top:14px">' +
      '<span class="field-label">Verwarnungen (0 bis 3)</span>' +
      '<div class="choice-grid cols-4">' +
      [0, 1, 2, 3]
        .map(function (lvl) {
          const active = Number(draft.warnings) === lvl;
          const cls = active
            ? lvl === 0
              ? ' selected-green'
              : lvl === 3
                ? ' selected-red'
                : ' selected'
            : '';
          return (
            '<button type="button" class="choice-btn mono' +
            cls +
            '" data-action="draft-set" data-field="warnings" data-val="' +
            lvl +
            '">' +
            (lvl > 0
              ? '<span class="warn-card-slot ' + (lvl === 3 ? 'active-red' : 'active-yellow') + '"></span>'
              : '') +
            '<span>' +
            lvl +
            '</span></button>'
          );
        })
        .join('') +
      '</div>' +
      '</div>' +
      // Badges / Auszeichnungen
      '<div style="border-top:1px solid #d5bf9b;padding-top:14px">' +
      '<span class="field-label">Auszeichnungen / Clan-Tags</span>' +
      '<div style="display:flex;flex-wrap:wrap;gap:7px">' +
      GB.BADGE_OPTIONS.map(function (bKey) {
        const b = GB.BADGE_META[bKey];
        const has = Array.isArray(draft.badges) && draft.badges.includes(bKey);
        return (
          '<button type="button" class="choice-btn' +
          (has ? ' selected' : '') +
          '" style="min-height:36px;padding:0 10px" data-action="draft-toggle-badge" data-badge="' +
          bKey +
          '">' +
          GB.icon(b.icon) +
          '<span>' +
          esc(b.label) +
          '</span></button>'
        );
      }).join('') +
      '</div>' +
      '</div>' +
      // Points & Activity
      '<div class="form-grid cols-3" style="border-top:1px solid #d5bf9b;padding-top:14px">' +
      '<div>' +
      '<label class="field-label" for="m-points">Wochenpunkte</label>' +
      '<input id="m-points" name="weeklyPoints" type="number" min="0" class="parchment-input mono" value="' +
      (draft.weeklyPoints || 0) +
      '" />' +
      '</div>' +
      '<div>' +
      '<label class="field-label" for="m-total-points">Gesamt-Punkte</label>' +
      '<input id="m-total-points" name="totalPoints" type="number" min="0" class="parchment-input mono" value="' +
      (draft.totalPoints || 0) +
      '" />' +
      '</div>' +
      '<div>' +
      '<label class="field-label" for="m-active">Zuletzt aktiv</label>' +
      '<div class="active-date-row">' +
      '<input id="m-active" name="lastActiveAt" type="date" class="parchment-input mono" value="' +
      esc(draft.lastActiveAt || '') +
      '" />' +
      '<button type="button" class="btn btn-parchment btn-sm" data-action="draft-today">Heute</button>' +
      '</div>' +
      '</div>' +
      '</div>' +
      // Leader Note
      '<div style="border-top:1px solid #d5bf9b;padding-top:14px">' +
      '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px">' +
      '<label class="field-label" for="m-note">Notizbuch des Gildenleiters</label>' +
      (draft.noteUpdatedAt
        ? '<span class="mono" style="font-size:11px;color:#6e5540">' +
          GB.icon('clock') +
          ' ' +
          esc(GB.formatDateTimeDe(draft.noteUpdatedAt)) +
          '</span>'
        : '') +
      '</div>' +
      '<textarea id="m-note" name="note" rows="3" class="parchment-textarea" placeholder="z. B. Spielt meist am Wochenende, hat im Discord Bescheid gegeben...">' +
      esc(draft.note || '') +
      '</textarea>' +
      '</div>' +
      // Delete Member
      (isEdit
        ? '<div style="border-top:1px solid #d5bf9b;padding-top:14px">' +
          (!confirmDelete
            ? '<button type="button" class="btn btn-parchment btn-sm" style="color:#8a1a16" data-action="ask-delete-member">' +
              GB.icon('trash') +
              '<span>Mitglied aus Gilde entfernen</span></button>'
            : '<div class="confirm-box">' +
              '<div>„' +
              esc(draft.name) +
              '“ wirklich dauerhaft aus der Gilde entfernen?</div>' +
              '<div class="confirm-actions">' +
              '<button type="button" class="btn btn-parchment btn-sm" data-action="cancel-delete-member">Abbrechen</button>' +
              '<button type="button" class="btn btn-crimson btn-sm" data-action="confirm-delete-member">Endgültig löschen</button>' +
              '</div></div>') +
          '</div>'
        : '') +
      '</form>' +
      '<div class="modal-footer">' +
      '<button type="button" class="btn btn-parchment" data-action="close-modal">Abbrechen</button>' +
      '<button type="submit" form="member-modal-form" class="btn btn-brass">' +
      GB.icon('check', '', 2.5) +
      '<span>' +
      (isEdit ? 'Änderungen speichern' : 'Mitglied aufnehmen') +
      '</span>' +
      '</button>' +
      '</div>' +
      '</div>' +
      '</div>'
    );
  };

  GB.renderBulkAddModal = function () {
    return (
      '<div class="modal-backdrop" data-action="close-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="bulk-modal-title">' +
      '<div class="modal-sheet" style="max-width:520px">' +
      '<div class="modal-header leather-panel">' +
      '<div style="display:flex;align-items:center;gap:10px">' +
      '<span class="role-emblem size-sm role-veteran">' +
      GB.icon('userPlus') +
      '</span>' +
      '<h2 id="bulk-modal-title" class="display-font" style="margin:0;font-size:18px">Mehrere Mitglieder anlegen</h2>' +
      '</div>' +
      '<button type="button" class="btn btn-leather btn-icon" data-action="close-modal" aria-label="Schließen">' +
      GB.icon('x') +
      '</button>' +
      '</div>' +
      '<form id="bulk-add-form" class="modal-body">' +
      '<p style="margin:0;font-size:12.5px;color:#573f2d;line-height:1.45">Gib pro Zeile einen Spielernamen ein, um mehrere Clan-Mitglieder in einem Schritt aufzunehmen (Duplikate werden automatisch übersprungen).</p>' +
      '<div>' +
      '<label class="field-label" for="bulk-names">Spielernamen (ein Name pro Zeile)</label>' +
      '<textarea id="bulk-names" name="names" rows="6" class="parchment-textarea" placeholder="Aurelia\nBram Steinbrecher\nFenja Mondlicht" required></textarea>' +
      '</div>' +
      '<div class="form-grid cols-2">' +
      '<div>' +
      '<label class="field-label" for="bulk-role">Start-Rolle</label>' +
      '<select id="bulk-role" name="role" class="parchment-select">' +
      GB.ROLE_OPTIONS.map(function (rKey) {
        return (
          '<option value="' +
          rKey +
          '"' +
          (rKey === 'neuling' ? ' selected' : '') +
          '>' +
          esc(GB.ROLE_META[rKey].label) +
          '</option>'
        );
      }).join('') +
      '</select>' +
      '</div>' +
      '<div>' +
      '<label class="field-label" for="bulk-status">Start-Status</label>' +
      '<select id="bulk-status" name="status" class="parchment-select">' +
      '<option value="aktiv">Aktiv</option>' +
      '<option value="probezeit" selected>Probezeit</option>' +
      '</select>' +
      '</div>' +
      '</div>' +
      '</form>' +
      '<div class="modal-footer">' +
      '<button type="button" class="btn btn-parchment" data-action="close-modal">Abbrechen</button>' +
      '<button type="submit" form="bulk-add-form" class="btn btn-brass">' +
      GB.icon('check', '', 2.5) +
      '<span>Mitglieder hinzufügen</span>' +
      '</button>' +
      '</div>' +
      '</div>' +
      '</div>'
    );
  };
})(window);
