# Deploy to GitHub Pages

The project is preconfigured to deploy as a GitHub Pages **project site** at:
`https://<your-github-username>.github.io/<repo-name>/`

## One-time setup

### 1. Create the repo on GitHub
- New repo named e.g. `hamsterclick` (must match the `base` in
  `vite.config.ts` — see step 3 if you pick a different name)
- Push your local code to it.

```bash
cd /Users/aleixperdigo/hamster-tama-react
git init                              # if not already a repo
git add .
git commit -m "v02 — initial deploy-ready"
git branch -M main
git remote add origin https://github.com/<your-username>/<repo-name>.git
git push -u origin main
```

### 2. (If your repo name is **not** `hamsterclick`)
Edit [`vite.config.ts`](./vite.config.ts) and change the `BASE` constant to
match your repo name (with leading and trailing slashes):

```ts
const BASE = process.env.VITE_BASE_PATH ?? '/your-repo-name/'
```

Or set it per-deploy without editing the file:

```bash
VITE_BASE_PATH=/your-repo-name/ npm run deploy
```

### 3. Enable Pages in repo settings
On GitHub: **Settings → Pages → Source → Branch: `gh-pages`** → save.
GitHub will give you the URL (it might take 30 s to a couple of minutes for
the first deploy to be live).

## Each subsequent deploy

```bash
npm run deploy
```

That runs `npm run build` (writes `dist/`) then `gh-pages -d dist` which pushes
the built files to the `gh-pages` branch. GitHub Pages picks it up
automatically.

## Local preview of the production build

```bash
npm run build
npm run preview
```

Vite serves the built bundle at http://localhost:4173/ using the configured
base path. Useful to catch any "works in dev, broken in prod" issues before
pushing.

## Mobile / desktop

The app is responsive:
- **Landscape**: stage on the left as a square, sidebar on the right with
  slots stacked above bars.
- **Portrait**: stage on top as a square, sidebar below as a horizontal strip
  with slots on the left and bars on the right.

Touch-specific tweaks already in place:
- Custom cursor is hidden on touch devices (no mouse to follow).
- `touch-action: manipulation` on the stage avoids the iOS double-tap-zoom
  delay so taps register instantly.
- Hover states are suppressed on touch devices to prevent the "stuck hover"
  after a tap.
