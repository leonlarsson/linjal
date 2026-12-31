import { type ComponentProps, useRef } from "react";

import { Button } from "../kit";

interface IFromPictureProps extends Pick<ComponentProps<typeof Button>, "size" | "variant"> {
	onPicture: (picture: File) => void;
}

/** Asks for a picture to take something from. */
export const FromPicture = ({ onPicture, ...button }: IFromPictureProps) => {
	const input = useRef<HTMLInputElement>(null);

	return (
		<>
			<Button {...button} icon="image" onClick={() => input.current?.click()}>
				From a picture…
			</Button>

			<input
				ref={input}
				type="file"
				accept="image/*"
				hidden
				onChange={(event) => {
					const [picture] = event.target.files ?? [];
					event.target.value = "";

					if (picture) {
						onPicture(picture);
					}
				}}
			/>
		</>
	);
};
