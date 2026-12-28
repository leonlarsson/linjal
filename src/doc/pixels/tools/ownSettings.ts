import type { ICanvas, IToolOptions } from "./canvas";

interface ISettingBase {
	/** What a changed one is kept by. Two tools can have one alike: each keeps its own value. */
	id: string;
	name: string;
	about: string;
	/** Why it does nothing with what else is set; null while it does. */
	whyOff?: (options: Pick<IToolOptions, "isFilled">) => string | null;
}

export interface IAmountSetting extends ISettingBase {
	kind: "amount";
	/** A share is shown as a percentage; the rest are pixels, shades or a count. */
	isShare?: boolean;
	starts: number;
	least: number;
	most: number;
}

export interface ISwitchSetting extends ISettingBase {
	kind: "switch";
	starts: boolean;
}

/**
 * A setting only one tool has, listed on the tool.
 * The options bar shows it, and the tool reads it by the same object.
 */
export type TToolSetting = IAmountSetting | ISwitchSetting;

/** The settings of a tool that were changed, by id; the rest are as they start. */
export type TToolSets = Readonly<Record<string, number | boolean>>;

export const amountIn = (sets: TToolSets, { id, starts, least, most }: IAmountSetting) => {
	const value = sets[id];

	return typeof value === "number" ? Math.min(Math.max(value, least), most) : starts;
};

export const isOnIn = (sets: TToolSets, { id, starts }: ISwitchSetting) => {
	const value = sets[id];

	return typeof value === "boolean" ? value : starts;
};

export const amount = ({ options }: ICanvas, setting: IAmountSetting) =>
	amountIn(options.sets, setting);

export const isOn = ({ options }: ICanvas, setting: ISwitchSetting) =>
	isOnIn(options.sets, setting);

/** How many to draw for a number that needn't be whole: two and a half is two or three, by chance. */
export const timesOf = (canvas: ICanvas, count: number) => {
	const whole = Math.floor(count);

	return count > whole && canvas.random() < count - whole ? whole + 1 : whole;
};

/** An amount as a share of how it's drawn when nothing is changed. */
export const share = (
	id: string,
	name: string,
	about: string,
	{ starts = 1, least = 0.25, most = 4 }: Partial<Omit<IAmountSetting, "id">> = {},
): IAmountSetting => ({ id, kind: "amount", name, about, isShare: true, starts, least, most });
