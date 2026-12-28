// Says which patterns draw something else where a browser's math differs in its last digit:
// `node scripts/nudge-math.mjs [kind ...] [--times 20] [--throws 0] [--only <words in a name>]`.
//
// Math.sin, exp, pow and the rest may be off by one in the last place from one browser to the next
// (and from one Node to the next), so a link must draw the same either way. This draws the pictures
// of src/editor/patterns/patternFingerprints.test.ts as they are here, then again with every such answer
// moved up or down by one in its last place, by a hash of what was asked, a new hash each time.
// One that changes lets a last digit decide something: which side of a threshold it's on, a count
// from a floor or a ceil, which of two alike comes first. A link can hold any settings, so
// `--throws 40` draws that many random patterns of each kind named besides. Exits with 1 when any
// changes.
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { createServer, createServerModuleRunner } from "vite";

const { values: options, positionals: kinds } = parseArgs({
	allowPositionals: true,
	options: {
		times: { type: "string", default: "20" },
		throws: { type: "string", default: "0" },
		only: { type: "string" },
		/** Another copy of the repo to look at, left as it is. */
		root: { type: "string", default: resolve(dirname(fileURLToPath(import.meta.url)), "..") },
	},
});
const root = resolve(options.root);

/** Which hash the answers are moved by, or 0 to leave them alone. */
let hash = 0;
const asFloat = new Float64Array(1);
const asWords = new Uint32Array(asFloat.buffer);

const nudged = (answer, args) => {
	let h = Math.imul(hash, 0x9e3779b1);

	for (const arg of args) {
		asFloat[0] = arg;
		h = Math.imul(h ^ asWords[0], 0x85ebca6b);
		h = Math.imul(h ^ (h >>> 13) ^ asWords[1], 0xc2b2ae35);
		h ^= h >>> 16;
	}

	asFloat[0] = answer;

	if (h & 1) {
		asWords[0] += 1;
		asWords[1] += asWords[0] === 0 ? 1 : 0;
	} else {
		asWords[1] -= asWords[0] === 0 ? 1 : 0;
		asWords[0] -= 1;
	}

	return asFloat[0];
};

/** What every browser gets right to the last digit, by the language or since it's no work. */
const isExact = (name, args, answer) =>
	answer === 0 ||
	!Number.isFinite(answer) ||
	(["sin", "cos"].includes(name) && Math.abs(answer) === 1) ||
	(["exp", "cosh"].includes(name) && args[0] === 0) ||
	(name === "hypot" && args.filter((arg) => arg !== 0).length < 2) ||
	(name === "pow" &&
		(args[0] === 1 ||
			args[1] === 0 ||
			args[1] === 1 ||
			(args[0] === 2 && Number.isInteger(args[1]))));

for (const name of [
	...["sin", "cos", "tan", "asin", "acos", "atan", "atan2", "sinh", "cosh", "tanh"],
	...["asinh", "acosh", "atanh", "exp", "expm1", "log", "log1p", "log2", "log10"],
	...["pow", "cbrt", "hypot"],
]) {
	const own = Math[name];
	Math[name] = (...args) => {
		const answer = own(...args);

		return hash === 0 || isExact(name, args, answer) ? answer : nudged(answer, args);
	};
}

// The test's own file gives the pictures: its tests are left out, and what they use is handed on.
const NO_TESTS = `const none = () => none;
none.each = none;
const [describe, it, expect] = [none, none, none];`;
const HANDED_ON =
	"export { docOfPicture, FINGERPRINTS, fingerprintOf, MOMENTS, MOVING, MOVING_FINGERPRINTS, movingAt, PICTURES, randomPattern, REPEATING, REPEATING_FINGERPRINTS };";
const picturesOnly = {
	name: "pictures-only",
	enforce: "pre",
	transform: (code, id) =>
		id.endsWith("/patternFingerprints.test.ts")
			? `${code.replace(/import \{[^}]*\} from "vitest";/, NO_TESTS)}\n${HANDED_ON}`
			: null,
};

const server = await createServer({
	root,
	configFile: false,
	logLevel: "silent",
	appType: "custom",
	server: { middlewareMode: true, hmr: false, ws: false, watch: null },
	optimizeDeps: { noDiscovery: true },
	resolve: { alias: { "#": resolve(root, "src") } },
	// Written as Math.pow(), so `**` is moved too.
	oxc: { target: "es2015" },
	plugins: [picturesOnly],
});
const runner = createServerModuleRunner(server.environments.ssr, { hmr: false });

/** Every picture asked for, drawn: read again each time, so nothing's kept from the time before. */
const drawnNow = async () => {
	runner.clearCache();
	const from = await runner.import("/src/editor/patterns/patternFingerprints.test.ts");
	const all = [
		...from.PICTURES.map(([name, picture]) => [name, () => picture, from.FINGERPRINTS]),
		...from.REPEATING.map(([name, picture]) => [
			`repeating ${name}`,
			() => picture,
			{ [`repeating ${name}`]: from.REPEATING_FINGERPRINTS[name] },
		]),
		...from.MOVING.flatMap(([name, held]) =>
			from.MOMENTS.map((share) => [
				`${name} at ${share}`,
				() => from.movingAt(held, share),
				from.MOVING_FINGERPRINTS,
			]),
		),
	];
	const [, plain] = from.PICTURES[0];

	for (const kind of kinds) {
		for (let seed = 1; seed <= Number(options.throws); seed++) {
			// Part of the way through its loop, where one that flows is.
			const settings = { ...from.randomPattern(seed, kind), flowShift: (seed * 0.37) % 1 };
			all.push([`throw ${seed} of ${kind}`, () => ({ ...plain, settings }), {}]);
		}
	}

	const drawn = new Map();

	for (const [name, pictureOf, pinned] of all) {
		if (options.only && !name.includes(options.only)) {
			continue;
		}

		const picture = pictureOf();
		const kind = picture.grid.enabled ? "grid" : picture.settings.kind;

		if (kinds.length === 0 || kinds.includes(kind)) {
			const { shapes } = from.docOfPicture(picture);
			drawn.set(name, {
				kind,
				fingerprint: from.fingerprintOf(picture),
				pinned: pinned[name],
				places: shapes.map(({ points }) =>
					Float64Array.from(points.flatMap(({ x, y, widthShare }) => [x, y, widthShare ?? 1])),
				),
			});
		}
	}

	return drawn;
};

/** In a few words, what's another between two drawings of one picture. */
const differenceOf = (before, after) => {
	const pointsIn = ({ places }) => places.reduce((sum, own) => sum + own.length / 3, 0);
	const [from, to] = [pointsIn(before), pointsIn(after)];

	if (before.places.length !== after.places.length) {
		return `${after.places.length} shapes, not ${before.places.length}`;
	}

	if (from !== to || before.places.some((own, i) => own.length !== after.places[i].length)) {
		return `${to} points, not ${from}`;
	}

	let moved = 0;
	let most = 0;
	before.places.forEach((own, i) => {
		own.forEach((value, k) => {
			const off = Math.abs(value - after.places[i][k]);
			moved += off > 0 ? 1 : 0;
			most = Math.max(most, off);
		});
	});

	return moved > 0 ? `${moved} numbers, by up to ${Number(most.toPrecision(2))}` : "no point of it";
};

try {
	const plain = await drawnNow();
	const other = [...plain].filter(
		([name, { fingerprint, pinned }]) => fingerprint !== pinned && !name.startsWith("throw "),
	);
	console.log(`${plain.size} pictures. Unmoved, ${other.length} aren't as they're pinned.`);

	for (const [name] of other) {
		console.log(`  - ${name}`);
	}

	/** By name, how often each changed and how the first time. */
	const changed = new Map();
	const times = Number(options.times);

	for (hash = 1; hash <= times; hash++) {
		for (const [name, now] of await drawnNow()) {
			const before = plain.get(name);

			if (now.fingerprint !== before.fingerprint) {
				const known = changed.get(name) ?? { times: 0, how: differenceOf(before, now) };
				changed.set(name, { ...known, times: known.times + 1 });
			}
		}

		console.error(`${hash} of ${times}: ${changed.size} so far`);
	}

	console.log(`\n${changed.size} change with a last digit, over ${times} hashes.`);

	for (const [name, one] of [...changed].sort((a, b) => b[1].times - a[1].times)) {
		console.log(`  - ${name} [${plain.get(name).kind}]: ${one.times} times, first ${one.how}`);
	}

	process.exitCode = changed.size > 0 ? 1 : 0;
} finally {
	await runner.close();
	await server.close();
}
