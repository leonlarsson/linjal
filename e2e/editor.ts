import { test as base, expect, type Locator, type Page } from "@playwright/test";

import type { IEditorState, useEditor } from "#/editor/store/store";
import { APP_NAME } from "#/lib/app";

/**
 * Shared helpers for the end-to-end tests. Each test gets a fresh browser context, so the app
 * opens its first starter. The editor store is reached through `globalThis.__editorStore`,
 * which the dev server keeps there (editor/store/store.ts): set things up through it where the UI
 * isn't what's tested, and check results in it rather than in pixels.
 */

declare global {
	var __editorStore: typeof useEditor;
}

/**
 * A test that fails when the page throws an uncaught error or logs one. The pattern settings'
 * sections start open in it, as after Unfold all, unless `hasPatternSectionsOpen` is off.
 */
export const test = base.extend<{
	pageErrors: string[];
	hasPatternSectionsOpen: boolean;
	openSections: undefined;
}>({
	hasPatternSectionsOpen: [true, { option: true }],
	openSections: [
		async ({ page, hasPatternSectionsOpen }, use) => {
			if (hasPatternSectionsOpen) {
				// A fold nobody has touched is kept nowhere, and which there are is the kinds' to say.
				await page.addInitScript((folds) => {
					const getItem = Storage.prototype.getItem;
					Storage.prototype.getItem = function (key) {
						return getItem.call(this, key) ?? (key.startsWith(folds) ? "1" : null);
					};
				}, `${APP_NAME.toLowerCase()}:section:patterns.`);
			}

			await use(undefined);
		},
		{ auto: true },
	],
	pageErrors: [
		async ({ page }, use) => {
			const errors: string[] = [];
			page.on("pageerror", (error) => errors.push(error.message));
			page.on("console", (message) => {
				if (message.type() === "error") {
					errors.push(message.text());
				}
			});
			await use(errors);
			expect(errors, "errors in the page").toEqual([]);
		},
		{ auto: true },
	],
});

export { expect };

/**
 * Opens the editor at `path` and waits until the canvas is there, sized, and the store with it, with the start page put away and a template's link out of view
 * mode, unless `keepsFirstScreen` (then whichever screen the page opens on stays).
 */
/**
 * Shows every pattern setting (All, not Simple) in the page about to open, as a browser that last
 * picked All would: for tests of the settings Simple leaves out. With "animate", every setting
 * and what moves it (speeds, the loop's length, keyframe diamonds).
 */
export const showsAllPatternSettings = (page: Page, mode: "all" | "animate" = "all") =>
	page.addInitScript(([key, kept]) => localStorage.setItem(key, kept), [
		`${APP_NAME.toLowerCase()}:pattern-settings`,
		mode,
	] as const);

/** Goes to another page by the menu every top bar has after the app's name. */
export const goToPage = async (page: Page, name: string) => {
	const item = page.getByRole("menuitem", { name: new RegExp(`^${name}`) });
	// A page the server sends shows its bar before a press on it is heard, and one that's only just
	// been drawn may take the press twice, which closes the menu again.
	await expect(async () => {
		if (!(await item.isVisible())) {
			await page.getByRole("navigation", { name: "Pages" }).getByRole("button").click();
		}

		await item.click({ timeout: 1500 });
	}).toPass();
};

/** Opens a folded group of settings, if it isn't open already (which it is depends on the mode). */
export const unfold = async (page: Page, name: RegExp) => {
	const head = page.getByRole("button", { name });
	await head.waitFor();

	if ((await head.getAttribute("aria-expanded")) === "false") {
		await head.click();
	}
};

export const openEditor = async (page: Page, path = "/", keepsFirstScreen = false) => {
	await page.goto(path);
	// A browser that has never been here gets the start page, with no document open. Most
	// tests want the editor: the store begins with the first starter in it, which shows once
	// the start page is put away.
	await page.locator("canvas, [data-home]").first().waitFor();

	if (await page.evaluate(() => globalThis.__editorStore.getState().isHome)) {
		if (keepsFirstScreen) {
			return;
		}

		await page.evaluate(() => globalThis.__editorStore.getState().setHome(false));
	}

	// A template's link opens it to be looked at (a link preview): most tests want it in the editor,
	// as it was before anything in it is changed (so not kept yet, as Edit a copy would).
	if (
		!keepsFirstScreen &&
		(await page.evaluate(() => globalThis.__editorStore.getState().viewing))
	) {
		await page.evaluate(() => {
			const state = globalThis.__editorStore.getState();
			state.setPlaying(false);
			state.setTime(0);
			state.setViewing(null);
		});
	}

	await page.locator("canvas").first().waitFor();
	await page.waitForFunction(
		() => (globalThis.__editorStore?.getState().viewportSize.width ?? 0) > 0,
	);
	// The artboard is fitted to the canvas a couple of frames after it mounts: wait until the
	// view has moved off where it starts and then held still, so a click aimed at the artwork
	// lands on it even on a busy machine.
	await page.waitForFunction(
		() =>
			new Promise<boolean>((resolve) => {
				const viewOf = () => JSON.stringify(globalThis.__editorStore.getState().view);
				const first = viewOf();
				setTimeout(() => {
					const { zoom, x, y } = globalThis.__editorStore.getState().view;
					resolve(viewOf() === first && (zoom !== 1 || x !== 0 || y !== 0));
				}, 150);
			}),
		undefined,
		{ polling: 50 },
	);
};

/** Read something from the editor's state. */
export const read = <T>(page: Page, pick: (state: IEditorState) => T) =>
	page.evaluate(`(${pick.toString()})(globalThis.__editorStore.getState())`) as Promise<T>;

/**
 * Run code with the editor's state (its actions), with an argument passed in. The function
 * runs in the page, so it can't use anything from the test's scope.
 */
export const act = <A>(page: Page, run: (state: IEditorState, arg: A) => void, arg?: A) =>
	page.evaluate(
		`(${run.toString()})(globalThis.__editorStore.getState(), ${JSON.stringify(arg) ?? "undefined"})`,
	);

/** Where a document point is on the page, for clicking on the canvas. */
export const onCanvas = async (page: Page, point: [number, number]) => {
	const box = await page.locator("canvas").first().boundingBox();
	const view = await read(page, (s) => s.view);

	return {
		x: (box?.x ?? 0) + point[0] * view.zoom + view.x,
		y: (box?.y ?? 0) + point[1] * view.zoom + view.y,
	};
};

type TPanelTab =
	| "Shape"
	| "Group"
	| "Style"
	| "Motion"
	| "Effects"
	| "Artboard"
	| "Background"
	| "New shapes"
	| "Size"
	| "Light"
	| "Color"
	| "Layer"
	| "Block"
	| "Look";

/** A tab of the properties panel, whoever's it is ("Prism: Style"). */
export const panelTab = (page: Page, name: TPanelTab) =>
	page.locator("aside").getByRole("tab", { name: new RegExp(`: ${name}$`) });

export const openTab = (page: Page, name: TPanelTab) => panelTab(page, name).click();

/** Types into the properties panel's search, which is behind a button until it's used. */
export const searchSettings = async (page: Page, text: string) => {
	const box = page.getByPlaceholder("Search settings");

	if (!(await box.isVisible())) {
		await page.getByRole("button", { name: "Search settings" }).click();
	}

	await box.fill(text);
};

/**
 * A pattern kind's picture, in the patterns page or the pattern dialog (`within`). It's looked for
 * among the kinds alone: a style of the pattern in hand can have the same name (Arches has a style
 * called Rings), and the page opens on a random one.
 */
export const patternKind = (within: Page | Locator, kind: string) =>
	within
		.getByRole("group", { name: "Pattern", exact: true })
		.getByRole("button", { name: kind, exact: true });

/** The kind in hand, by its name: under the generator's picture, or pressed among the pattern editor's. */
export const kindInHand = (page: Page) =>
	page.locator('button[data-tour="kinds"] > :last-child, [data-tour="kinds"] [aria-pressed=true]');

/** Opens the gallery of every example, from the patterns page or the pattern dialog, and gives it. */
export const openExamples = async (page: Page) => {
	await page.getByRole("button", { name: /^Show all \d+$/ }).click();

	return page.getByRole("dialog", { name: "Examples" });
};

/** Puts an example in hand by its name, from the gallery, which then closes. */
export const pickExample = async (page: Page, name: string) => {
	const gallery = await openExamples(page);
	await gallery.getByRole("button", { name: new RegExp(`^${name},`) }).click();
	await expect(gallery).toHaveCount(0);
};

/**
 * Picks a pattern kind by its picture, in the patterns page or the pattern dialog (`within`):
 * the kinds show one family at a time, so its family's tab is opened first.
 */
export const pickPatternKind = async (
	within: Page | Locator,
	family: "Tilings" | "Layers" | "Scattered" | "Lines",
	kind: string,
) => {
	await within.getByRole("tab", { name: new RegExp(`^${family}`) }).click();
	await patternKind(within, kind).click();
};

/** Opens the menu at the end of the top bar of a page about patterns, which holds what's done less often. */
export const openMore = (page: Page) =>
	page
		.getByRole("banner")
		.getByRole("button", { name: "More", exact: true })
		.click({ timeout: 30_000 });
