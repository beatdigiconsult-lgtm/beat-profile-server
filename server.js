// =====================================================
// BEAT MANAGEMENT SYSTEM — Hosted Digital Card Profile Service
// by Beat Digital Consult · https://beatdigital.tech
//
// This is the small always-online service that makes the
// Digital Business Card module work as designed:
//   • Every card gets a PERMANENT public link: /p/:slug
//   • Scanning ANY card's QR opens this full profile page
//   • Contact details are shown here, not printed on the card
//   • Save Contact (.vcf), Call, Email and WhatsApp all work
//     straight from the profile page
//
// Storage is a single JSON file for simplicity (data/cards.json).
// For higher traffic, swap loadDB()/saveDB() for a real database
// (SQLite/Postgres) — everything else stays the same.
// =====================================================
const express = require('express');
const fs = require('fs');
const path = require('path');

const app = express();
app.use(express.json({ limit: '4mb' }));

const PORT = process.env.PORT || 8787;
const API_KEY = process.env.API_KEY || '';
const DB_PATH = path.join(__dirname, 'data', 'cards.json');
const BRAND = { product: 'Beat Management System', owner: 'Beat Digital Consult', site: 'https://beatdigital.tech' };

if (!API_KEY) {
  console.warn('⚠️  WARNING: No API_KEY set in environment. Set one before going live — anyone could publish/overwrite cards without it.');
}

// ── STORAGE ──────────────────────────────────────────
function loadDB() {
  try { return JSON.parse(fs.readFileSync(DB_PATH, 'utf8') || '{}'); }
  catch { return {}; }
}
function saveDB(db) {
  fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
  fs.writeFileSync(DB_PATH, JSON.stringify(db, null, 2));
}

// ── HELPERS ──────────────────────────────────────────
function esc(s) {
  return (s == null ? '' : String(s))
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}
function requireApiKey(req, res, next) {
  if (!API_KEY) return next(); // dev mode only — always set API_KEY in production
  if (req.headers['x-api-key'] !== API_KEY) return res.status(401).json({ error: 'Invalid or missing API key' });
  next();
}
const SLUG_RE = /^[a-z0-9-]{3,60}$/;

const THEMES = {
  navy:     { bg: 'linear-gradient(135deg,#0d0d63,#1e1eb8 55%,#2a2ad6)', accent: '#ff6b00' },
  midnight: { bg: 'linear-gradient(135deg,#0f172a,#1e293b)',              accent: '#38bdf8' },
  emerald:  { bg: 'linear-gradient(135deg,#053b2c,#059669)',              accent: '#fde047' },
  royal:    { bg: 'linear-gradient(135deg,#2e0a4e,#7e22ce)',              accent: '#f472b6' },
  charcoal: { bg: 'linear-gradient(135deg,#1a1a1a,#3a3a3a)',              accent: '#d4af37' }
};

function buildVCard(c) {
  const enc = s => (s || '').toString().replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/,/g, '\\,').replace(/;/g, '\\;');
  const name = c.fullName || '';
  const L = ['BEGIN:VCARD', 'VERSION:3.0', `FN:${enc(name)}`, `N:${enc(name)};;;;`];
  if (c.company) L.push(`ORG:${enc(c.company)}${c.department ? ';' + enc(c.department) : ''}`);
  if (c.jobTitle) L.push(`TITLE:${enc(c.jobTitle)}`);
  (c.phones || []).forEach(p => { if (p.number) L.push(`TEL;TYPE=${p.type || 'CELL'},VOICE:${enc(p.number)}`); });
  (c.emails || []).forEach(e => { if (e) L.push(`EMAIL;TYPE=INTERNET:${enc(e)}`); });
  if (c.website) L.push(`URL:${enc(c.website)}`);
  if (c.address) L.push(`ADR;TYPE=WORK:;;${enc(c.address)};;;;`);
  if (c.bio) L.push(`NOTE:${enc(c.bio)}`);
  L.push('END:VCARD');
  return L.join('\r\n');
}

// ── HEALTH CHECK ─────────────────────────────────────
app.get('/health', (req, res) => {
  res.json({ status: 'ok', service: `${BRAND.product} — Hosted Card Profiles`, owner: BRAND.owner, time: new Date().toISOString() });
});

app.get('/', (req, res) => {
  res.type('html').send(`<!DOCTYPE html><html><head><meta charset="utf-8"><title>${BRAND.product}</title>
  <meta name="viewport" content="width=device-width, initial-scale=1.0"></head>
  <body style="font-family:Segoe UI,Arial,sans-serif;background:#0f172a;color:#fff;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;text-align:center;padding:24px">
  <div><h1>🪪 ${BRAND.product}</h1><p>Hosted Digital Business Card profile service.</p>
  <p style="opacity:.7">Powered by <a style="color:#38bdf8" href="${BRAND.site}">${BRAND.owner}</a></p></div></body></html>`);
});

// ── PUBLISH / UPDATE A CARD ──────────────────────────
app.post('/api/publish', requireApiKey, (req, res) => {
  const c = req.body || {};
  if (!c.slug || !SLUG_RE.test(c.slug)) return res.status(400).json({ error: 'Missing or invalid slug' });
  if (!c.fullName) return res.status(400).json({ error: 'Missing fullName' });

  const db = loadDB();
  const existing = db[c.slug] || { stats: { views: 0, saves: 0, shares: 0 }, createdAt: new Date().toISOString() };
  db[c.slug] = {
    ...existing,
    slug: c.slug, type: c.type || 'business', theme: THEMES[c.theme] ? c.theme : 'navy',
    photoUrl: c.photoUrl || '', logoUrl: c.logoUrl || '',
    fullName: c.fullName, jobTitle: c.jobTitle || '', company: c.company || '', department: c.department || '',
    bio: c.bio || '', phones: Array.isArray(c.phones) ? c.phones : [], emails: Array.isArray(c.emails) ? c.emails : [],
    website: c.website || '', address: c.address || '', socials: c.socials || {},
    stats: existing.stats || { views: 0, saves: 0, shares: 0 },
    updatedAt: new Date().toISOString()
  };
  saveDB(db);
  const proto = req.headers['x-forwarded-proto'] || req.protocol;
  const url = `${proto}://${req.get('host')}/p/${c.slug}`;
  res.json({ ok: true, url });
});

// ── STATS (pulled back into the desktop app dashboard) ─
app.get('/api/stats/:slug', requireApiKey, (req, res) => {
  const db = loadDB();
  const card = db[req.params.slug];
  if (!card) return res.status(404).json({ error: 'Not found' });
  res.json(card.stats || { views: 0, saves: 0, shares: 0 });
});

// ── SHARE PING (from the profile page's own "Share" button) ──
app.post('/api/track/:slug', (req, res) => {
  const db = loadDB();
  const card = db[req.params.slug];
  if (!card) return res.status(404).json({ error: 'Not found' });
  const type = ['views', 'saves', 'shares'].includes(req.body?.type) ? req.body.type : 'shares';
  card.stats[type] = (card.stats[type] || 0) + 1;
  saveDB(db);
  res.json({ ok: true });
});

// ── SAVE CONTACT (.vcf download) ─────────────────────
app.get('/vcf/:slug', (req, res) => {
  const db = loadDB();
  const card = db[req.params.slug];
  if (!card) return res.status(404).send('Profile not found');
  card.stats.saves = (card.stats.saves || 0) + 1;
  saveDB(db);
  res.set('Content-Type', 'text/vcard');
  res.set('Content-Disposition', `attachment; filename="${(card.fullName || 'contact').replace(/\s+/g, '_')}.vcf"`);
  res.send(buildVCard(card));
});

// ── PUBLIC PROFILE PAGE — the whole point of this service ───
app.get('/p/:slug', (req, res) => {
  const db = loadDB();
  const card = db[req.params.slug];
  if (!card) {
    return res.status(404).type('html').send(notFoundPage());
  }
  card.stats.views = (card.stats.views || 0) + 1;
  saveDB(db);
  res.type('html').send(profilePage(card));
});

function notFoundPage() {
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Profile not found — ${BRAND.product}</title></head>
  <body style="font-family:Segoe UI,Arial,sans-serif;background:#f2f3f8;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;text-align:center;padding:24px">
  <div><div style="font-size:44px">🔍</div><h2>This profile is private or no longer available</h2>
  <p style="color:#666">The card may have been deleted, or its link mistyped.</p>
  <p style="color:#999;font-size:12px;margin-top:24px">Powered by ${BRAND.product} · ${BRAND.owner}</p></div></body></html>`;
}

function profilePage(c) {
  const th = THEMES[c.theme] || THEMES.navy;
  const phone = (c.phones || []).find(p => p.number)?.number || '';
  const email = (c.emails || []).find(e => e) || '';
  const initials = esc((c.fullName || '?').substring(0, 2).toUpperCase());
  const socialLinks = [
    c.socials?.linkedin && ['LinkedIn', c.socials.linkedin],
    c.socials?.instagram && ['Instagram', c.socials.instagram],
    c.socials?.facebook && ['Facebook', c.socials.facebook],
    c.socials?.twitter && ['X / Twitter', c.socials.twitter],
    c.socials?.whatsapp && ['WhatsApp', 'https://wa.me/' + c.socials.whatsapp.replace(/[^0-9]/g, '')],
    c.socials?.tiktok && ['TikTok', c.socials.tiktok]
  ].filter(Boolean);

  return `<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${esc(c.fullName)} — Digital Business Card</title>
<meta name="description" content="${esc(c.fullName)}${c.jobTitle ? ' — ' + esc(c.jobTitle) : ''}${c.company ? ' at ' + esc(c.company) : ''}">
${c.logoUrl ? `<link rel="icon" href="${esc(c.logoUrl)}">` : ''}
<style>
*{box-sizing:border-box;margin:0;padding:0}
body{font-family:Segoe UI,Arial,sans-serif;background:#f2f3f8;display:flex;justify-content:center;padding:26px 14px;min-height:100vh}
.wrap{width:100%;max-width:420px}
.hero{background:${th.bg};color:#fff;border-radius:20px 20px 0 0;padding:34px 24px 26px;text-align:center;position:relative}
.photo{width:100px;height:100px;border-radius:50%;object-fit:cover;border:4px solid rgba(255,255,255,.65);margin-bottom:12px;background:rgba(255,255,255,.2);display:inline-flex;align-items:center;justify-content:center;font-size:32px;font-weight:800}
.name{font-size:22px;font-weight:800}
.title{font-size:13.5px;opacity:.92;margin-top:3px}
.company{font-size:13.5px;opacity:.92;font-weight:700}
.body{background:#fff;border-radius:0 0 20px 20px;padding:22px 24px;box-shadow:0 10px 40px rgba(0,0,0,.12)}
.bio{font-size:13px;color:#555;line-height:1.5;padding:14px 0;border-bottom:1px solid #eee}
.row{display:flex;align-items:center;gap:12px;padding:11px 0;border-bottom:1px solid #eee;text-decoration:none;color:#222}
.row:last-child{border-bottom:none}
.ic{width:34px;height:34px;border-radius:9px;background:${th.accent}22;display:flex;align-items:center;justify-content:center;font-size:16px;flex-shrink:0}
.lbl{font-size:10.5px;color:#888;text-transform:uppercase;letter-spacing:.4px}
.val{font-size:13.5px;font-weight:600;word-break:break-word}
.btnRow{display:flex;gap:10px;margin:18px 0 6px;flex-wrap:wrap}
.btn{flex:1;min-width:130px;text-align:center;padding:12px 10px;border-radius:10px;font-weight:700;font-size:13px;text-decoration:none;cursor:pointer;border:none}
.btn.primary{background:${th.accent};color:#111}
.btn.outline{background:#f2f3f8;color:#222}
.foot{text-align:center;font-size:10.5px;color:#aaa;margin-top:16px}
.foot a{color:#aaa}
</style></head><body><div class="wrap">
<div class="hero">
  ${c.logoUrl ? `<img src="${esc(c.logoUrl)}" style="position:absolute;top:14px;right:14px;width:38px;height:38px;object-fit:contain;background:#fff;border-radius:8px;padding:3px">` : ''}
  ${c.photoUrl ? `<img class="photo" src="${esc(c.photoUrl)}">` : `<div class="photo">${initials}</div>`}
  <div class="name">${esc(c.fullName)}</div>
  ${c.jobTitle ? `<div class="title">${esc(c.jobTitle)}</div>` : ''}
  ${c.company ? `<div class="company">${esc(c.company)}</div>` : ''}
</div>
<div class="body">
  ${c.bio ? `<div class="bio">${esc(c.bio)}</div>` : ''}
  <div class="btnRow">
    <a class="btn primary" href="/vcf/${esc(c.slug)}">💾 Save Contact</a>
    ${phone ? `<a class="btn outline" href="tel:${esc(phone)}">📞 Call</a>` : ''}
    ${c.socials?.whatsapp ? `<a class="btn outline" href="https://wa.me/${esc(c.socials.whatsapp.replace(/[^0-9]/g, ''))}" target="_blank" onclick="track('shares')">💬 WhatsApp</a>` : ''}
  </div>
  ${phone ? `<a class="row" href="tel:${esc(phone)}"><div class="ic">📞</div><div><div class="lbl">Phone</div><div class="val">${esc(phone)}</div></div></a>` : ''}
  ${email ? `<a class="row" href="mailto:${esc(email)}"><div class="ic">✉️</div><div><div class="lbl">Email</div><div class="val">${esc(email)}</div></div></a>` : ''}
  ${c.website ? `<a class="row" href="${esc(c.website)}" target="_blank"><div class="ic">🌐</div><div><div class="lbl">Website</div><div class="val">${esc(c.website)}</div></div></a>` : ''}
  ${c.address ? `<div class="row"><div class="ic">📍</div><div><div class="lbl">Address</div><div class="val">${esc(c.address)}</div></div></div>` : ''}
  ${socialLinks.map(s => `<a class="row" href="${esc(s[1])}" target="_blank" onclick="track('shares')"><div class="ic">🔗</div><div><div class="lbl">${esc(s[0])}</div><div class="val">${esc(s[1])}</div></div></a>`).join('')}
</div>
<div class="foot">Digital Business Card · Powered by ${BRAND.product}<br><a href="${BRAND.site}" target="_blank">${BRAND.owner}</a></div>
</div>
<script>
function track(type){ try{ fetch('/api/track/${esc(c.slug)}', {method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({type})}).catch(function(){}); }catch(e){} }
</script>
</body></html>`;
}

app.listen(PORT, () => {
  console.log(`✅ ${BRAND.product} hosted card service running on port ${PORT}`);
});
