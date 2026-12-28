import { keepOnHotReload } from "#/lib/hot";

/**
 * What a screen reader is told of what happened and only shows on screen (a file saved, which shape
 * is selected now). A toast is read out by itself, so what one says isn't said here too.
 */
const said = keepOnHotReload("announcer", () => ({
	text: "",
	listeners: new Set<() => void>(),
}));

/** Says it once, after what's being read. The same words again are said again. */
export const announce = (text: string) => {
	// A region that's given the words it already holds says nothing: a space it doesn't show parts them.
	said.text = text === said.text ? `${text}\u00a0` : text;

	for (const listener of said.listeners) {
		listener();
	}
};

export const watchAnnounced = (listener: () => void) => {
	said.listeners.add(listener);

	return () => {
		said.listeners.delete(listener);
	};
};

export const announced = () => said.text;
