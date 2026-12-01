'use strict';
// npm test (Node 20 or later)

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const Schedule = require('../js/schedule.js');
const Ics = require('../js/ics.js');
const CONFIG = require('../js/config.js');
const { load, check, render } = require('../tools/build.js');
const { buildSite } = require('../tools/site.js');

const ROOT = path.join(__dirname, '..');
const TODAY = '2026-12-01';
const act = (id, topic) => ({ id, topic });

// ------------------------------------------------------------------ schedule

test('schedule: nothing before the start date, one new activity each Monday after', () => {
  const activities = [act('a1', 'adhd'), act('a2', 'adhd'), act('a3', 'adhd')];
  const base = { activities, order: ['adhd'], start: '2027-01-04' };
  assert.equal(Schedule.current({ ...base, today: '2027-01-03' }), null);
  assert.equal(Schedule.current({ ...base, today: '2027-01-04' }).activity.id, 'a1');
  assert.equal(Schedule.current({ ...base, today: '2027-01-10' }).activity.id, 'a1');
  assert.equal(Schedule.current({ ...base, today: '2027-01-11' }).activity.id, 'a2');
  assert.deepEqual(Schedule.released({ ...base, today: '2027-01-18' }).map((r) => [r.activity.id, r.date]),
    [['a1', '2027-01-04'], ['a2', '2027-01-11'], ['a3', '2027-01-18']]);
});

test('schedule: topics take turns, and a topic that runs out passes its week on', () => {
  const activities = [act('a1', 'adhd'), act('a2', 'adhd'), act('a3', 'adhd'), act('d1', 'dyslexia')];
  const ids = Schedule.released({ activities, order: ['adhd', 'dyslexia'], start: '2027-01-04', today: '2027-02-01' }).map((r) => r.activity.id);
  assert.deepEqual(ids, ['a1', 'd1', 'a2', 'a3']);
});

test('schedule: when the bank runs out, the latest stays up, marked as a repeat', () => {
  const activities = [act('a1', 'adhd'), act('a2', 'adhd')];
  const cur = Schedule.current({ activities, order: ['adhd'], start: '2027-01-04', today: '2027-03-01' });
  assert.equal(cur.activity.id, 'a2');
  assert.equal(cur.repeat, true);
  assert.equal(Schedule.current({ activities, order: ['adhd'], start: '2027-01-04', today: '2027-01-11' }).repeat, false);
});

test('schedule: a topic missing from the configured order is still included', () => {
  assert.deepEqual(Schedule.topicOrder([act('x', 'new'), act('a', 'adhd')], ['adhd']), ['adhd', 'new']);
});

test('config: the start date is a Monday, and the name matches the pages and manifest', () => {
  assert.ok(Schedule.isMonday(CONFIG.START_DATE), `${CONFIG.START_DATE} is not a Monday`);
  for (const f of ['index.html', 'preview.html']) {
    const html = fs.readFileSync(path.join(ROOT, f), 'utf8');
    assert.ok(html.includes(`<title>${CONFIG.NAME}`), `${f}: <title> should start with "${CONFIG.NAME}" (js/config.js NAME)`);
  }
  const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'manifest.webmanifest'), 'utf8'));
  assert.equal(manifest.name, CONFIG.NAME, 'manifest.webmanifest: name should match js/config.js NAME');
});

// ------------------------------------------------------------------ calendar reminder

test('reminder: a weekly Monday event at a floating local time, linking home', () => {
  const text = Ics.weeklyReminder({ name: 'In Their Shoes', url: CONFIG.URL, firstMonday: '2027-01-04', time: '09:00', now: new Date('2026-12-01T12:00:00Z'), uid: 'test' });
  const lines = text.split('\r\n');
  assert.ok(text.endsWith('\r\n'));
  assert.ok(lines.includes('DTSTART:20270104T090000'), 'floating start, no Z and no TZID');
  assert.ok(lines.includes('DTEND:20270104T091500'));
  assert.ok(lines.includes('RRULE:FREQ=WEEKLY;BYDAY=MO'));
  assert.ok(lines.includes('UID:test@areflectionofyou.github.io'));
  assert.ok(lines.includes('DTSTAMP:20261201T120000Z'));
  assert.ok(lines.includes('SUMMARY:In Their Shoes: a new activity is ready'));
  assert.ok(lines.includes(`URL:${CONFIG.URL}`));
  assert.ok(!/TZID|DTSTART:[^\r]*Z/.test(text));
  for (const l of lines) assert.ok(Buffer.byteLength(l) <= 75, `line too long: ${l}`);
});

test('reminder: text values escape commas, semicolons and backslashes', () => {
  assert.equal(Ics.icsText('a;b,c\\d\ne'), 'a\\;b\\,c\\\\d\\ne');
});

// ------------------------------------------------------------------ content rules

test('content: the repo content follows every rule', () => {
  assert.deepEqual(check(load(), TODAY), []);
});

test('content: the committed data files match the content', () => {
  const content = load();
  assert.equal(fs.readFileSync(path.join(ROOT, 'data/activities.js'), 'utf8'), render(content, { preview: false }), 'run node tools/build.js');
  assert.equal(fs.readFileSync(path.join(ROOT, 'data/preview.js'), 'utf8'), render(content, { preview: true }), 'run node tools/build.js');
});

function fixture() {
  const content = load();
  return JSON.parse(JSON.stringify(content));
}

test('checks: an activity with no anchor fails, naming the activity and field', () => {
  const c = fixture();
  delete c.activities[0].anchors;
  assert.ok(check(c, TODAY).some((p) => p.includes(`${c.activities[0].id}: anchors: missing`)));
});

test('checks: an unknown source id fails', () => {
  const c = fixture();
  c.activities[0].anchors[0].source = 'no-such-source';
  assert.ok(check(c, TODAY).some((p) => p.includes('anchors[1].source: unknown source id "no-such-source"')));
});

test('checks: a missing review field fails', () => {
  const c = fixture();
  delete c.activities[1].review;
  assert.ok(check(c, TODAY).some((p) => p.includes(`${c.activities[1].id}: review: missing`)));
});

test('checks: an anchor checked more than 12 months ago fails', () => {
  const c = fixture();
  const id = c.activities[0].anchors[0].source;
  c.sources.find((s) => s.id === id).checked = '2025-11-01';
  assert.ok(check(c, TODAY).some((p) => p.includes(`"${id}" was last checked 2025-11-01, more than 12 months ago`)));
});

test('checks: a reviewed activity must say who reviewed it', () => {
  const c = fixture();
  c.activities[0].review = 'author-reviewed';
  c.activities[0].reviewed_by = '';
  assert.ok(check(c, TODAY).some((p) => p.includes('reviewed_by')));
});

// ------------------------------------------------------------------ what gets published

function dataOf(text) {
  return JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1));
}

test('published data: drafts, held activities and topics that are not live are left out', () => {
  const c = fixture();
  const adhd = c.activities.filter((a) => a.topic === 'adhd');
  adhd[0].review = 'author-reviewed';
  adhd[0].reviewed_by = 'Mike Heroux';
  adhd[1].review = 'author-reviewed';
  adhd[1].reviewed_by = 'Mike Heroux';
  adhd[1].hold = 'waiting for a source';
  c.activities.filter((a) => a.topic === 'dyslexia').forEach((a) => { a.review = 'author-reviewed'; a.reviewed_by = 'Mike Heroux'; });
  const live = dataOf(render(c, { preview: false }));
  assert.deepEqual(live.activities.map((a) => a.id), [adhd[0].id]);
  assert.deepEqual(live.topics.map((t) => t.id), ['adhd']);
  assert.equal(live.preview, false);
  const all = dataOf(render(c, { preview: true }));
  assert.equal(all.activities.length, c.activities.length);
});

test('published site: leaves out the preview, the content and the tools', () => {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'its-site-'));
  buildSite(out);
  for (const f of ['preview.html', 'data/preview.js', 'content', 'tools', 'test']) assert.ok(!fs.existsSync(path.join(out, f)), `${f} must not be published`);
  for (const f of ['index.html', 'js/app.js', 'data/activities.js', 'sw.js', 'icons/icon-512.png']) assert.ok(fs.existsSync(path.join(out, f)), `${f} should be published`);
  fs.rmSync(out, { recursive: true, force: true });
});

test('offline: every file the service worker caches exists', () => {
  const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
  const list = JSON.parse(sw.slice(sw.indexOf('[', sw.indexOf('SHELL')), sw.indexOf(']', sw.indexOf('SHELL')) + 1).replace(/'/g, '"'));
  for (const f of list) if (f !== './') assert.ok(fs.existsSync(path.join(ROOT, f)), `sw.js caches ${f}, which does not exist`);
});
