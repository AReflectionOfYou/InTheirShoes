/* In Their Shoes: the weekly schedule.
 *
 * Week 1 begins on CONFIG.START_DATE (a Monday). Each Monday after it releases one more
 * activity, worked out in the browser from the date alone: there is no server.
 *
 * Weeks take turns between the live topics in CONFIG.TOPIC_ORDER, and each topic's activities
 * come out in the order they appear in its file. If a topic has run out, the week goes to the
 * next topic that still has one. If every topic has run out, nothing new is released: the most
 * recent activity stays on the home page, labeled "From the archive", until more are added.
 *
 * Released activities keep their place as long as the bank never runs dry. If it does, activities
 * added later fill the empty weeks in order, so the archive can gain entries dated in the past.
 * Share links name an activity id, never a week, so they are not affected.
 */
(function (root) {
  'use strict';

  var DAY = 86400000;

  function parseIso(iso) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso));
    if (!m) throw new Error('Expected a date written YYYY-MM-DD, found: ' + iso);
    return Date.UTC(+m[1], +m[2] - 1, +m[3]) / DAY;
  }

  function toIso(dayNumber) {
    return new Date(dayNumber * DAY).toISOString().slice(0, 10);
  }

  // Today's date in the player's own time zone, as YYYY-MM-DD.
  function localToday(now) {
    var d = now || new Date();
    return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-');
  }

  function isMonday(iso) {
    return new Date(parseIso(iso) * DAY).getUTCDay() === 1;
  }

  // 0 in the first week, 1 in the second, ...; negative before the start date.
  function weekIndex(todayIso, startIso) {
    return Math.floor((parseIso(todayIso) - parseIso(startIso)) / 7);
  }

  function mondayOfWeek(startIso, week) {
    return toIso(parseIso(startIso) + 7 * week);
  }

  // The topic order actually used: the configured order, then any other topic in the data (so a
  // new topic is never silently skipped), keeping only topics that have activities.
  function topicOrder(activities, configured) {
    var present = [];
    activities.forEach(function (a) { if (present.indexOf(a.topic) < 0) present.push(a.topic); });
    var order = (configured || []).filter(function (t) { return present.indexOf(t) >= 0; });
    present.forEach(function (t) { if (order.indexOf(t) < 0) order.push(t); });
    return order;
  }

  // Every activity released up to and including the week of `today`, oldest first:
  // [{ week, date, activity }].
  function released(opts) {
    var activities = opts.activities;
    var now = weekIndex(opts.today, opts.start);
    if (now < 0) return [];
    var order = topicOrder(activities, opts.order);
    var queues = {};
    order.forEach(function (t) { queues[t] = activities.filter(function (a) { return a.topic === t; }); });
    var out = [];
    for (var w = 0; w <= now && order.length; w++) {
      var picked = null;
      for (var k = 0; k < order.length && !picked; k++) {
        var q = queues[order[(w + k) % order.length]];
        if (q.length) picked = q.shift();
      }
      if (!picked) break;
      out.push({ week: w, date: mondayOfWeek(opts.start, w), activity: picked });
    }
    return out;
  }

  // What the home page shows: { activity, week, date, repeat } or null before the start date or
  // with nothing released. `repeat` is true when no new activity was ready this week.
  function current(opts) {
    var list = released(opts);
    if (!list.length) return null;
    var last = list[list.length - 1];
    return { activity: last.activity, week: last.week, date: last.date, repeat: last.week < weekIndex(opts.today, opts.start) };
  }

  // How many weeks the bank covers, and the last Monday with a new activity.
  function runway(opts) {
    var n = opts.activities.length;
    return { weeks: n, lastNew: n ? mondayOfWeek(opts.start, n - 1) : null };
  }

  var Schedule = {
    parseIso: parseIso, toIso: toIso, localToday: localToday, isMonday: isMonday,
    weekIndex: weekIndex, mondayOfWeek: mondayOfWeek, topicOrder: topicOrder,
    released: released, current: current, runway: runway,
  };

  if (typeof module === 'object' && module.exports) module.exports = Schedule;
  else root.ITS_SCHEDULE = Schedule;
})(this);
