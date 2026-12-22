# Tripp Too Much: 90s Desktop

Tripp's personal site: a strange 90s computer desktop where the resident creature is a living swiss army knife. It folds out a different set of tools in every section.

| Section | What it does |
| --- | --- |
| People | One blade per artist. Point at one to change the wallpaper, click to open their homepage. |
| Watch | A wall of 3D monitors. Click one and it flies up and plays. |
| Mixes | A spreadsheet of mixes and a record you can grab and scratch. |
| Merch | Products hanging off the knife. Buy buttons turn on when there is a link. |
| Helix | Everyone on one strand, all the work on the other. Drag to spin. |
| Tripp | About, email, links. |

## Run it

You need [Node.js](https://nodejs.org) (the current LTS version is fine).

```bash
git clone https://github.com/CryptoDoru/tripp-desktop.git
```

```bash
cd tripp-desktop
```

```bash
npm install
```

```bash
npm run dev
```

Open the address it prints. The page updates by itself every time you save a file.

`npm run build` writes the finished site to `dist/`. It is plain files, so any static host works.

## Add things

Everything lives in `src/content.js`. Files go in `public/`.

**A video.** Put the mp4 in `public/media`, add an entry to `videos` with `file: 'media/name.mp4'` and a `poster` image. It then plays live on the 3D monitor and full screen. With only a `youtube` id, the monitor shows the poster and YouTube plays when opened. Every four videos make another bank of monitors.

**A mix.** Put the mp3 in `public/audio` and set `file`, `date`, `length` and `note` on a row in `mixes`. "Test beat" is a placeholder made for this build, not one of Tripp's mixes. Delete it when the first real one goes in.

**Merch.** Set `price` and `url` on an item and its Buy button appears. The three items are mock-ups. The link can be Shopify, Big Cartel, Stripe or anything else.

**A person.** Add them to `people` with a small transparent PNG as `emblem` (it gets extruded into 3D) and a spinning `gif`. Give their page a look with a `.page-<id>` block in `src/pages.css`, and pick or write a wallpaper in `src/world/backdrop.js`.

Large video files: GitHub refuses files over 100 MB, so long videos should live on a video host or storage bucket, with the full `https://` address in `file`. That host has to allow cross-origin (CORS) requests, or the 3D monitor and the record cannot read the file.

## Where things are

- `src/main.js` ties it together: layout, pointer, sections, dialogs
- `src/world/` is the 3D: knife, tools, helix, wallpapers, screen effects
- `src/styles.css` is the desktop, `src/pages.css` is the artist homepages
- `scripts/single-file.mjs` packs the site into one HTML file (`npm run preview:file`)

Without WebGL the site falls back to a plain page with the same content. With reduced motion turned on, things stop spinning.

## Fonts

- VCR OSD Mono by Riciery Santos Leal
- Mister Pixel by Christophe Badani, Velvetyne, under the Velvetyne Black Licence
- UnifrakturCook, SIL Open Font License
