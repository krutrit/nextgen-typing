#!/usr/bin/env node
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { execSync } = require('node:child_process');

const indexPath = path.join(__dirname, '../index.html');

function resolveVersion() {
  if (process.env.RUN_NUM) {
    const sha = (process.env.GITHUB_SHA || '').slice(0, 7);
    return `v1.${process.env.RUN_NUM}${sha ? ` (${sha})` : ''}`;
  }
  try {
    const count = parseInt(execSync('git rev-list --count HEAD', { encoding: 'utf8' }).trim(), 10) + 1;
    const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, '.');
    return `v1.${count} (${dateStr})`;
  } catch (_) {
    return 'v1.0';
  }
}

const version = resolveVersion();
let html = fs.readFileSync(indexPath, 'utf8');
const pattern = /(id="app-version"[^>]*>)[^<]*(<\/span>)/;
if (!pattern.test(html)) {
  console.error('Could not find id="app-version" span in index.html');
  process.exit(1);
}
html = html.replace(pattern, `$1${version}$2`);
fs.writeFileSync(indexPath, html, 'utf8');
console.log('Stamped app-version:', version);
