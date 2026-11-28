# Deploying a live link

The microphone works only over HTTPS, so use a host that provides it. Render's web service is the simplest.

## Render

1. Push this repo to GitHub.
2. On render.com, choose **New → Web Service** and connect the repo.
3. Set the runtime to **Docker**. Render reads the `Dockerfile` (Node 22, SQLite built in), and the app listens on `PORT`.
4. Set these environment variables:
   - `AGENT_PIN`: a PIN of **6 or more digits** for the judges (put it in your submission notes). For per-clerk records, add `CLERK_PINS=Raju:482913,Sita:771204`.
   - `TRUST_PROXY`: `1`. Render puts one proxy in front of the app, and without this every visitor shares one rate limit.
   - `ALLOW_RESET`: `false`
   - `SEAL_SECRET`: a long random string, so seals stay valid across restarts
   - `DATA_GOV_IN_API_KEY`: your free key, for live prices
   - Optional: `ANCHOR_WEBHOOK_URL` (a Slack or Teams incoming webhook, which receives each day seal), `SARVAM_API_KEY`, `WISPR_API_KEY`, `GEMINI_API_KEY`
5. Deploy, then open `https://<your-app>.onrender.com/healthz`. It should say `ok`.

Free instances sleep when idle and lose files on restart. For the judging window, keep the instance awake or add a Render disk mounted at `/app/data`.

## Railway / Fly.io

Both run the Dockerfile as is. Set the same variables (with `TRUST_PROXY=1`), expose port 3000, and mount a volume at `/app/data` if data should survive restarts.

## Backup and restore

- **Backup:** in the ledger, tap **Download full backup**. Keep the file together with your `SEAL_SECRET`: without the same key, the seals in the backup can't be verified.
- **Restore** (on Docker, with the app stopped):

  ```bash
  docker compose stop
  docker compose run --rm -v "$PWD/backup.json:/backup.json:ro" bolisaathi node scripts/restore.js /backup.json --replace
  docker compose start
  ```

  The restore refuses a backup whose seals don't verify, so a tampered file can't be loaded.
