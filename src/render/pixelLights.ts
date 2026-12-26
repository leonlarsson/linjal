import { lightToScreen, reachHandleOf } from "#/editor/pixels/lights";
import { LIGHTS_ID, pixelOptions } from "#/editor/pixels/options";
import { pictureInHand } from "#/editor/pixels/pictures";
import type { IEditorState } from "#/editor/store";

import { canvasTokens } from "./tokens";

type TContext = CanvasRenderingContext2D;

const RAYS = 8;

/** The lights of the picture that's drawn on, while they're in hand: the sun with rays, a lamp as a ring. */
export const drawPixelLights = (ctx: TContext, state: IEditorState) => {
	const { toolId, pickedLightId } = pixelOptions();
	const shape =
		state.isInPixels && state.tool === "pixels" && toolId === LIGHTS_ID
			? pictureInHand(state)
			: null;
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
	for (const light of shape.pixels.lights) {
		const [x, y] = lightToScreen(shape, [light.x, light.y]);
		const isPicked = light.id === pickedLightId;
		const color = isPicked ? tokens.accent : tokens.text;
		ctx.globalAlpha = light.isHidden ? 0.45 : 1;
		if (isPicked && light.kind === "lamp") {
			// A light reaches a little less far up and down than to the sides.
			const [rx, ry] = lightToScreen(shape, reachHandleOf(light));
			const [dx, dy] = lightToScreen(shape, [light.x, light.y + light.reach / 1.1]);
			const reach = new Path2D();
			reach.ellipse(
				x,
				y,
				Math.hypot(rx - x, ry - y),
				Math.hypot(dx - x, dy - y),
				Math.atan2(ry - y, rx - x),
				0,
				Math.PI * 2,
			);
			line(reach, color, [4, 4]);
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
