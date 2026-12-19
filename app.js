// =====================================================
//  だれの答え？  — その答え、書いたのはだれ？
//  ・1台を回して遊ぶモード
//  ・みんなのスマホで遊ぶモード（Firebase Realtime Database）
// =====================================================
const $ = id => document.getElementById(id);
const app = $("app");
const THEMES = window.THEMES || [];
const THEMES_DEEP = window.THEMES_DEEP || [];
const KINDS = [["normal","ふつう"],["deep","DEEP"],["mix","ミックス"]];
const themeIds = kind => {
  const n=THEMES.map((_,i)=>"n"+i), d=THEMES_DEEP.map((_,i)=>"d"+i);
  return kind==="deep"?d : kind==="mix"?n.concat(d) : n;
};
const themeById = id => {
  const deep=id[0]==="d", t=(deep?THEMES_DEEP:THEMES)[+id.slice(1)];
  return {t,deep,custom:false,id};
};
const kindLabel = k => (KINDS.find(x=>x[0]===k)||KINDS[0])[1];
function kindSegHTML(cur){
  const desc = cur==="deep" ? `🔥 DEEP：恋愛・お金・本音など、仲良しメンバー向けの深めのお題（${THEMES_DEEP.length}題）`
    : cur==="mix" ? `ふつうとDEEPが全部まざって出ます（${THEMES.length+THEMES_DEEP.length}題）`
    : `だれとでも遊べるお題（${THEMES.length}題）`;
  return `<div class="seg kind">${KINDS.map(([k,l])=>`<button data-k="${k}" class="${cur===k?"on":""} ${k}">${l}</button>`).join("")}</div>
  <p class="muted" style="margin:8px 0 0">${desc}</p>`;
}
const MIN_PLAYERS = 3;
const MAX_ONLINE = 10;
const MAX_PASS = 8;
const MAXLEN = 30;
const LABELS = "ABCDEFGHIJKL";
// 何回あそぶ？（0 ＝ 全員が1回ずつお題係）
const ROUND_OPTS = [3,5,0];
const roundsLabel = r => r ? `${r}回` : "全員1回ずつ";
const totalOf = (r,n) => r || n;
function roundSegHTML(cur,n){
  return `<div class="seg">${ROUND_OPTS.map(r=>`<button data-r="${r}" class="${cur===r?"on":""}">${roundsLabel(r)}</button>`).join("")}</div>
  <p class="muted" style="margin:8px 0 0">お題係は1回ごとに交代します（${totalOf(cur,n)}回あそびます）</p>`;
}

// ---- プレイヤーのアイコン（顔＋色）----
const ART = window.ART || {};
const EMOJI_ICONS = ["🐶","🐱","🐰","🐻","🐼","🦊","🐯","🦁","🐸","🐵","🐨","🐷","🐮","🐔","🐧","🐙","🦄","🐳","🐢","🦉","🐝","🦖","🐹","🐞"];
const ICONS = (ART.avatars && ART.avatars.length) ? ART.avatars.slice() : EMOJI_ICONS;
const icHTML = ic => /^img\//.test(String(ic||"")) ? `<img src="${esc(ic)}" alt="">` : esc(ic||"🐶");
const PIN_WORD = (ART.avatars&&ART.avatars.length) ? "顔" : "どうぶつ";
const COLS = ["#e63946","#1d6fd8","#2a9d55","#f08c00","#8e44ad","#e84393","#0a9396","#7a4e2d","#b08900","#34495e","#ff7a59","#5c7cfa"];
const colOf = c => COLS[(+c||0)%COLS.length];
const pickFree = (all,used) => { const u=new Set(used); const f=all.filter(a=>!u.has(a)); return shuffle(f.length?f:all)[0]; };
const avaHTML = (p,cls="") => `<span class="ava ${cls}" style="--c:${colOf(p.col)}">${icHTML(p.ic)}</span>`;

function showIconPicker(cur, usedIc, usedCol, onPick){
  const bg=document.createElement("div"); bg.className="modal-bg";
  let ic=cur.ic, col=+cur.col||0;
  const draw=()=>{
    bg.innerHTML=`<div class="modal"><h2>アイコンをえらぶ</h2>
      <div class="pickprev">${avaHTML({ic,col},"big")}</div>
      <p class="muted" style="margin:4px 0 6px">${PIN_WORD}</p>
      <div class="icgrid">${ICONS.map(a=>`<button data-ic="${esc(a)}" class="${a===ic?"on":""}" ${usedIc.includes(a)&&a!==cur.ic?"disabled":""}>${icHTML(a)}</button>`).join("")}</div>
      <p class="muted" style="margin:10px 0 6px">色</p>
      <div class="colgrid">${COLS.map((c,i)=>`<button data-col="${i}" class="${i===col?"on":""}" style="background:${c}" ${usedCol.includes(i)&&i!==+cur.col?"disabled":""}></button>`).join("")}</div>
      <div class="gap"></div><button class="btn" id="okIc">これにする</button>
      <div class="gap"></div><button class="btn ghost small" id="closeIc">やめる</button></div>`;
  };
  draw(); document.body.appendChild(bg);
  bg.addEventListener("click",e=>{
    const a=e.target.closest("[data-ic]"), c=e.target.closest("[data-col]");
    if(a && !a.disabled){ ic=a.dataset.ic; draw(); return; }
    if(c && !c.disabled){ col=+c.dataset.col; draw(); return; }
    if(e.target.id==="okIc"){ bg.remove(); onPick({ic,col}); return; }
    if(e.target===bg||e.target.id==="closeIc") bg.remove();
  });
}

// ===================== 共通 =====================
const esc = s => String(s ?? "").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const shuffle = a => { a=a.slice(); for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];} return a; };
const store = {
  get(k,d){ try{ const v=localStorage.getItem(k); return v===null?d:JSON.parse(v); }catch(e){ return d; } },
  set(k,v){ try{ localStorage.setItem(k,JSON.stringify(v)); }catch(e){} }
};
function toast(msg){ const t=document.createElement("div"); t.className="toast"; t.textContent=msg; document.body.appendChild(t); setTimeout(()=>t.remove(),2200); }
function scrollTop(){ window.scrollTo(0,0); }
function scrollToFocus(){ const f=$("rfocus"); if(f && f.scrollIntoView) f.scrollIntoView({block:"center",behavior:"smooth"}); }
const cleanAns = s => String(s||"").replace(/\s+/g," ").trim().slice(0,MAXLEN);

function showRules(){
  const bg=document.createElement("div"); bg.className="modal-bg";
  bg.innerHTML=`<div class="modal">
    <h2>💬 あそびかた</h2>
    <ol>
      <li><b>お題係</b>がお題を決める。<br><span class="muted">例：「知らない人に道を聞かれた。最初のひと言は？」</span></li>
      <li>全員が、こっそり答えを書く（${MAXLEN}文字まで）。</li>
      <li>答えが、名前をかくして A・B・C… とならぶ。<br>「Aはあの人っぽい」「Bはぜったいあの人！」と、<b>だれの答えか</b>を予想する。</li>
      <li>結果発表！1つずつ「みんなの予想」→「正解」の順に開いていきます。</li>
      <li>決めた回数あそんだら、合計点で勝負！</li>
    </ol>
    <h2>🎯 得点</h2>
    <table class="pt-table">
      <tr><td>当てた！</td><td>だれの答えか当てたら</td><td>1つにつき1点</td></tr>
      <tr><td>わかってもらえた</td><td>自分の答えを当ててもらえたら</td><td>1人につき1点</td></tr>
    </table>
    <p class="muted">自分らしい答えを書くと、当ててもらえて点が入ります。でも、名前や「だれの答えかすぐわかること」を書くのはなしです。</p>
    <p class="muted">結果が出たら「なんでその答え？」を話すと、もっと楽しい！</p>
    <button class="btn ghost" id="closeR">とじる</button>
  </div>`;
  document.body.appendChild(bg);
  bg.addEventListener("click",e=>{ if(e.target===bg||e.target.id==="closeR") bg.remove(); });
}

function confetti(){
  const colors=["#f4b400","#e63946","#1d6fd8","#ffffff","#2a9d55","#ff8fab"];
  for(let i=0;i<70;i++){
    const c=document.createElement("div"); c.className="confetti";
    c.style.left=Math.random()*100+"vw"; c.style.background=colors[i%colors.length];
    c.style.animationDuration=(2+Math.random()*2)+"s"; c.style.animationDelay=(Math.random()*.6)+"s";
    c.style.borderRadius=Math.random()<.4?"50%":"2px";
    document.body.appendChild(c); setTimeout(()=>c.remove(),5000);
  }
}
function askYesNo(html,yes,no){
  return new Promise(res=>{
    const bg=document.createElement("div"); bg.className="modal-bg";
    bg.innerHTML=`<div class="modal"><p style="font-weight:900;font-size:17px;line-height:1.6;margin:0 0 14px">${html}</p>
      <button class="btn" id="ynYes">${yes}</button><div class="gap"></div><button class="btn ghost" id="ynNo">${no}</button></div>`;
    document.body.appendChild(bg);
    bg.querySelector("#ynYes").onclick=()=>{ bg.remove(); res(true); };
    bg.querySelector("#ynNo").onclick=()=>{ bg.remove(); res(false); };
  });
}

// =====================================================
//  画面のパーツ
// =====================================================
function themeHeadHTML(th,tag){
  return `<div class="thead">
    <span class="theme-tag ${th.deep?"deep":""}">${th.deep?"🔥 DEEP":th.custom?"オリジナル":(tag||"お題")}</span>
    <div class="theme-t">${esc(th.t)}</div>
  </div>`;
}
function bannerHTML(top, name, sub, p){
  return `<div class="qbanner"><small>${top}</small>${p?avaHTML(p,"bav"):""}<div class="qn">${esc(name)}<span>さん</span></div>${sub?`<div class="sub">${sub}</div>`:""}</div>`;
}
function customFormHTML(prev){
  const v = prev && prev.custom ? prev.t : "";
  return `<div class="card">
    <h2>✏️ オリジナルお題</h2>
    <textarea class="field" id="ct" maxlength="40" rows="2" placeholder="例：休みの日、最初に食べたいものは？">${esc(v)}</textarea>
    <p class="muted" style="margin:0">答えが「ひと言」で書けて、人によってバラバラになるお題がもりあがります。</p>
  </div>
  <button class="btn" id="cok">このお題にする</button>
  <div class="gap"></div>
  <button class="btn ghost small" id="ccancel">やめる</button>`;
}
function readCustom(){
  const t=$("ct").value.replace(/\s+/g," ").trim();
  if(!t){ toast("お題を入れてね"); return null; }
  return {t,custom:true,deep:false};
}
const cleanTheme = t => ({t:t.t,custom:!!t.custom,deep:!!t.deep});

// ---- 答えを書く ----
function writeHTML(th, val){
  const v=cleanAns(val);
  return `<div class="card">${themeHeadHTML(th)}
    <textarea class="field ans" id="ans" maxlength="${MAXLEN}" rows="2" placeholder="ここに答えを書く">${esc(v)}</textarea>
    <div class="cnt"><span id="ansn">${v.length}</span> / ${MAXLEN}</div>
    <p class="muted" style="margin:4px 0 0">名前や、だれの答えかすぐわかることは書かないでね。</p>
  </div>
  <div class="sticky-btn"><button class="btn" id="ok" ${v?"":"disabled"}>これで決定！</button></div>`;
}
function bindWrite(onInput,onSubmit){
  const a=$("ans"), ok=$("ok");
  a.addEventListener("input",()=>{ const v=a.value.replace(/\n/g," "); if(v!==a.value) a.value=v; $("ansn").textContent=[...v.trim()].length; ok.disabled=!v.trim(); onInput(a.value); });
  a.addEventListener("keydown",e=>{ if(e.key==="Enter"){ e.preventDefault(); } });
  ok.onclick=()=>{ const v=cleanAns(a.value); if(!v){ toast("答えを書いてね"); return; } onSubmit(v); };
}

// ---- だれの答えか予想する ----
// items:[{k,lb,t}]（書いた人のキー・ラベル・答え）  cands:[{k,name,p}]  sel:{答えのキー:えらんだ人のキー}
function guessHTML(th, items, cands, sel, mine){
  const left=items.filter(it=>!cands.some(c=>c.k===sel[it.k])).length;
  return `<div class="card">${themeHeadHTML(th)}
    ${mine!=null?`<div class="mine"><small>あなたの答え</small><span>${esc(mine)}</span></div>`:""}</div>
  <p class="lead-w">それぞれの答え、書いたのはだれ？</p>
  ${items.map(it=>{ const c=cands.find(x=>x.k===sel[it.k]); return `<div class="card acard">
    <div class="ahead"><span class="lb">${it.lb}</span><div class="atext">${esc(it.t)}</div></div>
    <button class="whobtn ${c?"on":""}" data-pick="${esc(it.k)}">${c?`${avaHTML(c.p)}<b>${esc(c.name)}</b>さん<span class="chg">かえる</span>`:`<span class="q">？</span>だれの答え？　えらぶ`}</button></div>`; }).join("")}
  <div class="sticky-btn"><button class="btn" id="gok" ${left?"disabled":""}>${left?`あと${left}つ えらんでね`:"この予想で勝負！"}</button></div>`;
}
function bindGuess(items,cands,sel,redraw,onSubmit){
  app.querySelectorAll("[data-pick]").forEach(b=>b.onclick=()=>{
    const it=items.find(x=>x.k===b.dataset.pick); if(it) openPicker(it,items,cands,sel,redraw);
  });
  $("gok").onclick=()=>{
    if(items.some(it=>!cands.some(c=>c.k===sel[it.k]))) return;
    const out={}; items.forEach(it=>out[it.k]=sel[it.k]); onSubmit(out);
  };
}
function openPicker(it,items,cands,sel,onDone){
  const bg=document.createElement("div"); bg.className="modal-bg";
  const where=k=>{ const o=items.find(x=>x.k!==it.k && sel[x.k]===k); return o?o.lb:""; };
  bg.innerHTML=`<div class="modal">
    <h2>「${it.lb}」はだれの答え？</h2>
    <div class="pk-ans">${esc(it.t)}</div>
    <div class="pk-list">${cands.map(c=>{ const w=where(c.k); return `<button class="pk ${sel[it.k]===c.k?"on":""}" data-c="${esc(c.k)}">${avaHTML(c.p)}<b>${esc(c.name)}</b>${w?`<span class="pk-w">${w}にえらんでいる</span>`:""}</button>`; }).join("")}</div>
    <p class="muted" style="margin:8px 0 0">1人は1つの答えにしかえらべません。ほかの答えにえらんでいる人をえらぶと、こちらにうつります。</p>
    <div class="gap"></div><button class="btn ghost small" id="pkClose">やめる</button></div>`;
  document.body.appendChild(bg);
  bg.addEventListener("click",e=>{
    const b=e.target.closest("[data-c]");
    if(b){
      const k=b.dataset.c;
      Object.keys(sel).forEach(x=>{ if(x!==it.k && sel[x]===k) delete sel[x]; });
      sel[it.k]=k; bg.remove(); onDone(); return;
    }
    if(e.target===bg||e.target.id==="pkClose") bg.remove();
  });
}

// ---- 結果の計算 ----
// ord:答えをならべる順（書いた人のキー） answers:{キー:答え} guesses:{予想した人:{答えのキー:えらんだ人}}
// → [{a:書いた人, t:答え, v:{予想した人:えらんだ人}}]
function roundResult(ord, answers, guesses){
  return (ord||[]).map(a=>{
    const v={};
    Object.entries(guesses||{}).forEach(([g,m])=>{ if(g!==a && m && m[a]!=null) v[g]=m[a]; });
    return {a, t:(answers||{})[a]||"", v};
  });
}
function pointsOf(res){
  const pts={};
  res.forEach(e=>Object.entries(e.v||{}).forEach(([g,x])=>{ if(x===e.a){ pts[g]=(pts[g]||0)+1; pts[e.a]=(pts[e.a]||0)+1; } }));
  return pts;
}
// ぜんぶ当てた人（2つ以上の予想で）
function perfectOf(res){
  const n={}, ok={};
  res.forEach(e=>Object.entries(e.v||{}).forEach(([g,x])=>{ n[g]=(n[g]||0)+1; if(x===e.a) ok[g]=(ok[g]||0)+1; }));
  return Object.keys(n).filter(g=>n[g]>=2 && ok[g]===n[g]);
}
const REVEAL_LEN = res => res.length*2;
function nextLabel(step,res){
  if(step>=REVEAL_LEN(res)) return "得点を見る";
  if(step%2===0) return `「${LABELS[step/2]}」はだれの答え？ 予想を見る`;
  return "正解は…？";
}
// 結果発表（step：0=答えだけ、2i+1=i番目の予想、2i+2=i番目の正解）
function revealHTML(th, res, step, who){
  const done=step>=REVEAL_LEN(res), f=done?-1:Math.floor(step/2);
  const cards=res.map((e,i)=>{
    const ph=Math.max(0,Math.min(2,step-2*i)), v=e.v||{};
    const n=Object.keys(v).length, ok=Object.values(v).filter(x=>x===e.a).length;
    let body="";
    if(ph>=1){
      const groups={}; Object.entries(v).forEach(([g,x])=>{ (groups[x]=groups[x]||[]).push(g); });
      const rows=Object.entries(groups).sort((a,b)=>b[1].length-a[1].length);
      body=`<div class="votes">${rows.length?rows.map(([x,gs])=>{ const hit=ph===2&&x===e.a, w=who(x); return `<div class="vrow ${hit?"hit":""} ${ph===2&&!hit?"miss":""}">
        <span class="vwho">${avaHTML(w.p)}<b>${esc(w.name)}</b><small>だと思った</small></span>
        <span class="vby">${gs.map(g=>avaHTML(who(g).p,"sm")).join("")}<b>${gs.length}</b></span>${hit?`<span class="okmark">${ART.ok?`<img src="${esc(ART.ok)}" alt="">`:"⭕"}</span>`:""}</div>`; }).join(""):`<p class="muted" style="margin:0">予想した人はいません</p>`}</div>`;
    }
    if(ph===2){
      const w=who(e.a);
      const tag = n&&ok===n ? `<span class="tagx full">まるわかり！</span>` : ok===0 ? `<span class="tagx nazo">なぞの答え！</span>` : `<span class="tagx">${ok}人が正解</span>`;
      body+=`<div class="author">正解は ${avaHTML(w.p,"mid")}<b>${esc(w.name)}</b>さん！ ${tag}</div>`;
    }
    return `<div class="card acard ${step>0&&ph===0&&!done&&i!==f?"dim":""} ${i===f?"focus":""} ${ph===2?"opened":""}" ${i===f?`id="rfocus"`:""}>
      <div class="ahead"><span class="lb">${LABELS[i]}</span><div class="atext">${esc(e.t)}</div></div>${body}</div>`;
  }).join("");
  return `<div class="card slim">${themeHeadHTML(th)}</div>${cards}`;
}
// 1回分のまとめ（得点画面で使う）
function roundTotalsHTML(res, who){
  return `<div class="card"><h2>この回の正解</h2>${res.map((e,i)=>{ const w=who(e.a), v=e.v||{}, n=Object.keys(v).length, ok=Object.values(v).filter(x=>x===e.a).length;
    return `<div class="sumrow"><span class="lb s">${LABELS[i]}</span>${avaHTML(w.p,"sm")}<span class="st">${esc(e.t)}</span><span class="sn">${ok}/${n}</span></div>`; }).join("")}</div>`;
}

// ---- 得点 ----
function ranked(list){
  const arr=list.slice().sort((a,b)=>b.score-a.score);
  let rank=0,prev=null; arr.forEach((p,k)=>{ if(p.score!==prev){rank=k+1;prev=p.score;} p.rank=rank; });
  return arr;
}
function scoreTableHTML(r){
  return `<table class="sc">${r.map(p=>`<tr class="${p.rank===1?"lead":""}"><td><span class="rkb ${p.rank<=3?"g"+p.rank:""}">${p.rank}</span>${avaHTML(p.p)}${esc(p.name)}${p.note?` <span class="muted">${p.note}</span>`:""}</td><td class="p">${p.score}<span style="font-size:13px">点</span> ${p.plus?`<small>+${p.plus}</small>`:""}</td></tr>`).join("")}</table>`;
}
function podiumHTML(r){
  const top=[1,0,2].map(k=>r[k]).filter(Boolean);
  return `<div class="hero" style="padding:16px 0 4px"><div class="logo" style="font-size:34px">🏆 最終結果</div></div>
  <div class="podium">${top.map(p=>`<div class="pod p${Math.min(p.rank,3)}"><div class="nm">${p.rank===1?"👑":""}${avaHTML(p.p,"pav")}<br>${esc(p.name)}</div><div class="blk">${p.rank}<small>${p.score}点</small></div></div>`).join("")}</div>
  <div class="card">${scoreTableHTML(r)}</div>`;
}
// 賞と答えアルバム
// hist:[{th, res}]  who(k)=>{name,p}
function awardsHTML(hist, who){
  const st={}; const S=k=>st[k]=st[k]||{id:0,idn:0,cg:0,gn:0,wr:0};
  hist.forEach(h=>(h.res||[]).forEach(e=>{
    const v=e.v||{}; S(e.a).idn+=Object.keys(v).length;
    Object.entries(v).forEach(([g,x])=>{ S(g).gn++; if(x===e.a){ S(e.a).id++; S(g).cg++; } else S(x).wr++; });
  }));
  const keys=Object.keys(st);
  const best=(f,ok,low)=>{ const c=keys.filter(ok); if(!c.length) return null; c.sort((a,b)=>low?f(a)-f(b):f(b)-f(a)); return c[0]; };
  const rate=k=>st[k].id/st[k].idn, grate=k=>st[k].cg/st[k].gn;
  const easy=best(rate,k=>st[k].idn>0), hard=best(rate,k=>st[k].idn>0,true);
  const det=best(grate,k=>st[k].gn>0), wr=best(k=>st[k].wr,k=>st[k].wr>0);
  const aw=[];
  if(det) aw.push([det,"🕵️ 名探偵","当てた数",`${st[det].cg} / ${st[det].gn}`]);
  if(easy && hard && rate(easy)>rate(hard)){
    aw.push([easy,"🔍 いちばん わかりやすい人","当ててもらえた数",`${st[easy].id} / ${st[easy].idn}`]);
    aw.push([hard,"🌀 なぞの多い人","当ててもらえた数",`${st[hard].id} / ${st[hard].idn}`]);
  }
  if(wr) aw.push([wr,"🎭 よく名前が出た人","ほかの人の答えなのに、この人だと思われた",`${st[wr].wr}回`]);
  if(!aw.length) return "";
  return `<div class="card awards">${aw.map(([k,t,d,n])=>{ const w=who(k); return `<div class="aw">${avaHTML(w.p)}<div><small>${t}</small><b>${esc(w.name)}</b><span class="muted">${d} ${n}</span></div></div>`; }).join("")}</div>`;
}
function albumHTML(hist, who){
  if(!hist || !hist.length) return "";
  return `<div class="card"><h2>📒 答えアルバム</h2>${hist.map((h,r)=>`<div class="alb">
    <div class="alb-q"><span>第${r+1}回</span>${esc(h.th.t)}</div>
    ${(h.res||[]).map(e=>{ const w=who(e.a); return `<div class="alb-a">${avaHTML(w.p,"sm")}<b>${esc(w.name)}</b><span>${esc(e.t)}</span></div>`; }).join("")}
  </div>`).join("")}</div>`;
}

// ===================== ホーム =====================
function viewHome(){
  scrollTop();
  const sample=["だれの答え…？","ぜったいあの人！","まさかの答え"];
  app.innerHTML=`
  <div class="hero">
    ${ART.hero?`<img class="hero-img" src="${esc(ART.hero)}" alt="">`:`<div class="hero-cards">${sample.map((s,i)=>`<div class="hc c${i}"><span class="lb">${LABELS[i]}</span>${s}</div>`).join("")}</div>`}
    ${ART.logo?`<img class="logo-img" src="${esc(ART.logo)}" alt="だれの答え？">`:`<div class="logo">だれの<span>答え？</span></div>`}
    <div class="tag">その答え、書いたのはだれ？</div>
  </div>
  <button class="mode" id="mOnline"><span class="ic">${ART.online?`<img src="${esc(ART.online)}" alt="">`:"📱"}</span><div><b>みんなのスマホで</b><span>部屋を作って、URLを送って集まる（${MIN_PLAYERS}〜${MAX_ONLINE}人）</span></div></button>
  <button class="mode" id="mPass"><span class="ic">${ART.pass?`<img src="${esc(ART.pass)}" alt="">`:"🤝"}</span><div><b>1台を回して遊ぶ</b><span>スマホ1台を手わたしで（${MIN_PLAYERS}〜${MAX_PASS}人）</span></div></button>
  <button class="btn ghost" id="rules">あそびかた</button>`;
  $("mOnline").onclick=()=>viewOnlineEntry("");
  $("mPass").onclick=P.viewSetup;
  $("rules").onclick=showRules;
}

// =====================================================
//  1台を回して遊ぶモード
// =====================================================
const P = (()=>{
  const S = { names: store.get("dk_names",["","",""]), pins: store.get("dk_pins",[]), kind: store.get("dk_kind","normal"), rounds: store.get("dk_rounds",3),
    players:[], round:0, total:0, deck:[], theme:null, answers:{}, guesses:{}, ord:[], seq:[], si:0, step:0, last:{}, hist:[], draft:"", sel:{} };
  if(!Array.isArray(S.names)) S.names=[];
  while(S.names.length<MIN_PLAYERS) S.names.push("");
  if(!Array.isArray(S.pins)) S.pins=[];
  if(!ROUND_OPTS.includes(S.rounds)) S.rounds=3;
  const K=i=>String(i);
  const fixPins=()=>{
    S.pins.length=Math.min(S.pins.length,S.names.length);
    for(let i=0;i<S.names.length;i++){
      const others=S.pins.filter((_,k)=>k!==i);
      const p=S.pins[i];
      if(!p || !ICONS.includes(p.ic) || others.some(o=>o&&o.ic===p.ic)) S.pins[i]={ic:pickFree(ICONS,others.map(o=>o&&o.ic)),col:(p&&p.col!=null)?p.col:i%COLS.length};
    }
  };
  const pk=()=>S.round % S.players.length;          // お題係
  const who=k=>S.players[+k];
  const header=()=>`<div class="bar"><span class="race">第${S.round+1}回 / 全${S.total}回</span><button class="iconbtn" id="hrules">ルール</button></div>`;
  const bindHeader=()=>{ const h=$("hrules"); if(h) h.onclick=showRules; };

  function viewSetup(){
    scrollTop();
    fixPins();
    const rows=S.names.map((n,i)=>`
      <div class="player-row"><button class="avbtn" data-pi="${i}">${avaHTML(S.pins[i])}</button>
        <input data-i="${i}" maxlength="8" placeholder="プレイヤー${i+1}" value="${esc(n)}">
        ${S.names.length>MIN_PLAYERS?`<button class="del" data-del="${i}">×</button>`:""}</div>`).join("");
    app.innerHTML=`
    <div class="bar"><span class="race">1台モード</span><button class="iconbtn" id="back">← もどる</button></div>
    <div class="card"><h2>プレイヤー</h2>${rows}
      <p class="muted" style="margin:0 0 8px">左のアイコンをタップすると、${PIN_WORD}と色を変えられます</p>
      ${S.names.length<MAX_PASS?`<button class="btn ghost small" id="add">＋ プレイヤーを追加</button>`:`<p class="muted center">最大${MAX_PASS}人です</p>`}</div>
    <div class="card"><h2>お題の種類</h2>${kindSegHTML(S.kind)}</div>
    <div class="card"><h2>何回あそぶ？</h2>${roundSegHTML(S.rounds,S.names.length)}</div>
    <button class="btn" id="start">スタート！</button>`;
    $("back").onclick=viewHome;
    app.querySelectorAll("input[data-i]").forEach(inp=>inp.oninput=()=>{S.names[+inp.dataset.i]=inp.value;});
    app.querySelectorAll("[data-del]").forEach(b=>b.onclick=()=>{S.names.splice(+b.dataset.del,1);S.pins.splice(+b.dataset.del,1);viewSetup();});
    app.querySelectorAll("[data-pi]").forEach(b=>b.onclick=()=>{
      const i=+b.dataset.pi, others=S.pins.filter((_,k)=>k!==i);
      showIconPicker(S.pins[i],others.map(o=>o.ic),others.map(o=>o.col),v=>{ S.pins[i]=v; store.set("dk_pins",S.pins); viewSetup(); });
    });
    const add=$("add"); if(add) add.onclick=()=>{S.names.push("");viewSetup(); const ins=app.querySelectorAll("input[data-i]"); ins[ins.length-1].focus();};
    app.querySelectorAll("[data-r]").forEach(b=>b.onclick=()=>{S.rounds=+b.dataset.r;store.set("dk_rounds",S.rounds);viewSetup();});
    app.querySelectorAll("[data-k]").forEach(b=>b.onclick=()=>{S.kind=b.dataset.k;store.set("dk_kind",S.kind);viewSetup();});
    $("start").onclick=()=>{
      const names=S.names.map((n,i)=>n.trim()||`プレイヤー${i+1}`);
      if(new Set(names).size!==names.length){ toast("同じ名前があります"); return; }
      S.names=names; store.set("dk_names",names); store.set("dk_pins",S.pins);
      S.players=names.map((n,i)=>({name:n,score:0,p:S.pins[i]}));
      S.round=0; S.total=totalOf(S.rounds,names.length); S.deck=shuffle(themeIds(S.kind)); S.hist=[];
      startRound();
    };
  }
  function drawTheme(){
    if(!S.deck.length) S.deck=shuffle(themeIds(S.kind));
    S.theme=themeById(S.deck.pop());
  }
  function startRound(){
    S.answers={}; S.guesses={}; S.ord=[]; S.step=0; S.last={};
    const q=pk(), n=S.players.length;
    S.seq=[]; for(let k=0;k<n;k++) S.seq.push((q+k)%n);
    S.si=0; drawTheme();
    viewCover(q,"今回のお題係です。スマホを受け取ってね",viewTheme);
  }
  function viewCover(pi, msg, next){
    scrollTop();
    const pl=S.players[pi];
    app.innerHTML=`${header()}
    <div class="cover">${avaHTML(pl.p,"huge")}
      <div class="who"><b>${esc(pl.name)}</b> さん</div>
      <p>${msg}<br>（ほかの人は画面を見ないでね）</p>
      <div class="gap"></div>
      <button class="btn gold" id="open">${esc(pl.name)}さんです　ひらく</button></div>`;
    bindHeader(); $("open").onclick=next;
  }
  function viewTheme(){
    scrollTop();
    const q=S.players[pk()];
    app.innerHTML=`${header()}${bannerHTML("今回のお題係",q.name,"お題を決めてね",q.p)}
    <div class="card">${themeHeadHTML(S.theme,"今回のお題")}</div>
    <button class="btn" id="ok">このお題で決める</button><div class="gap"></div>
    <div class="row"><button class="btn ghost small" id="redraw">🔄 引き直す</button><button class="btn ghost small" id="custom">✏️ 自分で作る</button></div>`;
    bindHeader();
    $("ok").onclick=()=>{ S.si=0; S.draft=""; viewWrite(S.seq[0]); };
    $("redraw").onclick=()=>{ drawTheme(); viewTheme(); };
    $("custom").onclick=viewCustom;
  }
  function viewCustom(){
    scrollTop();
    app.innerHTML=header()+customFormHTML(S.theme);
    bindHeader();
    $("ccancel").onclick=viewTheme;
    $("cok").onclick=()=>{ const t=readCustom(); if(t){ S.theme=t; viewTheme(); } };
  }
  function viewWrite(pi){
    scrollTop();
    const pl=S.players[pi];
    app.innerHTML=`${header()}${bannerHTML("答えを書く人",pl.name,`${S.si+1}人目 / ${S.seq.length}人`,pl.p)}${writeHTML(S.theme,S.draft)}`;
    bindHeader();
    bindWrite(v=>{ S.draft=v; },v=>{
      S.answers[K(pi)]=v; S.draft=""; S.si++;
      if(S.si<S.seq.length) viewHandoff(S.seq[S.si],"write");
      else { S.ord=shuffle(S.seq.map(K)); S.si=0; viewHandoff(S.seq[0],"guess",true); }
    });
  }
  function viewHandoff(pi, kind, first){
    scrollTop();
    const pl=S.players[pi];
    app.innerHTML=`${header()}
    <div class="cover"><div class="who">${first?"全員書けました！":"決まりました！"}</div>
      ${first?`<p>次は、<b>だれの答えか予想する</b>番です。</p>`:""}
      ${avaHTML(pl.p,"huge")}
      <p>画面をかくして、<br><b style="font-size:20px">${esc(pl.name)}</b> さんにわたしてね</p>
      <div class="cover-theme">${esc(S.theme.t)}</div>
      <div class="gap"></div><button class="btn gold" id="open">わたした！</button></div>`;
    bindHeader();
    $("open").onclick=()=>viewCover(pi, kind==="write"?"答えを書く番です":"だれの答えか予想する番です", ()=>{
      if(kind==="write"){ S.draft=""; viewWrite(pi); } else { S.sel={}; viewGuess(pi); }
    });
  }
  function viewGuess(pi, keep){
    if(!keep) scrollTop();
    const pl=S.players[pi], me=K(pi);
    const items=S.ord.map((k,i)=>({k,lb:LABELS[i],t:S.answers[k]})).filter(it=>it.k!==me);
    const cands=S.players.map((p,i)=>({k:K(i),name:p.name,p:p.p})).filter(c=>c.k!==me && S.ord.includes(c.k));
    app.innerHTML=`${header()}${bannerHTML("予想する人",pl.name,`${S.si+1}人目 / ${S.seq.length}人`,pl.p)}${guessHTML(S.theme,items,cands,S.sel,S.answers[me])}`;
    bindHeader();
    bindGuess(items,cands,S.sel,()=>{ const y=window.scrollY; viewGuess(pi,true); window.scrollTo(0,y); },out=>{
      S.guesses[me]=out; S.si++;
      if(S.si<S.seq.length) viewHandoff(S.seq[S.si],"guess");
      else { S.step=0; viewRevealCover(); }
    });
  }
  function viewRevealCover(){
    scrollTop();
    app.innerHTML=`${header()}
    <div class="cover"><div class="who">予想がそろいました！</div>
      <p>スマホをまん中に置いて、<br>みんなで画面を見てね</p>
      <div class="cover-theme">${esc(S.theme.t)}</div>
      <div class="gap"></div><button class="btn gold" id="open">結果発表！</button></div>`;
    bindHeader(); $("open").onclick=()=>{ scrollTop(); viewReveal(); };
  }
  function viewReveal(){
    const res=roundResult(S.ord,S.answers,S.guesses), step=S.step, done=step>=REVEAL_LEN(res);
    app.innerHTML=`${header()}
    ${step===0?`<div class="qbanner"><small>結果発表！</small><div class="qt">答えは、この${res.length}つ！</div><div class="sub">まずは全部読みあげてね</div></div>`:""}
    ${revealHTML(S.theme,res,step,who)}
    <div class="sticky-btn">${!done&&step>=1?`<button class="btn ghost small skip" id="all">のこりを全部開く</button>`:""}<button class="btn ${step%2===1?"gold":""}" id="next">${nextLabel(step,res)}</button></div>`;
    bindHeader();
    if(step>0) scrollToFocus();
    if(done){
      const pts=pointsOf(res);
      if(perfectOf(res).length) confetti();
      $("next").onclick=()=>{
        S.last=pts;
        Object.entries(pts).forEach(([k,pt])=>S.players[+k].score+=pt);
        S.hist.push({th:cleanTheme(S.theme),res});
        viewScore(res);
      };
    } else {
      $("next").onclick=()=>{ S.step++; viewReveal(); };
      const a=$("all"); if(a) a.onclick=()=>{ S.step=REVEAL_LEN(res); scrollTop(); viewReveal(); };
    }
  }
  function viewScore(res){
    scrollTop();
    const last=S.round+1>=S.total;
    const nx=S.players[(S.round+1)%S.players.length];
    const perfect=perfectOf(res);
    const r=ranked(S.players.map((p,i)=>({name:p.name,p:p.p,score:p.score,plus:S.last[K(i)],note:perfect.includes(K(i))?"🎯ぜんぶ当てた":""})));
    app.innerHTML=`${header()}
    <div class="card"><h2>📋 第${S.round+1}回 終了</h2>${scoreTableHTML(r)}</div>
    ${roundTotalsHTML(res,who)}
    ${last?`<button class="btn gold" id="next">🏆 最終結果へ</button>`:
      `<p class="center nextq">次のお題係は <span>${avaHTML(nx.p)}${esc(nx.name)}</span> さん</p>
       <button class="btn" id="next">次の回へ</button>`}`;
    bindHeader();
    $("next").onclick=()=>{ if(last) viewFinal(); else { S.round++; startRound(); } };
  }
  function viewFinal(){
    scrollTop();
    app.innerHTML=`${podiumHTML(ranked(S.players.map(p=>({name:p.name,p:p.p,score:p.score}))))}
    ${awardsHTML(S.hist,who)}
    ${albumHTML(S.hist,who)}
    <button class="btn" id="again">同じメンバーでもう一回</button><div class="gap"></div>
    <button class="btn ghost" id="home">タイトルへ</button>`;
    confetti();
    $("again").onclick=()=>{ S.players.forEach(p=>p.score=0); S.round=0; S.hist=[]; S.deck=shuffle(themeIds(S.kind)); startRound(); };
    $("home").onclick=viewHome;
  }
  return { viewSetup };
})();

// =====================================================
//  みんなのスマホで遊ぶモード
// =====================================================
function setPath(o,path,v){
  const ks=path.split("/"); let cur=o;
  for(let i=0;i<ks.length-1;i++){ if(cur[ks[i]]==null||typeof cur[ks[i]]!=="object") cur[ks[i]]={}; cur=cur[ks[i]]; }
  const last=ks[ks.length-1];
  if(v===null||v===undefined) delete cur[last]; else cur[last]=JSON.parse(JSON.stringify(v));
}
function makeBackend(){
  const c=window.FIREBASE_CONFIG||{};
  if(c.databaseURL && window.firebase){
    try{
      firebase.initializeApp(c);
      const db=firebase.database();
      return {
        demo:false,
        async get(id){ const s=await db.ref("rooms/"+id).get(); return s.val(); },
        set(id,v){ return db.ref("rooms/"+id).set(v); },
        update(id,p){ return db.ref("rooms/"+id).update(p); },
        listen(id,cb){ const r=db.ref("rooms/"+id); const h=s=>cb(s.val()); r.on("value",h); return ()=>r.off("value",h); },
        presence(id,pid){
          const con=db.ref(".info/connected"); const me=db.ref(`rooms/${id}/players/${pid}/online`);
          const h=s=>{ if(s.val()===true){ me.onDisconnect().set(false); me.set(true); } };
          con.on("value",h);
          return ()=>{ con.off("value",h); me.onDisconnect().cancel(); };
        }
      };
    }catch(e){ console.error(e); }
  }
  // ---- おためしモード（同じブラウザのタブ同士） ----
  const subs={}; const key=id=>"dk_room_"+id;
  const read=id=>store.get(key(id),null);
  const fire=id=>(subs[id]||[]).forEach(cb=>cb(read(id)));
  const bc=("BroadcastChannel" in window)?new BroadcastChannel("darenokotae"):null;
  if(bc) bc.onmessage=e=>fire(e.data);
  else window.addEventListener("storage",e=>{ if(e.key&&e.key.startsWith("dk_room_")) fire(e.key.slice(8)); });
  const write=(id,v)=>{ if(v===null) localStorage.removeItem(key(id)); else store.set(key(id),v); if(bc) bc.postMessage(id); fire(id); };
  return {
    demo:true,
    async get(id){ return read(id); },
    async set(id,v){ write(id,v); },
    async update(id,p){ const o=read(id); if(!o) return; for(const [k,v] of Object.entries(p)) setPath(o,k,v); write(id,o); },
    listen(id,cb){ (subs[id]=subs[id]||[]).push(cb); setTimeout(()=>cb(read(id)),0); return ()=>{ subs[id]=(subs[id]||[]).filter(x=>x!==cb); }; },
    presence(id,pid){
      const mark=v=>{ const o=read(id); if(o&&o.players&&o.players[pid]){ o.players[pid].online=v; write(id,o); } };
      mark(true); const off=()=>mark(false);
      window.addEventListener("pagehide",off);
      return ()=>window.removeEventListener("pagehide",off);
    }
  };
}

const O = { be:null, id:null, pid:null, room:null, unsub:null, unpres:null, lastHTML:"", lastKey:"",
  L:{ roundKey:"", stage:"theme", draft:null, ans:"", ansKey:"", sel:{}, selKey:"", editing:false, light:null, advKey:"", confKey:"" } };

const genId = (n,chars) => Array.from({length:n},()=>chars[Math.floor(Math.random()*chars.length)]).join("");
const CODE_CHARS="ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function viewOnlineEntry(prefill){
  scrollTop();
  if(!O.be) O.be=makeBackend();
  const name=store.get("dk_name","");
  app.innerHTML=`
  <div class="bar"><span class="race">みんなのスマホで</span><button class="iconbtn" id="back">← もどる</button></div>
  ${navigator.onLine===false?`<div class="demo-note">📵 いまはネットにつながっていません。みんなのスマホで遊ぶにはネットが必要です。電波がないときは「1台を回して遊ぶ」で遊べます。</div>`:""}
  ${O.be.demo?`<div class="demo-note">⚠️ いまは<b>おためしモード</b>です（オンラインの設定がまだです）。同じブラウザの別タブ同士でだけ遊べます。</div>`:""}
  <div class="card">
    <h2>あなたの名前</h2>
    <input class="field" id="nm" maxlength="8" placeholder="なまえ" value="${esc(name)}" style="font-size:20px;font-weight:900">
  </div>
  ${prefill?`
  <div class="card center">
    <p class="muted" style="margin:0">招待された部屋</p>
    <div class="code-big">${esc(prefill)}</div>
    <button class="btn" id="join">この部屋に入る</button>
  </div>
  <button class="btn ghost small" id="other">べつの部屋にする</button>`:`
  <button class="btn" id="create">🏠 部屋を作る</button>
  <div class="gap"></div>
  <div class="card">
    <h2>部屋に入る</h2>
    <input class="field code-input" id="code" maxlength="4" placeholder="ABCD" autocomplete="off">
    <button class="btn gold" id="join">入る</button>
  </div>`}`;
  $("back").onclick=()=>{ history.replaceState(null,"",location.pathname); viewHome(); };
  const getName=()=>{ const n=$("nm").value.trim(); if(!n){ toast("名前を入れてね"); $("nm").focus(); return null; } store.set("dk_name",n); return n; };
  const offline=()=>{ if(navigator.onLine===false && !O.be.demo){ toast("ネットにつながっていません"); return true; } return false; };
  if(prefill){
    $("join").onclick=()=>{ const n=getName(); if(n && !offline()) joinRoom(prefill,n); };
    $("other").onclick=()=>{ history.replaceState(null,"",location.pathname); viewOnlineEntry(""); };
  } else {
    $("create").onclick=()=>{ const n=getName(); if(n && !offline()) createRoom(n); };
    $("join").onclick=()=>{ const n=getName(); if(!n||offline()) return; const c=$("code").value.trim().toUpperCase(); if(c.length<4){ toast("4文字の部屋番号を入れてね"); return; } joinRoom(c,n); };
  }
}

function myPid(id){
  const k="dk_pid_"+id;
  try{ let v=sessionStorage.getItem(k); if(!v){ v=genId(10,"abcdefghijkmnopqrstuvwxyz23456789"); sessionStorage.setItem(k,v); } return v; }
  catch(e){ O._pids=O._pids||{}; return O._pids[id]=O._pids[id]||genId(10,"abcdefghijkmnopqrstuvwxyz23456789"); }
}
function setPid(id,pid){ try{ sessionStorage.setItem("dk_pid_"+id,pid); }catch(e){ O._pids=O._pids||{}; O._pids[id]=pid; } }
const myPin = () => store.get("dk_pin",null);
function freshPin(ps,excludePid){
  const others=Object.entries(ps||{}).filter(([k,p])=>k!==excludePid&&p.online!==false).map(([k,p])=>p);
  const usedIc=others.map(p=>p.ic), usedCol=others.map(p=>+p.col);
  const saved=myPin();
  const ic = saved && ICONS.includes(saved.ic) && !usedIc.includes(saved.ic) ? saved.ic : pickFree(ICONS,usedIc);
  const col = saved && !usedCol.includes(+saved.col) ? +saved.col : pickFree(COLS.map((_,i)=>i),usedCol);
  return {ic,col};
}

async function createRoom(name){
  try{
    let id=""; for(let i=0;i<6;i++){ id=genId(4,CODE_CHARS); if(!(await O.be.get(id))) break; }
    const pid=myPid(id);
    await O.be.set(id,{
      createdAt:Date.now(), host:pid, settings:{rounds:store.get("dk_rounds",3),kind:store.get("dk_kind","normal")},
      players:{[pid]:{name,...freshPin({},pid),joinedAt:Date.now(),online:true}},
      state:{phase:"lobby"}
    });
    enterRoom(id);
  }catch(e){ console.error(e); toast("部屋を作れませんでした"); }
}
async function joinRoom(id,name){
  try{
    const room=await O.be.get(id);
    if(!room){ toast("部屋が見つかりません"); return; }
    let pid=myPid(id);
    const ps=room.players||{};
    const same=Object.entries(ps).find(([k,p])=>k!==pid&&p.name===name);
    if(same){
      if(same[1].online===false || await askYesNo(`「${esc(name)}」さんは、もう部屋にいることになっています。<br>あなたですか？`,"はい、入りなおす","いいえ、名前を変える")){
        pid=same[0]; setPid(id,pid);
      } else return;
    }
    if(!ps[pid] && Object.keys(ps).length>=MAX_ONLINE){ toast(`満員です（${MAX_ONLINE}人まで）`); return; }
    const patch={};
    if(ps[pid]){ patch[`players/${pid}/name`]=name; patch[`players/${pid}/online`]=true; if(!ps[pid].ic){ const f=freshPin(ps,pid); patch[`players/${pid}/ic`]=f.ic; patch[`players/${pid}/col`]=f.col; } }
    else patch[`players/${pid}`]={name,...freshPin(ps,pid),joinedAt:Date.now(),online:true};
    await O.be.update(id,patch);
    enterRoom(id);
    if(inGame(room)) await joinGame();
  }catch(e){ console.error(e); toast("部屋に入れませんでした"); }
}
// とちゅうから参加
async function joinGame(){
  const R=await O.be.get(O.id); if(!R) return;
  const s=ST(R), pid=O.pid;
  if(!inGame(R) || (s.order||[]).includes(pid)) return;
  const order=(s.order||[]).concat(pid);
  const patch={"state/order":order};
  if(!((R.settings&&R.settings.rounds)||0)){ const pl=pkListOf(s).concat(pid); patch["state/pkList"]=pl; patch["state/total"]=pl.length; }
  if(!(R.scores&&R.scores[pid])) patch[`scores/${pid}`]=0;
  await O.be.update(O.id,patch);
  toast("ゲームに参加しました！");
}
function enterRoom(id){
  O.id=id; O.pid=myPid(id); O.lastHTML=""; O.lastKey=""; O.L.editing=false; O.L.light=null;
  history.replaceState(null,"","?room="+id);
  if(O.unsub) O.unsub(); if(O.unpres) O.unpres();
  O.unsub=O.be.listen(id,room=>{ O.room=room; renderOnline(); });
  O.unpres=O.be.presence(id,O.pid);
}
function leaveRoom(){
  const R=O.room, id=O.id, pid=O.pid;
  if(O.unsub) O.unsub(); if(O.unpres) O.unpres(); O.unsub=O.unpres=null;
  if(R && R.players){
    const patch={[`players/${pid}`]:null};
    if(R.host===pid){
      const next=onlinePlayers(R).find(p=>p.id!==pid);
      if(next) patch.host=next.id;
    }
    const others=Object.keys(R.players).filter(k=>k!==pid);
    if(others.length===0) O.be.set(id,null); else O.be.update(id,patch);
  }
  O.id=null; O.room=null; O.L.editing=false; O.L.light=null;
  history.replaceState(null,"",location.pathname);
  viewOnlineEntry("");
}

// ---- 部屋データのヘルパー ----
const allPlayers = R => Object.entries(R.players||{}).map(([id,p])=>({id,...p})).sort((a,b)=>a.joinedAt-b.joinedAt);
const onlinePlayers = R => allPlayers(R).filter(p=>p.online!==false);
const nameOf = (R,pid) => (R.players&&R.players[pid]&&R.players[pid].name) || "（退出した人）";
const pinOf = (R,pid) => { const p=R.players&&R.players[pid]; return p?{ic:p.ic||"🐶",col:+p.col||0}:{ic:"👤",col:9}; };
const isOnline = (R,pid) => !!(R.players&&R.players[pid]&&R.players[pid].online!==false);
const ST = R => R.state||{phase:"lobby"};
const pkListOf = s => s.pkList || [];
const pickerOf = R => { const s=ST(R); return pkListOf(s)[s.round] || null; };
const inGame = R => { const p=ST(R).phase; return p && p!=="lobby" && p!=="final"; };
const histOf = s => Array.isArray(s.hist) ? s.hist : Object.values(s.hist||{});
const ordOf = s => Array.isArray(s.ord) ? s.ord : Object.values(s.ord||{});
// お題係がいなければホストが進める
const controllerOf = R => { const q=pickerOf(R); return isOnline(R,q)?q:R.host; };
const whoOf = R => k => ({name:nameOf(R,k)+(k===O.pid?"（あなた）":""),p:pinOf(R,k)});
// 予想する答え（自分の答えはのぞく）
const myItemsOf = (R,pid) => ordOf(ST(R)).filter(k=>k!==pid);

function onlineHeader(R){
  const s=ST(R);
  const left = s.phase==="lobby" ? "ロビー" : s.phase==="final" ? "最終結果" : `第${s.round+1}回 / 全${s.total}回`;
  return `<div class="bar"><span class="race">${left}<span class="online-badge">部屋 ${esc(O.id)}</span>${s.phase!=="lobby"&&s.kind==="deep"?`<span class="online-badge deep">🔥 DEEP</span>`:""}</span><button class="iconbtn" id="hrules">ルール</button></div>`;
}
function scoreList(R, withPlus){
  const s=ST(R), sc=R.scores||{}, last=s.last||{};
  return ranked((s.order||[]).map(pid=>({id:pid,name:nameOf(R,pid),p:pinOf(R,pid),score:sc[pid]||0,plus:withPlus?last[pid]:0,note:!isOnline(R,pid)?"(おやすみ)":""})));
}
function statusListHTML(R, list, has, doneTag, waitTag){
  return `<ul class="plist">${list.map(p=>`<li class="${isOnline(R,p)?"":"off"}"><span class="dot"></span>${avaHTML(pinOf(R,p))}${esc(nameOf(R,p))}${p===O.pid?`<span class="tag me">あなた</span>`:""}${has(p)?`<span class="tag ok">${doneTag}</span>`:isOnline(R,p)?`<span class="tag">${waitTag}</span>`:`<span class="tag">おやすみ</span>`}</li>`).join("")}</ul>`;
}

function renderOnline(){
  const R=O.room;
  if(!R){ O.L.editing=false; app.innerHTML=`<div class="card center"><h2>部屋がなくなりました</h2><button class="btn" id="bk">もどる</button></div>`; $("bk").onclick=()=>{ if(O.unsub) O.unsub(); O.unsub=null; history.replaceState(null,"",location.pathname); viewOnlineEntry(""); }; return; }
  if(!R.players||!R.players[O.pid]){ O.L.editing=false; if(O.unsub) O.unsub(); if(O.unpres) O.unpres(); O.unsub=O.unpres=null; toast("部屋から出ました"); history.replaceState(null,"",location.pathname); viewOnlineEntry(""); return; }
  const s=ST(R);
  const key=`${s.phase}|${s.round??""}|${s.gameId??""}`;
  autoAdvance(R);
  if(key!==O.lastKey){ O.L.editing=false; O.L.light=null; }
  if(O.L.editing){ if(O.L.light) O.L.light(R); return; } // 文字を入れている間は書きかえない
  let v;
  switch(s.phase){
    case "theme":  v=vTheme(R); break;
    case "write":  v=vWrite(R); break;
    case "guess":  v=vGuess(R); break;
    case "reveal": v=vReveal(R); break;
    case "score":  v=vScore(R); break;
    case "final":  v=vFinal(R); break;
    default:       v=vLobby(R);
  }
  const outside = inGame(R) && !(s.order||[]).includes(O.pid);
  const html=onlineHeader(R)+(outside?`<div class="card center" style="border:3px solid var(--gold)"><p style="margin:0 0 10px;font-weight:900">いまは見ているだけになっています</p><button class="btn gold" id="joinGame">このゲームに参加する</button></div>`:"")+v.html;
  if(html===O.lastHTML && key===O.lastKey) return;
  const sameScreen = key===O.lastKey;
  const y=window.scrollY;
  app.innerHTML=html; O.lastHTML=html; O.lastKey=key;
  if(sameScreen) window.scrollTo(0,y); else scrollTop();
  const h=$("hrules"); if(h) h.onclick=showRules;
  const jg=$("joinGame"); if(jg) jg.onclick=()=>{ jg.disabled=true; joinGame(); };
  if(v.bind) v.bind();
}
function rerender(){ O.lastHTML=""; O.L.editing=false; renderOnline(); }

// 全員そろったら次へ（お題係かホストの端末が進める）
function toGuess(R){
  const s=ST(R), ans=R.answers||{};
  const ord=shuffle((s.order||[]).filter(p=>ans[p]).concat(Object.keys(ans).filter(p=>!(s.order||[]).includes(p))));
  return O.be.update(O.id,{"state/ord":ord,"state/phase":"guess",guesses:null});
}
function autoAdvance(R){
  const s=ST(R);
  if(controllerOf(R)!==O.pid) return;
  const ord=s.order||[];
  if(s.phase==="write"){
    const ans=R.answers||{};
    const need=ord.filter(p=>isOnline(R,p));
    const k=`${s.gameId}-${s.round}-w`;
    if(need.length && need.every(p=>ans[p]) && Object.keys(ans).length>=2 && O.L.advKey!==k){
      O.L.advKey=k; setTimeout(()=>toGuess(R),0);
    }
  }
  if(s.phase==="guess"){
    const g=R.guesses||{};
    const need=ord.filter(p=>isOnline(R,p) && myItemsOf(R,p).length);
    const k=`${s.gameId}-${s.round}-g`;
    if(need.length && need.every(p=>g[p]) && O.L.advKey!==k){
      O.L.advKey=k; setTimeout(()=>O.be.update(O.id,{"state/phase":"reveal","state/step":0}),0);
    }
  }
}

// ---- ロビー ----
function vLobby(R){
  const ps=allPlayers(R), host=R.host===O.pid, rounds=(R.settings&&R.settings.rounds)||0, kind=(R.settings&&R.settings.kind)||"normal";
  const url=location.origin+location.pathname+"?room="+O.id;
  const hostOff=!isOnline(R,R.host);
  const few=ps.length<MIN_PLAYERS;
  return { html:`
  <div class="card center">
    <p class="muted" style="margin:0">部屋番号</p>
    <div class="code-big">${esc(O.id)}</div>
    <div class="share"><input id="url" readonly value="${esc(url)}"><button class="btn small gold" id="copy">コピー</button></div>
    <p class="muted" style="margin:8px 0 0">このURLをみんなに送ってね</p>
  </div>
  <div class="card">
    <h2>参加者（${ps.length}人）</h2>
    <ul class="plist">${ps.map(p=>`<li class="${p.online===false?"off":""}"><span class="dot"></span>${p.id===O.pid?`<button class="avbtn" id="mypin">${avaHTML(pinOf(R,p.id))}</button>`:avaHTML(pinOf(R,p.id))}${R.host===p.id?"👑":""}${esc(p.name)}${p.id===O.pid?`<span class="tag me">あなた</span>`:p.online===false?`<span class="tag">おやすみ</span>${host?`<button class="kick" data-kick="${p.id}">外す</button>`:""}`:""}</li>`).join("")}</ul>
    <p class="muted" style="margin:8px 0 0">自分のアイコンをタップすると、${PIN_WORD}と色を変えられます</p>
  </div>
  ${host?`
  <div class="card"><h2>お題の種類</h2>${kindSegHTML(kind)}</div>
  <div class="card"><h2>何回あそぶ？</h2>${roundSegHTML(rounds,ps.length)}</div>
  <button class="btn" id="start" ${few?"disabled":""}>${few?`あと${MIN_PLAYERS-ps.length}人まってね（${MIN_PLAYERS}人から）`:"スタート！"}</button>`:`
  <div class="ctrl-wait">👑 ${esc(nameOf(R,R.host))}さんがスタートするのを待ってね<br>（お題：${kindLabel(kind)}・${roundsLabel(rounds)}）</div>
  ${hostOff?`<div class="gap"></div><button class="btn gold small" id="takeover">ホストを引きつぐ</button>`:""}`}
  <div class="gap"></div><button class="btn ghost small" id="leave">部屋を出る</button>`,
  bind(){
    $("copy").onclick=async()=>{ try{ await navigator.clipboard.writeText(url); toast("コピーしました"); }catch(e){ $("url").select(); toast("長押しでコピーしてね"); } };
    $("leave").onclick=leaveRoom;
    $("mypin").onclick=()=>{
      const others=onlinePlayers(R).filter(p=>p.id!==O.pid);
      showIconPicker(pinOf(R,O.pid),others.map(p=>p.ic),others.map(p=>+p.col),v=>{ store.set("dk_pin",v); O.be.update(O.id,{[`players/${O.pid}/ic`]:v.ic,[`players/${O.pid}/col`]:v.col}); });
    };
    const t=$("takeover"); if(t) t.onclick=()=>O.be.update(O.id,{host:O.pid});
    if(host){
      app.querySelectorAll("[data-r]").forEach(b=>b.onclick=()=>{ store.set("dk_rounds",+b.dataset.r); O.be.update(O.id,{"settings/rounds":+b.dataset.r}); });
      app.querySelectorAll("[data-kick]").forEach(b=>b.onclick=()=>O.be.update(O.id,{[`players/${b.dataset.kick}`]:null}));
      app.querySelectorAll("[data-k]").forEach(b=>b.onclick=()=>{ store.set("dk_kind",b.dataset.k); O.be.update(O.id,{"settings/kind":b.dataset.k}); });
      $("start").onclick=()=>{
        const order=allPlayers(R).map(p=>p.id);
        if(order.length<MIN_PLAYERS) return;
        const scores={}; order.forEach(p=>scores[p]=0);
        const total=totalOf(rounds,order.length);
        const pkList=Array.from({length:total},(_,r)=>order[r%order.length]);
        O.be.update(O.id,{
          state:{phase:"theme",round:0,total,order,pkList,used:[],kind,gameId:Date.now()},
          scores, answers:null, guesses:null
        });
      };
    }
  }};
}

function drawOnlineTheme(R){
  const s=ST(R), used=s.used||[], all=themeIds(s.kind||"normal");
  let pool=all.filter(i=>!used.includes(i));
  if(O.L.draft && !O.L.draft.custom) pool=pool.filter(i=>i!==O.L.draft.id);
  if(!pool.length) pool=all;
  return themeById(pool[Math.floor(Math.random()*pool.length)]);
}
function nextRound(R){
  const s=ST(R), r=s.round+1;
  if(r>=s.total) O.be.update(O.id,{"state/phase":"final"});
  else O.be.update(O.id,{"state/phase":"theme","state/round":r,"state/theme":null,"state/ord":null,"state/step":null,"state/last":null,answers:null,guesses:null});
}

// ---- お題係がお題を決める ----
function vTheme(R){
  const s=ST(R), q=pickerOf(R), qn=nameOf(R,q);
  if(controllerOf(R)!==O.pid){
    return { html:`
    ${bannerHTML("今回のお題係",qn,"お題を選んでいます",pinOf(R,q))}
    <div class="card wait"><span class="em">🎲</span><p>${esc(qn)}さんがお題を決めるのを待ってね</p></div>
    <div class="card"><h2>いまの得点</h2>${scoreTableHTML(scoreList(R,false))}</div>` };
  }
  const rk=`${s.gameId}-${s.round}`;
  if(O.L.roundKey!==rk){ O.L.roundKey=rk; O.L.stage="theme"; O.L.draft=drawOnlineTheme(R); }
  const L=O.L;
  if(L.stage==="custom"){
    return { html: customFormHTML(L.draft), bind(){
      L.editing=true; L.light=null;
      $("ccancel").onclick=()=>{ L.stage="theme"; rerender(); };
      $("cok").onclick=()=>{ const t=readCustom(); if(t){ L.draft=t; L.stage="theme"; rerender(); } };
    }};
  }
  return { html:`
  ${bannerHTML(q===O.pid?"今回のお題係はあなた":"お題係のかわりに決めてね",q===O.pid?nameOf(R,O.pid):qn,"お題を決めてね",pinOf(R,q))}
  <div class="card">${themeHeadHTML(L.draft,"今回のお題")}</div>
  <button class="btn" id="ok">このお題で決める</button><div class="gap"></div>
  <div class="row"><button class="btn ghost small" id="redraw">🔄 引き直す</button><button class="btn ghost small" id="custom">✏️ 自分で作る</button></div>`,
  bind(){
    $("ok").onclick=()=>{
      const used=(s.used||[]).slice(); if(!L.draft.custom) used.push(L.draft.id);
      O.be.update(O.id,{"state/theme":cleanTheme(L.draft),"state/used":used,"state/phase":"write","state/ord":null,"state/step":null,"state/last":null,answers:null,guesses:null});
    };
    $("redraw").onclick=()=>{ L.draft=drawOnlineTheme(R); rerender(); };
    $("custom").onclick=()=>{ L.stage="custom"; rerender(); };
  }};
}

// ---- 全員が答えを書く ----
function vWrite(R){
  const s=ST(R), ans=R.answers||{}, me=O.pid, order=s.order||[];
  const rk=`${s.gameId}-${s.round}`;
  if(O.L.ansKey!==rk){ O.L.ansKey=rk; O.L.ans=""; }
  const doneN=order.filter(p=>ans[p]).length;
  if(order.includes(me) && !ans[me]){
    return { html:`
    <div class="qbanner"><small>答えを書く番</small><div class="qt">こっそり書いてね</div><div class="sub" id="wcount">${doneN} / ${order.length} 人が書きおわった</div></div>
    ${writeHTML(s.theme,O.L.ans)}`,
    bind(){
      O.L.editing=true;
      O.L.light=R2=>{ const c=$("wcount"), a=R2.answers||{}, o=ST(R2).order||[]; if(c) c.textContent=`${o.filter(p=>a[p]).length} / ${o.length} 人が書きおわった`; };
      bindWrite(v=>{ O.L.ans=v; },v=>{
        O.L.ans=v; O.L.editing=false; O.L.light=null;
        O.be.update(O.id,{[`answers/${me}`]:v});
      });
    }};
  }
  const canForce=controllerOf(R)===me && doneN>=2 && doneN<order.length;
  return { html:`
  <div class="card slim">${themeHeadHTML(s.theme)}</div>
  ${ans[me]?`<div class="card"><div class="mine"><small>あなたの答え</small><span>${esc(ans[me])}</span></div><div class="gap"></div><button class="btn ghost small" id="rewrite">書きなおす</button></div>`:""}
  <div class="card wait"><span class="em">✍️</span><p>${ans[me]?"みんなが書きおわるのを待ってね":"観戦中です"}</p><p class="muted">${doneN} / ${order.length} 人が書きおわった</p></div>
  <div class="card">${statusListHTML(R,order,p=>ans[p],"✅ 書いた","⏳ 考え中")}</div>
  ${canForce?`<button class="btn ghost small" id="force">待たずに予想へ進む</button>`:""}`,
  bind(){
    const rw=$("rewrite"); if(rw) rw.onclick=()=>{ O.L.ans=ans[me]; O.be.update(O.id,{[`answers/${me}`]:null}); };
    const f=$("force"); if(f) f.onclick=()=>{ f.disabled=true; toGuess(R); };
  }};
}

// ---- だれの答えか予想する ----
function vGuess(R){
  const s=ST(R), ans=R.answers||{}, g=R.guesses||{}, me=O.pid, order=s.order||[], ord=ordOf(s);
  const rk=`${s.gameId}-${s.round}`;
  if(O.L.selKey!==rk){ O.L.selKey=rk; O.L.sel={}; }
  const mine=myItemsOf(R,me);
  if(order.includes(me) && !g[me] && mine.length){
    const items=ord.map((k,i)=>({k,lb:LABELS[i],t:ans[k]||""})).filter(it=>it.k!==me);
    const cands=order.filter(p=>p!==me && ord.includes(p)).concat(ord.filter(p=>!order.includes(p)&&p!==me)).map(k=>({k,name:nameOf(R,k),p:pinOf(R,k)}));
    return { html:`
    <div class="qbanner"><small>予想タイム</small><div class="qt">この答え、だれの？</div></div>
    ${guessHTML(s.theme,items,cands,O.L.sel,ans[me]!=null?ans[me]:null)}`,
    bind(){
      bindGuess(items,cands,O.L.sel,()=>{ O.lastHTML=""; renderOnline(); },out=>{ O.be.update(O.id,{[`guesses/${me}`]:out}); });
    }};
  }
  const need=order.filter(p=>myItemsOf(R,p).length);
  const doneN=need.filter(p=>g[p]).length;
  const canForce=controllerOf(R)===me && doneN>0 && doneN<need.length;
  let my="";
  if(g[me]) my=`<div class="card"><h2>あなたの予想</h2>${ord.map((k,i)=>k===me?"":`<div class="sumrow"><span class="lb s">${LABELS[i]}</span><span class="st">${esc(ans[k]||"")}</span>${g[me][k]?`${avaHTML(pinOf(R,g[me][k]),"sm")}<b class="sw">${esc(nameOf(R,g[me][k]))}</b>`:""}</div>`).join("")}</div>`;
  return { html:`
  <div class="card slim">${themeHeadHTML(s.theme)}</div>
  <div class="card wait"><span class="em">🔎</span><p>${g[me]?"予想を出しました！ほかの人を待ってね":"観戦中です"}</p><p class="muted">${doneN} / ${need.length} 人が予想ずみ</p></div>
  <div class="card">${statusListHTML(R,need,p=>g[p],"✅ 予想ずみ","⏳ 考え中")}</div>
  ${my}
  ${canForce?`<button class="btn ghost small" id="force">待たずに結果発表へ</button>`:""}`,
  bind(){ const f=$("force"); if(f) f.onclick=()=>O.be.update(O.id,{"state/phase":"reveal","state/step":0}); } };
}

// ---- 結果発表 ----
function vReveal(R){
  const s=ST(R), res=roundResult(ordOf(s),R.answers||{},R.guesses||{}), who=whoOf(R);
  const step=s.step||0, done=step>=REVEAL_LEN(res);
  const ctrl=controllerOf(R)===O.pid;
  if(done){
    const ck=`${s.gameId}-${s.round}`;
    if(perfectOf(res).length && O.L.confKey!==ck){ O.L.confKey=ck; setTimeout(confetti,100); }
  }
  let btn;
  if(ctrl) btn=`${!done&&step>=1?`<button class="btn ghost small skip" id="all">のこりを全部開く</button>`:""}<button class="btn ${step%2===1?"gold":""}" id="next">${nextLabel(step,res)}</button>`;
  else btn=`<div class="ctrl-wait">⏳ ${esc(nameOf(R,controllerOf(R)))}さんが${done?"得点を出すのを":"開くのを"}待ってね</div>`;
  return { html:`
  ${step===0?`<div class="qbanner"><small>結果発表！</small><div class="qt">答えは、この${res.length}つ！</div><div class="sub">まずは全部読んでみよう</div></div>`:""}
  ${revealHTML(s.theme,res,step,who)}
  <div class="sticky-btn">${btn}</div>`,
  bind(){
    if(step>0) scrollToFocus();
    const a=$("all"); if(a) a.onclick=()=>O.be.update(O.id,{"state/step":REVEAL_LEN(res)});
    const b=$("next"); if(!b) return;
    b.onclick=()=>{
      if(!done){ O.be.update(O.id,{"state/step":step+1}); return; }
      const sc=R.scores||{}, pts=pointsOf(res), patch={}, last={};
      (s.order||[]).concat(Object.keys(pts)).forEach(p=>{ if(p in last) return; last[p]=pts[p]||0; patch[`scores/${p}`]=(sc[p]||0)+(pts[p]||0); });
      const hist=histOf(s).concat([{th:cleanTheme(s.theme),res}]);
      patch["state/hist"]=hist; patch["state/last"]=last; patch["state/phase"]="score";
      O.be.update(O.id,patch);
    };
  }};
}

// ---- 1回おわり ----
function vScore(R){
  const s=ST(R), host=R.host===O.pid, last=s.round+1>=s.total;
  const nextQ=pkListOf(s)[s.round+1];
  const h=histOf(s), res=h.length?h[h.length-1].res||[]:[];
  return { html:`
  <div class="card"><h2>📋 第${s.round+1}回 終了</h2>${scoreTableHTML(scoreList(R,true))}</div>
  ${roundTotalsHTML(res,whoOf(R))}
  ${!last&&nextQ?`<p class="center nextq">次のお題係は <span>${avaHTML(pinOf(R,nextQ))}${esc(nameOf(R,nextQ))}</span> さん</p>`:""}
  ${host?`<button class="btn ${last?"gold":""}" id="next">${last?"🏆 最終結果へ":"次の回へ"}</button>`:
    `<div class="ctrl-wait">⏳ 👑${esc(nameOf(R,R.host))}さんが進めるのを待ってね</div>
     ${!isOnline(R,R.host)?`<div class="gap"></div><button class="btn gold small" id="takeover">ホストを引きつぐ</button>`:""}`}`,
  bind(){
    const b=$("next"); if(b) b.onclick=()=>nextRound(R);
    const t=$("takeover"); if(t) t.onclick=()=>O.be.update(O.id,{host:O.pid});
  }};
}

// ---- 最終結果 ----
function vFinal(R){
  const s=ST(R), host=R.host===O.pid;
  const fk="final-"+s.gameId;
  if(O.L.confKey!==fk){ O.L.confKey=fk; setTimeout(confetti,100); }
  const hist=histOf(s), who=k=>({name:nameOf(R,k),p:pinOf(R,k)});
  return { html:`
  ${podiumHTML(scoreList(R,false))}
  ${awardsHTML(hist,who)}
  ${albumHTML(hist,who)}
  ${host?`<button class="btn" id="again">もう一回あそぶ（ロビーへ）</button>`:`<div class="ctrl-wait">👑${esc(nameOf(R,R.host))}さんが「もう一回」を押すと、ロビーにもどります</div>`}
  <div class="gap"></div><button class="btn ghost small" id="leave">部屋を出る</button>`,
  bind(){
    const a=$("again"); if(a) a.onclick=()=>{ O.be.update(O.id,{state:{phase:"lobby"},scores:null,answers:null,guesses:null}); };
    $("leave").onclick=leaveRoom;
  }};
}

// ===================== スタート =====================
// 電波がなくても遊べるように（ホーム画面に追加したときも）
if("serviceWorker" in navigator && location.protocol==="https:"){
  window.addEventListener("load",()=>navigator.serviceWorker.register("sw.js").catch(()=>{}));
}
(function boot(){
  const m=location.search.match(/[?&]room=([A-Za-z0-9]{4,8})/);
  if(m) viewOnlineEntry(m[1].toUpperCase());
  else viewHome();
})();
