import type { TShape } from "#/doc/schema/shape";

export const noStroke: TShape["stroke"] = {
	enabled: false,
	paint: { kind: "solid", color: "#ffffff" },
	width: 1,
	cap: "round",
	join: "round",
	dashLength: 0,
	dashGap: 0,
	dashOffset: 0,
	trimStart: 0,
	trimEnd: 1,
	widthProfile: [],
};
