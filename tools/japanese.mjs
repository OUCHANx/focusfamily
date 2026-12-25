/* What may stand on the screen in Latin letters. The one list for check.mjs (what is seen on every screen) and dictcheck.mjs (what is written in the files).
   Names: allowed everywhere. Words: short forms that Japanese texts use as they are; only inside a Japanese text ("SNSのID"), never alone on a button. */
export const NAMES = ["ouchanx.github.io/focusfamily" /* the address, on the picture of 絵にする (js/share.js) */, "Focusfamily"],
	WORDS = ["SNS", "ID", "URL", "iPhone", "Android", "数学Ⅱ・B・C", "Ⅰ・A"];
const src = l => l.map(w => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|");
/* as texts, so that check.mjs can hand them to the page in the browser */
export const RULE = {names: `(?:${src(NAMES)})`, words: `(?<![A-Za-z])(?:${src(WORDS)})(?![A-Za-z])`, japanese: "[\\u3040-\\u30ff\\u4e00-\\u9fff]"};
/* is there English in this text? (check.mjs runs this function inside the page: it uses nothing from outside) */
export const english = (text, R) => {
	let s = text.replace(new RegExp(R.names, "g"), "").replace(/\.(?:ics|json|png|csv)$/, ""); /* the ending of a file name */
	if (new RegExp(R.japanese).test(s)) s = s.replace(new RegExp(R.words, "g"), "");
	return /[A-Za-z]/.test(s);
};
/* texts written directly into the code of a page: signs in the 3D world and names for the screen reader */
export function writtenEnglish(page) {
	const bad = [];
	for (const m of page.matchAll(/fillText\(\s*(["'`])([^"'`]*)\1/g)) if (english(m[2], RULE)) bad.push(`3D sign text in English: ${m[2]}`);
	for (const m of page.matchAll(/\b(aria-label|placeholder|title|alt)="([^"$]*)"/g)) if (english(m[2], RULE)) bad.push(`${m[1]} in English: ${m[2]}`);
	return bad;
}
