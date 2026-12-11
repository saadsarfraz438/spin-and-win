# By Affiliate Marketing: Spin & Win

## Run locally

1. Install Node.js 18 or newer.
2. From the repository root run:

```powershell
$env:NODE_ENV = "development"
$env:ADMIN_PASSWORD = "moeezbeta"
npm start
```

3. Open http://localhost:3000. The admin page is http://localhost:3000/admin.

Each phone number can spin once every 24 hours. Past spin results remain in the admin history. Admins can use **Delete user data** on a result to remove every saved spin for that phone number.

## Environment variables

| Variable | Required | Purpose |
|---|---:|---|
| `ADMIN_PASSWORD` | Yes in production | Password for `/admin` and admin API actions |
| `NODE_ENV` | No | Set to `production` to enable Secure cookies and require the admin password |
| `PORT` | No | Local server port; defaults to 3000 |

Never commit `.env` files or passwords. Copy `.env.example` locally and replace placeholders.

## Azure App Service

1. Create a Linux App Service with Node 18+.
2. Set `NODE_ENV=production` and `ADMIN_PASSWORD` to a strong secret in App Service > Configuration > Application settings.
3. Set the startup command to `npm start`.
4. Deploy the repository.
5. Configure HTTPS and use an external persistent database or Azure Storage-backed mount. The included `data.json` file is not suitable for reliable multi-instance production storage.

## Vercel

1. Import the GitHub repository and keep the repository root as the project root.
2. Add `NODE_ENV=production` and `ADMIN_PASSWORD` as environment variables for Production (and Preview if needed).
3. Deploy.

`vercel.json` serves the static pages and routes `/api/*` to the Node handler.

**Important:** Vercel serverless instances have ephemeral local storage. `data.json` writes are not durable or shared across instances. Use a Vercel-compatible database such as Postgres/Redis before a public launch.

## GitHub privacy

`spin-and-win/data.json` is ignored and should be removed from Git tracking:

```powershell
git rm --cached spin-and-win/data.json spin-and-win/data.json.tmp
git add .gitignore
git commit -m "Remove local data and secret files from tracking"
```

If the file was previously pushed, removing it in a later commit does not remove it from Git history. Rewrite history and force-push only after coordinating with collaborators, or rotate/delete all exposed passwords and sensitive data.
