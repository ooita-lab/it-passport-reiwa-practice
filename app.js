'use strict';
const $ = id => document.getElementById(id);
const years = [...new Set(BANK.map(q => q.r))].reverse();
const ordered = [...BANK].sort((a,b) => b.r-a.r || a.n-b.n);
const modes = {ten:'10問ずつ解く',review:'間違えた問題を復習',random:'ランダムに解く',year:'年度別に解く',single:'出題例'};
const letters = ['ア','イ','ウ','エ'];
const yearLabel = r => r === 1 ? '令和元年度 秋期' : '令和' + r + '年度';
const id = q => q.r + '-' + q.n;
const pdf = (q,kind) => 'https://www3.jitec.ipa.go.jp/JitesCbt/html/openinfo/pdf/questions/' + q.key + '_ip_' + kind + '.pdf';
const original = q => pdf(q,'qs') + '#page=' + q.p;
const html = value => String(value).replace(/[&<>"']/g,c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
let history = {};
try { history = JSON.parse(localStorage.getItem('ip-study-history-v1') || '{}') || {}; } catch {}
let current = null;
let selected = null;
let mode = null;
let position = 0;
let responses = [];
let batchStart = 0;
let currentYear = years[0];
let randomCount = 10;
let storageError = false;

function show(page) {
  for (const key of ['home','quiz','results','notebook','analysis']) $(key).hidden = key !== page;
  document.querySelectorAll('nav a').forEach(a => {
    if (a.hash === '#' + (['quiz','results'].includes(page) ? 'home' : page)) a.setAttribute('aria-current','page');
    else a.removeAttribute('aria-current');
  });
  window.scrollTo(0,0);
}
function focusTitle(section) {
  const heading = $(section).querySelector('h1');
  if (heading) { heading.tabIndex = -1; heading.focus({preventScroll:true}); }
}
function mistakes() { return ordered.filter(q => history[id(q)] === false); }
function summary() {
  $('progress').textContent = '解答済み ' + Object.keys(history).length + ' / 800問 ・ 復習 ' + mistakes().length + '問';
  $('review-label').textContent = '復習を始める（' + mistakes().length + '問） →';
}
function begin(list, type) {
  current = list; mode = type; position = 0; responses = []; selected = null;
  show('quiz'); drawQuestion(); focusTitle('quiz');
}
function shuffle(list) {
  const result = [...list];
  for (let i=result.length-1;i>0;i--) {
    const j = Math.floor(Math.random()*(i+1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}
function startMode(type) {
  if (type === 'review' && !mistakes().length) {
    $('setup').innerHTML = '<h2>復習する問題はまだありません</h2><p>演習で間違えた問題がここに追加されます。</p>';
    $('setup').hidden = false;
    return;
  }
  if (type === 'review') return begin(mistakes().slice(0,10),type);
  const setup = $('setup');
  setup.hidden = false;
  let options;
  let label;
  if (type === 'ten') {
    label = '開始するセット';
    const first = ordered.findIndex(q => history[id(q)] === undefined);
    batchStart = first < 0 ? 0 : Math.floor(first/10)*10;
    options = Array.from({length:80},(_,i)=>{
      const q = ordered[i*10];
      return '<option value="'+i*10+'" '+(i*10===batchStart?'selected':'')+'>'+yearLabel(q.r)+' 問'+q.n+'〜'+(q.n+9)+'</option>';
    });
  } else if (type === 'year') {
    label = '年度';
    options = years.map(r=>'<option value="'+r+'" '+(r===currentYear?'selected':'')+'>'+yearLabel(r)+'</option>');
  } else {
    label = '出題数';
    options = [10,20,50,100].map(n=>'<option value="'+n+'" '+(n===randomCount?'selected':'')+'>'+n+'問</option>');
  }
  setup.innerHTML = '<h2>'+modes[type]+'</h2><div class="row"><label for="setting">'+label+'</label><select id="setting">'+options.join('')+'</select><button id="start" class="button">始める →</button></div>';
  $('start').onclick = () => {
    const value = Number($('setting').value);
    if (type === 'ten') { batchStart=value; begin(ordered.slice(value,value+10),type); }
    if (type === 'year') { currentYear=value; begin(ordered.filter(q=>q.r===value),type); }
    if (type === 'random') { randomCount=value; begin(shuffle(ordered).slice(0,value),type); }
  };
  $('setting').focus();
}
document.querySelectorAll('[data-mode]').forEach(b => b.onclick = () => {
  document.querySelectorAll('[data-mode]').forEach(item=>item.setAttribute('aria-pressed', String(item===b)));
  startMode(b.dataset.mode);
});
function drawQuestion() {
  const q = current[position];
  $('quiz').innerHTML = '<div class="quiz-top"><div><p class="subtle">'+modes[mode]+'</p><p><strong>'+(position+1)+' / '+current.length+'問</strong></p></div><a href="'+(mode==='single'?'#analysis':'#home')+'">'+(mode==='single'?'頻出分析へ戻る':'演習メニュー')+'</a></div>'+
    '<progress aria-label="演習の進み具合" value="'+position+'" max="'+current.length+'"></progress>'+
    '<article class="panel question-panel"><p class="subtle">'+yearLabel(q.r)+' · ITパスポート試験</p><h1 class="question-title">問'+q.n+'</h1>'+
    q.img.map((src,i)=>'<img class="paper" src="'+src+'" alt="'+yearLabel(q.r)+' 問'+q.n+' の問題文・選択肢'+(i?'（続き）':'')+'">').join('')+
    '<p class="subtle"><a href="'+original(q)+'" target="_blank" rel="noopener">元の問題冊子と読みやすい拡大表示 ↗</a></p>'+
    '<div class="choices" aria-label="選択肢">'+letters.map(l=>'<button class="choice" aria-pressed="false">'+l+'</button>').join('')+'</div>'+
    '<p class="feedback" role="status" id="feedback"></p><div class="row quiz-actions"><button class="button" id="check" disabled>解答する</button><button class="button light" id="next" hidden>'+(position===current.length-1?'結果を見る':'次の問題へ')+' →</button></div></article>';
  const choices = [...$('quiz').querySelectorAll('.choice')];
  choices.forEach(b => b.onclick = () => {
    selected = b.textContent;
    choices.forEach(item=>item.setAttribute('aria-pressed',String(item===b)));
    $('check').disabled = false;
  });
  $('check').onclick = () => {
    const correct = selected === q.a;
    responses.push({q,chosen:selected,correct});
    history[id(q)] = correct;
    try { localStorage.setItem('ip-study-history-v1',JSON.stringify(history)); } catch { storageError=true; }
    choices.forEach(b=>{
      b.disabled = true;
      if (b.textContent === q.a) b.classList.add('correct');
      if (!correct && b.textContent === selected) b.classList.add('wrong');
    });
    $('feedback').classList.add(correct?'ok':'bad');
    $('feedback').textContent = (correct?'正解':'不正解')+'　正答は '+q.a+' です。';
    $('quiz').querySelector('progress').value = position+1;
    $('check').hidden = true; $('next').hidden = false; $('next').focus();
  };
  $('next').onclick = () => {
    position++; selected=null;
    if (position < current.length) { drawQuestion(); window.scrollTo(0,0); focusTitle('quiz'); }
    else results();
  };
}
function results() {
  const wrong = responses.filter(x=>!x.correct);
  $('results').innerHTML = '<div class="panel"><p class="subtle">'+modes[mode]+'</p><h1>演習結果</h1><p class="score">'+(responses.length-wrong.length)+' / '+responses.length+'問 正解</p>'+
    (storageError?'<p role="status">ブラウザーに履歴を保存できませんでした。このページを開いている間は復習できます。</p>':'')+
    '<div class="row"><a class="button light" href="#home">演習メニュー</a>'+
    (mode==='ten' && batchStart<790?'<button class="button" id="next-batch">次の10問へ</button>':'')+
    (mode==='random'?'<button class="button" id="next-batch">新しく出題する</button>':'')+
    (mistakes().length?'<button class="button light" id="review-again">間違えた問題を10問ずつ復習</button>':'')+
    '<a href="#notebook">NotebookLMで復習</a></div></div>'+
    (wrong.length?'<div class="panel"><h2>今回間違えた問題</h2><ul class="results-list">'+wrong.map(({q,chosen})=>'<li>'+yearLabel(q.r)+' 問'+q.n+'　解答 '+chosen+' ／ 正答 '+q.a+'　<a href="'+original(q)+'" target="_blank" rel="noopener">問題冊子</a></li>').join('')+'</ul></div>':'');
  if ($('review-again')) $('review-again').onclick=()=>startMode('review');
  if ($('next-batch')) $('next-batch').onclick=()=>{
    if (mode==='random') begin(shuffle(ordered).slice(0,randomCount),'random');
    else { batchStart+=10; begin(ordered.slice(batchStart,batchStart+10),'ten'); }
  };
  show('results'); focusTitle('results');
}
const prompts = [
 '令和8年度の問1について、公式解答例で正答を確認し、正答の理由と他の選択肢が誤りである理由を一つずつ説明してください。資料名も示してください。',
 '令和8年度の問1で必要な用語を、短い定義・具体例・混同しやすい用語の順に整理してください。資料に記載がある内容と補足説明を区別してください。',
 '令和8年度の問1と同じ考え方を使う四択の練習問題を1問作ってください。私が答えるまで、正答や解説の表示は待ってください。'
];
$('materials').innerHTML = years.map(r=>{
  const q=BANK.find(q=>q.r===r);
  return '<div class="table-row"><strong>'+yearLabel(r)+'</strong><a download href="'+pdf(q,'qs')+'">問題冊子 PDF</a><a download href="'+pdf(q,'ans')+'">公式解答例 PDF</a><a download href="IP_Reiwa'+r+'_OCR.txt">OCR検索補助</a></div>';
}).join('');
$('prompts').innerHTML=prompts.map((p,i)=>'<div class="prompt"><p>'+html(p)+'</p><button class="button light" data-copy="'+i+'">質問をコピー</button></div>').join('');
$('prompts').onclick=async event=>{
  const button=event.target.closest('[data-copy]');
  if (!button) return;
  try { await navigator.clipboard.writeText(prompts[Number(button.dataset.copy)]); $('copy-status').textContent='質問をコピーしました。'; }
  catch { $('copy-status').textContent='質問文を選択してコピーしてください。'; }
};
function renderAnalysis(hash) {
  const group = hash.split('/')[1] || 'keywords';
  const rows = ANALYSIS[group] || ANALYSIS.keywords;
  const names = {keywords:'キーワード',topics:'問題テーマ',patterns:'出題パターン'};
  const method = {
    keywords:'事前に選んだIT用語をOCRテキストと照合し、同じ語が一つの問題に複数回出ても1問として集計。',
    topics:'関連キーワードをテーマ別にまとめ、該当した問題を集計。複数のテーマに同じ問題が入ることがあります。',
    patterns:'設問の文言を手掛かりに、確認できた形式を集計。一つの問題が複数の形式に該当することがあります。'
  };
  $('method').textContent=(method[group] || method.keywords)+' 集計はOCRによる目安です。選択肢の先頭を検出できなかった例は「位置未判定」と表示します。';
  $('rank').innerHTML='<h2>'+ (names[group]||names.keywords) +'ランキング（'+rows.length+'件）</h2><div class="ranking"><table><thead><tr><th scope="col">順位</th><th scope="col">項目・出題例</th><th scope="col">該当問題数</th></tr></thead><tbody>'+
    rows.map((row,i)=>'<tr><td>'+(i+1)+'</td><td><details><summary>'+html(row.name)+'</summary><ul>'+
      row.hits.map(([r,n,place,excerpt])=>'<li><a href="#q-'+r+'-'+n+'">'+yearLabel(r)+' 問'+n+'</a> <span class="tag">'+place+'</span><br><span class="subtle">'+html(excerpt)+'</span></li>').join('')+
      '</ul></details></td><td>'+row.count+'問</td></tr>').join('')+'</tbody></table></div>';
  const rankingLinks=$('analysis').querySelectorAll('.row a');
  rankingLinks.forEach(a=>{ a.classList.toggle('light',a.hash!==hash); });
}

function route() {
  const hash=location.hash;
  const match=hash.match(/^#q-(\d+)-(\d+)$/);
  if (match) {
    const q=BANK.find(q=>q.r===Number(match[1])&&q.n===Number(match[2]));
    if (q) { begin([q],'single'); return; }
  }
  const page=hash==='#notebook'?'notebook':hash.startsWith('#analysis')?'analysis':'home';
  if (page==='home') summary();
  if (page==='analysis') renderAnalysis(hash);
  show(page); focusTitle(page);
}
window.addEventListener('hashchange',route);
route();
