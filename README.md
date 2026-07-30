# FORGE

A cinematic, scroll-driven studio website built with semantic HTML, custom CSS,
GSAP, and a curated video reel.

## Run locally

Serve the directory through a local HTTP server so media loading and browser
security rules match production:

```bash
npx serve .
```

Open the URL printed by the command. No build step is required.

## Structure

- `index.html` — page content and document metadata
- `css/style.css` — responsive visual system
- `js/main.js` — motion, navigation, and interaction behavior
- `assets/vid/` — locally hosted reel footage

## Production checklist

- Compress replacement footage before adding it to `assets/vid/`.
- Confirm that every video is licensed for public distribution.
- Test keyboard navigation, reduced-motion mode, and mobile Safari before launch.
