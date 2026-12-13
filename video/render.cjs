const {chromium}=require('playwright');const fs=require('fs');
const OUT=process.argv[2],FPS=30,DUR=+process.argv[3]||28;
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1080,height:1920}});
await p.goto('file://'+process.cwd()+'/'+(process.argv[4]||'ad.html'));await p.evaluate(()=>document.fonts.ready);
fs.mkdirSync(OUT,{recursive:true});
for(let i=0;i<FPS*DUR;i++){await p.evaluate(t=>render(t),i/FPS);
 await p.screenshot({path:`${OUT}/f${String(i).padStart(4,'0')}.jpg`,type:'jpeg',quality:92});}
await b.close()})();
