import { formatForDisplay } from "@tanstack/react-hotkeys";

export const keys = (hotkey: Parameters<typeof formatForDisplay>[0]) => formatForDisplay(hotkey);
