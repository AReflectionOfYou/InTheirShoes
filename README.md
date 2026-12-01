# In Their Shoes

A few minutes a week to see the world the way someone else might. Part of [A Reflection of You](https://areflectionofyou.github.io/), in the **Understanding Each Other** group.

Each Monday brings one short activity about how someone may experience the world, starting with ADHD and then dyslexia. Every activity is built on one trustworthy source and says only what that source says. You read a few everyday moments, choose any responses that fit, and see what each might help with, where it might not, and how it might look from the other person's side. There are no right answers and no score. At the end you can share a thought and a link with someone.

It is for awareness and conversation, not medical advice or a diagnosis. For questions about a condition, talk with a health care professional.

## Status: in review, not yet published

Every activity is a draft. The site publishes itself once at least one activity is marked reviewed (see Launching).

## Reviewing activities

See [content/README.md](content/README.md). In short: in GitHub Desktop choose **Repository > Show in Finder**, double-click **`preview.html`**, read, and mark each activity `author-reviewed` in its file in `content/activities/`.

## How it works

- **Plain static site.** HTML, CSS and JavaScript, no framework and nothing to install. Works offline once loaded, and can be added to a phone's home screen.
- **Content is data.** Activities are YAML files in `content/`. `node tools/build.js` checks every rule and writes two files: `data/activities.js` (reviewed activities in live topics: what the site serves) and `data/preview.js` (everything, for `preview.html`, never published).
- **Weekly schedule, computed in the browser.** Week 1 starts on `START_DATE` in [js/config.js](js/config.js), a Monday. A new activity appears each Monday after that, in the player's own time zone. With more than one live topic, weeks take turns in the order of `TOPIC_ORDER`. When the bank runs out, the most recent activity stays up, labeled "From the archive".
- **Share links** name one activity (`#/activity/adhd-001`), so they keep working after the week is over. The person who opens one starts it fresh.
- **Weekly reminder.** "Remind me each week" builds a calendar file in the browser with a repeating Monday event. Nothing is sent anywhere.
- **The name** lives in [js/config.js](js/config.js). The page titles and the manifest repeat it for link previews and home-screen installs, and `npm test` fails if they stop matching.

## Privacy

No accounts, no cookies, no data collection. Notes written to share are never stored or sent by the app. The app does not track which activities someone has done. Visits are counted with GoatCounter, which uses no cookies and does not identify anyone, as on the other A Reflection of You sites.

## Launching

1. **Enough reviewed activities.** Aim for at least 8 (about two months of Mondays) before launch.
2. **Set `START_DATE`** in `js/config.js` to the launch Monday.
3. **One-time GitHub setting:** **Settings > Pages**, set the source to **GitHub Actions**.
4. **Make a topic live** with `live: true` in `content/topics.yml` (ADHD is; dyslexia is not yet).
5. Change the app's card on the A Reflection of You home page from "Coming soon" to live, with its link.

The **Check and publish** workflow runs the tests on every push, and on `main` publishes the site once there is a reviewed activity to serve.

## Sources

[content/sources.yml](content/sources.yml) lists every source with its link and the date it was checked. **Recheck every source at least twice a year**, and whenever a new edition of a consensus statement or definition appears (the World Federation of ADHD statement was updated in November 2026). The build refuses any activity that relies on a source checked more than 12 months ago.

## Tests

`npm test` (Node 20 or later): the weekly schedule, the calendar file, every content rule, that the data files match the content, that drafts and non-live topics never reach the published data, that the published site leaves out the preview and the content, and that every file the offline cache lists exists.

## Credits

The calendar-file code and the YAML reader are adapted from [FablesCore](https://github.com/Collegeville/FablesCore) and [InsightFables](https://github.com/Collegeville/InsightFables) (MIT, © 2026 Michael A. Heroux).

## License

Code is under the [MIT License](LICENSE). The activities, explanations and other written content are under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/); see [LICENSE-CONTENT](LICENSE-CONTENT). © 2026 Michael A. Heroux.

## Image policy

No photos or likenesses of any real person, living or dead, appear in this repo or on anything built from it. This app uses no photos at all. All images are created together with Claude, so Michael A. Heroux owns them and they are licensed CC BY 4.0. Future contributors, including AI coding sessions, must follow this policy.
