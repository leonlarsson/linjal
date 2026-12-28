import { arcOf } from "#/doc/patterns/shared/pen";
import { clamp, seededRandom, type TVec } from "#/lib/math";

import { count, fixed, type IInstrument, spanOf, swaying } from "../instrumentParts";

export const TRACE: IInstrument = {
	title: "WAVE TRACE",
	code: "WT",
	isRound: false,
	draw: ({ pen, box, time, seed, inks, detail, thin, type, hasWords }) => {
		const random = seededRandom(seed);
		const channels = count(2, 8, detail);
		const waves = Array.from({ length: channels }, () => swaying(random, 4, 3));
		const middle = box.y + box.height / 2;

		for (let i = 0; i <= 8; i++) {
			const x = box.x + (box.width * i) / 8;
			pen.line(
				[
					[x, box.y],
					[x, box.y + box.height],
				],
				{ color: inks.faint, width: thin, dash: 3 },
			);
		}

		pen.line(
			[
				[box.x, middle],
				[box.x + box.width, middle],
			],
			{ color: inks.mid, width: thin },
		);
		const window = (share: number) => Math.sin(share * Math.PI) ** 0.7;
		const pieces = 170;

		for (const wave of waves) {
			pen.line(
				spanOf(0, 1, pieces, (share) => [
					box.x + box.width * share,
					middle - wave(share * 1.6, time) * window(share) * box.height * 0.17,
				]),
				{ color: inks.mid, width: thin },
			);
		}

		const sum = (share: number) =>
			(waves.reduce((all, wave) => all + wave(share * 1.6, time), 0) / Math.sqrt(channels)) *
			window(share) *
			0.42;
		let peak = 0;
		const main = spanOf(0, 1, pieces, (share) => {
			if (sum(share) > sum(peak)) {
				peak = share;
			}

			return [
				box.x + box.width * share,
				middle - clamp(sum(share), -0.92, 0.92) * box.height * 0.5,
			];
		});
		pen.line(main, { color: inks.accent, width: thin * 2, glows: true });
		const at: TVec = [
			box.x + box.width * peak,
			middle - clamp(sum(peak), -0.92, 0.92) * box.height * 0.5,
		];
		pen.line([at, [at[0], box.y + box.height]], { color: inks.accent, width: thin, dash: 4 });
		pen.area([arcOf(at, [thin * 4, thin * 4])], inks.accent, "Peak");
		pen.area([arcOf(at, [thin * 2, thin * 2])], inks.ground, "Peak's middle");

		if (hasWords) {
			const isLate = peak > 0.75;
			pen.text(`PEAK ${fixed(sum(peak))}`, [at[0] + type * (isLate ? -1 : 1), at[1] - type * 0.3], {
				color: inks.accent,
				size: type,
				align: isLate ? "right" : "left",
				isLive: true,
			});
		}

		return [
			{ label: "CHANNELS", value: String(channels) },
			{ label: "PEAK AT", value: fixed(peak), isLive: true },
			{ label: "PEAK", value: fixed(sum(peak)), isLive: true },
		];
	},
};
