/** How long a file that's been handed to the browser's print window is kept, in ms. */
const KEPT_FOR = 10 * 60 * 1000;

/**
 * Opens the browser's own print window on a PDF, from a frame that's out of sight.
 * So the page stays as it is.
 * A browser that won't print from there shows the file in a tab instead.
 */
export const printPdf = (file: Blob) =>
	new Promise<void>((resolve) => {
		const address = URL.createObjectURL(file);
		const frame = document.createElement("iframe");
		// Out of sight and not `display: none`, which some browsers print as nothing.
		Object.assign(frame.style, {
			position: "fixed",
			left: "-10000px",
			width: "1px",
			height: "1px",
			border: "0",
		});
		frame.title = "Print";
		frame.src = address;
		frame.onload = () => {
			try {
				frame.contentWindow?.focus();
				frame.contentWindow?.print();
			} catch {
				window.open(address, "_blank");
			}

			resolve();
		};
		document.body.append(frame);
		// Nothing says when a print window has been closed, so it's cleared away long after.
		setTimeout(() => {
			frame.remove();
			URL.revokeObjectURL(address);
		}, KEPT_FOR);
	});
