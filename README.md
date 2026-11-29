# Zhao Liu — Portfolio Site

A small static site with a button-based home page and one folder per subpage.
No framework, no runtime dependencies.

## Preview

Open `index.html` directly, or serve the folder:

```powershell
cd D:\JOHN46\Dropbox\Works\portfolio\website
python -m http.server 8000
```

Then visit `http://localhost:8000`.

## Structure

```
website/
  index.html                 Home — a few buttons
  pages/
    index.html               All pages index
    portfolio/               The portfolio + 2026 resume subpage
      index.html
      page.json
    _template/               Copy this to create a new page
      index.html
      page.json
    <your-page>/             Any folder with index.html becomes a page
  assets/
    css/site.css
    js/pages-data.js         Generated page/nav manifest
    js/layout.js             Shared header/footer for subpages
    js/home.js               Home buttons from the page manifest
    js/pages.js              All-pages index
    js/gallery-data.js       Generated portfolio manifest
    js/site.js               Portfolio filter + project viewer
    img/                     Web-sized portfolio images
    files/                   Resume PDF
  site.json                  Name, role, email, ArtStation, resume path
  docs/
    PAGE-DROP-IN-GUIDE.zh-CN.pdf
    PAGE-DROP-IN-GUIDE.zh-CN.docx
  build_pages.py             Scans pages/ and rebuilds pages-data.js
  watch_pages.py             Watches pages/ and rebuilds automatically
  build_gallery.py           Rebuilds portfolio image derivatives
  add_image.py               Adds one image to a portfolio project
  projects.json              Portfolio project/image source of truth
```

## Add a page

**Short answer: yes — drag a folder into `pages/`, then run the page index once.**

1. Copy `pages/_template` to `pages/my-page` (or drag any folder with an
   `index.html` into `pages/`).
2. Edit `pages/my-page/page.json`:

```json
{
  "title": "My Page",
  "navLabel": "My Page",
  "description": "A short line for the page index.",
  "order": 2,
  "button": true,
  "nav": true
}
```

3. Edit `pages/my-page/index.html` for the content. Its images can live in the same
   folder, e.g. `pages/my-page/images/hero.jpg`.
4. Rebuild the page index:

```powershell
python build_pages.py
```

5. Refresh the browser. The page appears:
   - as a button on the home page,
   - in the header/footer navigation,
   - on `pages/index.html`.

A folder without `page.json` still works; the folder name becomes the page title.
Folders starting with `_` or `.` are ignored (`pages/_template` is the template).

### Make it automatic

Run this once and leave it open:

```powershell
python watch_pages.py
```

It checks `pages/` every two seconds, rebuilds `pages-data.js` when a folder changes,
and prints when it updates. Refresh the browser to see the new button/page.

A browser cannot list local folders by itself, so the tiny build step is what turns a
dropped folder into a navigation entry.

完整中文指南（PDF / Word）：`docs/PAGE-DROP-IN-GUIDE.zh-CN.pdf`、
`docs/PAGE-DROP-IN-GUIDE.zh-CN.docx`

### Hide a page from the home or nav

In `page.json`:

- `"button": false` — keep it out of the home-page buttons.
- `"nav": false` — keep it out of the header/footer navigation.
- `"order": 3` — sort position.

## Add an image to the portfolio

Put the original image anywhere in the workspace:

```powershell
python add_image.py "D:\path\new-shot.jpg" --project wings-of-icaria --caption "New shot"
```

That appends it to `projects.json`, creates full/card/thumb JPEGs in `assets/img/`, and
regenerates `gallery-data.js`.

Available project slugs:

- `wings-of-icaria`
- `home-run-derby-vr`
- `superracer`
- `dark-alley`
- `lucid-dream`
- `furlastic-duo`
- `tang-roof-tile`

To add a whole project, add a project block to `projects.json` and run
`python build_gallery.py`.

## Edit the site

- `index.html` — home page shell; buttons are rendered from `pages-data.js`.
- `pages/portfolio/index.html` — portfolio and resume subpage.
- `assets/css/site.css` — layout, type, colors, responsive rules.
- `site.json` — shared name/email/ArtStation/resume.
- `pages/*/page.json` — page title, description, order, nav/button visibility.
- `assets/js/pages-data.js` and `assets/js/gallery-data.js` — generated; do not edit.

The build helpers need Python and Pillow (`python -m pip install -r requirements.txt`).
The published site itself has no dependencies.

## Deploy

Upload the whole `website` folder to any static host (Netlify, Vercel, GitHub Pages,
Cloudflare Pages). There is no build step for the published site; the generated
`pages-data.js` and `gallery-data.js` are already included.

