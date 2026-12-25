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
const say=h=>{const d=document.createElement('div');d.className='msg';d.innerHTML=h;$('log').prepend(d);return d};

/* board drawing (shared by Play and Learn) */
function draw(el,gm,o){
 const lg=o.sel?gm.moves({square:o.sel,verbose:true}):[];let h='';
 for(let r=0;r<8;r++)for(let c=0;c<8;c++){
  const rr=o.flip?7-r:r,cc=o.flip?7-c:c,sq='abcdefgh'[cc]+(8-rr),p=gm.get(sq),k=['sq',(rr+cc)%2?'d':'l'];
  if(sq==o.sel||(o.last&&(sq==o.last.from||sq==o.last.to)))k.push('lm');
  if(o.hint&&(sq==o.hint.from||sq==o.hint.to))k.push('bm');
  h+=`<div class="${k.join(' ')}" data-s="${sq}"${c==0?` data-r="${8-rr}"`:''}${r==7?` data-f="${'abcdefgh'[cc]}"`:''}>${lg.some(m=>m.to==sq)?`<i class="dot${p?' cap':''}"></i>`:''}${p?`<span class="pc ${p.color}">${GL[p.type]}\uFE0E</span>`:''}</div>`}
 el.innerHTML=h}

/* play */
const ai=()=>$('mode').value=='ai',side=()=>$('side').value,mine=()=>!ai()||g.turn()==side();
function bar(c){
 const o=c=='w'?'b':'w',cnt={p:0,n:0,b:0,r:0,q:0},mat={w:0,b:0};
 g.board().flat().filter(Boolean).forEach(x=>{if(x.type!='k'){mat[x.color]+=PV[x.type];if(x.color==o)cnt[x.type]++}});
 const st={p:8,n:2,b:2,r:2,q:1};let s='';
 for(const t of'qrbnp')s+=GL[t].repeat(Math.max(0,st[t]-cnt[t]))+'\uFE0E'.repeat(0);
 const d=Math.round((mat[c]-mat[o])/100),nm=ai()?(c==side()?'You':`Computer (Lv ${$('lvl').value})`):(c=='w'?'White':'Black');
 return`<span class="av">${ai()&&c!=side()?'🤖':c=='w'?'⚪':'⚫'}</span>${nm}<span class="cp">${s}${d>0?`<em>+${d}</em>`:''}</span>${clockHtml(c)}`}
function render(){
 draw($('bd'),g,{sel,last,flip,hint});if(anim){slide(anim,$('bd'));anim=null}$('coach').hidden=!ai();$('hn').hidden=!ai();$('lvl').parentNode.hidden=!ai();$('side').parentNode.hidden=!ai();
 const op=opening(g.history());let t;
 if(over)t=over;else if(g.in_checkmate())t=`🏆 Checkmate! ${g.turn()=='w'?'Black':'White'} wins`;
 else if(g.in_draw())t="🤝 Draw by "+(g.in_stalemate()?"stalemate":g.in_threefold_repetition()?"repetition":g.insufficient_material()?"insufficient material":"50-move rule");
 else if(busy)t="🤔 Computer is thinking…";
 else t=(g.turn()=='w'?'White':'Black')+" to move"+(g.in_check()?" · check!":"");
 $('st').innerHTML=t+(op?`<span class="tag">📖 ${op}</span>`:'');
 $('pt').innerHTML=bar(flip?'w':'b');$('pbm').innerHTML=bar(flip?'b':'w');
 const h=g.history();$('mv').innerHTML=h.map((m,i)=>(i%2?'':`<span>${i/2+1}.</span>`)+`<b>${m}</b>`).join('');$('mv').scrollLeft=1e5}
const _oldClick=e=>{
 const s=e.target.closest('.sq');if(!s||busy||g.game_over()||!mine())return;
 const q=s.dataset.s;hint=null;
 if(sel){const mv=g.moves({square:sel,verbose:true}).find(m=>m.to==q&&(!m.promotion||m.promotion=='q'));if(mv)return play(mv)}
 const p=g.get(q);sel=p&&p.color==g.turn()&&q!=sel?q:null;render()};
function play(mv,drag){return playNew(mv,drag)}
function playOld(mv){
 sel=null;hint=null;const r=grade(g,mv.san,2),who=g.turn()=='w'?'White':'Black';
 g.move(mv.san);last=mv;
 say(`<b>${ai()?'You':who}: ${mv.san}</b>. ${explain(mv)}<br>${verdict(r,mv.san)}`);
 if(!end()&&ai()){busy=true;setTimeout(comp,120)}render()}
function comp(){
 if(g.game_over()||mine()||over){busy=false;render();return}
 const lv=+$('lvl').value,ms=g.moves({verbose:true});
 const m=lv==1&&Math.random()<.4?ms[Math.floor(Math.random()*ms.length)]:pick(g,lv).mv;
 g.move(m.san);last=m;busy=false;anim=m;moved(m);
 say(`<b>Computer: ${m.san}</b>. ${explain(m)}<br><span class="mut">${tip()}</span>`);end();render()}
function end(){
 if(!g.game_over())return false;
 say(`🏁 Game over. Tap <b>Learn</b> to review every move.`);return true}
function newGame(){
 g=new Chess();sel=last=hint=null;busy=false;flip=ai()&&side()=='b';L.src='play';$('log').innerHTML='';clk={w:tcMs(),b:tcMs()};started=false;over='';anim=null;
 if(ai())say("Welcome! Tap a piece then a dot, or drag it. 💡 Hint shows the best move in blue. After the game, open My Game for a move-by-move lesson.");
 if(ai()&&side()=='b'){busy=true;setTimeout(comp,250)}render()}
$('nw').onclick=newGame;$('tc').onchange=newGame;$('mode').onchange=newGame;$('side').onchange=newGame;
$('fl').onclick=()=>{flip=!flip;render()};
$('un').onclick=()=>{if(busy||over)return;g.undo();if(ai()&&g.turn()!=side())g.undo();sel=last=hint=null;render();if(ai()&&!mine()&&!g.game_over()){busy=true;render();setTimeout(comp,150)}};
$('hn').onclick=()=>{if(busy||over||g.game_over()||!mine())return;const{mv}=pick(g,3);hint=mv;render();say(`💡 <b>Hint: ${mv.san}</b>. ${explain(mv)}`)};
$('lg').onclick=()=>tab('learn');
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
/* tap + drag */
function tap(q){if(busy||g.game_over()||!mine()||over)return;hint=null;if(sel){const mv=g.moves({square:sel,verbose:true}).find(m=>m.to==q&&(!m.promotion||m.promotion=='q'));if(mv)return play(mv)}const p=g.get(q);sel=p&&p.color==g.turn()&&q!=sel?q:null;render()}
function playNew(mv,drag){
 sel=hint=null;const pre=ai()?new Chess(g.fen()):null;
 g.move(mv.san);last=mv;if(!drag)anim=mv;moved(mv);
 const go=!end()&&ai()&&!over;if(go)busy=true;render();
 if(pre||go)setTimeout(()=>{if(pre){const r=grade(pre,mv.san,2);say(`<b>You: ${mv.san}</b>. ${explain(mv)}<br>${verdict(r,mv.san)}`)}if(go)setTimeout(comp,250)},300)}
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
function nm(c){return esc(c=='w'?L.H.White||'White':L.H.Black||'Black')}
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
document.addEventListener('keydown',e=>{if(!$('learn').classList.contains('on')||['INPUT','TEXTAREA','SELECT'].includes(e.target.tagName))return;if(e.key=='ArrowRight')show(L.i+1);if(e.key=='ArrowLeft')show(L.i-1)});
$('go').onclick=()=>{const v=$('pgn').value.trim();$('lk').innerHTML='';if(/^https:\/\/(www\.)?chess\.com\/\S*$/.test(v)){$('lk').innerHTML=`I can’t download chess.com games from this page. <a href="${encodeURI(v)}" target="_blank" rel="noopener">Open the game</a>, tap Share → PGN → Copy, come back and press 📋 Paste.`;return}L.src='pgn';L.key='';load(v)};
$('cb').onclick=async()=>{try{$('pgn').value=await navigator.clipboard.readText();$('go').click()}catch(e){$('lk').textContent='Clipboard is blocked here. Long-press the box and paste instead.'}};

function tab(t){
 document.querySelectorAll('.tabs button').forEach(b=>{const current=b.dataset.t==t;b.classList.toggle('on',current);if(current)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current')});
 document.querySelectorAll('.sec').forEach(s=>s.classList.toggle('on',s.id==t));
 if(t=='les'&&!$('xb').innerHTML)lsPick(0);if(t=='learn'){
  if(L.src=='play'){
   if(!g.history().length){draw($('lb'),new Chess(),{});$('lhead').innerHTML="<b>Learn</b>";$('lteach').innerHTML="Play a few moves first, then come back. I’ll replay your game and explain every move. Or paste a PGN below.";$('lsum').innerHTML='';L.key=''}
   else load(g.pgn())}
  else if(L.rows.length)show(L.i)}}
document.querySelectorAll('.tabs button').forEach(b=>b.onclick=()=>tab(b.dataset.t));
/* ===== v3 additions ===== */
let fin=false,ovW='',t0=Date.now();
const K='cc3',S={names:{w:'White',b:'Black'},theme:'auto',bt:'green',stats:{ai:{w:0,l:0,d:0},p2:{w:0,b:0,d:0}},hist:[],redo:[],pref:{}};
(function(){for(const key of[K,K+'bak']){try{const d=JSON.parse(localStorage.getItem(key)||'null');if(d&&typeof d=='object'){for(const k in d)if(k!='redo')S[k]=d[k];if(!Array.isArray(S.hist))S.hist=[];S.hist=S.hist.filter(h=>h&&h.pgn);return}}catch(e){}}})();
const save=()=>{try{const s=JSON.stringify(Object.assign({},S,{redo:[]}));JSON.parse(s);const old=localStorage.getItem(K);if(old)localStorage.setItem(K+'bak',old);localStorage.setItem(K,s)}catch(e){}};
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const st3=document.createElement('style');
st3.textContent=`.sq.ck{background-image:radial-gradient(circle,#ff3b3b 0,rgba(255,59,59,.45) 50%,transparent 78%)}
.modal{position:fixed;inset:0;background:rgba(0,0,0,.55);display:grid;place-items:center;z-index:20;padding:20px}.modal .card{max-width:360px;width:100%;text-align:center}.modal h2{margin:4px 0}
input{font:inherit;color:var(--fg);background:var(--card);border:1px solid var(--bd);border-radius:10px;padding:10px;width:100%}
:root[data-bt="brown"]{--l:#f0d9b5;--d:#b58863}:root[data-bt="blue"]{--l:#dee3e6;--d:#8ca2ad}:root[data-bt="purple"]{--l:#ececec;--d:#8877b7}`;
document.head.append(st3);
const ap=()=>{const r=document.documentElement;S.theme=='auto'?r.removeAttribute('data-theme'):r.dataset.theme=S.theme;r.dataset.bt=S.bt};

/* UI injection */
$('lvl').innerHTML=['Beginner (random)','Easy','Medium','Hard','Expert'].map((n,i)=>`<option value="${i+1}"${i==1?' selected':''}>Lv ${i+1} ${n}</option>`).join('');
const x3=document.createElement('div');x3.id='extraActs';x3.className='acts';x3.style.gridTemplateColumns='repeat(3,1fr)';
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
function kick(){const md=$('mode').value;if(!g.game_over()&&!over&&md=='ai'&&g.turn()!=side()){busy=true;render();setTimeout(comp,400)}}
function importTxt(){
 const v=$('io').value.trim();if(!v)return note('Paste a FEN or PGN first.');
 const f=new Chess();
 if(f.validate_fen(v).valid){newGame();g=new Chess(v);fin=true;render();tab('play');kick();return note('Position loaded.')}
 if(f.load_pgn(v,{sloppy:true})){newGame();g=f;fin=true;render();tab('play');kick();return note('Game loaded.')}
 note('Could not read that FEN or PGN.')}
function resume(){
 let d;try{d=JSON.parse(localStorage.getItem(K+'g'))}catch(e){}
 if(!d||!d.pgn)return note('No saved game yet.');
 const savedMode=d.mode=='2p'?'2p':'ai';
 $('mode').value=savedMode;$('lvl').value=d.lvl;$('side').value=d.side;$('tc').value=d.tc;
 g=new Chess();g.load_pgn(d.pgn);clk=d.clk;started=g.history().length>0;lastT=Date.now();over='';ovW='';fin=false;
 flip=savedMode=='ai'&&d.side=='b';last=null;sel=hint=null;busy=false;t0=Date.now();closeModal();tab('play');render();kick()}
function autosave(){try{if(g.game_over()||over)localStorage.removeItem(K+'g');else localStorage.setItem(K+'g',JSON.stringify({pgn:g.pgn(),mode:$('mode').value,lvl:$('lvl').value,side:$('side').value,tc:$('tc').value,clk}))}catch(e){}}

/* overridden core functions (later declarations win) */
function moved(mv){S.redo=[];if(started){const n=Date.now();clk[mv.color]-=n-lastT}started=true;lastT=Date.now();snd(g.in_checkmate()?'end':g.in_check()?'chk':mv.captured?'cap':/[kq]/.test(mv.flags)?'cas':'mov');autosave()}
function end(){return g.game_over()}
function draw(el,gm,o){
 const focused=el.contains(document.activeElement)?document.activeElement.dataset.s:null;
 el.setAttribute('role','grid');
 const lg=o.sel?gm.moves({square:o.sel,verbose:true}):[];let ks=null;
 if(gm.in_check()){const t=gm.turn();gm.board().forEach((row,r)=>row.forEach((p,c)=>{if(p&&p.type=='k'&&p.color==t)ks='abcdefgh'[c]+(8-r)}))}
 let h='';
 for(let r=0;r<8;r++)for(let c=0;c<8;c++){
  const rr=o.flip?7-r:r,cc=o.flip?7-c:c,sq='abcdefgh'[cc]+(8-rr),p=gm.get(sq),k=['sq',(rr+cc)%2?'d':'l'];
  if(sq==o.sel||(o.last&&(sq==o.last.from||sq==o.last.to)))k.push('lm');
  if(o.hint&&(sq==o.hint.from||sq==o.hint.to))k.push('bm');
  if(sq==ks)k.push('ck');
  const label=`${sq}, ${p?(p.color=='w'?'White':'Black')+' '+NM[p.type]:'empty square'}`;
  h+=`<div class="${k.join(' ')}" data-s="${sq}" role="gridcell" tabindex="-1" aria-label="${esc(label)}" aria-selected="${sq==o.sel}"${c==0?` data-r="${8-rr}"`:''}${r==7?` data-f="${'abcdefgh'[cc]}"`:''}>${lg.some(m=>m.to==sq)?`<i class="dot${p?' cap':''}" aria-hidden="true"></i>`:''}${p?`<span class="pc ${p.color}" aria-hidden="true">${GL[p.type]}\uFE0E</span>`:''}</div>`}
 el.innerHTML=h;
 if(focused)el.querySelector(`[data-s="${focused}"]`)?.focus({preventScroll:true})}
function bar(c){
 const o=c=='w'?'b':'w',cnt={p:0,n:0,b:0,r:0,q:0},mat={w:0,b:0};
 g.board().flat().filter(Boolean).forEach(p=>{if(p.type!='k'){mat[p.color]+=PV[p.type];if(p.color==o)cnt[p.type]++}});
 const sx={p:8,n:2,b:2,r:2,q:1};let s='';for(const t of'qrbnp')s+=GL[t].repeat(Math.max(0,sx[t]-cnt[t]));
 const md=$('mode').value,bot=md=='ai'&&c!=side(),d=Math.round((mat[c]-mat[o])/100);
 return`<span class="av">${bot?'🤖':c=='w'?'⚪':'⚫'}</span>${bot?`Computer (Lv ${$('lvl').value})`:esc(S.names[c])}<span class="cp">${s}${d>0?`<em>+${d}</em>`:''}</span>${clockHtml(c)}`}
function render(){
 draw($('bd'),g,{sel,last,flip,hint});if(anim){slide(anim,$('bd'));anim=null}
 const md=$('mode').value;
 $('coach').hidden=md=='2p';$('hn').hidden=md!='ai';$('lvl').parentNode.hidden=md=='2p';$('side').parentNode.hidden=md!='ai';$('dw').hidden=false;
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
function comp(){
 const md=$('mode').value;
 if(g.game_over()||over||(md=='ai'&&mine())){busy=false;render();return}
 const lv=+$('lvl').value,ms=g.moves({verbose:true});
 const m=lv==1?ms[Math.floor(Math.random()*ms.length)]:pick(g,lv-1).mv;
 g.move(m.san);last=m;anim=m;moved(m);
 busy=false;
 say(`<b>Computer: ${m.san}</b>. ${explain(m)}<br><span class="mut">${tip()}</span>`);
 render()}
function newGame(){
 g=new Chess();sel=last=hint=null;busy=false;S.redo=[];fin=false;ovW='';closeModal();
 const md=$('mode').value;flip=md=='ai'&&side()=='b';L.src='play';$('log').innerHTML='';
 clk={w:tcMs(),b:tcMs()};started=false;over='';anim=null;t0=Date.now();autosave();
 if(md=='ai')say("Welcome! Tap a piece then a dot, or drag it. 💡 Hint shows the best move in blue. After the game, open My Game for a move-by-move lesson.");
 if(md=='ai'&&side()=='b'){busy=true;setTimeout(comp,250)}
 render()}

/* result screen */
function closeModal(){const m=$('mdl');if(m)m.remove()}
function modal(h){closeModal();const d=document.createElement('div');d.className='modal';d.id='mdl';d.setAttribute('role','dialog');d.setAttribute('aria-modal','true');d.setAttribute('aria-label','Chess game dialog');d.innerHTML=`<div class="card">${h}</div>`;document.body.append(d);d.querySelector('button')?.focus();return d}
function showResult(){
 const mc=g.in_checkmate(),md=$('mode').value,n=g.history().length,dur=Date.now()-t0;
 const w=mc?(g.turn()=='w'?'b':'w'):ovW||(/Black wins/.test(over)?'b':/White wins/.test(over)?'w':'d');
 const why=over?over.replace(/^\S+\s/,''):mc?'by checkmate':g.in_stalemate()?'stalemate':g.in_threefold_repetition()?'threefold repetition':g.insufficient_material()?'insufficient material':'fifty-move rule';
 const title=w=='d'?'Draw':md=='ai'?(w==side()?'You win!':'Computer wins'):esc(S.names[w])+' wins';
 const s=S.stats;if(md=='ai')s.ai[w=='d'?'d':w==side()?'w':'l']++;else if(md=='2p')s.p2[w]++;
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
['mode','lvl','side','tc'].forEach(id=>{if(S.pref[id])$(id).value=S.pref[id];$(id).addEventListener('change',()=>{S.pref[id]=$(id).value;save()})});
ap();

/* ===== v4 ===== personalityManager | difficultyManager | openingManager | memoryManager | gameAnalyzer | gameController */
S.recent=S.recent||[];S.lastP=S.lastP||[];
let CP={},curW=null;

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
function comp(){
 const md=$('mode').value;
 if(g.game_over()||over||(md=='ai'&&mine())){busy=false;render();return}
 const c=g.turn(),cf=ensureCP(c),P=PERS[cf.p],ms=g.moves({verbose:true});
 const bk=bookMove(c,P);let m=bk&&ms.find(x=>x.san==bk);
 if(!m)m=think(P,cf.d);
 g.move(m.san);last=m;anim=m;moved(m);
 busy=false;
 say(`<b>Computer (${P.n})</b> plays <b>${m.san}</b>${bk?` <span class="mut">· ${cf.open.n}</span>`:''}. ${explain(m)}<br><span class="mut">${tip()}</span>`);
 render()}
function newGame(){
 g=new Chess();sel=last=hint=null;busy=false;S.redo=[];fin=false;ovW='';closeModal();CP={};gen++;coachGen++;thinkFen='';SF.stop();
 const md=$('mode').value;flip=md=='ai'&&side()=='b';L.src='play';$('log').innerHTML='';
 clk={w:tcMs(),b:tcMs()};started=false;over='';anim=null;t0=Date.now();
 if(md=='ai'){const cf=ensureCP(side()=='w'?'b':'w'),P=PERS[cf.p];say(`You face a <b>${P.n}</b> opponent (${DIF[cf.d].n}) that ${P.t}. Tap a piece then a dot, or drag it.${memTip()}`)}
 if(md=='ai'&&side()=='b'){busy=true;setTimeout(comp,250)}
 autosave();render()}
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
const r4=render;render=function(){r4();const md=$('mode').value;$('pers').parentNode.hidden=md=='2p'};
['mode','lvl','side','tc','pers'].forEach(id=>{const v=S.pref[id];if(v&&[...$(id).options].some(o=>o.value==v))$(id).value=v;$(id).addEventListener('change',()=>{S.pref[id]=$(id).value;save()})});
['pers','lvl'].forEach(id=>$(id).onchange=newGame);

/* ===== v5 ===== promotion dialog | engine (Stockfish worker) | evaluation | coach */
let thinkFen='',gen=0,coachGen=0,LB=null,hintBusy=false;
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
let activeSquare='e2';
$('bd').addEventListener('keydown',e=>{
 const cells=[...$('bd').children],current=e.target.closest('.sq'),index=current?cells.indexOf(current):cells.findIndex(s=>s.dataset.s==activeSquare);
 const delta={ArrowLeft:-1,ArrowRight:1,ArrowUp:-8,ArrowDown:8}[e.key];
 if(delta!==undefined){
  const next=index+delta;
  if(next>=0&&next<64&&((delta==1||delta==-1)?Math.floor(next/8)==Math.floor(index/8):true)){
   e.preventDefault();activeSquare=cells[next].dataset.s;cells[next].focus()}
  return}
 if(e.key=='Enter'||e.key==' '){e.preventDefault();const q=current?current.dataset.s:activeSquare;tap(q)}
});

/* --- engine manager: one Stockfish web worker, loaded lazily, cancellable --- */
const U2=m=>m.from+m.to+(m.promotion||'');
const SF={w:null,ready:null,cur:null,q:[],warned:0,_ok:null,
 init(){if(this.ready)return this.ready;
  return this.ready=(async()=>{
   const b64=document.getElementById('sfz').textContent.trim(),bin=Uint8Array.from(atob(b64),c=>c.charCodeAt(0));
   const ab=await new Response(new Blob([bin]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
   const w=new Worker(URL.createObjectURL(new Blob([ab],{type:'text/javascript'})));this.w=w;
   await new Promise((ok,no)=>{const t=setTimeout(()=>no(new Error('engine timeout')),20000);this._ok=()=>{clearTimeout(t);ok()};w.onerror=e=>no(e);w.onmessage=e=>this.msg(String(e.data));w.postMessage('uci')});
  })().catch(e=>{this.ready=null;this.w=null;throw e})},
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
 if(g.game_over()||over||(md=='ai'&&mine())){busy=false;render();return}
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
 if(hintBusy||busy||over||g.game_over()||!mine())return;
 const fen=g.fen(),pending=say('🔎 Engine is analyzing…');hintBusy=true;$('hn').disabled=true;$('hn').setAttribute('aria-busy','true');
 try{
  const h=await fullReport(fen);
  if(!h||g.fen()!=fen)return;
  if(LB&&LB.fen==fen)hint={from:LB.u.slice(0,2),to:LB.u.slice(2,4)};
  render();say(h)
 }catch(e){
  if(g.fen()==fen){const{mv}=pick(g,3);hint=mv;render();say(`Stockfish analysis is unavailable. Built-in hint: <b>${mv.san}</b>. ${explain(mv)}`)}
 }finally{
  hintBusy=false;$('hn').disabled=false;$('hn').removeAttribute('aria-busy');pending.remove()
 }};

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
 const run=++coachGen;
 try{
  await SF.init();
  const a=await SF.run(pre,{depth:12,movetime:450,multipv:3},true);if(!a||run!=coachGen)return;
  const t=new Chess(pre);t.move(mv.san);const b=t.game_over()?null:await SF.run(t.fen(),{depth:10,movetime:200},true);
  if(run!=coachGen)return;
  const r=makeRow(pre,mv,a,b);if(!r)return;const lb=lab(r),simple=+$('lvl').value<=2;
  let h=`<b>You: ${mv.san}</b> <span class="bd ${lb[0]}">${lb[1]}</span> `;
  if(r.loss<30)h+=explain(mv)+(simple?'':` <span class="mut">${fE(r.evP)}</span>`);
  else h+=`<br>What went wrong: this gave up about <b>${(r.loss/100).toFixed(1)}</b> pawns of advantage.<br>🎯 Better: <b>${r.best}</b>. ${r.why}${simple?'':`<br><span class="mut">Line: ${r.pv.join(' ')} · ${fE(r.evB)} vs ${fE(r.evP)}</span>`}${r.reply.length?`<br>Opponent’s best reply to your move: <b>${r.reply[0]}</b>.`:''}<br>${concept(r)}<br><button class="chip g" onclick="tryAgain(${n0})">↩ Try again</button>`;
  say(h)
 }catch(e){if(run==coachGen)say('Detailed move coaching is unavailable because the analysis engine could not complete its search.')}
}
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
setTimeout(()=>{if($('mode').value!='2p')SF.init().catch(()=>{})},2500);

newGame();
