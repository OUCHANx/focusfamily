/* Layout of index.html, admin.html and of the program in js/app/: one statement or declaration per line, so changes are easy to read and to merge.
     node fmt.mjs            re-print them in place
     node fmt.mjs --check    change nothing; exit 1 when one is not in this layout
     node fmt.mjs in out     re-print one file into another
   Only spaces and line breaks change. After printing, the old and the new code are both stripped of white space
   (esbuild) and compared; the tool stops without writing when they differ. The HTML itself is not touched, except for the
   Content-Security-Policy line, which holds a fingerprint of the script and is written anew (tools/csp.mjs), and the
   addresses of the app's own files, which hold a fingerprint of their content (tools/files.mjs). In js/app/ it also writes what each
   part takes from the others and gives to them (tools/parts.mjs). */
import fs from 'fs';import path from 'path';import {fileURLToPath} from 'url';import * as prettier from 'prettier';import * as esbuild from 'esbuild';import {withPolicy} from './csp.mjs';import {withFiles} from './files.mjs';import {linked} from './parts.mjs';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..'),CONFIG=()=>fs.readFileSync(path.join(ROOT,'config.js'),'utf8'),STYLES=['js/app/app.css'];

/* CSS: a line break after "{", ";" and "}" and tabs for depth. No token of a rule is changed. */
function cssBreak(c){
  let o='',d=0,par=0,q=null,i=0;const n=c.length,ind=k=>'\t'.repeat(Math.max(0,k)),ws=()=>{while(i<n&&/\s/.test(c[i]))i++};
  ws();
  while(i<n){const ch=c[i];
    if(q){o+=ch;if(ch==='\\'){o+=c[i+1]??'';i+=2;continue}if(ch===q)q=null;i++;continue}
    if(ch==='/'&&c[i+1]==='*'){const e=c.indexOf('*/',i+2),end=e<0?n:e+2;o+=c.slice(i,end);i=end;
      if(par===0){const at=i;ws();if(i>at||i>=n)o+='\n'+ind(d)}continue}
    if(ch==='"'||ch==="'"){q=ch;o+=ch;i++;continue}
    if(ch==='('){par++;o+=ch;i++;continue}
    if(ch===')'){par=Math.max(0,par-1);o+=ch;i++;continue}
    if(par===0&&ch==='{'){d++;o=o.replace(/[ \t]+$/,'')+'{\n'+ind(d);i++;ws();continue}
    if(par===0&&ch===';'){o+=';\n'+ind(d);i++;ws();continue}
    if(par===0&&ch==='}'){d--;o=o.replace(/[ \t\n]+$/,'');
      /* a custom property keeps every character of its value, so its closing brace stays on the same line */
      const last=o.slice(Math.max(o.lastIndexOf(';'),o.lastIndexOf('{'),o.lastIndexOf('}'))+1).trim();
      o+=(last.startsWith('--')?'':'\n'+ind(d))+'}\n'+ind(d);i++;ws();continue}
    o+=ch;i++}
  return o.replace(/[ \t]+\n/g,'\n').replace(/[ \t\n]+$/,'')+'\n'}

const JS={parser:'babel',useTabs:true,printWidth:110,semi:true,singleQuote:false,quoteProps:'preserve',arrowParens:'avoid',trailingComma:'none',bracketSpacing:false};
const strip=async(code,kind)=>(await esbuild.transform(code,{loader:kind,minifyWhitespace:true,charset:'utf8',legalComments:'inline',target:'esnext',...(kind==='js'?{format:'esm'}:{})})).code;

export async function layout(src){
  const re=/<(style|script)([^>]*)>([\s\S]*?)<\/\1>/g;let out='',last=0,m;
  while((m=re.exec(src))){const [all,tag,attrs,body]=m;out+=src.slice(last,m.index);last=m.index+all.length;
    const kind=tag==='style'?'css':/\bsrc=/.test(attrs)||!body.trim()?null:/type="(importmap|application\/(ld\+)?json)"/.test(attrs)?'json':'js';
    if(!kind){out+=all;continue}
    const fm=kind==='css'?cssBreak(body):await prettier.format(body,kind==='json'?{parser:'json',useTabs:true,printWidth:110}:JS);
    const same=kind==='json'?JSON.stringify(JSON.parse(body))===JSON.stringify(JSON.parse(fm)):await strip(body,kind)===await strip(fm,kind);
    if(!same)throw new Error(`the layout tool would change the meaning of <${tag}${attrs}>; nothing was written`);
    out+=`<${tag}${attrs}>\n${fm}</${tag}>`}
  return withPolicy(out+src.slice(last),CONFIG())}

/* the parts of the program and their style sheet: {file: how it should look} */
async function parts(){
  const out={},same=async(f,a,b,kind)=>{if(await strip(a,kind)!==await strip(b,kind))throw new Error(`the layout tool would change the meaning of ${f}; nothing was written`);return b};
  for(const[f,p]of Object.entries(await linked(ROOT)))out[f]=p.head+p.links+await same(f,p.body,await prettier.format(p.body,JS),'js');
  for(const f of STYLES){const p=path.join(ROOT,f);if(fs.existsSync(p)){const c=fs.readFileSync(p,'utf8');out[f]=await same(f,c,cssBreak(c),'css')}}
  return out}

if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const a=process.argv.slice(2);
  if(a.length===2&&!a[0].startsWith('--')){fs.writeFileSync(a[1],await layout(fs.readFileSync(a[0],'utf8')));console.log(a[1])}
  else{let bad=0;
    for(const[f,out]of Object.entries(await parts())){const p=path.join(ROOT,f);if(fs.readFileSync(p,'utf8')===out)continue;
      if(a[0]==='--check'){bad++;console.log(f+': not in the project layout, or its lists are old (run: node tools/fmt.mjs)')}else{fs.writeFileSync(p,out);console.log(f+': re-printed')}}
    for(const f of['index.html','admin.html']){const p=path.join(ROOT,f),src=fs.readFileSync(p,'utf8'),out=await layout(withFiles(src));
      if(src===out)console.log(f+': ok');else if(a[0]==='--check'){bad++;
        /* only spaces and line breaks, or something the browser would refuse? */
        const marks=withPolicy(withFiles(src),CONFIG())===src;
        console.log(f+(marks?': not in the project layout, only spaces and line breaks (run: node tools/fmt.mjs)':': the policy line or a file address is old (run: node tools/fmt.mjs)'))}else{fs.writeFileSync(p,out);console.log(f+': re-printed')}}
    process.exit(bad?1:0)}}
