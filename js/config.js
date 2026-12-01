/* In Their Shoes: settings.
 *
 * Everything that might change about the app as a whole lives here, so a rename or a new launch
 * date is one edit. (The page titles in index.html and preview.html and the names in
 * manifest.webmanifest repeat NAME for link previews and home-screen installs; `npm test` fails
 * if they stop matching this file, and says where.)
 */
(function (root) {
  'use strict';

  var CONFIG = {
    // The app's name, shown on every page and in shared messages and calendar reminders.
    NAME: 'In Their Shoes',
    TAGLINE: 'A few minutes a week to see the world the way someone else might.',

    // The published home page. Reminders point here (always "this week"); share links add
    // #/activity/<id> so they keep pointing at one activity.
    URL: 'https://areflectionofyou.github.io/InTheirShoes/',

    // Problem reports and ideas open a new issue in this repo.
    ISSUES_URL: 'https://github.com/AReflectionOfYou/InTheirShoes/issues/new',
    REPO_URL: 'https://github.com/AReflectionOfYou/InTheirShoes',

    // Week 1 starts on this Monday. A new activity appears every Monday after it, in the
    // player's own time zone. Must be a Monday, written YYYY-MM-DD. Set the real date at launch.
    START_DATE: '2027-01-04',

    // With more than one live topic, weeks take turns in this order: ADHD, then dyslexia, then
    // ADHD again, and so on. A topic only takes part once it is marked live in
    // content/topics.yml and has reviewed activities.
    TOPIC_ORDER: ['adhd', 'dyslexia'],

    // Times offered for the weekly calendar reminder (24-hour clock). The first is the default.
    REMINDER_TIMES: [
      { label: 'Morning, 9:00 AM', time: '09:00' },
      { label: 'Noon, 12:00 PM', time: '12:00' },
      { label: 'Evening, 7:00 PM', time: '19:00' },
    ],

    // Shown at the end of every activity and on the About page.
    AWARENESS_NOTE: 'This is for awareness and conversation, not medical advice or a diagnosis. For questions about a condition, talk with a health care professional.',

    SHARE_STARTER: "This week's activity made me think...",
  };

  if (typeof module === 'object' && module.exports) module.exports = CONFIG;
  else root.ITS_CONFIG = CONFIG;
})(this);
