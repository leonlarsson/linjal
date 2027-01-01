import { bendSteps } from "#/doc/gradients/gradientBends";
import { DAY, skyFor } from "#/doc/gradients/gradientDay";
import { isLit } from "#/doc/gradients/gradientGaze";
import {
	allInLoop,
	atOneSpeed,
	gradientBetween,
	playedSecondsOf,
	speedsOf,
	staysOf,
	swaysOf,
	zooms,
} from "#/doc/gradients/gradientLoop";
import { rampOf } from "#/doc/gradients/gradientRamp";
import { areSameRibbons, MOST_PLACES, ribbonPlaces } from "#/doc/gradients/gradientRibbons";
import type {
	TGradient,
	TGradientRibbon,
	TGradientShape,
	TSecondShape,
} from "#/doc/gradients/gradientSchema";
import { trailOf } from "#/doc/gradients/gradientTrails";
import { wovenOrder } from "#/doc/gradients/gradientWeave";
import { strokesOf } from "#/doc/gradients/gradientWords";
import { degToRad, type TVec } from "#/lib/math";

import { BEND } from "./bendShader";
import { besideOwn } from "./drawings";
import { finishOf, finishPartsOf } from "./finishShader";
import { LAMPS } from "./lampShader";
import { LATTICE_SIDE } from "./lattice";
import { MEET } from "./meetShader";
import { NEAR } from "./nearShader";
import { OVER_KINDS, overOf, oversOf } from "./over";
import { packedPatternMap } from "./patternMaps";
import { type IPlayedGradient, playPage } from "./playPage";
import { MEETING_PARTS, OVER_PAGE_PARTS, PLAY_PAGE_PARTS, RIBBON_PARTS } from "./playPageParts";
import { RIBBON_CLOTH, RIBBON_PIECES } from "./ribbonShader";
import { shaderOf } from "./shapes";
import { COVER } from "./shapes/common";
import { TRAIL, TRAILED } from "./trailShader";
import {
	finishUniformsOf,
	meetingUniformsOf,
	meltingOf,
	needsBlur,
	ribbonUniformsOf,
	shapeUniformsOf,
	type TUniforms,
} from "./uniforms";

/** How many moments of the way from one gradient to the next are written down. */
const MOMENTS = 9;

/** Colors as a page has them: three numbers each, as short as they can be. */
const writtenRamp = (one: Pick<TGradient, "colors" | "blend">) =>
	Array.from(rampOf(one))
		.filter((_, at) => at % 4 !== 3)
		.map((value) => shortOf(value, 1e4));

const shortOf = (value: number, parts: number) => Math.round(value * parts) / parts;

/** What the shaders are told on the way from one to the next, but for what stays as the first has it. */
const wayTo = (from: TGradient, to: TGradient) => {
	const moments = Array.from({ length: MOMENTS }, (_, i) => {
		const one = gradientBetween(from, to, i / (MOMENTS - 1));

		return { shape: shapeUniformsOf(one), finish: finishUniformsOf(one) };
	});
	const own = { shape: shapeUniformsOf(from), finish: finishUniformsOf(from) };
	const changing = (part: "shape" | "finish") => {
		const listOf = (told: TUniforms, name: string) => told[name].values.join();

		return Object.keys(own[part]).filter((name) =>
			moments.some((moment) => listOf(moment[part], name) !== listOf(own[part], name)),
		);
	};
	const names = { shape: changing("shape"), finish: changing("finish") };
	const toldBy = (told: TUniforms, kept: string[]) =>
		Object.fromEntries(
			kept.map((name) => [name, told[name].values.map((value) => shortOf(value, 1e4))]),
		);

	return moments.map(({ shape, finish }) => ({
		shape: toldBy(shape, names.shape),
		finish: toldBy(finish, names.finish),
	}));
};

const playedRibbons = (ribbons: TGradientRibbon[], next: TGradientRibbon[]) => {
	const ways = strokesOf(ribbons);
	const { lengths } = ribbonPlaces(ways, MOST_PLACES, wovenOrder);

	return {
		ways: ways.map((way) => ({
			...way,
			path: way.path.map(([x, y]): TVec => [shortOf(x, 1e4), shortOf(y, 1e4)]),
			width: shortOf(way.width, 1e4),
		})),
		looks: ribbonUniformsOf(ribbons, lengths, 1),
		areSameNext: areSameRibbons(ribbons, next),
	};
};

const playedSecond = (gradient: TGradient, second: TSecondShape, shapes: TGradientShape[]) => {
	const { seed, known, spots, spotWays, spotCount } = shapeUniformsOf(besideOwn(gradient, second));
	const way = degToRad(second.turn);

	return {
		shape: shapes.indexOf(second.shape),
		seed: second.seed,
		size: second.size,
		heading: [Math.cos(way), Math.sin(way)] satisfies TVec,
		own: { seed, known, spots, spotWays, spotCount, ...meltingOf(second) },
		meets: meetingUniformsOf(second),
	};
};

/** How wide a picture a pattern on a web page is drawn finely enough for, in pixels. */
const MAP_ALONG = 960;

/** How far a visitor's cursor stirs a gradient on a web page, in the picture's own units. */
const VISITOR_REACH = 0.36;

export interface IWebOptions {
	/** When the cursor of whoever looks at it stirs it: as it goes over, or only while it's pressed. */
	stirs: "over" | "pressed" | null;
	/** What scrolling over it makes larger or smaller: all of it, or how far the cursor stirs. */
	scrolls: "picture" | "stir" | null;
}

/** A gradient as a canvas and a script that plays it there, to paste into any page. */
export const gradientCode = async (gradient: TGradient, { stirs, scrolls }: IWebOptions) => {
	const all = atOneSpeed(allInLoop(gradient));
	const shapes = [
		...new Set(
			all.flatMap(({ shape, moreShapes }) => [shape, ...moreShapes.map((one) => one.shape)]),
		),
	];
	const parts = finishPartsOf(gradient);
	const hasSecond = all.some(({ moreShapes }) => moreShapes.length > 0);
	const hasRibbons = all.some(({ ribbons }) => ribbons.length > 0);
	const overs = OVER_KINDS.filter((kind) => all.some((one) => oversOf(one).includes(kind)));
	const maps = await Promise.all(all.map((one) => packedPatternMap(one, MAP_ALONG)));
	const played: IPlayedGradient = {
		day: gradient.followsDay
			? DAY.map(({ hour }) => ({
					hour,
					ramp: writtenRamp({ colors: skyFor(gradient, hour), blend: gradient.blend }),
				}))
			: null,
		isVivid: all.some(({ vividness }) => vividness > 0),
		cover: COVER,
		bend: BEND,
		rewind: gradient.rewind,
		zoom: zooms(gradient) ? gradient.zoom : 0,
		stirReach: stirs ? VISITOR_REACH : 0,
		needsPress: stirs === "pressed",
		scrolls: scrolls === "stir" && !stirs ? null : scrolls,
		shapes: shapes.map(shaderOf),
		finish: finishOf(parts),
		side: LATTICE_SIDE,
		loopSeconds: playedSecondsOf(gradient),
		sways: swaysOf(gradient),
		speeds: speedsOf(gradient),
		stays: staysOf(gradient),
		blurs: all.some(needsBlur),
		near: parts.hasDepth ? NEAR : null,
		lamps: all.some(isLit) ? LAMPS : null,
		trails: all.some((one) => trailOf(one) > 0) ? [TRAIL, TRAILED] : null,
		meet: hasSecond ? MEET : null,
		ribbons: hasRibbons ? [RIBBON_PIECES, RIBBON_CLOTH] : null,
		overs: overs.map((kind) => {
			const { whole, small = null } = overOf(kind);

			return { kind, whole, small };
		}),
		all: all.map((one, i) => ({
			shape: shapes.indexOf(one.shape),
			seed: one.seed,
			map: maps[i],
			ramp: writtenRamp(one),
			steps: Array.from(bendSteps(one.bends), (value) => shortOf(value, 1e5)),
			shapeUniforms: shapeUniformsOf(one),
			finishUniforms: finishUniformsOf(one),
			ribbons:
				one.ribbons.length > 0
					? playedRibbons(one.ribbons, all[(i + 1) % all.length].ribbons)
					: null,
			second: one.moreShapes[0] ? playedSecond(one, one.moreShapes[0], shapes) : null,
			way: all.length > 1 ? wayTo(one, all[(i + 1) % all.length]) : [],
		})),
	};

	const written = (some: Record<string, (...args: never[]) => unknown>) =>
		Object.entries(some)
			.map(([name, part]) => `${name}: ${part.toString()}`)
			.join(",\n");
	const partsWritten = [
		written(PLAY_PAGE_PARTS),
		...(hasSecond ? [`meetings: { ${written(MEETING_PARTS)} }`] : []),
		...(hasRibbons ? [`ribbons: { ${written(RIBBON_PARTS)} }`] : []),
		...(overs.length > 0 ? [`overs: { ${written(OVER_PAGE_PARTS)} }`] : []),
	];

	return `<canvas style="display: block; width: 100%; height: 100%"></canvas>
<script>
(() => {
const gradient = ${JSON.stringify(played).replace(/</g, "\\u003c")};
const parts = { ${partsWritten.join(",\n")} };
const play = ${playPage.toString()};
const canvas = document.currentScript.previousElementSibling;
const start = () => play(canvas, gradient, parts, start);
start();
})();
</script>`;
};

/** A gradient as a web page of its own that plays it, with all it takes in the one file. */
export const gradientWebPage = async (gradient: TGradient, name: string, options: IWebOptions) => {
	const page = `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${name.replace(/[<>&]/g, "")}</title>
<style>
	html, body { height: 100%; margin: 0; background: ${gradient.colors[0].color.slice(0, 7)}; }
</style>
${await gradientCode(gradient, options)}
</html>
`;

	return new Blob([page], { type: "text/html" });
};
