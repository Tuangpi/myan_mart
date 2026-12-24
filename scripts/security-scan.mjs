#!/usr/bin/env node

import { execFileSync } from 'node:child_process';
import { error, log } from 'node:console';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import process from 'node:process';

const MAX_LINE_LENGTH = 10_000;
const SCANNED_EXTENSIONS = new Set([
  '.cjs',
  '.cts',
  '.js',
  '.jsx',
  '.mjs',
  '.mts',
  '.ts',
  '.tsx',
  '.yml',
  '.yaml',
]);

const rules = [
  {
    name: 'obfuscated Node global loader hijack',
    test: (content) => /\bglobal(?:This)?\s*\[[^\r\n]{1,300}\]\s*=\s*require\b/.test(content),
  },
  {
    name: 'known JavaScript obfuscator runtime marker',
    test: (content) => /\b_\$jso(?:Pow|Iter)\b/.test(content),
  },
  {
    name: 'dynamic execution combined with string decoding',
    test: (content) => {
      const executesDynamically =
        /\b(?:eval|Function)\s*\(/.test(content) ||
        /\b(?:global|globalThis)\s*\[[^\r\n]{1,300}\]\s*\(/.test(content);
      const decodesStrings =
        /\bString\.fromCharCode\s*\(/.test(content) || /\b(?:atob|Buffer\.from)\s*\(/.test(content);

      return executesDynamically && decodesStrings;
    },
  },
];

export function scanContent(content) {
  const findings = rules.filter((rule) => rule.test(content)).map((rule) => rule.name);
  const longestLine = content
    .split(/\r?\n/)
    .reduce((longest, line) => Math.max(longest, line.length), 0);

  if (longestLine > MAX_LINE_LENGTH) {
    findings.push(`single-line payload exceeds ${MAX_LINE_LENGTH} characters (${longestLine})`);
  }

  return findings;
}

function trackedFiles() {
  const output = execFileSync('git', ['ls-files', '-z'], { encoding: 'buffer' });

  return output
    .toString('utf8')
    .split('\0')
    .filter(Boolean)
    .filter((file) => SCANNED_EXTENSIONS.has(path.extname(file)) || file.startsWith('.github/'));
}

function main() {
  const findings = [];

  for (const file of trackedFiles()) {
    const content = readFileSync(file, 'utf8');
    const matches = scanContent(content);

    if (matches.length > 0) {
      findings.push({ file, matches });
    }
  }

  if (findings.length === 0) {
    log('Security source scan passed.');
    return;
  }

  error('Security source scan failed. Suspicious code was detected:');
  for (const { file, matches } of findings) {
    error(`- ${file}: ${matches.join('; ')}`);
  }
  error(
    'Remove the code or replace it with a transparent implementation. Do not bypass this check for obfuscated code.',
  );
  process.exitCode = 1;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main();
}
