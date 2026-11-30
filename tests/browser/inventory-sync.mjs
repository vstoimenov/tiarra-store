// Actual inventory/editor/storefront components with isolated API fixtures; no production writes.
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {mkdtemp,readFile,rm} from 'node:fs/promises'
import {existsSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {createServer} from 'node:http'
import {chromium,expect} from '@playwright/test'
const require=createRequire(import.meta.url),{build}=require(require.resolve('esbuild',{paths:[require.resolve('tsx')]}))
const root=fileURLToPath(new URL('../../',import.meta.url)),folder=await mkdtemp(join(tmpdir(),'tiarra-inventory-sync-'))
const server=createServer(async(req,res)=>{const file=req.url==='/bundle.js'?'bundle.js':req.url==='/bundle.css'?'bundle.css':null;res.setHeader('Content-Type',file?.endsWith('.js')?'text/javascript':file?'text/css':'text/html');res.end(file?await readFile(join(folder,file)):'<!doctype html><html lang="bg"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/bundle.css"><style>*{box-sizing:border-box}body{margin:0;padding:12px;font-family:Arial}input,button{font:inherit}</style><div id="root"></div><script src="/bundle.js"></script></html>')})
let browser
try{
 await build({stdin:{contents:`import React from 'react';import {createRoot} from 'react-dom/client';import {InventoryAdmin} from '${root}components/admin/InventoryAdmin';import {ProductsAdmin} from '${root}components/admin/ProductsAdmin';import {ProductView} from '${root}components/product/ProductView';import {ProductCard} from '${root}components/product/ProductCard';import {StorefrontChrome} from '${root}components/layout/StorefrontChrome';import {CartRecommendations} from '${root}components/cart/CartRecommendations';import {OrderThankYou} from '${root}components/cart/OrderThankYou';
 const originalScroll=window.scrollTo;window.scrollCount=0;window.scrollTo=(...args)=>{window.scrollCount++;originalScroll.apply(window,args)};const id='11111111-1111-4111-8111-111111111111';window.serverItems=[{id:'22222222-2222-4222-8222-222222222222',productId:id,slug:'wax',title:'Вакса',variantName:'M1',stock:2,kind:'variant'},{id:'33333333-3333-4333-8333-333333333333',productId:id,slug:'wax',title:'Вакса',variantName:'M2',stock:4,kind:'variant'}];
 window.adminProduct=()=>({id,slug:'wax',title:'Вакса',brand:'NISH MAN',gender:'unisex',price:10.5,compareAtPrice:null,stock:null,descriptionHtml:'',perfume:null,hidden:false,updatedAt:'revision',categoryIds:['44444444-4444-4444-8444-444444444444'],images:[],variants:window.serverItems.map(item=>({id:item.id,name:item.variantName,stock:item.stock,price:10.5,compareAtPrice:null}))});
 function App(){const [items,setItems]=React.useState(()=>structuredClone(window.serverItems));window.refreshMock=()=>{window.refreshes=(window.refreshes??0)+1;setItems(structuredClone(window.serverItems))};const mode=new URLSearchParams(location.search).get('mode');const variants=window.suppressVariants?[]:items.map((item,index)=>({id:item.id,name:item.variantName,stock:item.stock,price:10.5,compareAtPrice:null,sku:'',imagePath:null,position:index}));const stock=window.simpleStock??2;const product={id,slug:'wax',title:'Вакса',brand:'NISH MAN',gender:'unisex',price:10.5,compareAtPrice:null,stock,inStock:variants.length?variants.some(v=>v.stock===null||v.stock>0):stock>0,hasVariants:!!variants.length,categorySlugs:[],createdAt:'2026-11-30T00:00:00Z',variants,images:[],categories:[],descriptionHtml:'',perfume:null,optionName:'Вид'};return <StorefrontChrome theme="classic" header={null} footer={null} analytics={null}>{mode==='public'?<><div id="card"><ProductCard card={product}/></div><ProductView product={product} breadcrumbs={null}/></>:mode==='recommendations'?<><CartRecommendations items={[{productId:id}]} onAdded={()=>{}}/><OrderThankYou order={{number:'LOCAL-TEST',total:10,courier:'econt',delivery:'Тестов адрес',items:[]}}/></>:mode==='editor'?<ProductsAdmin initialProducts={[window.adminProduct()]} categories={[{id:'44444444-4444-4444-8444-444444444444',name:'Коса'}]}/>:<InventoryAdmin initialItems={items}/>}</StorefrontChrome>};createRoot(document.getElementById('root')).render(<App/>);`,loader:'tsx',resolveDir:root},bundle:true,jsx:'automatic',tsconfig:join(root,'tsconfig.json'),outfile:join(folder,'bundle.js'),define:{'process.env.NODE_ENV':'"test"'},alias:{react:join(root,'node_modules/react'),'@':root},plugins:[{name:'next-fixture',setup(build){build.onResolve({filter:/^next\/(link|navigation)$/},args=>({path:args.path,namespace:'fixture'}));build.onLoad({filter:/.*/,namespace:'fixture'},args=>({contents:args.path==='next/navigation'?"const router={refresh(){window.refreshMock()}};export function useRouter(){return router};export function usePathname(){return new URLSearchParams(location.search).get('mode')==='public'?'/store/wax':'/admin/inventory'}":"import React from 'react';export default function Link({href,children,...props}){return <a href={href} {...props}>{children}</a>}",loader:'jsx',resolveDir:root}))}}]})
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));browser=await chromium.launch({executablePath:existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined,args:['--no-sandbox']})
 const base=`http://127.0.0.1:${server.address().port}`
 for(const width of [390,1280]){
  const context=await browser.newContext({viewport:{width,height:900}}),page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message))
  await page.clock.install()
  let payload
  await page.route('**/api/admin/inventory',async route=>{payload=route.request().postDataJSON();const current=await page.evaluate(id=>window.serverItems.find(item=>item.id===id).stock,payload.id);if(current!==payload.stock&&current!==payload.expectedStock)return route.fulfill({status:409,json:{error:'Наличността е променена.',currentStock:current}});await page.evaluate(p=>window.serverItems.find(item=>item.id===p.id).stock=p.stock,payload);return route.fulfill({json:{ok:true,stock:payload.stock}})})
  await page.goto(base)
  const input=name=>page.getByRole('spinbutton',{name:`Наличност за Вакса ${name}`,exact:true})
  await expect(input('M1')).toHaveValue('2')
  await page.evaluate(()=>window.serverItems[0].stock=1);await page.clock.runFor(30_001);await expect(input('M1')).toHaveValue('1')
  await input('M2').fill('7');await page.evaluate(()=>window.serverItems[1].stock=3);await page.clock.runFor(30_001);await expect(input('M2')).toHaveValue('7')
  const row=input('M2').locator('xpath=../..');await row.getByRole('button',{name:'Запази',exact:true}).click()
  await expect(row.getByRole('alert')).toHaveText('Наличността е променена.');assert.equal(payload.expectedStock,4);await expect(input('M2')).toHaveValue('7')
  await row.getByRole('button',{name:'Зареди актуалната: 3',exact:true}).click();await expect(input('M2')).toHaveValue('3');await input('M2').fill('5');await row.getByRole('button',{name:'Запази',exact:true}).click();await expect(row.getByRole('button',{name:'Запази',exact:true})).toBeDisabled();assert.equal(payload.expectedStock,3)
  await page.evaluate(()=>{window.serverItems[0].stock=0;window.dispatchEvent(new Event('focus'))});await expect(input('M1')).toHaveValue('0')
  await page.getByRole('checkbox',{name:/Само с ниска/}).check();await expect(input('M1')).toBeVisible();await expect(input('M2')).toHaveCount(0)
  await page.evaluate(()=>window.serverItems[0].stock=null);await page.clock.runFor(30_001);await expect(input('M1')).toHaveCount(0);await page.getByRole('checkbox',{name:/Само с ниска/}).uncheck();await expect(input('M1')).toHaveValue('')
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+2),false)
  // Public pages refresh stock; the selected sold-out variant cannot be bought.
  await page.goto(base+'?mode=public');const buy=page.getByTestId('buybox')
  await expect(buy.getByRole('radio',{name:'M1',exact:true})).toBeChecked()
  await page.evaluate(()=>window.serverItems[0].stock=0);await page.clock.runFor(30_001);await expect(buy.getByRole('button',{name:'Изчерпан',exact:true})).toBeDisabled()
  await buy.getByRole('radio',{name:'M2',exact:true}).check();await buy.getByRole('spinbutton',{name:'Количество'}).fill('4')
  await page.evaluate(()=>window.serverItems[1].stock=1);await page.clock.runFor(30_001);await expect(buy.getByRole('spinbutton',{name:'Количество'})).toHaveValue('1')
  await page.evaluate(()=>window.serverItems[1].stock=0);await page.clock.runFor(30_001);await expect(page.locator('#card')).toContainText('Изчерпан')
  await page.evaluate(()=>{window.suppressVariants=true;window.simpleStock=150;window.refreshMock()});await expect(buy.getByRole('spinbutton',{name:'Количество'})).toHaveAttribute('max','99')
  await buy.getByRole('spinbutton',{name:'Количество'}).fill('100');await buy.getByRole('spinbutton',{name:'Количество'}).blur();await expect(buy.getByRole('spinbutton',{name:'Количество'})).toHaveValue('99')
  await page.evaluate(()=>{window.suppressVariants=false;window.serverItems[0].stock=3;window.serverItems[0].id='55555555-5555-4555-8555-555555555555';window.serverItems[1].id='66666666-6666-4666-8666-666666666666';window.refreshMock()});await expect(buy.getByRole('radio',{name:'M1',exact:true})).toBeChecked()
  const beforeOffline=await page.evaluate(()=>window.refreshes);await context.setOffline(true);await page.clock.runFor(30_001);assert.equal(await page.evaluate(()=>window.refreshes),beforeOffline);await context.setOffline(false);await expect.poll(()=>page.evaluate(()=>window.refreshes)).toBeGreaterThan(beforeOffline)
  // A list refresh started before editing must not replace the quantity snapshot used for saving.
  let release,started;const held=new Promise(resolve=>{release=resolve}),requested=new Promise(resolve=>{started=resolve})
  await page.route('**/api/admin/products/list',async route=>{started();await held;await route.fulfill({json:{products:[await page.evaluate(()=>window.adminProduct())]}})})
  await page.route('**/api/admin/products',route=>{payload=route.request().postDataJSON();return route.fulfill({status:500,json:{error:'Тестов отказ'}})})
  await page.goto(base+'?mode=editor');await page.evaluate(()=>window.dispatchEvent(new Event('focus')));await requested
  await page.getByRole('button',{name:'Редактирай',exact:true}).click();await page.getByRole('textbox',{name:'Име на продукта',exact:true}).fill('Ново име')
  await page.evaluate(()=>window.serverItems[0].stock=1);release();await page.waitForLoadState('networkidle')
  await page.getByRole('button',{name:'Запази промените',exact:true}).click();await expect(page.getByText('Тестов отказ',{exact:true}).first()).toBeVisible()
  assert.equal(payload.variants[0].stock,2);assert.equal(payload.variants[0].expectedStock,2)
  let available=true
  await page.route('**/api/orders/bumps',route=>route.fulfill({json:{bumps:available?[{productId:'99999999-9999-4999-8999-999999999999',slug:'addon',title:'Допълнение',imagePath:null,unitPrice:5}]:[]}}))
  await page.route('**/api/checkout/recommendations',route=>route.fulfill({json:{cards:available?[{slug:'other',title:'Друг продукт',brand:null,gender:'unisex',price:5,compareAtPrice:null,inStock:true,hasVariants:false,imagePath:null,categorySlugs:[],createdAt:'2026-11-30'}]:[]}}))
  await page.goto(base+'?mode=recommendations');await expect(page.getByRole('button',{name:'Добави Допълнение',exact:true})).toBeVisible();await expect(page.getByRole('heading',{name:'Друг продукт',exact:true})).toBeVisible()
  const scrollCount=await page.evaluate(()=>window.scrollCount);available=false;await page.clock.runFor(30_001)
  await expect(page.getByRole('button',{name:'Добави Допълнение',exact:true})).toHaveCount(0);await expect(page.getByRole('heading',{name:'Друг продукт',exact:true})).toHaveCount(0);assert.equal(await page.evaluate(()=>window.scrollCount),scrollCount)
  assert.deepEqual(errors,[]);console.log(`PASS ${width}px: live stock, dirty drafts, conflict/retry, zero/unlimited, public sold-out state, limit 99 and editor snapshot race`);await context.close()
 }
}finally{await browser?.close();await new Promise(resolve=>server.close(resolve));await rm(folder,{recursive:true,force:true})}
