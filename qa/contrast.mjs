import { chromium } from 'playwright';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
const __dirname = dirname(fileURLToPath(import.meta.url));
const URL = 'file://' + join(__dirname, '..', 'index.html');
const lin = c => { c/=255; return c<=0.03928 ? c/12.92 : Math.pow((c+0.055)/1.055,2.4); };
const L = ([r,g,b]) => 0.2126*lin(r)+0.7152*lin(g)+0.0722*lin(b);
const ratio = (a,b)=>{const la=L(a),lb=L(b);const [hi,lo]=la>lb?[la,lb]:[lb,la];return +((hi+0.05)/(lo+0.05)).toFixed(2);};
const INK=[245,247,255], MUTED=[166,174,192];
const browser = await chromium.launch();
const results={};
for (const [name,vp] of Object.entries({desktop:{width:1440,height:900},mobile:{width:390,height:844}})){
  const ctx=await browser.newContext({viewport:vp,deviceScaleFactor:1});
  const page=await ctx.newPage();
  await page.goto(URL,{waitUntil:'load'});
  await page.waitForTimeout(2600);
  // get sample boxes for text regions
  const boxes = await page.evaluate(()=>{
    const reg=(s)=>{const e=document.querySelector(s);const r=e.getBoundingClientRect();const pts=[];const n=6;for(let i=1;i<=n;i++){pts.push([Math.round(r.left+r.width*(i/(n+1))),Math.round(r.top+r.height/2)]);}return pts;};
    return {subtitle:reg('.subtitle'),headline:reg('.headline .line'),chip:reg('.footer .chip')};
  });
  // Hide only the foreground TEXT so we read the true background behind each
  // glyph — which legitimately includes the .stage::before legibility scrim
  // (a background layer). Hiding the whole .stage would also hide the scrim and
  // misreport contrast as if the bare aurora were behind the text.
  await page.addStyleTag({content:'.kicker,.headline,.accent-line,.subtitle,.footer{visibility:hidden!important}'});
  await page.waitForTimeout(50);
  const shot = (await page.screenshot()).toString('base64');
  const sampled = await page.evaluate(async ({shot,boxes})=>{
    const img=new Image(); img.src='data:image/png;base64,'+shot;
    await img.decode();
    const c=document.createElement('canvas'); c.width=img.width; c.height=img.height;
    const g=c.getContext('2d'); g.drawImage(img,0,0);
    const samp=(pts)=>pts.map(([x,y])=>{const d=g.getImageData(x,y,1,1).data;return [d[0],d[1],d[2]];});
    const out={}; for(const k in boxes) out[k]=samp(boxes[k]); return out;
  },{shot,boxes});
  const worst=(arr,fg)=>arr.map(bg=>ratio(fg,bg)).reduce((m,r)=>Math.min(m,r),99);
  results[name]={
    subtitle_muted_minCR: worst(sampled.subtitle,MUTED),
    headline_ink_minCR: worst(sampled.headline,INK), // headline gradient is light; ink approximates lightest
    chip_muted_minCR: worst(sampled.chip,MUTED),
    samples:sampled,
  };
  await ctx.close();
}
await browser.close();
for(const [n,r] of Object.entries(results)){
  console.log(`\n=== ${n} ===`);
  console.log('subtitle (muted text) min contrast vs bg:', r.subtitle_muted_minCR);
  console.log('headline (light text) min contrast vs bg:', r.headline_ink_minCR);
  console.log('chip (muted text) min contrast vs bg:', r.chip_muted_minCR);
}
