import { arcOf } from "#/doc/patterns/shared/pen";
import { clamp, degToRad, mod, seededRandom, TAU, type TVec } from "#/lib/math";

import { count, type IInstrument, middleIn, padded, reachIn, turned } from "../instrumentParts";

export const GLOBE: IInstrument = {
	title: "GLOBE",
	code: "GL",
	isRound: true,
	draw: ({ pen, box, time, seed, inks, detail, thin }) => {
		const random = seededRandom(seed);
		const at = middleIn(box);
		const radius = reachIn(box);
		const over = degToRad(-34 + random() * 68);
		const spin = random() * TAU + time * TAU;
		const place = (north: number, east: number) => {
			const [x, y, z] = turned(
				[Math.cos(north) * Math.sin(east), -Math.sin(north), Math.cos(north) * Math.cos(east)],
				spin,
				over,
			);

			return { at: [at[0] + x * radius, at[1] + y * radius] as TVec, z };
		};
		const round = (
			where: (share: number) => { at: TVec; z: number },
			color: string,
			width: number,
			far: string,
		) => {
			const spots = Array.from({ length: 73 }, (_, i) => where(i / 72));
			let run: TVec[] = [];
			let isNear = spots[0].z >= 0;
			const put = () => {
				if (run.length > 1) {
					pen.line(run, { color: isNear ? color : far, width: isNear ? width : thin });
				}
			};
			spots.forEach(({ at: spot, z }) => {
				run.push(spot);

				if (z >= 0 !== isNear) {
					put();
					isNear = z >= 0;
					run = [spot];
				}
			});
			put();
			pen.line([], { color, width });
			pen.line([], { color: far, width: thin });
		};
		const lines = count(6, 18, detail);

		for (let i = 0; i < lines; i++) {
			const east = (i / lines) * Math.PI;
			round((share) => place(share * TAU, east), inks.mid, thin, inks.faint);
		}

		for (let i = 1; i < lines / 2 + 1; i++) {
			const north = (i / (Math.floor(lines / 2) + 1) - 0.5) * Math.PI;
			round((share) => place(north, share * TAU), inks.mid, thin, inks.faint);
		}

		const [a, b] = Array.from({ length: 2 }, (_, i) => ({
			north: (random() - 0.5) * 1.6,
			east: random() * 1.4 + i * 1.5,
		}));
		const spotOf = ({ north, east }: { north: number; east: number }) => [
			Math.cos(north) * Math.sin(east),
			-Math.sin(north),
			Math.cos(north) * Math.cos(east),
		];
		const [p, q] = [spotOf(a), spotOf(b)];
		const apart = Math.acos(clamp(p[0] * q[0] + p[1] * q[1] + p[2] * q[2], -1, 1));
		const along = (share: number) => {
			const [k, l] = [Math.sin((1 - share) * apart), Math.sin(share * apart)];
			const lift = 1 + Math.sin(share * Math.PI) * 0.16;
			const [x, y, z] = turned(
				p.map((value, i) => ((value * k + q[i] * l) / Math.sin(apart)) * lift),
				spin,
				over,
			);

			return { at: [at[0] + x * radius, at[1] + y * radius] as TVec, z };
		};
		round(along, inks.accent, thin * 2.2, inks.tint);

		for (const share of [0, 1]) {
			const { at: spot, z } = along(share);
			pen.dots([{ at: spot, share: 1 }], {
				color: z >= 0 ? inks.accent : inks.tint,
				most: radius * 0.06,
			});
			pen.dots([], { color: z >= 0 ? inks.tint : inks.accent, most: radius * 0.06 });
		}

		pen.line(arcOf(at, [radius, radius]), { color: inks.ink, width: thin * 1.8, isClosed: true });

		return [
			{ label: "LINES", value: String(lines) },
			{ label: "WAY", value: `${padded(apart * (180 / Math.PI))}°` },
			{
				label: "TURNED",
				value: `${padded(Math.floor(mod((spin / TAU) * 360, 360)))}°`,
				isLive: true,
			},
		];
	},
};
