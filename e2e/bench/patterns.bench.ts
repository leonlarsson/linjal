import { test } from "@playwright/test";

/**
 * The patterns page: Size dragged quickly over a fine pattern (20 steps, 16 ms apart, at size
 * 10 on a 1920 × 1080 picture), for each kind in `BENCH_KINDS`. Says how long the steps took
 * to go through, when the last one was drawn, and the longest frame meanwhile.
 */
const kinds = (process.env.BENCH_KINDS ?? "hexagons,scales,arches,bricks").split(",");

test("patterns", async ({ page }) => {
	await page.goto("/patterns");
	await page.waitForTimeout(1200);
	const rows: string[] = [];
	for (const kind of kinds) {
		const link = await page.evaluate(async (kind) => {
			const { patternToLink, DEFAULT_GRID } = await import("/src/editor/patternLink.ts" as string);
			const { DEFAULT_PATTERN, withKind } = await import("/src/doc/patterns.ts" as string);
			const settings = { ...withKind({ ...DEFAULT_PATTERN }, kind), size: 10 };
			return patternToLink({ settings, grid: DEFAULT_GRID, width: 1920, height: 1080 });
		}, kind);
		await page.goto(`/patterns#${link}`);
		await page.waitForTimeout(1500);
		await page.getByRole("slider", { name: "Size" }).first().focus();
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
