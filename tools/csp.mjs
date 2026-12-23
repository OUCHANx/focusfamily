/* The Content-Security-Policy line of index.html and admin.html: which addresses the page may load from and talk to.
   Nothing may come from another address than the app's own, except the Supabase project named in config.js.
   A script written into the page itself runs only when the policy holds its fingerprint (sha256), so markup that somebody
   smuggles into a name or a message can never run. The fingerprint changes with every change of the script:
   tools/fmt.mjs writes it anew (node tools/fmt.mjs) and `node tools/fmt.mjs --check` fails when it is old.
   A changed address in config.js needs the same step. A stale fingerprint = the page shows, but nothing works. */
import crypto from "crypto";

const META = /<meta http-equiv="Content-Security-Policy" content="[^"]*">/;
/* the content of every script that is written into the page (the import map counts too) */
const inline = html => [...html.matchAll(/<(style|script)([^>]*)>([\s\S]*?)<\/\1>/g)].filter(m => m[1] === "script" && !/\bsrc=/.test(m[2]) && !/ld\+json/.test(m[2])).map(m => m[3]);
const sha = s => `'sha256-${crypto.createHash("sha256").update(s.replace(/\r\n?/g, "\n"), "utf8").digest("base64")}'`;

export function policy(html, config) {
	const url = config.match(/supabaseUrl\s*:\s*["']([^"']+)["']/)?.[1],
		db = url ? new URL(url).origin : "",
		/* https only: the app asks the server in turns and keeps no standing line (wss) open */
		talk = db ? " " + db : "";
	return [
		"default-src 'self'",
		/* wasm-unsafe-eval: the unpacker of the 3D files is WebAssembly; it does not allow eval() */
		`script-src 'self' 'wasm-unsafe-eval' ${inline(html).map(sha).join(" ")}`,
		"style-src 'self' 'unsafe-inline'",
		"img-src 'self' data: blob:",
		"font-src 'self'",
		"media-src 'self' data: blob:",
		/* blob: is how three.js reads the pictures inside a 3D file */
		`connect-src 'self' data: blob:${talk}`,
		"worker-src 'self' blob:",
		"object-src 'none'",
		"frame-src 'none'",
		"base-uri 'self'",
		"form-action 'self'"
	].join("; ");
}
/* a page without the line stays as it is */
export const withPolicy = (html, config) => (META.test(html) ? html.replace(META, () => `<meta http-equiv="Content-Security-Policy" content="${policy(html, config)}">`) : html);
