import { test } from "@playwright/test";

/**
 * The patterns page: Size dragged quickly over a fine pattern (20 steps, 16 ms apart, at size
 * 10 on a 1920 × 1080 picture), for each kind in `BENCH_KINDS`. Says how long the steps took
 * to go through, when the last one was drawn, and the longest frame meanwhile.
 */
const kinds = (process.env.BENCH_KINDS ?? "hexagons,scales,arches,bricks").split(",");

test("patterns", async ({ page }) => {
	await page.goto("/patterns/editor");
	await page.waitForTimeout(1200);
	const rows: string[] = [];

	for (const kind of kinds) {
		const link = await page.evaluate(async (kind) => {
			const { patternToLink, DEFAULT_GRID } = await import(
				"/src/editor/patterns/patternLink.ts" as string
			);
			const { DEFAULT_PATTERN } = await import("/src/doc/patterns/defaults.ts" as string);
			const { withKind } = await import("/src/doc/patterns/kinds/changeKind.ts" as string);
			const settings = { ...withKind({ ...DEFAULT_PATTERN }, kind), size: 10 };

			return patternToLink({ settings, grid: DEFAULT_GRID, width: 1920, height: 1080 });
		}, kind);
		await page.goto(`/patterns/editor#${link}`);
		await page.waitForTimeout(1500);
		await page.getByRole("slider", { name: "Size", exact: true }).focus();
		const result = await page.evaluate(async () => {
			const slider = document.activeElement as HTMLElement;
			const canvas = document.querySelector(
				'canvas[aria-label="The pattern"]',
			) as HTMLCanvasElement;
			const gaps: number[] = [];
			let last = performance.now();
			let isRunning = true;
			const tick = () => {
				const now = performance.now();
				gaps.push(now - last);
				last = now;

				if (isRunning) {
					requestAnimationFrame(tick);
				}
			};
			requestAnimationFrame(tick);
			const start = performance.now();

			for (let step = 0; step < 20; step++) {
				slider.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }));
				await new Promise((done) => setTimeout(done, 16));
			}

			const stepsTook = performance.now() - start;
			// Drawn: the picture stays the same over three looks 50 ms apart.
			let before = canvas.toDataURL();

			for (let same = 0; same < 3; ) {
				await new Promise((done) => setTimeout(done, 50));
				const now = canvas.toDataURL();
				same = now === before ? same + 1 : 0;
				before = now;
			}

			isRunning = false;

			return { stepsTook, drawnAt: performance.now() - start - 150, worst: Math.max(...gaps) };
		});
		rows.push(
			`${kind.padEnd(10)} steps took ${result.stepsTook.toFixed(0).padStart(5)} ms (320 at best)  last drawn at ${result.drawnAt.toFixed(0).padStart(5)} ms  worst frame ${result.worst.toFixed(0)} ms`,
		);
	}

	console.log(rows.join("\n"));
});

/**
 * Every kind of pattern made and laid out on a 1920 × 1080 picture, as it starts and in four
 * random throws, the least of three: the slowest first, to see which one a change made slow.
 */
test("kinds", async ({ page }) => {
	await page.goto("/patterns/editor");
	await page.waitForTimeout(1200);
	const rows = await page.evaluate(async () => {
		const { docOfPicture, DEFAULT_GRID } = await import(
			"/src/editor/patterns/patternLink.ts" as string
		);
		const { PATTERN_KINDS } = await import("/src/doc/patterns/kinds/kinds.ts" as string);
		const { randomPattern } = await import("/src/doc/patterns/random.ts" as string);
		const { startingSettingsOf } = await import("/src/doc/patterns/settings/simple.ts" as string);
		const { buildDisplayList } = await import("/src/doc/display/buildDisplayList.ts" as string);
		const took: { kind: string; first: number; worst: number }[] = [];

		for (const { id } of PATTERN_KINDS) {
			const times = [0, 1, 2, 3, 4].map((seed) => {
				const settings = seed === 0 ? startingSettingsOf(id) : randomPattern(seed, id);
				let least = Number.POSITIVE_INFINITY;

				for (let run = 0; run < 3; run++) {
					// A little larger each time, as a slider makes it, so nothing's only looked up.
					const dragged = { ...settings, size: settings.size * (1 + run * 0.004) };
					const start = performance.now();
					const picture = { settings: dragged, grid: DEFAULT_GRID, width: 1920, height: 1080 };
					buildDisplayList(docOfPicture(picture), 0);
					least = Math.min(least, performance.now() - start);
				}

				return least;
			});
			took.push({ kind: id, first: times[0], worst: Math.max(...times) });
		}

		return took.sort((a, b) => b.worst - a.worst);
	});
	console.log(
		rows
			.map(
				({ kind, first, worst }) =>
					`${kind.padEnd(14)} ${first.toFixed(0).padStart(4)} ms  worst throw ${worst.toFixed(0).padStart(4)} ms`,
			)
			.join("\n"),
	);
});

/** Six color sets picked in a row, each family's kinds in view: how long the page can't answer. */
test("colors", async ({ page }) => {
	await page.goto("/patterns/editor");
	await page.waitForTimeout(2000);
	const rows: string[] = [];

	for (const family of ["Tilings", "Layers", "Scattered", "Lines"]) {
		await page.getByRole("tab", { name: family }).click();
		await page.waitForTimeout(3000);
		const held = await page.evaluate(async () => {
			const tasks: number[] = [];
			const watch = new PerformanceObserver((list) => {
				tasks.push(...list.getEntries().map(({ duration }) => duration));
			});
			watch.observe({ type: "longtask" });
			const sets = document.querySelectorAll<HTMLElement>("fieldset button[aria-label]:has(span)");

			for (const set of [...sets].slice(0, 6)) {
				set.click();
				await new Promise((done) => setTimeout(done, 120));
			}

			await new Promise((done) => setTimeout(done, 2500));
			watch.disconnect();

			return { all: tasks.reduce((sum, one) => sum + one, 0), longest: Math.max(0, ...tasks) };
		});
		rows.push(
			`${family.padEnd(10)} page held ${held.all.toFixed(0).padStart(5)} ms in all, ${held.longest.toFixed(0).padStart(4)} ms at most`,
		);
	}

	console.log(rows.join("\n"));
});
