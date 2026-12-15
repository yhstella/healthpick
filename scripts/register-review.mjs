#!/usr/bin/env node
// 성주현이 "실제로 읽고 확인한" 글에만 의료 감수 기록(medicalReview)을 등록한다.
// 사용: node scripts/register-review.mjs --date 2026-10-24 <slug> [<slug> ...] [--dry-run]
// 해시는 사이트(src/lib/medical-review.ts)와 같은 함수로 계산한다.
// 등록 후 본문·제목·설명·tldr·FAQ·출처를 고치면 해시가 어긋나 감수 표시가 자동으로 사라진다.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { extractFrontmatter } from '@astrojs/markdown-remark';
import { articleFrontmatter } from './lib/article-frontmatter.mjs';
import { medicalContentHash } from '../src/lib/medical-review.ts';

const args = process.argv.slice(2);
const dry = args.includes('--dry-run');
const di = args.indexOf('--date');
const date = di >= 0 ? args[di + 1] : null;
const slugs = args.filter((a, i) => !a.startsWith('--') && i !== di + 1);
if (!/^\d{4}-\d{2}-\d{2}$/.test(date ?? '') || slugs.length === 0) {
  console.error('사용: node scripts/register-review.mjs --date YYYY-MM-DD <slug>... [--dry-run]');
  process.exit(2);
}

for (const slug of slugs) {
  const file = join('src/content/articles/health', `${slug}.md`);
  const src = readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
  const raw = extractFrontmatter(src);
  const fm = articleFrontmatter(src);
  if (fm.medical !== true) { console.error(`SKIP ${slug}: medical 아님`); continue; }
  const body = src.slice(src.indexOf(raw) + raw.length).replace(/^\n?---\n?/, '');
  const hash = medicalContentHash({
    medical: true, title: fm.title, description: fm.description,
    tldr: fm.tldr ?? [], faqs: fm.faqs ?? [], sources: fm.sources ?? [],
  }, body);
  const block = `medicalReview:\n  reviewer: sung-juhyun\n  reviewedAt: ${date}\n  contentHash: ${hash}\n`;
  const next = fm.medicalReview
    ? src.replace(/medicalReview:\n(?:  .*\n)+/, block)
    : src.replace(raw, raw.replace(/\n?$/, '\n') + block);
  console.log(`${dry ? 'DRY ' : 'OK  '}${slug}  ${hash.slice(0, 12)}`);
  if (!dry) writeFileSync(file, next, 'utf8');
}
