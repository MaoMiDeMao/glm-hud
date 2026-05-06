#!/usr/bin/env node

import https from 'https';
import fs from 'fs';
import path from 'path';

const CACHE_FILE = '/tmp/glm-usage-hud.txt';
const LOCK_FILE = '/tmp/glm-usage-hud.lock';

const baseUrl = process.env.ANTHROPIC_BASE_URL || '';
const authToken = process.env.ANTHROPIC_AUTH_TOKEN || '';

if (!authToken || !baseUrl) {
  process.exit(1);
}

const parsedBaseUrl = new URL(baseUrl);
const baseDomain = `${parsedBaseUrl.protocol}//${parsedBaseUrl.host}`;
const quotaLimitUrl = `${baseDomain}/api/monitor/usage/quota/limit`;

function makeBar(percentage) {
  const filled = Math.round(percentage / 10);
  return '█'.repeat(filled) + '░'.repeat(10 - filled);
}

function formatPercentage(pct) {
  if (pct >= 80) return `${pct}%`;
  return `${pct}%`;
}

const queryQuota = () => {
  return new Promise((resolve, reject) => {
    const parsedUrl = new URL(quotaLimitUrl);
    const options = {
      hostname: parsedUrl.hostname,
      port: 443,
      path: parsedUrl.pathname,
      method: 'GET',
      headers: {
        'Authorization': authToken,
        'Accept-Language': 'en-US,en',
        'Content-Type': 'application/json'
      }
    };

    const req = https.request(options, (res) => {
      let data = '';
      res.on('data', (chunk) => { data += chunk; });
      res.on('end', () => {
        if (res.statusCode !== 200) {
          return reject(new Error(`HTTP ${res.statusCode}`));
        }
        try {
          resolve(JSON.parse(data));
        } catch (e) {
          reject(e);
        }
      });
    });
    req.on('error', reject);
    req.end();
  });
};

const run = async () => {
  // Simple lock to prevent concurrent runs
  if (fs.existsSync(LOCK_FILE)) {
    const lockAge = Date.now() - fs.statSync(LOCK_FILE).mtimeMs;
    if (lockAge < 30000) process.exit(0);
  }
  fs.writeFileSync(LOCK_FILE, String(Date.now()));

  try {
    const json = await queryQuota();
    const limits = json.data?.limits || [];

    const tokenLimits = limits.filter(l => l.type === 'TOKENS_LIMIT');
    const mcpLimit = limits.find(l => l.type === 'TIME_LIMIT');

    const parts = [];

    if (tokenLimits.length > 0) {
      const labels = ['5h', '7d'];
      tokenLimits.forEach((limit, i) => {
        const pct = Math.round(limit.percentage || 0);
        const label = labels[i] || `w${i + 1}`;
        parts.push(`${label}: ${makeBar(pct)} ${formatPercentage(pct)}`);
      });
    }

    if (mcpLimit) {
      const pct = Math.round(mcpLimit.percentage || 0);
      parts.push(`MCP月: ${pct}%`);
    }

    if (parts.length > 0) {
      const output = 'GLM ' + parts.join(' | ');
      fs.writeFileSync(CACHE_FILE, output);
    }
  } catch (e) {
    // On failure, keep old cache
  } finally {
    try { fs.unlinkSync(LOCK_FILE); } catch (_) {}
  }
};

run();
