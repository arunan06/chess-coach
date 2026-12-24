const $=id=>document.getElementById(id);
const GL={p:'♟',n:'♞',b:'♝',r:'♜',q:'♛',k:'♚'},NM={p:'pawn',n:'knight',b:'bishop',r:'rook',q:'queen',k:'king'},PV={p:100,n:320,b:330,r:500,q:900,k:0};
const OPS=[["e4 e5 Nf3 Nc6 Bb5","Ruy Lopez"],["e4 e5 Nf3 Nc6 Bc4","Italian Game"],["e4 e5 Nf3 Nf6","Petrov Defense"],["e4 e5 Nf3 Nc6","Open Game"],["e4 e5 f4","King’s Gambit"],["e4 e5 Nf3","King’s Knight Opening"],["e4 e5","Open Game"],["e4 c5","Sicilian Defense"],["e4 e6","French Defense"],["e4 c6","Caro-Kann"],["e4","King’s Pawn"],["d4 d5 c4","Queen’s Gambit"],["d4 Nf6 c4","Indian Defense"],["d4 d5","Queen’s Pawn Game"],["d4","Queen’s Pawn"],["c4","English Opening"],["Nf3","Réti Opening"]];
const TIPS=[["Develop knights and bishops, fight for the center, then castle.","Don’t move the same piece twice without a reason."],["Hunt for forks, pins and undefended pieces every move.","Rooks love open files. Improve your worst piece."],["Bring your king to the center, it’s strong now.","Push passed pawns, and watch out for stalemate."]];
let g=new Chess(),sel=null,last=null,flip=false,busy=false,hint=null,over='',anim=null,started=false,lastT=0,clk={w:0,b:0};

/* minimax + alpha-beta */
function ev(g){let s=0;const b=g.board();for(let r=0;r<8;r++)for(let c=0;c<8;c++){const x=b[r][c];if(!x)continue;let v=PV[x.type];if('pnb'.includes(x.type))v+=(7-Math.abs(c-3.5)-Math.abs(r-3.5))*4;if(x.type=='p')v+=(x.color=='w'?6-r:r-1)*6;s+=x.color=='w'?v:-v}return s}
const sc=m=>(m.includes('x')?2:0)+(m.includes('+')?1:0);
function ab(g,d,a,b){
 if(g.in_checkmate())return g.turn()=='w'?-99999-d:99999+d;
 if(g.in_draw())return 0;
 if(d==0)return ev(g);
 const w=g.turn()=='w';let best=w?-Infinity:Infinity;
 for(const m of g.moves().sort((x,y)=>sc(y)-sc(x))){
  g.move(m);const v=ab(g,d-1,a,b);g.undo();
  if(w){if(v>best)best=v;if(best>a)a=best}else{if(v<best)best=v;if(best<b)b=best}
  if(a>=b)break}
 return best}
function pick(g,d){
 const w=g.turn()=='w';let mv=null,bs=w?-Infinity:Infinity,a=-Infinity,b=Infinity;
 for(const m of g.moves({verbose:true}).sort((x,y)=>sc(y.san)-sc(x.san))){
  g.move(m.san);const v=ab(g,d-1,a,b);g.undo();
  if(w?v>bs:v<bs){bs=v;mv=m}
  if(w)a=Math.max(a,bs);else b=Math.min(b,bs)}
 return{mv,s:bs}}
function grade(g,san,d){
 const w=g.turn()=='w',{mv,s}=pick(g,d);
 g.move(san);const ps=ab(g,d-1,-1e9,1e9);g.undo();
 return{loss:Math.min(1500,Math.max(0,(w?1:-1)*(s-ps))),best:mv.san,why:explain(mv)}}

/* teaching text */
function explain(m){
 const p=[];
 if(/[kq]/.test(m.flags))p.push("Castling tucks the king to safety and brings a rook into play.");
 if(m.captured)p.push(`It captures a ${NM[m.captured]}.`);
 if(m.promotion)p.push("The pawn promotes to a "+NM[m.promotion]+"!");
 if(m.san.includes('#'))p.push("Checkmate!");else if(m.san.includes('+'))p.push("It gives check, forcing a reply.");
 if('nb'.includes(m.piece)&&/[18]$/.test(m.from))p.push("It develops a minor piece, the first job in the opening.");
 if(m.piece=='p'&&['d4','e4','d5','e5'].includes(m.to))p.push("It stakes a claim in the center.");
 if(!p.length)p.push(`It improves the ${NM[m.piece]}’s position.`);
 return p.join(' ')}
function why(m,i){
 if(m.piece=='q'&&i<12)return"Early queen trips can be chased by minor pieces, so develop knights and bishops first.";
 if(m.piece=='k'&&!/[kq]/.test(m.flags))return"Moving the king by hand loses castling rights. Castle instead when you can.";
 if(m.piece=='p'&&'ah'.includes(m.to[0])&&i<12)return"Edge pawns do little for the center early on.";
 if(m.captured)return"Before capturing, count attackers and defenders so you don’t lose the piece back.";
 if(i<12)return"Control the center, develop your pieces, and castle early.";
 return"Improve your least active piece and check every opponent threat first."}
const opening=h=>{const s=h.join(' ');for(const[k,n]of OPS)if(s==k||s.startsWith(k+' '))return n;return''};
const cls=l=>l<30?['g','Good']:l<80?['i','Inaccuracy']:l<200?['m','Mistake']:['b2','Blunder'];
function verdict(r,san){
 if(r.best==san)return"✅ Best move!";
 if(r.loss<30)return"✅ Good move.";
 if(r.loss<80)return`🟡 Inaccuracy. <b>${r.best}</b> was slightly better.`;
 if(r.loss<200)return`🟠 Mistake. Consider <b>${r.best}</b>: ${r.why}`;
 return`🔴 Blunder! <b>${r.best}</b> was much better. Always check what your opponent can capture.`}
const tip=()=>{const n=g.board().flat().filter(Boolean).length,h=g.history().length,a=TIPS[h<14?0:n<=12?2:1];return"💡 "+a[Math.floor(Math.random()*2)]};
const say=h=>{const d=document.createElement('div');d.className='msg';d.innerHTML=h;$('log').prepend(d)};

/* play */
const ai=()=>$('mode').value=='ai',side=()=>$('side').value,mine=()=>!ai()||g.turn()==side();
function play(mv,drag){return playNew(mv,drag)}
const tcMs=()=>+$('tc').value*60000;
const fmt=ms=>{const s=Math.max(0,Math.ceil(ms/1000));return Math.floor(s/60)+':'+String(s%60).padStart(2,'0')};
function clockHtml(c){return tcMs()?`<span class="clk${started&&!over&&!g.game_over()&&g.turn()==c?' act':''}${clk[c]<20000?' low':''}" data-c="${c}">${fmt(clk[c])}</span>`:''}
function updClk(){document.querySelectorAll('.clk').forEach(e=>{const c=e.dataset.c;e.textContent=fmt(clk[c]);e.classList.toggle('act',started&&!over&&!g.game_over()&&g.turn()==c);e.classList.toggle('low',clk[c]<20000)})}
function moved(mv){if(started){const n=Date.now();clk[mv.color]-=n-lastT}started=true;lastT=Date.now();snd(g.in_checkmate()?'end':g.in_check()?'chk':mv.captured?'cap':/[kq]/.test(mv.flags)?'cas':'mov')}
setInterval(()=>{if(!tcMs()||!started||over||g.game_over())return;const n=Date.now(),t=g.turn();clk[t]-=n-lastT;lastT=n;if(clk[t]<=0){clk[t]=0;over=`⏱️ ${t=='w'?'Black':'White'} wins on time`;snd('end');render();return}updClk()},200);
/* smooth slide */
function slide(m,el){const a=el.querySelector(`[data-s="${m.from}"]`),b=el.querySelector(`[data-s="${m.to}"] .pc`);if(!a||!b)return;const ra=a.getBoundingClientRect(),rb=b.parentNode.getBoundingClientRect();b.style.transform=`translate(${ra.left-rb.left}px,${ra.top-rb.top}px)`;b.getBoundingClientRect();b.classList.add('sl');b.style.transform=''}
/* sounds */
let AC=null,mute=false;
function ac(){try{AC=AC||new(window.AudioContext||window.webkitAudioContext)();if(AC.state=='suspended')AC.resume()}catch(e){}}
function tone(f,t,d,ty,v){const o=AC.createOscillator(),gn=AC.createGain(),n=AC.currentTime+t;o.type=ty;o.frequency.value=f;gn.gain.setValueAtTime(v,n);gn.gain.exponentialRampToValueAtTime(.001,n+d);o.connect(gn);gn.connect(AC.destination);o.start(n);o.stop(n+d)}
function snd(k){if(mute||!AC)return;const S={mov:()=>{tone(320,0,.07,'triangle',.3);tone(170,0,.1,'sine',.25)},cap:()=>{tone(210,0,.12,'square',.1);tone(100,0,.16,'triangle',.35)},cas:()=>{tone(300,0,.07,'triangle',.3);tone(400,.1,.08,'triangle',.3)},chk:()=>{tone(660,0,.1,'square',.08);tone(880,.1,.16,'square',.08)},end:()=>[523,415,330,262].forEach((f,i)=>tone(f,i*.16,.3,'sawtooth',.08))};S[k]&&S[k]()}
$('snd').onclick=()=>{mute=!mute;$('snd').textContent=mute?'🔇':'🔊';ac()};
/* board pointer interactions */
let dr=null;
$('bd').addEventListener('pointerdown',e=>{const s=e.target.closest('.sq');if(!s||busy||over||g.game_over()||!mine())return;ac();const q=s.dataset.s,p=g.get(q);
 if(p&&p.color==g.turn()&&!(sel&&g.moves({square:sel,verbose:true}).some(m=>m.to==q))){try{e.target.releasePointerCapture(e.pointerId)}catch(x){}sel=q;hint=null;render();dr={q,el:$('bd').querySelector(`[data-s="${q}"] .pc`),x:e.clientX,y:e.clientY,mv:false}}
 else{dr=null;tap(q)}});
addEventListener('pointermove',e=>{if(!dr||!dr.el)return;const dx=e.clientX-dr.x,dy=e.clientY-dr.y;if(!dr.mv&&Math.hypot(dx,dy)<8)return;dr.mv=true;dr.el.classList.add('dr');dr.el.style.transform=`translate(${dx}px,${dy}px) scale(1.18)`});
addEventListener('pointerup',e=>{if(!dr)return;const d=dr;dr=null;if(!d.mv)return;const t=document.elementFromPoint(e.clientX,e.clientY),s=t&&t.closest('#bd .sq'),to=s&&s.dataset.s;if(to&&g.moves({square:d.q,verbose:true}).some(m=>m.to==to))askPromo(d.q,to,mv=>play(mv,true));else{sel=null;render()}});
addEventListener('pointercancel',()=>{if(dr){dr=null;render()}});
/* lessons */
const LS=[
{n:'🧩 Board setup',s:[],i:"<b>Setting up the board.</b><br>• 8×8 squares. Each player must have a <b>light square at their bottom-right</b>.<br>• Back row, left to right: rook, knight, bishop, queen, king, bishop, knight, rook.<br>• The <b>queen goes on her own colour</b> (white queen on a light square, black queen on a dark one).<br>• Pawns fill the second row. <b>White moves first.</b><br><b>How pieces move:</b> pawn forward 1 (2 on its first move) and captures diagonally · knight in an L, jumps over pieces · bishop diagonals · rook straight lines · queen both · king one square.<br><b>Goal:</b> checkmate, meaning the enemy king is attacked and cannot escape."},
{n:'🚀 Opening',s:[["e4","Claims the center and opens lines for the queen and bishop."],["e5","Black takes the center too."],["Nf3","Develops a knight and attacks the e5 pawn."],["Nc6","Black defends e5 and develops."],["Bc4","Bishop aims at f7, Black’s weakest square. This is the Italian Game."],["Bc5","Black develops a bishop too."],["O-O","Castling: king safe, rook ready to join."],["Nf6","Black develops the last minor piece on that side."]],i:"<b>The opening</b> is roughly the first 10 moves. Three goals: 1) control the center, 2) develop knights and bishops, 3) castle. Press ▶ to see an example (Italian Game)."},
{n:'⚔️ Middlegame',f:'r3k3/8/8/3N4/8/8/8/4K3 w - - 0 1',s:[["Nc7+","A fork! The knight checks the king and attacks the rook at once."],["Kd7","The king must move out of check."],["Nxa8","The knight takes the rook. Material won."]],i:"<b>The middlegame</b> is about plans and tactics: improve your worst piece, keep your king safe, attack weak points, and hunt for forks, pins and skewers. Press ▶ to see a knight fork."},
{n:'🏁 Endgame',f:'4k3/8/4K3/4P3/8/8/8/8 w - - 0 1',s:[["Kd6","The king leads the pawn and takes the key squares in front of it."],["Kd8","Black tries to block."],["e6","The pawn advances with king support."],["Ke8","Black stays in front."],["e7","The pawn reaches the 7th rank."],["Kf7","The only square left."],["Kd7","The white king guards the promotion square."],["Kf6","Black can’t stop it."],["e8=Q","Promotion! The pawn becomes a queen."]],i:"<b>The endgame</b>: few pieces are left, so the king becomes a fighter. Activate your king, push passed pawns, and put rooks behind them. Press ▶ to see a king escort a pawn to promotion."},
{n:'♚ Back-rank mate',f:'6k1/5ppp/8/8/8/8/8/R3K3 w - - 0 1',s:[["Ra8#","Checkmate! The king is trapped by its own pawns. Give your king an escape square (luft) to avoid this."]],i:"<b>Back-rank mate.</b> A rook or queen checks along the back row while the king is boxed in by its own pawns. Find the mating move."},
{n:'🎓 Scholar’s mate',f:'r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4',s:[["Qxf7#","Queen and bishop gang up on f7. Beginners fall for this, so defend f7 early."]],i:"<b>Scholar’s mate.</b> Queen and bishop both aim at f7, the weakest square at the start. Find the finish."},
{n:'👑 Queen + king',f:'7k/8/5K2/8/8/8/8/6Q1 w - - 0 1',s:[["Qg7#","The king protects the queen and the queen covers every escape. Bring your king close, then deliver the queen."]],i:"<b>Queen and king mate.</b> The queen cannot do it alone: the king must help by protecting her. Find the mate."},
{n:'🚂 Two rooks',f:'7k/R7/8/8/8/8/8/1R4K1 w - - 0 1',s:[["Rb8#","The ladder: one rook cuts off a rank, the other checks on the next. Repeat until the king is on the edge."]],i:"<b>Two-rook ladder.</b> One rook blocks a row, the other gives check on the next. Find the final rung."},
{n:'🐴 Smothered mate',f:'6rk/6pp/8/6N1/8/8/8/6K1 w - - 0 1',s:[["Nf7#","The king is smothered by its own pieces and only a knight can check it, since knights jump."]],i:"<b>Smothered mate.</b> The king is surrounded by its own pieces and a knight delivers the final check. Find it."}];
let X={k:0,i:0};
function lsPick(k){X={k,i:0};lsShow(0,true)}
function lsShow(i,pick){
 const l=LS[X.k];i=Math.max(0,Math.min(l.s.length,i));const fwd=i==X.i+1&&!pick;X.i=i;
 const gm=new Chess(l.f);let m=null;for(let k=0;k<i;k++)m=gm.move(l.s[k][0]);
 draw($('xb'),gm,{last:m});if(fwd&&m){slide(m,$('xb'));ac();snd(gm.in_checkmate()?'end':m.captured?'cap':gm.in_check()?'chk':'mov')}
 $('xh').innerHTML=`<b>${l.n}</b> <span class="mut">${l.s.length?'· step '+i+' of '+l.s.length:''}</span>`;
 $('xt').innerHTML=i?`<b>${l.s[i-1][0]}</b>: ${l.s[i-1][1]}`:l.i;
 $('lpick').innerHTML=LS.map((x,k)=>`<span class="chip ${k==X.k?'g cur':'i'}" onclick="lsPick(${k})">${x.n}</span>`).join('')}
$('x0').onclick=()=>lsShow(0,true);$('x1').onclick=()=>lsShow(X.i-1,true);$('x2').onclick=()=>lsShow(X.i+1);$('x3').onclick=()=>lsShow(99,true);

/* learn: step through a game */
const L={rows:[],i:0,key:'',H:{},src:'play',on:false};
async function loadBuiltin(txt){
 const t=new Chess();
 if(!txt||!t.load_pgn(txt,{sloppy:true})){$('lteach').innerHTML="Couldn’t read that PGN. Paste the full game text.";return}
 if(t.pgn()==L.key&&L.rows.length)return;
 L.key=t.pgn();L.H=t.header();L.on=true;
 const hist=t.history({verbose:true}),gg=new Chess();L.rows=[];L.i=0;
 for(let i=0;i<hist.length;i++){
  const r=grade(gg,hist[i].san,3);gg.move(hist[i].san);L.rows.push({pm:hist[i],...r});
  $('lteach').innerHTML=`Analyzing move ${i+1} of ${hist.length}…`;draw($('lb'),gg,{last:hist[i]});
  await new Promise(x=>setTimeout(x,0))}
 L.on=false;summary();show(0)}
function nm(c){return c=='w'?L.H.White||'White':L.H.Black||'Black'}
function summary(){
 const R=L.rows,hist=R.map(r=>r.pm.san);let h=`<b>Game summary</b><div class="mut">📖 ${opening(hist)||'Opening not in my small book'}</div>`;
 for(const c of['w','b']){
  const rs=R.filter(r=>r.pm.color==c),n=rs.length||1,avg=Math.round(rs.reduce((a,r)=>a+r.loss,0)/n);
  const k={b2:0,m:0,i:0};rs.forEach(r=>{const x=cls(r.loss)[0];if(x in k)k[x]++});
  h+=`<div style="margin-top:8px"><b>${nm(c)}</b>: avg loss ${avg} cp · ${k.b2} blunders · ${k.m} mistakes · ${k.i} inaccuracies<br><span class="mut">${k.b2?"Lesson: before each move ask “what can my opponent capture after this?”":k.m?"Good fight! Cut mistakes by checking loose pieces each move.":"Clean play, now look for the most active move."}</span></div>`}
 $('lsum').innerHTML=h+'<div style="margin-top:10px" id="chips"></div>'}
function show(i){
 if(!L.rows.length||L.on)return;
 i=Math.max(0,Math.min(L.rows.length,i));const fwd=i==L.i+1;L.i=i;
 const gm=new Chess();for(let k=0;k<i;k++)gm.move(L.rows[k].pm.san);
 const r=L.rows[i-1];draw($('lb'),gm,{last:r&&r.pm});if(fwd&&r){slide(r.pm,$('lb'));ac();snd(gm.in_checkmate()?'end':r.pm.captured?'cap':gm.in_check()?'chk':'mov')}
 $('lhead').innerHTML=`<b>${nm('w')}</b> vs <b>${nm('b')}</b> <span class="mut">· move ${i} of ${L.rows.length}</span>`;
 if(!r)$('lteach').innerHTML="<b>Start position.</b> Press ▶ to step through the game. I’ll explain each move, grade it, and show better ideas.";
 else{const m=r.pm,c=cls(r.loss),best=r.best==m.san;
  $('lteach').innerHTML=`<b style="font-size:1.1rem">${Math.ceil(i/2)}${m.color=='w'?'.':'...'} ${m.san}</b> <span class="mut">by ${nm(m.color)}</span> <span class="bd ${best?'g':c[0]}">${best?'Best':c[1]}</span><p style="margin:8px 0 4px">${explain(m)}</p><p class="mut" style="margin:4px 0">📘 ${why(m,i)}</p>${best?'':`<p style="margin:4px 0">${r.loss>=30?'🔁':'ℹ️'} Engine’s choice: <b>${r.best}</b>. ${r.why}${r.loss>=30?` (about ${(r.loss/100).toFixed(1)} pawns better)`:''}</p>`}`}
 $('chips').innerHTML=L.rows.map((x,k)=>`<span class="chip ${cls(x.loss)[0]}${k+1==i?' cur':''}" onclick="show(${k+1})">${x.pm.color=='w'?Math.ceil((k+1)/2)+'. ':''}${x.pm.san}</span>`).join('')}
$('l0').onclick=()=>show(0);$('l1').onclick=()=>show(L.i-1);$('l2').onclick=()=>show(L.i+1);$('l3').onclick=()=>show(1e3);
document.addEventListener('keydown',e=>{if(e.key=='ArrowRight')show(L.i+1);if(e.key=='ArrowLeft')show(L.i-1)});
$('go').onclick=()=>{const v=$('pgn').value.trim();$('lk').innerHTML='';if(/^https:\/\/(www\.)?chess\.com\/\S*$/.test(v)){$('lk').innerHTML=`I can’t download chess.com games from this page. <a href="${encodeURI(v)}" target="_blank" rel="noopener">Open the game</a>, tap Share → PGN → Copy, come back and press 📋 Paste.`;return}L.src='pgn';L.key='';load(v)};
$('cb').onclick=async()=>{try{$('pgn').value=await navigator.clipboard.readText();$('go').click()}catch(e){$('lk').textContent='Clipboard is blocked here. Long-press the box and paste instead.'}};

function tab(t){
 document.querySelectorAll('.tabs button').forEach(b=>b.classList.toggle('on',b.dataset.t==t));
 document.querySelectorAll('.sec').forEach(s=>s.classList.toggle('on',s.id==t));
 if(t=='les'&&!$('xb').innerHTML)lsPick(0);if(t=='learn'){
  if(L.src=='play'){
   if(!g.history().length){draw($('lb'),new Chess(),{});$('lhead').innerHTML="<b>Learn</b>";$('lteach').innerHTML="Play a few moves first, then come back. I’ll replay your game and explain every move. Or paste a PGN below.";$('lsum').innerHTML='';L.key=''}
   else load(g.pgn())}
  else if(L.rows.length)show(L.i)}}
document.querySelectorAll('.tabs button').forEach(b=>b.onclick=()=>tab(b.dataset.t));
/* ===== v3 additions ===== */
let fin=false,ovW='';
const K='cc3',S={names:{w:'White',b:'Black'},theme:'auto',bt:'green',stats:{ai:{w:0,l:0,d:0},p2:{w:0,b:0,d:0}},hist:[],redo:[],pref:{}};
(function(){for(const key of[K,K+'bak']){try{const d=JSON.parse(localStorage.getItem(key)||'null');if(d&&typeof d=='object'){for(const k in d)if(k!='redo')S[k]=d[k];if(!Array.isArray(S.hist))S.hist=[];S.hist=S.hist.filter(h=>h&&h.pgn);return}}catch(e){}}})();
S.stats=Object.assign({ai:{w:0,l:0,d:0},p2:{w:0,b:0,d:0}},S.stats||{});
S.stats.ai=Object.assign({w:0,l:0,d:0},S.stats.ai||{});
S.stats.p2=Object.assign({w:0,b:0,d:0},S.stats.p2||{});
const save=()=>{try{const s=JSON.stringify(Object.assign({},S,{redo:[]}));JSON.parse(s);const old=localStorage.getItem(K);if(old)localStorage.setItem(K+'bak',old);localStorage.setItem(K,s)}catch(e){}};
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ap=()=>{const r=document.documentElement;S.theme=='auto'?r.removeAttribute('data-theme'):r.dataset.theme=S.theme;r.dataset.bt=S.bt};

/* UI injection */
$('lvl').innerHTML=['Beginner (random)','Easy','Medium','Hard','Expert'].map((n,i)=>`<option value="${i+1}"${i==1?' selected':''}>Lv ${i+1} ${n}</option>`).join('');
const x3=document.createElement('div');x3.className='acts';x3.style.gridTemplateColumns='repeat(3,1fr)';
x3.innerHTML='<button class="btn" id="rd"><i>↪️</i>Redo</button><button class="btn" id="rg"><i>🏳️</i>Resign</button><button class="btn" id="dw"><i>🤝</i>Draw</button>';
$('nw').parentNode.after(x3);
const sec=document.createElement('section');sec.id='more';sec.className='sec';
sec.innerHTML=`<div class="card"><b>⚙️ Settings</b><div class="set" style="margin-top:8px"><label>White name<input id="nw1" maxlength="16"></label><label>Black name<input id="nb1" maxlength="16"></label><label>Theme<select id="th"><option value="auto">Auto</option><option value="light">Light</option><option value="dark">Dark</option></select></label><label>Board<select id="bt"><option value="green">Green</option><option value="brown">Classic brown</option><option value="blue">Blue</option><option value="purple">Purple</option></select></label></div><p class="mut">Mode, difficulty, side and clock are remembered. Games auto-save after every move.</p></div>
<div class="card"><b>💾 Game tools</b><div class="row2" style="margin:8px 0"><button class="btn p" id="t1">Copy PGN</button><button class="btn p" id="t2">Copy FEN</button><button class="btn p" id="t3">Resume saved</button><button class="btn p" id="t4">Import</button></div><textarea id="io" placeholder="Paste a FEN or PGN here, then tap Import"></textarea><div class="mut" id="nt"></div></div>
<div class="card"><b>📊 Stats</b><div id="stt" style="margin-top:6px"></div></div><div class="card"><b>🗂 Game history</b><div id="hl"></div></div>`;
$('les').after(sec);
const tb=document.createElement('button');tb.dataset.t='more';tb.innerHTML='<i>⚙️</i>More';tb.onclick=()=>{renderMore();tab('more')};document.querySelector('.tabs').append(tb);
const note=m=>$('nt').textContent=m;
function renderMore(){
 $('nw1').value=S.names.w;$('nb1').value=S.names.b;$('th').value=S.theme;$('bt').value=S.bt;
 const a=S.stats.ai,p=S.stats.p2;
 $('stt').innerHTML=`vs Computer: <b>${a.w}</b> wins · <b>${a.l}</b> losses · <b>${a.d}</b> draws<br>2 Players: White <b>${p.w}</b> · Black <b>${p.b}</b> · draws <b>${p.d}</b>`;
 $('hl').innerHTML=S.hist.length?S.hist.map((h,i)=>`<div class="msg"><b>${esc(h.t)}</b><br><span class="mut">${new Date(h.d).toLocaleDateString()} · ${h.n} moves · ${esc(h.m)}</span> <button class="chip g" onclick="replay(${i})">Replay</button></div>`).join(''):'<div class="mut" style="margin-top:6px">No finished games yet.</div>'}
function replay(i){L.src='pgn';L.key='';tab('learn');load(S.hist[i].pgn)}
async function copy(t,n){$('io').value=t;try{await navigator.clipboard.writeText(t);note(n+' copied.')}catch(e){$('io').select();note(n+' is in the box below. Copy it manually.')}}
$('nw1').oninput=e=>{S.names.w=e.target.value.slice(0,16)||'White';save();render()};
$('nb1').oninput=e=>{S.names.b=e.target.value.slice(0,16)||'Black';save();render()};
$('th').onchange=e=>{S.theme=e.target.value;save();ap()};$('bt').onchange=e=>{S.bt=e.target.value;save();ap()};
$('t1').onclick=()=>copy(g.pgn()||'(no moves yet)','PGN');$('t2').onclick=()=>copy(g.fen(),'FEN');$('t3').onclick=resume;$('t4').onclick=importTxt;
function kick(){if(!g.game_over()&&!over&&ai()&&g.turn()!=side()){busy=true;render();setTimeout(comp,400)}}
function importTxt(){
 const v=$('io').value.trim();if(!v)return note('Paste a FEN or PGN first.');
 const f=new Chess();
 if(f.validate_fen(v).valid){newGame();g=new Chess(v);fin=true;render();tab('play');kick();return note('Position loaded.')}
 if(f.load_pgn(v,{sloppy:true})){newGame();g=f;fin=true;render();tab('play');kick();return note('Game loaded.')}
 note('Could not read that FEN or PGN.')}
function resume(){
 let d;try{d=JSON.parse(localStorage.getItem(K+'g'))}catch(e){}
 if(!d||!d.pgn)return note('No saved game yet.');
 const mode=d.mode=='cc'?'2p':d.mode;
 $('mode').value=mode;$('lvl').value=d.lvl;$('side').value=d.side;$('tc').value=d.tc;
 g=new Chess();g.load_pgn(d.pgn);clk=d.clk;started=g.history().length>0;lastT=Date.now();over='';ovW='';fin=false;
 flip=mode=='ai'&&d.side=='b';last=null;sel=hint=null;busy=false;t0=Date.now();closeModal();tab('play');render();kick()}
function autosave(){try{if(g.game_over()||over)localStorage.removeItem(K+'g');else localStorage.setItem(K+'g',JSON.stringify({pgn:g.pgn(),mode:$('mode').value,lvl:$('lvl').value,side:$('side').value,tc:$('tc').value,clk}))}catch(e){}}

/* overridden core functions (later declarations win) */
function moved(mv){S.redo=[];if(started){const n=Date.now();clk[mv.color]-=n-lastT}started=true;lastT=Date.now();snd(g.in_checkmate()?'end':g.in_check()?'chk':mv.captured?'cap':/[kq]/.test(mv.flags)?'cas':'mov');autosave()}
function end(){return g.game_over()}
function draw(el,gm,o){
 const lg=o.sel?gm.moves({square:o.sel,verbose:true}):[],targets=new Set(lg.map(m=>m.to));let ks=null;
 if(gm.in_check()){const t=gm.turn();gm.board().forEach((row,r)=>row.forEach((p,c)=>{if(p&&p.type=='k'&&p.color==t)ks='abcdefgh'[c]+(8-r)}))}
 let h='';
 for(let r=0;r<8;r++)for(let c=0;c<8;c++){
  const rr=o.flip?7-r:r,cc=o.flip?7-c:c,sq='abcdefgh'[cc]+(8-rr),p=gm.get(sq),k=['sq',(rr+cc)%2?'d':'l'];
  if(sq==o.sel||(o.last&&(sq==o.last.from||sq==o.last.to)))k.push('lm');
  if(o.hint&&(sq==o.hint.from||sq==o.hint.to))k.push('bm');
  if(sq==ks)k.push('ck');
  h+=`<div class="${k.join(' ')}" data-s="${sq}"${c==0?` data-r="${8-rr}"`:''}${r==7?` data-f="${'abcdefgh'[cc]}"`:''}>${targets.has(sq)?`<i class="dot${p?' cap':''}"></i>`:''}${p?`<span class="pc ${p.color}">${GL[p.type]}\uFE0E</span>`:''}</div>`}
 el.innerHTML=h}
function render(){
 draw($('bd'),g,{sel,last,flip,hint});if(anim){slide(anim,$('bd'));anim=null}
 const md=$('mode').value;
 $('coach').hidden=md=='2p';$('hn').hidden=md!='ai';$('lvl').parentNode.hidden=md=='2p';$('side').parentNode.hidden=md!='ai';
 const op=opening(g.history()),W=esc(S.names.w),B=esc(S.names.b);let t;
 if(over)t=over;
 else if(g.in_checkmate())t=`🏆 Checkmate! ${g.turn()=='w'?B:W} wins`;
 else if(g.in_draw())t="🤝 Draw by "+(g.in_stalemate()?"stalemate":g.in_threefold_repetition()?"repetition":g.insufficient_material()?"insufficient material":"50-move rule");
 else if(busy)t="🤔 Computer is thinking…";
 else t=(g.turn()=='w'?W:B)+" to move"+(g.in_check()?" · check!":"");
 $('st').innerHTML=t+(op?`<span class="tag">📖 ${op}</span>`:'')+(md!='2p'?`<span class="tag">⚖️ ${(ev(g)/100).toFixed(1)}</span>`:'');
 $('pt').innerHTML=bar(flip?'w':'b');$('pbm').innerHTML=bar(flip?'b':'w');
 const h=g.history();$('mv').innerHTML=h.map((m,i)=>(i%2?'':`<span>${i/2+1}.</span>`)+`<b>${m}</b>`).join('');$('mv').scrollLeft=1e5;
 if((over||g.game_over())&&!fin){fin=true;setTimeout(showResult,700)}}
/* result screen */
function closeModal(){const m=$('mdl');if(m)m.remove()}
function modal(h){closeModal();const d=document.createElement('div');d.className='modal';d.id='mdl';d.innerHTML=`<div class="card">${h}</div>`;document.body.append(d);return d}
function showResult(){
 const mc=g.in_checkmate(),md=$('mode').value,n=g.history().length,dur=Date.now()-t0;
 const w=mc?(g.turn()=='w'?'b':'w'):ovW||(/Black wins/.test(over)?'b':/White wins/.test(over)?'w':'d');
 const why=over?over.replace(/^\S+\s/,''):mc?'by checkmate':g.in_stalemate()?'stalemate':g.in_threefold_repetition()?'threefold repetition':g.insufficient_material()?'insufficient material':'fifty-move rule';
 const title=w=='d'?'Draw':md=='ai'?(w==side()?'You win!':'Computer wins'):esc(S.names[w])+' wins';
 const s=S.stats;if(md=='ai')s.ai[w=='d'?'d':w==side()?'w':'l']++;else s.p2[w]++;
 const pn=c=>md=='ai'&&c!=side()?'Computer':S.names[c];
 addRec({d:Date.now(),n,m:title.replace(/&[a-z#0-9]+;/g,'')+' · '+why,pgn:g.pgn(),t:pn('w')+' vs '+pn('b')});S.hist.length=Math.min(S.hist.length,100);save();
 try{localStorage.removeItem(K+'g')}catch(e){}
 modal(`<div style="font-size:2.4rem">${w=='d'?'🤝':'🏆'}</div><h2>${title}</h2><p class="mut">${esc(why)}</p><div class="mut">⏱ ${fmt(dur)} · ${n} moves</div><div class="row2" style="margin-top:12px"><button class="btn p" id="m1">Play again</button><button class="btn p" id="m2">Review game</button></div><div class="row2" style="margin-top:8px"><button class="btn" id="m3">Copy PGN</button><button class="btn" id="m4">Close</button></div>`);
 $('m1').onclick=newGame;$('m2').onclick=()=>{closeModal();tab('learn')};$('m3').onclick=()=>{copy(g.pgn(),'PGN');closeModal()};$('m4').onclick=closeModal}

/* undo / redo / resign / draw */
$('un').onclick=()=>{
 if(busy||over||g.game_over()||!g.history().length)return;
 const u=[];let m=g.undo();m&&u.push(m.san);
 if($('mode').value=='ai'&&g.turn()!=side()){m=g.undo();m&&u.push(m.san)}
 S.redo.push(u.reverse());sel=last=hint=null;autosave();render();
 if($('mode').value=='ai'&&g.turn()!=side()&&!g.game_over())kick()};
$('rd').onclick=()=>{if(busy||over||g.game_over()||!S.redo.length)return;S.redo.pop().forEach(s=>{last=g.move(s)});sel=hint=null;snd('mov');autosave();render()};
$('rg').onclick=()=>{
 if(over||g.game_over())return;const md=$('mode').value;
 const c=md=='ai'?side():g.turn();over=`🏳️ ${esc(S.names[c])} resigned`;ovW=c=='w'?'b':'w';
 snd('end');autosave();render()};
$('dw').onclick=()=>{
 if(busy||over||g.game_over()||!g.history().length)return;
 if($('mode').value=='ai'){
  if((side()=='w'?-1:1)*ev(g)<=30){over='🤝 Draw agreed';ovW='d';render()}else say("🤝 The computer declines the draw offer.");return}
 const a=g.turn(),b=a=='w'?'b':'w';
 modal(`<h2>Draw offer</h2><p>${esc(S.names[a])} offers a draw.<br>${esc(S.names[b])}, do you accept?</p><div class="row2"><button class="btn p" id="y">Accept</button><button class="btn" id="n">Decline</button></div>`);
 $('y').onclick=()=>{closeModal();over='🤝 Draw agreed';ovW='d';render()};$('n').onclick=closeModal};

/* remembered preferences + theme */
if(S.pref.mode=='cc')S.pref.mode='2p';
['mode','lvl','side','tc'].forEach(id=>{if(S.pref[id])$(id).value=S.pref[id];$(id).addEventListener('change',()=>{S.pref[id]=$(id).value;save()})});
ap();

/* ===== v4 ===== personalityManager | difficultyManager | openingManager | memoryManager | gameAnalyzer | gameController */
