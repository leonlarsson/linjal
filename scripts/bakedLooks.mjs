import { existsSync, readFileSync, writeFileSync } from "node:fs";

const ROOT = new URL("../", import.meta.url).pathname;
const LOOKS = `${ROOT}src/editor/patterns/bakedLooks.json`;

/** Run in the app's page: what every ready-made picture would be made from now, by its file. */
const looksNow = async () => {
	const { bakedPictures, lookOf } = await import("/src/editor/patterns/bakedPictures.ts");

	return Promise.all(bakedPictures().map(async (one) => [one.file, await lookOf(one)]));
};

/**
 * Notes what the pictures just made were made from, given by their files in the repo.
 * `bakedPictures.test.ts` then knows them as up to date.
 */
export const noteLooks = async (page, files) => {
	const now = await page.evaluate(looksNow);
	const made = new Set(files);
	const before = existsSync(LOOKS) ? JSON.parse(readFileSync(LOOKS, "utf8")) : {};
	const noted = now
		.map(([file, look]) => [file, made.has(file) ? look : before[file]])
		.filter(([, look]) => look)
		.sort(([one], [other]) => (one < other ? -1 : 1));
	writeFileSync(LOOKS, `${JSON.stringify(Object.fromEntries(noted), null, "\t")}\n`);
};
