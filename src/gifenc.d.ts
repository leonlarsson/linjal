declare module "gifenc" {
	type TPalette = number[][];
	type TFormat = "rgb565" | "rgb444" | "rgba4444";

	interface IFrameOptions {
		palette?: TPalette;
		first?: boolean;
		transparent?: boolean;
		transparentIndex?: number;
		delay?: number;
		repeat?: number;
		dispose?: number;
	}

	interface IEncoder {
		writeFrame(index: Uint8Array, width: number, height: number, options?: IFrameOptions): void;
		finish(): void;
		bytes(): Uint8Array;
		/** What's written so far, without copying it. */
		bytesView(): Uint8Array;
	}

	export function GIFEncoder(options?: { auto?: boolean; initialCapacity?: number }): IEncoder;

	export function quantize(
		rgba: Uint8Array | Uint8ClampedArray,
		maxColors: number,
		options?: {
			format?: TFormat;
			oneBitAlpha?: boolean | number;
			clearAlpha?: boolean;
			clearAlphaThreshold?: number;
			clearAlphaColor?: number;
		},
	): TPalette;

	export function applyPalette(
		rgba: Uint8Array | Uint8ClampedArray,
		palette: TPalette,
		format?: TFormat,
	): Uint8Array;
}
