import { readFileSync } from "node:fs";
import { test } from "@playwright/test";

import { openEditor } from "../editor";

import { measureFrames, profile, rowOf } from "./harness";

/**
 * The editor's canvas: panning, zooming, selecting, playing and editing, on starters
 * (`BENCH_TEMPLATES`, ids) and document files (`BENCH_DOCS`, paths), 120 frames each.
 * `BENCH_PROFILE=1` adds a CPU profile of each run.
 */
const PAN = "s.setView({ zoom: s.view.zoom, x: s.view.x + (i % 40 < 20 ? 4 : -4), y: s.view.y });";
const ZOOM =
	"s.setView({ zoom: s.view.zoom * (i % 40 < 20 ? 1.01 : 1 / 1.01), x: s.view.x, y: s.view.y });";
const SELECT = "s.select([s.doc.shapes[i % s.doc.shapes.length].id]);";
const PLAY = "";
const EDIT =
	"const id = s.doc.shapes[0].id; s.commit((d) => { const shape = d.shapes.find((x) => x.id === id); shape.transform.x += i % 40 < 20 ? 1 : -1; }, { coalesce: 'bench' });";
const RUNS = { pan: PAN, zoom: ZOOM, select: SELECT, play: PLAY, edit: EDIT };

const templates = (
	process.env.BENCH_TEMPLATES ?? "neon-street,solar-system,mona-lisa,spotlights,kaleidoscope"
)
	.split(",")
	.filter(Boolean);
const docs = (process.env.BENCH_DOCS ?? "").split(",").filter(Boolean);

test("editor", async ({ page }) => {
	const cdp = await page.context().newCDPSession(page);
	const rows: string[] = [];
	const setPlaying = (isPlaying: boolean) =>
		page.evaluate((isPlaying) => {
			const store = (
				globalThis as { __editorStore?: { getState: () => { setPlaying: (on: boolean) => void } } }
			).__editorStore;
			store?.getState().setPlaying(isPlaying);
		}, isPlaying);
	const measure = async (name: string) => {
		await measureFrames(page, cdp, 20, PAN);

		for (const [run, step] of Object.entries(RUNS)) {
			await setPlaying(run === "play");
			const go = () => measureFrames(page, cdp, 120, step);
			rows.push(rowOf(`${name} ${run}`, await go()));

			if (process.env.BENCH_PROFILE) {
				const taken = await profile(cdp, go);
				rows.push(`  own time\n${taken.own}\n  with what it calls\n${taken.within}`);
			}
		}

		await setPlaying(false);
	};

	for (const id of templates) {
		await page.goto(`/template/${id}`);
		await page.getByRole("button", { name: "Edit a copy" }).click();
		await page.waitForTimeout(1000);
		await measure(id);
	}

	for (const path of docs) {
		await openEditor(page);
		const json = readFileSync(path, "utf8");
		await page.evaluate(async (json) => {
			const { repairDoc } = await import("/src/doc/checking/repair.ts" as string);
			const { startDoc } = await import("/src/editor/keeping/persistence.ts" as string);
			await startDoc(repairDoc(JSON.parse(json)));
		}, json);
		await page.waitForTimeout(1500);
		await measure(path.split("/").pop() ?? path);
	}

	console.log(rows.join("\n"));
});
