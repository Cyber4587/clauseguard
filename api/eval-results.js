/**
 * ClauseGuard — Vercel Serverless Route: GET /api/eval-results
 */

import fs from 'node:fs';
import path from 'node:path';

export default function handler(req, res) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=60');

  const candidates = [
    path.resolve(process.cwd(), 'eval', 'results.json'),
    path.resolve(process.cwd(), 'dist', 'eval', 'results.json')
  ];

  for (const f of candidates) {
    if (fs.existsSync(f)) {
      res.statusCode = 200;
      res.end(fs.readFileSync(f, 'utf8'));
      return;
    }
  }

  res.statusCode = 404;
  res.end(JSON.stringify({ error: 'Eval results not generated yet. Run npm run eval.' }));
}
