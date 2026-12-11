const http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto');
const PORT = process.env.PORT || 3000;
const ADMIN = process.env.ADMIN_PASSWORD || (process.env.NODE_ENV === 'production' ? null : crypto.randomBytes(6).toString('hex'));
if (!ADMIN) throw new Error('ADMIN_PASSWORD must be set in production.');
const DB = process.env.DATA_FILE || path.join(__dirname, 'data.json');
const SPIN_COOLDOWN_MS = 24 * 60 * 60 * 1000;

// chance is in percent; all must total 100
const defaults = [
  { label: 'Try again', chance: 42.25, win: false },
  { label: 'Rs 40', chance: 5, win: true },
  { label: 'Rs 80', chance: 2.5, win: true },
  { label: 'Better luck', chance: 42.25, win: false },
  { label: 'Rs 40', chance: 5, win: true },
  { label: 'Rs 150', chance: 0.5, win: true },
  { label: 'Rs 80', chance: 2.5, win: true }
];
const db = fs.existsSync(DB) ? JSON.parse(fs.readFileSync(DB)) : { prizes: defaults, spins: [] };
db.notice = typeof db.notice === 'string' ? db.notice : '';
const save = () => { fs.writeFileSync(DB + '.tmp', JSON.stringify(db, null, 2)); fs.renameSync(DB + '.tmp', DB); };

const send = (res, code, body, headers = {}) => {
  res.writeHead(code, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...headers });
  res.end(JSON.stringify(body));
};
const read = req => new Promise(done => {
  let s = '';
  req.on('data', c => { s += c; if (s.length > 1e4) req.destroy(); });
  req.on('end', () => { try { done(JSON.parse(s) || {}); } catch { done({}); } });
});
const byCookie = req => {
  const m = /(?:^|; )spin=([a-f0-9]+)/.exec(req.headers.cookie || '');
  return m && db.spins.find(s => s.token === m[1] && Date.parse(s.time) > Date.now() - SPIN_COOLDOWN_MS);
};
const phoneNumber = value => String(value || '').replace(/[\s-]/g, '').replace(/^(\+92|0092|92)/, '0');
const isCoolingDown = spin => Date.parse(spin.time) > Date.now() - SPIN_COOLDOWN_MS;
const result = s => ({ prizes: s.wheel, index: s.index, label: s.label, win: s.win, code: s.code });

function pick() { // secure random, decided only on the server
  let r = crypto.randomInt(10000);
  return db.prizes.findIndex(p => (r -= Math.round(p.chance * 100)) < 0);
}

const server = http.createServer(async (req, res) => {
  const url = req.url.split('?')[0];
  if (url === '/api/state') {
    const s = byCookie(req);
    return send(res, 200, { notice: db.notice, ...(s ? { used: result(s) } : { prizes: db.prizes.map(p => ({ label: p.label, win: p.win })) }) });
  }
  if (url === '/api/spin' && req.method === 'POST') {
    const b = await read(req);
    const name = String(b.name || '').trim().slice(0, 60);
    const phone = phoneNumber(b.phone);
    const walletType = String(b.walletType || '');
    const walletName = String(b.walletName || '').trim().slice(0, 50);
    if (!name || !/^03\d{9}$/.test(phone)) return send(res, 400, { error: 'Enter your name and a mobile number like 03001234567.' });
    if (!['JazzCash', 'EasyPaisa', 'Other'].includes(walletType) || (walletType === 'Other' && !walletName))
      return send(res, 400, { error: 'Choose JazzCash, EasyPaisa, or enter your bank or wallet name.' });
    if (byCookie(req) || db.spins.some(s => s.phone === phone && isCoolingDown(s)))
      return send(res, 409, { error: 'You have already used your spin. You can spin again after 24 hours.' });
    const index = pick(), p = db.prizes[index], token = crypto.randomBytes(16).toString('hex');
    const spin = { name, phone, walletType, walletName: walletType === 'Other' ? walletName : '', token, index, label: p.label, win: p.win,
      wheel: db.prizes.map(x => ({ label: x.label, win: x.win })),
      code: crypto.randomBytes(4).toString('hex').toUpperCase(), time: new Date().toISOString() };
    db.spins.push(spin); save();
    const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
    return send(res, 200, result(spin), { 'Set-Cookie': `spin=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=31536000${secure}` });
  }
  if (url === '/api/admin') {
    if (req.headers['x-password'] !== ADMIN) return send(res, 401, { error: 'Wrong password.' });
    if (req.method === 'DELETE') {
      const phone = phoneNumber((await read(req)).phone);
      if (!/^03\d{9}$/.test(phone)) return send(res, 400, { error: 'A valid mobile number is required.' });
      const remaining = db.spins.filter(s => s.phone !== phone);
      const deleted = db.spins.length - remaining.length;
      db.spins = remaining;
      save();
      return send(res, 200, { deleted, prizes: db.prizes, spins: db.spins.map(({ token, wheel, ...s }) => s), notice: db.notice });
    }
    if (req.method === 'POST') {
      const body = await read(req);
      if (Object.hasOwn(body, 'prizes')) {
        const list = body.prizes;
        const ok = Array.isArray(list) && list.length >= 2 && list.length <= 12 &&
          list.every(p => p && String(p.label).trim() && Number.isFinite(p.chance) && p.chance >= 0) &&
          list.reduce((t, p) => t + Math.round(p.chance * 100), 0) === 10000;
        if (!ok) return send(res, 400, { error: 'Use 2 to 12 named prizes with chances totalling 100.' });
        db.prizes = list.map(p => ({ label: String(p.label).trim().slice(0, 14), chance: p.chance, win: !!p.win }));
      }
      if (Object.hasOwn(body, 'notice')) {
        if (typeof body.notice !== 'string' || body.notice.length > 500)
          return send(res, 400, { error: 'The notice must be 500 characters or fewer.' });
        db.notice = body.notice.trim();
      }
      if (!Object.hasOwn(body, 'prizes') && !Object.hasOwn(body, 'notice'))
        return send(res, 400, { error: 'No settings were provided.' });
      save();
    }
    return send(res, 200, { prizes: db.prizes, spins: db.spins.map(({ token, wheel, ...s }) => s), notice: db.notice });
  }
  const file = { '/': 'index.html', '/admin': 'admin.html' }[url];
  if (!file) return send(res, 404, { error: 'Not found' });
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
  fs.createReadStream(path.join(__dirname, 'public', file)).pipe(res);
});

if (require.main === module) {
  server.listen(PORT, () => console.log(`Open http://localhost:${PORT}\nAdmin: /admin`));
}

module.exports = server;
