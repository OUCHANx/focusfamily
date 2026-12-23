/* Which texts does a program put on the screen by itself, without the dictionary? For dictcheck.mjs.
   shown(page) gives {n, text, what} for everything written in the program that reaches a student's eyes or a screen reader:
     x.textContent = "…", .title, .ariaLabel …     setAttribute("aria-label", …)     append("…"), new Option("…")
     fillText("…") on the signs of the 3D world    and pieces of HTML: the words between the tags and in aria-label, placeholder, title, alt
   Conditions, joined texts, lists with .map(…), constants, parameters and ${…} are followed to the words they hold (source.mjs).
   "*" is a part that only exists at run time. What t("key") says is checked in the dictionary itself. */
import {strings, results, text, TAG} from "./source.mjs";

/* a value that comes from far away (a record, an answer of the server) is not followed for ever */
const MOST = 3000;
const SET = /^(textContent|innerText|title|alt|placeholder|ariaLabel|ariaDescription|ariaRoleDescription|ariaValueText)$/,
	HTML = /^(innerHTML|outerHTML)$/,
	ATTR = "aria-label|aria-description|aria-roledescription|aria-valuetext|title|placeholder|alt",
	NAMED = new RegExp(`(?:^|[\\s"'\\u0002])(${ATTR})=(?:"([^"]*)"|'([^']*)'|([^\\s>"']+))`, "g"),
	DRAW = /^(fillText|strokeText)$/,
	ADD = /^(append|prepend|before|after|replaceWith|replaceChildren|createTextNode)$/,
	/* the same words come out again */
	SAME = /^(join|trim|toUpperCase|replace|replaceAll|slice|concat|filter|reverse|padStart|padEnd|toString)$/,
	FN = /^(ArrowFunction|Function)Expression$/;

export function shown(page) {
	const out = [],
		done = new Set(),
		say = (n, s, what) => out.push({n, text: s.replace(/&\w+;|&#\d+;/g, " ").replace(/\u0001\d+\u0002/g, "*"), what}),
		/* "a" + x + "b" and `a${x}b` alike: the fixed parts and the expressions between them */
		pieces = n => {
			if (n.type === "StringLiteral") return [[n.value], []];
			if (n.type === "TemplateLiteral") return [n.quasis.map(q => q.value.cooked), n.expressions];
			if (n.type !== "BinaryExpression" || n.operator !== "+") return [["", ""], [n]];
			const [a, x] = pieces(n.left),
				[b, y] = pieces(n.right);
			return [[...a.slice(0, -1), a.at(-1) + b[0], ...b.slice(1)], [...x, ...y]];
		},
		glue = parts => parts.map((p, i) => p + (i < parts.length - 1 ? `\u0001${i}\u0002` : "")).join("");
	/* every word an expression can bring along; a piece of HTML in it is looked at where it is written */
	function value(e, what) {
		switch (e.type) {
			case "ParenthesizedExpression":
				return value(e.expression, what);
			case "ConditionalExpression":
				return value(e.consequent, what), value(e.alternate, what);
			case "LogicalExpression":
				return e.operator === "&&" || value(e.left, what), value(e.right, what);
			case "StringLiteral":
			case "TemplateLiteral":
			case "BinaryExpression": {
				const [parts, holes] = pieces(e);
				if (holes[0] === e || parts.some(p => TAG.test(p))) return;
				say(e, glue(parts), what);
				for (const h of holes) value(h, what);
				return;
			}
			case "CallExpression":
			case "OptionalCallExpression": {
				const c = e.callee,
					a = e.arguments[0],
					k = /MemberExpression$/.test(c.type) && !c.computed && c.property.name;
				if (c.name === "t" || c.name === "ic") return;
				if (/^(esc|String)$/.test(c.name) && a) return value(a, what);
				if (/^(map|flatMap)$/.test(k) && a && FN.test(a.type)) return results(a).forEach(r => value(r, what));
				if (k && SAME.test(k)) return value(c.object, what);
				break;
			}
			case "ArrayExpression":
				return e.elements.forEach(x => x && x.type !== "SpreadElement" && value(x, what));
		}
		for (const x of strings(page, e, false, MOST)) say(e, x.text ?? x.any, what);
	}
	const named = (s, n, holes) => {
		for (const m of s.matchAll(NAMED)) {
			const v = m[2] ?? m[3] ?? m[4];
			say(n, v, m[1]);
			for (const h of v.matchAll(/\u0001(\d+)\u0002/g)) value(holes[+h[1]], m[1]);
		}
	};
	function markup(n) {
		const [parts, holes] = pieces(n),
			whole = glue(parts),
			/* the piece may begin inside a tag: ' class="x">…' */
			from = /^[^<]*>/.test(whole) ? "<x " + whole : whole,
			/* a comment, a style, or a tag; what stands in quotation marks may hold a ">" */
			tags = /<!--[\s\S]*?(?:-->|$)|<(style|script)\b[\s\S]*?(?:<\/\1>|$)|<\/?[a-zA-Z\u0001](?:"[^"]*"|'[^']*'|[^"'>])*(?:>|$)/g;
		for (const [tag] of from.matchAll(tags)) named(tag, n, holes);
		for (const s of from.replace(tags, "\u0003").split("\u0003")) {
			say(n, s, "HTML");
			for (const h of s.matchAll(/\u0001(\d+)\u0002/g)) value(holes[+h[1]], "HTML");
		}
	}
	for (const n of page.nodes) {
		if (n.type === "AssignmentExpression" && !n.left.computed && /^(=|\+=)$/.test(n.operator)) {
			const k = n.left.property?.name;
			/* the text of a <style> is no text */
			if ((SET.test(k) && !/(^|\.)(style|css)\w*$/i.test(text(n.left.object))) || HTML.test(k)) value(n.right, k);
		} else if (/^(Optional)?CallExpression$/.test(n.type) && /MemberExpression$/.test(n.callee.type) && !n.callee.computed) {
			const k = n.callee.property.name,
				a = n.arguments;
			if (k === "setAttribute" && a[1] && new RegExp(`^(${ATTR})$`).test(a[0].value)) value(a[1], a[0].value);
			else if (DRAW.test(k) && a[0]) value(a[0], "a sign");
			else if (ADD.test(k)) for (const x of a) x.type !== "SpreadElement" && value(x, k);
			else if (k === "insertAdjacentHTML" && a[1]) value(a[1], "HTML");
		} else if (n.type === "NewExpression" && n.callee.name === "Option" && n.arguments[0]) value(n.arguments[0], "Option");
		else if (/^(StringLiteral|TemplateLiteral|BinaryExpression)$/.test(n.type) && !done.has(n)) {
			const [parts, holes] = pieces(n);
			if (holes[0] === n) continue;
			/* the parts of "a" + x + "b" belong to the whole */
			for (const go = [n]; go.length; ) {
				const x = go.pop();
				if (x.type === "BinaryExpression" && x.operator === "+") go.push(x.left, x.right);
				done.add(x);
			}
			if (parts.some(p => TAG.test(p))) markup(n);
			else named(glue(parts), n, holes);
		}
	}
	return out;
}
