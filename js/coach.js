/* ===== v5 ===== promotion dialog | engine (Stockfish worker) | evaluation | coach */
let thinkFen='',gen=0,LB=null;
Object.assign(DIF,{1:Object.assign({},DIF[1],{n:'Beginner'}),2:Object.assign({},DIF[2],{n:'Intermediate'}),3:Object.assign({},DIF[3],{n:'Advanced'}),4:{n:'Expert',d:3,T:6,mg:15,rnd:0},5:{n:'Maximum Strength',d:3,T:6,mg:15,rnd:0}});
const LV={1:{d:4,t:150,mp:4,mg:220,T:90},2:{d:7,t:300,mp:4,mg:100,T:40},3:{d:10,t:500,mp:3,mg:45,T:18},4:{d:13,t:900,mp:3,mg:20,T:8},5:{d:18,t:1500,mp:1,mg:0,T:1}};
{const o=Object.keys(DIF).map(k=>`<option value="${k}"${k==2?' selected':''}>${DIF[k].n}</option>`).join('');
 $('lvl').innerHTML=o;const v=S.pref.lvl;if(v&&DIF[v])$('lvl').value=v}

/* --- pawn promotion: the player always chooses --- */
function askPromo(from,to,cb){
 const ms=g.moves({square:from,verbose:true}).filter(m=>m.to==to);if(!ms.length)return;
 if(!ms[0].promotion){cb(ms[0]);return}
 const col=g.turn();busy=true;
 modal(`<h2>Promote your pawn</h2><p class="mut">Choose a piece</p><div style="display:grid;grid-template-columns:repeat(4,1fr);gap:8px">${['q','r','b','n'].map(p=>`<button class="btn" data-p="${p}" aria-label="${NM[p]}"><span class="pc ${col}" style="font-size:2.6rem;filter:none">${GL[p]}\uFE0E</span><span>${NM[p]}</span></button>`).join('')}</div><button class="btn" id="pcx" style="margin-top:10px;width:100%">Cancel</button>`);
 document.querySelectorAll('#mdl [data-p]').forEach(b=>b.onclick=()=>{closeModal();busy=false;cb(ms.find(m=>m.promotion==b.dataset.p))});
 $('pcx').onclick=()=>{closeModal();busy=false;sel=null;render()}}
function tap(q){
 if(busy||g.game_over()||!mine()||over)return;hint=null;
 if(sel&&g.moves({square:sel,verbose:true}).some(m=>m.to==q)){const f=sel;return askPromo(f,q,mv=>play(mv))}
 const p=g.get(q);sel=p&&p.color==g.turn()&&q!=sel?q:null;render()}

/* --- engine manager: one Stockfish web worker, loaded lazily, cancellable --- */
const U2=m=>m.from+m.to+(m.promotion||'');
const SF={w:null,ready:null,cur:null,q:[],warned:0,_ok:null,
 init(){if(this.ready)return this.ready;
  return this.ready=(async()=>{
   const b64=await new Promise((resolve,reject)=>{
    const script=document.createElement('script');
    script.src=new URL('./js/stockfish-data.js',document.baseURI);
    script.onload=()=>{const data=window.STOCKFISH_GZIP;delete window.STOCKFISH_GZIP;script.remove();data?resolve(data):reject(new Error('engine data unavailable'))};
    script.onerror=()=>{script.remove();reject(new Error('engine data unavailable'))};
    document.head.append(script)});
   const bin=Uint8Array.from(atob(b64),c=>c.charCodeAt(0));
   const ab=await new Response(new Blob([bin]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
   this.workerUrl=URL.createObjectURL(new Blob([ab],{type:'text/javascript'}));
   const w=this.w=new Worker(this.workerUrl);
   await new Promise((ok,no)=>{const t=setTimeout(()=>{this._ok=null;no(new Error('engine timeout'))},20000);this._ok=()=>{clearTimeout(t);URL.revokeObjectURL(this.workerUrl);this.workerUrl=null;ok()};w.onerror=e=>{clearTimeout(t);this._ok=null;no(e)};w.onmessage=e=>this.msg(String(e.data));w.postMessage('uci')});
  })().catch(e=>{this.w?.terminate();if(this.workerUrl)URL.revokeObjectURL(this.workerUrl);this.workerUrl=null;this.ready=null;this.w=null;throw e})},
 run(fen,o,keep){return new Promise(res=>{const r={fen,o,res,lines:{},cancelled:false};if(!keep)this.stop();this.q.push(r);this.pump()})},
 stop(){this.q.forEach(x=>x.res(null));this.q=[];if(this.cur&&this.w){this.cur.cancelled=true;this.w.postMessage('stop')}},
 pump(){if(this.cur||!this.q.length)return;const r=this.cur=this.q.shift(),o=r.o,w=this.w;
  w.postMessage('setoption name MultiPV value '+(o.multipv||1));w.postMessage('setoption name Skill Level value 20');
  w.postMessage('position fen '+r.fen);w.postMessage('go '+(o.depth?'depth '+o.depth+' ':'')+(o.movetime?'movetime '+o.movetime:''))},
 msg(s){const r=this.cur;
  if(s=='uciok')this.w.postMessage('isready');
  else if(s=='readyok'&&this._ok){const f=this._ok;this._ok=null;f()}
  else if(r&&s.startsWith('info')&&s.includes(' pv ')&&!/lowerbound|upperbound/.test(s)){const m=/multipv (\d+)/.exec(s),d=/ depth (\d+)/.exec(s),cp=/score cp (-?\d+)/.exec(s),mt=/score mate (-?\d+)/.exec(s);r.lines[m?+m[1]:1]={pv:s.split(' pv ')[1].trim().split(' '),d:+d[1],cp:cp?+cp[1]:null,mate:mt?+mt[1]:null}}
  else if(s.startsWith('bestmove')&&r){this.cur=null;r.res(r.cancelled?null:{best:s.split(' ')[1],lines:Object.keys(r.lines).sort((a,b)=>a-b).map(k=>r.lines[k]),fen:r.fen});this.pump()}}};
function sanOf(fen,ucis,n){const t=new Chess(fen),o=[];for(const u of ucis.slice(0,n||6)){const m=t.move({from:u.slice(0,2),to:u.slice(2,4),promotion:u[4]});if(!m)break;o.push(m.san)}return o}
const flipFen=f=>{const p=f.split(' ');p[1]=p[1]=='w'?'b':'w';p[3]='-';return p.join(' ')};
const scoreOf=(l,fen)=>{const s=fen.split(' ')[1]=='w'?1:-1;return l.mate!=null?s*(l.mate>0?1:-1)*(10000-Math.abs(l.mate)*10):s*(l.cp||0)};
const fE=v=>Math.abs(v)>=9000?(v>0?'M':'-M')+Math.round((10000-Math.abs(v))/10):(v>0?'+':'')+(v/100).toFixed(2);

/* --- computer move: book, then Stockfish candidates, controlled variety only among sound moves --- */
async function engMove(fen,cf,P,ms){
 const lv=LV[cf.d]||LV[2],sd=fen.split(' ')[1]=='w'?1:-1;
 try{await SF.init();const r=await SF.run(fen,{depth:lv.d,movetime:lv.t,multipv:lv.mp});if(!r)return null;
  const cs=r.lines.map(l=>({m:ms.find(x=>U2(x)==l.pv[0]),s:sd*scoreOf(l,fen)})).filter(x=>x.m);
  if(!cs.length)return ms.find(x=>U2(x)==r.best)||null;
  const best=Math.max(...cs.map(x=>x.s));let pool=cs.filter(x=>x.s>=best-lv.mg);
  if(best>=9000)pool=[cs.find(x=>x.s==best)];
  const w=pool.map(x=>Math.exp((x.s-best+((x.m.captured?1:0)+(x.m.san.includes('+')?1:0))*P.tac*.12)/lv.T));let t=Math.random()*w.reduce((a,b)=>a+b,0);
  for(let i=0;i<pool.length;i++){t-=w[i];if(t<=0)return pool[i].m}return pool[0].m
 }catch(e){if(!SF.warned){SF.warned=1;say('⚠️ Stockfish could not start here, so I’m using the built-in engine instead.')}return null}}
async function comp(){
 const md=$('mode').value;
 if(g.game_over()||over||md!='ai'||mine()){busy=false;render();return}
 const c=g.turn(),cf=ensureCP(c),P=PERS[cf.p],ms=g.moves({verbose:true}),fen=g.fen(),mg=gen;
 if(thinkFen==fen)return;thinkFen=fen;
 const fromStart=(()=>{const t=new Chess();return g.history().every(x=>t.move(x))&&t.fen()==fen})(),bk=fromStart?bookMove(c,P):null;let m=bk?ms.find(x=>x.san==bk):null;
 if(!m){m=await engMove(fen,cf,P,ms);if(mg!=gen||g.fen()!=fen||over){if(mg==gen)thinkFen='';return}if(!m)m=think(P,Math.min(cf.d,3))}
 thinkFen='';g.move(m.san);last=m;anim=m;moved(m);
 busy=false;
 say(`<b>Computer (${PERS[cf.p].n})</b> plays <b>${m.san}</b>${bk?` <span class="mut">· ${cf.open.n}</span>`:''}. ${explain(m)}<br><span class="mut">${tip()}</span>`);
 render()}

/* --- explanation of engine findings --- */
function whyBest(fen,l){
 const u=l.pv[0],t=new Chess(fen),pre=new Chess(fen),mv=t.move({from:u.slice(0,2),to:u.slice(2,4),promotion:u[4]});if(!mv)return'';
 const r=[],after=t.fen(),np=fen.split(' ')[5]|0;
 if(l.mate>0)r.push(`It forces checkmate in ${l.mate}.`);
 if(mv.promotion)r.push(`It promotes the pawn to a ${NM[mv.promotion]}.`);
 if(mv.captured){const rec=t.moves({verbose:true}).some(x=>x.to==mv.to&&x.captured);r.push(rec?`It captures a ${NM[mv.captured]} in an exchange that favours you.`:`It wins a ${NM[mv.captured]} that cannot be recaptured.`)}
 if(t.in_check()&&!t.in_checkmate())r.push('It gives check, forcing the reply.');
 if(/[kq]/.test(mv.flags))r.push('It castles, so your king is safer and your rook joins the game.');
 if(!t.in_check()&&!mv.captured){const tg=[...new Set(new Chess(flipFen(after)).moves({square:mv.to,verbose:true}).filter(x=>x.captured).map(x=>NM[x.captured]+' on '+x.to))];
  if(tg.length>1)r.push(`It creates a fork: the ${NM[mv.piece]} attacks the ${tg.slice(0,3).join(' and the ')}.`);else if(tg.length==1&&/queen|rook/.test(tg[0]))r.push(`It threatens the ${tg[0]}.`)}
 if(!pre.in_check()){const th=new Chess(flipFen(fen)).moves({verbose:true}).filter(x=>x.captured&&PV[x.captured]>=300&&PV[x.captured]>=PV[x.piece]);
  const hit=th.find(x=>x.to==mv.from);if(hit)r.push(`It moves your ${NM[mv.piece]} out of attack from the ${NM[hit.piece]} on ${hit.from}.`);else if(th.find(x=>x.from==mv.to))r.push('It removes the piece that was threatening you.')}
 if('nb'.includes(mv.piece)&&/[18]$/.test(mv.from)&&np<12)r.push('It develops a minor piece toward the center.');
 if(mv.piece=='p'&&['d4','e4','d5','e5'].includes(mv.to))r.push('It claims the center.');
 if(mv.piece=='p'&&/[27]$/.test(mv.to)==false&&(mv.color=='w'?mv.to[1]>=6:mv.to[1]<=3))r.push('The pawn is getting close to promotion.');
 return r.length?r.join(' '):`The engine rates it highest: it improves piece activity and keeps your position safe.`}
function ctx(fen){
 const t=new Chess(fen),b=t.board(),ks={};let mat=0,np=0;
 b.forEach((row,r)=>row.forEach((x,c)=>{if(!x)return;if(x.type!='k'){mat+=(x.color=='w'?1:-1)*PV[x.type];if(x.type!='p')np++}else{let sh=0;const rr=x.color=='w'?r-1:r+1;if(rr>=0&&rr<8)for(let d=-1;d<=1;d++){const y=b[rr][c+d];if(y&&y.type=='p'&&y.color==x.color)sh++}ks[x.color]=sh>=2&&(c<=2||c>=6)?'safe':sh>=2?'covered but uncastled':'exposed'}}));
 const ph=np<=5?'endgame':(fen.split(' ')[5]|0)<=10?'opening':'middlegame',pl={opening:'finish development, castle and fight for the center',middlegame:'improve your worst piece, attack weaknesses and watch for tactics',endgame:'activate your king and push passed pawns'}[ph];
 const m=Math.round(mat/100);
 return`<br><span class="mut">Material: ${m==0?'equal':(m>0?'White':'Black')+' is up '+Math.abs(m)} · King safety: White ${ks.w}, Black ${ks.b} · ${ph[0].toUpperCase()+ph.slice(1)} plan: ${pl}.</span>`}
function report(fen,res){
 const L2=res.lines;if(!L2.length)return'No legal moves in this position.';
 const top=L2[0],sd=fen.split(' ')[1]=='w'?1:-1,s0=scoreOf(top,fen),sn=l=>sanOf(fen,l.pv,6);LB={fen,u:top.pv[0]};
 return`<b>Best: ${sn(top)[0]}</b> <span class="mut">(${fE(s0)}, depth ${top.d})</span><br>Line: ${sn(top).join(' ')}<br>${whyBest(fen,top)}`+(L2.length>1?`<br><span class="mut">Alternatives:</span> `+L2.slice(1).map((l,i)=>{const d=Math.round((s0-scoreOf(l,fen))*sd)/100;return`${i+2}. <b>${sn(l)[0]}</b> ${fE(scoreOf(l,fen))} (${d>0?'−'+d.toFixed(2)+' worse':'equal'})`}).join(' · '):'')}
async function fullReport(fen){
 await SF.init();const a=await SF.run(fen,{depth:12,movetime:900,multipv:3});if(!a)return'';
 let h=report(fen,a);
 if(!new Chess(fen).in_check()){const th=await SF.run(flipFen(fen),{depth:8,movetime:250},true);if(th&&th.lines[0])h+=`<br>⚠️ Opponent’s threat if you pass: <b>${sanOf(flipFen(fen),th.lines[0].pv,1)[0]}</b>.`}
 return h+ctx(fen)}
$('hn').onclick=async()=>{
 if(busy||over||g.game_over()||!mine())return;const fen=g.fen();say('🔎 Engine is analyzing…');let h;
 try{h=await fullReport(fen)}catch(e){const{mv}=pick(g,3);hint=mv;render();return say(`💡 Hint: <b>${mv.san}</b>. ${explain(mv)}`)}
 if(!h||g.fen()!=fen)return;if(LB&&LB.fen==fen)hint={from:LB.u.slice(0,2),to:LB.u.slice(2,4)};render();say(h)};

/* --- grading a played move with engine data --- */
function sacr(fen,pm){const t=new Chess(fen);t.move(pm.san);return PV[pm.piece]>=300&&t.moves({verbose:true}).some(x=>x.to==pm.to&&x.captured&&PV[x.piece]<PV[pm.piece])}
function makeRow(fen,pm,a,b){
 const t=new Chess(fen),sd=pm.color=='w'?1:-1,u=U2(pm),la=a.lines,bl=la[0];if(!bl)return null;
 const pl=la.find(l=>l.pv[0]==u),evB=scoreOf(bl,fen);t.move(pm.san);let evP;
 if(pl)evP=scoreOf(pl,fen);else if(t.game_over())evP=t.in_checkmate()?sd*10000:0;else evP=b&&b.lines[0]?scoreOf(b.lines[0],t.fen()):evB;
 const cap=v=>Math.max(-800,Math.min(800,v)),loss=bl.pv[0]==u?0:Math.max(0,Math.round(sd*(cap(evB)-cap(evP))));
 const lo=Math.min(bl.d,pl?pl.d:99);let ls=loss;if(lo<10&&ls<250)ls=Math.min(ls,29);
 const gap=la[1]?Math.abs(evB-scoreOf(la[1],fen)):0,why=whyBest(fen,bl);
 return{pm,loss:ls,best:sanOf(fen,bl.pv,1)[0],why,pv:sanOf(fen,bl.pv,6),evB,evP,cands:la.map(l=>({s:sanOf(fen,l.pv,1)[0],v:scoreOf(l,fen)})),
  reply:!pl&&b&&b.lines[0]?sanOf(t.fen(),b.lines[0].pv,3):[],brill:bl.pv[0]==u&&gap>=120&&sacr(fen,pm)&&sd*evP>=-50}}
const lab=r=>r.brill?['g','Brilliant ‼']:r.loss==0?['g','Best']:cls(r.loss);
const concept=r=>'📘 '+(/checkmate/.test(r.why)?'Concept: look at checks, captures and threats first. A forced mate can hide there.':/fork/.test(r.why)?'Concept: a fork hits two pieces at once. Look for squares where one move attacks two targets.':/wins a|captures/.test(r.why)?'Concept: before you move, count loose pieces. Undefended pieces are targets.':/out of attack|threatening/.test(r.why)?'Concept: ask “what does my opponent threaten?” before every move.':/castles/.test(r.why)?'Concept: king safety first. Castle early.':/develops/.test(r.why)?'Concept: develop your minor pieces before attacking.':'Concept: improve your worst-placed piece and keep every piece protected.');
async function coachMove(pre,mv,n0){
 try{await SF.init()}catch(e){return}
 const a=await SF.run(pre,{depth:12,movetime:450,multipv:3},true);if(!a)return;
 const t=new Chess(pre);t.move(mv.san);const b=t.game_over()?null:await SF.run(t.fen(),{depth:10,movetime:200},true);
 const r=makeRow(pre,mv,a,b);if(!r)return;const lb=lab(r),simple=+$('lvl').value<=2;
 let h=`<b>You: ${mv.san}</b> <span class="bd ${lb[0]}">${lb[1]}</span> `;
 if(r.loss<30)h+=explain(mv)+(simple?'':` <span class="mut">${fE(r.evP)}</span>`);
 else h+=`<br>What went wrong: this gave up about <b>${(r.loss/100).toFixed(1)}</b> pawns of advantage.<br>🎯 Better: <b>${r.best}</b>. ${r.why}${simple?'':`<br><span class="mut">Line: ${r.pv.join(' ')} · ${fE(r.evB)} vs ${fE(r.evP)}</span>`}${r.reply.length?`<br>Opponent’s best reply to your move: <b>${r.reply[0]}</b>.`:''}<br>${concept(r)}<br><button class="chip g" onclick="tryAgain(${n0})">↩ Try again</button>`;
 say(h)}
function tryAgain(n){if(busy||over)return;closeModal();while(g.history().length>n)g.undo();S.redo=[];sel=last=hint=null;fin=false;render();say('↩ Position restored. Find a better move!');kick()}
function playNew(mv,drag){
 sel=hint=null;const pre=g.fen(),n0=g.history().length,md=$('mode').value;
 g.move(mv.san);last=mv;if(!drag)anim=mv;moved(mv);
 const go=!end()&&md=='ai'&&!over;if(go)busy=true;render();
 if(md=='ai')setTimeout(()=>{if(go)comp();coachMove(pre,mv,n0)},60)}

/* --- review: every position analysed once by the engine --- */
async function load(txt){
 const t=new Chess();if(!txt||!t.load_pgn(txt,{sloppy:true})){$('lteach').innerHTML="Couldn’t read that PGN. Paste the full game text.";return}
 if(t.pgn()==L.key&&L.rows.length)return;
 try{$('lteach').innerHTML='Starting engine…';await SF.init()}catch(e){return loadBuiltin(txt)}
 L.key=t.pgn();L.H=t.header();L.on=true;L.rows=[];L.i=0;
 const hs=t.history({verbose:true}),gg=new Chess(t.header().FEN),fens=[gg.fen()];hs.forEach(m=>{gg.move(m.san);fens.push(gg.fen())});L.fens=fens;
 const res=[];
 for(let i=0;i<fens.length;i++){
  $('lteach').innerHTML=`Engine analysis: position ${i+1} of ${fens.length}…`;const bd=new Chess(fens[i]);draw($('lb'),bd,{last:hs[i-1]});
  const end=i==hs.length&&new Chess(fens[i]).game_over();let r=null;
  if(!end)for(let k=0;k<3&&!r;k++)r=await SF.run(fens[i],{depth:12,movetime:i<hs.length?600:200,multipv:i<hs.length?3:1},true);
  res[i]=r}
 for(let i=0;i<hs.length;i++){const r=res[i]&&makeRow(fens[i],hs[i],res[i],res[i+1]);L.rows.push(r||{pm:hs[i],loss:0,best:hs[i].san,why:'',pv:[],cands:[],reply:[]})}
 L.on=false;summary();show(0)}
function show(i){
 if(!L.rows.length||L.on)return;
 i=Math.max(0,Math.min(L.rows.length,i));const fwd=i==L.i+1;L.i=i;
 const gm=new Chess(L.fens?L.fens[0]:undefined);for(let k=0;k<i;k++)gm.move(L.rows[k].pm.san);
 const r=L.rows[i-1];draw($('lb'),gm,{last:r&&r.pm});
 if(fwd&&r){slide(r.pm,$('lb'));ac();snd(gm.in_checkmate()?'end':r.pm.captured?'cap':gm.in_check()?'chk':'mov')}
 $('lhead').innerHTML=`<b>${nm('w')}</b> vs <b>${nm('b')}</b> <span class="mut">· move ${i} of ${L.rows.length}</span>`;
 if(!r)$('lteach').innerHTML="<b>Start position.</b> Press ▶ to step through the game. For each move I’ll show the engine’s verdict, the best move and why, and what to learn.";
 else{const m=r.pm,lb=lab(r),has=r.evB!=null;
  $('lteach').innerHTML=`<b style="font-size:1.1rem">${Math.ceil(i/2)}${m.color=='w'?'.':'...'} ${m.san}</b> <span class="mut">by ${nm(m.color)}</span> <span class="bd ${lb[0]}">${lb[1]}</span><p style="margin:8px 0 4px">${has?`<span class="mut">Eval ${fE(r.evB)} → ${fE(r.evP)}</span><br>`:''}${explain(m)}</p>`+
   (r.loss>=30?`<p style="margin:6px 0">🎯 Best was <b>${r.best}</b>. ${r.why}${r.pv.length?`<br><span class="mut">Line: ${r.pv.join(' ')}</span>`:''}</p>${r.reply&&r.reply.length?`<p class="mut" style="margin:4px 0">After your move the strongest reply is <b>${r.reply[0]}</b>.</p>`:''}${r.cands&&r.cands.length>1?`<p class="mut" style="margin:4px 0">Candidates: ${r.cands.map((c,k)=>`${k+1}. ${c.s} ${fE(c.v)}`).join(' · ')}</p>`:''}<p style="margin:6px 0">${concept(r)}</p><button class="chip g" onclick="playFrom(${i-1})">↩ Try this position again</button> `:`<p class="mut" style="margin:6px 0">📘 ${why(m,i)}</p>`)+`<button class="chip i" onclick="analyzeHere()">🔎 Best move here</button>`}
 $('chips').innerHTML=L.rows.map((x,k)=>`<span class="chip ${lab(x)[0]}${k+1==i?' cur':''}" onclick="show(${k+1})">${x.pm.color=='w'?Math.ceil((k+1)/2)+'. ':''}${x.pm.san}</span>`).join('')}
async function analyzeHere(){
 const fen=L.fens?L.fens[L.i]:null;if(!fen||L.on)return;const el=document.createElement('div');el.style.marginTop='8px';el.innerHTML='🔎 Analyzing…';$('lteach').append(el);
 try{el.innerHTML='<hr style="border:0;border-top:1px solid var(--bd)">'+(await fullReport(fen)||'')}catch(e){el.textContent='The engine is not available here.'}}
function playFrom(k){
 if(!L.fens)return;g=new Chess(L.fens[0]);for(let j=0;j<k;j++)g.move(L.rows[j].pm.san);
 gen++;S.redo=[];sel=last=hint=null;busy=false;over='';ovW='';fin=true;thinkFen='';closeModal();L.src='play';
 if($('mode').value=='ai')$('side').value=L.rows[k].pm.color;flip=$('mode').value=='ai'&&side()=='b';
 clk={w:tcMs(),b:tcMs()};started=false;tab('play');render();say('Try again from this position. Find the better move!');kick()}

newGame();
