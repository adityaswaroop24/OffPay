const { DatabaseSync } = require('node:sqlite');
const { createHash } = require('node:crypto');
const { mkdirSync } = require('node:fs');
const path = require('node:path');
const dir = process.env.OFFPAY_TEST_DIR || path.join(__dirname, '.expo');
mkdirSync(dir, { recursive: true });
const db = new DatabaseSync(path.join(dir, 'wallets.sqlite'));
db.exec(`
  CREATE TABLE IF NOT EXISTS wallets(id TEXT PRIMARY KEY, balance INTEGER, seen INTEGER);
  CREATE TABLE IF NOT EXISTS transfers(id TEXT PRIMARY KEY, sender TEXT, recipient TEXT,
    amount INTEGER, time INTEGER, status TEXT);
`);
const wallet = db.prepare('SELECT * FROM wallets WHERE id=?');
const valid = value => typeof value === 'string' && /^[a-f0-9]{32}$/.test(value);

function sync({key, pending, visible}) {
  if (!valid(key) || !Array.isArray(pending)) throw Error();
  const id = createHash('sha256').update(key).digest('hex').slice(0,32);
  const now = Date.now();
  db.prepare('INSERT INTO wallets VALUES (?,500000,?) ON CONFLICT(id) DO UPDATE SET seen=excluded.seen')
    .run(id, visible === true ? now : 0);
  for (const {ref, to, amount} of pending) {
    if (!valid(ref) || !valid(to) || to === id || !Number.isSafeInteger(amount) || amount <= 0) throw Error();
    if (db.prepare('SELECT id FROM transfers WHERE id=?').get(ref)) continue;
    if (!wallet.get(to)) continue;
    const accepted = wallet.get(id).balance >= amount;
    if (accepted) {
      db.prepare('UPDATE wallets SET balance=balance-? WHERE id=?').run(amount,id);
      db.prepare('UPDATE wallets SET balance=balance+? WHERE id=?').run(amount,to);
    }
    db.prepare('INSERT INTO transfers VALUES (?,?,?,?,?,?)')
      .run(ref,id,to,amount,now,accepted ? 'Completed' : 'Failed');
  }
  return {
    id, balance: wallet.get(id).balance,
    history: db.prepare('SELECT id AS ref,sender,recipient AS "to",amount,time,status FROM transfers WHERE sender=? OR recipient=? ORDER BY rowid DESC').all(id,id),
    peers: db.prepare('SELECT id FROM wallets WHERE seen>? AND id<>?').all(now-12000,id).map(row=>row.id)
  };
}

module.exports = async (req,res) => {
  res.setHeader('Content-Type','application/json');
  res.setHeader('Cache-Control','no-store');
  try {
    if (req.method !== 'POST' || req.headers.origin || req.headers['content-type'] !== 'application/json') throw Error();
    let body = '';
    for await (const chunk of req) {
      body += chunk;
      if (body.length > 65536) throw Error();
    }
    db.exec('BEGIN IMMEDIATE');
    const result = sync(JSON.parse(body));
    db.exec('COMMIT');
    res.end(JSON.stringify(result));
  } catch {
    if (db.isTransaction) db.exec('ROLLBACK');
    res.statusCode = 400;
    res.end('{}');
  }
};
