#!/usr/bin/env node
/* In Their Shoes: check the content and build the data files.
 *
 *   node tools/build.js           check every rule, then write data/activities.js and data/preview.js
 *   node tools/build.js --check   check every rule and that the data files are up to date (CI)
 *
 * data/activities.js is what the published site serves: reviewed activities in live topics only.
 * data/preview.js holds everything, drafts included, for preview.html. It is never published.
 *
 * Every problem names the file, the activity and the field, and the build stops.
 */
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { parseYaml } = require('./yaml.js');
const Schedule = require('../js/schedule.js');
const CONFIG = require('../js/config.js');

const ROOT = path.join(__dirname, '..');
const REVIEW = ['draft', 'author-reviewed', 'expert-reviewed'];
const KINDS = ['scene', 'statement'];
const MAX_SOURCE_AGE_DAYS = 365;
// Words that would turn an activity into a quiz or break the guardrails.
const BANNED = [/\bcorrect answer\b/i, /\bwrong answer\b/i, /\bsuperpower/i, /\bscore\b/i];

function readYaml(rel) {
  return parseYaml(fs.readFileSync(path.join(ROOT, rel), 'utf8'), rel);
}

function load() {
  const topics = readYaml('content/topics.yml');
  const sources = readYaml('content/sources.yml');
  const dir = path.join(ROOT, 'content/activities');
  const files = fs.readdirSync(dir).filter((f) => f.endsWith('.yml')).sort();
  const activities = [];
  for (const f of files) {
    const rel = `content/activities/${f}`;
    for (const a of readYaml(rel) || []) activities.push({ ...a, _file: rel });
  }
  return { topics, sources, activities };
}

const isText = (v) => typeof v === 'string' && v.trim() !== '';
const isIso = (v) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);

/* Returns a list of problems; an empty list means the content follows every rule. */
function check({ topics, sources, activities }, today) {
  const problems = [];
  const todayN = Schedule.parseIso(today);

  // Topics
  const topicIds = new Set();
  (topics || []).forEach((t, i) => {
    const where = `content/topics.yml: topic ${t && t.id ? t.id : `#${i + 1}`}`;
    if (!t || !isText(t.id)) return problems.push(`${where}: id: missing`);
    if (topicIds.has(t.id)) problems.push(`${where}: id: used twice`);
    topicIds.add(t.id);
    for (const k of ['badge', 'name']) if (!isText(t[k])) problems.push(`${where}: ${k}: missing`);
    if (typeof t.live !== 'boolean') problems.push(`${where}: live: must be true or false`);
  });

  // Sources
  const sourceById = new Map();
  (sources || []).forEach((s, i) => {
    const where = `content/sources.yml: source ${s && s.id ? s.id : `#${i + 1}`}`;
    if (!s || !isText(s.id)) return problems.push(`${where}: id: missing`);
    if (sourceById.has(s.id)) problems.push(`${where}: id: used twice`);
    sourceById.set(s.id, s);
    for (const k of ['title', 'publisher', 'date']) if (!isText(s[k])) problems.push(`${where}: ${k}: missing`);
    if (!isText(s.url) || !/^https:\/\//.test(s.url)) problems.push(`${where}: url: must be an https:// link`);
    if (!isIso(s.checked)) problems.push(`${where}: checked: must be a date written YYYY-MM-DD`);
    if (!['yes', 'partial'].includes(s.verified)) problems.push(`${where}: verified: must be yes or partial`);
  });

  // A cited source must exist and have been checked within the last 12 months.
  function cite(ref, where, field) {
    if (!ref || !isText(ref.source)) return problems.push(`${where}: ${field}.source: missing`);
    if (!isText(ref.section)) problems.push(`${where}: ${field}.section: missing (name the section or page of the source)`);
    const s = sourceById.get(ref.source);
    if (!s) return problems.push(`${where}: ${field}.source: unknown source id "${ref.source}" (add it to content/sources.yml)`);
    if (isIso(s.checked) && todayN - Schedule.parseIso(s.checked) > MAX_SOURCE_AGE_DAYS) {
      problems.push(`${where}: ${field}.source: "${s.id}" was last checked ${s.checked}, more than 12 months ago (recheck it and update its checked date)`);
    }
  }

  const activityIds = new Set();
  const promptIds = new Set();
  activities.forEach((a, i) => {
    const where = `${a._file}: ${isText(a.id) ? a.id : `activity #${i + 1}`}`;
    if (!isText(a.id)) problems.push(`${where}: id: missing`);
    else if (activityIds.has(a.id)) problems.push(`${where}: id: used twice`);
    else if (!/^[a-z][a-z0-9-]*$/.test(a.id)) problems.push(`${where}: id: use lowercase letters, digits and dashes only`);
    activityIds.add(a.id);
    if (!topicIds.has(a.topic)) problems.push(`${where}: topic: unknown topic "${a.topic}"`);
    for (const k of ['title', 'summary']) if (!isText(a[k])) problems.push(`${where}: ${k}: missing`);

    if (!Array.isArray(a.anchors) || !a.anchors.length) problems.push(`${where}: anchors: missing (every activity needs an anchor source)`);
    else a.anchors.forEach((ref, j) => cite(ref, where, `anchors[${j + 1}]`));

    if (!('review' in a) || a.review === null || a.review === '') problems.push(`${where}: review: missing (draft, author-reviewed or expert-reviewed)`);
    else if (!REVIEW.includes(a.review)) problems.push(`${where}: review: must be draft, author-reviewed or expert-reviewed, found "${a.review}"`);
    else if (a.review !== 'draft' && !isText(a.reviewed_by)) problems.push(`${where}: reviewed_by: say who reviewed it`);
    if (!isIso(a.checked)) problems.push(`${where}: checked: must be a date written YYYY-MM-DD`);
    else if (todayN - Schedule.parseIso(a.checked) > MAX_SOURCE_AGE_DAYS) problems.push(`${where}: checked: ${a.checked} is more than 12 months ago (recheck the anchors)`);
    if ('hold' in a && !isText(a.hold)) problems.push(`${where}: hold: give the reason, or remove the line`);

    if (!Array.isArray(a.prompts) || a.prompts.length < 3 || a.prompts.length > 4) problems.push(`${where}: prompts: needs 3 or 4 prompts`);
    (a.prompts || []).forEach((p, j) => {
      const pw = `${where}: prompts[${j + 1}]${p && isText(p.id) ? ` (${p.id})` : ''}`;
      if (!p || !isText(p.id)) problems.push(`${pw}: id: missing`);
      else if (promptIds.has(p.id)) problems.push(`${pw}: id: used twice`);
      else promptIds.add(p.id);
      if (!KINDS.includes(p && p.kind)) problems.push(`${pw}: kind: must be scene or statement`);
      if (!isText(p && p.text)) problems.push(`${pw}: text: missing`);
      if (!Array.isArray(p && p.based_on) || !p.based_on.length) problems.push(`${pw}: based_on: missing (name the source and section this prompt rests on)`);
      else p.based_on.forEach((ref, k) => cite(ref, pw, `based_on[${k + 1}]`));
      if ('discuss' in (p || {}) && p.discuss !== null && !isText(p.discuss)) problems.push(`${pw}: discuss: must be text`);
      const rs = p && p.responses;
      if (!Array.isArray(rs) || rs.length < 3 || rs.length > 4) problems.push(`${pw}: responses: needs 3 or 4 responses`);
      (rs || []).forEach((r, k) => {
        for (const f of ['text', 'helps', 'limits', 'their_side', 'anchor_says']) {
          if (!isText(r && r[f])) problems.push(`${pw}: responses[${k + 1}].${f}: missing`);
        }
      });
    });

    const all = JSON.stringify(a);
    for (const re of BANNED) if (re.test(all)) problems.push(`${where}: wording: "${all.match(re)[0]}" turns it into a quiz or breaks a guardrail`);
  });

  return problems;
}

function served(topics, a) {
  const t = topics.find((x) => x.id === a.topic);
  return !!(t && t.live) && a.review !== 'draft' && !a.hold;
}

function strip(a) {
  const { _file, ...rest } = a;
  return rest;
}

/* The two data files, as text. */
function render(content, { preview }) {
  const activities = content.activities.filter((a) => preview || served(content.topics, a)).map(strip);
  const topicIds = new Set(activities.map((a) => a.topic));
  const topics = content.topics.filter((t) => preview || (t.live && topicIds.has(t.id)));
  const cited = new Set();
  activities.forEach((a) => {
    a.anchors.forEach((r) => cited.add(r.source));
    a.prompts.forEach((p) => p.based_on.forEach((r) => cited.add(r.source)));
  });
  const sources = content.sources.filter((s) => cited.has(s.id)).map(({ notes, verified, ...s }) => s);
  const data = { preview: !!preview, topics, sources, activities };
  const head = preview
    ? '// Generated by tools/build.js from content/. Every activity, drafts included, for preview.html. Never published.\n'
    : '// Generated by tools/build.js from content/. Reviewed activities in live topics only: this is what the site serves.\n';
  return `${head}window.ITS_DATA = ${JSON.stringify(data, null, 2)};\n`;
}

function summary(content, today) {
  const lines = [];
  for (const t of content.topics) {
    const mine = content.activities.filter((a) => a.topic === t.id);
    const count = (r) => mine.filter((a) => a.review === r).length;
    lines.push(`  ${t.badge}${t.live ? '' : ' (not live)'}: ${mine.length} activities, ${count('draft')} draft, ${count('author-reviewed')} author-reviewed, ${count('expert-reviewed')} expert-reviewed${mine.some((a) => a.hold) ? `, ${mine.filter((a) => a.hold).length} held back` : ''}`);
  }
  const live = content.activities.filter((a) => served(content.topics, a));
  const runway = Schedule.runway({ activities: live, start: CONFIG.START_DATE });
  lines.push(`  Served on the site: ${live.length} activities, enough for ${runway.weeks} week${runway.weeks === 1 ? '' : 's'} from ${CONFIG.START_DATE}${runway.lastNew ? ` (last new one ${runway.lastNew})` : ''}.`);
  if (Schedule.weekIndex(today, CONFIG.START_DATE) >= live.length && Schedule.weekIndex(today, CONFIG.START_DATE) >= 0) {
    lines.push('  Note: the bank has run out; the home page is showing a repeat, labeled "From the archive".');
  }
  return lines.join('\n');
}

function configProblems() {
  return Schedule.isMonday(CONFIG.START_DATE) ? [] : [`js/config.js: START_DATE: ${CONFIG.START_DATE} is not a Monday`];
}

function main(argv) {
  const checkOnly = argv.includes('--check');
  const today = Schedule.localToday();
  let content;
  try {
    content = load();
  } catch (e) {
    console.error(`Could not read the content: ${e.message}`);
    return 1;
  }
  const problems = [...configProblems(), ...check(content, today)];
  if (problems.length) {
    console.error(`Found ${problems.length} problem${problems.length === 1 ? '' : 's'}:`);
    for (const p of problems) console.error(`  - ${p}`);
    return 1;
  }
  const files = { 'data/activities.js': render(content, { preview: false }), 'data/preview.js': render(content, { preview: true }) };
  if (checkOnly) {
    const stale = Object.keys(files).filter((f) => !fs.existsSync(path.join(ROOT, f)) || fs.readFileSync(path.join(ROOT, f), 'utf8') !== files[f]);
    if (stale.length) {
      console.error(`Out of date: ${stale.join(', ')}. Run "node tools/build.js" and commit the result.`);
      return 1;
    }
    console.log(`Content follows every rule and the data files are up to date.\n${summary(content, today)}`);
    return 0;
  }
  for (const [f, text] of Object.entries(files)) fs.writeFileSync(path.join(ROOT, f), text);
  console.log(`Content follows every rule. Wrote ${Object.keys(files).join(' and ')}.\n${summary(content, today)}`);
  return 0;
}

module.exports = { load, check, render, served };
if (require.main === module) process.exitCode = main(process.argv.slice(2));
