# Known gaps

What the app can't do, so nobody takes it for a fault or looks for the code.
- `<text>` in an imported SVG is left out.
- Text on a path shares its line's place and turn (moving either moves both) and is set along the line at the line's size (`sizedCurves()`), so it can't be moved or resized apart from its line without releasing it.
- Imported SVGs lose what shapes here can't hold: masks, patterns, filters, clip paths measured in an element's own box.
- A mask is a shape's outline: nothing fades by a mask's brightness, and a mask can't be feathered.
- An animated SVG of something drawn anew at every moment (hundreds of lines round land that drifts, lights with tails through a maze) is still tens of megabytes: its paths have other points every time, so there's no motion to write.
- Touch: a pen's pressure isn't used when drawing lines, and rows and controls keep their desktop heights on a phone, which is small for a finger.
