/*
  ┌──────────────────────────────────────────────────────────────┐
  │  EVERYTHING YOU'D WANT TO CHANGE LIVES IN THIS FILE.         │
  │  Files go in /public, then point at them here.               │
  └──────────────────────────────────────────────────────────────┘
*/

export const site = {
  email: 'tripptoomuch@gmail.com',
  links: [
    { label: 'Twitch', href: 'https://twitch.tv/tripptoomuch' },
    { label: 'YouTube', href: 'https://www.youtube.com/@tripptoomuch' },
    { label: 'Instagram', href: 'https://www.instagram.com/tripptoomuch' },
    { label: 'Twitter', href: 'https://twitter.com/tripptoomuch' },
    { label: 'SoundCloud', href: 'https://soundcloud.com/tripptoomuch' },
    { label: 'Discord', href: 'https://discord.gg/fHqDtNg' },
  ],
}

/*
  VIDEOS
  Best quality: put an .mp4 in /public/media and set   file: 'media/my-video.mp4'
  It then plays live on the 3D monitor AND full screen, with no YouTube branding.
  Optional: loop: 'media/my-video-loop.mp4' (a short silent clip just for the monitor).
  No file yet? Set youtube: '<id>' and it plays from YouTube when opened.
  Every 4 videos make a new bank of monitors automatically.
*/
export const videos = [
  {
    id: 'shogun-gungibungo',
    title: 'The Legend of Shogun Gungibungo',
    credit: 'A TRIPP video. Music by Knxwledge.',
    year: '2023',
    youtube: '5fD9YZH3DM0',
    poster: 'media/shogun-gungibungo.jpg',
  },
  {
    id: 'zathra-dr3ad',
    title: 'ZATHRA - Dr3ad',
    credit: 'Visualizer. Visuals by TRIPPTOOMUCH.',
    year: '2025',
    youtube: 'om3gTcXI_gI',
    poster: 'media/zathra-dr3ad.jpg',
  },
  {
    id: 'zack-vs-barkeisha',
    title: 'Zack Fox vs. Barkeisha',
    credit: 'A TRIPP video. Zack Fox and Ethereal square up in UFC.',
    year: '2020',
    youtube: 'jNCJHxx380Y',
    poster: 'media/zack-vs-barkeisha.jpg',
  },
  {
    id: 'ethereal-reaction',
    title: 'ETHEREAL - Reaction',
    credit: 'Official video. Post FX by TrippTooMuch. Shot by Father, edited by Ethereal.',
    year: '2023',
    youtube: 'DCC0lOEpLUc',
    poster: 'media/ethereal-reaction.jpg',
  },
]

/*
  PEOPLE
  emblem: any small transparent PNG (about 60 to 150px wide). It gets extruded into 3D.
  gif:    the original spinning GIF, shown on their page.
  did:    what you did for them.   videos: ids from the list above.
  images: extra pieces to show.    world: which background they get (see src/world/backdrop.js).
  Each page's look lives in src/pages.css under .page-<id>.
*/
export const people = [
  {
    id: 'knxwledge',
    name: 'Knxwledge',
    role: 'Producer',
    years: '2020 to now',
    did: ['Creative / artistic direction', 'Broadcasting development', 'Community building', 'Graphic design'],
    emblem: 'emblems/knxwledge.png',
    gif: 'gifs/knxwledge.gif',
    world: 1,
    links: [{ label: 'twitch.tv/knxwledge', href: 'https://twitch.tv/knxwledge' }],
    images: [{ src: 'media/knx-studio-by-omiro030.jpg', alt: 'Line drawing of Knxwledge at his keyboards', caption: 'Line art sketch by omiro030' }],
    videos: ['shogun-gungibungo'],
  },
  {
    id: 'father',
    name: 'Father',
    role: '',
    years: '',
    did: [],
    emblem: 'emblems/father.png',
    gif: 'gifs/father.gif',
    world: 2,
    links: [],
    images: [],
    videos: ['ethereal-reaction'],
  },
  {
    id: 'zack-fox',
    name: 'Zack Fox',
    role: '',
    years: '',
    did: [],
    emblem: 'emblems/zack-fox.png',
    gif: 'gifs/zack-fox.gif',
    world: 3,
    links: [{ label: 'twitch.tv/zackfox', href: 'https://twitch.tv/zackfox' }],
    images: [],
    videos: ['zack-vs-barkeisha'],
  },
  {
    id: 'devin-morrison',
    name: 'Devin Morrison',
    role: '',
    years: '',
    did: [],
    emblem: 'emblems/devin-morrison.png',
    gif: 'gifs/devin-morrison.gif',
    world: 4,
    links: [],
    images: [],
    videos: [],
  },
  {
    id: 'ethereal',
    name: 'Ethereal',
    role: 'Rapper / producer',
    years: '2016 to now',
    did: ['Creative / artistic direction', 'Broadcasting development', 'Graphic design'],
    emblem: 'emblems/ethereal.png',
    gif: 'gifs/ethereal.gif',
    world: 5,
    links: [{ label: 'twitch.tv/liletherealz', href: 'https://twitch.tv/liletherealz' }],
    images: [],
    videos: ['ethereal-reaction', 'zack-vs-barkeisha'],
  },
  {
    id: 'erick-the-architect',
    name: 'Erick the Architect',
    role: 'Artist / producer',
    years: '2020 to now',
    did: ['Creative / artistic direction', 'Broadcasting development', 'Community building', 'Graphic design'],
    emblem: 'emblems/erick-the-architect.png',
    gif: 'gifs/erick-the-architect.gif',
    world: 6,
    links: [{ label: 'twitch.tv/erickthearchitect', href: 'https://twitch.tv/erickthearchitect' }],
    images: [{ src: 'media/architects-corner.jpg', alt: "Architect's Corner banner: a dove over water beside a portrait of Erick", caption: "Architect's Corner" }],
    videos: [],
  },
  {
    id: 'cory-henry',
    name: 'Cory Henry',
    role: '',
    years: '',
    did: [],
    emblem: 'emblems/cory-henry.png',
    gif: 'gifs/cory-henry.gif',
    world: 7,
    links: [],
    images: [],
    videos: [],
  },
  {
    id: 'dom-mclennon',
    name: 'Dom McLennon',
    role: '',
    years: '',
    did: [],
    emblem: 'emblems/dom-mclennon.png',
    gif: 'gifs/dom-mclennon.gif',
    world: 8,
    links: [],
    images: [],
    videos: [],
  },
]

/*
  DJ MIXES
  Put the audio in /public/audio and set   file: 'audio/mix-001.mp3'
  Rows without a file show up as an empty slot.
*/
export const mixes = [
  { title: 'Test beat', file: 'audio/test-beat.mp3', date: '', length: '0:23', note: 'Placeholder. Not a Tripp mix.', loop: true },
  { title: 'Mix 001', file: '', date: '', length: '', note: 'Empty slot' },
  { title: 'Mix 002', file: '', date: '', length: '', note: 'Empty slot' },
  { title: 'Mix 003', file: '', date: '', length: '', note: 'Empty slot' },
]

/*
  MERCH
  kind: 'tee' | 'stickers' | 'tape'. art: a transparent PNG printed on it.
  Set price and url (Shopify, Big Cartel, Stripe link...) and the Buy button turns on.
*/
export const merch = [
  { id: 'tee', kind: 'tee', name: 'Laser Cat tee', art: 'emblems/laser-cat.png', price: '', url: '' },
  { id: 'tape', kind: 'tape', name: 'Mix tape', art: '', price: '', url: '' },
  { id: 'stickers', kind: 'stickers', name: 'Sticker sheet', art: 'emblems/laser-cat.png', price: '', url: '' },
]
