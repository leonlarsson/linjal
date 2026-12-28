import type { Page } from "@playwright/test";

import { expect } from "./editor";

/** The pattern the patterns page keeps in this browser, as its link, and what it holds. */
export const keptPattern = async (page: Page) => {
	const link = await page.evaluate(
		() =>
			Object.entries(window.localStorage).find(([key]) => key.endsWith(":patternPage"))?.[1] ?? "",
	);
	const held = link ? JSON.parse(Buffer.from(link, "base64url").toString()) : null;

	return {
		link,
		pattern: held?.pattern as Record<string, unknown> | undefined,
		motion: held?.motion as { tracks: { property: string }[] } | undefined,
	};
};

/** Waits for the patterns page with nothing after its address. */
export const onCleanPatternsPage = (page: Page, path = "/patterns/editor") =>
	page.waitForURL((url) => url.pathname === path && url.hash === "");

/** The patterns page on a kind with no lists or borders of its own: a first visit's can be any. */
export const openTriangles = async (page: Page) => {
	const picture = { v: 3, pattern: { kind: "triangles" }, width: 960, height: 540 };
	await page.goto(`/patterns/editor#${Buffer.from(JSON.stringify(picture)).toString("base64url")}`);
	await onCleanPatternsPage(page);
	expect(await keptPattern(page)).toMatchObject({ pattern: { kind: "triangles" } });
};
