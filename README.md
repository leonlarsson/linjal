<p align="center">
  <a href="https://linjal.app"><img src="docs/readme/banner.png" alt="Linjal. Draw with lines, splines and dots. Fill the surfaces between them. Animate it." width="820"></a>
</p>

<p align="center">
  <b>A vector art and animation editor that runs in your browser.</b><br>
  Free. Nothing to install, no account, and your work stays on your machine.
</p>

<p align="center">
  <a href="https://linjal.app"><b>Open the editor</b></a>
  &nbsp;·&nbsp;
  <a href="https://linjal.app/patterns"><b>Pattern generator</b></a>
  &nbsp;·&nbsp;
  <a href="docs/drawing-documents.md">Drawing guide</a>
  &nbsp;·&nbsp;
  <a href="TODO.md">What's next</a>
</p>

<br>

<p align="center">
  <img src="docs/readme/editor.png" alt="The editor: a tool rail, the canvas with a stage lit by four spotlights, layers, an inspector and a timeline of keyframes" width="920">
</p>

## The idea

You draw **lines and curves between points**. Wherever lines close a loop, the **surface** between them is its own thing: click it, fill it, shade it. One shape can be a whole mesh of hundreds of surfaces, each with its own color, and it stays a drawing you can keep reshaping.

Then you make it move. Everything loops seamlessly, and what you see is what you export.

## Made with it

Every picture here is a template that ships with the app. Open one and take it apart.

<table>
  <tr>
    <td width="50%"><a href="https://linjal.app/template/neon-street"><img src="docs/readme/neon.png" alt="A rainy street at night, lit by neon signs"></a></td>
    <td width="50%"><a href="https://linjal.app/template/solar-system"><img src="docs/readme/solar.png" alt="The solar system, each planet riding its orbit"></a></td>
  </tr>
  <tr>
    <td align="center"><b>Neon Street</b><br><sub>Perspective, glow, lettering, rain</sub></td>
    <td align="center"><b>Solar System</b><br><sub>Shapes that ride paths and leave trails</sub></td>
  </tr>
  <tr>
    <td><a href="https://linjal.app/template/spotlights"><img src="docs/readme/spotlights.png" alt="A stage with four colored spotlights over a crowd"></a></td>
    <td><a href="https://linjal.app/template/spectrum"><img src="docs/readme/spectrum.png" alt="White light split into a rainbow by two glass prisms"></a></td>
  </tr>
  <tr>
    <td align="center"><b>Spotlights</b><br><sub>Shapes that light other shapes</sub></td>
    <td align="center"><b>Spectrum</b><br><sub>Light through glass, worked out by refraction</sub></td>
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
    <td align="center"><b>Kaleidoscope</b><br><sub>One slice, drawn twelve times</sub></td>
    <td align="center"><b>Mona Lisa</b><br><sub>One shape, thousands of surfaces</sub></td>
  </tr>
</table>

## What's in it

| To | You get |
|---|---|
| **Draw** | Pen, pencil, shapes, text, and text on a path. Rounded corners, strokes that swell and taper, dashes, glow. |
| **Fill** | Colors, linear, radial, conic and spiral gradients, halftone dots, hatching, grain. Per shape or per surface. |
| **Light** | Shade a mesh by a light's angle, or make any shape a lamp or a spotlight that lights the others as it moves. |
| **Combine** | Unite, subtract, intersect, exclude. Outline a stroke, offset a path, clip with a mask. |
| **Repeat** | Mirror and rotational symmetry, linked copies, stamps along a line, scattered dots. |
| **Animate** | Keyframes on almost every setting, custom easing, looping effects, motion along paths with trails. |
| **Bring in** | SVG, PDF, `.ai` files saved with PDF content, pictures, and anything pasted as SVG. |
| **Take out** | PNG, SVG, animated SVG, GIF, MP4 or WebM video, and sprite sheets. |

It's a full editor: a menu bar, a tool rail, layers with groups, an inspector, a timeline, a command palette (<kbd>Ctrl</kbd> <kbd>K</kbd>) and undo for everything.

## The pattern generator

Need a background and nothing else? [**linjal.app/patterns**](https://linjal.app/patterns) makes one in seconds: triangles, shards, waves, halftone dots, bubbles and more, in your colors and any size, saved as PNG or SVG. Every pattern has a link you can send, and one click opens it in the editor to keep working on it.

<p align="center">
  <a href="https://linjal.app/patterns"><img src="docs/readme/grid.png" alt="Eighteen random patterns in a grid: shards, bubbles, rays, waves, dots and soft color washes" width="920"></a>
</p>

## Your work is yours

There is no server behind it. Documents are kept in your browser as you work and saved as plain `.linjal.json` files wherever you like. Nothing is uploaded, and nothing asks you to sign in.

## Run it yourself

You need a recent [Node.js](https://nodejs.org) and [pnpm](https://pnpm.io).

```bash
git clone https://github.com/leonlarsson/linjal.git
cd linjal
pnpm install
pnpm dev
```

Then open http://localhost:3100.

| Command | What it does |
|---|---|
| `pnpm dev` | The dev server |
| `pnpm test` | Unit tests |
| `pnpm e2e` | Browser tests |
| `pnpm check` | Lint and format check |
| `pnpm typecheck` | Types |
| `pnpm build` | A production build |

## How it's built

TypeScript, React 19 and TanStack Start, drawn on a canvas and hosted on Cloudflare Workers.

One idea holds it together: **the document is the single source of truth, and everything drawn goes through one display list.** The canvas, PNG, GIF, video and SVG all draw that same list, so the editor and every export always agree.

```
src/
  doc/      the document: schema, curves, surfaces between lines, animation, the display list, SVG
  editor/   the store, undo, tools, commands, importing, saving
  render/   the canvas and the exports
  ui/       panels, dialogs and the UI kit
```

- [AGENTS.md](AGENTS.md) is the full guide to the code, for people and for AI agents.
- [docs/drawing-documents.md](docs/drawing-documents.md) explains how to write a document by hand or by script, and what tends to look good.
- [TODO.md](TODO.md) holds what's planned.
