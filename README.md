# Fungi432 portfolio

Aman Gangwar's portfolio: lime and black ink, driven by scroll. Vite, GSAP, Lenis and raw WebGL2.

    npm install
    npm run dev      # http://localhost:5432
    npm run build    # static site in dist/
    npm test

- `index.html` holds all the words. Each `<section>` is a scene: `data-shape` is its object, `data-hold` how many screens it stays.
- `src/ink.js` draws the ink: points melt into a density field, letters are distance fields, everything is XOR'd.
- `src/shapes.js` builds the objects as point clouds. `src/main.js` ties them to the scroll.

The layout idea is inspired by [Plastic Human](https://plastichuman.org/) by Bohdan Ratiiev; the code is written from scratch and none of its files are used.
Jesko model: [GT Cars](https://sketchfab.com/3d-models/koenigsegg-jesko-absolut-1de33d09e06d4663b0107598213388d6), CC BY 4.0.
