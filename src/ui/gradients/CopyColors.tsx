import type { TGradient } from "#/doc/gradients/gradientSchema";
import { notify } from "#/editor/asking/toasts";
import { COLOR_WRITINGS } from "#/editor/gradients/writtenColors";

import { Menu, MenuItem, MenuPopup, MenuTrigger, useDone } from "../kit";

/** Copies a gradient's colors, written one of the ways they're wanted in elsewhere. */
export const CopyColors = ({ gradient }: { gradient: Pick<TGradient, "colors" | "blend"> }) => {
	const { isDone, markDone } = useDone();
	const copy = async (name: string, text: string) => {
		try {
			await navigator.clipboard.writeText(text);
			markDone("", `${name} copied`);
		} catch {
			notify("Couldn't copy the colors", "This browser didn't allow it.", "error");
		}
	};

	return (
		<Menu>
			<MenuTrigger label="Copy colors" button={{ icon: "copy", size: "sm", isDone: isDone() }}>
				Copy colors
			</MenuTrigger>

			<MenuPopup>
				{COLOR_WRITINGS.map(({ id, name, write }) => (
					<MenuItem key={id} label={name} onClick={() => void copy(name, write(gradient))} />
				))}
			</MenuPopup>
		</Menu>
	);
};
