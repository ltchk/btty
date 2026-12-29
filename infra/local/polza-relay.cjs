// Local bridge for the authenticated SOCIAL quick commands. No arbitrary URLs or headers.
const http = require('node:http');
const fs = require('node:fs');
const { timingSafeEqual } = require('node:crypto');
const { z } = require('zod');

const model = 'openai/gpt-4o-mini';
const request = z.object({
  model: z.literal(model),
  max_tokens: z.union([z.literal(160), z.literal(2000)]),
  response_format: z.object({ type: z.literal('json_object') }).strict().optional(),
  messages: z.tuple([
    z.object({ role: z.literal('system'), content: z.string().max(4500) }).strict(),
    z.object({ role: z.literal('user'), content: z.string().max(100000) }).strict(),
  ]),
}).strict();

function createRelay(token, getKey) {
  const expected = Buffer.from('Bearer ' + token);
  return http.createServer(async (req, res) => {
    const auth = Buffer.from(req.headers.authorization || '');
    if (req.method !== 'POST' || req.url !== '/quick-command' ||
        auth.length !== expected.length || !timingSafeEqual(auth, expected)) {
      return res.writeHead(403).end();
    }
    const size = Number(req.headers['content-length']);
    if (!Number.isInteger(size) || size < 1 || size > 640000) {
      return res.writeHead(413).end();
    }
    try {
      const chunks = [];
      for await (const chunk of req) chunks.push(chunk);
      const body = request.safeParse(JSON.parse(Buffer.concat(chunks).toString()));
      if (!body.success) return res.writeHead(400).end();
      const key = await getKey();
      if (!key) return res.writeHead(503).end();
      const reply = await fetch('https://polza.ai/api/v1/chat/completions', {
        method: 'POST', redirect: 'error', signal: AbortSignal.timeout(23000),
        headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
        body: JSON.stringify(body.data),
      });
      if (!reply.ok) {
        await reply.body?.cancel();
        return res.writeHead([402, 429].includes(reply.status) ? reply.status : 502).end();
      }
      const { choices } = await reply.json();
      res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify({ choices }));
    } catch {
      res.writeHead(502).end();
    }
  });
}

if (require.main === module) {
  const token = fs.readFileSync('/run/secrets/polza-relay', 'utf8').trim();
  if (!/^[a-f0-9]{64}$/.test(token)) throw new Error('Invalid relay configuration');
  const { EncryptionService } = require('/app/apps/backend/dist/libraries/nestjs-libraries/src/services/encryption.service.js');
  process.env.ENCRYPTION_PROVIDER = 'local';
  process.env.ENCRYPTION_KEY = fs.readFileSync('/run/secrets/polza-master', 'utf8').trim();
  const encryption = new EncryptionService();
  const getKey = async () => {
    if (!fs.existsSync('/run/polza/credential')) return;
    const stored = fs.readFileSync('/run/polza/credential', 'utf8');
    if (!encryption.isEncrypted(stored)) return;
    const key = await encryption.decrypt(stored);
    if (/^pza_[A-Za-z0-9._-]{16,240}$/.test(key)) return key;
  };
  createRelay(token, getKey).listen(3100, '0.0.0.0');
}
module.exports = { createRelay };
