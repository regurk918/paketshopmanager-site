// Attrappe für die Resend-API, nur für lokale Tests des Kontaktformulars mit `wrangler dev` (AGENTS.md, Rezept 14).
// Nimmt POST /emails an wie https://api.resend.com/emails, verschickt nichts, antwortet mit einer erfundenen id und
// legt jede Mail als JSON in .tmp/resend-attrappe/ ab (Authorization nur als „Bearer …“ ohne Wert).
//
//   node scripts/resend-attrappe.mjs            (Port 8789, oder RESEND_ATTRAPPE_PORT)
//   … wrangler dev … --var RESEND_API_URL:http://127.0.0.1:8789/emails
import { createServer } from 'node:http';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { randomUUID } from 'node:crypto';

const port = Number(process.env.RESEND_ATTRAPPE_PORT || 8789);
const ordner = resolve(import.meta.dirname, '../.tmp/resend-attrappe');
mkdirSync(ordner, { recursive: true });

createServer((req, res) => {
  let body = '';
  req.on('data', (d) => (body += d));
  req.on('end', () => {
    if (req.method !== 'POST' || req.url !== '/emails') {
      res.writeHead(404, { 'Content-Type': 'application/json' }).end('{"message":"not found"}');
      return;
    }
    let mail;
    try {
      mail = JSON.parse(body);
    } catch {
      res.writeHead(422, { 'Content-Type': 'application/json' }).end('{"message":"invalid json"}');
      return;
    }
    const id = randomUUID();
    const auth = req.headers.authorization || '';
    const eintrag = {
      id,
      empfangen: new Date().toISOString(),
      authorization: auth.startsWith('Bearer ') && auth.length > 7 ? 'Bearer …' : '(fehlt)',
      idempotencyKey: req.headers['idempotency-key'] || null,
      mail,
    };
    writeFileSync(join(ordner, `${Date.now()}-${id}.json`), JSON.stringify(eintrag, null, 2));
    console.log(`Resend-Attrappe: Mail „${mail.subject}“ an ${mail.to} (Reply-To ${mail.reply_to}) angenommen, nichts verschickt.`);
    res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify({ id }));
  });
}).listen(port, '127.0.0.1', () => console.log(`Resend-Attrappe auf http://127.0.0.1:${port}/emails`));
