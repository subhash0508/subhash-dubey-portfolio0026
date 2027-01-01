# Subhash Dubey portfolio

Live: https://subhash0508.github.io/subhash-dubey-portfolio0026/

A static site on GitHub Pages. No server is needed.

## Edit the content

- `projects.js`: showreel projects. Add or change a video here.
- `index.html`: all other text, newsroom work, experience, awards, toolkit and contact links.
- `style.css`: colours and layout.
- `reel.js`: the showreel gallery.
- `assets/`: images, videos, award scans and the résumé PDF.

After a change to `style.css`, `reel.js` or `projects.js`, raise the `?v=` number in `index.html` so visitors get the new file.

## 3D scenes

- `src/hero.js`: portrait and 3D name.
- `src/lab.js`: the AI Lab room and camera.
- `src/screens.js`: the animated screens on the monitors.
- `tex/room/`: lighting baked in Blender (`s/` holds smaller files for phones).
- `studio.js`: the packed studio model.

Run `npm install`, then `npm run build` to rebuild `scene.js`.

### The world outside the lab

- `src/world.js`: the scene and the car. `src/weather.js`: Rain, Fog, Evening and Day, with every number. `src/look.js`: wet ground, puddles, lamps and headlights on every surface. `src/post.js`: fog, glow and film colour. `src/place.json`: where the trees stand.
- `tex/real/`: textures (colour, normal, roughness) and the light baked in Blender (`*_light`, `*_ao`). `s/` holds smaller files for phones.
- Add `?weather=day` (or fog, evening, rain) to the address to start in that weather.

## Credits

- Car: [Car Concept](https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/CarConcept), by Eric Chadwick, © 2024 Darmstadt Graphics Group GmbH, CC BY 4.0. Recoloured, simplified and logos removed.
- Trees: grown with [EZ-Tree](https://github.com/dgreenheck/ez-tree) by Daniel Greenheck, MIT.
