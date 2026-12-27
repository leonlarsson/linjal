import type { IGpuFrame, TStep } from "./encode";

/**
 * A frame for the graphics card as a worker hands it over and the page keeps it: its steps as one
 * run of numbers, and an outline that says where they go. A frame can have thousands of steps, and
 * reading as many objects sixty times a second takes a page longer than drawing them. Frames after
 * one another mostly have the same outline, which is then read once and its numbers put in place
 * as each is drawn; and what lies between two frames is worked out from the numbers alone
 * (`glide.ts`).
 */
export interface IPackedFrame {
	width: number;
	height: number;
	numbers: Float32Array;
	ramps: Uint8Array;
	/** The steps with a 0 for each of their numbers, as JSON. */
	outline: string;
	/** How long the outline is, where the frame before it had another. */
	ownOutline?: number;
	values: Float32Array;
}

/** What a number of a step is: a length or a place, a share of something, or what finds a part. */
export const LENGTH = 0;
export const SHARE = 1;
export const FINDS = 2;

/** The names of the settings that hold shares, and of those that find a part of the frame. */
const SHARES = new Set(["opacity", "strength", "offsets", "color", "colors"]);
const FINDERS = new Set(["from", "count", "ramp", "id", "seed"]);

const kindOf = (name: string) => (SHARES.has(name) ? SHARE : FINDERS.has(name) ? FINDS : LENGTH);

/** What each of a frame's `values` is, to know how evenly it has to move. */
export type TValueKinds = Uint8Array;

export const packFrame = ({ steps, ...frame }: IGpuFrame) => {
	const values: number[] = [];
	const kinds: number[] = [];
	const write = (value: unknown, kind: number): string => {
		if (typeof value === "number") {
			values.push(value);
			kinds.push(kind);
			return "0";
		}
		if (Array.isArray(value)) {
			let text = "[";
			for (let i = 0; i < value.length; i++) {
				text += (i > 0 ? "," : "") + write(value[i], kind);
			}
			return `${text}]`;
		}
		if (value && typeof value === "object") {
			let text = "{";
			for (const [name, one] of Object.entries(value)) {
				if (one !== undefined) {
					text += `${text.length > 1 ? "," : ""}"${name}":${write(one, kindOf(name))}`;
				}
			}
			return `${text}}`;
		}
		return JSON.stringify(value);
	};
	const outline = write(steps, LENGTH);
	return {
		packed: { ...frame, outline, values: Float32Array.from(values) } satisfies IPackedFrame,
		kinds: Uint8Array.from(kinds) as TValueKinds,
	};
};

interface IOpenedOutline {
	steps: TStep[];
	/** Where each number goes: what holds it, and under which name. */
	holders: Record<string | number, number>[];
	names: (string | number)[];
}

const openOutline = (outline: string): IOpenedOutline => {
	const steps: TStep[] = JSON.parse(outline);
	const holders: IOpenedOutline["holders"] = [];
	const names: IOpenedOutline["names"] = [];
	const find = (holder: object) => {
		const isList = Array.isArray(holder);
		for (const [name, value] of Object.entries(holder)) {
			if (typeof value === "number") {
				holders.push(holder as Record<string | number, number>);
				names.push(isList ? Number(name) : name);
			} else if (value && typeof value === "object") {
				find(value);
			}
		}
	};
	find(steps);
	return { steps, holders, names };
};

/** The outline read last: a loop's frames mostly have the one. */
let opened: (IOpenedOutline & { outline: string }) | null = null;

/** The frame to draw. Its steps are only its own until the next is opened. */
export const openFrame = ({ outline, values, ...frame }: IPackedFrame): IGpuFrame => {
	if (opened?.outline !== outline) {
		opened = { outline, ...openOutline(outline) };
	}
	const { steps, holders, names } = opened;
	for (let i = 0; i < values.length; i++) {
		holders[i][names[i]] = values[i];
	}
	return { ...frame, steps };
};

export const bytesOfPacked = ({ numbers, ramps, values, ownOutline = 0 }: IPackedFrame) =>
	numbers.byteLength + ramps.byteLength + values.byteLength + ownOutline;

/** What's handed over of frames rather than copied. */
export const buffersOf = (frames: IPackedFrame[]) => [
	...new Set(
		frames.flatMap(({ numbers, ramps, values }) => [numbers.buffer, ramps.buffer, values.buffer]),
	),
];

/** A frame on its way to the page: its outline left out where it's the one sent just before it. */
export type TSentFrame = Omit<IPackedFrame, "outline"> & { outline: string | null };

export const newFrameSender = () => {
	let last = "";
	return (frame: IPackedFrame): TSentFrame => {
		const isSame = frame.outline === last;
		last = frame.outline;
		return { ...frame, outline: isSame ? null : last };
	};
};

export const newFrameReceiver = () => {
	let last = "";
	return (frame: TSentFrame): IPackedFrame => {
		last = frame.outline ?? last;
		return { ...frame, outline: last, ownOutline: frame.outline?.length ?? 0 };
	};
};
