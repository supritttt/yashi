# A Little World Called ASMITA

A playful four-page React and Vite website inside a Windows 95-inspired desktop, styled in royal purple, white, and electric magenta. Explore a Y2K scrapbook of 12 photos, a camera-powered PhotoBooth, a photo editor, mini-games, music, and tiny surprises.

## Run it on your computer

1. Install [Node.js](https://nodejs.org/) (the current LTS version is recommended).
2. Open a terminal in this folder.
3. Install the project packages:

   ```sh
   npm install
   ```

4. Start the local website:

   ```sh
   npm run dev
   ```

5. Open the local address printed in the terminal (usually `http://localhost:5173`).

To check TypeScript, run `npm run typecheck`. To make a production build, run `npm run build`; preview it locally with `npm run preview`.

## Install and use offline

- Visit the production site over HTTPS (or localhost), then choose **Install app** in your browser. On iPhone or iPad, use Safari's **Share → Add to Home Screen**.
- After the first online visit, the app shell and assets you visit are cached for later offline use. Large video and audio files are not cached.
- The development server does not register the service worker; use `npm run build` and `npm run preview` to test installation and offline behavior locally.

## Explore it

- Explore the desktop using its icons, windows, Start menu, and taskbar. On phones, touch and drag icons to move them, then tap to open. ASMITA.exe starts closed; click its icon once to open it. Other icons open with a double-click on desktop or a single tap on touch screens.
- Personalize the wallpaper, icon style and size, and desktop stickers. The setup is saved in your browser and can be shared with a link.
- Use the in-site navigation to move between **Home**, **Scrapbook**, **Playroom**, and **Birthday**; browser back and forward work too.
- Home features a photo of ASMITA; the Scrapbook contains all 12 gallery photos.
- The supplied video plays muted in a loop as a softly blurred, purple-magenta desktop wallpaper. Reduced-motion preferences use the static gradient wallpaper instead.
- Custom-drawn vector cat stickers are sprinkled through the main sections as lightweight decorations.
- Five cat stickers hide their own sweet notes; find them all to unlock a bonus message.
- The Playroom includes a happy-thought jar, date-idea generator, compliment vending machine, and a heart-catching game: catch five hearts in 10 seconds to win a tiny prize.
- The scrapbook uses a hand-drawn gallery line, the purple-white-magenta palette, and chrome-inspired Y2K accents.
- The scrapbook cards shuffle into place as you scroll; Pookie blinks, the happy-thought notes animate in, and buttons pop a tiny heart. Reduced-motion preferences are respected.
- A live countdown points to December 20; the birthday surprise stays sealed until that date, then opens with a personal greeting, photo highlights, confetti, and the mixtape.
- Open the existing **Mixtape Player** desktop icon for music search, official provider playback, trending songs and artists, likes, playlists, recent history, and playback controls. The player stays in that window; minimizing or closing it pauses playback.
- Music streams directly from the configured providers; the site does not download or rehost songs.
- Pookie hides the first letter. Tap the mascot five times in a row to find it, then enter **Rohan** or **Suprit** (capitalization does not matter) to reveal the letter.
- A second, much subtler letter is tucked away near the status strip: click the tiny sparkle in the top bar seven times to uncover it.
- On desktop, Pookie follows the mouse, looks toward the pointer, and smiles when you hover or tap it. It pauses under the pointer so it is easy to click; on touch screens it stays in the corner.
- A purple-magenta tracker scans visible photos, cards, headings, and controls. Its reticle glides between elements with a dotted trail, rather than following the pointer; in the Photo Booth it stays subtle and tracks preview images instead of controls.
- Easter eggs: click the footer flower or top-left wordmark five times; tap Pookie five times to discover the hidden letter; click the tiny sparkle in the top status bar seven times for a second secret note; or enter the classic Konami Code for a color-party surprise.

## Camera and photo editor

- The Playroom PhotoBooth provides a live filtered camera preview and lets you create a single Polaroid or a four-photo strip.
- The camera stays off until you turn it on. Camera access requires browser permission and a secure context (HTTPS or localhost). Captures stay on your device and are not uploaded.
- The photo editor can open or drop in an image, apply and adjust Y2K filters, undo or redo edits, compare with the original, and export a full-resolution PNG or JPG. Editing happens in your browser.

## Mixtape providers

1. Copy `.env.example` to `.env.local` and add the provider settings you want to use. Restart the Vite server after changing environment values.
2. `VITE_YOUTUBE_API_KEY` enables YouTube music and artist discovery. This key is visible in the browser bundle, so restrict it in Google Cloud to your website origins and the YouTube Data API. Playback uses the official YouTube IFrame Player.
3. `VITE_JAMENDO_CLIENT_ID` enables search and popular tracks from Jamendo. Tracks play from Jamendo's returned stream URL; check each track's linked license for usage terms.
4. `VITE_SOUNDCLOUD_API_BASE_URL` is optional and must point to an HTTPS backend you operate. The frontend calls `GET /tracks?query=...&limit=12` and `GET /charts?kind=trending&genre=all-music&limit=12`; each endpoint should return official SoundCloud track records as an array or `{ "collection": [...] }`. The backend must use SoundCloud's authorized API/OAuth flow and keep all client secrets and tokens server-side. This Vite project does not include that backend.
5. The player starts with a small curated set of real official YouTube videos; audio is played by YouTube's IFrame Player and is never bundled by this site. Without API credentials, live search, trending results, and artist discovery remain unavailable. The browser library stores liked tracks, playlists, recent tracks, and playback preferences locally.
6. Hayasaka was used as a feature reference, not as a source of Saavn streams. JioSaavn's published Terms of Use restrict automated or unofficial access, including programming interfaces, unless separately permitted. The Mixtape therefore does not call the unofficial Saavn API or consume its media URLs; **Open on JioSaavn** sends searches to JioSaavn's official website for playback there.

## Touch, motion, and privacy

- On touch screens, desktop icons open with one tap; controls have press feedback, and scrollable panels support touch scrolling. On desktop, icons open with a double-click.
- Page turns, photo reveals, and other small animations respect the system's reduced-motion preference.
- The interface supports keyboard navigation, includes a skip-to-content link, and shows focus styles. The custom heart cursor is decorative; standard browser controls remain available.

The social-preview still in `public/asmita-bokeh-poster.jpg` is from [Denys Gromov on Pexels](https://www.pexels.com/video/romantic-heart-shaped-bokeh-at-night-30369883/) and is used under the [Pexels license](https://www.pexels.com/license/).
