import { act, expect, openEditor, read, test } from "./editor";

test("a first visit gets the start page, and the save status follows the work", async ({
	page,
}) => {
	await openEditor(page, "/", true);
	// The start page, with no document behind it: of the menus File alone.
	const screen = page.locator("[data-home]");
	await expect(screen).toContainText("Templates");
	await expect(page.getByRole("menubar").getByRole("menuitem")).toHaveText(["File"]);
	await expect(page.getByRole("link", { name: "Support Linjal" })).toHaveAttribute(
		"href",
		/buymeacoffee\.com/,
	);

	await screen.getByRole("button", { name: "New Video artboard, 1280 × 720" }).click();
	await expect(screen).toBeHidden();
	expect(await read(page, (s) => [s.doc.width, s.doc.height, s.doc.shapes.length])).toEqual([
		1280, 720, 0,
	]);

	await act(page, (s) =>
		s.commit((doc) => {
			doc.name = "Mine";
		}),
	);
	await expect(page.getByRole("button", { name: "Autosaved" })).toBeVisible();

	await page.waitForTimeout(600);
	await openEditor(page, "/editor", true);
	expect(await read(page, (s) => s.doc.name)).toBe("Mine");
	await expect(page.getByRole("dialog")).toHaveCount(0);
	await expect(page.locator("[data-home]")).toHaveCount(0);

	// Closed, it's still kept, and the start page shows it first.
	await page.getByRole("menuitem", { name: "File" }).click();
	await page.getByRole("menuitem", { name: "Close" }).click();
	await expect(screen.getByRole("heading", { level: 2 }).nth(0)).toHaveText("Mine");
	await screen.getByRole("button", { name: "Continue" }).click();
	await expect.poll(() => read(page, (s) => [s.isHome, s.doc.name])).toEqual([false, "Mine"]);
});

test("the New screen shows every template, and a double click on a size starts it", async ({
	page,
}) => {
	await openEditor(page);
	await act(page, (s) => s.setDialog("new"));
	const pictures = page.getByRole("dialog").locator("img");
	expect(await pictures.count()).toBeGreaterThan(1);
	await expect
		.poll(() =>
			pictures.evaluateAll((all) =>
				all.every((picture) => (picture as HTMLImageElement).naturalWidth > 0),
			),
		)
		.toBe(true);

	await page
		.getByRole("dialog")
		.getByRole("button", { name: /Sprite/ })
		.dblclick();
	await expect(page.getByRole("dialog")).toBeHidden();
	expect(await read(page, (s) => [s.doc.width, s.doc.shapes.length])).toEqual([64, 0]);
});

test("several documents are kept: starting another loses nothing", async ({ page }) => {
	await openEditor(page, "/", true);
	const home = page.locator("[data-home]");
	const screen = page.getByRole("dialog");
	await home.getByRole("button", { name: "New drawing" }).click();
	await expect(home).toBeHidden();

	// Named from the top bar, and changed: it's kept.
	await page.getByRole("button", { name: "Untitled" }).click();
	await page.getByLabel("Document name").fill("First");
	await page.getByLabel("Document name").press("Enter");
	await expect.poll(() => read(page, (s) => s.doc.name)).toBe("First");
	const firstId = await read(page, (s) => s.doc.id);

	// Another one is started over it, with no question asked.
	await act(page, (s) => s.setDialog("new"));
	await expect(screen).toContainText("First");
	await screen.getByRole("button", { name: /Video/ }).click();
	await screen.getByRole("button", { name: "Create" }).click();
	await expect(screen).toBeHidden();
	await act(page, (s) =>
		s.commit((doc) => {
			doc.name = "Second";
		}),
	);
	expect(await read(page, (s) => s.doc.id)).not.toBe(firstId);

	await act(page, (s) => s.setDialog("new"));
	await expect(screen).toContainText("Second");
	await expect(screen.locator("[data-open]")).toHaveCount(1);
	await screen.getByRole("button", { name: /^First/ }).click();
	await expect.poll(() => read(page, (s) => s.doc.id)).toBe(firstId);
	expect(await read(page, (s) => [s.doc.name, s.doc.width])).toEqual(["First", 512]);

	await page.waitForTimeout(600);
	await openEditor(page, "/editor", true);
	expect(await read(page, (s) => s.doc.name)).toBe("First");

	// A copy, then deleting it after a question.
	await act(page, (s) => s.setDialog("new"));
	await screen.getByRole("button", { name: "Duplicate Second" }).click();
	await expect(screen).toContainText("Second copy");
	await screen.getByRole("button", { name: "Delete Second copy" }).click();
	await page.getByRole("button", { name: "Delete", exact: true }).click();
	await expect(screen).not.toContainText("Second copy");
	await expect(screen).toContainText("Second");
});

test("a document from before there were several is moved into its own slot", async ({ page }) => {
	await openEditor(page);
	const old = await read(page, (s) => ({ ...s.doc, id: "from-before", name: "From before" }));
	await page.evaluate((doc) => {
		localStorage.setItem("linjal:document", JSON.stringify(doc));
	}, old);
	await openEditor(page, "/", true);
	expect(await read(page, (s) => s.doc.name)).toBe("From before");
	expect(await page.evaluate(() => localStorage.getItem("linjal:document"))).toBe(null);
	await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("coming back shows the document that was open, and never another one first", async ({
	page,
}) => {
	await openEditor(page, "/template/neon-street");
	await act(page, (s) =>
		s.commit((doc) => {
			doc.name = "Mine";
		}),
	);
	const count = await read(page, (s) => s.doc.shapes.length);
	await page.waitForTimeout(700);

	// Watches the page from before the app starts.
	await page.addInitScript(() => {
		const seen = { names: [] as string[], views: [] as string[], layerCounts: [] as string[] };
		Object.assign(globalThis, { __seen: seen });
		const note = (list: string[], value: string | null | undefined) => {
			if (value && list[list.length - 1] !== value) {
				list.push(value);
			}
		};
		const look = () => {
			note(seen.names, document.querySelector("header button[class*=docName]")?.textContent);
			note(seen.layerCounts, document.querySelector("[aria-label=Layers] header")?.textContent);
			const store = (globalThis as { __editorStore?: { getState: () => { view: unknown } } })
				.__editorStore;

			if (store && document.querySelector("canvas")) {
				note(seen.views, JSON.stringify(store.getState().view));
			}
		};
		new MutationObserver(look).observe(document, {
			childList: true,
			subtree: true,
			characterData: true,
		});
		const everyFrame = () => {
			look();
			requestAnimationFrame(everyFrame);
		};
		requestAnimationFrame(everyFrame);
	});
	await openEditor(page, "/editor", true);
	await page.waitForTimeout(500);
	const seen = await page.evaluate(
		() =>
			(globalThis as unknown as { __seen: Record<"names" | "views" | "layerCounts", string[]> })
				.__seen,
	);
	expect(seen.names).toEqual(["Mine"]);
	expect(seen.layerCounts).toEqual([`Layers${count}`]);
	// The artboard is where it stays from the first frame the canvas exists: no jump.
	expect(seen.views).toHaveLength(1);
	await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("preferences are searched, changed and reset in one window", async ({ page }) => {
	await openEditor(page);
	await page.keyboard.press("Control+,");
	const window = page.getByRole("dialog");
	await expect(window).toContainText("Preferences");
	// A page at a time, until something is searched for.
	await expect(window.getByText("Show New document")).toBeVisible();
	await expect(window.getByText("Snap to grid")).toHaveCount(0);
	await window.getByLabel("Search preferences").fill("snap");
	await expect(window.getByText("Snap to grid")).toBeVisible();
	await expect(window.getByText("Show New document")).toHaveCount(0);
	await window.getByRole("switch", { name: "Snap to grid" }).click();
	expect(await read(page, (s) => s.preferences.snapsToGrid)).toBe(true);

	await window.getByLabel("Search preferences").fill("zzz");
	await expect(window).toContainText("No matching settings.");
	await window.getByRole("button", { name: "Canvas" }).click();
	await window.getByRole("button", { name: "Reset Canvas" }).click();
	expect(await read(page, (s) => s.preferences.snapsToGrid)).toBe(false);
	await expect(window.getByRole("button", { name: "Reset Canvas" })).toBeDisabled();
});

test("the save status opens a menu, and saves only when asked to", async ({ page }) => {
	// A browser that can't write to files: Save downloads.
	await page.addInitScript(() => {
		Reflect.deleteProperty(window, "showSaveFilePicker");
		Reflect.deleteProperty(window, "showOpenFilePicker");
	});
	await openEditor(page);
	await act(page, (s) =>
		s.commit((doc) => {
			doc.name = "Mine";
		}),
	);
	let downloads = 0;
	page.on("download", () => downloads++);
	await page.getByRole("button", { name: "Autosaved" }).click();
	await expect(page.getByRole("menu")).toContainText("Saved in this browser as you work.");
	expect(downloads).toBe(0);
	const saving = page.waitForEvent("download");
	await page.getByRole("menuitem", { name: /^Save(?! as)/ }).click();
	expect((await saving).suggestedFilename()).toContain("Mine");
});

test("Save writes back to the file a document was saved to or opened from", async ({ page }) => {
	await page.addInitScript(() => {
		const picks = { save: 0, open: 0 };
		const fileOf = async (name: string) =>
			(await navigator.storage.getDirectory()).getFileHandle(name, { create: true });
		Object.assign(window, {
			__picks: picks,
			showSaveFilePicker: async (options: { suggestedName: string }) => {
				picks.save += 1;

				return fileOf(options.suggestedName);
			},
			showOpenFilePicker: async () => {
				picks.open += 1;

				return [await fileOf("from-disk.linjal.json")];
			},
		});
	});
	await openEditor(page);
	const nameIn = (file: string) =>
		page.evaluate(async (name) => {
			try {
				const folder = await navigator.storage.getDirectory();
				const handle = await folder.getFileHandle(name);
				const text = await (await handle.getFile()).text();

				return text === "" ? null : (JSON.parse(text).name as string);
			} catch {
				// Not there yet, or being written right now.
				return null;
			}
		}, file);
	const picks = () =>
		page.evaluate(() => (window as unknown as { __picks: { save: number; open: number } }).__picks);
	// Renamed by its field in the top bar, like anyone would.
	const rename = async (name: string) => {
		await page.evaluate((next) => {
			const store = (
				globalThis as unknown as {
					__editorStore: {
						getState: () => { commit: (recipe: (doc: { name: string }) => void) => void };
					};
				}
			).__editorStore;
			store.getState().commit((doc) => {
				doc.name = next;
			});
		}, name);
	};
	await rename("First");
	await page.locator("canvas").first().hover();
	// The first Save asks where; the next goes to that same file without asking.
	await page.keyboard.press("Control+s");
	await expect.poll(() => nameIn("First.linjal.json")).toBe("First");
	await expect(page.getByRole("button", { name: "Saved", exact: true })).toBeVisible();
	await rename("Second");
	await expect(page.getByRole("button", { name: "Autosaved" })).toBeVisible();
	await page.keyboard.press("Control+s");
	await expect.poll(() => nameIn("First.linjal.json")).toBe("Second");
	expect((await picks()).save).toBe(1);
	await page.getByRole("button", { name: "Saved", exact: true }).click();
	await expect(page.getByRole("menu")).toContainText("Saved to First.linjal.json.");
	await page.keyboard.press("Escape");
	// After a reload Save still knows the file.
	await page.waitForTimeout(700);
	await page.reload();
	await page.waitForFunction(() => "__editorStore" in globalThis);
	await page.keyboard.press("Escape");
	await expect.poll(() => read(page, (s) => s.fileName)).toBe("First.linjal.json");
	await rename("Second, later");
	await page.locator("canvas").first().hover();
	await page.keyboard.press("Control+s");
	await expect.poll(() => nameIn("First.linjal.json")).toBe("Second, later");
	expect((await picks()).save).toBe(0);
	await rename("Third");
	await page.keyboard.press("Control+Shift+s");
	await expect.poll(() => nameIn("Third.linjal.json")).toBe("Third");
	expect(await nameIn("First.linjal.json")).toBe("Second, later");
	await page.evaluate(async () => {
		const folder = await navigator.storage.getDirectory();
		const from = await folder.getFileHandle("Third.linjal.json");
		const text = (await (await from.getFile()).text()).replace('"Third"', '"On disk"');
		const to = await folder.getFileHandle("from-disk.linjal.json", { create: true });
		const writable = await to.createWritable();
		await writable.write(text);
		await writable.close();
	});
	await page.keyboard.press("Control+o");
	await expect.poll(() => read(page, (s) => s.doc.name)).toBe("On disk");
	await expect.poll(() => read(page, (s) => s.fileName)).toBe("from-disk.linjal.json");
	await rename("On disk, changed");
	await page.locator("canvas").first().hover();
	await page.keyboard.press("Control+s");
	await expect.poll(() => nameIn("from-disk.linjal.json")).toBe("On disk, changed");
	// With the preference off, Save downloads a copy and leaves the file alone.
	await act(page, (s) => s.setPreferences({ savesToSameFile: false }));
	await expect.poll(() => read(page, (s) => s.fileName)).toBeNull();
	await rename("Copy only");
	const saving = page.waitForEvent("download");
	await page.keyboard.press("Control+s");
	expect((await saving).suggestedFilename()).toContain("Copy-only");
	expect(await nameIn("from-disk.linjal.json")).toBe("On disk, changed");
	await act(page, (s) => s.setPreferences({ savesToSameFile: true }));
	await expect.poll(() => read(page, (s) => s.fileName)).toBe("from-disk.linjal.json");
});

test("Delete everything asks twice, waits three seconds, and starts the browser over", async ({
	page,
}) => {
	await page.goto("/patterns/editor");
	const tabSteps = "linjal:patternSteps";
	await expect.poll(() => page.evaluate(() => Object.keys(sessionStorage))).toContain(tabSteps);
	await openEditor(page);
	await act(page, (s) =>
		s.commit((doc) => {
			doc.name = "Mine";
		}),
	);
	await act(page, (s) => s.setPreferences({ gridSize: 40 }));
	await expect(page.getByText("Autosaved")).toBeVisible();
	// The status reads the same before the change is kept: give the autosave its moment.
	await page.waitForTimeout(1500);
	await act(page, (s) => s.setDialog("preferences"));
	await page.getByRole("button", { name: "Delete everything" }).click();
	const question = page.getByRole("alertdialog");
	await expect(question).toContainText("Delete everything?");
	await question.getByRole("button", { name: "Continue" }).click();
	await expect(question).toContainText("1 document and every setting");

	// The last button counts down before it can be pressed, at one width throughout.
	const last = question.getByRole("button", { name: /Delete everything/ });
	await expect(last).toBeDisabled();
	await expect(last).toContainText("(3)");
	await page.waitForTimeout(400);
	const widthOf = async () => Math.round((await last.boundingBox())?.width ?? 0);
	const widthWaiting = await widthOf();
	await expect(last).toBeEnabled({ timeout: 6000 });
	expect(await widthOf()).toBe(widthWaiting);
	await last.click();

	// As on a first visit: the start page, nothing kept, every preference at its default.
	await page.locator("[data-home]").waitFor();
	await expect(page.getByText("Mine")).toHaveCount(0);
	expect(await read(page, (s) => s.preferences.gridSize)).toBe(16);
	expect(await page.evaluate(() => Object.keys(sessionStorage))).not.toContain(tabSteps);
});
