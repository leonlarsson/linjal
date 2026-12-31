import { hasDepth, isLit } from "#/doc/gradients/gradientGaze";
import { allInLoop } from "#/doc/gradients/gradientLoop";
import type { TGradient, TGradientShape } from "#/doc/gradients/gradientSchema";
import { trailOf } from "#/doc/gradients/gradientTrails";

import { BEND } from "./bendShader";
import { finishOf, finishPartsOf } from "./finishShader";
import { LAMPS } from "./lampShader";
import { MEET } from "./meetShader";
import { NEAR } from "./nearShader";
import { OVER_KINDS, overOf, oversOf, type TOver } from "./over";
import { RIBBON_CLOTH, RIBBON_PIECES } from "./ribbonShader";
import { shaderOf } from "./shapes";
import { COVER } from "./shapes/common";
import { TRAIL, TRAILED } from "./trailShader";

type TGl = WebGL2RenderingContext;

interface IProgram {
	program: WebGLProgram;
	/** Null until it's been compiled, which goes on beside everything else. */
	places: Map<string, WebGLUniformLocation> | null;
	shaders: WebGLShader[];
	/** Whether its shaders were put together, or are still to be. */
	isLinked: boolean;
}

/** One that can be drawn with, and where it's told each thing. */
export interface IReadyProgram {
	program: WebGLProgram;
	places: Map<string, WebGLUniformLocation>;
}

/** A finish by what it has in it (`finishPartsOf()`). */
type TFinish = `finish${"" | "+pattern"}${"" | "+depth"}`;

/** Whatever has a shader of its own: each shape, what bends it, and what finishes it. */
export type TPart =
	| TGradientShape
	| "bend"
	| "near"
	| "ribbons"
	| "lamps"
	| "trail"
	| "trailed"
	| "meet"
	| `over+${TOver}`
	| `small+${TOver}`
	| TFinish;

const isFinish = (part: TPart): part is TFinish => part.startsWith("finish");

/** The least of a finish that all of a gradient's loop can do with. */
export const finishFor = (gradient: TGradient): TFinish => {
	const { hasPattern, hasDepth } = finishPartsOf(gradient);

	return `finish${hasPattern ? "+pattern" : ""}${hasDepth ? "+depth" : ""}`;
};

/** What draws an effect that has a go of its own. */
const overPartsOf = (over: TOver): TPart[] => [
	`over+${over}`,
	...(overOf(over).small ? ([`small+${over}`] as const) : []),
];

/** Everything that's drawn with as a gradient's loop goes round. */
export const partsFor = (gradient: TGradient): TPart[] => {
	const all = allInLoop(gradient);
	const parts: [part: TPart, isNeeded: (one: TGradient) => boolean][] = [
		["bend", ({ bends }) => bends.length > 0],
		["ribbons", ({ ribbons }) => ribbons.length > 0],
		["near", hasDepth],
		["lamps", isLit],
		["trail", (one) => trailOf(one) > 0],
		["trailed", (one) => trailOf(one) > 0],
		["meet", ({ moreShapes }) => moreShapes.length > 0],
		...OVER_KINDS.flatMap((over) =>
			overPartsOf(over).map((part): (typeof parts)[number] => [
				part,
				(one) => oversOf(one).includes(over),
			]),
		),
	];

	return [
		finishFor(gradient),
		...new Set(
			all.flatMap(({ shape, moreShapes }) => [shape, ...moreShapes.map((one) => one.shape)]),
		),
		...parts.flatMap(([part, isNeeded]) => (all.some(isNeeded) ? [part] : [])),
	];
};

const sourceOf = (part: TPart) => {
	if (isFinish(part)) {
		return finishOf({ hasPattern: part.includes("+pattern"), hasDepth: part.includes("+depth") });
	}

	const [size, over] = part.split("+") as ["over" | "small", TOver];

	if (size === "over" || size === "small") {
		return overOf(over)[size === "over" ? "whole" : "small"] ?? "";
	}

	const own = {
		bend: BEND,
		near: NEAR,
		ribbons: RIBBON_CLOTH,
		lamps: LAMPS,
		trail: TRAIL,
		trailed: TRAILED,
		meet: MEET,
	};

	return part in own ? own[part as keyof typeof own] : shaderOf(part as TGradientShape);
};

const startProgram = (gl: TGl, source: string, corners: string): IProgram => {
	const program = gl.createProgram();
	const shaders = (
		[
			[gl.VERTEX_SHADER, corners],
			[gl.FRAGMENT_SHADER, source],
		] as const
	).map(([kind, text]) => {
		const shader = gl.createShader(kind);

		if (!shader) {
			throw new Error("no shader");
		}

		gl.shaderSource(shader, text);
		gl.compileShader(shader);
		gl.attachShader(program, shader);

		return shader;
	});

	return { program, places: null, shaders, isLinked: false };
};

const finishProgram = (gl: TGl, made: IProgram) => {
	if (!gl.getProgramParameter(made.program, gl.LINK_STATUS)) {
		if (gl.isContextLost()) {
			return null;
		}

		const why = made.shaders.map((shader) => gl.getShaderInfoLog(shader)).join("\n");
		throw new Error(`a gradient's shader: ${why || gl.getProgramInfoLog(made.program)}`);
	}

	const places = new Map<string, WebGLUniformLocation>();
	const count = gl.getProgramParameter(made.program, gl.ACTIVE_UNIFORMS) as number;

	for (let i = 0; i < count; i++) {
		const name = gl.getActiveUniform(made.program, i)?.name;
		const place = name && gl.getUniformLocation(made.program, name);

		if (place) {
			places.set(name.replace("[0]", ""), place);
		}
	}

	made.places = places;

	for (const shader of made.shaders) {
		gl.deleteShader(shader);
	}

	made.shaders = [];

	return places;
};

/** The programs a card holds, each made when it's first asked for. */
export const createPrograms = (gl: TGl) => {
	const parallel = gl.getExtension("KHR_parallel_shader_compile");
	const programs = new Map<TPart, IProgram>();

	/**
	 * One of them, or null while it's still being made and nothing waits for it.
	 * Bit by bit, each call does one thing for it: a card may be held by each for some frames.
	 */
	return (part: TPart, waits: boolean, isBitByBit = false): IReadyProgram | null => {
		let made = programs.get(part);

		if (!made) {
			made = startProgram(gl, sourceOf(part), part === "ribbons" ? RIBBON_PIECES : COVER);
			programs.set(part, made);

			if (isBitByBit) {
				return null;
			}
		}

		if (!made.isLinked) {
			const isCompiled = (shader: WebGLShader) =>
				!parallel || gl.getShaderParameter(shader, parallel.COMPLETION_STATUS_KHR);

			if (isBitByBit && !made.shaders.every(isCompiled)) {
				return null;
			}

			gl.linkProgram(made.program);
			made.isLinked = true;

			if (isBitByBit) {
				return null;
			}
		}

		if (!made.places) {
			const isDone =
				!parallel || gl.getProgramParameter(made.program, parallel.COMPLETION_STATUS_KHR);

			if ((!isDone && !waits) || !finishProgram(gl, made)) {
				return null;
			}
		}

		return { program: made.program, places: made.places ?? new Map() };
	};
};
