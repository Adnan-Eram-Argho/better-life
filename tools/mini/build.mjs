/**
 * মিনির 3D পাতা বানায়: npm run mini
 *  - src/ui/cat/miniHtml.ts : অ্যাপের জন্য (স্বচ্ছ পেছন, বাটন ছাড়া)
 *  - docs/mini.html          : ওয়েবসাইটের জন্য, একই পাতা
 *  - design/mini3d.html     : ব্রাউজারে দেখার নমুনা
 */
import { build } from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, '..', '..');

async function bundle(app) {
  const r = await build({
    entryPoints: [path.join(here, 'cat.js')],
    bundle: true,
    minify: true,
    write: false,
    format: 'iife',
    target: 'es2020',
    legalComments: 'none',
    charset: 'utf8',
    define: { APP: String(app) },
  });
  return r.outputFiles[0].text.replaceAll('</script', '<\\/script');
}

const base = `*{margin:0;box-sizing:border-box;-webkit-tap-highlight-color:transparent}html,body{height:100%;overflow:hidden}
#cat{position:relative;touch-action:none;user-select:none;-webkit-user-select:none}canvas{display:block;touch-action:none}
.h{position:absolute;pointer-events:none;animation:u 1.2s ease-out forwards}@keyframes u{to{transform:translateY(-110px) rotate(14deg) scale(1.3);opacity:0}}
.z{color:#dfe6ff;font:700 18px sans-serif;animation:zz 2.6s ease-out forwards}@keyframes zz{0%{opacity:0}20%{opacity:.9}to{transform:translate(34px,-74px) rotate(16deg) scale(1.5);opacity:0}}`;
// কোনো কিছু নেটে যাওয়া-আসা বন্ধ
const csp = `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:">`;
// WebGL না চললে অ্যাপ স্থির ছবিতে ফেরে
const guard = `onerror=()=>{const t='{"broken":1}';window.ReactNativeWebView?ReactNativeWebView.postMessage(t):parent!==window&&parent.postMessage('mini:'+t,'*')};`;
const page = (css, js) =>
  `<!DOCTYPE html><html lang="bn"><head><meta charset="utf-8">${csp}<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no"><title>মিনি</title><style>${base}${css}</style></head><body><div id="say"></div><div id="cat" role="img" aria-label="মিনি বিড়াল"></div><nav></nav><script>${guard}</script><script>${js}</script></body></html>`;

const appCss = `body{background:transparent}#say,nav{display:none}#cat{width:100%;height:100%}`;
const demoCss = `body{background:linear-gradient(#141d40,#3a4d8c);color:#f0f2ff;font-family:"Hind Siliguri","Nirmala UI",sans-serif;display:flex;flex-direction:column;align-items:center;padding:18px 12px;gap:8px;text-align:center}#say{font-size:21px;font-weight:600;min-height:34px}#cat{flex:1;width:min(100%,620px);min-height:0}nav{display:flex;flex-wrap:wrap;gap:8px;justify-content:center}button{border:0;border-radius:99px;padding:11px 17px;font:600 16px "Hind Siliguri","Nirmala UI",sans-serif;background:#1a2345;color:#f0f2ff}#feed{background:#ffc94d;color:#2b1c00;font-size:18px;padding:13px 30px;margin-bottom:4px}button.on{background:#93a5ff;color:#0c1538}`;

const [appJs, demoJs] = await Promise.all([bundle(true), bundle(false)]);
const html = page(appCss, appJs);
fs.writeFileSync(
  path.join(root, 'src/ui/cat/miniHtml.ts'),
  `/* eslint-disable */\n// নিজে থেকে বানানো ফাইল, হাতে বদলিও না: tools/mini/cat.js বদলে npm run mini চালাও\nexport const MINI_HTML: string = ${JSON.stringify(html)};\n`
);
fs.writeFileSync(path.join(root, 'docs/mini.html'), html); // ওয়েবসাইটের মিনি
fs.mkdirSync(path.join(root, 'design'), { recursive: true });
fs.writeFileSync(path.join(root, 'design/mini3d.html'), page(demoCss, demoJs));
console.log('miniHtml', Math.round(html.length / 1024), 'KB');
