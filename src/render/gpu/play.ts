import type { TBlend } from "#/doc/schema";
import { multiply, scaleOf, type TMatrix } from "#/lib/math";

import {
	type IClipRun,
	type IGpuFrame,
	MOST_STOPS,
	RAMP_SIZE,
	type TBox,
	type TColor,
	type TGpuPaint,
	type TStep,
	viewOf,
} from "./encode";
import { newMarkSheet, type TDrawMark } from "./markSheet";
import { BLUR, BOXES, FINE_LINES, MARKS, OVERLAY, PICTURES, PLACES, ROWS, SHAPES } from "./shaders";

/**
 * Draws an encoded frame (`encode.ts`) on the graphics card.
 *
 * An outline is filled by counting: its loops go to the stencil as triangles that needn't fit it
 * (each place turned over once for each that covers it), and a box over it is then painted where
 * the count is odd. What it's cut to is counted the same way, in the stencil's upper bits. The
 * picture has several places to a pixel, so edges come out smooth, and surfaces that share one
 * show nothing between them. Marks are stamped from a sheet, and need none of that.
 */

/** The stencil's bits that count an outline's own turns, and those that say what's cut out. */
const COUNTS = 0x0f;
const CUTS = [0x10, 0x20, 0x40, 0x80];

interface IPicture {
	texture: WebGLTexture;
	frame: WebGLFramebuffer;
	width: number;
	height: number;
}

/** What's drawn on: a picture with several places to a pixel, and one to a pixel to read it from. */
interface ISheet extends IPicture {
	/** Null where it's drawn on straight away. */
	fine: WebGLFramebuffer | null;
	parts: WebGLRenderbuffer[];
	/** What's cut out of it at the moment, one to each of `CUTS`. */
	cuts: IClipRun[];
}

type TProgram = {
	program: WebGLProgram;
	at: (name: string) => WebGLUniformLocation | null;
};

/** How a grain's tile is had: the canvas draws it for the card too. */
export type TGrainTile = (
	paint: Extract<TGpuPaint, { kind: "grain" }>["paint"],
) => HTMLCanvasElement;

const programOf = (
	gl: WebGL2RenderingContext,
	[vertex, fragment]: readonly [string, string],
): TProgram => {
	const program = gl.createProgram();
	for (const [kind, source] of [
		[gl.VERTEX_SHADER, vertex],
		[gl.FRAGMENT_SHADER, fragment],
	] as const) {
		const shader = gl.createShader(kind);
		if (!shader) {
			throw new Error("No shader");
		}
		gl.shaderSource(shader, source);
		gl.compileShader(shader);
		gl.attachShader(program, shader);
	}
	gl.linkProgram(program);
	if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
		const logs = gl.getAttachedShaders(program)?.map((shader) => gl.getShaderInfoLog(shader));
		throw new Error(`Shader: ${gl.getProgramInfoLog(program)} ${logs?.join(" ")}`);
	}
	const known = new Map<string, WebGLUniformLocation | null>();
	return {
		program,
		at: (name) => {
			let place = known.get(name);
			if (place === undefined) {
				place = gl.getUniformLocation(program, name);
				known.set(name, place);
			}
			return place;
		},
	};
};

export interface IPlayer {
	canvas: HTMLCanvasElement;
	/** Draws a frame `width` by `height`; false when it couldn't, so the canvas has to. */
	draw: (frame: IGpuFrame, view: TMatrix, width: number, height: number) => boolean;
	isLost: () => boolean;
}

/** Names of cards that are none: the processor does all the work, slower than the canvas would. */
const NO_CARD = /swiftshader|llvmpipe|softpipe|basic render|software/i;

/** What the browser says draws for it. */
export const cardNameOf = (gl: WebGL2RenderingContext) => {
	const info = gl.getExtension("WEBGL_debug_renderer_info");
	return String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
};

/** The largest a glow's spread is on what it's blurred on: a wider one is blurred on a smaller picture. */
const MOST_SPREAD = 4;

/** The part of the picture a box covers, as shares of it from its lower left corner, or null for none. */
const partOf = (
	[minX, minY, maxX, maxY]: TBox,
	view: TMatrix,
	width: number,
	height: number,
	margin: number,
): [number, number, number, number] | null => {
	const [a, b, c, d, e, f] = view;
	const xs = [a * minX + c * minY, a * maxX + c * minY, a * minX + c * maxY, a * maxX + c * maxY];
	const ys = [b * minX + d * minY, b * maxX + d * minY, b * minX + d * maxY, b * maxX + d * maxY];
	// On whole pixels of the smallest picture it's blurred on.
	const down = (at: number, most: number) =>
		Math.max(Math.min(Math.floor((at - margin) / 16) * 16, most), 0);
	const up = (at: number, most: number) =>
		Math.max(Math.min(Math.ceil((at + margin) / 16) * 16, most), 0);
	const left = down(Math.min(...xs) + e, width);
	const right = up(Math.max(...xs) + e, width);
	const top = down(Math.min(...ys) + f, height);
	const bottom = up(Math.max(...ys) + f, height);
	return right > left && bottom > top
		? [left / width, 1 - bottom / height, right / width, 1 - top / height]
		: null;
};

const isSolidAll = (paint: TGpuPaint) =>
	paint.kind !== "grain" && (paint.kind === "solid" ? paint.color[3] >= 1 : paint.isOpaque);

interface IPlayerParts {
	canvas: HTMLCanvasElement;
	/** For the sheet marks are drawn on. */
	spare: HTMLCanvasElement;
	drawMark: TDrawMark;
	grainTile: TGrainTile;
	/** Also where there's no graphics card and the processor does its work: for tests. */
	allowsSlow: boolean;
}

export const newPlayer = ({
	canvas,
	spare,
	drawMark,
	grainTile,
	allowsSlow,
}: IPlayerParts): IPlayer | null => {
	const context = canvas.getContext("webgl2", {
		alpha: true,
		antialias: false,
		depth: false,
		stencil: false,
		powerPreference: "high-performance",
		failIfMajorPerformanceCaveat: !allowsSlow,
	});
	if (!context || (!allowsSlow && NO_CARD.test(cardNameOf(context)))) {
		return null;
	}
	const gl = context;
	const places = programOf(gl, PLACES);
	const boxes = programOf(gl, BOXES);
	const rows = programOf(gl, ROWS);
	const marks = programOf(gl, MARKS);
	const shapes = programOf(gl, SHAPES);
	const pictures = programOf(gl, PICTURES);
	const blurs = programOf(gl, BLUR);
	const fineLines = programOf(gl, FINE_LINES);
	const overlays = programOf(gl, OVERLAY);
	const samples = Math.min(gl.getParameter(gl.MAX_SAMPLES) as number, 8);
	const sheet = newMarkSheet(spare, drawMark);
	const buffer = gl.createBuffer();
	gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
	gl.enableVertexAttribArray(0);
	gl.enable(gl.BLEND);
	gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);

	const textureOf = (filter: number, wrap: number) => {
		const texture = gl.createTexture();
		gl.bindTexture(gl.TEXTURE_2D, texture);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
		return texture;
	};
	const sheetTexture = textureOf(gl.LINEAR, gl.CLAMP_TO_EDGE);
	gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, sheet.size, sheet.size);

	const rampTexture = textureOf(gl.LINEAR, gl.CLAMP_TO_EDGE);
	let rampRows = 0;

	/** Takes a frame's gradients to the card, where they stay for all of it. */
	const takeRamps = (ramps: Uint8Array) => {
		const rows = ramps.length / RAMP_SIZE / 4;
		gl.activeTexture(gl.TEXTURE2);
		gl.bindTexture(gl.TEXTURE_2D, rampTexture);
		gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
		if (rows > rampRows) {
			rampRows = 2 ** Math.ceil(Math.log2(rows));
			gl.texImage2D(
				gl.TEXTURE_2D,
				0,
				gl.RGBA8,
				RAMP_SIZE,
				rampRows,
				0,
				gl.RGBA,
				gl.UNSIGNED_BYTE,
				null,
			);
		}
		if (rows > 0) {
			gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, RAMP_SIZE, rows, gl.RGBA, gl.UNSIGNED_BYTE, ramps);
		}
		gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
		gl.activeTexture(gl.TEXTURE0);
	};

	let [width, height] = [0, 0];
	let view: TMatrix = [1, 0, 0, 1, 0, 0];
	let clipView: TMatrix = view;
	/** What a group is drawn on by itself, by how deep it is, and whether it needs smoothing. */
	const sheets = new Map<string, ISheet>();
	/** Pictures half the size of the last, two of each, to blur on. */
	let halves: [IPicture, IPicture][] = [];
	let used: TProgram | null = null;
	/** The programs that know the view of this frame. */
	const viewed = new Set<TProgram>();
	const grains = new Map<string, { texture: WebGLTexture; width: number; height: number }>();

	const pictureOf = (w: number, h: number): IPicture => {
		const texture = textureOf(gl.LINEAR, gl.CLAMP_TO_EDGE);
		gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, w, h);
		const frame = gl.createFramebuffer();
		gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
		gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
		return { texture, frame, width: w, height: h };
	};

	const letGo = ({ texture, frame }: IPicture) => {
		gl.deleteTexture(texture);
		gl.deleteFramebuffer(frame);
	};

	const sheetAt = (depth: number, isSoft: boolean): ISheet => {
		const key = `${depth} ${isSoft}`;
		let own = sheets.get(key);
		if (!own) {
			own = { ...pictureOf(width, height), fine: null, parts: [], cuts: [] };
			if (!isSoft) {
				const fine = gl.createFramebuffer();
				gl.bindFramebuffer(gl.FRAMEBUFFER, fine);
				own.fine = fine;
				for (const [format, place] of [
					[gl.RGBA8, gl.COLOR_ATTACHMENT0],
					[gl.DEPTH24_STENCIL8, gl.DEPTH_STENCIL_ATTACHMENT],
				] as const) {
					const part = gl.createRenderbuffer();
					gl.bindRenderbuffer(gl.RENDERBUFFER, part);
					gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, format, width, height);
					gl.framebufferRenderbuffer(gl.FRAMEBUFFER, place, gl.RENDERBUFFER, part);
					own.parts.push(part);
				}
			}
			sheets.set(key, own);
		}
		return own;
	};

	const resize = (w: number, h: number) => {
		if (w === width && h === height) {
			return;
		}
		[width, height] = [w, h];
		canvas.width = w;
		canvas.height = h;
		for (const own of sheets.values()) {
			letGo(own);
			gl.deleteFramebuffer(own.fine);
			for (const part of own.parts) {
				gl.deleteRenderbuffer(part);
			}
		}
		sheets.clear();
		for (const picture of halves.flat()) {
			letGo(picture);
		}
		halves = [];
	};

	const use = (program: TProgram) => {
		if (used !== program) {
			gl.useProgram(program.program);
			used = program;
		}
		if (!viewed.has(program)) {
			viewed.add(program);
			const [a, b, c, d, e, f] = clipView;
			gl.uniform3fv(program.at("uView[0]"), [a, c, e, b, d, f]);
			gl.uniform3fv(program.at("uPixels[0]"), [
				view[0],
				view[2],
				view[4],
				view[1],
				view[3],
				view[5],
			]);
			gl.uniform2f(program.at("uSize"), width, height);
			gl.uniform1i(program.at("uTile"), 1);
			gl.uniform1i(program.at("uRamps"), 2);
		}
		return program.at;
	};

	const blendAs = (blend: TBlend) => {
		if (blend === "add") {
			gl.blendFunc(gl.ONE, gl.ONE);
		} else if (blend === "screen") {
			gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_COLOR);
		} else if (blend === "multiply") {
			gl.blendFuncSeparate(gl.DST_COLOR, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
		} else {
			gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
		}
	};

	const offsets = new Float32Array(MOST_STOPS);
	const colors = new Float32Array(MOST_STOPS * 4);

	const paintWith = (at: TProgram["at"], paint: TGpuPaint, opacity: number) => {
		gl.uniform1f(at("uOpacity"), opacity);
		if (paint.kind === "solid") {
			gl.uniform1i(at("uKind"), 0);
			gl.uniform4fv(at("uColors[0]"), paint.color);
			return;
		}
		const [a, b, c, d, e, f] = paint.inverse;
		gl.uniform3fv(at("uInverse[0]"), [a, c, e, b, d, f]);
		if (paint.kind === "grain") {
			const look = paint.paint;
			const key = [look.color, look.backgroundColor, look.strength, look.seed].join();
			let tile = grains.get(key);
			gl.activeTexture(gl.TEXTURE1);
			if (!tile) {
				const drawn = grainTile(look);
				tile = {
					texture: textureOf(gl.LINEAR, gl.REPEAT),
					width: drawn.width,
					height: drawn.height,
				};
				gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, drawn);
				grains.set(key, tile);
				const [oldest] = grains;
				if (grains.size > 32) {
					gl.deleteTexture(oldest[1].texture);
					grains.delete(oldest[0]);
				}
			}
			gl.bindTexture(gl.TEXTURE_2D, tile.texture);
			gl.activeTexture(gl.TEXTURE0);
			gl.uniform1i(at("uKind"), 4);
			gl.uniform2f(at("uTileSize"), tile.width * look.size, tile.height * look.size);
			return;
		}
		gl.uniform1i(at("uKind"), paint.kind === "linear" ? 1 : paint.kind === "radial" ? 2 : 3);
		gl.uniform4fv(at("uAt"), paint.at);
		gl.uniform1f(at("uRamp"), paint.ramp === null ? -1 : (paint.ramp + 0.5) / rampRows);
		if (paint.ramp !== null) {
			return;
		}
		const count = paint.offsets.length;
		gl.uniform1i(at("uStops"), count);
		for (let i = 0; i < count; i++) {
			offsets[i] = paint.offsets[i];
			colors.set(paint.colors[i], i * 4);
		}
		gl.uniform1fv(at("uOffsets[0]"), offsets, 0, count);
		gl.uniform4fv(at("uColors[0]"), colors, 0, count * 4);
	};

	const readPlaces = (size: number, from: number, isEach: boolean) => {
		gl.vertexAttribPointer(0, size, gl.FLOAT, false, 0, from * size * 4);
		gl.vertexAttribDivisor(0, isEach ? 1 : 0);
	};

	const drawBox = (at: TProgram["at"], box: TBox, margin = 0) => {
		gl.uniform4f(at("uBox"), box[0] - margin, box[1] - margin, box[2] + margin, box[3] + margin);
		gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
	};

	/** The bits set where everything that's cut out lets it show. */
	const cutBits = (on: ISheet) => CUTS.slice(0, on.cuts.length).reduce((all, bit) => all | bit, 0);

	const showWithin = (on: ISheet) => {
		const bits = cutBits(on);
		if (bits === 0) {
			gl.disable(gl.STENCIL_TEST);
			return;
		}
		gl.enable(gl.STENCIL_TEST);
		gl.stencilMask(0);
		gl.stencilFunc(gl.EQUAL, bits, bits);
		gl.stencilOp(gl.KEEP, gl.KEEP, gl.KEEP);
	};

	/** Paints a box where the stencil has counted something, and wipes the count. */
	const paintCounted = (
		on: ISheet,
		{ box, paint, opacity, blend }: Extract<TStep, { does: "fill" | "mesh" }>,
		isNonzero: boolean,
	) => {
		const bits = cutBits(on);
		gl.colorMask(true, true, true, true);
		gl.stencilMask(COUNTS);
		gl.stencilOp(gl.ZERO, gl.ZERO, gl.ZERO);
		if (isNonzero) {
			gl.stencilFunc(gl.NOTEQUAL, 0, COUNTS);
		} else {
			gl.stencilFunc(gl.EQUAL, bits | 1, bits | 1);
		}
		const at = use(boxes);
		paintWith(at, paint, opacity);
		blendAs(blend);
		// Every place that was counted is wiped, whatever rounding did at the box's edge.
		drawBox(at, box, 1);
	};

	const cutTo = (on: ISheet, clips: IClipRun[]) => {
		let same = 0;
		while (same < clips.length && on.cuts[same]?.id === clips[same].id) {
			same += 1;
		}
		gl.enable(gl.STENCIL_TEST);
		gl.colorMask(false, false, false, false);
		for (let i = same; i < on.cuts.length; i++) {
			const part = partOf(on.cuts[i].box, view, width, height, 2);
			gl.stencilMask(CUTS[i]);
			if (part) {
				gl.enable(gl.SCISSOR_TEST);
				gl.scissor(
					Math.floor(part[0] * width),
					Math.floor(part[1] * height),
					Math.ceil((part[2] - part[0]) * width) + 1,
					Math.ceil((part[3] - part[1]) * height) + 1,
				);
				gl.clear(gl.STENCIL_BUFFER_BIT);
				gl.disable(gl.SCISSOR_TEST);
			}
		}
		for (let i = same; i < clips.length; i++) {
			use(places);
			gl.stencilMask(CUTS[i]);
			gl.stencilFunc(gl.ALWAYS, 0, 0);
			gl.stencilOp(gl.KEEP, gl.KEEP, gl.INVERT);
			readPlaces(2, clips[i].from, false);
			gl.drawArrays(gl.TRIANGLE_STRIP, 0, clips[i].count);
		}
		gl.colorMask(true, true, true, true);
		on.cuts = clips;
	};

	const fill = (on: ISheet, step: Extract<TStep, { does: "fill" }>) => {
		const bits = cutBits(on);
		gl.enable(gl.STENCIL_TEST);
		gl.colorMask(false, false, false, false);
		use(places);
		gl.stencilFunc(gl.EQUAL, bits, bits);
		if (step.isNonzero) {
			gl.stencilMask(COUNTS);
			gl.stencilOpSeparate(gl.FRONT, gl.KEEP, gl.KEEP, gl.INCR_WRAP);
			gl.stencilOpSeparate(gl.BACK, gl.KEEP, gl.KEEP, gl.DECR_WRAP);
		} else {
			gl.stencilMask(1);
			gl.stencilOp(gl.KEEP, gl.KEEP, gl.INVERT);
		}
		readPlaces(2, step.from, false);
		gl.drawArrays(gl.TRIANGLE_STRIP, 0, step.count);
		paintCounted(on, step, step.isNonzero);
	};

	const mesh = (on: ISheet, step: Extract<TStep, { does: "mesh" }>) => {
		if (step.opacity >= 1 && step.blend === "normal" && isSolidAll(step.paint)) {
			// Triangles over each other can't be told from one: straight on.
			showWithin(on);
			const at = use(places);
			paintWith(at, step.paint, 1);
			blendAs("normal");
			readPlaces(2, step.from, false);
			gl.drawArrays(gl.TRIANGLES, 0, step.count);
			return;
		}
		const bits = cutBits(on);
		gl.enable(gl.STENCIL_TEST);
		gl.colorMask(false, false, false, false);
		use(places);
		gl.stencilMask(1);
		gl.stencilFunc(gl.EQUAL, bits | 1, bits);
		gl.stencilOp(gl.KEEP, gl.KEEP, gl.REPLACE);
		readPlaces(2, step.from, false);
		gl.drawArrays(gl.TRIANGLES, 0, step.count);
		paintCounted(on, step, false);
	};

	const drawRows = (on: ISheet, step: Extract<TStep, { does: "rows" }>) => {
		showWithin(on);
		const at = use(rows);
		paintWith(at, step.paint, step.opacity);
		blendAs(step.blend);
		gl.uniform1f(at("uHalf"), step.width / 2);
		readPlaces(3, step.from, true);
		gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, step.count);
	};

	const drawLines = (on: ISheet, step: Extract<TStep, { does: "lines" }>) => {
		showWithin(on);
		const at = use(fineLines);
		paintWith(at, step.paint, step.opacity);
		blendAs(step.blend);
		if (step.isOne) {
			gl.blendEquation(gl.MAX);
		}
		gl.uniform1f(at("uHalf"), (step.width / 2) * scaleOf(view));
		// Each piece's two ends with the place before and the one after, from the same numbers.
		readPlaces(3, step.from - 1, true);
		for (let i = 1; i < 4; i++) {
			gl.enableVertexAttribArray(i);
			gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 0, (step.from - 1 + i) * 12);
			gl.vertexAttribDivisor(i, 1);
		}
		gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, step.count);
		gl.blendEquation(gl.FUNC_ADD);
		for (let i = 1; i < 4; i++) {
			gl.disableVertexAttribArray(i);
		}
	};

	/** Shapes simple enough to work out for each pixel. */
	const SIMPLE = ["circle", "square", "diamond"];

	const drawMarks = (on: ISheet, step: Extract<TStep, { does: "marks" }>): boolean => {
		showWithin(on);
		blendAs(step.blend);
		const { mark } = step;
		const [a, b, c, d] = multiply(view, [...mark.turn, 0, 0]);
		const simple = SIMPLE.indexOf(mark.outline);
		const isEven = Math.abs(a - d) < Math.abs(a) * 1e-3;
		const isLevel = Math.abs(b) + Math.abs(c) < 1e-6;
		if (simple >= 0 && (simple === 0 || (isLevel && (simple === 1 || isEven)))) {
			const at = use(shapes);
			paintWith(at, step.paint, step.opacity);
			const by = scaleOf([a, b, c, d, 0, 0]);
			gl.uniform1i(at("uShape"), simple);
			gl.uniform2f(
				at("uReach"),
				(mark.size / 2) * (simple === 1 ? Math.abs(a) : by),
				(mark.height / 2) * (simple === 1 ? Math.abs(d) : by),
			);
		} else {
			const own = { ...mark, turn: [a, b, c, d] as typeof mark.turn };
			const place = sheet.placeOf(own, 1);
			if (!place) {
				return false;
			}
			const changed = sheet.takeChanged();
			gl.activeTexture(gl.TEXTURE0);
			gl.bindTexture(gl.TEXTURE_2D, sheetTexture);
			if (changed) {
				const [from, to] = [changed[0], Math.min(changed[1], sheet.size)];
				const ctx = spare.getContext("2d");
				if (!ctx || to <= from) {
					return false;
				}
				gl.texSubImage2D(
					gl.TEXTURE_2D,
					0,
					0,
					from,
					gl.RGBA,
					gl.UNSIGNED_BYTE,
					ctx.getImageData(0, from, sheet.size, to - from),
				);
			}
			const at = use(marks);
			paintWith(at, step.paint, step.opacity);
			gl.uniform2f(at("uCell"), place.width, place.height);
			gl.uniform2f(at("uCorner"), place.x, place.y);
			gl.uniform1f(at("uSteps"), place.steps);
			gl.uniform2f(at("uSheet"), sheet.size, sheet.size);
		}
		readPlaces(2, step.from, true);
		gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, step.count);
		return true;
	};

	const drawOn = (on: ISheet) => {
		gl.bindFramebuffer(gl.FRAMEBUFFER, on.fine ?? on.frame);
		gl.viewport(0, 0, on.width, on.height);
	};

	type TPart = [number, number, number, number];

	const scissorTo = (picture: IPicture, part: TPart, margin = 0) => {
		gl.enable(gl.SCISSOR_TEST);
		const left = Math.max(Math.floor(part[0] * picture.width) - margin, 0);
		const low = Math.max(Math.floor(part[1] * picture.height) - margin, 0);
		gl.scissor(
			left,
			low,
			Math.ceil(part[2] * picture.width) + margin - left,
			Math.ceil(part[3] * picture.height) + margin - low,
		);
	};

	/** Puts the part of a picture down where it came from. */
	const putDown = (from: IPicture, part: TPart, opacity: number, tint: TColor | null) => {
		const at = use(pictures);
		gl.activeTexture(gl.TEXTURE0);
		gl.bindTexture(gl.TEXTURE_2D, from.texture);
		gl.uniform4f(at("uOnto"), part[0] * 2 - 1, part[1] * 2 - 1, part[2] * 2 - 1, part[3] * 2 - 1);
		gl.uniform4fv(at("uFrom"), part);
		gl.uniform1f(at("uOpacity"), opacity);
		gl.uniform4fv(at("uTint"), tint ?? [0, 0, 0, 0]);
		gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
	};

	/** What's in part of a picture, blurred, on one that's a half, a quarter, an eighth the size. */
	const blurred = (from: IPicture, part: TPart, spread: number): IPicture => {
		gl.disable(gl.STENCIL_TEST);
		gl.disable(gl.BLEND);
		let left = spread;
		let source = from;
		let at = 0;
		do {
			halves[at] ??= [0, 1].map(() =>
				pictureOf(
					Math.max(Math.ceil(source.width / 2), 1),
					Math.max(Math.ceil(source.height / 2), 1),
				),
			) as [IPicture, IPicture];
			const [half] = halves[at];
			drawOn({ ...half, fine: null, parts: [], cuts: [] });
			scissorTo(half, part, 2);
			gl.clear(gl.COLOR_BUFFER_BIT);
			gl.disable(gl.SCISSOR_TEST);
			putDown(source, part, 1, null);
			source = half;
			left /= 2;
			at += 1;
		} while (left > MOST_SPREAD && Math.min(source.width, source.height) > 16);
		const [one, other] = halves[at - 1];
		for (const [onto, of, way] of [
			[other, one, [1 / one.width, 0]],
			[one, other, [0, 1 / one.height]],
		] as const) {
			gl.bindFramebuffer(gl.FRAMEBUFFER, onto.frame);
			const own = use(blurs);
			gl.bindTexture(gl.TEXTURE_2D, of.texture);
			gl.uniform4f(
				own("uOnto"),
				part[0] * 2 - 1,
				part[1] * 2 - 1,
				part[2] * 2 - 1,
				part[3] * 2 - 1,
			);
			gl.uniform4fv(own("uFrom"), part);
			gl.uniform4fv(own("uWithin"), part);
			gl.uniform2f(own("uWay"), way[0], way[1]);
			gl.uniform1f(own("uSpread"), Math.max(left, 0.01));
			gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
		}
		gl.enable(gl.BLEND);
		return one;
	};

	/** Takes what was drawn finely to where it can be read from. */
	const settle = (on: ISheet, onto: WebGLFramebuffer | null, part: TPart) => {
		gl.disable(gl.SCISSOR_TEST);
		gl.bindFramebuffer(gl.READ_FRAMEBUFFER, on.fine);
		gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, onto);
		const [left, low, right, high] = [
			Math.round(part[0] * width),
			Math.round(part[1] * height),
			Math.round(part[2] * width),
			Math.round(part[3] * height),
		];
		gl.blitFramebuffer(
			left,
			low,
			right,
			high,
			left,
			low,
			right,
			high,
			gl.COLOR_BUFFER_BIT,
			gl.NEAREST,
		);
	};

	/** Mixes a picture in as overlay: what's under it is read, so it's taken out first. */
	const layOver = (onto: ISheet, from: IPicture, part: TPart, opacity: number) => {
		settle(onto, onto.frame, part);
		drawOn(onto);
		const at = use(overlays);
		gl.activeTexture(gl.TEXTURE1);
		gl.bindTexture(gl.TEXTURE_2D, onto.texture);
		gl.activeTexture(gl.TEXTURE0);
		gl.bindTexture(gl.TEXTURE_2D, from.texture);
		gl.uniform1i(at("uUnder"), 1);
		gl.uniform4f(at("uOnto"), part[0] * 2 - 1, part[1] * 2 - 1, part[2] * 2 - 1, part[3] * 2 - 1);
		gl.uniform4fv(at("uFrom"), part);
		gl.uniform1f(at("uOpacity"), opacity);
		gl.blendFunc(gl.ONE, gl.ZERO);
		gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
	};

	const wipe = (on: ISheet, part: TPart | null) => {
		drawOn(on);
		on.cuts = [];
		gl.colorMask(true, true, true, true);
		gl.stencilMask(0xff);
		if (part) {
			scissorTo(on, part, 2);
		}
		gl.clear(gl.COLOR_BUFFER_BIT | (on.fine ? gl.STENCIL_BUFFER_BIT : 0));
		gl.disable(gl.SCISSOR_TEST);
	};

	const run = ({ steps }: IGpuFrame): boolean => {
		const whole: TPart = [0, 0, 1, 1];
		const stack = [sheetAt(0, false)];
		wipe(stack[0], null);
		const scale = scaleOf(view);
		for (const step of steps) {
			const on = stack[stack.length - 1];
			switch (step.does) {
				case "clip":
					if (on.fine) {
						cutTo(on, step.clips);
					}
					break;
				case "fill":
					fill(on, step);
					break;
				case "mesh":
					mesh(on, step);
					break;
				case "lines":
					drawLines(on, step);
					break;
				case "rows":
					drawRows(on, step);
					break;
				case "marks":
					if (!drawMarks(on, step)) {
						return false;
					}
					break;
				case "open": {
					const next = sheetAt(stack.length, step.isSoft);
					wipe(next, null);
					stack.push(next);
					break;
				}
				case "close": {
					const made = stack.pop() as ISheet;
					const onto = stack[stack.length - 1];
					drawOn(onto);
					if (onto.fine) {
						cutTo(onto, step.clips);
					}
					const radius = Math.max(step.glow?.radius ?? 0, step.blur);
					const part = partOf(step.box, view, width, height, radius * 2 * scale + 3);
					if (!part) {
						break;
					}
					if (made.fine) {
						settle(made, made.frame, part);
					}
					const spread = (radius / 2) * scale;
					const soft = spread > 0.05 ? blurred(made, part, spread) : null;
					drawOn(onto);
					showWithin(onto);
					if (step.blend === "overlay" && onto.fine) {
						layOver(onto, step.blur > 0 && soft ? soft : made, part, step.opacity);
						break;
					}
					blendAs(step.blend);
					if (step.glow && soft) {
						for (let left = step.glow.strength * step.opacity; left > 0.01; left -= 1) {
							putDown(soft, part, Math.min(left, 1), step.glow.color);
						}
					}
					putDown(step.blur > 0 && soft ? soft : made, part, step.opacity, null);
					break;
				}
			}
		}
		gl.disable(gl.STENCIL_TEST);
		settle(stack[0], null, whole);
		return true;
	};

	return {
		canvas,
		isLost: () => gl.isContextLost(),
		draw: (frame, wanted, w, h) => {
			if (gl.isContextLost()) {
				return false;
			}
			resize(w, h);
			view = wanted;
			clipView = viewOf(wanted, w, h);
			viewed.clear();
			gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
			gl.bufferData(gl.ARRAY_BUFFER, frame.numbers, gl.STREAM_DRAW);
			takeRamps(frame.ramps);
			if (run(frame)) {
				return true;
			}
			// The sheet was full of marks of other sizes: once more with an empty one.
			sheet.clear();
			return run(frame);
		},
	};
};
