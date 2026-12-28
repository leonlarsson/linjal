import { type TEase, type TEaseCurve } from "../schema/animation";

const backOut = (t: number) => {
	const overshoot = 1.70158;

	return 1 + (overshoot + 1) * (t - 1) ** 3 + overshoot * (t - 1) ** 2;
};

const elasticOut = (t: number) =>
	t === 0 || t === 1 ? t : 2 ** (-10 * t) * Math.sin(((t * 10 - 0.75) * (2 * Math.PI)) / 3) + 1;

const bounceOut = (t: number) => {
	const n = 7.5625;
	const d = 2.75;

	if (t < 1 / d) {
		return n * t * t;
	}

	if (t < 2 / d) {
		return n * (t - 1.5 / d) ** 2 + 0.75;
	}

	if (t < 2.5 / d) {
		return n * (t - 2.25 / d) ** 2 + 0.9375;
	}

	return n * (t - 2.625 / d) ** 2 + 0.984375;
};

/** The curve a custom ease starts as. */
export const DEFAULT_EASE_CURVE: TEaseCurve = [0.42, 0, 0.58, 1];

/** Progress along a curve from (0, 0) to (1, 1) with handles at (x1, y1) and (x2, y2), at time `t`. */
export const easeAlongCurve = ([x1, y1, x2, y2]: TEaseCurve, t: number) => {
	if (t <= 0 || t >= 1) {
		return Math.min(Math.max(t, 0), 1);
	}

	const at = (a: number, b: number, s: number) =>
		3 * (1 - s) * (1 - s) * s * a + 3 * (1 - s) * s * s * b + s * s * s;
	// The curve's own parameter where it's at time t: x only grows, so halving finds it.
	let low = 0;
	let high = 1;

	for (let i = 0; i < 24; i++) {
		const middle = (low + high) / 2;

		if (at(x1, x2, middle) < t) {
			low = middle;
		} else {
			high = middle;
		}
	}

	return at(y1, y2, (low + high) / 2);
};

/** The curve nearest a named ease, for starting a custom one from it; null where a curve can't follow. */
export const curveOfEase = (kind: TEase): TEaseCurve | null => {
	switch (kind) {
		case "linear":
			return [0, 0, 1, 1];
		case "easeIn":
			return [0.32, 0, 0.67, 0];
		case "easeOut":
			return [0.33, 1, 0.68, 1];
		case "easeInOut":
			return [0.65, 0, 0.35, 1];
		case "backOut":
			return [0.34, 1.56, 0.64, 1];
		default:
			return null;
	}
};

/** How far a value has got (0 to 1, or past it for the springy ones) at `t` between two keyframes. */
export const ease = (kind: TEase, t: number, curve?: TEaseCurve | null): number => {
	switch (kind) {
		case "custom":
			return easeAlongCurve(curve ?? DEFAULT_EASE_CURVE, t);
		case "linear":
			return t;
		case "easeIn":
			return t * t * t;
		case "easeOut":
			return 1 - (1 - t) ** 3;
		case "easeInOut":
			return t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
		case "backOut":
			return backOut(t);
		case "elasticOut":
			return elasticOut(t);
		case "bounceOut":
			return bounceOut(t);
		case "hold":
			return 0;
	}
};

export const EASES: { value: TEase; label: string }[] = [
	{ value: "linear", label: "Linear" },
	{ value: "easeIn", label: "Ease in" },
	{ value: "easeOut", label: "Ease out" },
	{ value: "easeInOut", label: "Ease in and out" },
	{ value: "backOut", label: "Overshoot" },
	{ value: "elasticOut", label: "Elastic" },
	{ value: "bounceOut", label: "Bounce" },
	{ value: "hold", label: "Hold, then jump" },
];

export const nameOfEase = (kind: TEase) =>
	kind === "custom" ? "Custom" : (EASES.find((one) => one.value === kind)?.label ?? kind);
