========================================================
  BEAT MANAGEMENT SYSTEM — Hosted Card Profile Service
  by Beat Digital Consult
========================================================

WHAT THIS IS
------------------------------------------------------------
This is the small always-online web service that powers the
Digital Business Card module. Once it's deployed:

  • Every card gets a PERMANENT public link (e.g.
    https://cards.beatdigital.tech/p/bdc-7f2a91)
  • Scanning ANY card's QR code opens that link — a full,
    professional profile page with the person's photo, title,
    company, bio, and buttons to Save Contact, Call, Email and
    WhatsApp them
  • Contact details are NOT printed on the card face itself —
    they only appear after the scan, on this hosted page
  • View / save / share counts are tracked here and pulled
    back into the desktop app's dashboard automatically

The main Beat Management System app (the Windows desktop app)
still runs fully offline for everything else — clients,
invoices, staff, reports, etc. Only the Digital Business Card
QR/profile feature needs this service to be online.

------------------------------------------------------------
QUICK DEPLOY (recommended — Render.com, free tier available)
------------------------------------------------------------
  1. Create a free account at https://render.com
  2. Push this "beat-profile-server" folder to its own GitHub
     repository (or use Render's "Upload" option if you don't
     want to use Git)
  3. In Render: New → Web Service → connect the repo
  4. Settings:
       Runtime:        Node
       Build Command:  npm install
       Start Command:  npm start
  5. Add an Environment Variable:
       API_KEY = (a long random string — see .env.example for
                  how to generate one)
  6. Click Deploy. Render gives you a URL like:
       https://beat-profile-server.onrender.com
  7. Test it: visit  https://YOUR-URL/health  — you should see
     {"status":"ok", ...}

  (Railway.app and Fly.io work the same way — Node web service,
  set the API_KEY env var, deploy.)

------------------------------------------------------------
CONNECTING IT TO beatdigital.tech
------------------------------------------------------------
You can absolutely put this on your own domain. The cleanest
option is a subdomain, e.g. cards.beatdigital.tech:

  1. In your hosting provider (Render/Railway/etc.), add a
     Custom Domain: cards.beatdigital.tech
  2. In your domain's DNS settings (wherever beatdigital.tech
     is managed — GoDaddy, Namecheap, Cloudflare, etc.), add the
     CNAME record your host gives you, something like:
       Type:  CNAME
       Name:  cards
       Value: beat-profile-server.onrender.com
  3. Wait for DNS to propagate (a few minutes to a few hours)
     and for the host to issue an SSL certificate automatically
  4. Once https://cards.beatdigital.tech/health returns OK,
     you're live on your own domain

Alternatively, if you'd rather not use a subdomain, you can
proxy /p/*, /vcf/* and /api/* paths on beatdigital.tech itself
to this service — ask your web host/developer if you want that
route set up instead.

------------------------------------------------------------
CONNECTING THE DESKTOP APP TO THIS SERVICE
------------------------------------------------------------
  1. Open Beat Management System (the desktop app)
  2. Sign in as the Beat Digital Consult owner
  3. Sidebar → Settings → "🌐 Hosted Card Service"
  4. Enter:
       Service URL:  https://cards.beatdigital.tech
                     (or your Render/Railway URL if not using
                     a custom domain yet)
       API Key:      the same value you set as API_KEY above
  5. Click "Test Connection" — it should say ✅ Connected
  6. Save. From now on, every card's "🚀 Publish" button will
     push it live to this service, and every QR code will point
     at its permanent /p/:slug profile link.

------------------------------------------------------------
DATA & SCALING NOTES
------------------------------------------------------------
  • Cards are stored in data/cards.json on the server's disk.
    This is simple and reliable for a small-to-medium number of
    clients/cards. If you expect very high traffic or need
    multi-server redundancy, swap the loadDB()/saveDB()
    functions in server.js for a real database (SQLite,
    Postgres, etc.) — every other route stays exactly the same.
  • Most free hosting tiers (Render free tier especially) spin
    the service down after inactivity and take a few seconds to
    wake back up on the next scan — fine for most small
    businesses, but upgrade to a paid/always-on tier if you
    need instant response on every single scan.
  • Back up data/cards.json periodically if you're on a host
    with an ephemeral filesystem (some free tiers wipe disk on
    redeploy) — or move to a database as noted above.

------------------------------------------------------------
SECURITY NOTES
------------------------------------------------------------
  • API_KEY protects publishing and stats — keep it secret,
    only the desktop app's Settings page should have it.
  • The public profile pages (/p/:slug, /vcf/:slug) are
    intentionally public with no key required — that's the
    whole point, anyone who scans the card should see the
    profile.
  • Card privacy: any card set to "Private" in the desktop app
    simply won't be published here at all.

========================================================
  © 2026 Beat Digital Consult. All rights reserved.
  Beat Management System — Hosted Card Profile Service
========================================================
