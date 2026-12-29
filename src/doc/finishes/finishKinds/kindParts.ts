import { type IOwnNumber, type TOwnSetting } from "#/doc/patterns/settings/kinds";

import { type TFinish, type TFinishKind } from "../finishSchema";

export type TFinishOf<K extends TFinishKind> = Extract<TFinish, { kind: K }>;

/** A color of a finish; `auto` says what it is while none is chosen, where it can be left open. */
export interface IFinishColor {
	path: string;
	name: string;
	hint: string;
	auto?: string;
	autoColor?: string;
	/** Whether the finish has no use for it as it is, so it isn't shown. */
	isLeftOut?: (finish: TFinish) => boolean;
}

export interface IFinishKind<K extends TFinishKind> {
	name: string;
	hint: string;
	settings: TOwnSetting<TFinishOf<K>>[];
	colors: IFinishColor[];
	throws?: string;
	/** It draws what's under it anew in shapes, so an SVG holds those even of a pattern that's a picture. */
	drawsAnew?: boolean;
	textOf: (finish: TFinishOf<K>) => string;
	/** What one more starts with, where that isn't how the schema has it. */
	startsWith?: Partial<TFinishOf<K>>;
}

type TMore<T> = Partial<Omit<IOwnNumber<T>, "type" | "path" | "name" | "hint">>;

export const share = <T>(
	path: string,
	name: string,
	hint: string,
	more: TMore<T> = {},
): IOwnNumber<T> => ({
	type: "number",
	path,
	name,
	hint,
	min: 0,
	max: 100,
	step: 1,
	suffix: "%",
	by: 100,
	...more,
});

export const amount = <T>(
	path: string,
	name: string,
	hint: string,
	[min, max, step]: [number, number, number],
	more: TMore<T> = {},
): IOwnNumber<T> => ({ type: "number", path, name, hint, min, max, step, ...more });

export const PAPER_COLOR = "The color of the paper that shows where the ink is gone.";
