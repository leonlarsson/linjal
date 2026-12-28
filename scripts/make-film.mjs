// Makes a film of patterns and finishes for social media: `pnpm film <film.ts> <out.mp4>`.
// A film is a file that exports `film` (docs/films/finish.ts is one); docs/making-films.md says how.
// An <out.png> gets a sheet of its frames instead, two a second, which is how to look at one while
// it's being made. Options: --pages 3 (how many draw side by side).
// Needs the dev server (`pnpm dev`, or E2E_BASE_URL) and ffmpeg.
import { spawn } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { extname, join, relative, resolve } from "node:path";
import { chromium } from "@playwright/test";

const args = process.argv.slice(2);
const pagesAt = args.indexOf("--pages");
const pageCount = pagesAt === -1 ? 3 : Math.max(Number.parseInt(args.splice(pagesAt, 2)[1], 10), 1);
const [file, out] = args;
const isSheet = !!out && extname(out) === ".png";

if (!file || !out || !(isSheet || extname(out) === ".mp4")) {
	console.error("Usage: pnpm film <film.ts> <out.mp4 or out.png> [--pages 3]");
	process.exit(2);
}

const address = `/${relative(process.cwd(), resolve(file)).replaceAll("\\", "/")}`;

if (address.startsWith("/..")) {
	console.error("The film has to be a file in this repo, or the dev server won't serve it.");
	process.exit(2);
}

/** Runs ffmpeg; `write` hands it frames, for those that read them. */
const ffmpeg = (options, write) =>
	new Promise((done, fail) => {
		const run = spawn("ffmpeg", ["-loglevel", "error", "-y", ...options], {
			stdio: ["pipe", "inherit", "inherit"],
		});
		run.on("error", () => fail(new Error("ffmpeg couldn't be started. Is it installed?")));
		run.on("close", (code) =>
			code === 0 ? done() : fail(new Error(`ffmpeg ended with ${code}.`)),
		);
		run.stdin.on("error", () => {});
		Promise.resolve(write?.(run.stdin)).then(() => run.stdin.end(), fail);
	});

const baseURL = process.env.E2E_BASE_URL ?? "http://localhost:3100";
const work = mkdtempSync(join(tmpdir(), "film-"));
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM });

const openPage = async () => {
	const page = await browser.newPage();
	// Any address will do, and this one has nothing of the app's running on it.
	await page.goto(`${baseURL}/robots.txt`).catch(() => {
		throw new Error(`No dev server at ${baseURL}. Start one with \`pnpm dev\`.`);
	});
	const { frameCount, framesPerSecond } = await page.evaluate(async (address) => {
		const [{ film }, { openFilm }] = await Promise.all([
			import(address),
			import("/scripts/film/film.ts"),
		]);
		globalThis.openedFilm = await openFilm(film);

		return {
			frameCount: globalThis.openedFilm.frameCount,
			framesPerSecond: film.framesPerSecond,
		};
	}, address);
	const draw = async (index) =>
		Buffer.from(await page.evaluate((at) => globalThis.openedFilm.drawFrame(at), index), "base64");

	return { draw, frameCount, framesPerSecond };
};

try {
	const first = await openPage();
	const pages = [
		first,
		...(await Promise.all(Array.from({ length: pageCount - 1 }, () => openPage()))),
	];
	const { frameCount, framesPerSecond } = first;
	const step = isSheet ? Math.round(framesPerSecond / 2) : 1;
	const wanted = Array.from({ length: Math.ceil(frameCount / step) }, (_, i) => i * step);
	let drawnCount = 0;
	/** Each page draws a stretch of the film, in order. */
	const inStretches = (use) =>
		Promise.all(
			pages.map(({ draw }, k) => {
				const start = Math.floor((wanted.length * k) / pages.length);
				const end = Math.floor((wanted.length * (k + 1)) / pages.length);

				return use(k, async (each) => {
					for (let i = start; i < end; i++) {
						await each(await draw(wanted[i]), i);
						drawnCount += 1;

						if (drawnCount % 100 === 0) {
							console.log(`${drawnCount} of ${wanted.length} frames`);
						}
					}
				});
			}),
		);

	if (isSheet) {
		await inStretches((_, eachFrame) =>
			eachFrame((frame, i) =>
				writeFileSync(join(work, `${String(i).padStart(4, "0")}.jpg`), frame),
			),
		);
		const rows = Math.ceil(wanted.length / 10);
		await ffmpeg([
			...["-i", join(work, "%04d.jpg")],
			...["-vf", `scale=216:-1,tile=10x${rows}:padding=4`, "-frames:v", "1", resolve(out)],
		]);
	} else {
		await inStretches((k, eachFrame) =>
			ffmpeg(
				[
					...[
						"-f",
						"image2pipe",
						"-c:v",
						"mjpeg",
						"-framerate",
						String(framesPerSecond),
						"-i",
						"-",
					],
					...["-c:v", "libx264", "-crf", "17", "-preset", "medium", "-threads", "1"],
					// A JPEG's colors run the whole way from 0 to 255 and a video's don't: said both ways, or it comes out pale.
					...["-vf", "scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p"],
					...["-color_range", "tv", "-colorspace", "bt709"],
					...["-color_primaries", "bt709", "-color_trc", "bt709"],
					join(work, `${k}.mp4`),
				],
				(input) =>
					eachFrame(async (frame) => {
						if (!input.write(frame)) {
							await new Promise((ready) => input.once("drain", ready));
						}
					}),
			),
		);
		writeFileSync(join(work, "parts.txt"), pages.map((_, k) => `file ${k}.mp4`).join("\n"));
		await ffmpeg([
			...["-f", "concat", "-i", join(work, "parts.txt"), "-c", "copy"],
			...["-movflags", "+faststart", resolve(out)],
		]);
	}

	console.log(
		`${resolve(out)}: ${(frameCount / framesPerSecond).toFixed(1)} s, ${frameCount} frames`,
	);
} catch (error) {
	console.error(error.message);
	process.exitCode = 1;
} finally {
	await browser.close();
	rmSync(work, { recursive: true, force: true });
}
