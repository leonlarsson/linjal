import type { RefObject } from "react";

interface IFileInputProps {
	ref: RefObject<HTMLInputElement | null>;
	/** What kind of file, as a browser has it: `image/*`. */
	accept: string;
	onFile: (file: File) => void;
}

/** Asks for a file once the button that has hold of it is pressed. */
export const FileInput = ({ ref, accept, onFile }: IFileInputProps) => (
	<input
		ref={ref}
		type="file"
		accept={accept}
		hidden
		onChange={(event) => {
			const [file] = event.target.files ?? [];
			// The same one can be asked for again.
			event.target.value = "";

			if (file) {
				onFile(file);
			}
		}}
	/>
);
