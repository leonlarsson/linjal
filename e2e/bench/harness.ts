import type { CDPSession, Page } from "@playwright/test";

/** What a run of frames cost, per frame. */
export interface IFrameStats {
	/** Main-thread task time (script, style, layout, paint, waits on the GPU). */
	busy: number;
	script: number;
	fps: number;
}

const metricsOf = async (cdp: CDPSession) => {
	const { metrics } = await cdp.send("Performance.getMetrics");
	const metricOf = (name: string) => metrics.find((metric) => metric.name === name)?.value ?? 0;

	return { task: metricOf("TaskDuration"), script: metricOf("ScriptDuration") };
};

/**
 * Runs `step` in the page once an animation frame for `frames` frames and says what they cost.
 * `step` is a function's body, given `i` (the frame) and `s` (the editor store's state).
 */
export const measureFrames = async (
	page: Page,
	cdp: CDPSession,
	frames: number,
	step: string,
): Promise<IFrameStats> => {
	await cdp.send("Performance.enable");
	const before = await metricsOf(cdp);
	const intervals = await page.evaluate(
		({ frames, step }) =>
			new Promise<number[]>((resolve) => {
				const run = new Function("i", "s", step) as (i: number, s: unknown) => void;
				const store = (globalThis as { __editorStore?: { getState: () => unknown } }).__editorStore;
				const gaps: number[] = [];
				let last = 0;
				let i = 0;
				const tick = (now: number) => {
					if (last) {
						gaps.push(now - last);
					}

					last = now;

					if (i >= frames) {
						resolve(gaps);

						return;
					}

					run(i, store?.getState());
					i += 1;
					requestAnimationFrame(tick);
				};
				requestAnimationFrame(tick);
			}),
		{ frames, step },
	);
	const after = await metricsOf(cdp);
	const total = intervals.reduce((sum, gap) => sum + gap, 0);

	return {
		busy: ((after.task - before.task) * 1000) / frames,
		script: ((after.script - before.script) * 1000) / frames,
		fps: (intervals.length / total) * 1000,
	};
};

interface IProfileNode {
	id: number;
	callFrame: { functionName: string; url: string; lineNumber: number };
	children?: number[];
}

/** Profiles `run` and sums the time by function, its own and with what it calls, heaviest first. */
export const profile = async (cdp: CDPSession, run: () => Promise<unknown>, top = 25) => {
	await cdp.send("Profiler.enable");
	await cdp.send("Profiler.setSamplingInterval", { interval: 200 });
	await cdp.send("Profiler.start");
	await run();
	const { profile: taken } = await cdp.send("Profiler.stop");
	const nodes = taken.nodes as IProfileNode[];
	const byId = new Map(nodes.map((node) => [node.id, node]));
	const parentOf = new Map<number, number>();

	for (const node of nodes) {
		for (const child of node.children ?? []) {
			parentOf.set(child, node.id);
		}
	}

	const timeById = new Map<number, number>();
	const samples = taken.samples ?? [];
	const deltas = taken.timeDeltas ?? [];

	for (let at = 0; at < samples.length; at++) {
		timeById.set(samples[at], (timeById.get(samples[at]) ?? 0) + (deltas[at] ?? 0));
	}

	const nameOf = (node: IProfileNode, withLine: boolean) => {
		const file = node.callFrame.url.split("/").pop()?.split("?")[0] ?? "";
		const line = withLine ? `:${node.callFrame.lineNumber + 1}` : "";

		return `${node.callFrame.functionName || "(anonymous)"} ${file}${line}`;
	};
	const own = new Map<string, number>();
	const within = new Map<string, number>();
	let total = 0;

	for (const [id, time] of timeById) {
		const node = byId.get(id);

		if (!node) {
			continue;
		}

		total += time;
		own.set(nameOf(node, true), (own.get(nameOf(node, true)) ?? 0) + time);
		const seen = new Set<string>();

		for (let at: number | undefined = id; at !== undefined; at = parentOf.get(at)) {
			const up = byId.get(at);

			if (!up) {
				break;
			}

			const name = nameOf(up, false);

			if (!seen.has(name)) {
				seen.add(name);
				within.set(name, (within.get(name) ?? 0) + time);
			}
		}
	}

	const listOf = (times: Map<string, number>) =>
		[...times.entries()]
			.sort((a, b) => b[1] - a[1])
			.slice(0, top)
			.map(([name, time]) => `${(time / 1000).toFixed(1).padStart(8)} ms  ${name}`)
			.join("\n");

	return { totalMs: total / 1000, own: listOf(own), within: listOf(within) };
};

/** A row of a run's numbers, to print. */
export const rowOf = (label: string, stats: IFrameStats) =>
	`${label.padEnd(16)} ${stats.busy.toFixed(1).padStart(6)} ms busy  ${stats.script.toFixed(1).padStart(6)} ms script  ${stats.fps.toFixed(0).padStart(3)} fps`;
