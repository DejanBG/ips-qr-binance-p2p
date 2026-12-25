// Otvara index.html u headless Edge-u/Chrome-u: node test/e2e.js [slika]  (URL=http://... za proveru preko servera)
const {spawn}=require('child_process'),fs=require('fs'),path=require('path'),os=require('os'),{pathToFileURL}=require('url');
const edge=['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe','C:/Program Files/Microsoft/Edge/Application/msedge.exe','C:/Program Files/Google/Chrome/Application/chrome.exe'].find(fs.existsSync);
const prof=fs.mkdtempSync(path.join(os.tmpdir(),'qr-')),sleep=t=>new Promise(r=>setTimeout(r,t));
const want='K:PR|V:01|C:1|R:999000000001234573|N:PETAR PETROVIC|I:RSD12345,67|SF:289';
(async()=>{
 const p=spawn(edge,['--headless=new','--remote-debugging-port=0','--no-first-run','--user-data-dir='+prof,'--window-size=1000,800','about:blank'],{stdio:'ignore'});
 let ws,fail=1;
 try{
  let port;for(let i=0;i<60&&!port;i++){await sleep(250);try{port=fs.readFileSync(prof+'/DevToolsActivePort','utf8').split('\n')[0]}catch{}}
  const t=(await(await fetch(`http://127.0.0.1:${port}/json`)).json()).find(t=>t.type==='page');
  ws=new WebSocket(t.webSocketDebuggerUrl);await new Promise(r=>ws.onopen=r);
  let id=0;const cb={};ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id)cb[m.id](m);else if(/exceptionThrown|consoleAPICalled|entryAdded/.test(m.method))console.log(m.method,JSON.stringify(m.params).slice(0,400))};
  const send=(method,params={})=>new Promise(r=>{cb[++id]=m=>r(m.result||m);ws.send(JSON.stringify({id,method,params}))});
  const ev=async e=>(await send('Runtime.evaluate',{expression:e,returnByValue:true,awaitPromise:true})).result.value;
  await send('Runtime.enable');await send('Log.enable');await send('Page.enable');
  await send('Page.navigate',{url:process.env.URL||pathToFileURL(path.join(__dirname,'../index.html')).href});await sleep(1500);
  const imgs=process.argv[2]?[process.argv[2]]:['primer.png'].map(f=>path.join(__dirname,f));
  for(const f of imgs)for(const variant of ['original','crop','paste-light']){
   const b=fs.readFileSync(f).toString('base64'),t0=Date.now();
   await ev(`(async()=>{const s=await createImageBitmap(await(await fetch('data:image/png;base64,${b}')).blob());const c=document.createElement('canvas'),v='${variant}';
    const [x,y,w,h]=v==='crop'?[20,60,560,180]:[0,0,s.width,s.height];c.width=w;c.height=h;const g=c.getContext('2d');if(v==='paste-light')g.filter='invert(1) hue-rotate(180deg)';g.drawImage(s,x,y,w,h,0,0,w,h);
    const file=new File([await new Promise(r=>c.toBlob(r))],'a.png',{type:'image/png'});const dt=new DataTransfer();dt.items.add(file);
    dispatchEvent(new ClipboardEvent('paste',{clipboardData:dt,bubbles:true}))})()`);
   let st;do{await sleep(200);st=await ev(`document.getElementById('status').className`)}while(st==='busy'&&Date.now()-t0<60000);
   const r=await ev(`({s:status2(),p:document.getElementById('payload').textContent,f:FIELDS.map(k=>$(k).value),w:$('warn').textContent});function status2(){return $('status').textContent}`);
   console.log(variant,(Date.now()-t0)+'ms',r.p===want?'OK':'FAIL',JSON.stringify(r));if(r.p!==want)process.exitCode=1;
  }
 }finally{ws&&ws.close();p.kill();await sleep(800);try{fs.rmSync(prof,{recursive:true,force:true})}catch{}}
})().catch(e=>{console.error(e);process.exitCode=1});
