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
 if(id.endsWith('/state.tsx')){
 code=code.replace('void fetch("/api/store",','void fetch("'+host+'/api/panel",')
 .replace('"/api/store" + query','(isPanel ? "'+host+'/api/panel" : "'+host+'/api/pages") + query')
 .replace('const res = await fetch(',`
 const isPanel = body?.action==="unlock" || !!access["X-Store-Access"];
 if(body?.action==="product"&&typeof body.image==="string"){
   if(body.image.startsWith("./public/p/"))body.image=body.image.slice(8);
   else if(body.image.startsWith("${host}/api/store?photo="))body.image=body.image.slice("${host}".length);
 }
 const res = await fetch(`)
 .replace('const data: any = await res.json()',`if(isPanel && res.status===401){panelGrant="";location.reload();throw Error("Session expired");}
 const data: any = await res.json()`)
 .replace('return data;',`
 const fix = (item:any) => { if(item?.image?.startsWith("/p/"))item.image="./public"+item.image;else if(item?.image?.startsWith("/api/"))item.image="${host}"+item.image; };
 data.products?.forEach(fix);
 if(data.products)data.panelMode="unlock";
 if(data.url?.startsWith("/api/"))data.url="${host}"+data.url;
 if(Array.isArray(data))data.forEach((o:any)=>o.items?.forEach(fix));
 return data;`);
 }
 if(id.endsWith('/account.tsx')){
 code=code.replace('const blocked = panel && panelMode === "none";','const blocked = false;')
 .replace(/\{blocked \? \([\s\S]*?\) : configure \? \(/,'{configure ? (')
 .replace("Enter your admin password. The panel locks when you leave or after 15 minutes.","Use your store admin password. The panel locks when you leave or after 15 minutes.");
 }
 if(id.endsWith('/admin.tsx')){
 code=code.replace('"/p/1.webp"','"./public/p/1.webp"').replace('"Store", "Project"','"Store"');
 }
 if(id.endsWith('/page.tsx')){
 code=code.replace('s.admin ? { ...s, admin: false,','s.admin ? { ...s, people:[], admin: false,')
 .replace('    lockPanel();','    lockPanel();')
 .replace('if (route.page !== "admin" && expiry.current) lockAdmin();','if (route.page !== "admin" && expiry.current) {lockAdmin();void refresh().catch(()=>{});}');
 code=code.replace('<header>', '<header><div style={{textAlign:"center",background:"#112955",color:"white",fontSize:12,padding:"5px 10px"}}>Independent college demo · Unaffiliated with Flipkart</div>');
 }
 return code;
 }
}],build:{outDir,emptyOutDir:true,assetsInlineLimit:200000,rollupOptions:{input:{store:'virtual:store'},output:{entryFileNames:'storefront.js',assetFileNames:'storefront.[ext]'}}}});
const js=await readFile(outDir+'/storefront.js','utf8');
if(!js.includes(host+'/api/pages')||!js.includes(host+'/api/panel')||js.includes('signin-with-chatgpt')||!js.includes('Independent college demo'))throw Error('Unexpected frontend build');
await writeFile(outDir+'/index.html',`<!doctype html>
<html lang="en-IN"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Flipkart Demo | Independent college project</title>
<meta name="robots" content="noindex">
<link rel="icon" href="./public/favicon.svg">
<link rel="stylesheet" href="./storefront.css">
<script type="module" src="./storefront.js?v=panel1"></script>
</head><body><div id="root"><p>Loading the demo store…</p></div></body></html>
`);

