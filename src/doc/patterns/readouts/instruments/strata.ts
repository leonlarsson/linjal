import { seededRandom, TAU } from "#/lib/math";

import { count, fixed, type IInstrument, padded, spanOf, swaying } from "../instrumentParts";

export const STRATA: IInstrument = {
	title: "STRATA",
	code: "ST",
	isRound: false,
	draw: ({ pen, box, time, seed, inks, detail, accentShare, thin }) => {
		const random = seededRandom(seed);
		const layers = count(6, 26, detail);
		const land = swaying(random, 4, 1);
		const fine = swaying(random, 5, 2);
		const fault = 0.3 + random() * 0.4;
		const lean = 0.12 + random() * 0.16;
		const drop = (0.08 + random() * 0.1) * (1 + 0.5 * Math.sin(time * TAU));
		const seam = Math.floor(layers * (0.35 + random() * 0.35));
		const heightAt = (across: number, layer: number, isPast: boolean) => {
			const depth = layer / layers;

			return (
				box.y +
				box.height *
					(0.2 +
						depth * 0.8 +
						(land(across * 0.9 + depth * 0.25, time) * 0.11 +
							fine(across * 1.8 + depth, time) * 0.02) *
							(1 - depth * 0.7) +
						(isPast ? drop * (1 - depth * 0.3) : 0))
			);
		};
		// The fault leans, so a layer is cut where it comes to the line itself, on either side.
		const cutOf = (layer: number, isPast: boolean) => {
			let [low, high] = [fault - lean, fault + lean];

			for (let i = 0; i < 16; i++) {
				const across = (low + high) / 2;
				const down = (heightAt(across, layer, isPast) - box.y) / box.height;
				const isBeyond = across > fault + ((down - 0.1) / 0.9 - 0.5) * lean;
				[low, high] = isBeyond ? [low, across] : [across, high];
			}

			return low;
		};
		const sideOf = (layer: number, isPast: boolean) => {
			const cut = cutOf(layer, isPast);

			return spanOf(isPast ? cut : 0, isPast ? 1 : cut, 80, (across) => [
				box.x + box.width * across,
				heightAt(across, layer, isPast),
			]);
		};

		if (accentShare > 0) {
			const thick = Math.max(Math.round(layers * accentShare * 0.45), 1);
			pen.area(
				[false, true].map((isPast) => [
					...sideOf(seam, isPast),
					...sideOf(Math.min(seam + thick, layers), isPast).reverse(),
				]),
				inks.accent,
				"Seam",
			);
		}

		for (let layer = 0; layer <= layers; layer++) {
			for (const isPast of [false, true]) {
				pen.line(sideOf(layer, isPast), {
					color: layer % 4 === 0 ? inks.ink : inks.mid,
					width: thin * (layer === 0 ? 2.4 : 1),
				});
			}
		}

		pen.line(
			[
				[box.x + box.width * (fault - 0.5 * lean), box.y + box.height * 0.1],
				[box.x + box.width * (fault + 0.5 * lean), box.y + box.height],
			],
			{ color: inks.ink, width: thin, dash: 5 },
		);

		return [
			{ label: "LAYERS", value: String(layers) },
			{ label: "SEAM", value: `${padded((seam / layers) * 100, 2)}%` },
			{ label: "THROW", value: fixed(drop * 100, 1), isLive: true },
		];
	},
};
