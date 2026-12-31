# Sharing and links

Short links, and what someone sees who opens one.

## Sharing by link

Where: `lib/shares.ts`, `server/shares.ts`, `server/shareRoutes.ts`, `editor/sharing/shares.ts`, `ui/dialogs/ShareDialog.tsx`.

Three kinds of thing are shared by link, a **document**, a **pattern** and a **gradient**, by one set of code: what each kind is (`SHARE_KINDS`: its address, its API, its id's length, the expiries offered) is in `lib/shares.ts`, and everything else takes the kind.
Each kind has a KV namespace of its own (`USER_DOCS`, `USER_PATTERNS`) and a rate limit of its own (`USER_DOC_UPLOADS`, `USER_PATTERN_UPLOADS`; per IPv4 address or IPv6 /64, `server/rateLimitKey.ts`), and the `SHARING_DISABLED` var pauses them all.
A gradient is shared as a pattern is, at `/g/<id>` and `/api/user-gradients`, and is kept in the patterns' namespace under a key that begins with `gradient:` (`keyOf()`), with the patterns' rate limit.
Until `GRADIENTS_CAN_BE_SHARED` in `lib/app.ts` is on, those addresses answer that there's nothing there and the menu item isn't shown.

### What the server keeps

`POST /api/user-docs?expiresIn=` keeps a document (an hour, a day, a week or 30 days) only if it opens (`checkDoc()`), as `repairDoc()` gives it; `POST /api/user-patterns?expiresIn=` keeps a pattern, sent as `{ "link": … }` (what follows `/patterns#`), only if `patternFromLink()` reads it, as the link this version writes for it, so `olderToNow()` still applies later; it's kept permanently (`expiresIn=0`, `PERMANENT`, KV given no TTL) unless a time is picked.
Both are kept under a new random id (22 characters for a document, 12 for a pattern; one a share already has is passed over, `unusedId()`) at most `MOST_SHARED_BYTES` (`server/shareLimits.ts`), with metadata (`fitMetadata()` keeps it under KV's limit) and the SHA-256 of a delete key that's handed back once; `server/shareRoutes.ts` is the routes' answers for any kind, so each route file only hands in its bindings.

### Opening one

A document opens at `/d/<id>` (`fetchSharedDoc()`, as a link preview, given an id of its own); while either is read, `ui/shell/LinkScreen.tsx` says so, or why it can't be opened; a pattern at `/p/<id>` (`fetchSharedPattern()`), open to be looked at as a document's preview is (`SharedPatternView` in `ui/patterns/page/PatternPage.tsx`, by the `PatternView` that an example's page is too: the picture alone under a bar with its name, the same note line, `ui/shell/ViewNote.tsx`, and Copy link, Export and Open in generator; nothing kept in this browser until Open in generator, which opens the patterns page on it as a long link does, so Back to link brings it back).
Reading asks again for up to a minute when this browser shared it, since KV takes that long to reach everywhere, else a few times.

### The dialog

The browser keeps its links and their keys under the app's name in `localStorage` (so Delete everything empties them; a link kept before patterns says no kind and is a document's), each with what it's of (`of`: a document's id, or `patternSourceOf()`, a fingerprint of the pattern exactly) and when it was made.
The dialog lists what's open's own links (This document's links, with when each was made, since a document's link is a snapshot of it then) and folds the kind's others away (Other pattern links, a kit `Section`), each with Copy and Stop sharing; there's no page of all links yet.
`ShareDialog` is the one dialog for both, its title by kind (Share this document, Share this pattern) and its main action, in the footer, Create link for both, and it copies a new link at once (a browser that only lets a click copy leaves it to Copy link): File → Share this document… in the editor (`DocumentShareDialog`), and Share this pattern… in the menu at the end of the patterns page's top bar, whose Copy link still copies the long link, which needs no server.

### What a preview shows

A share link's page says what it holds in its head, so a link preview does too (`sharedLinkHead()` in `lib/shares.ts`: "A pattern shared on Linjal" or "A document shared on Linjal" and a line on what it is; never indexed).
It names nothing: a document's name is whatever the sharer typed, which a preview would carry as the site's own words, and a pattern's kind read as a name confused; the page itself shows them.
The editor's route and `/p/<id>` are `ssr: "data-only"` so the server sends their heads at all (a route under one that's `ssr: false` gets none there).
The preview's picture is the page's card: a pattern's the patterns page's (`PATTERNS_PREVIEW_IMAGE`), a document's the editor's.
A gradient's is its own colors, painted as it's asked for at `/g/<id>/picture` (`server/sharedPicture.ts`): a server has no graphics card to draw the gradient itself, and a picture sent in by whoever shares it could be of anything.

Shares and their API addresses are kept from search engines: a share's page by its own `noindex`, not by `public/robots.txt`, which would keep that from being read and keep X from drawing the link's preview.

### Reading a share is a public interface

other apps read short links (`GET /api/user-patterns/<id>`, answering with the long link's end as plain text and `X-Share-Expires`; `GET /api/user-docs/<id>` with the document as JSON), so those addresses and their answers don't change: 404 when a share is gone (an expired one can't be told from one that never was), 400 when the id can't be one, and the how-to (`GET /api/user-…/`) and `llms.txt` say so.
Reading has no CORS, so another site's page can't read a share (programs and apps can).

### Safety

Untrusted JSON the server is sent goes through `safeJson()` and is read only up to a size (`textUpTo()`).
Nothing is shared unless asked.

## Link previews

Where: `viewing` in the store, `editor/keeping/linkArrival.ts`, `ViewShell` in `ui/shell/AppShell.tsx`.

The editor's route (`routes/_editor.tsx`) is around `/`, `/editor` and the links it opens, a template's `/template/<id>` and a shared document's `/d/<id>`, so the editor reads the link from its own address as it starts (`docOfLinkInAddress()`, from `readStoredOnce()`; a shared one shows `ui/shell/LinkScreen.tsx` while it's fetched, or why it can't be opened, with Go to the editor) and opens it to be looked at.
It isn't a mode the editor can be put in: only a link opens it, and leaving it is for good.
The artwork is alone across the window, cropped to the artboard, under a bar with its name, a line on where it's from (a shared one says it was made by someone else and when its link expires) and Close, Export… and Edit a copy.
Along the bottom: Play, a scrub bar and the time when anything in it moves (`docMoves()` in `doc/animation/pose.ts`; a still drawing has none of those).

It's held where there's something to see until it's played: its start, or, for a drawing that comes in from nothing, a moment where it's whole and at rest (`openingTimeOf()` in `render/playing/openingTime.ts`, which looks at small pictures of a few moments), and the kit's `ZoomControls` (Fit, Zoom out, the zoom's menu, Zoom in, and Ctrl+0, Ctrl+1, Ctrl+=, Ctrl+-; in a narrow bar Fit is left to the menu, and on a phone the menu is all, fingers pinching to zoom, so what's beside it isn't cut), which the patterns page uses too.
The address stays the link meanwhile, so a reload or a copied address is the link again.
The Viewport's `isViewOnly` tells no tool of the pointer and draws no overlay: a drag moves the view and the wheel zooms.
None of the editor's shortcuts work there (Space plays and pauses, Ctrl+P prints), nor paste.

Nothing is kept until Edit a copy (`editViewedDoc()`), which makes it a document of this browser's own and shows the editor; Close (`closeViewedDoc()`) goes back to the document kept here that was open before, or the start page.
Both put the address back to `/editor`, or `/` with nothing open, through the router (`leaveLinkAddress()`, which the editor hands the router's navigation), without starting the editor over.
Templates picked inside the app (the start page, File → New) open straight into the editor.
The end-to-end helper `openEditor()` steps out of a preview as the editor was before (not kept, the address left as it is) unless asked to keep the first screen.
