import { APP_REPO_URL } from "./app";

/** Which build this is: the app has no releases, so it's the commit it was built from. */
export interface IAppVersion {
	/** The commit's hash, whole. */
	commit: string;
	/** When it was committed, in seconds since 1970; null when the build couldn't tell. */
	committedAt: number | null;
}

/** What `vite.config.ts` wrote into this build, or null where it had no repo to ask. */
export const readVersion = (
	commit: string | undefined,
	committedAt: string | undefined,
): IAppVersion | null => {
	if (!commit) {
		return null;
	}
	const seconds = Number(committedAt || Number.NaN);
	return { commit, committedAt: Number.isFinite(seconds) ? seconds : null };
};

export const APP_VERSION = readVersion(
	import.meta.env?.VITE_APP_COMMIT,
	import.meta.env?.VITE_APP_COMMITTED_AT,
);

/** A version in words: its date, which says how old it is, and the start of its commit. */
export const versionWords = ({ commit, committedAt }: IAppVersion) => {
	const short = commit.slice(0, 7);
	if (committedAt === null) {
		return short;
	}
	const date = new Intl.DateTimeFormat("en-US", { dateStyle: "long", timeZone: "UTC" });
	return `${date.format(committedAt * 1000)} (${short})`;
};

/** Something that broke by itself, for whoever reads the report. */
export interface IBreakage {
	/** Which page it was, as its route's name: never an address, which may hold someone's link. */
	page: string;
	/** What the error said. */
	message: string;
}

/** An error's words are cut here: a few say which it is, and an address has only so much room. */
const MOST_LETTERS = 300;

/** A new issue about something broken, with the version already in it for whoever reads it. */
export const reportUrlOf = (version: IAppVersion | null, broken?: IBreakage) => {
	const url = new URL(`${APP_REPO_URL}/issues/new`);
	const lines = ["What were you trying to do, and what happened?", "", ""];
	if (broken) {
		lines.push(`Page: ${broken.page}`, `Error: ${broken.message.slice(0, MOST_LETTERS)}`);
	}
	if (version) {
		lines.push(`Version: ${versionWords(version)}`);
	}
	url.searchParams.set("body", lines.join("\n"));
	return url.href;
};
