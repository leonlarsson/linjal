import { APP_NAME } from "#/lib/app";
import { isRecord } from "#/lib/isRecord";

/** How long each gradient stays. */
export const STAYS = [
	{ id: "30", label: "30 s", seconds: 30 },
	{ id: "60", label: "1 min", seconds: 60 },
	{ id: "180", label: "3 min", seconds: 180 },
	{ id: "600", label: "10 min", seconds: 600 },
] as const;

export interface IRoamChoices {
	seconds: number;
	staysNear: boolean;
}

/** Under the app's name, so Delete everything finds it. */
const KEY = `${APP_NAME.toLowerCase()}:gradients-roam`;
const FIRST: IRoamChoices = { seconds: 60, staysNear: false };

/** What was chosen the last time. */
export const readRoamChoices = (): IRoamChoices => {
	try {
		const kept: unknown = JSON.parse(window.localStorage.getItem(KEY) ?? "null");

		return isRecord(kept)
			? {
					seconds: STAYS.find(({ seconds }) => seconds === kept.seconds)?.seconds ?? FIRST.seconds,
					staysNear: kept.staysNear === true,
				}
			: FIRST;
	} catch {
		return FIRST;
	}
};

export const keepRoamChoices = (choices: IRoamChoices) => {
	try {
		window.localStorage.setItem(KEY, JSON.stringify(choices));
	} catch {
		// No room for it: the next time begins as the first did.
	}
};
