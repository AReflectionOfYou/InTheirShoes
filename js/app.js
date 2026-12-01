/* In Their Shoes: the app.
 *
 * One page with four views, chosen by the address:
 *   #/                     this week's activity (the home page)
 *   #/activity/<id>        one activity; share links always use this form
 *   #/archive              every released activity, filterable by topic
 *   #/about                what this is, privacy, reminders, licenses
 *
 * Nothing the player chooses or types is stored or sent anywhere. Choices live in this page
 * until it is closed; a shared note goes out only through the player's own share sheet or
 * clipboard.
 */
(function () {
  'use strict';

  var CONFIG = window.ITS_CONFIG;
  var Schedule = window.ITS_SCHEDULE;
  var Ics = window.ITS_ICS;
  var DATA = window.ITS_DATA || { topics: [], sources: [], activities: [] };
  var PREVIEW = !!DATA.preview;

  var view = document.getElementById('view');
  var topicById = {};
  DATA.topics.forEach(function (t) { topicById[t.id] = t; });
  var sourceById = {};
  DATA.sources.forEach(function (s) { sourceById[s.id] = s; });

  // ------------------------------------------------------------------ helpers

  function h(tag, attrs) {
    var el = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (k) {
        var v = attrs[k];
        if (v === null || v === undefined || v === false) return;
        if (k === 'class') el.className = v;
        else if (k === 'text') el.textContent = v;
        else if (k.slice(0, 2) === 'on') el.addEventListener(k.slice(2), v);
        else el.setAttribute(k, v === true ? '' : v);
      });
    }
    for (var i = 2; i < arguments.length; i++) append(el, arguments[i]);
    return el;
  }

  function append(el, child) {
    if (child === null || child === undefined || child === false) return;
    if (Array.isArray(child)) { child.forEach(function (c) { append(el, c); }); return; }
    el.appendChild(typeof child === 'string' ? document.createTextNode(child) : child);
  }

  // Replace an element's contents; children may be nodes, text, or (nested) arrays of them.
  function fill(el) {
    el.textContent = '';
    for (var i = 1; i < arguments.length; i++) append(el, arguments[i]);
  }

  function today() {
    if (PREVIEW) {
      var m = /[?&]date=(\d{4}-\d{2}-\d{2})/.exec(location.search);
      if (m) return m[1];
    }
    return Schedule.localToday();
  }

  function longDate(iso) {
    return new Date(Schedule.parseIso(iso) * 86400000).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
  }

  function scheduleOpts() {
    return { activities: DATA.activities, order: CONFIG.TOPIC_ORDER, start: CONFIG.START_DATE, today: today() };
  }

  function releasedList() {
    return Schedule.released(scheduleOpts());
  }

  // The activities a visitor may open: everything in preview; released ones on the live site.
  function findActivity(id) {
    if (PREVIEW) {
      var a = DATA.activities.filter(function (x) { return x.id === id; })[0];
      return a ? { activity: a } : null;
    }
    return releasedList().filter(function (r) { return r.activity.id === id; })[0] || null;
  }

  function shareUrl(id) {
    return CONFIG.URL + '#/activity/' + id;
  }

  function badge(topicId) {
    var t = topicById[topicId];
    return h('span', { class: 'badge' }, t ? t.badge : topicId);
  }

  function reviewLine(a) {
    if (a.review === 'expert-reviewed') return h('p', { class: 'review' }, 'Reviewed by ' + a.reviewed_by + '.');
    if (a.review === 'author-reviewed') return h('p', { class: 'review' }, 'Reviewed by the author, not by a clinician.');
    return h('p', { class: 'review draft' }, 'Draft, not yet reviewed. Only shown in the preview.');
  }

  function awareness() {
    return h('p', { class: 'awareness' }, CONFIG.AWARENESS_NOTE);
  }

  function sourceLabel(id) {
    var s = sourceById[id];
    if (!s) return id;
    var author = /^([A-Z][A-Za-z'\u2019-]+), [A-Z]\./.exec(s.publisher);
    var year = /\d{4}/.exec(s.date);
    if (author) return author[1] + ' et al.' + (year ? ' (' + year[0] + ')' : '');
    return s.publisher.split(',')[0].replace(/\s*\(.*\)$/, '');
  }

  function setTitle(text) {
    document.title = text ? text + ' · ' + CONFIG.NAME : CONFIG.NAME;
  }

  function focusHeading() {
    var h1 = view.querySelector('h1');
    if (h1) { h1.setAttribute('tabindex', '-1'); h1.focus({ preventScroll: true }); }
    window.scrollTo(0, 0);
  }

  // ------------------------------------------------------------------ reminder

  function firstReminderMonday() {
    var t = Schedule.parseIso(Schedule.localToday());
    var dow = new Date(t * 86400000).getUTCDay();
    var monday = Schedule.toIso(t + ((8 - dow) % 7));
    return monday < CONFIG.START_DATE ? CONFIG.START_DATE : monday;
  }

  function reminderBox() {
    var id = 'reminder-time-' + Math.random().toString(36).slice(2, 7);
    var select = h('select', { id: id },
      CONFIG.REMINDER_TIMES.map(function (o, i) { return h('option', { value: o.time, selected: i === 0 }, o.label); }));
    var status = h('p', { class: 'status', role: 'status' });
    return h('section', { class: 'panel reminder', 'aria-labelledby': id + '-h' },
      h('h2', { id: id + '-h' }, 'Remind me each week'),
      h('p', {}, 'Get a calendar reminder every Monday, when a new activity is ready.'),
      h('div', { class: 'field' },
        h('label', { for: id }, 'Time of day'),
        select),
      h('p', {}, h('button', {
        type: 'button', class: 'button',
        onclick: function () {
          var text = Ics.weeklyReminder({ name: CONFIG.NAME, url: CONFIG.URL, firstMonday: firstReminderMonday(), time: select.value });
          var blob = new Blob([text], { type: 'text/calendar;charset=utf-8' });
          var a = h('a', { href: URL.createObjectURL(blob), download: 'in-their-shoes-weekly-reminder.ics' });
          document.body.appendChild(a);
          a.click();
          a.remove();
          status.textContent = 'Your calendar should offer to add the reminder. If it doesn’t, open the downloaded file.';
        },
      }, 'Add the reminder to my calendar')),
      status,
      h('p', { class: 'small' }, 'This adds an event to your own calendar. We do not collect your email or any other information.'));
  }

  // ------------------------------------------------------------------ home

  function renderHome() {
    setTitle('');
    var cur = Schedule.current(scheduleOpts());
    var card;
    if (cur) {
      var a = cur.activity;
      card = h('section', { class: 'panel this-week', 'aria-labelledby': 'this-week-h' },
        h('p', { class: 'eyebrow' }, cur.repeat ? 'From the archive' : 'Week of ' + longDate(cur.date)),
        h('h2', { id: 'this-week-h' }, a.title),
        h('p', {}, badge(a.topic)),
        h('p', {}, a.summary),
        cur.repeat ? h('p', { class: 'small' }, 'A new activity hasn’t been added yet this week, so here is the most recent one.') : null,
        h('p', {}, h('a', { class: 'button', href: '#/activity/' + a.id }, cur.repeat ? 'Open this activity' : 'Start this week’s activity')));
    } else {
      var before = Schedule.weekIndex(today(), CONFIG.START_DATE) < 0;
      card = h('section', { class: 'panel this-week', 'aria-labelledby': 'this-week-h' },
        h('h2', { id: 'this-week-h' }, 'This week'),
        h('p', {}, before
          ? 'The first activity arrives on ' + longDate(CONFIG.START_DATE) + '.'
          : 'The first activity is on its way. Check back soon.'));
    }
    fill(view, 
      h('header', { class: 'hero' },
        h('h1', {}, CONFIG.NAME),
        h('p', { class: 'tagline' }, CONFIG.TAGLINE)),
      card,
      h('section', { class: 'panel', 'aria-labelledby': 'how-h' },
        h('h2', { id: 'how-h' }, 'How it works'),
        h('ul', { class: 'plain' },
          h('li', {}, 'Each Monday brings one short activity, built around one trustworthy article or report.'),
          h('li', {}, 'You read a few everyday moments and choose how you might respond. There are no right answers and no score.'),
          h('li', {}, 'For each response, you see what it might help with, where it might not, and how it might look from the other person’s side.'),
          h('li', {}, 'At the end, you can share a thought and a link with someone.')),
        h('p', {}, h('a', { href: '#/archive' }, 'Browse past activities'), ' · ', h('a', { href: '#/about' }, 'About'))),
      reminderBox(),
      awareness());
  }

  // ------------------------------------------------------------------ activity

  function anchorCard(a) {
    var many = a.anchors.length > 1;
    return h('section', { class: 'panel anchor', 'aria-labelledby': 'anchor-h' },
      h('h2', { id: 'anchor-h' }, many ? 'What this is based on' : 'What this is based on'),
      h('p', {}, a.summary),
      h('ul', { class: 'sources' }, a.anchors.map(function (ref, i) {
        var s = sourceById[ref.source];
        if (!s) return null;
        return h('li', {},
          many ? h('span', { class: 'source-role' }, i === 0 ? 'Main source' : 'Also used') : null,
          h('a', { href: s.url, target: '_blank', rel: 'noopener' }, s.title),
          h('span', { class: 'source-meta' }, s.publisher + '. ' + s.date + '. Section: ' + ref.section + '.'));
      })),
      many ? h('p', { class: 'small' }, 'This activity uses ' + a.anchors.length + ' sources, listed above. Everything in it comes from them.') : null,
      h('p', { class: 'small' }, 'You do not need to read them. Open them if you want more.'));
  }

  function explanation(r) {
    return h('div', { class: 'explain' },
      h('h4', {}, r.text),
      h('dl', {},
        h('dt', {}, 'What it might help with'), h('dd', {}, r.helps),
        h('dt', {}, 'Where it might not help'), h('dd', {}, r.limits),
        h('dt', {}, 'From their side'), h('dd', {}, r.their_side),
        h('dt', {}, 'What the source says'), h('dd', {}, r.anchor_says)));
  }

  function promptSection(p, n, total) {
    var chosen = [];
    var revealed = false;
    var section = h('section', { class: 'panel prompt', 'aria-labelledby': p.id + '-h' });

    function draw() {
      var buttons = p.responses.map(function (r, i) {
        var on = chosen.indexOf(i) >= 0;
        return h('li', {}, h('button', {
          type: 'button', class: 'choice' + (on ? ' on' : ''), 'aria-pressed': on ? 'true' : 'false',
          onclick: function () {
            var k = chosen.indexOf(i);
            if (k >= 0) chosen.splice(k, 1); else chosen.push(i);
            chosen.sort();
            draw();
            var again = section.querySelectorAll('.choice')[i];
            if (again) again.focus();
          },
        }, h('span', { class: 'tick', 'aria-hidden': 'true' }, on ? '✓' : ''), h('span', {}, r.text)));
      });

      var others = p.responses.map(function (r, i) { return i; }).filter(function (i) { return chosen.indexOf(i) < 0; });
      var results = null;
      if (revealed) {
        results = h('div', { class: 'results', 'aria-live': 'polite' },
          chosen.length ? h('h3', {}, chosen.length === 1 ? 'The response you chose' : 'The responses you chose') : null,
          chosen.map(function (i) { return explanation(p.responses[i]); }),
          others.length ? h('details', {},
            h('summary', {}, chosen.length ? 'The other responses' : 'All the responses'),
            others.map(function (i) { return explanation(p.responses[i]); })) : null,
          h('p', { class: 'based-on' }, 'Based on: ', p.based_on.map(function (ref, i) {
            var s = sourceById[ref.source];
            return [i ? '; ' : '', s ? h('a', { href: s.url, target: '_blank', rel: 'noopener' }, sourceLabel(ref.source)) : ref.source, ', ', ref.section];
          }), '.'),
          p.discuss ? h('div', { class: 'discuss' }, h('p', { class: 'eyebrow' }, 'To talk about'), h('p', {}, p.discuss)) : null);
      }

      fill(section, 
        h('p', { class: 'eyebrow' }, (p.kind === 'scene' ? 'A moment' : 'Something people say') + ' · ' + n + ' of ' + total),
        h('h2', { id: p.id + '-h', class: p.kind === 'statement' ? 'statement' : '' }, p.kind === 'statement' ? '“' + p.text + '”' : p.text),
        h('p', { class: 'small', id: p.id + '-hint' }, p.kind === 'scene'
          ? 'What might you do? Choose any responses that fit. You can choose more than one.'
          : 'What do you think? Choose any responses that fit. You can choose more than one.'),
        h('ul', { class: 'choices', 'aria-describedby': p.id + '-hint' }, buttons),
        revealed ? null : h('p', {}, h('button', {
          type: 'button', class: 'button',
          onclick: function () { revealed = true; draw(); var r = section.querySelector('.results'); if (r) r.scrollIntoView({ block: 'nearest' }); },
        }, chosen.length ? 'See what these might mean' : 'Show all the responses')),
        results);
    }
    draw();
    return section;
  }

  function shareBox(a) {
    var note = h('textarea', { id: 'share-note', rows: '4' });
    note.value = CONFIG.SHARE_STARTER;
    var status = h('p', { class: 'status', role: 'status' });
    var url = shareUrl(a.id);

    function message() {
      var text = note.value.trim();
      if (text === CONFIG.SHARE_STARTER.trim()) text = '';
      return text;
    }
    function fullText() {
      var text = message();
      return (text ? text + '\n\n' : '') + CONFIG.NAME + ': ' + a.title + '\n' + url;
    }

    var buttons = [];
    if (navigator.share) {
      buttons.push(h('button', {
        type: 'button', class: 'button',
        onclick: function () {
          var text = message();
          navigator.share({ title: CONFIG.NAME + ': ' + a.title, text: (text ? text + '\n\n' : '') + CONFIG.NAME + ': ' + a.title, url: url })
            .then(function () { status.textContent = 'Shared.'; })
            .catch(function () { /* cancelled */ });
        },
      }, 'Share…'));
    }
    buttons.push(h('button', {
      type: 'button', class: navigator.share ? 'button secondary' : 'button',
      onclick: function () {
        var text = fullText();
        var done = function () { status.textContent = 'Copied. Paste it into a message or e-mail.'; };
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(text).then(done, function () { fallbackCopy(text) ? done() : status.textContent = 'Could not copy. Select the link below and copy it.'; });
        } else if (fallbackCopy(text)) done();
        else status.textContent = 'Could not copy. Select the link below and copy it.';
      },
    }, 'Copy message and link'));

    return h('section', { class: 'panel share', id: 'share', 'aria-labelledby': 'share-h' },
      h('h2', { id: 'share-h' }, 'Share a thought'),
      h('p', {}, 'Send a note and a link to this activity to someone. Your choices are not included, and there is no score. The person who opens the link starts the activity fresh.'),
      h('label', { for: 'share-note' }, 'Your note (optional)'),
      note,
      h('p', { class: 'small' }, 'Type, or use your keyboard’s microphone to dictate. A bare link is fine too.'),
      h('p', { class: 'small' }, 'If your note mentions a real person, think about whether they would be comfortable with you sharing it.'),
      h('p', { class: 'buttons' }, buttons),
      status,
      h('p', { class: 'small link-line' }, 'Link: ', h('a', { href: url }, url)),
      h('p', { class: 'small' }, 'This app never stores or sends your note. It goes only where you share it.'));
  }

  function fallbackCopy(text) {
    var ta = h('textarea', { 'aria-hidden': 'true', style: 'position:fixed;opacity:0' });
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    var ok = false;
    try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
    ta.remove();
    return ok;
  }

  function renderActivity(id) {
    var found = findActivity(id);
    if (!found) {
      setTitle('Not found');
      fill(view, 
        h('h1', {}, 'This activity isn’t available'),
        h('p', {}, 'It may not be out yet, or the link may be mistyped.'),
        h('p', {}, h('a', { class: 'button', href: '#/' }, 'Go to this week’s activity'), ' ', h('a', { href: '#/archive' }, 'Browse past activities')));
      return;
    }
    var a = found.activity;
    setTitle(a.title);
    fill(view, 
      h('p', { class: 'crumbs' }, h('a', { href: '#/' }, 'This week'), ' · ', h('a', { href: '#/archive' }, 'Past activities')),
      h('header', { class: 'activity-head' },
        h('p', {}, badge(a.topic), found.date ? h('span', { class: 'small date' }, ' Week of ' + longDate(found.date)) : null),
        h('h1', {}, a.title),
        reviewLine(a),
        a.hold ? h('p', { class: 'review draft' }, 'Held back: ' + a.hold) : null,
        h('p', {}, h('a', { href: '#share', class: 'small', onclick: function (e) { e.preventDefault(); document.getElementById('share').scrollIntoView(); document.getElementById('share-note').focus({ preventScroll: true }); } }, 'Share this activity'))),
      anchorCard(a),
      a.prompts.map(function (p, i) { return promptSection(p, i + 1, a.prompts.length); }),
      h('section', { class: 'panel end', 'aria-labelledby': 'end-h' },
        h('h2', { id: 'end-h' }, 'Before you go'),
        h('p', {}, 'There were no right answers here. If something stayed with you, it might be worth asking the person in your life what it’s like for them.'),
        awareness()),
      shareBox(a),
      h('p', {}, h('a', { href: '#/archive' }, 'Browse past activities')));
  }

  // ------------------------------------------------------------------ archive

  function renderArchive(topicFilter) {
    setTitle('Past activities');
    var rows;
    if (PREVIEW) {
      // The whole bank laid out on the calendar, as if every activity were reviewed and live.
      var rel = {};
      var all = scheduleOpts();
      all.today = Schedule.mondayOfWeek(CONFIG.START_DATE, DATA.activities.length);
      Schedule.released(all).forEach(function (r) { rel[r.activity.id] = r; });
      rows = DATA.activities.map(function (a) { return { activity: a, date: rel[a.id] ? rel[a.id].date : null }; });
    } else {
      rows = releasedList().slice().reverse();
    }
    var topics = DATA.topics.filter(function (t) { return rows.some(function (r) { return r.activity.topic === t.id; }); });
    if (topicFilter && !topicById[topicFilter]) topicFilter = null;
    var shown = rows.filter(function (r) { return !topicFilter || r.activity.topic === topicFilter; });

    var filters = topics.length > 1 ? h('nav', { class: 'filters', 'aria-label': 'Filter by topic' },
      [h('a', { href: '#/archive', 'aria-current': topicFilter ? null : 'page' }, 'All')].concat(topics.map(function (t) {
        return h('a', { href: '#/archive/' + t.id, 'aria-current': topicFilter === t.id ? 'page' : null }, t.badge);
      }))) : null;

    fill(view, 
      h('p', { class: 'crumbs' }, h('a', { href: '#/' }, 'This week')),
      h('h1', {}, 'Past activities'),
      h('p', {}, PREVIEW
        ? 'Preview: every activity in the repo, drafts included. The dates show when each would come out if every activity and topic were live; on the real site only reviewed activities in live topics are scheduled.'
        : 'Every activity released so far, newest first. They don’t expire: come back to any of them.'),
      filters,
      shown.length ? h('ul', { class: 'archive' }, shown.map(function (r) {
        var a = r.activity;
        return h('li', {}, h('a', { class: 'archive-item', href: '#/activity/' + a.id },
          h('span', { class: 'archive-title' }, a.title),
          h('span', { class: 'archive-meta' }, badge(a.topic),
            r.date ? ' Week of ' + longDate(r.date) : '',
            PREVIEW ? ' · ' + a.review + (a.hold ? ' · held back' : '') : '')));
      })) : h('p', {}, 'Nothing here yet. The first activity arrives on ' + longDate(CONFIG.START_DATE) + '.'));
  }

  // ------------------------------------------------------------------ about

  function renderAbout() {
    setTitle('About');
    var topicItems = DATA.topics.map(function (t) {
      return h('li', {}, h('strong', {}, t.name), t.family ? ': ' + t.family : '');
    });
    fill(view, 
      h('p', { class: 'crumbs' }, h('a', { href: '#/' }, 'This week')),
      h('h1', {}, 'About ' + CONFIG.NAME),
      h('section', { class: 'panel' },
        h('h2', {}, 'What this is'),
        h('p', {}, CONFIG.NAME + ' is a short weekly activity about how someone else may experience the world. It is for families, friends and colleagues who want to understand each other a little better. It is not a test, not advice, and not a way to diagnose anyone.'),
        h('p', {}, 'Each activity is built around one trustworthy source, such as a page from a national health agency or a peer-reviewed review, and says only what that source says. You can open the source from every activity.'),
        topicItems.length ? [h('p', {}, 'Topics so far:'), h('ul', {}, topicItems)] : null,
        h('p', {}, 'The people in the moments described are made up. They are never real people.')),
      h('section', { class: 'panel' },
        h('h2', {}, 'How activities are checked'),
        h('p', {}, 'Every activity is reviewed by the author for tone, fairness to its source, and fit before it appears. Activities say so with a short line: “Reviewed by the author, not by a clinician.” When someone with lived experience or a relevant professional has reviewed one, it says that instead.'),
        h('p', {}, 'Sources are rechecked at least twice a year. Spotted a problem? ', h('a', { href: CONFIG.ISSUES_URL, target: '_blank', rel: 'noopener' }, 'Tell us on GitHub'), '.')),
      reminderBox(),
      h('section', { class: 'panel' },
        h('h2', {}, 'Your privacy'),
        h('ul', { class: 'plain' },
          h('li', {}, 'There are no accounts, and nothing you choose or type is stored or sent anywhere.'),
          h('li', {}, 'A note you write to share stays in this page until you share it through your own messaging or e-mail app, or close the page.'),
          h('li', {}, 'The app keeps a copy of its own pages on your device so it works offline. It does not keep track of which activities you have done.'),
          h('li', {}, 'Visits to this site are counted with GoatCounter, which uses no cookies and does not identify you.'),
          h('li', {}, 'The weekly reminder adds an event to your own calendar. We do not collect your email or any other information.'))),
      h('section', { class: 'panel' },
        h('h2', {}, 'Not medical advice'),
        awareness()),
      h('section', { class: 'panel' },
        h('h2', {}, 'Licenses'),
        h('p', {}, 'Code is under the ', h('a', { href: 'https://opensource.org/license/mit', target: '_blank', rel: 'noopener' }, 'MIT License'),
          '. The activities and explanations are under ', h('a', { href: 'https://creativecommons.org/licenses/by/4.0/', target: '_blank', rel: 'noopener' }, 'CC BY 4.0'),
          '. The source code is on ', h('a', { href: CONFIG.REPO_URL, target: '_blank', rel: 'noopener' }, 'GitHub'), '.'),
        h('p', {}, CONFIG.NAME + ' is part of ', h('a', { href: 'https://areflectionofyou.github.io/' }, 'A Reflection of You'), '.')));
  }

  // ------------------------------------------------------------------ routing

  function route() {
    var hash = location.hash.replace(/^#\/?/, '');
    var parts = hash.split('/');
    if (parts[0] === 'activity' && parts[1]) renderActivity(decodeURIComponent(parts[1]));
    else if (parts[0] === 'archive') renderArchive(parts[1] || null);
    else if (parts[0] === 'about') renderAbout();
    else renderHome();
    focusHeading();
  }

  window.addEventListener('hashchange', route);

  if (PREVIEW) {
    var bar = document.getElementById('preview-bar');
    if (bar) {
      var input = h('input', { type: 'date', id: 'preview-date', value: today() });
      fill(bar, 
        h('strong', {}, 'Preview'), ' with drafts. Not published. ',
        h('label', { for: 'preview-date' }, 'Pretend today is '), input, ' ',
        h('button', {
          type: 'button', class: 'button small-button',
          onclick: function () { if (input.value) location.search = '?date=' + input.value; },
        }, 'Go'));
    }
  }

  route();

  if (!PREVIEW && 'serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('sw.js').catch(function () { /* offline support unavailable */ });
    });
  }
})();
