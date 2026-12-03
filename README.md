# Interform portfolio

The deployable static site is in `dist/`. Interform is the working identity.

## Run locally

Use Node.js 22 or later. Run `npm ci` and `npm run build` to regenerate Tailwind CSS and bundle the frontend libraries. Run `npm run dev` and open the URL printed in the terminal. The existing `dist/` output can also be served directly without rebuilding. Open the HTTP preview so the browser can load the JavaScript modules used for the project cards and motion.

## Personalize

- Edit `dist/assets/content.js` to set the brand, email, LinkedIn, GitHub and résumé path. When an email is configured, the form opens a draft in the visitor’s email app. While the address is blank, valid form entries can be copied.
- Set the verified `url` for each project in the same file. The button opens its contribution details while the URL is blank.
- The project images are illustrated placeholders. Replace each pair of JPEGs with approved project images and adjust the image descriptions and captions. Replace the profile placeholder in `dist/index.html` with your portrait.
- Update the page title and sharing metadata in `dist/index.html` with your personal identity.

The navigation, project details and form are independent of the optional GSAP and Three.js modules. The site respects the operating system’s reduced-motion preference.
