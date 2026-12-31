# kbach-khmer

A framework-independent JavaScript library that draws repeating borders,
repeating patterns, icons and loading animations as SVG and CSS, from plain,
validated data. It is made for Khmer ornament in digital interfaces.

> **Early release. It contains no reviewed Khmer artwork yet.** Inside are 129
> [studies](#studies): drawings of named Khmer ornaments made by an AI. No Khmer
> artist or specialist has checked them, and their reuse terms are not decided.
> Before 1.0, a minor version may change the API.

- ESM only, with TypeScript declarations.
- No runtime dependencies. No React, Vue, DOM, network or backend dependency.
- No import side effects: nothing touches the DOM, injects CSS or reads globals.
- Works in browsers, in Node.js ≥ 22.12 and during server rendering.
- Assets are plain data bundled with the package, so rendering never contacts
  a catalog server.

## Install

```bash
npm install kbach-khmer
```

Vite, webpack, Next.js, Vitest and Node.js ES modules need no extra setup. The
package has ES modules only, so these need one step:

- **A CommonJS file.** `require` does not find the package. Inside an `async`
  function, use `const { renderBorder } = await import("kbach-khmer");`.
- **TypeScript.** Set `moduleResolution` to `bundler`, `node16` or `nodenext`. The
  older `node` and `node10` do not find the package.
- **Jest.** Put `"type": "module"` in your `package.json` and start Jest with
  `node --experimental-vm-modules node_modules/jest/bin/jest.js`.

## Entry points

| Import path                         | Contents                                                          |
| ----------------------------------- | ----------------------------------------------------------------- |
| `kbach-khmer`                       | Public API: rendering, export, validation, errors and types       |
| `kbach-khmer/studies/<study-id>`    | One [study](#studies): **not reviewed**                           |
| `kbach-khmer/studies.json`          | The full record of every study                                    |
| `kbach-khmer/loaders/<loader-id>`   | One [loader](#loaders): **not reviewed**                          |
| `kbach-khmer/loaders.json`          | The full record of every loader                                   |
| `kbach-khmer/release-manifest.json` | The released assets: revision, credits, reuse terms and checksums |

Each released asset has its own subpath, `kbach-khmer/assets/<asset-id>`. No
asset has been released yet. Other paths inside the package are not importable.

## Usage

Put an empty element where the border goes:

```html
<div class="page-border"></div>
```

```js
import { renderBorder } from "kbach-khmer";
// An AI-drawn study that no specialist has reviewed.
import { kbachAngkorBorder } from "kbach-khmer/studies/kbach-angkor-border";

const border = renderBorder(kbachAngkorBorder, {
  color: "#8B5E34",
  motifSize: 96,
});

const element = document.querySelector(".page-border");
element.style.backgroundImage = border.backgroundImage;
element.style.backgroundRepeat = border.backgroundRepeat; // "repeat-x"
element.style.backgroundSize = border.backgroundSize; // "96px 124px"
element.style.backgroundPosition = border.backgroundPosition; // "left top"
element.style.height = border.height; // "120px"
element.setAttribute("aria-hidden", "true"); // the border is decorative
```

Or use the declaration block directly, for example in server-rendered HTML:

```js
import { renderBorder } from "kbach-khmer";
import { kbachAngkorBorder } from "kbach-khmer/studies/kbach-angkor-border";

const { cssText } = renderBorder(kbachAngkorBorder);
const css = `.page-border { ${cssText} }`;
```

Export a complete border as a standalone SVG file:

```js
import { exportBorderSvg } from "kbach-khmer";
import { kbachAngkorBorder } from "kbach-khmer/studies/kbach-angkor-border";

const file = exportBorderSvg(kbachAngkorBorder, { color: "#8B5E34", width: 1280 });
// file.svg       — complete SVG document, 1280 × 120 px
// file.fileName  — "kbach-angkor-border_study-2_1280x120.svg"
// file.mimeType  — "image/svg+xml"
```

Fill a surface with a pattern. It lies behind what the element contains:

```html
<section class="page-pattern">Your content</section>
```

```js
import { exportPatternSvg, renderPattern } from "kbach-khmer";
import { jasmineNetPattern } from "kbach-khmer/studies/jasmine-net-pattern";

const element = document.querySelector(".page-pattern");
element.style.cssText += renderPattern(jasmineNetPattern, { motifSize: 72 }).cssText;

// Or save a filled area as an SVG file:
const area = exportPatternSvg(jasmineNetPattern, { width: 1280, height: 720 });
```

### React, Next.js and Vue

Rendering only makes text, so it also works on a server. This React file needs no
`"use client"` in Next.js:

```jsx
import { renderBorder, renderIcon } from "kbach-khmer";
import { kbachAngkorBorder } from "kbach-khmer/studies/kbach-angkor-border";
import { romduol } from "kbach-khmer/studies/romduol";

const border = renderBorder(kbachAngkorBorder, { motifSize: 96 });
const icon = renderIcon(romduol, { size: 48 });

export function PageBorder() {
  return (
    <div
      aria-hidden="true"
      style={{
        backgroundImage: border.backgroundImage,
        backgroundRepeat: border.backgroundRepeat,
        backgroundSize: border.backgroundSize,
        backgroundPosition: border.backgroundPosition,
        height: border.height,
      }}
    />
  );
}

export function RomduolIcon() {
  return <span dangerouslySetInnerHTML={{ __html: icon.svg }} />;
}
```

The same in Vue:

```vue
<script setup>
import { renderBorder, renderIcon } from "kbach-khmer";
import { kbachAngkorBorder } from "kbach-khmer/studies/kbach-angkor-border";
import { romduol } from "kbach-khmer/studies/romduol";

const { cssText } = renderBorder(kbachAngkorBorder, { motifSize: 96 });
const { svg } = renderIcon(romduol, { size: 48 });
</script>

<template>
  <div aria-hidden="true" :style="cssText"></div>
  <span v-html="svg"></span>
</template>
```

Loaders go on the page like icons. The SVG text is safe to insert: it holds only
checked numbers and colors, and your `label` is escaped. If the color or size can
change, call the render function inside the component, in `useMemo` or `computed`.

### A page without a build step

Import from a CDN, such as esm.sh. The browser downloads only the ornaments that
you name:

```html
<!doctype html>
<div class="page-border" aria-hidden="true"></div>

<script type="module">
  import { renderBorder } from "https://esm.sh/kbach-khmer@0.3.0";
  import { kbachAngkorBorder } from "https://esm.sh/kbach-khmer@0.3.0/studies/kbach-angkor-border";

  const { cssText } = renderBorder(kbachAngkorBorder, { motifSize: 96 });
  document.querySelector(".page-border").style.cssText = cssText;
</script>
```

### Colors that follow your theme

The `color` option takes one fixed `#RRGGBB` color. To follow the text color, for
example in a dark theme, let CSS color the drawing.

An icon or a loader inside the page needs one rule:

```css
.icon path {
  fill: currentColor;
}
```

A border or a pattern becomes a mask, which shows the element's background color
only where the drawing is:

```js
import { renderBorder } from "kbach-khmer";
import { kbachAngkorBorder } from "kbach-khmer/studies/kbach-angkor-border";

const border = renderBorder(kbachAngkorBorder, { motifSize: 96 });

const element = document.querySelector(".page-border");
element.style.backgroundColor = "currentColor";
element.style.maskImage = border.backgroundImage;
element.style.maskRepeat = border.backgroundRepeat;
element.style.maskSize = border.backgroundSize;
element.style.maskPosition = border.backgroundPosition;
element.style.height = border.height;
```

### Border or pattern?

A border repeats along a line, and a pattern repeats in both directions. A border
has a top and a bottom, often with edge lines, and suits dividers, headers and
frames. A pattern joins on all four sides and suits backgrounds. Stacking a
border in rows does not make a pattern: its edge lines become stripes. The same
motif can exist as both, such as `jasmine-net-border` and `jasmine-net-pattern`.

## Studies

A study is a drawing made to test the library with the forms of real ornament.
These 129 were drawn by an AI from published names and descriptions. They are new
drawings, not copies of historic pieces. **Do not present them as authentic
Khmer artwork.**

| Study                       | Export                    | Name                       | Khmer name          | Kind    | Smallest size    |
| --------------------------- | ------------------------- | -------------------------- | ------------------- | ------- | ---------------- |
| `phni-tes-border`           | `phniTesBorder`           | Phni Tes border            | ក្បាច់ភ្ញីទេស           | Border  | 64 px per repeat |
| `phni-phleung-border`       | `phniPhleungBorder`       | Phni Phleung border        | ក្បាច់ភ្ញីភ្លើង          | Border  | 48 px per repeat |
| `lotus-petal-border`        | `lotusPetalBorder`        | Lotus petal border         | ក្បាច់ត្របកឈូក          | Border  | 48 px per repeat |
| `chan-flower-border`        | `chanFlowerBorder`        | Chan flower border         | ក្បាច់ផ្កាចន្ទន៍         | Border  | 64 px per repeat |
| `goose-tail-border`         | `gooseTailBorder`         | Goose tail border          | កន្ទុយហង្ស             | Border  | 64 px per repeat |
| `romyol-flower-border`      | `romyolFlowerBorder`      | Romyol flower border       | ក្បាច់ផ្ការំយោល         | Border  | 64 px per repeat |
| `naga-back-border`          | `nagaBackBorder`          | Naga's back border         | Not confirmed       | Border  | 48 px per repeat |
| `naga-head`                 | `nagaHead`                | Naga head                  | ក្បាលនាគ             | Icon    | 24 px            |
| `garuda`                    | `garuda`                  | Garuda                     | គ្រុឌ                 | Icon    | 32 px            |
| `bodhi-leaf`                | `bodhiLeaf`               | Bodhi leaf                 | ស្លឹកឈើ               | Icon    | 24 px            |
| `kbach-angkor-border`       | `kbachAngkorBorder`       | Kbach Angkor border        | ក្បាច់អង្គរ            | Border  | 64 px per repeat |
| `phni-voa-border`           | `phniVoaBorder`           | Phni Voa border            | ក្បាច់ភ្ញីវល្លិ           | Border  | 96 px per repeat |
| `lotus-petal-side`          | `lotusPetalSide`          | Lotus petal, side view     | Not confirmed       | Icon    | 24 px            |
| `snail-shell-border`        | `snailShellBorder`        | Snail shell border         | ក្បាច់គូទខ្យង           | Border  | 48 px per repeat |
| `fish-teeth-border`         | `fishTeethBorder`         | Fish teeth border          | ក្បាច់ធ្មេញត្រី          | Border  | 48 px per repeat |
| `buffalo-teeth-border`      | `buffaloTeethBorder`      | Buffalo teeth border       | ក្បាច់ធ្មេញក្របី         | Border  | 48 px per repeat |
| `saw-teeth-border`          | `sawTeethBorder`          | Saw teeth border           | ធ្មេញរណា             | Border  | 48 px per repeat |
| `fish-egg-border`           | `fishEggBorder`           | Fish egg border            | ក្បាច់ពងត្រី            | Border  | 48 px per repeat |
| `stamen-border`             | `stamenBorder`            | Stamen border              | ក្បាច់កេសរ            | Border  | 64 px per repeat |
| `bamboo-husk-border`        | `bambooHuskBorder`        | Bamboo husk border         | សំបកទំពាំង             | Border  | 48 px per repeat |
| `sugarcane-node-border`     | `sugarcaneNodeBorder`     | Sugarcane node border      | ថ្នាំងអំពៅ             | Border  | 48 px per repeat |
| `diamond-border`            | `diamondBorder`           | Diamond border             | ច័ក្កច័ន               | Border  | 48 px per repeat |
| `dok-chan-angkor-border`    | `dokChanAngkorBorder`     | Dok Chan Angkor border     | ក្បាច់ដកចាន់អង្គរ       | Border  | 64 px per repeat |
| `scattered-stars-border`    | `scatteredStarsBorder`    | Scattered stars border     | ក្បាច់រាយផ្កាយ         | Border  | 64 px per repeat |
| `chan-lantern-border`       | `chanLanternBorder`       | Chan flower lantern border | ក្បាច់គោមផ្កាចន្ទន៍      | Border  | 64 px per repeat |
| `mirror-facet-border`       | `mirrorFacetBorder`       | Mirror facet border        | ក្បាច់ក្រឡាកញ្ចក់        | Border  | 48 px per repeat |
| `checkered-border`          | `checkeredBorder`         | Checkered border           | ក្បាច់ប្រចាំយាម         | Border  | 64 px per repeat |
| `jasmine-net-border`        | `jasmineNetBorder`        | Jasmine net border         | ក្បាច់ក្រឡាផ្កាម្លិះ      | Border  | 64 px per repeat |
| `jasmine-net-pattern`       | `jasmineNetPattern`       | Jasmine net pattern        | ក្បាច់ក្រឡាផ្កាម្លិះ      | Pattern | 64 px per repeat |
| `water-ripple-border`       | `waterRippleBorder`       | Water ripple border        | ក្បាច់រលកទឹក           | Border  | 48 px per repeat |
| `rooster-eye-border`        | `roosterEyeBorder`        | Rooster's eye border       | ក្បាច់ភ្នែកមាន់         | Border  | 48 px per repeat |
| `embroidered-screen-border` | `embroideredScreenBorder` | Embroidered screen border  | ក្បាច់ភុតតាន           | Border  | 64 px per repeat |
| `jewelled-tiara-border`     | `jewelledTiaraBorder`     | Jewelled tiara border      | ក្បាច់មណីពន្ធ           | Border  | 64 px per repeat |
| `peacock-wing-border`       | `peacockWingBorder`       | Peacock wing border        | ក្បាច់គ្រីបក្ងោក         | Border  | 48 px per repeat |
| `young-naga-border`         | `youngNagaBorder`         | Young naga border          | ក្បាច់កូននាគ           | Border  | 64 px per repeat |
| `sedge-border`              | `sedgeBorder`             | Sedge border               | ក្បាច់ផ្កាកក់           | Border  | 64 px per repeat |
| `algae-border`              | `algaeBorder`             | Algae border               | ក្បាច់ផ្កាសារ៉ាយ        | Border  | 64 px per repeat |
| `vine-flower-border`        | `vineFlowerBorder`        | Flowering vine border      | ក្បាច់ភ្ញីវល្លិក្លាយ       | Border  | 96 px per repeat |
| `vine-leaf-border`          | `vineLeafBorder`          | Vine leaf border           | ក្បាច់ភ្ញីវល្លិទេស        | Border  | 64 px per repeat |
| `phni-stem-border`          | `phniStemBorder`          | Phni stem border           | ក្បាច់ទងភ្ញី            | Border  | 64 px per repeat |
| `candle-flame-border`       | `candleFlameBorder`       | Candle flame border        | ក្បាច់ភ្ញីទៀន           | Border  | 64 px per repeat |
| `silk-lantern-border`       | `silkLanternBorder`       | Silk lantern border        | គោម                 | Border  | 48 px per repeat |
| `naga-scale-border`         | `nagaScaleBorder`         | Naga scale border          | ក្បាច់ស្រកានាគ         | Border  | 48 px per repeat |
| `scattered-motif-border`    | `scatteredMotifBorder`    | Scattered motif border     | បន្តក់                | Border  | 48 px per repeat |
| `hem-border`                | `hemBorder`               | Silk hem border            | រងជើង               | Border  | 48 px per repeat |
| `plain-stripe-border`       | `plainStripeBorder`       | Plain stripe border        | អន្លូញ                | Border  | 48 px per repeat |
| `motif-stripe-border`       | `motifStripeBorder`       | Motif stripe border        | ខ្ទង់                 | Border  | 48 px per repeat |
| `dot-row-border`            | `dotRowBorder`            | Dot row border             | ក្បាច់ជួរចុច            | Border  | 48 px per repeat |
| `entwined-naga-border`      | `entwinedNagaBorder`      | Entwined naga border       | ក្បាច់នាគព័ន្ធ          | Border  | 48 px per repeat |
| `roof-serpent-border`       | `roofSerpentBorder`       | Roof serpent border        | ដងក្តារ              | Border  | 48 px per repeat |
| `water-chestnut-flower`     | `waterChestnutFlower`     | Water chestnut flower      | ក្បាច់ក្រចាប់           | Icon    | 32 px            |
| `kapok-flower`              | `kapokFlower`             | Kapok flower               | ក្បាច់ផ្ការកា          | Icon    | 32 px            |
| `cassia-flower`             | `cassiaFlower`            | Cassia flower              | ក្បាច់ផ្កាដង្ហិគ         | Icon    | 32 px            |
| `barringtonia-flower`       | `barringtoniaFlower`      | Barringtonia flower        | ក្បាច់ផ្ការាំង          | Icon    | 48 px            |
| `pumpkin-flower`            | `pumpkinFlower`           | Pumpkin flower             | ក្បាច់ផ្ការពៅ          | Icon    | 24 px            |
| `angkunh-flower`            | `angkunhFlower`           | Angkunh flower             | ក្បាច់ផ្កាអង្គុញ         | Icon    | 48 px            |
| `fishtail-palm`             | `fishtailPalm`            | Fishtail palm              | ក្បាច់ផ្ការទន្សៃ        | Icon    | 24 px            |
| `pepper-flower`             | `pepperFlower`            | Pepper flower              | ក្បាច់ផ្កាម្រេច         | Icon    | 32 px            |
| `thorn-apple-flower`        | `thornAppleFlower`        | Thorn apple flower         | ក្បាច់ហូតែង            | Icon    | 24 px            |
| `thorn-apple-variant`       | `thornAppleVariant`       | Thorn apple variant        | ក្បាច់ហួតែងក្លាយ        | Icon    | 24 px            |
| `mulberry-flower`           | `mulberryFlower`          | Mulberry flower            | ផ្កាមន               | Icon    | 32 px            |
| `kadamba-flower`            | `kadambaFlower`           | Kadamba flower             | ផ្កាក្ទម្ព             | Icon    | 48 px            |
| `morning-star`              | `morningStar`             | Morning star               | ផ្កាព្រឹក              | Icon    | 24 px            |
| `voodoo-lily`               | `voodooLily`              | River voodoo lily          | ក្បាច់ផ្កាទាល់          | Icon    | 24 px            |
| `elephant-trunk-flower`     | `elephantTrunkFlower`     | Elephant trunk flower      | ក្បាច់ផ្កាប្រមោយដំរី      | Icon    | 32 px            |
| `caper-flower`              | `caperFlower`             | Caper flower               | ក្បាច់ផ្កាផ្កុលកញ្ចុំ       | Icon    | 32 px            |
| `orange-blossom`            | `orangeBlossom`           | Orange blossom             | ក្បាច់ផ្កាក្រូច          | Icon    | 24 px            |
| `cotton-flower`             | `cottonFlower`            | Cotton flower              | ក្បាច់ផ្កាកប្បាស        | Icon    | 24 px            |
| `popech-changva-flower`     | `popechChangvaFlower`     | Popech Changva flower      | ក្បាច់ផ្កាពពេចចង្វា     | Icon    | 24 px            |
| `mangosteen-flower`         | `mangosteenFlower`        | Mangosteen flower          | ក្បាច់ផ្កាមង្ឈុត         | Icon    | 24 px            |
| `wishing-tree`              | `wishingTree`             | Wishing tree               | ក្បាច់ផ្កាកល្បព្រឹក្ស      | Icon    | 48 px            |
| `passion-flower`            | `passionFlower`           | Passion flower             | ក្បាច់ផ្ការ័ក           | Icon    | 48 px            |
| `jasmine-flower`            | `jasmineFlower`           | Jasmine flower             | ក្បាច់ផ្កាម្លិះ          | Icon    | 24 px            |
| `hollyhock-flower`          | `hollyhockFlower`         | Hollyhock flower           | ក្បាច់ផ្កាបារិច្ឆត្តកព្រឹក្ស | Icon    | 24 px            |
| `tuberose-flower`           | `tuberoseFlower`          | Tuberose flower            | ក្បាច់ផ្កាម្លិះផ្កុល       | Icon    | 48 px            |
| `knok-flower`               | `knokFlower`              | Knok flower                | ក្បាច់ក្នក             | Icon    | 24 px            |
| `sarpeusot-umbel`           | `sarpeusotUmbel`          | Sarpeusot umbel            | ក្បាច់សារពើសូត្រ        | Icon    | 48 px            |
| `hibiscus-flower`           | `hibiscusFlower`          | Hibiscus flower            | ក្បាច់ផ្កាមាលតី         | Icon    | 24 px            |
| `arrowhead-flower`          | `arrowheadFlower`         | Arrowhead flower           | ក្បាច់ផ្កាកណ្តៀង        | Icon    | 24 px            |
| `chili-flower`              | `chiliFlower`             | Chili flower               | ក្បាច់ផ្កាម្ទេស         | Icon    | 24 px            |
| `gardenia-flower`           | `gardeniaFlower`          | Gardenia flower            | ក្បាច់ផ្កាមាលតីក្លាយ     | Icon    | 24 px            |
| `umbellifer-flower`         | `umbelliferFlower`        | Umbel flower               | ក្បាច់ផ្ការោយ          | Icon    | 48 px            |
| `luffa-flower`              | `luffaFlower`             | Luffa flower               | ក្បាច់ផ្កាននោង         | Icon    | 24 px            |
| `balloon-vine-fruit`        | `balloonVineFruit`        | Balloon vine fruit         | ក្បាច់ផ្លែពោះអំបែង      | Icon    | 24 px            |
| `pomegranate-flower`        | `pomegranateFlower`       | Pomegranate flower         | ផ្កាទទឹម              | Icon    | 24 px            |
| `spider`                    | `spider`                  | Spider                     | ពីងពាង               | Icon    | 24 px            |
| `turtle`                    | `turtle`                  | Turtle                     | អណ្ដើក               | Icon    | 24 px            |
| `elephant`                  | `elephant`                | Elephant                   | ដំរី                  | Icon    | 24 px            |
| `hangsa`                    | `hangsa`                  | Hangsa, the great swan     | ក្បាច់មហាហង្ស          | Icon    | 24 px            |
| `celestial-dancer`          | `celestialDancer`         | Celestial dancer           | ក្បាច់ទេពរបាំ          | Icon    | 32 px            |
| `nilabaddha-monkey`         | `nilabaddhaMonkey`        | Nilabaddha the monkey      | ក្បាច់នីលព័ទ្ធ           | Icon    | 32 px            |
| `royal-lion`                | `royalLion`               | Royal lion                 | ក្បាច់រាជសីហ៍           | Icon    | 24 px            |
| `trading-ship`              | `tradingShip`             | Ship                       | Not confirmed       | Icon    | 24 px            |
| `stupa`                     | `stupa`                   | Stupa                      | ស្តូបិ                 | Icon    | 24 px            |
| `flower-mound`              | `flowerMound`             | Flower mound               | Not confirmed       | Icon    | 48 px            |
| `temple`                    | `temple`                  | Temple                     | Not confirmed       | Icon    | 24 px            |
| `crocodile-banner`          | `crocodileBanner`         | Crocodile banner           | Not confirmed       | Icon    | 24 px            |
| `roof-finial`               | `roofFinial`              | Roof finial                | ជហ្វា                | Icon    | 24 px            |
| `leaf-crested-naga`         | `leafCrestedNaga`         | Leaf-crested naga          | នាគសន្លឹក             | Icon    | 24 px            |
| `lotus-bud`                 | `lotusBud`                | Lotus bud top              | ផ្កាឈូក               | Icon    | 24 px            |
| `shoot`                     | `shoot`                   | Shoot-shaped top           | ក្បាច់កំពូលរាងពន្លក      | Icon    | 24 px            |
| `amalaka`                   | `amalaka`                 | Amalaka                    | អាមលក               | Icon    | 24 px            |
| `kalasa`                    | `kalasa`                  | Kalasa                     | កលស                 | Icon    | 24 px            |
| `trident`                   | `trident`                 | Trident                    | ត្រីសូល៍                | Icon    | 24 px            |
| `vajra`                     | `vajra`                   | Vajra                      | វជ្រ                 | Icon    | 24 px            |
| `triratna`                  | `triratna`                | Triratna                   | ត្រីរត្ន               | Icon    | 24 px            |
| `makara`                    | `makara`                  | Makara                     | មករ                 | Icon    | 24 px            |
| `kala-face`                 | `kalaFace`                | Kala face                  | ក្បាលខាប             | Icon    | 32 px            |
| `rahu`                      | `rahu`                    | Rahu                       | រាហូ                 | Icon    | 32 px            |
| `kouprey`                   | `kouprey`                 | Kouprey                    | គោព្រៃ               | Icon    | 24 px            |
| `giant-ibis`                | `giantIbis`               | Giant ibis                 | ត្រយ៉ង                | Icon    | 24 px            |
| `royal-turtle`              | `royalTurtle`             | Royal turtle               | អណ្ដើកសរសៃ           | Icon    | 32 px            |
| `giant-barb`                | `giantBarb`               | Giant barb                 | ត្រីគល់រាំង             | Icon    | 24 px            |
| `sugar-palm`                | `sugarPalm`               | Sugar palm                 | ដើមត្នោត             | Icon    | 24 px            |
| `romduol`                   | `romduol`                 | Romduol flower             | ផ្ការំដួល              | Icon    | 24 px            |
| `chicken-egg-banana`        | `chickenEggBanana`        | Chicken-egg banana         | ចេកពងមាន់            | Icon    | 24 px            |
| `angkor-wat`                | `angkorWat`               | Angkor Wat                 | អង្គរវត្ត             | Icon    | 48 px            |
| `apsara-dancer`             | `apsaraDancer`            | Apsara dancer              | អប្សរា               | Icon    | 48 px            |
| `chapei`                    | `chapei`                  | Chapei Dang Veng           | ចាប៉ីដងវែង            | Icon    | 32 px            |
| `lkhon-khol-mask`           | `lkhonKholMask`           | Lkhon Khol mask            | ល្ខោនខោល             | Icon    | 32 px            |
| `krama`                     | `krama`                   | Krama                      | ក្រមា                | Icon    | 32 px            |
| `musical-kite`              | `musicalKite`             | Khleng Ek                  | ខ្លែងឯក              | Icon    | 32 px            |
| `racing-boat`               | `racingBoat`              | Racing boat                | ទូក                  | Icon    | 48 px            |
| `sacred-goose`              | `sacredGoose`             | Sacred goose               | ហង្ស                 | Icon    | 24 px            |
| `guardian-lion`             | `guardianLion`            | Guardian lion              | សិង្ហ                 | Icon    | 24 px            |
| `baysey`                    | `baysey`                  | Baysey                     | បាយសី                | Icon    | 32 px            |
| `popil`                     | `popil`                   | Popil                      | ពពិល                 | Icon    | 24 px            |
| `ox-cart`                   | `oxCart`                  | Ox cart                    | រទេះគោ              | Icon    | 32 px            |
| `fishing-basket`            | `fishingBasket`           | Angrut fishing basket      | អង្រុត                | Icon    | 48 px            |

```js
import { renderBorder } from "kbach-khmer";
import { lotusPetalBorder } from "kbach-khmer/studies/lotus-petal-border";

const border = renderBorder(lotusPetalBorder, { motifSize: 96 });
```

`kbach-khmer/studies.json` has the record of each study, with borders and icons
in `studies` and patterns in `patterns`: names, family, summary,
creator, source, reuse terms, permission, cultural statements with their sources
and scope, open questions, smallest size, colors and checksums. Khmer names come
from the sources given there or from the project's own list, and a specialist
still has to confirm them.

To change a study, edit its SVG file or its record in `artwork/studies/`, then
run `pnpm build:studies`. A study never becomes a released asset by itself: the
piece has to pass a real cultural review in Studio first.

## Loaders

A loader is a loading animation. These ten were made by an AI from the forms of
the studies. **No Khmer artist or specialist has reviewed them**, and the
movements are new: they are not a Khmer tradition. Loaders need version 0.3.0
or later.

| Loader               | Export             | Name                   | Shows progress | Smallest size |
| -------------------- | ------------------ | ---------------------- | -------------- | ------------- |
| `petal-ring-loader`  | `petalRingLoader`  | Petal ring loader      | Yes            | 24 px         |
| `lotus-bloom-loader` | `lotusBloomLoader` | Lotus bloom loader     | Yes            | 48 px         |
| `rosette-loader`     | `rosetteLoader`    | Ceiling rosette loader | No             | 48 px         |
| `krama-loader`       | `kramaLoader`      | Krama weave loader     | Yes            | 24 px         |
| `cart-wheel-loader`  | `cartWheelLoader`  | Cart wheel loader      | No             | 32 px         |
| `candle-loader`      | `candleLoader`     | Candle flame loader    | No             | 32 px         |
| `lotus-buds-loader`  | `lotusBudsLoader`  | Lotus buds loader      | Yes            | 40 px wide    |
| `racing-boat-loader` | `racingBoatLoader` | Racing boat loader     | No             | 120 px wide   |
| `naga-loader`        | `nagaLoader`       | Naga progress loader   | Yes            | 160 px wide   |
| `vine-loader`        | `vineLoader`       | Running vine loader    | No             | 120 px wide   |

```html
<div class="loader"></div>
```

```js
import { renderLoader } from "kbach-khmer";
import { petalRingLoader } from "kbach-khmer/loaders/petal-ring-loader";

const element = document.querySelector(".loader");

// While you do not know how long it takes:
element.innerHTML = renderLoader(petalRingLoader, { label: "Loading" }).svg;

// When you know how much is done:
element.innerHTML = renderLoader(petalRingLoader, { value: 40, label: "Loading" }).svg;
```

The SVG moves by itself with CSS inside it, so it also works as a file in an
`<img>` or as a CSS background. No script runs. For people whose system asks
for less motion, the drawing rests and slowly fades instead.

`kbach-khmer/loaders.json` has the record of each loader. To change one, edit its
SVG file or its record in `artwork/loaders/`, then run `pnpm build:loaders`.

## API

### `renderBorder(asset, options?) → BorderRender`

Renders **one repeat tile** and the CSS values that repeat it horizontally.

| Option      | Type     | Default              | Rule                                                                                                                                                                                                 |
| ----------- | -------- | -------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `color`     | `string` | asset default color  | Exactly `#RRGGBB` hex (case-insensitive). Named colors, `#RGB`, alpha and functional notations are not supported in this version. CSS can still [follow your theme](#colors-that-follow-your-theme). |
| `motifSize` | `number` | asset default (`48`) | Width of **one repeat unit in CSS pixels**. Finite, fractions allowed, within the asset's `motifSize.min`–`max`.                                                                                     |

Height is always derived from the repeat unit's aspect ratio:
`tileHeight = motifSize × repeatUnit.height / repeatUnit.width`.

| Result field              | Meaning                                                                                     |
| ------------------------- | ------------------------------------------------------------------------------------------- |
| `assetId`, `revision`     | Identity of the rendered asset revision                                                     |
| `color`                   | Normalized lowercase `#rrggbb`                                                              |
| `motifSize`               | The motif size used                                                                         |
| `tileWidth`, `tileHeight` | Size of one tile in CSS pixels (unrounded numbers)                                          |
| `tileSvg`                 | Standalone SVG markup for a **single tile**                                                 |
| `backgroundImage`         | `url("data:image/svg+xml,…")`: self-contained tile with a little transparent space below it |
| `backgroundRepeat`        | `"repeat-x"`                                                                                |
| `backgroundSize`          | Size of that image, e.g. `"47.3px 20px"` (at most 4 decimal places)                         |
| `backgroundPosition`      | `"left top"`                                                                                |
| `height`                  | Suggested element height for exactly one row, e.g. `"16px"`                                 |
| `cssText`                 | All of the above as one CSS declaration block                                               |

The space below the drawing stops browsers from showing a faint line above or
below a border that is scaled or printed. `height` hides it, so use
`backgroundImage`, `backgroundSize` and `height` together. If you set your own
background size, such as `auto 100%`, make the image from `tileSvg` instead.

### `exportBorderSvg(asset, options) → BorderSvgExport`

Exports a **complete border** at explicit pixel dimensions, as opposed to the
single tile from `renderBorder`. Repeat units start at the left edge, exactly
as in the CSS output, and the last unit is clipped where the width ends.

| Option      | Type     | Required | Rule                                                         |
| ----------- | -------- | -------- | ------------------------------------------------------------ |
| `color`     | `string` | no       | As for `renderBorder`                                        |
| `motifSize` | `number` | no       | As for `renderBorder`                                        |
| `width`     | `number` | yes      | Whole pixels, 1–8192                                         |
| `height`    | `number` | no       | Whole pixels, 1–8192. Defaults to the tile height rounded up |

The result contains `svg`, `width`, `height`, `tileCount`, `tileWidth`,
`tileHeight`, `color`, `motifSize`, `assetId`, `revision`, `mimeType` and a
deterministic `fileName`. The SVG declares the SVG namespace, `width`,
`height` and `viewBox`, and has no `id` attributes or external references.

PNG export is intentionally not part of the core library. It needs a browser
canvas, so it lives in the website playground (`apps/web`).

### `renderPattern(asset, options?) → PatternRender`

Renders **one repeat tile** and the CSS values that repeat it in both directions.
It takes the same `color` and `motifSize` options as `renderBorder`.

The result contains `assetId`, `revision`, `color`, `motifSize`, `tileWidth`,
`tileHeight`, `tileSvg`, `backgroundImage`, `backgroundRepeat` (always
`"repeat"`), `backgroundSize`, `backgroundPosition` and `cssText`. There is no
`height`, because a pattern fills the element it is given, and `backgroundImage`
has no transparent space below the drawing. For the cleanest joins, choose a
motif size that makes `tileWidth` and `tileHeight` whole numbers.

### `exportPatternSvg(asset, options) → PatternSvgExport`

Exports a **filled area** at explicit pixel dimensions. Repeat units start at the
top-left corner, as in the CSS output, and are clipped at the right and bottom.

| Option      | Type     | Required | Rule                  |
| ----------- | -------- | -------- | --------------------- |
| `color`     | `string` | no       | As for `renderBorder` |
| `motifSize` | `number` | no       | As for `renderBorder` |
| `width`     | `number` | yes      | Whole pixels, 1–8192  |
| `height`    | `number` | yes      | Whole pixels, 1–8192  |

The result has the same fields as `exportBorderSvg`, with `columns` and `rows`
instead of `tileCount`. A small motif over a large area makes a large file, so
prefer the CSS from `renderPattern` on a web page.

### `renderIcon(asset, options?) → IconRender`

Renders a square icon as one standalone SVG.

```js
import { renderIcon } from "kbach-khmer";
import { romduol } from "kbach-khmer/studies/romduol";

const { svg } = renderIcon(romduol, { size: 48, color: "#8B5E34" });
```

| Option  | Type     | Default             | Rule                                                                                             |
| ------- | -------- | ------------------- | ------------------------------------------------------------------------------------------------ |
| `size`  | `number` | asset default       | Whole CSS pixels, within the asset's `size.min`–`max`                                            |
| `color` | `string` | asset default color | As for `renderBorder`                                                                            |
| `label` | `string` | none                | Accessible name, at most 200 characters. Without it, the SVG is hidden from assistive technology |

The result contains `svg`, `dataUrl` (a CSS `url("data:…")` value), `size`,
`width`, `height`, `color`, `purpose`, `assetId`, `revision`, `mimeType` and a
deterministic `fileName`.

`dataUrl` is for CSS, such as `background-image`. For an `<img>`, make the address
from `svg`. This works for loaders too:

```js
import { renderIcon } from "kbach-khmer";
import { romduol } from "kbach-khmer/studies/romduol";

const { svg } = renderIcon(romduol, { size: 48 });

const image = document.createElement("img");
image.src = `data:image/svg+xml,${encodeURIComponent(svg)}`;
image.alt = ""; // decorative
document.body.append(image);
```

### `renderLoader(asset, options?) → LoaderRender`

Renders a loading animation as one standalone SVG.

| Option     | Type     | Default             | Rule                                                                                                                                                 |
| ---------- | -------- | ------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| `size`     | `number` | asset default       | Width in whole CSS pixels, within the asset's `size.min`–`max`. The height follows                                                                   |
| `color`    | `string` | asset default color | As for `renderBorder`                                                                                                                                |
| `duration` | `number` | asset default       | Length of one cycle in whole milliseconds, within the asset's `duration.min`–`max`                                                                   |
| `value`    | `number` | none                | Progress from 0 to 100. The loader stands still and its steps turn solid in order. Only for loaders that show progress                               |
| `label`    | `string` | none                | Accessible name, at most 200 characters. With it, the SVG is a `progressbar` with the value. Without it, the SVG is hidden from assistive technology |

The result contains `svg`, `dataUrl`, `size`, `width`, `height`, `duration`,
`value` (`null` for an endless loader), `color`, `assetId`, `revision`,
`mimeType` and a deterministic `fileName`.

Render again when the value changes. A page may hold any number of loaders. If
its Content Security Policy blocks inline styles, use `dataUrl` or a saved file
instead of inline SVG.

### `validateBorderAsset(value) → HorizontalBorderAsset`

Validates an unknown value against the asset contract and returns it typed.
`renderBorder` and `exportBorderSvg` call it on every use.

### `validatePatternAsset(value) → RepeatingPatternAsset`

The same for a pattern. It cannot tell whether a motif that is cut at one edge
continues at the opposite edge, so check the repeated drawing by eye.

### `validateIconAsset(value) → IconAsset`

The same for an icon. `renderIcon` calls it on every use.

### `validateLoaderAsset(value) → LoaderAsset`

The same for a loader. `renderLoader` calls it on every use.

### `isHexColor(value) → boolean`

`true` when `value` is a `#RRGGBB` string.

### `renderDrawing(drawing, { color, width? }) → DrawingRender`

Renders plain geometry — `{ width, height, shapes }`, the drawing area and
shapes in document order — as one standalone SVG with `color`, `width`,
`height`, `svg` and `dataUrl`. `color` is required; `width` defaults to the
drawing area's width and the height follows its aspect ratio. The SVG has the
same form as the asset renderers' output (one filled path, `aria-hidden`, no
ids or external references). It is used to preview imported artwork before it
becomes an asset; the importer itself is the separate `kbach-khmer-svg-import`
workspace package, so this library still has no XML parser.

### `validateDrawing(value) → Drawing`

Validates a drawing with the same shape rules and limits as asset geometry.
Error paths start with `drawing.`.

### `shapeBounds(shape) → [minX, minY, maxX, maxY]`

The exact area a valid shape spans, in user units. For an outline this is where
its curves really go, not where their control points are.

### Constants

- `BORDER_SCHEMA_VERSION`, `PATTERN_SCHEMA_VERSION`, `ICON_SCHEMA_VERSION` and
  `LOADER_SCHEMA_VERSION` — the asset schema version this engine supports for
  each kind (`1`).
- `TECHNICAL_LIMITS` — provisional engineering limits: motif size 4–512 CSS
  px, export dimensions up to 8192 px, at most 256 shapes per repeat unit,
  256 points per polygon, 256 contours per outline and 4096 outline segments
  per drawing, and exported SVG files up to 5 MB. These protect memory and output size. **They are not
  cultural or design rules.** Each asset declares its own narrower motif size
  range.

## Errors

Invalid input throws `KbachKhmerError` with a `code`, the offending `path` and
a readable `message`:

| `code`                       | When                                                                                               |
| ---------------------------- | -------------------------------------------------------------------------------------------------- |
| `INVALID_OPTION`             | Missing, non-finite, out-of-range or wrongly typed option, or a non-object options                 |
| `EXPORT_TOO_LARGE`           | `exportBorderSvg` or `exportPatternSvg` would write a file above `TECHNICAL_LIMITS.maxExportBytes` |
| `UNKNOWN_OPTION`             | An option key the function does not support (e.g. `colour`)                                        |
| `INVALID_ASSET`              | Malformed asset definition                                                                         |
| `UNSUPPORTED_SCHEMA_VERSION` | An asset `schemaVersion` other than `1`                                                            |

```js
import { KbachKhmerError, renderBorder } from "kbach-khmer";
import { kbachAngkorBorder } from "kbach-khmer/studies/kbach-angkor-border";

try {
  renderBorder(kbachAngkorBorder, { color: "red" });
} catch (error) {
  if (error instanceof KbachKhmerError) {
    error.code; // "INVALID_OPTION"
    error.path; // "options.color"
    error.message; // 'options.color: must be a hex color in #RRGGBB format …'
  }
}
```

## Asset contract (schema version 1)

A horizontal border is plain data (`HorizontalBorderAsset`):

| Field           | Meaning                                                                                                                                                                                                                                        |
| --------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `schemaVersion` | `1`                                                                                                                                                                                                                                            |
| `kind`          | `"horizontal-border"`                                                                                                                                                                                                                          |
| `id`            | Stable lowercase kebab-case identifier, kept across revisions                                                                                                                                                                                  |
| `revision`      | Identifier of this exact geometry and metadata revision                                                                                                                                                                                        |
| `label`         | Plain technical label. **Not** a reviewed Khmer or English name                                                                                                                                                                                |
| `repeatUnit`    | `{ width, height }` in user units. A tile's viewBox is `0 0 width height`                                                                                                                                                                      |
| `shapes`        | `rect`, `polygon`, `circle` or `outline` shapes inside the repeat unit, filled with the foreground color                                                                                                                                       |
| `color`         | `{ default }` — the single editable color slot, `#RRGGBB`                                                                                                                                                                                      |
| `motifSize`     | `{ default, min, max }` in CSS pixels of repeat-unit width                                                                                                                                                                                     |
| `provenance`    | `development-fixture` (studies and test shapes), `release-snapshot` (released from a culturally approved catalog publication; always `approved`), or `catalog-publication` (published by the API from an imported file; always `not-reviewed`) |
| `review`        | `{ status: "not-reviewed" \| "approved" }`. Fixtures must be `not-reviewed`                                                                                                                                                                    |

A repeating pattern (`RepeatingPatternAsset`) has the same fields, with `kind`
`"repeating-pattern"`. Its tiles also join from top to bottom.

Geometry is a deliberately narrow, validated vocabulary. The library does not
parse or sanitize arbitrary SVG; uploaded artwork is converted and validated
by `kbach-khmer-svg-import` and the API. Shapes must lie inside the repeat unit, so tiles join edge to edge.

An `outline` is made of closed contours, each a `start` point and a list of
segments: `["L", x, y]` for a straight line, `["C", x1, y1, x2, y2, x, y]` for a
cubic curve. `hole: true` cuts a contour out of the outline, so the page shows
through. Curves are stored and drawn exactly, never flattened into short lines.
Every point of a curve must lie inside the drawing area; its control points may
lie outside. Holes must lie inside a solid contour. The direction a contour is
drawn in does not matter.

```js
// An oval with an oval opening.
({
  type: "outline",
  contours: [
    {
      start: [12, 6],
      segments: [
        ["C", 16, 0, 32, 0, 36, 6],
        ["C", 32, 12, 16, 12, 12, 6],
      ],
      hole: false,
    },
    {
      start: [17, 6],
      segments: [
        ["C", 20, 3, 28, 3, 31, 6],
        ["C", 28, 9, 20, 9, 17, 6],
      ],
      hole: true,
    },
  ],
});
```

### Loader contract (schema version 1)

A loader (`LoaderAsset`) has the same `id`, `revision`, `label`, `color`,
`provenance` and `review` fields, and these:

| Field      | Meaning                                                                                   |
| ---------- | ----------------------------------------------------------------------------------------- |
| `kind`     | `"loader"`                                                                                |
| `area`     | `{ width, height }` in user units, the viewBox                                            |
| `parts`    | The parts that move: `{ shapes, step, motions }`. `step: true` marks one step of progress |
| `duration` | `{ default, min, max }` of one cycle in milliseconds                                      |
| `size`     | `{ default, min, max }` of the width in CSS pixels                                        |

A motion is data, never CSS: `turn`, `run`, `swing`, `grow`, `shift`, `fade` or
`trail`, each with a few numbers. The drawing without any motion must be
complete. A definition that would flash more than three times a second is refused.

## Determinism

The same asset revision and options always produce byte-identical output.
Numbers are rounded to at most four decimal places, with no exponent notation.
No random IDs are generated, so several borders can share a page.

## Releasing artwork

`pnpm release:assets` copies artwork from the public catalog into this package.
It takes only published assets with a recorded cultural approval. It needs a
running API, but no sign-in. It never commits anything or contacts npm.

```bash
pnpm release:assets --api http://localhost:8085 --version 0.4.0 --dry-run
```

1. Run it with `--dry-run` to see the changes, then again without it.
2. It writes `src/assets/<id>.ts`, `release-manifest.json`, and the version and
   exports in `package.json`. The same catalog always gives the same files.
3. Run `pnpm check`, then review the changed files.

| Option         | Effect                                              |
| -------------- | --------------------------------------------------- |
| `--only a,b`   | Take only these assets. The others stay as released |
| `--remove a,b` | Leave these released assets out from now on         |
| `--dry-run`    | Show the changes and write nothing                  |

Rules:

- A changed set of assets needs a higher version.
- A released revision never changes. New artwork needs a new catalog revision.
- An asset that leaves the catalog stays in the package until `--remove` names
  it. Versions that people already installed keep it.
- The command warns when reuse terms are undecided. Decide them before
  publishing to npm.
- **Never release test shapes.** The command cannot tell test artwork from real
  artwork, so check every asset before publishing.

`pnpm verify:release` rehearses a release in a temporary folder with synthetic
shapes. Add `--api <url>` to rehearse with a running catalog.

## License

The code uses the [MIT License](LICENSE).

The studies and any Khmer artwork added later are not covered by it. Reuse terms
for the studies are not decided, so use them only for demos and evaluation. Each
released piece will carry its own terms, listed in `release-manifest.json`.

## Changes

### 0.3.0

- **Breaking:** removed the seven geometric test shapes at
  `kbach-khmer/fixtures/<id>`. They are now test data only. Import a
  [study](#studies) or your own asset instead.
- Redrew 105 of the 128 studies. They look different, so check them where you use
  them. Each has the revision `study-2`, which is also in the names of exported
  files. Import paths, export names and smallest sizes are unchanged. An AI drew
  them, and no specialist has reviewed them.
- Added repeating patterns, which fill a surface in both directions:
  `renderPattern`, `exportPatternSvg`, `validatePatternAsset` and the
  `RepeatingPatternAsset` type.
- Added the first pattern study, `jasmine-net-pattern`. An AI drew it, and no
  specialist has reviewed it. `studies.json` lists it under `patterns`.
- Added loading animations: `renderLoader`, `validateLoaderAsset` and the
  `LoaderAsset` type.
- Added ten loaders at `kbach-khmer/loaders/<id>`, with their records in
  `kbach-khmer/loaders.json`. Five of them can also show progress. An AI drew them,
  and no specialist has reviewed them.
- Error messages say more. When you pass the wrong kind of asset, they name the
  function to use, and the error's `path` is now `asset.kind`. Text in place of a
  number is shown in quotes. The error codes are unchanged.
- Assets that come from another window or frame, or from a Jest test, are accepted.
- Optional settings accept `undefined` in TypeScript projects that use
  `exactOptionalPropertyTypes`.

### 0.2.0

- Added 128 studies of named Khmer ornaments at `kbach-khmer/studies/<id>`, with
  their records in `kbach-khmer/studies.json`. An AI drew them, and no specialist
  has reviewed them.

### 0.1.1

- Fixed a faint line that could appear above or below a border when it was
  scaled or printed. `backgroundImage` now has transparent space below the
  drawing, and `backgroundSize` includes it. The drawing, `tileSvg`, `height`
  and exported files are unchanged.
- Borders whose height is not a whole number of pixels are drawn more
  accurately. Browsers used to squeeze or stretch them slightly.

### 0.1.0

- First release.
