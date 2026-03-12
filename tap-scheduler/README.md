# TAP Trading — Discord Scheduler

Posts your daily IN / WATCHING / OUT status to Discord at **9:00 AM Brussels time** automatically.

You pick the night before. It posts itself in the morning.

---

## Deploy to Railway (10 minutes, free)

1. Push this folder to a GitHub repo (can be private)
2. Go to https://railway.app → New Project → Deploy from GitHub repo
3. Select your repo — Railway auto-detects Node.js
4. Go to your service → **Variables** → add:
   - `TZ` = `Europe/Brussels`
5. Click **Deploy** — your scheduler is live 24/7

Your server URL will look like:
`https://tap-scheduler-production-xxxx.up.railway.app`

---

## How to use

### Night before — pick your status

Send a POST request from your dashboard to:
```
POST https://YOUR-RAILWAY-URL/status
Content-Type: application/json

{ "status": "IN" }
```

Valid values: `IN`, `WATCHING`, `OUT`

### At 9:00 AM Brussels — fires automatically

No action needed. The scheduler checks every minute and posts to Discord when it hits 9:00 AM.

### Check what's scheduled

```
GET https://YOUR-RAILWAY-URL/status
```

### Manual test (post immediately)

```
GET https://YOUR-RAILWAY-URL/post-now
```

---

## Connect your dashboard

In the dashboard widget, update the fetch URL to your Railway server:

```javascript
const SERVER = 'https://YOUR-RAILWAY-URL';

// When user taps a status the night before:
const res = await fetch(`${SERVER}/status`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ status: 'IN' }) // or WATCHING / OUT
});
const result = await res.json();
// result.message → "Scheduled! "IN" will post at 9:00 AM Brussels time."
```

---

## Cost

Railway free tier includes $5 of credit/month — this scheduler uses ~$0.50/month. Effectively free.
