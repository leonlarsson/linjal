# The interface

How every page, bar, panel and dialog is built and worded.
- Styling: CSS Modules next to the component, using **only tokens** from `src/styles.css`.
  No colour, radius or shadow written out in a module.
  **The interface is flat: nothing in it glows or casts a shadow** (state is shown by fill, outline and colour).
  The wall a finished overprint hangs on, and its frame, are a picture of the print and not interface, so they have light and shade (`--wall…` in `styles.css`).
  Glow is a setting of a shape (`shape.glow`), never a look of the app.

## The look

Where: keep to it; details in the comments of `src/styles.css`.

Neutral grey chrome around a darker canvas, with panels, bars and headers on one surface, parted by hairlines and by a dark seam (`--divider`) between panels.
Colour means something or isn't there: blue (`--accent`) is selection, focus and the one main action; amber is keyframes; red is the playhead, recording and deleting; the mark's green (`--brand`) is the maker's own things alone (Support Linjal), never a control of the editor.
Never colour a title or a label with the accent.
Labels are quiet (11px, muted), values and names are loud (12px, `--text`); `--text-faint` is for disabled and decorative marks only.

States are solid, not tints: hover is a 6% text tint, a pressed control is `--control-on`, a selected row is `--selected`, the highlighted item of a menu or list is solid accent.
Controls come in three heights: 28px in the bars and dialog footers, 24px in panels and dialogs, 20px for a row's own affordances (and 36px for the one main action of a page to read, `size="lg"`); every panel and bar has a 10px gutter.
No monospace in the chrome (only where code is typed), no key-cap boxes (shortcuts are plain text), no pills, no icon on section headings or menu items, no boxes inside boxes.
A field explains itself in a tooltip on its label (`hint`), not in a line under it; a greyed field's hint says why it's greyed, and shows on its control too (`FieldLayout`'s `disabled`), since that's where the pointer goes; a visible `<Hint>` is for warnings and empty states.

A number changes by dragging its label or its box alike (`NumberBox`'s `drag`: a drag left and right steps it, Shift by ten, Alt by a tenth), and a click on the box types.

## UI kit

Build every panel, bar and dialog from the kit in `src/ui/kit/`.
Its parts wrap Base UI (`@base-ui/react`); don't import Base UI outside the kit, never give its Slider `thumbAlignment="edge"` (a slider made while hidden, as by a panel's search, then never shows its thumb in a built page; `--thumb-inset` in `Fields.module.css` keeps thumbs inside the track instead), and don't style `<button>`s or inputs by hand (the exceptions are things that are no kit part's job: a layer's row, a keyframe's diamond).
Icons come from `Icon` (`ui/kit/Icon.tsx`), the only file that imports `lucide-react`.
A button whose click leaves nothing else to see (copying, saving a file) shows it worked on itself: `useDone()` and the `Button`'s or `IconButton`'s `isDone` put a green tick in its icon's place for a moment, and `isBusy` turns the icon while it works (a `MenuTrigger` with `button` looks like a Button and takes both, for an action whose choices are in a menu, as Export on the patterns page); only the icon and colours change, never the label, so the button keeps its size.

**Settings of a setting** (a paint's stops and angle, a picked border's width) go in `OwnedFields` under the row they belong to: their labels a step in and a hairline down their side, the controls staying on the panel's one column, two levels at most.
Its `name` groups them for screen readers and finds them in the panel's search, where the owner's row stays with whatever of it is found (`keywords` finds the owner by a setting it has only once it's on); labels leave the owner's name out ("Color" under a border), and `namePrefix` still says it to screen readers ("Border color").
A section with a switch of its own, or about one paint alone (`PaintField`'s `isSectionsOwn`), is already the owner, so nothing is set in there.
A `Button` that's disabled for a reason the user can't see says it in `disabledReason`: its tooltip, with a not-allowed cursor.

One of several things picked by its picture (a kind of pattern, an example) is a `PictureTile`.
A switch in a bar, where there's no column of labels, is a `LabeledSwitch`: its words work it too, and never a `Switch` with loose text beside it.
A button that stays pressed while something is on takes `isActive`.
A slider between two words, for something felt rather than measured, is a `BetweenField`.

No `title` tooltips, `window.confirm` or `window.alert`: use `Tooltip`, `ask()` (`src/editor/asking/ask.ts`, shown as a `ConfirmDialog`) and `notify()` (`src/editor/asking/toasts.ts`).
After changing the kit, check `/kit` (dev only).

## Accessible to everyone

Where: WCAG 2.2 AA; `e2e/accessibility.spec.ts`, `ui/kit/contrast.test.ts`.

Whatever the mouse can do, the keyboard can.
What's dragged to a place takes the arrow keys through the kit's `useArrows()` (a step each, ten with Shift), or has a number to type; a list whose items can be deleted keeps the keyboard with `useKeepsFocus()`, and a dialog gives it back to what opened it.
Tab moves through the page; only after a press of the pointer, with a shape selected, does it go in and out of the shape's points (`editor/keeping/tabKey.ts`).
F6 goes between the parts of the window, each marked `data-part` (`ui/shell/useParts.ts`), and the canvas has a pointer of its own there (`render/canvas/useCanvasKeys.ts`).

Shortcuts of one key alone can be switched off (`usesSingleKeys`), so one registered outside the shortcut list asks `singleKeysWork()`.
Every control has a name that holds the words it shows; what a tooltip explains goes in `aria-description` (the kit does both); what only shows on screen is said with `announce()` (`editor/asking/announce.ts`), never what a toast says too; a page has one `h1`, and a heading nobody needs to see is an `Unseen`.
Text is 4.5 : 1 against its ground (`--text-muted-lit` on tooltips, toasts and selected rows), and a control's own marks (`--control-line`) and the focus ring (`--focus-ring`, never the accent) 3 : 1; a ring over artwork has a dark line beside it.
A target is 24 px, or 24 px from the next one's middle: one that looks smaller reaches further by a `::after`.

What plays by itself for more than five seconds has a way to pause it, and waits to be started under `prefers-reduced-motion` (`prefersCalm()`, `lib/calm.ts`).
More contrast and forced colors are answered in `styles.css` by the tokens alone, so a module that keeps to them has nothing to add.

## Keyboard

All shortcuts go through `@tanstack/react-hotkeys` (`useHotkey` / `useHotkeys`).
Editor-wide ones live in `src/editor/asking/useShortcuts.ts`; widget-specific ones use `target: ref`.
Never add `keydown` listeners or `onKeyDown` props (not lint-enforced, so follow it by hand).
Register `Shift+X` variants explicitly, and give each hotkey `meta: { name }`.

While a dialog is open the editor's shortcuts stand down (`useDialogInFront()`, which every dialog of the kit tells it's open), or Delete would delete what's selected behind it; beside one that shows its settings on the artwork (`showsArtwork`), those with `worksBesideDialog` still work.
Ctrl's keys give way to a field that's typed in but not to a slider, which keeps the keyboard after it's dragged and which `ignoreInputs` takes for a field: `unlessTyping()` (`editor/asking/typing.ts`), which the shortcut list uses for every `Mod+` key (never for Space or Enter: it would take them from a focused button, so Space on a slider has a hotkey of its own, `onSlider()`) and a page's own Ctrl keys should too.
Escape in a popover of the kit closes that alone (`isForPopover()`), never lets go of what's behind it.
Modifier keys held during a drag (Shift to constrain, Alt to copy) are read from the pointer event, not from key listeners.

## Wording

Interface text uses the short standard terms of drawing and animation tools, in sentence case and American spelling: "Flip horizontal", "Rotate 90° clockwise", "Center origin", "Distribute horizontally", "Add keyframe", image, template, selected, saved.
A label names the thing in one to four words and never explains itself after a colon; a hint or description is one plain sentence.
One idea has one name everywhere it shows (menus, the options bar, the context menu, shortcuts, the Guide): before adding text, search for how the same thing is already called and reuse it; when renaming one, rename all.

## Colours are never the only signal

Pair state shown by colour with text, an icon or a shape (a keyframe that's set is a filled diamond, not only an amber one).

## Don't hide what isn't available yet

Show menu items and options whose precondition is missing greyed out, not gone.
Hidden options can't be discovered.
One exception, by the owner's choice: in Pixels, what's for vector shapes alone (their tools, options, the inspector's sections, the right-click menu's items) is left out, so someone who came to draw pixels sees only that; the Vector | Pixels switch says where it is, the top menus stay whole, and vector shapes still show on the canvas and in the layers list.

## Names say what they hold (fields, keys, identifiers, labels)

A single noun reads like an object, so never use one for a switch, a colour or an amount.
Switches state something about their owner, in the third person (`loops`, `snapsToGrid`, `showsGrid`), or with `is` for a state (`isLocked`, `isHidden`, `isOpen`); a feature's own on/off switch is `enabled`; never an imperative.
Colours say whose colour (`patternColor`), amounts say what they measure (`dashLength`, `trimStart`, `cornerCount`).
Settings that only apply together share a group or a prefix.

Avoid words that could mean many things or collide with a later feature.
The same goes for inspector labels.
Ask "what exactly is this, and could a future feature want this name?"

## Every page's top bar is ui/shell/TopBar.tsx

(the editor's, both start pages', a link preview's and the generator's): the mark and name, then the page's `lead` (the pages menu, the menus), `middle` (a document's name) and `trail` (its actions), its first row `--app-row-height` tall, so the mark is in the same place on every page.
The mark leads to the start page (`linksHome`) from every page but that one and a link preview, which has Close.
A narrow window takes one of three shapes (`narrow`): `inline` (one row, the middle giving way), `ends` (on a phone, the lead and the trail at either end) or `stacked` (the trail on a row of its own; on one row still in a window too low for two).
Don't build a bar of a page's own.

The bar along the bottom of a picture or a column is likewise one, `ui/shell/BottomBar.tsx` (`start` at the left, `end` at the right, as tall as the top bar's row; a play bar beside other controls is its `middle`, which takes a row of its own above them where the bar is too narrow for all three, by the bar's own width, `@container bottom-bar`, not the window's): under the patterns page's picture, under a link preview's artwork, and the pattern settings' footer, which a `className` pins to its column.

## When something breaks

Where: `ui/shell/ErrorScreen.tsx`.

A page that throws while it's drawn shows a few plain words and the ways on, never the router's bare ones.
`ErrorScreen` is every route's (`defaultErrorComponent` in `router.tsx`, which fetches it soon after the page, since once something broke it may be too late to), and the pattern pages (the start page, which has the pattern in hand on its wall, and the generator) and the editor have their own (`errorComponent`): `PatternErrorScreen`, whose Start with a new pattern (`editor/keeping/startAnew.ts`) takes the pattern that broke it out of all that would bring it back (what a visit opens on, the undo steps, Back to link) and keeps its link aside, Overprint's `OverprintErrorScreen` and Slice's `SliceErrorScreen`, which do the same for a print and a slice (`startWithNewPrint()`, `playInHand()`'s `startAnew()`; all are `ui/shell/StartAnewScreen.tsx`, over `stepsWithout()`), Explore's `ExploreErrorScreen`, which starts over on the first wall, and `EditorErrorScreen`, which leads to the start page without opening the document that broke it, which stays in its slot (`leaveBrokenDoc()`).
A reload shows the same screen with the same way out, so nothing the app keeps can lock someone out: whatever a page newly opens on by itself needs a way out here too.
Parts that can fail alone do: the large picture says so in its place while the settings and undo go on working (`PictureBoundary`), a kind's small picture stays empty, and so does a grid's tile.

The words are in `ui/shell/ScreenMessage.tsx`, which a link that can't be opened uses too.
Report a problem (`ReportProblem`) fills in the route's name, the error's words and the version, never an address or anything of the person's.

## What a page says about itself

Where: `src/lib/head.ts`, `routes/__root.tsx`.

The root route gives what every page shares (the description, keywords, the link preview's image `public/og.jpg`, structured data, the preload of the interface's font), and a page that should be found by itself gives its own title, description and address with `pageHead()` (its title then reads "Pattern generator — Linjal": `TITLE_SEPARATOR` in `lib/head.ts`, a spaced dash, never a dot), and a preview picture of its own if it has one (`image`).
The start page, the editor (templates and shared documents too), the patterns' start page, the generator (a shared pattern too), the pattern editor, Overprint, Explore and Slice each have their own: `node scripts/bake-previews.mjs` with one's id writes it from its art in `scripts/preview-art/` (2400 × 1260, showing what that page does, its left side left empty) and its words in `PAGE_CARDS`.

**All link pictures follow one template, `scripts/previewTemplate.mjs`** (the mark and "Linjal", or "Linjal Patterns", at the top left; the page's name large at the bottom left with a line under it; the art at the right; one flat ground), so a new page's is an entry there and not a design of its own: with art, `previewCard()` takes the app's own colors, and with a pattern beside the words, as each kind's page has, `cardColorsOf()` takes the pattern's.
A name stays on one line where it fits.
Pictures are 2400 × 1260 (`isLarge`) and under 600 kB.
An example's shows the pattern whole with a label in its corner instead.

The generator (`/patterns/editor`) says the same as the patterns' start page and gives that one's address, so a search finds one of them; so does the editor (`/editor`) with the start page (`/`).
Every page but the patterns' start page and the one about a kind of pattern is made in the browser, so what the server sends holds only its head and, for whoever doesn't run scripts (many search engines and link readers), its title and description as text in a `<noscript>` (`ui/shell/WithoutScripts.tsx`, which reads them from the head, so a page has nothing to add; an example's page has its picture there too).
The page is sent with `theme-color` set to the mark's green (`APP_BRAND_COLOR`), which chat apps edge a link's preview with, and a script in the head makes it the app's dark (`APP_CHROME_COLOR`) once a browser runs the page, so its bars stay dark.
The address the site is known by is `APP_URL`; `public/robots.txt`, `public/sitemap.xml` and `public/site.webmanifest` are plain files that repeat it and the name, so a new public page is added to the sitemap by hand, a new template too, while `scripts/bake-previews.mjs` adds a new kind of pattern and a new example (unit tests say when one is missing).

The site map lists each page about patterns with its picture, and every picture on a page that's there to be found says what it's of in its `alt` (`altOfExample()` in `editor/examples/exampleWords.ts`), while the link round it keeps a name of its own for a screen reader.
A page that isn't right under the start page says where it is with `crumbs`, which a search result shows as a path.
What the start page opens by itself is a real link all the same (`PlainLink`), so a search engine finds the templates and the pixel editor from it.
An address that leads nowhere shows `ui/shell/NotFoundScreen.tsx`.

A template's page takes its title and description from the starter (`routes/_editor.template.$id.tsx`).
- Support Linjal (`ui/shell/SupportLink.tsx`, its address `APP_SUPPORT_URL` in `src/lib/app.ts`) is in every top bar: the editor's after the save status, a link preview's (its words too, but a cup alone on a phone), the start page's (a cup alone on a phone), and the patterns page's (before Export, its cup alone on a phone); a cup alone where there's no room for words.
  It's a real link, styled by itself in the mark's green, so it doesn't read as one more button.
  Where someone has just got something out of the app it's quieter: words without a box at the left of the export dialog's footer (`isQuiet`, in the kit `Dialog`'s `aside`), and the last item of the patterns page's Export menu (`SupportMenuItem`).
  It's called the same everywhere, and never "me" or "the creator": on a shared picture that would be whoever drew it.
  What it comes to, a coffee, and where it leads are in its tooltip (the menu item's second line).
  It asks plainly: no guilt, no urgency, no claims about costs or users.
- About Linjal (`ui/dialogs/AboutDialog.tsx`) is one component on every page: Help → About in the editor (and Ctrl+K; `ui/dialogs/EditorAboutDialog.tsx` is it with the editor's store, which a page the server draws can't load), About in the start pages' bars, and the menu at the end of the bar on the pages about patterns.
  It's a splash: the kit `Dialog`'s `picture` fills its right half (a band above on a phone) with the app's mark as a heat map, ready-made since drawing it there was too much for an old computer (`ui/about/mark.webp`, which `node scripts/bake-mark.mjs` writes from `editor/patterns/markPicture.ts`'s pattern; needs the dev server).
  Under the name a line says the app is free, has no ads and is made by one developer.
  The version is the commit the build was made from and its date (`lib/version.ts`, written in by `vite.config.ts`), since the app has no releases, and Report a problem opens an issue with it filled in.
  The pattern generator has a place of its own there, with a button to its page (not on that page itself); what the app is built with isn't listed, by the owner's choice.
  A link to another site that's an action is the kit's `LinkButton`, and one to another page of this site its `PageButton`.

## The inspector

Where: `ui/inspector/Inspector.tsx`.

It always says whose settings it shows.

### The tabs

A strip of icon tabs runs down its side (the kit's `RailTabs`) in up to three groups (`TScope`), with a line between: the whole drawing's (Artboard, Background, Palette; in Pixels the picture's Size, Light, Palette), the brush's (what's drawn next), and what's selected's, there only while something is: Shape (what it is and where: text, group, transform, linked copies), Style (how it's drawn), Motion (motion path and trail) and Effects (effects, symmetry), or in Pixels a layer's one tab or a block's Block, Look and Own light.
The header (`PanelHeader`) names the owner and the open tab ("Church › Look"; a click on the name renames it; the magnifier swaps the row for the search).
Which group opens follows what's done: what was just selected, else the brush with a drawing tool in hand, else the whole; a tab picked by hand stays until something else is selected or drawn with, and `showDocumentSettings()` opens the document's whatever is in hand.
The tab open for a shape is a preference (`inspectorTab`); a selected thing's tab that can't apply is greyed with its reason, and one that holds something set carries a dot.

Each tab's tooltip says whose it is and what's in it (`about`), since an icon alone can mean two things: a new tab needs one.
A new section goes in the tab whose question it answers, and never in one of another owner.
No tab is ever out of sight: the layers above give up height first, tabs squeeze, and a panel lower than that lays the strip along its top.
A tab that is one section alone gives it `isWholeTab`, which leaves the section's header out.

### What else says it

The status bar and the layers list say the same as the header: the thing selected by its name (the one blue row), or in Pixels, with a tool in hand, the layer drawn on ("Drawing here" on its row, not lit as selected).
A search shows what it finds from every tab under each tab's name.

### Sections and fields

A feature with a switch gives it to its `Section` as `toggle` (the switch sits where the arrow would; off, the section is its header alone; one that can't be on yet is greyed with `disabledReason` as its tooltip, never left out); an empty list says how to begin in a `Hint`; a row of buttons starts at the controls' column (`Actions`); a panel narrower than 300px shortens the label column and drops units (a container query on the inspector's body); fields used less often go in the kit's `More` at the end of their section.
Scale's two numbers have a chain between them (the kit's `VectorField` with `link`; the `scaleKeepsProportion` preference, on unless changed): linked, a change to one changes the other by as much, so they keep the proportion they had.

### Groups

A group selected whole shows the group's own settings alone (transform, opacity and blend, motion, effects), never its shapes' beside them.
Its Contents section's Select shapes inside (`selectInside()`) steps into the group with every shape in it selected, and a group stepped into with everything selected is shown as those shapes (the header says "In <group>"); `ridersOf()` reads it the same way.
Select all, stepped in, is everything in that group.

## Panels

Their sizes and folds are preferences (`sidePanelWidth`, `layersHeight`, `timelineHeight`, `isLayersFolded`, `isTimelineFolded`), dragged by a kit `ResizeHandle` on the panel's edge (double-click resets it).
A panel is searched by wrapping it in the kit's `PanelFilter`: every `Section` and `Field` inside hides itself unless its title or label matches, so new settings are searchable without doing anything.
A text's row says its words after its name, in the muted colour and inside the name's own ellipsis, so they're the first to go when the panel is narrow.
Pointing at a row outlines its shape on the canvas as pointing at the shape there does, and a group's row outlines everything in it (`pointedIds` of the tool overlay, drawn by `render/canvas/overlay/overlay.ts`).

A row ends with a diamond where it has keyframes and a wand where effects are on (`motionKindsOf()`), and a folded group's row speaks for everything in it.
The layers list draws only the rows in view (`ROW_HEIGHT` in `ui/layers/LayersPanel.tsx` must match the row's height in its stylesheet).

## The command palette

Where: `editor/asking/palette.ts`, `ui/dialogs/Commands.tsx`.

Ctrl+K lists every shortcut in `useShortcuts.ts` (they are one list, `shortcuts()`, read by both the keys and the palette), the commands without a key listed in `palette.ts`, and the groups and layers whose names match (a text is also found by its words: `searchTextOf()` in `doc/search.ts`, which the layers panel's search uses too).
A new shortcut shows up there by itself; a command with no key is added to `withoutKeys()`.
Whatever's typed is also offered as Find in settings, which puts it in the inspector's search (`inspectorQuery` in the store, so the palette can fill it).

## Preferences

Where: `ui/dialogs/PreferencesDialog.tsx`, Edit → Preferences.

Every preference is listed there too, on a page, in a group, with keywords for its search, in the kit's `SettingsDialog`; their defaults are `DEFAULT_PREFERENCES` in the store, which the resets put back.
A new preference gets a default there and a row in the dialog (and its page's key list, so the page's reset covers it).
A row there isn't a panel's field: the window has the room, so it shows the setting's whole name with a sentence on what it does under it (`description`, which the search reads too) and the control at the right edge; nothing in it is cut short or kept in a tooltip.

## Add a menu command

A function in `editor/commands/` that works on the store, a line in the menu it belongs to (`ui/shell/AppMenuBar.tsx`), and its key in `editor/asking/useShortcuts.ts` if it has one.
A command that can't apply right now is shown disabled.

## Fingers and narrow windows

- The canvas takes fingers (`render/canvas/viewport/usePointerGestures.ts`): two pinch and pan the view, one works the tool.
  Its press is held back a moment in case a second lands.
- `reachScale()` in `editor/canvas/pointer.ts` widens what a finger can grab.
- Under 900px wide (`useNarrowLayout()` in `ui/shell/useMediaQuery.ts`, with `max-width: 900px` rules in the stylesheets) the canvas takes the window.
  The layers, inspector and timeline share a sheet under it (`PanelSheet` in `ui/shell/AppShell.tsx`), and nothing scrolls sideways.
- The menus fold into one button there (`MenuBar`'s `isFolded`, each menu a submenu).
- In any window the editor's top bar folds as far as it must to fit, measured by `useFoldsToFit()`: the menus into one, then the switch goes and the buttons at its end lose their words.
- The options bar and the timeline's bar wrap onto more rows, and dialogs are one column.
- The tool rail takes another column when it's too short for one (`--rail-rows`, measured in `ui/tools/ToolRail.tsx`).
