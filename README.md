<p align="center">
  <a href="https://linjal.app"><img src="docs/readme/banner.png" alt="Linjal. A free editor for drawing and animating SVG and vector art, in the browser" width="820"></a>
</p>

<p align="center">
  A pattern generator, and an editor for drawing and animating vector and pixel art, in the browser.<br>
  It's free, needs no account, and keeps your documents on your own machine.
</p>

<p align="center">
  <a href="https://linjal.app"><b>Open the editor</b></a>
  &nbsp;·&nbsp;
  <a href="https://linjal.app/patterns"><b>Pattern generator</b></a>
  &nbsp;·&nbsp;
  <a href="https://linjal.app/gradients"><b>Gradient generator</b></a>
  &nbsp;·&nbsp;
  <a href="docs/drawing-documents.md">Drawing guide</a>
</p>

<br>

<p align="center">
  <img src="docs/readme/editor.png" alt="The editor: a tool rail, rulers around the canvas with a rainy neon-lit street, layers, an inspector and a timeline of keyframes" width="920">
</p>

## SVG in, animated SVG out

An SVG file can be opened, dropped on the canvas or pasted as code. Its paths, groups, transforms and gradients become shapes that can be edited point by point. Anything in the document can then be animated with keyframes and exported as an animated SVG that plays by itself in a browser, or as a still SVG, PNG, GIF or video.

## How it works

A drawing is made of points joined by lines and curves. Where lines close a loop, the area inside is a surface that can be selected and filled separately, so a single shape can be a mesh of hundreds of surfaces with a color each, and it can still be reshaped afterwards.

Most settings can be keyframed, and animations loop. Exports are drawn by the same code as the canvas, so they match what the editor shows.

## Made with it

These are templates that come with the app. Each picture links to its template.

<table>
  <tr>
    <td width="50%"><a href="https://linjal.app/template/spectrum"><img src="docs/readme/spectrum.png" alt="White light split into a rainbow by two glass prisms"></a></td>
    <td width="50%"><a href="https://linjal.app/template/neon-street"><img src="docs/readme/neon.png" alt="A rainy street at night, lit by neon signs"></a></td>
  </tr>
  <tr>
    <td align="center"><b>Spectrum</b><br><sub>Light bent through glass by Snell's law</sub></td>
    <td align="center"><b>Neon Street</b><br><sub>Perspective, glow, lettering, rain</sub></td>
  </tr>
  <tr>
    <td><a href="https://linjal.app/template/solar-system"><img src="docs/readme/solar.png" alt="The solar system, each planet riding its orbit"></a></td>
    <td><a href="https://linjal.app/template/spotlights"><img src="docs/readme/spotlights.png" alt="A stage with four colored spotlights over a crowd"></a></td>
  </tr>
  <tr>
    <td align="center"><b>Solar System</b><br><sub>Shapes that ride paths and leave trails</sub></td>
    <td align="center"><b>Spotlights</b><br><sub>Shapes that light other shapes</sub></td>
  </tr>
</table>

<table>
  <tr>
    <td width="33%"><a href="https://linjal.app/template/light-show"><img src="docs/readme/lightshow.gif" alt="A crystal lit by three colored lamps that circle it"></a></td>
    <td width="33%"><a href="https://linjal.app/template/kaleidoscope"><img src="docs/readme/kaleidoscope.png" alt="A kaleidoscope drawn from one slice repeated around a center"></a></td>
    <td width="33%"><a href="https://linjal.app/template/mona-lisa"><img src="docs/readme/mona.png" alt="A portrait as a low-poly mesh in blues"></a></td>
  </tr>
  <tr>
    <td align="center"><b>Light Show</b><br><sub>Exported as a GIF</sub></td>
    <td align="center"><b>Kaleidoscope</b><br><sub>One slice repeated twelve times</sub></td>
    <td align="center"><b>Mona Lisa</b><br><sub>A mesh of triangles in one shape</sub></td>
  </tr>
</table>

## Features

| | |
|---|---|
| **Draw** | Pen, pencil, shapes, text, and text on a path. Rounded corners, strokes that swell and taper, dashes, glow. Rulers, guides and snapping. |
| **Fill** | Colors, linear, radial, conic and spiral gradients, halftone dots, hatching, grain. Per shape or per surface. |
| **Light** | Shade a mesh by a light's angle, or make any shape a lamp or a spotlight that lights the others as it moves. |
| **Combine** | Unite, subtract, intersect, exclude. Outline a stroke, offset a path, clip with a mask. |
| **Repeat** | Mirror and rotational symmetry, linked copies, stamps along a line, scattered dots. |
| **Animate** | Keyframes on almost every setting, the background included. Custom easing, looping effects, motion along paths with trails. |
| **Import** | SVG, PDF, `.ai` files saved with PDF content, and anything pasted as SVG. Images aren't imported: a document holds drawings only. |
| **Export** | PNG, SVG, animated SVG, GIF, MP4 or WebM video, and sprite sheets. PDF on paper of any size, with bleed and crop marks for a print shop, or as a poster over several sheets to glue together. |

The interface has a menu bar, a tool rail, layers with groups, an inspector, a timeline and a command palette (<kbd>Ctrl</kbd> <kbd>K</kbd>).

## The pattern generator

[linjal.app/patterns](https://linjal.app/patterns) is the pattern generator as a page of its own, for making a background or wallpaper without opening the editor. It has 62 kinds of pattern in four families (tilings such as triangles, cubes and Penrose; layers such as waves, rings, scales, woven cloth, op art, land cut into deep steps, spots and stripes grown by one rule, isometric cities and pixel-art landscapes; scattered shapes such as bubbles, halftone dots, dithered pictures, industrial graphics, rows of overlapping light, bubbles lit along their rims, large flat shapes that change color where they cross, pictures typed in characters, cards from instruments, a single figure with one large word, plants that grow, coral that folds, maps of land that never was and an old tube screen seen from close by; and lines such as topographic contours, Truchet tiles, circuit boards, flow, heat maps, sashiko stitching, ridgelines, guilloche, one unbroken line that fills the picture, pictures engraved in lines that swell and thin, sound drawn as a spectrogram, and figures drawn in lines whose colors part), takes your colors and any image size, and saves PNG or SVG. Most kinds can also repeat without a seam, as a straight tile, a half-drop or a brick, for fabric, wallpaper and web backgrounds, and any pattern can be copied as a CSS background. Each kind has a page that shows what it can be, such as [linjal.app/patterns/weave](https://linjal.app/patterns/weave), with patterns to start from, and each of the examples has a page of its own to send someone, such as [linjal.app/patterns/ridgelines/canyon](https://linjal.app/patterns/ridgelines/canyon). The page opens on one large pattern to recolor or randomize right there, with every kind and finished examples under it, and in the generator itself the picture can be zoomed to check the detail. At [linjal.app/patterns/overprint](https://linjal.app/patterns/overprint) up to four patterns are printed over each other in see-through inks, and new colors appear where they cross. [linjal.app/patterns/explore](https://linjal.app/patterns/explore) is a wall of patterns to go into, each with others like it round it. At [linjal.app/patterns/slice](https://linjal.app/patterns/slice) a line drawn across a pattern cuts it, and another opens on its other side. You can choose instead of setting anything: Variations shows six others round the pattern you have, and picking one brings six more round that. Copy link puts the whole pattern in an address, so it can be shared as a link, and a pattern can be opened in the editor to change it further.

<p align="center">
  <a href="https://linjal.app/patterns"><img src="docs/readme/grid.png" alt="Eighteen patterns in a grid: topographic maps, Truchet tiles, cubes, flow lines, scales, rings, a Penrose tiling, plaid, bricks and others" width="920"></a>
</p>

## The gradient generator

[linjal.app/gradients](https://linjal.app/gradients) makes flowing color: silk, mercury, ink, petals, bubbles, dunes and more, 23 shapes in all, drawn by the graphics card with WebGL. Take hold of a gradient anywhere and pull, twirl or swell it with a mouse, a finger or the keyboard; two fingers turn and size it. Lay fluted, ringed or frosted glass over it, change its colors on the rail under it, or start from one of 120 ready-made ones. Every one of them moves in a loop without a seam. Export a PNG at up to 8K, a video at up to 4K and 60 frames a second, a GIF, or a small web page that plays it. Copy link puts the whole gradient in an address.

<p align="center">
  <a href="https://linjal.app/gradients"><img src="public/og-gradients.jpg" alt="Twelve gradients: red silk, a flower, bubbles, liquid metal, an aurora, dunes and others" width="920"></a>
</p>

## Where documents are kept

Documents are stored in the browser while you work and can be saved as `.linjal.json` files. Nothing is uploaded unless you ask: File → Share a link… keeps a snapshot on the site for an hour, a day, a week or 30 days, public to anyone with the link, and it can be stopped early from the same window.

## How it's built

TypeScript, React 19 and TanStack Start, drawn on a canvas and hosted on Cloudflare Workers.

The document is the only state. It is turned into a display list in one place, and the canvas and every export format (PNG, GIF, video, SVG, PDF) draw that list.

```
src/
  doc/      the document: schema, curves, surfaces between lines, animation, the display list, SVG
  editor/   the store, undo, tools, commands, importing, saving
  render/   the canvas and the exports
  ui/       panels, dialogs and the UI kit
```

- [AGENTS.md](AGENTS.md) holds the rules of the code, and [docs/code/](docs/code/) says how each part works, a page a topic.
- [docs/drawing-documents.md](docs/drawing-documents.md) describes the document format, for writing documents by script.
- An AI model can draw a document from the site alone: point it at [linjal.app/llms.txt](https://linjal.app/llms.txt), which leads to the guide, the format as JSON Schema, an address that checks a document, and one that turns it into a link.

## Contributing

Ideas and bugs are welcome as [issues](https://github.com/leonlarsson/linjal/issues). Small fixes are welcome as pull requests; see [CONTRIBUTING.md](CONTRIBUTING.md) first, including if you work with an AI agent.

## License

**What you make is yours.** Pictures, patterns, animations and documents you make with Linjal belong to you. Use them for anything, commercial work included, with no credit needed. Using the app at [linjal.app](https://linjal.app) is free for anyone, for any purpose.

**The code** is under the [PolyForm Noncommercial License 1.0.0](LICENSE.md): you may use, study, change and share it, and build on it, for any noncommercial purpose, as long as you pass on the license and its `Required Notice` line. Selling it, or a copy or version of it, or running it as a paid service, needs the author's permission: ask.

**The name** Linjal and its mark are the author's. A version of your own needs a name of its own; saying it's based on Linjal is welcome.
