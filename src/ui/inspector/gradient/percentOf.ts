/** A place on a gradient in words, to a tenth of a percent. */
export const percentOf = (offset: number) => `${Math.round(offset * 1000) / 10}%`;
