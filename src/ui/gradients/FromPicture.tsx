import { type ComponentProps, useRef } from "react";

import { Button } from "../kit";

import { FileInput } from "./FileInput";

interface IFromPictureProps
	extends Pick<ComponentProps<typeof Button>, "size" | "variant" | "isCompact" | "disabledReason"> {
	/** What the button says. */
	label?: string;
	onPicture: (picture: File) => void;
}

/** Asks for a picture to take something from. */
export const FromPicture = ({
	label = "From a picture…",
	onPicture,
	...button
}: IFromPictureProps) => {
	const input = useRef<HTMLInputElement>(null);

	return (
		<>
			<Button
				{...button}
				disabled={Boolean(button.disabledReason)}
				icon="image"
				onClick={() => input.current?.click()}
			>
				{label}
			</Button>

			<FileInput ref={input} accept="image/*" onFile={onPicture} />
		</>
	);
};
