import type { TBlend } from "#/doc/schema/look";

export const BLENDS: { value: TBlend; label: string }[] = [
	{ value: "normal", label: "Normal" },
	{ value: "add", label: "Add" },
	{ value: "screen", label: "Screen" },
	{ value: "multiply", label: "Multiply" },
	{ value: "overlay", label: "Overlay" },
];
