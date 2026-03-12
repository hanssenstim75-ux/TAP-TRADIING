const http = require('http');
const https = require('https');
const fs = require('fs');

const WEBHOOK = 'https://discord.com/api/webhooks/1481741094466224198/3iTNUkwqxXAizQf5gIe7LAGGw2WngGCdWdrSUWv_rrtn_fxxuOjoK0lkqgVtaTopZU9o';
const STATE_FILE = './scheduled-status.json';
const PORT = 3000;

// Brussels timezone — CET (UTC+1) / CEST (UTC+2)
// node-cron uses server local time, so we convert 9 AM Brussels to UTC dynamically
const CRON_SCHEDULE = '0 9 * * *'; // Run daily at 9 AM — server must be set to Europe/Brussels TZ

const states = {
  IN:       { color: 2022250,  emoji: '🟢', desc: 'Trading today — stay focused, stay sharp.' },
  WATCHING: { color: 16742938, emoji: '🟡', desc: 'On the sidelines today — patience is a position.' },
  OUT:      { color: 16724800, emoji: '🔴', desc: 'No trade today — discipline over FOMO, always.' },
};

// --- State helpers ---
function saveStatus(status) {
  fs.writeFileSync(STATE_FILE, JSON.stringify({
    status,
    setAt: new Date().toISOString(),
    posted: false
  }));
}

function loadStatus() {
  try {
    return JSON.parse(fs.readFileSync(STATE_FILE));
  } catch {
    return null;
  }
}

function markPosted() {
  const s = loadStatus();
  if (s) {
    s.posted = true;
    fs.writeFileSync(STATE_FILE, JSON.stringify(s));
  }
}

// --- Discord poster ---
function postToDiscord(status) {
  const st = states[status];
  if (!st) { console.error('Unknown status:', status); return; }

  const dateStr = new Date().toLocaleDateString('en-US', {
    weekday: 'long', month: 'long', day: 'numeric',
    timeZone: 'Europe/Brussels'
  });

  const body = JSON.stringify({
    username: 'TAP Trading',
    embeds: [{
      title: `${st.emoji}  Today I am ${status}`,
      description: `${st.desc}\n\n*Time & Precision Trading*`,
      color: st.color,
      footer: { text: `TAP Trading · ${dateStr}` },
      timestamp: new Date().toISOString()
    }]
  });

  const url = new URL(WEBHOOK);
  const options = {
    hostname: url.hostname,
    path: url.pathname,
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Content-Length': Buffer.byteLength(body)
    }
  };

  const req = https.request(options, res => {
    console.log(`[${new Date().toISOString()}] Discord response: ${res.statusCode}`);
    if (res.statusCode === 204 || res.statusCode === 200) {
      console.log(`✅ Posted "${status}" to Discord`);
      markPosted();
    } else {
      console.error(`❌ Discord error: ${res.statusCode}`);
    }
  });

  req.on('error', e => console.error('Request error:', e));
  req.write(body);
  req.end();
}

// --- Scheduler (runs every minute, fires at 9:00 AM Brussels) ---
function startScheduler() {
  console.log('⏰ Scheduler running — fires at 9:00 AM Europe/Brussels daily');

  setInterval(() => {
    const now = new Date();
    const brusselsTime = now.toLocaleString('en-US', { timeZone: 'Europe/Brussels' });
    const bDate = new Date(brusselsTime);
    const h = bDate.getHours();
    const m = bDate.getMinutes();

    if (h === 9 && m === 0) {
      const saved = loadStatus();
      if (!saved) {
        console.log('⚠️  9 AM reached but no status set — skipping');
        return;
      }
      if (saved.posted) {
        console.log('ℹ️  Already posted today — skipping');
        return;
      }
      console.log(`🚀 9 AM Brussels — posting "${saved.status}"...`);
      postToDiscord(saved.status);
    }
  }, 60 * 1000); // Check every minute
}

// --- HTTP Server (receives status from your dashboard) ---
const server = http.createServer((req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    res.writeHead(204); res.end(); return;
  }

  // POST /status — save tonight's pick
  if (req.method === 'POST' && req.url === '/status') {
    let body = '';
    req.on('data', c => body += c);
    req.on('end', () => {
      try {
        const { status } = JSON.parse(body);
        const s = (status || '').toUpperCase().trim();
        if (!states[s]) {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: 'Invalid status. Use IN, WATCHING, or OUT.' }));
          return;
        }
        saveStatus(s);
        console.log(`[${new Date().toISOString()}] Status set: ${s}`);
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: true, status: s, message: `Scheduled! "${s}" will post at 9:00 AM Brussels time.` }));
      } catch {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Invalid JSON' }));
      }
    });
    return;
  }

  // GET /status — check what's scheduled
  if (req.method === 'GET' && req.url === '/status') {
    const saved = loadStatus();
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(saved || { status: null, message: 'Nothing scheduled yet' }));
    return;
  }

  // GET /post-now — manual trigger (for testing)
  if (req.method === 'GET' && req.url === '/post-now') {
    const saved = loadStatus();
    if (!saved || !saved.status) {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'No status scheduled' }));
      return;
    }
    postToDiscord(saved.status);
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ ok: true, message: `Manually posted "${saved.status}"` }));
    return;
  }

  res.writeHead(404); res.end();
});

server.listen(PORT, () => {
  console.log(`🟢 TAP Trading scheduler running on port ${PORT}`);
  startScheduler();
});
