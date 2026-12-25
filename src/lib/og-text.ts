/** Text for share images, which can't be drawn at all if there's Arabic in them (the drawing library doesn't support its joined letters). */
const ARABIC = /[\u0600-\u06ff\u0750-\u077f\u0870-\u08ff\ufb50-\ufdff\ufe70-\ufeff]+/g;

export const drawable = (s: string): string => (s.search(ARABIC) < 0 ? s : s.replace(ARABIC, " ").replace(/\s+/g, " ").replace(/(^|\s)[-–—,·()]+(?=\s|$)/g, "$1").trim());
