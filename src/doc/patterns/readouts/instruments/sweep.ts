import { arcOf } from "#/doc/patterns/shared/pen";
import { clamp, lerp, mod, seededRandom, TAU, type TVec } from "#/lib/math";

import { count, type IInstrument, middleIn, padded, reachIn, ticksRound } from "../instrumentParts";

export const SWEEP: IInstrument = {
	title: "SWEEP",
	code: "SW",
	isRound: true,
	draw: (sheet) => {
		const { pen, box, time, seed, inks, detail, accentShare, thin, type, hasWords } = sheet;
		const random = seededRandom(seed);
		const at = middleIn(box);
		const radius = reachIn(box) - (hasWords ? type * 1.5 : 0);
		const from = random() * TAU;
		const angle = from + time * TAU;
		const wide = lerp(0.12, 2.6, accentShare);
		pen.area([[at, ...arcOf(at, [radius, radius], angle - wide, angle, 40)]], inks.tint, "Sector");
		const rings = count(2, 7, detail);

		for (let i = 1; i <= rings; i++) {
			const far = (radius * i) / rings;
			pen.line(arcOf(at, [far, far]), {
				color: i === rings ? inks.ink : inks.mid,
				width: thin,
				isClosed: true,
			});
		}

		ticksRound(sheet, at, radius, 72, 18, radius * 0.07);

		for (const [dx, dy] of [
			[1, 0],
			[0, 1],
		]) {
			pen.line(
				[
					[at[0] - dx * radius, at[1] - dy * radius],
					[at[0] + dx * radius, at[1] + dy * radius],
				],
				{ color: inks.faint, width: thin },
			);
		}

		const echoes = Array.from({ length: count(5, 22, detail) }, () => ({
			angle: random() * TAU,
			far: Math.sqrt(0.03 + random() * 0.85),
			size: random(),
		}));
		// Lit and not, large and small: each is there from the start, whether or not one is.
		const echoLook = (isSeen: boolean, isLarge: boolean) => ({
			color: isSeen ? inks.accent : inks.ink,
			most: radius * (isLarge ? 0.07 : 0.035),
			steps: 5,
		});

		for (const [isSeen, isLarge] of [
			[false, false],
			[false, true],
			[true, false],
			[true, true],
		]) {
			pen.dots([], echoLook(isSeen, isLarge));
		}

		let seen = 0;

		for (const echo of echoes) {
			const since = mod(angle - echo.angle, TAU) / TAU;
			seen += since < wide / TAU ? 1 : 0;
			const spot: TVec = [
				at[0] + Math.cos(echo.angle) * echo.far * radius,
				at[1] + Math.sin(echo.angle) * echo.far * radius,
			];
			pen.dots(
				[{ at: spot, share: lerp(1, 0.25, clamp(since * 1.6, 0, 1)) }],
				echoLook(since < wide / TAU, echo.size > 0.6),
			);
		}

		pen.line([at, [at[0] + Math.cos(angle) * radius, at[1] + Math.sin(angle) * radius]], {
			color: inks.accent,
			width: thin * 2,
			glows: true,
		});

		if (hasWords) {
			for (const [words, x, y] of [
				["000", 0, -1],
				["090", 1, 0],
				["180", 0, 1],
				["270", -1, 0],
			] as const) {
				pen.text(words, [at[0] + x * (radius + type * 0.5), at[1] + y * (radius + type * 0.95)], {
					color: inks.mid,
					size: type * 0.85,
					align: x === 0 ? "center" : x > 0 ? "left" : "right",
				});
			}
		}

		return [
			{ label: "ECHOES", value: String(echoes.length) },
			{ label: "IN SECTOR", value: padded(seen, 2), isLive: true },
			{
				label: "BEARING",
				value: `${padded(Math.floor(mod((angle / TAU) * 360 + 90, 360)))}°`,
				isLive: true,
			},
		];
	},
};
