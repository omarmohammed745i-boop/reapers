const express = require('express'), multer = require('multer'), fs = require('fs'),
      path = require('path'), crypto = require('crypto');
const passport = require('passport');
const { MongoStore } = require('connect-mongo');
const DiscordStrategy = require('passport-discord').Strategy;
const session = require('express-session');
const mongoose = require('mongoose'); // ✅ ربط MongoDB
require('dotenv').config();
const PORT = process.env.PORT || 3000;

const ADMIN_USER = process.env.ADMIN_USER;
const ADMIN_PASS = process.env.ADMIN_PASSWORD;

const MONGODB_URI = process.env.MONGODB_URI;

const DISCORD_CLIENT_ID = process.env.DISCORD_CLIENT_ID;
const DISCORD_CLIENT_SECRET = process.env.DISCORD_CLIENT_SECRET;

const DISCORD_CALLBACK_URL = process.env.CALLBACK_URL;

const SESSION_SECRET = process.env.SESSION_SECRET;

// ==========================================
// الاتصال بـ MongoDB
// ==========================================
mongoose.connect(MONGODB_URI)
  .then(() => console.log('✅ متصل بـ MongoDB بنجاح'))
  .catch(err => console.error('❌ فشل الاتصال بـ MongoDB:', err));

// ==========================================
// جداول الداتا بيز (Schemas)
// ==========================================
const Member = mongoose.model('Member', new mongoose.Schema({
  name: { type: String, required: true, unique: true },
  discordId: { type: String, default: null },
  avatar: { type: String, default: '/img/logo.png' },
  role: { type: String, default: 'Trial' },
  week: { type: Number, default: 0 },
  total: { type: Number, default: 0 },
  day: { type: Number, default: 0 },
  log: [{ date: Date, hours: Number, reason: String }],
  banned: { type: Boolean, default: false },
  punished: { type: Boolean, default: false },
  lastDay: { type: String, default: new Date().toISOString().slice(0, 10) },
  streamUrl: { type: String, default: '' },
  isLive: { type: Boolean, default: false }
}));

const Video = mongoose.model('Video', new mongoose.Schema({
  id: { type: String, required: true, unique: true },
  name: { type: String, required: true },
  file: { type: String, required: true },
  original: { type: String, required: true },
  date: { type: Number, required: true },
  hours: { type: Number, default: 0 }
}));
// جدول الأجازات
const Leave = mongoose.model('Leave', new mongoose.Schema({
  discordId: String,
  name: String,
  reason: String,
  days: Number,
  status: { type: String, default: 'pending' }, // pending, accepted, rejected
  date: { type: Number, default: Date.now }
}));
const Application = mongoose.model('Application', new mongoose.Schema({
  id: { type: String, required: true, unique: true },
  discordId: { type: String, required: true },
  discordUser: { type: String, required: true },
  realName: { type: String, required: true },
  rpName: { type: String, required: true },
  experience: { type: String, required: true },
  source: { type: String, required: true },
  reason: { type: String, required: true },
  status: { type: String, default: 'pending' },
  date: { type: Number, required: true }
}));

const Task = mongoose.model('Task', new mongoose.Schema({
  title: { type: String, required: true },
  description: { type: String, default: '' },
  date: { type: Number, required: true },
  statuses: { type: Map, of: String, default: {} }
}));

const Asset = mongoose.model('Asset', new mongoose.Schema({
  kind: { type: String, required: true, unique: true },
  url: { type: String, required: true }
}));

// ==========================================
// إعدادات السيرفر
// ==========================================
const UP = path.join(__dirname, 'uploads'), IMG = path.join(__dirname, 'img');
[UP, IMG].forEach(d => fs.mkdirSync(d, { recursive: true }));

const weekStart = (d = new Date()) => { const x = new Date(d); x.setHours(0,0,0,0); x.setDate(x.getDate() - ((x.getDay() + 1) % 7)); return x.getTime(); };
const todayStr = () => new Date().toISOString().slice(0, 10);

// تصفير اليومي والأسبوعي أوتوماتيك
setInterval(async () => {
  const t = todayStr();
  const members = await Member.find();
  let changed = false;
  members.forEach(m => { 
    if (m.lastDay !== t) { m.day = 0; m.lastDay = t; changed = true; } 
  });
  if (changed) await Promise.all(members.map(m => m.save()));
}, 60000);

const getMember = async (name, discordId = null) => {
  if (discordId) {
    const byId = await Member.findOne({ discordId });
    if (byId) return byId;
  }
  return await Member.findOne({ name: name });
};

passport.serializeUser((user, done) => done(null, user));
passport.deserializeUser((obj, done) => done(null, obj));
passport.use(new DiscordStrategy({
    clientID: DISCORD_CLIENT_ID, clientSecret: DISCORD_CLIENT_SECRET, callbackURL: DISCORD_CALLBACK_URL, scope: ['identify', 'email']
  },
  function(accessToken, refreshToken, profile, done) { return done(null, profile); }
));

const app = express(); 
app.use(express.json()); 
app.use((req, res, next) => {
  if (req.url.startsWith('//')) req.url = req.url.replace(/^\/+/, '/');
  next();
});

app.use('/img', express.static(path.join(__dirname, 'img')));
app.use('/img', express.static(path.join(__dirname, 'img')));
app.use(express.static(path.join(__dirname, 'public')));
app.set('trust proxy', 1);
app.use(session({ 
  secret: 'reapers_secret_key', 
  resave: false, 
  saveUninitialized: false,
  store: MongoStore.create({ 
    mongoUrl: MONGODB_URI,
    collectionName: 'sessions',
    ttl: 30 * 24 * 60 * 60 // مدة الصلاحية 30 يوم
  }),
  cookie: { 
    maxAge: 30 * 24 * 60 * 60 * 1000, // الكوكيز هتفضل شغالة 30 يوم
    secure: false // عشان تشتغل على localhost، ولو هترفع على استضافة بـ https غيرها لـ true
  }
}));
app.use(passport.initialize());
app.use(passport.session());

// ----- مسارات الديسكورد -----
app.get('/auth/discord', passport.authenticate('discord'));
app.get('/auth/discord/callback', passport.authenticate('discord', { failureRedirect: '/' }), async (req, res) => {
  const avatarUrl = req.user.avatar ? `https://cdn.discordapp.com/avatars/${req.user.id}/${req.user.avatar}.png?size=128` : `/img/logo.png`;
  let m = await getMember(req.user.username, req.user.id);
  if (m) { m.avatar = avatarUrl; await m.save(); }
  res.redirect('/');
});

app.get('/api/me', async (req, res) => {
  if (!req.user) return res.json({ loggedIn: false });
  const avatarUrl = req.user.avatar ? `https://cdn.discordapp.com/avatars/${req.user.id}/${req.user.avatar}.png?size=128` : `/img/logo.png`;
  const dbMember = await getMember(req.user.username, req.user.id);
  
  if (!dbMember) return res.json({ loggedIn: true, isMember: false, user: { ...req.user, avatarUrl } });
  res.json({ 
    loggedIn: true, isMember: true, 
        user: { ...req.user, avatarUrl, role: dbMember.role, memberId: dbMember.name, week: dbMember.week, total: dbMember.total, streamUrl: dbMember.streamUrl, isLive: dbMember.isLive, warnings: dbMember.warnings || 0 }
  });
});

app.get('/auth/logout', (req, res) => { req.logout(() => res.redirect('/')); });

const vidUpload = multer({ storage: multer.diskStorage({ destination: UP, filename: (r, f, cb) => cb(null, crypto.randomUUID() + path.extname(f.originalname).toLowerCase().slice(0, 8)) }), limits: { fileSize: 8 * 1024 ** 3 }, fileFilter: (r, f, cb) => cb(null, /^video\//.test(f.mimetype)) });
const imgUpload = multer({ storage: multer.diskStorage({ destination: IMG, filename: (r, f, cb) => cb(null, r.params.kind + '-' + Date.now() + path.extname(f.originalname).toLowerCase().slice(0, 6)) }), limits: { fileSize: 30 * 1024 ** 2 }, fileFilter: (r, f, cb) => cb(null, /^image\//.test(f.mimetype)) });
const tokens = new Set();
const auth = (req, res, next) => tokens.has(req.headers['x-token'] || req.query.t) ? next() : res.status(401).json({ error: 'مش أدمن' });

app.get('/api/state', async (req, res) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  const members = await Member.find({ banned: false }).sort({ week: -1 });
  
  const membersWithLive = await Promise.all(members.map(async (m, i) => {
    let isLive = false, liveEmbed = null;
    if (m.streamUrl) {
      const kickName = m.streamUrl.split('/').filter(Boolean).pop();
      if (kickName) {
        try {
          const axios = require('axios');
          const apiRes = await axios.get(`https://kick.com/api/v1/channels/${kickName}?t=${Date.now()}`, { headers: { 'User-Agent': 'Mozilla/5.0' } });
          if (apiRes.data && apiRes.data.livestream) { isLive = true; liveEmbed = `https://player.kick.com/${kickName}?autoplay=true`; }
        } catch (err) { isLive = false; }
      }
    }
    return { rank: i + 1, name: m.name, role: m.role, avatar: m.avatar || '/img/logo.png', week: +m.week.toFixed(2), total: +m.total.toFixed(2), streamUrl: m.streamUrl || '', isLive, liveEmbed };
  }));

  const assetsArray = await Asset.find();
  const assets = {};
  assetsArray.forEach(a => assets[a.kind] = a.url);

  res.json({ members: membersWithLive, autoReset: true, nextReset: weekStart() + 7 * 864e5, assets });
});

app.post('/api/upload', vidUpload.single('video'), async (req, res) => {
  if (!req.user) return res.status(401).json({ error: 'لازم تسجل دخول بالديسكورد الأول' });
  const m = await getMember(req.user.username, req.user.id);
  if (!m) return res.status(403).json({ error: 'أنت مش عضو في العصابة' });
  if (m.banned) return res.status(403).json({ error: 'أنت مفصول من العصابة' });
  if (!req.file) return res.status(400).json({ error: 'ارفع فيديو' });
  
  await Video.create({ id: crypto.randomUUID(), name: m.name, file: req.file.filename, original: req.file.originalname, date: Date.now(), hours: 0 });
  res.json({ ok: true });
});
// مسار التحذير
app.post('/api/admin/member/:name/warn', auth, async (req, res) => {
  const name = decodeURIComponent(req.params.name);
  const member = await Member.findOne({ name });
  if (!member) return res.status(404).json({ error: 'العضو مش موجود' });

  const warns = (member.warnings || 0) + 1;
  
  if (warns >= 3) {
    await Member.deleteOne({ name });
    await Video.deleteMany({ name });
    await Application.deleteMany({ discordId: member.discordId });
    await Leave.deleteMany({ discordId: member.discordId });
    return res.json({ ok: true, action: 'banned', msg: 'تم فصل العضو (3 تحذيرات)' });
  } else {
    member.warnings = warns;
    await member.save();
    return res.json({ ok: true, action: 'warned', msg: `تم تحذير العضو (التحذير رقم ${warns})` });
  }
});
app.post('/api/apply', async (req, res) => {
  if (!req.user) return res.status(401).json({ error: 'سجل دخول بالديسكورد الأول' });
  
  const existingApp = await Application.findOne({ discordId: req.user.id });
  if (existingApp) return res.status(400).json({ error: 'أنت مقدم بالفعل، استنى رد الإدارة.' });

  const { realName, rpName, experience, source, reason, discordUser } = req.body;
  
  await Application.create({ 
    id: crypto.randomUUID(), discordId: req.user.id, discordUser, realName, rpName, experience, source, reason, status: 'pending', date: Date.now() 
  });
  res.json({ ok: true });
});

app.get('/api/apply/status', async (req, res) => {
  if (!req.user) return res.json({ applied: false });
  const app = await Application.findOne({ discordId: req.user.id });
  if (app) return res.json({ applied: true, status: app.status });
  res.json({ applied: false });
});

app.post('/api/apply/reset', async (req, res) => {
  if (!req.user) return res.status(401).json({ error: 'سجل دخول الأول' });
  const result = await Application.deleteOne({ discordId: req.user.id });
  if (result.deletedCount > 0) return res.json({ ok: true });
  res.status(400).json({ error: 'مفيش طلب مرفوض عشان تمسحه' });
});

app.post('/api/member/stream', async (req, res) => {
  if (!req.user) return res.status(401).json({ error: 'سجل دخول الأول' });
  const m = await getMember(req.user.username, req.user.id);
  if (!m) return res.status(404).json({ error: 'العضو مش موجود' });
  m.streamUrl = req.body.streamUrl || ''; m.isLive = !!req.body.isLive; await m.save();
  res.json({ ok: true });
});

// ==========================================
// نظام التاسكات
// ==========================================
app.get('/api/tasks/current', async (req, res) => {
  const members = await Member.find({ banned: false });
  const currentTask = await Task.findOne().sort({ date: -1 });
  
  if (!currentTask) return res.json({ task: null, members: [] });
  
  const membersStatus = members.map(m => {
    const status = currentTask.statuses.get(m.name) || 'missed';
    return { name: m.name, role: m.role, avatar: m.avatar || '/img/logo.png', status };
  });
  res.json({ task: { title: currentTask.title, description: currentTask.description, date: currentTask.date }, members: membersStatus });
});

app.post('/api/admin/tasks/create', auth, async (req, res) => {
  const { title, description } = req.body;
  if (!title) return res.status(400).json({ error: 'العنوان مطلوب' });
  
  await Task.deleteMany({});
  await Task.create({ title, description: description || '', date: Date.now(), statuses: {} });
  res.json({ ok: true });
});

app.post('/api/admin/tasks/status', auth, async (req, res) => {
  const { memberName, status } = req.body;
  const task = await Task.findOne().sort({ date: -1 });
  if (!task) return res.status(400).json({ error: 'مفيش تاسك حالياً' });
  
  task.statuses.set(memberName, status);
  await task.save();
  res.json({ ok: true });
});

// ==========================================
// Admin APIs
// ==========================================
app.post('/api/admin/login', (req, res) => {
  if (req.body.username !== ADMIN_USER || req.body.password !== ADMIN_PASS) return res.status(401).json({ error: 'غلط' });
  const t = crypto.randomBytes(24).toString('hex'); tokens.add(t); res.json({ token: t });
});

app.get('/api/admin/data', auth, async (req, res) => {
  const members = await Member.find();
  const videos = await Video.find().sort({ date: -1 });
  let topMember = members.length > 0 ? members.reduce((prev, current) => (prev.week > current.week) ? prev : current) : null;
  
  const assetsArray = await Asset.find();
  const assets = {};
  assetsArray.forEach(a => assets[a.kind] = a.url);

  res.json({ members, videos, autoReset: true, assets, topMember });
});

app.get('/api/admin/applications', auth, async (req, res) => {
  const applications = await Application.find().sort({ date: -1 });
  res.json({ applications });
});

app.post('/api/admin/applications/:id/:action', auth, async (req, res) => {
  const { id, action } = req.params;
  const app = await Application.findOne({ id });
  if (!app) return res.status(404).json({ error: 'الطلب مش موجود' });

  if (action === 'accept') {
    let avatarUrl = '/img/logo.png';
    if (app.discordId) {
      try {
        const discordRes = await fetch(`https://discord.com/api/users/${app.discordId}`, { headers: { 'Authorization': `Bot ${process.env.BOT_TOKEN || ''}` } });
        if (discordRes.ok) {
          const userData = await discordRes.json();
          if (userData.avatar) avatarUrl = `https://cdn.discordapp.com/avatars/${userData.id}/${userData.avatar}.png?size=128`;
        }
      } catch (err) {}
    }
    
    await Application.deleteMany({ discordId: app.discordId });
    await Member.create({ 
      name: app.rpName, discordId: app.discordId, avatar: avatarUrl, role: 'Trial',
      week: 0, total: 0, day: 0, log: [], banned: false, punished: false, lastDay: todayStr(), streamUrl: '', isLive: false
    });
  } else if (action === 'reject') {
    app.status = 'rejected';
    await app.save();
  }
  res.json({ ok: true });
});

app.post('/api/admin/member/add', auth, async (req, res) => {
  try {
    const { name, discordId, role } = req.body;
    if (!name) return res.status(400).json({ error: 'اكتب اسم الكاركتر' });
    if (!discordId) return res.status(400).json({ error: 'اكتب Discord ID' });

    const existing = await Member.findOne({ discordId });
    if (existing) return res.status(400).json({ error: 'العضو ده موجود بالفعل!' });

    let avatarUrl = '/img/logo.png';
    try {
      const discordRes = await fetch(`https://discord.com/api/users/${discordId}`, { headers: { 'Authorization': `Bot ${process.env.BOT_TOKEN || ''}` } });
      if (discordRes.status === 404) return res.status(400).json({ error: 'الـ Discord ID غلط' });
      if (discordRes.ok) {
        const userData = await discordRes.json();
        if (userData.avatar) avatarUrl = `https://cdn.discordapp.com/avatars/${userData.id}/${userData.avatar}.png?size=128`;
      }
    } catch (err) {}

    await Application.deleteMany({ discordId });
    
    await Member.create({ 
      name, discordId, avatar: avatarUrl, role: role || 'Member',
      week: 0, total: 0, day: 0, log: [], banned: false, punished: false, lastDay: todayStr(), streamUrl: '', isLive: false
    });
    res.json({ ok: true });
  } catch (err) { res.status(500).json({ error: 'حصل خطأ في السيرفر' }); }
});

app.delete('/api/admin/member/:name', auth, async (req, res) => {
  const name = decodeURIComponent(req.params.name);
  const member = await Member.findOne({ name });
  if (!member) return res.status(404).json({ error: 'العضو مش موجود' });
  
  await Video.deleteMany({ name: member.name });
  await Application.deleteMany({ discordId: member.discordId });
  await Member.deleteOne({ name: member.name });
  
  res.json({ ok: true });
});

app.post('/api/admin/member/:name/role', auth, async (req, res) => {
  const name = decodeURIComponent(req.params.name);
  await Member.updateOne({ name }, { role: req.body.role });
  res.json({ ok: true });
});

app.get('/api/admin/video/:id/file', auth, async (req, res) => { 
  const v = await Video.findOne({ id: req.params.id }); 
  v ? res.sendFile(path.join(UP, v.file)) : res.sendStatus(404); 
});

app.post('/api/admin/video/:id/hours', auth, async (req, res) => {
  const v = await Video.findOne({ id: req.params.id });
  if (!v) return res.sendStatus(404);
  
  const h = Math.max(0, +req.body.hours || 0), d = h - v.hours;
  const m = await Member.findOne({ name: v.name });
  if (!m) return res.status(404).json({ error: 'العضو مش موجود' });
  
  m.week = Math.max(0, m.week + d); m.total = Math.max(0, m.total + d); m.day = Math.max(0, m.day + d);
  if (d !== 0) m.log.push({ date: Date.now(), hours: d, reason: 'اعتماد فيديو' });
  v.hours = h;
  
  await m.save(); await v.save();
  res.json({ ok: true });
});

app.delete('/api/admin/video/:id', auth, async (req, res) => {
  const v = await Video.findOne({ id: req.params.id });
  if (!v) return res.sendStatus(404);
  
  const m = await Member.findOne({ name: v.name });
  if (m) {
    m.week = Math.max(0, m.week - v.hours); m.total = Math.max(0, m.total - v.hours); m.day = Math.max(0, m.day - v.hours);
    await m.save();
  }
  fs.unlink(path.join(UP, v.file), () => {});
  await Video.deleteOne({ id: req.params.id });
  res.json({ ok: true });
});

app.post('/api/admin/member/:name/hours', auth, async (req, res) => {
  const m = await Member.findOne({ name: decodeURIComponent(req.params.name) });
  if (!m) return res.status(404).json({ error: 'العضو مش موجود' });
  const h = +req.body.hours || 0;
  m.week = Math.max(0, m.week + h); m.total = Math.max(0, m.total + h); m.day = Math.max(0, m.day + h);
  m.log.push({ date: Date.now(), hours: h, reason: 'يدوي' }); 
  await m.save(); res.json({ ok: true });
});

app.post('/api/admin/member/:name/reward', auth, async (req, res) => {
  const m = await Member.findOne({ name: decodeURIComponent(req.params.name) });
  if (!m) return res.status(404).json({ error: 'العضو مش موجود' });
  const h = +req.body.hours || 5;
  m.week += h; m.total += h; m.day += h;
  m.log.push({ date: Date.now(), hours: h, reason: 'مكافأة' }); 
  await m.save(); res.json({ ok: true });
});

app.post('/api/admin/member/:name/punish', auth, async (req, res) => {
  const m = await Member.findOne({ name: decodeURIComponent(req.params.name) });
  if (!m) return res.status(404).json({ error: 'العضو مش موجود' });
  const h = Math.abs(+req.body.hours || 5);
  m.week = Math.max(0, m.week - h); m.total = Math.max(0, m.total - h); m.day = Math.max(0, m.day - h);
  m.log.push({ date: Date.now(), hours: -h, reason: 'عقاب' }); 
  await m.save(); res.json({ ok: true });
});

app.post('/api/admin/member/:name/ban', auth, async (req, res) => {
  const m = await Member.findOne({ name: decodeURIComponent(req.params.name) });
  if (!m) return res.status(404).json({ error: 'العضو مش موجود' });
  m.banned = !m.banned; await m.save(); res.json({ ok: true });
});
// ==========================================
// 🏖️ نظام الأجازات
// ==========================================

// تقديم طلب أجازة
app.post('/api/leaves/request', async (req, res) => {
  if (!req.user) return res.status(401).json({ error: 'سجل دخول الأول' });
  
  const existing = await Leave.findOne({ discordId: req.user.id });
  if (existing) return res.status(400).json({ error: 'أنت مقدم أجازة بالفعل، استنى الرد.' });

  const { reason, days } = req.body;
  if (!reason || !days) return res.status(400).json({ error: 'اكتب السبب وعدد الأيام' });

  const member = await getMember(req.user.username, req.user.id);
  
  await Leave.create({ 
    discordId: req.user.id, 
    name: member ? member.name : req.user.username, 
    reason, 
    days 
  });
  res.json({ ok: true });
});

// حالة الأجازة
app.get('/api/leaves/status', async (req, res) => {
  if (!req.user) return res.json({ status: 'none' });
  const leave = await Leave.findOne({ discordId: req.user.id });
  if (leave) return res.json({ status: leave.status });
  res.json({ status: 'none' });
});

// مسح الأجازة (عشان يقدر يقدم تاني)
app.post('/api/leaves/reset', async (req, res) => {
  if (!req.user) return res.status(401).json({ error: 'سجل دخول الأول' });
  await Leave.deleteOne({ discordId: req.user.id });
  res.json({ ok: true });
});

// ==========================================
// 🛑 نظام التحذيرات (في الأدمن)
// ==========================================

// إضافة تحذير لعضو
app.post('/api/admin/member/:name/warn', auth, async (req, res) => {
  const name = decodeURIComponent(req.params.name);
  const member = await Member.findOne({ name });
  if (!member) return res.status(404).json({ error: 'العضو مش موجود' });

  const warns = (member.warnings || 0) + 1;
  
  if (warns >= 3) {
    await Member.deleteOne({ name });
    // بنمسح فيديوهاته وتقديمه وأجازته
    await Video.deleteMany({ name });
    await Application.deleteMany({ discordId: member.discordId });
    await Leave.deleteMany({ discordId: member.discordId });
    return res.json({ ok: true, action: 'banned', msg: 'تم فصل العضو (3 تحذيرات)' });
  } else {
    member.warnings = warns;
    await member.save();
    return res.json({ ok: true, action: 'warned', msg: `تم تحذير العضو (التحذير رقم ${warns})` });
  }
});

// إلغاء الترسيم (تحويله لزائر ومسحه من الأعضاء)
app.post('/api/admin/member/:name/demote', auth, async (req, res) => {
  const name = decodeURIComponent(req.params.name);
  const member = await Member.findOne({ name });
  if (!member) return res.status(404).json({ error: 'العضو مش موجود' });
// مسح تحذيرات العضو
app.post('/api/admin/member/:name/clear-warns', auth, async (req, res) => {
  const name = decodeURIComponent(req.params.name);
  await Member.updateOne({ name }, { warnings: 0 });
  res.json({ ok: true });
});
  // 1. بنمسحه من قائمة الأعضاء
  await Member.deleteOne({ name });
  
  // 2. بنمسح كل حاجة ليها علاقة بيه (فيديوهات، أجازات، تقديمات)
  await Video.deleteMany({ name });
  await Application.deleteMany({ discordId: member.discordId });
  await Leave.deleteMany({ discordId: member.discordId });

  res.json({ ok: true });
});

// جلب كل الأجازات (للأدمن)
app.get('/api/admin/leaves', auth, async (req, res) => {
  const leaves = await Leave.find();
  res.json(leaves);
});

// قبول أو رفض أجازة
app.post('/api/admin/leaves/:id/:action', auth, async (req, res) => {
  const { id, action } = req.params;
  const leave = await Leave.findById(id);
  if (!leave) return res.status(404).json({ error: 'الطلب مش موجود' });
  
  if (action === 'accept') leave.status = 'accepted';
  if (action === 'reject') leave.status = 'rejected';
  await leave.save();
  res.json({ ok: true });
});
app.post('/api/admin/reset', auth, async (req, res) => {
  await Member.updateMany({}, { week: 0, day: 0 });
  res.json({ ok: true });
});

app.post('/api/admin/asset/:kind', (req, res, next) => ['door', 'logo'].includes(req.params.kind) ? next() : res.sendStatus(404), auth, imgUpload.single('image'), async (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'ارفع صورة' });
  const kind = req.params.kind;
  const url = '/img/' + req.file.filename;
  
  await Asset.findOneAndUpdate({ kind }, { url }, { upsert: true });
  res.json({ ok: true });
});

app.listen(PORT, () => {
  console.log(`\n✅ السيرفر شغال على: http://localhost:${PORT}\n🔑 اليوزر: ${ADMIN_USER} | الباسورد: ${ADMIN_PASS}\n`);
})
