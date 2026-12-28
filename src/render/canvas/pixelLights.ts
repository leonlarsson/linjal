import { lightsShown, lightToScreen, reachHandleOf } from "#/editor/pixels/lights";
import { isPixelToolInHand, LIGHTS_ID, pixelOptions } from "#/editor/pixels/options";
import { pictureInHand } from "#/editor/pixels/pictures";
import type { IEditorState } from "#/editor/store/store";

import { canvasTokens } from "./tokens";

type TContext = CanvasRenderingContext2D;

const RAYS = 8;

/** The lights of the picture that's drawn on, while they're in hand: the sun with rays, a lamp as a ring. */
export const drawPixelLights = (ctx: TContext, state: IEditorState) => {
	const { pickedLightId, pointedLights } = pixelOptions();
	const areInHand = isPixelToolInHand(state, pixelOptions(), LIGHTS_ID);
	const shape = areInHand || pointedLights.length > 0 ? pictureInHand(state) : null;

	if (!shape) {
		return;
	}

	const tokens = canvasTokens();
	/** Drawn twice, wide and dark under thin and light, so it shows on any picture. */
	const line = (path: Path2D, color: string, dash: number[] = []) => {
		ctx.setLineDash([]);
		ctx.strokeStyle = tokens.bg;
		ctx.lineWidth = 4;
		ctx.stroke(path);
		ctx.setLineDash(dash);
		ctx.strokeStyle = color;
		ctx.lineWidth = 1.5;
		ctx.stroke(path);
	};
	ctx.save();
	ctx.lineCap = "round";
	/** How far a light reaches: a little less far up and down than to the sides. */
	const reachOf = ({ x, y, reach }: { x: number; y: number; reach: number }) => {
		const [fromX, fromY] = lightToScreen(shape, [x, y]);
		const [rx, ry] = lightToScreen(shape, [x + reach, y]);
		const [dx, dy] = lightToScreen(shape, [x, y + reach / 1.1]);
		const path = new Path2D();
		path.ellipse(
			fromX,
			fromY,
			Math.hypot(rx - fromX, ry - fromY),
			Math.hypot(dx - fromX, dy - fromY),
			Math.atan2(ry - fromY, rx - fromX),
			0,
			Math.PI * 2,
		);

		return path;
	};

	for (const light of pointedLights) {
		const [x, y] = lightToScreen(shape, [light.x, light.y]);
		const dot = new Path2D();
		dot.arc(x, y, 5, 0, Math.PI * 2);
		line(dot, tokens.accent);

		if (light.reach > 0) {
			line(reachOf(light), tokens.accent, [4, 4]);
		}
	}

	for (const light of areInHand ? lightsShown(shape) : []) {
		const [x, y] = lightToScreen(shape, [light.x, light.y]);
		const isPicked = light.id === pickedLightId;
		const color = isPicked ? tokens.accent : tokens.text;
		ctx.globalAlpha = light.isHidden ? 0.45 : 1;

		if (isPicked && light.kind === "lamp") {
			const [rx, ry] = lightToScreen(shape, reachHandleOf(light));
			line(reachOf(light), color, [4, 4]);
			const grip = new Path2D();
			grip.rect(rx - 4, ry - 4, 8, 8);
			ctx.setLineDash([]);
			ctx.fillStyle = tokens.text;
			ctx.fill(grip);
			ctx.strokeStyle = tokens.accent;
			ctx.stroke(grip);
		}

		const ring = new Path2D();
		ring.arc(x, y, light.kind === "lamp" ? 8 : 6, 0, Math.PI * 2);

		if (light.kind !== "lamp") {
			for (let i = 0; i < RAYS; i++) {
				const [cos, sin] = [Math.cos((i * 2 * Math.PI) / RAYS), Math.sin((i * 2 * Math.PI) / RAYS)];
				ring.moveTo(x + cos * 9, y + sin * 9);
				ring.lineTo(x + cos * 13, y + sin * 13);
			}
		}

		line(ring, color);
		ctx.beginPath();
		ctx.arc(x, y, 3, 0, Math.PI * 2);
		ctx.fillStyle = color;
		ctx.fill();
	}

	ctx.restore();
};
