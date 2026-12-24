// From the project root, run node build-pages.mjs after npm ci.
import {build} from 'vite';
import {writeFile,readFile,readdir} from 'node:fs/promises';
const host='https://swiftkart-plus.red-cosmos-2895.chatgpt.site';
const outDir='pages-dist';
await build({configFile:false,base:'./',publicDir:false,plugins:[{
 name:'github-pages-store',enforce:'pre',
 resolveId(id){if(id==='virtual:store')return '\\0store'},
 load(id){if(id==='\\0store')return `import {createRoot} from 'react-dom/client';import {createElement} from 'react';import Shop from '/app/page.tsx';import '/app/globals.css';createRoot(document.getElementById('root')).render(createElement(Shop))`},
 transform(code,id){
 if(!id.includes('/app/')||!id.endsWith('.tsx'))return;
 code=code.replaceAll('"/p/"','"./public/p/"').replaceAll('"/sale.webp"','"./public/sale.webp"').replaceAll('"/college-wordmark.webp"','"./public/college-wordmark.webp"').replaceAll('"/favicon.svg"','"./public/favicon.svg"');
 if(id.endsWith('/state.tsx'))code=code.replaceAll('"/api/store"',JSON.stringify(host+'/api/pages')).replace('return data;',`
 const fix = item => { if(item?.image?.startsWith("/p/"))item.image="./public"+item.image;else if(item?.image?.startsWith("/api/"))item.image="${host}"+item.image; };
 data.products?.forEach(fix);
 if(Array.isArray(data))data.forEach(o=>o.items?.forEach(fix));
 return data;`.replace('item =>','(item:any) =>').replace('o=>','(o:any)=>'));
 if(id.endsWith('/page.tsx')){
 code=code.replace('return admin ? <Admin /> : <Gate panel />;',`return <section className="panel pad"><h1>Store administration</h1><p>Use the secure owner panel to manage orders and payments.</p><a className="btn primary" href="${host}/#admin" target="_blank" rel="noopener noreferrer">Open owner panel</a></section>;`);
 code=code.replace('<header>', '<header><div style={{textAlign:"center",background:"#112955",color:"white",fontSize:12,padding:"5px 10px"}}>Independent college demo · Unaffiliated with Flipkart</div>');
 }
 return code;
 }
}],build:{outDir,emptyOutDir:true,assetsInlineLimit:200000,rollupOptions:{input:{store:'virtual:store'},output:{entryFileNames:'storefront.js',assetFileNames:'storefront.[ext]'}}}});
const js=await readFile(outDir+'/storefront.js','utf8');
if(!js.includes(host+'/api/pages')||js.includes('signin-with-chatgpt')||!js.includes('Independent college demo'))throw Error('Unexpected frontend build');
await writeFile(outDir+'/index.html',`<!doctype html>
<html lang="en-IN"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Flipkart Demo | Independent college project</title>
<meta name="robots" content="noindex">
<link rel="icon" href="./public/favicon.svg">
<link rel="stylesheet" href="./storefront.css">
<script type="module" src="./storefront.js"></script>
</head><body><div id="root"><p>Loading the demo store…</p></div></body></html>
`);
