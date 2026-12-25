/** Takes a link that's been opened off the address, or it would be opened again. */
export const forgetHash = () => {
	if (window.location.hash) {
		window.history.replaceState(window.history.state, "", window.location.pathname);
	}
};
