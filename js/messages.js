(function (global) {
  'use strict';

  const GB = (global.Gildenbuch = global.Gildenbuch || {});

  function titlePrefix(settings) {
    return settings.guildTag ? '[' + settings.guildTag + '] ' + settings.guildName : settings.guildName;
  }

  GB.generateLeaveListMessage = function (members, settings, format) {
    const today = GB.getTodayIso();
    const absent = members.filter(function (m) {
      return m.status === 'abgemeldet';
    });
    const b = format === 'discord' ? '**' : '';
    const gTitle = titlePrefix(settings);

    if (absent.length === 0) {
      return (
        b +
        gTitle +
        ' – Abmeldungen (' +
        GB.formatDateFull(today) +
        ')' +
        b +
        '\nAktuell sind keine Mitglieder abgemeldet.'
      );
    }

    const lines = [
      b + gTitle + ' – Abmelde-Übersicht (' + GB.formatDateFull(today) + ')' + b,
      'Aktuell abgemeldet: ' + absent.length + ' ' + (absent.length === 1 ? 'Mitglied' : 'Mitglieder'),
      '',
    ];

    absent
      .slice()
      .sort(function (a, z) {
        return (a.leaveUntil || '9999-12-31').localeCompare(z.leaveUntil || '9999-12-31');
      })
      .forEach(function (m) {
        const info = GB.getLeaveStatusInfo(m.leaveUntil, today);
        const fromPart = m.leaveFrom ? GB.formatDateShort(m.leaveFrom) + '–' : 'bis ';
        const untilPart = m.leaveUntil ? GB.formatDateShort(m.leaveUntil) : 'offen';
        const reasonPart = m.leaveReason ? ' (' + m.leaveReason + ')' : '';
        const statusTag = info.isExpired
          ? '[ABGELAUFEN – prüfen!]'
          : info.hasEndDate
            ? info.daysRemaining === 0
              ? '[endet heute]'
              : '[noch ' + info.daysRemaining + ' ' + (info.daysRemaining === 1 ? 'Tag' : 'Tage') + ']'
            : '[ohne Enddatum]';

        const roleShort = (GB.ROLE_META[m.role] && GB.ROLE_META[m.role].shortLabel) || m.role;
        lines.push(
          '• ' + b + m.name + b + ' (' + roleShort + '): ' + fromPart + untilPart + ' ' + statusTag + reasonPart
        );
      });

    return lines.join('\n');
  };

  GB.generateKickWarningListMessage = function (members, settings, format) {
    const today = GB.getTodayIso();
    const b = format === 'discord' ? '**' : '';
    const gTitle = titlePrefix(settings);
    const threshold = settings.inactivityWarningDays || 5;

    const flagged = members.filter(function (m) {
      return m.status === 'rauswurf';
    });
    const warnedOnly = members.filter(function (m) {
      return m.status !== 'rauswurf' && m.warnings > 0;
    });
    const inactiveOnly = members.filter(function (m) {
      if (m.status === 'abgemeldet' || m.status === 'rauswurf') return false;
      return GB.getRelativeActiveInfo(m.lastActiveAt, today, threshold).daysAgo >= threshold;
    });

    const lines = [b + gTitle + ' – Rauswurf-, Verwarnungs- & Inaktivitätsliste (' + GB.formatDateFull(today) + ')' + b, ''];

    if (flagged.length === 0 && warnedOnly.length === 0 && inactiveOnly.length === 0) {
      lines.push('Aktuell ist niemand für einen Rauswurf vorgemerkt, verwarnt oder überfällig inaktiv.');
      return lines.join('\n');
    }

    if (flagged.length > 0) {
      lines.push(b + 'Für Rauswurf vorgemerkt (' + flagged.length + '):' + b);
      flagged.forEach(function (m) {
        const reason = m.kickReason || 'Kein Grund angegeben';
        const rel = GB.getRelativeActiveInfo(m.lastActiveAt, today, threshold);
        const isInaktivReason = reason.toLowerCase().indexOf('inaktiv') !== -1;
        let daysPart = '';
        if (rel.daysAgo < 999) {
          if (rel.daysAgo === 0) {
            daysPart = ' (heute aktiv)';
          } else {
            const dayText = rel.daysAgo === 1 ? '1 Tag' : rel.daysAgo + ' Tage';
            daysPart = isInaktivReason ? ' (' + dayText + ')' : ' (' + dayText + ' inaktiv)';
          }
        }
        const warnText = m.warnings > 0 ? ', ' + m.warnings + '/3 Verwarnungen' : '';
        lines.push(
          '• ' + b + m.name + b + ' – Grund: ' + reason + daysPart + ' (' + m.weeklyPoints + ' Pkt.' + warnText + ')'
        );
      });
      lines.push('');
    }

    if (warnedOnly.length > 0) {
      lines.push(b + 'Verwarnte Mitglieder (' + warnedOnly.length + '):' + b);
      warnedOnly
        .slice()
        .sort(function (a, z) {
          return z.warnings - a.warnings;
        })
        .forEach(function (m) {
          const noteSnippet = m.note.trim() ? ' – Notiz: ' + m.note.trim().slice(0, 70) : '';
          lines.push('• ' + b + m.name + b + ': ' + m.warnings + '/3 Verwarnungen (' + m.weeklyPoints + ' Pkt.)' + noteSnippet);
        });
      lines.push('');
    }

    if (inactiveOnly.length > 0) {
      lines.push(b + 'Inaktiv seit ≥ ' + threshold + ' Tagen (' + inactiveOnly.length + '):' + b);
      inactiveOnly.forEach(function (m) {
        const rel = GB.getRelativeActiveInfo(m.lastActiveAt, today, threshold);
        lines.push('• ' + b + m.name + b + ' – ' + rel.label + ' (' + m.weeklyPoints + ' Pkt.)');
      });
    }

    return lines.join('\n').trim();
  };

  GB.generateRecruitmentMessage = function (members, settings, format) {
    const b = format === 'discord' ? '**' : '';
    const gTitle = titlePrefix(settings);
    const freeSlots = Math.max(0, settings.maxCapacity - members.length);
    const slotHeadline =
      freeSlots === 0
        ? 'Aktuell voll besetzt – Warteliste offen!'
        : freeSlots === 1
          ? '1 Platz frei!'
          : freeSlots + ' Plätze frei!';

    const lines = [
      b + '[Backpack Brawl] Gilde „' + gTitle + '“ sucht Verstärkung – ' + slotHeadline + b,
    ];

    if (settings.guildMotto && settings.guildMotto.trim()) {
      lines.push('„' + settings.guildMotto.trim() + '“');
    }

    lines.push('');
    lines.push('• Aktuelle Stärke: ' + members.length + '/' + settings.maxCapacity + ' Mitglieder');
    if (settings.guildLevel && settings.guildLevel.trim()) {
      lines.push('• Gilden-Rang: ' + settings.guildLevel.trim());
    }
    if (settings.guildRegion && settings.guildRegion.trim()) {
      lines.push('• Sprache / Region: ' + settings.guildRegion.trim());
    }
    lines.push('• Wöchentliches Truhen-Ziel: ' + settings.weeklyPointGoal + ' Punkte');

    if (settings.recruitmentNote && settings.recruitmentNote.trim()) {
      lines.push('• Was uns wichtig ist: ' + settings.recruitmentNote.trim());
    }
    if (settings.discordInvite && settings.discordInvite.trim()) {
      lines.push('• Discord: ' + settings.discordInvite.trim());
    }

    lines.push('');
    lines.push(
      'Du hast Lust auf volle Gildentruhen und entspanntes Zusammenspiel? Melde dich gerne direkt hier oder suche unsere Gilde im Spiel!'
    );

    return lines.join('\n');
  };

  GB.generateWeeklySummaryMessage = function (members, settings, format) {
    const today = GB.getTodayIso();
    const b = format === 'discord' ? '**' : '';
    const gTitle = titlePrefix(settings);

    const totalPoints = members.reduce(function (acc, m) {
      return acc + m.weeklyPoints;
    }, 0);
    const goalMet =
      settings.weeklyPointGoal > 0
        ? members.filter(function (m) {
            return m.weeklyPoints >= settings.weeklyPointGoal;
          }).length
        : 0;
    const sorted = members
      .slice()
      .sort(function (a, z) {
        return z.weeklyPoints - a.weeklyPoints;
      });
    const top5 = sorted.slice(0, 5);
    const zeroUnexcused = members.filter(function (m) {
      return m.weeklyPoints === 0 && m.status !== 'abgemeldet';
    });

    const guildChestPct =
      settings.guildChestGoal > 0 ? Math.min(100, Math.round((totalPoints / settings.guildChestGoal) * 100)) : 0;

    const endIso = settings.weekEndedAt || today;
    const lines = [
      b + gTitle + ' – Wochen-Auswertung (' + GB.formatDateFull(settings.weekStartedAt) + ' bis ' + GB.formatDateFull(endIso) + ')' + b,
      '',
      '• Gesamt-Truhenpunkte: ' +
        b +
        totalPoints +
        ' Pkt.' +
        b +
        (settings.guildChestGoal > 0 ? ' (' + guildChestPct + '% von ' + settings.guildChestGoal + ' Ziel)' : ''),
      '• Wochenziel (' + settings.weeklyPointGoal + ' Pkt.) erreicht: ' + goalMet + '/' + members.length + ' Mitglieder',
    ];

    if (top5.length > 0) {
      lines.push('');
      lines.push(b + 'Top-Sammler dieser Woche:' + b);
      top5.forEach(function (m, idx) {
        const medal = idx === 0 ? '1.' : idx === 1 ? '2.' : idx === 2 ? '3.' : idx + 1 + '.';
        lines.push(medal + ' ' + b + m.name + b + ' – ' + m.weeklyPoints + ' Pkt.');
      });
    }

    if (zeroUnexcused.length > 0) {
      lines.push('');
      lines.push(
        b +
          'Erinnerung – noch 0 Punkte (' +
          zeroUnexcused.length +
          '):' +
          b +
          ' ' +
          zeroUnexcused
            .map(function (m) {
              return m.name;
            })
            .join(', ')
      );
    }

    lines.push('');
    lines.push('Danke an alle für euren Einsatz – auf eine starke nächste Woche!');

    return lines.join('\n');
  };

  GB.generateRulesAnnouncementMessage = function (members, settings, format) {
    const b = format === 'discord' ? '**' : '';
    const gTitle = titlePrefix(settings);
    const lines = [b + gTitle + ' – Gilden-Pinnwand & Regeln' + b];

    if (settings.announcement && settings.announcement.trim()) {
      lines.push('');
      lines.push(b + 'Aktuelle Ankündigung:' + b);
      lines.push(settings.announcement.trim());
    }

    if (settings.clanRules && settings.clanRules.trim()) {
      lines.push('');
      lines.push(b + 'Unsere Gilden-Regeln:' + b);
      lines.push(settings.clanRules.trim());
    }

    if (settings.discordInvite && settings.discordInvite.trim()) {
      lines.push('');
      lines.push('Discord: ' + settings.discordInvite.trim());
    }

    return lines.join('\n');
  };
})(window);
