S.recent=S.recent||[];S.lastP=S.lastP||[];
let CP={},curW=null,firstLaunch=true;

/* --- personalityManager: each style has its own evaluation weights and opening tastes --- */
const PERS={
 agg:{n:'Aggressive',t:'attacks the king and plays for initiative',w:{cen:5,dev:9,shield:2,atk:16,pawn:3,pass:6,kEnd:4,bp:20},tac:45,op:['Scotch Game','Sicilian Defense','King’s Indian Defense','Italian Game']},
 def:{n:'Defensive',t:'keeps the king safe and counterattacks',w:{cen:4,dev:8,shield:16,atk:2,pawn:9,pass:5,kEnd:6,bp:20},tac:0,op:['Caro-Kann Defense','French Defense','London System']},
 pos:{n:'Positional',t:'controls the center and builds a healthy pawn structure',w:{cen:12,dev:12,shield:6,atk:3,pawn:13,pass:8,kEnd:5,bp:35},tac:0,op:['Queen’s Gambit','English Opening','Ruy Lopez']},
 tac:{n:'Tactical',t:'hunts for forks, pins and combinations',w:{cen:5,dev:8,shield:4,atk:9,pawn:4,pass:6,kEnd:4,bp:20},tac:75,op:['Italian Game','Scotch Game','Sicilian Defense']},
 bal:{n:'Balanced',t:'mixes tactics and positional play',w:{cen:8,dev:10,shield:7,atk:6,pawn:7,pass:7,kEnd:5,bp:25},tac:20,op:[]},
 end:{n:'Endgame Specialist',t:'aims for endgames, king activity and passed pawns',w:{cen:4,dev:7,shield:5,atk:2,pawn:9,pass:22,kEnd:16,bp:30},tac:0,op:['Ruy Lopez','London System','Caro-Kann Defense']}};
function evBase(g){let s=0;const b=g.board();for(let r=0;r<8;r++)for(let c=0;c<8;c++){const x=b[r][c];if(!x)continue;let v=PV[x.type];if('pnb'.includes(x.type))v+=(7-Math.abs(c-3.5)-Math.abs(r-3.5))*4;if(x.type=='p')v+=(x.color=='w'?6-r:r-1)*6;s+=x.color=='w'?v:-v}return s}
function evP(g,W){
 const b=g.board(),K={},pw={w:Array(10).fill(0),b:Array(10).fill(0)},bs={w:0,b:0};let np=0,s=0;
 for(let r=0;r<8;r++)for(let c=0;c<8;c++){const x=b[r][c];if(!x)continue;if(x.type=='k')K[x.color]=[r,c];else if(x.type=='p')pw[x.color][c+1]++;else np++}
 const end=np<=5;
 for(let r=0;r<8;r++)for(let c=0;c<8;c++){
  const x=b[r][c];if(!x)continue;const w=x.color=='w',o=w?'b':'w',ek=K[o];let v=PV[x.type];const cen=7-Math.abs(c-3.5)-Math.abs(r-3.5);
  if(x.type=='p'){
   const adv=w?6-r:r-1,f=c+1,passed=!pw[o][f-1]&&!pw[o][f]&&!pw[o][f+1];
   v+=adv*W.pass*(passed?2:.4)*(end?1.5:1)+(c==3||c==4?cen*W.cen*.5:0);
   if(pw[x.color][f]>1)v-=W.pawn*2;if(!pw[x.color][f-1]&&!pw[x.color][f+1])v-=W.pawn*1.5}
  else if(x.type=='k'){
   if(end)v+=cen*W.kEnd*2;
   else{let sh=0;const rr=w?r-1:r+1;if(rr>=0&&rr<8)for(let d=-1;d<=1;d++){const y=b[rr][c+d];if(y&&y.type=='p'&&y.color==x.color)sh++}v+=sh*W.shield;if(c>=3&&c<=5)v-=W.shield*3;if(c<=1||c==6||c==7)v+=W.shield*3}}
  else{
   if('nb'.includes(x.type)){v+=cen*W.cen*.5;if(r==(w?7:0))v-=W.dev;if(x.type=='b')bs[x.color]++}
   if(ek)v+=Math.max(0,5-Math.max(Math.abs(ek[0]-r),Math.abs(ek[1]-c)))*W.atk*.4}
  s+=w?v:-v}
 return s+(bs.w>1?W.bp:0)-(bs.b>1?W.bp:0)}
function ev(g){return curW?evP(g,curW):evBase(g)}

/* --- difficultyManager: depth + how often it deviates from its best move --- */
const DIF={1:{n:'Easy',d:1,T:70,mg:150,rnd:.15},2:{n:'Medium',d:2,T:25,mg:45,rnd:0},3:{n:'Hard',d:3,T:6,mg:15,rnd:0}};
function think(P,D){
 const df=DIF[D]||DIF[2],ms=g.moves({verbose:true});
 if(df.rnd&&Math.random()<df.rnd)return ms[Math.floor(Math.random()*ms.length)];
 const w=g.turn()=='w',sg=w?1:-1,res=[];let bw=null;curW=P.w;
 try{for(const m of ms.sort((x,y)=>sc(y.san)-sc(x.san))){
  g.move(m.san);
  const a=bw==null||!w?-1e9:bw-df.mg,bb=bw==null||w?1e9:bw+df.mg,v=ab(g,df.d-1,a,bb);g.undo();
  if(bw!=null&&(w?v<=a:v>=bb))continue;
  res.push([m,sg*v+((m.captured?1:0)+(m.san.includes('+')?1:0))*P.tac]);
  if(bw==null||(w?v>bw:v<bw))bw=v}}finally{curW=null}
 const best=Math.max(...res.map(r=>r[1])),q=res.map(r=>Math.exp((r[1]-best)/df.T)),tot=q.reduce((a,b)=>a+b,0);
 let x=Math.random()*tot;for(let i=0;i<res.length;i++){x-=q[i];if(x<=0)return res[i][0]}return res[0][0]}

/* --- openingManager: dynamic choice, avoids recently used openings, follows deviations safely --- */
const OPN=[['Italian Game','w','e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d3 d6 O-O O-O'],['Scotch Game','w','e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Bc5 Be3 Qf6 c3 Nge7'],['Ruy Lopez','w','e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 d6 c3 O-O'],['English Opening','w','c4 e5 Nc3 Nf6 Nf3 Nc6 g3 d5 cxd5 Nxd5 Bg2 Nb6'],['London System','w','d4 d5 Bf4 Nf6 e3 c5 c3 Nc6 Nd2 e6 Ngf3 Bd6'],['Queen’s Gambit','w','d4 d5 c4 e6 Nc3 Nf6 Bg5 Be7 e3 O-O Nf3 Nbd7'],
 ['Sicilian Defense','b','e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6'],['French Defense','b','e4 e6 d4 d5 Nc3 Nf6 Bg5 Be7 e5 Nfd7 Bxe7 Qxe7'],['Caro-Kann Defense','b','e4 c6 d4 d5 Nc3 dxe4 Nxe4 Bf5 Ng3 Bg6 h4 h6'],['King’s Indian Defense','b','d4 Nf6 c4 g6 Nc3 Bg7 e4 d6 Nf3 O-O Be2 e5']].map(([n,s,m])=>({n,s,l:m.split(' ')}));
function bookMove(c,P){
 const cf=CP[c],h=g.history().map(x=>x.replace(/[+#]/g,'')),n=h.length;
 if(n>=cf.stop)return null;
 const cand=OPN.filter(o=>(c=='b'||o.s=='w')&&n<o.l.length&&o.l.slice(0,n).every((x,i)=>x==h[i]));
 if(!cand.length)return null;
 let o=cf.open&&cand.includes(cf.open)?cf.open:null;
 if(!o){let pool=cand.filter(x=>!S.recent.includes(x.n));if(!pool.length)pool=cand;
  const ws=pool.map(x=>P.op.includes(x.n)?3:1);let r=Math.random()*ws.reduce((a,b)=>a+b,0);
  o=pool.find((x,i)=>(r-=ws[i])<0)||pool[0];cf.open=o;S.recent=[o.n].concat(S.recent.filter(x=>x!=o.n)).slice(0,5);save()}
 const san=o.l[n];return g.moves().find(m=>m.replace(/[+#]/g,'')==san)||null}

/* --- gameController: per-game opponent setup and the computer's move --- */
function pickP(v){if(v!='rnd'&&PERS[v])return v;const ks=Object.keys(PERS),f=ks.filter(k=>!S.lastP.includes(k));const a=f.length?f:ks;return a[Math.floor(Math.random()*a.length)]}
function ensureCP(c){
 if(CP[c])return CP[c];const p=pickP($('pers').value),d=+$('lvl').value||2;
 S.lastP=[p].concat(S.lastP).slice(0,3);
 return CP[c]={p,d,open:null,stop:d==1?4+Math.floor(Math.random()*5):99}}
function newGame(){
 g=new Chess();sel=last=hint=null;busy=false;S.redo=[];fin=false;ovW='';closeModal();CP={};gen++;thinkFen='';SF.stop();
 const md=$('mode').value;flip=md=='ai'&&side()=='b';L.src='play';$('log').innerHTML='';
 clk={w:tcMs(),b:tcMs()};started=false;over='';anim=null;t0=Date.now();
 if(md=='ai'){const cf=ensureCP(side()=='w'?'b':'w'),P=PERS[cf.p];say(`You face a <b>${P.n}</b> opponent (${DIF[cf.d].n}) that ${P.t}. Tap a piece then a dot, or drag it.${memTip()}`)}
 if(md=='ai'&&side()=='b'){busy=true;setTimeout(comp,250)}
 if(firstLaunch)firstLaunch=false;else autosave();
 render()}
function bar(c){
 const o=c=='w'?'b':'w',cnt={p:0,n:0,b:0,r:0,q:0},mat={w:0,b:0};
 g.board().flat().filter(Boolean).forEach(p=>{if(p.type!='k'){mat[p.color]+=PV[p.type];if(p.color==o)cnt[p.type]++}});
 const sx={p:8,n:2,b:2,r:2,q:1};let s='';for(const t of'qrbnp')s+=GL[t].repeat(Math.max(0,sx[t]-cnt[t]));
 const md=$('mode').value,bot=md=='ai'&&c!=side(),d=Math.round((mat[c]-mat[o])/100);
 let nm=esc(S.names[c]);if(bot){const cf=ensureCP(c);nm=`Computer · ${PERS[cf.p].n} · ${DIF[cf.d].n}`}
 return`<span class="av">${bot?'🤖':c=='w'?'⚪':'⚫'}</span><span style="min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${nm}</span><span class="cp">${s}${d>0?`<em>+${d}</em>`:''}</span>${clockHtml(c)}`}

/* --- memoryManager + gameAnalyzer --- */
const hash=s=>{let h=5381;for(const ch of s)h=((h<<5)+h+ch.charCodeAt(0))|0;return(h>>>0).toString(36)};
function addRec(o){
 const md=$('mode').value,id=hash(o.pgn+'|'+md+'|'+o.t);
 if(S.hist.some(h=>h.id==id))return;
 const op=opening(g.history())||(CP.w&&CP.w.open&&CP.w.open.n)||(CP.b&&CP.b.open&&CP.b.open.n)||'Unknown',pn=c=>CP[c]?PERS[CP[c].p].n:'Human',dn=c=>CP[c]?DIF[CP[c].d].n:'-';
 const res=/You win/.test(o.m)?'W':/Computer wins/.test(o.m)?'L':/Draw/.test(o.m)?'D':'';
 const r=Object.assign(o,{id,date:new Date().toISOString(),mode:md,color:md=='ai'?side():'-',op,res,pers:{w:pn('w'),b:pn('b')},dif:{w:dn('w'),b:dn('b')},mist:[],rec:[]});
 r.m+=` · ${op} · ${md=='ai'?pn(side()=='w'?'b':'w')+' '+dn(side()=='w'?'b':'w'):pn('w')+' vs '+pn('b')}`;
 S.hist.unshift(r);if(md=='ai')setTimeout(()=>analyzeGame(r),1500)}
async function analyzeGame(r){
 const t=new Chess();if(!t.load_pgn(r.pgn,{sloppy:true}))return;
 const hs=t.history({verbose:true}),gg=new Chess(t.header().FEN),out=[];
 for(let i=0;i<hs.length;i++){const m=hs[i];
  if(m.color==r.color){const q=grade(gg,m.san,2);if(q.loss>=80)out.push({ply:i+1,san:m.san,best:q.best,loss:Math.round(q.loss),ph:i<20?'opening':gg.board().flat().filter(x=>x&&x.type!='p'&&x.type!='k').length<=6?'endgame':'middlegame',pc:m.piece})}
  gg.move(m.san);await new Promise(z=>setTimeout(z,0))}
 r.mist=out.sort((a,b)=>b.loss-a.loss).slice(0,5);
 r.rec=r.mist.map(m=>`Move ${Math.ceil(m.ply/2)}: ${m.san} cost about ${(m.loss/100).toFixed(1)} pawns. ${m.best} was better.`);
 save();if($('more').classList.contains('on'))renderMore()}
const ADV={opening:'Develop knights and bishops, castle early, and avoid early queen moves.',middlegame:'Before every move, check what your opponent can capture or attack.',endgame:'Activate your king and push passed pawns.'};
function memStats(){
 const gs=S.hist.filter(h=>h.mode=='ai'&&h.rec&&h.rec.length>=0&&h.mist),ph={},pc={};let bl=0;
 gs.forEach(h=>h.mist.forEach(m=>{ph[m.ph]=(ph[m.ph]||0)+1;pc[m.pc]=(pc[m.pc]||0)+1;if(m.loss>=200)bl++}));
 const top=o=>Object.entries(o).sort((a,b)=>b[1]-a[1])[0];
 return{gs,ph:top(ph),pc:top(pc),bl,n:gs.length}}
function memTip(){const m=memStats();return m.ph&&m.n>=2?`<br>🧠 <b>Memory:</b> most of your past mistakes are in the ${m.ph[0]}. ${ADV[m.ph[0]]}`:''}
function renderCM(){
 const m=memStats(),tally=k=>{const o={};m.gs.forEach(h=>{const key=k(h);if(!key)return;(o[key]=o[key]||{W:0,L:0,D:0})[h.res||'D']++});return Object.entries(o).slice(0,6).map(([n,v])=>`${esc(n)}: ${v.W}W ${v.L}L ${v.D}D`).join('<br>')};
 $('cm').innerHTML=!m.n?'Finish a few games vs the computer and I’ll find your recurring mistakes here.':
  `${m.n} games analysed · ${m.bl} blunders<br>${m.ph?`Most mistakes: <b>${m.ph[0]}</b> (${m.ph[1]}). ${ADV[m.ph[0]]}<br>`:''}${m.pc?`Piece most involved: <b>${NM[m.pc[0]]}</b> moves.<br>`:''}<p class="mut" style="margin:8px 0 2px">Record by opponent style</p>${tally(h=>h.pers[h.color=='w'?'b':'w'])}<p class="mut" style="margin:8px 0 2px">Record by opening</p>${tally(h=>h.op)}${m.gs[0]&&m.gs[0].rec.length?`<p class="mut" style="margin:8px 0 2px">Last game</p>${m.gs[0].rec.map(esc).join('<br>')}`:''}`}
const cmCard=document.createElement('div');cmCard.className='card';cmCard.innerHTML='<b>🧠 Coach memory</b><div id="cm" style="margin-top:6px"></div>';$('stt').parentNode.before(cmCard);
const rm4=renderMore;renderMore=function(){rm4();renderCM()};

/* --- UI wiring --- */
const mk=(id,t,o)=>{const l=document.createElement('label');l.innerHTML=`${t}<select id="${id}">${o}</select>`;return l};
const dOpts=Object.keys(DIF).map(k=>`<option value="${k}"${k==2?' selected':''}>${DIF[k].n}</option>`).join(''),pOpts='<option value="rnd">🎲 Random each game</option>'+Object.keys(PERS).map(k=>`<option value="${k}">${PERS[k].n}</option>`).join('');
$('lvl').innerHTML=dOpts;$('lvl').parentNode.firstChild.textContent='Difficulty';
$('lvl').parentNode.after(mk('pers','Personality',pOpts));
const r4=render;render=function(){r4();$('pers').parentNode.hidden=$('mode').value=='2p'};
if(S.pref.pers&&[...$('pers').options].some(o=>o.value==S.pref.pers))$('pers').value=S.pref.pers;
$('pers').addEventListener('change',()=>{S.pref.pers=$('pers').value;save()});
$('pers').onchange=newGame;
$('nw').onclick=newGame;$('tc').onchange=newGame;$('mode').onchange=newGame;$('side').onchange=newGame;$('lvl').onchange=newGame;
$('fl').onclick=()=>{flip=!flip;render()};
$('lg').onclick=()=>tab('learn');
