const {chromium}=require('playwright');const http=require('http'),fs=require('fs'),path=require('path');
const mode=process.argv[2]||'samples', out=process.argv[3]||'samples';
(async()=>{const srv=http.createServer((q,r)=>{const f=path.join(__dirname,decodeURIComponent(q.url.split('?')[0]));const ext=path.extname(f);r.setHeader('Content-Type',{'.js':'text/javascript','.json':'application/json','.ttf':'font/ttf'}[ext]||'text/html');try{r.end(fs.readFileSync(f))}catch(e){r.statusCode=404;r.end()}}).listen(8124);
const b=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
const p=await b.newPage({viewport:{width:1080,height:1920}});const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error')errs.push(m.text())});
await p.goto('http://localhost:8124/film.html');await p.waitForFunction('window.ready',null,{timeout:60000});
fs.mkdirSync(out,{recursive:true});const total=await p.evaluate('total');
let times=[];if(mode==='samples'){const cuts=await p.evaluate('fetch("shots.json").then(r=>r.json()).then(c=>{let t=0,a=[];c.shots.forEach(s=>{a.push(t+s.dur*.6);t+=s.dur});return a})');times=cuts.map((t,i)=>[t,`s${String(i+1).padStart(2,'0')}`]);}
else{const a=+(process.argv[4]||0),z=+(process.argv[5]||Math.round(total*30));for(let f=a;f<z;f++)times.push([f/30,String(f).padStart(5,'0')]);}
const t0=Date.now();for(const [t,n] of times){await p.evaluate(t=>renderAt(t),t);await p.screenshot({path:`${out}/${n}.jpg`,type:'jpeg',quality:92});if(errs.length){console.log('ERR at',t,errs.join('\n'));errs.length=0}}
console.log('frames',times.length,'s',(Date.now()-t0)/1000);await b.close();srv.close()})();
