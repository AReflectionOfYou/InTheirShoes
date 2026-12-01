/* In Their Shoes: the weekly calendar reminder.
 *
 * Builds a small calendar file (RFC 5545) in the browser: one event that repeats every Monday,
 * at a floating local time (no time zone), so it lands at the same clock time wherever the
 * person is. It links to the home page, which always shows this week's activity. Nothing is
 * sent anywhere; the person's own calendar app does the reminding.
 *
 * Adapted from FablesCore's daily reminder (https://github.com/Collegeville/FablesCore, MIT,
 * (c) 2026 Michael A. Heroux), with semicolons escaped as the standard requires.
 */
(function (root) {
  'use strict';

  var CRLF = '\r\n';

  // Escape text values: backslash, semicolon, comma and new lines.
  function icsText(s) {
    return String(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
  }

  function utf8Length(s) {
    return typeof TextEncoder !== 'undefined' ? new TextEncoder().encode(s).length : unescape(encodeURIComponent(s)).length;
  }

  // Lines longer than 75 bytes continue on the next line after a single space.
  function fold(line) {
    if (utf8Length(line) <= 75) return line;
    var parts = [];
    var current = '';
    var n = 0;
    for (var i = 0; i < line.length; i++) {
      var ch = line[i];
      // Keep surrogate pairs (emoji and the like) together.
      if (/[\uD800-\uDBFF]/.test(ch) && i + 1 < line.length) { ch += line[i + 1]; i++; }
      var k = utf8Length(ch);
      if (n + k > (parts.length ? 74 : 75)) { parts.push(current); current = ''; n = 0; }
      current += ch;
      n += k;
    }
    parts.push(current);
    return parts.join(CRLF + ' ');
  }

  function stamp(now) {
    return now.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  }

  function randomId() {
    if (root.crypto && root.crypto.randomUUID) return root.crypto.randomUUID();
    return 'r' + Math.random().toString(36).slice(2) + Date.now().toString(36);
  }

  /* opts: { name, url, firstMonday (YYYY-MM-DD), time ('09:00'), now (Date), uid (optional) } */
  function weeklyReminder(opts) {
    var now = opts.now || new Date();
    var date = opts.firstMonday.replace(/-/g, '');
    var hm = opts.time.split(':').map(Number);
    var start = String(hm[0]).padStart(2, '0') + String(hm[1]).padStart(2, '0') + '00';
    var endMin = Math.min(hm[0] * 60 + hm[1] + 15, 23 * 60 + 59);
    var end = String(Math.floor(endMin / 60)).padStart(2, '0') + String(endMin % 60).padStart(2, '0') + '00';
    var title = opts.name + ': a new activity is ready';
    var description = 'A new ' + opts.name + ' activity is ready. It takes a few minutes, and you can come back to it during the week. ' + opts.url;
    var lines = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//A Reflection of You//' + opts.name + '//EN',
      'CALSCALE:GREGORIAN',
      'METHOD:PUBLISH',
      'BEGIN:VEVENT',
      'UID:' + (opts.uid || randomId()) + '@areflectionofyou.github.io',
      'DTSTAMP:' + stamp(now),
      'DTSTART:' + date + 'T' + start,
      'DTEND:' + date + 'T' + end,
      'RRULE:FREQ=WEEKLY;BYDAY=MO',
      'SUMMARY:' + icsText(title),
      'DESCRIPTION:' + icsText(description),
      'URL:' + opts.url,
      'TRANSP:TRANSPARENT',
      'BEGIN:VALARM',
      'ACTION:DISPLAY',
      'DESCRIPTION:' + icsText(title),
      'TRIGGER:PT0M',
      'END:VALARM',
      'END:VEVENT',
      'END:VCALENDAR',
    ];
    return lines.map(fold).join(CRLF) + CRLF;
  }

  var Ics = { weeklyReminder: weeklyReminder, icsText: icsText, fold: fold };

  if (typeof module === 'object' && module.exports) module.exports = Ics;
  else root.ITS_ICS = Ics;
})(this);
