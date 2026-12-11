# By Affiliate Marketing: Spin & Win

## Run locally

1. Install Node.js 24.
2. From the repository root, set an admin password and start the app:

```powershell
$env:ADMIN_PASSWORD = "choose-a-local-password"
npm start
```

3. Open http://localhost:3000. The admin page is http://localhost:3000/admin.

Each phone number can spin once every 24 hours. Past spin results remain in the admin history. Admins can use **Delete user data** on a result to remove every saved spin for that phone number.

## Render backend and Vercel frontend

Render runs the Node.js app and stores its JSON database on a persistent disk. Vercel serves the static pages and proxies `/api/*` requests to that Render service. This keeps the browser on one origin, so the spin cookie works without cross-site cookie settings.

### 1. Deploy the backend to Render

1. Push the repository to GitHub.
2. In Render, choose **New** > **Blueprint** and select this repository. Render reads `render.yaml` from the repository root.
3. Set the prompted `ADMIN_PASSWORD` environment variable to a strong, unique password. Do not put the password in the repository.
4. Create the service. The blueprint uses Node 24, runs `npm start`, and mounts a 1 GB persistent disk at `/var/data`.
5. After deployment, copy the service's public URL, for example `https://spin-and-win.onrender.com`.

The persistent disk requires a paid Render plan. Do not remove the disk or change `DATA_FILE` to the app directory if spin history and prize settings must survive restarts.

### 2. Connect Vercel to Render

1. In `vercel.json`, replace `https://YOUR-RENDER-SERVICE.onrender.com` with the exact Render service URL, keeping `/api/$1` at the end of the destination.
2. Commit and push that change.
3. In Vercel, import the same GitHub repository. Keep the project root as the root directory and use Node.js 24.
4. Deploy. The Vercel site serves the wheel and admin UI; its `/api/*` routes are forwarded to Render.
5. Open both `/` and `/admin` on the Vercel domain and verify that a test spin appears in the admin history.

Use the Vercel URL as the public site. The Render URL also serves the app directly. Both frontends use the same Render data and admin password. If the Render service URL changes, update `vercel.json` and redeploy Vercel.

## Environment variables

| Variable | Required | Purpose |
|---|---:|---|
| `ADMIN_PASSWORD` | Yes in production | Password for `/admin` and admin API actions |
| `NODE_ENV` | No | Set to `production` to enable Secure cookies and require the admin password |
| `DATA_FILE` | No | Database JSON path; Render sets this to `/var/data/data.json` |
| `PORT` | No | Server port; defaults to 3000 locally |

Never commit `.env` files, passwords, or `spin-and-win/data.json`.

## GitHub privacy

`spin-and-win/data.json` is ignored and must not be added to Git tracking. If the file was previously pushed, ignoring or deleting it in a later commit does not remove it from Git history. If it contained real user data, coordinate a history rewrite with collaborators and rotate any exposed credentials before making the repository public.
