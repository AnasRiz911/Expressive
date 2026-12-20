# Expressive

Restyle every website in **Material 3 Expressive**: big rounded shapes, tonal controls and springy motion. For Chrome, Edge, Brave, Firefox and Firefox for Android.

[**Download the latest release**](https://github.com/AnasRiz911/Expressive/releases/latest)

| Before | After (Balanced) | After (Full, teal) |
|---|---|---|
| <img src="docs/screens/before.png" width="300" alt="A page before"> | <img src="docs/screens/after.png" width="300" alt="The same page restyled"> | <img src="docs/screens/after-full-teal.png" width="300" alt="The same page at Full strength in teal"> |

*A test page, before and after. Screenshots come from the automated tests in real Chrome.*

## What it does
- **Reshapes:** pill buttons, rounded fields and selects, cards, panels, pictures, code blocks, badges, highlights and pop-ups.
- **Keeps what should stay:** circles stay circles, and full-width bars and page wrappers stay square. Colours the site chose are left alone; only plain browser-default controls get a tonal fill.
- **Moves:** buttons squash and spring back, and pop-ups pop in. This can be turned off, and it stops if your system asks to reduce motion.
- **Colours:** native checkboxes, sliders, scrollbars, text selection and focus rings take your accent. Choose one of eight tones, or let it match the site. On dark pages it uses a lighter tone so it stays visible.
- **Reaches everywhere:** every site, inside frames, inside shadow roots (including closed ones), and parts added after the page loads.
- **Settings per site**, applied instantly without reloading. Apps that draw their own screen (Google Docs, Figma and others) start switched off.
- **Leave something alone:** tap a part of a page that looks wrong and Expressive skips it from then on.

## Strength
| Level | What is restyled |
|---|---|
| Gentle | Buttons, fields and pop-ups only |
| Balanced | Also cards, pictures, code and badges |
| Full | Everything that is drawn as a box |

## Install
1. Download the ZIP from the [latest release](https://github.com/AnasRiz911/Expressive/releases/latest) and unzip it.
2. **Chrome, Edge, Brave:** open `chrome://extensions`, turn on Developer mode, choose **Load unpacked**, and pick the unzipped folder.
3. **Firefox (desktop):** open `about:debugging`, choose **This Firefox**, then **Load Temporary Add-on**, and pick `manifest.json`. Firefox removes temporary add-ons when it closes; a permanent install needs a signed add-on from addons.mozilla.org.
4. **Firefox for Android:** only signed add-ons from the add-on store can be installed. It is not published there yet.

## Limits
- It changes how elements look, not how a page is laid out, so a site will not turn into a Material app. It makes it feel like one.
- Sites that draw everything on a canvas have nothing to restyle.
- Very custom sites can look odd. Use **Leave something alone**, lower the strength, or turn the site off.
- Pages the browser does not let extensions touch (settings pages, extension stores) cannot be restyled.

## Privacy
No data is collected or sent anywhere. See [PRIVACY.md](PRIVACY.md).

## How it works
`engine.js` runs inside each page. It reads each element's current style, decides whether it is a button, field, card, picture and so on, and marks it; a stylesheet turns the marks into shapes and motion. It works in small slices so large pages stay responsive (a page with 6,000 boxes is restyled in a fraction of a second). `bridge.js` hands it your settings. Nothing is changed in the site's own files.

## Tests
`node test/unit.js` checks settings and colour logic. `test/e2e.js` drives real Chrome with the real extension against awkward test pages: plain controls, styled sites, closed shadow roots, frames, late elements, dark pages, live setting changes, the picker and a very large page. GitHub Actions runs both on every push.

## Developer
Anas Rizwan · [anasrizz@proton.me](mailto:anasrizz@proton.me) · [@AnasRiz911](https://github.com/AnasRiz911)

## Licence
MIT, see [LICENSE](LICENSE). Not affiliated with Google. "Material Design" is a trademark of Google LLC.
