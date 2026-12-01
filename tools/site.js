#!/usr/bin/env node
/* In Their Shoes: copy the published site into dist/.
 *
 *   node tools/site.js            build dist/ (what GitHub Pages serves)
 *   node tools/site.js --ready    exit 0 only if the site has at least one activity to serve
 *
 * The preview (preview.html, data/preview.js), the content sources, tools and tests are never
 * published, so drafts never reach the site.
 */
'use strict';

const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const PUBLISH = ['index.html', 'manifest.webmanifest', 'sw.js', 'LICENSE', 'LICENSE-CONTENT', 'css', 'js', 'icons', 'data/activities.js'];
const NEVER = ['preview.html', 'data/preview.js', 'content', 'tools', 'test'];

function servedCount() {
  const text = fs.readFileSync(path.join(ROOT, 'data/activities.js'), 'utf8');
  const json = text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1);
  return JSON.parse(json).activities.length;
}

function buildSite(out = path.join(ROOT, 'dist')) {
  fs.rmSync(out, { recursive: true, force: true });
  for (const rel of PUBLISH) {
    const from = path.join(ROOT, rel);
    const to = path.join(out, rel);
    fs.mkdirSync(path.dirname(to), { recursive: true });
    fs.cpSync(from, to, { recursive: true });
  }
  return out;
}

module.exports = { buildSite, servedCount, PUBLISH, NEVER };

if (require.main === module) {
  if (process.argv.includes('--ready')) {
    const n = servedCount();
    console.log(n ? `${n} reviewed activit${n === 1 ? 'y' : 'ies'} to serve.` : 'No reviewed activities yet: nothing to publish.');
    process.exitCode = n ? 0 : 1;
  } else {
    console.log(`Built ${path.relative(ROOT, buildSite())}/`);
  }
}
