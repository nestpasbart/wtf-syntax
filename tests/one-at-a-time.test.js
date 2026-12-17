const { JSDOM } = require('jsdom');
const fs = require('fs');
const dom = new JSDOM('<!DOCTYPE html><head></head><body><div id="out"></div></body>', { runScripts: 'outside-only' });
const w = dom.window; w.HTMLElement.prototype.scrollIntoView = () => {};
const src=__dirname + '/../src/';
for (const f of ['helpers.js','rules.js','syntax.js','wtf-validation.js'])
  w.eval(fs.readFileSync(src+f,'utf8') + (f==='rules.js'?';window.syntaxRules=syntaxRules':'') + (f==='syntax.js'?';window.WTFScriptEngine=WTFScriptEngine':''));
let md = fs.readFileSync(__dirname + '/handoff-survey.wtf','utf8').replace('---\ntitle:', '---\nlayout: one-at-a-time\ntitle:');
const d=w.document; d.getElementById('out').innerHTML = new w.WTFScriptEngine(w.syntaxRules).parse(md);
const form=d.querySelector('form'); w.WTFValidation.init(form);
let ok=0,fail=0; const t=(n,c)=>{c?ok++:fail++;console.log((c?'PASS ':'FAIL ')+n)};
const visibleQs=()=>[...form.querySelectorAll('.form-group')].filter(g=>!g.closest('[data-wtf-off]') && g.closest('.wtf-step').classList.contains('active') && !g.closest('.wtf-cond[hidden]'));
const label=()=>visibleQs().map(g=>g.querySelector('label').textContent.slice(0,40));
const next=form.querySelector('.wtf-one-nav .wtf-next'), prev=form.querySelector('.wtf-one-nav .wtf-prev'), sub=form.querySelector('.wtf-one-nav .wtf-submit');
t('starts on intro, no question visible', visibleQs().length===0 && prev.style.visibility==='hidden');
next.click(); t('then exactly one question', visibleQs().length===1); console.log('  ', label());
next.click(); t('required question blocks Next', label()[0].startsWith('Which best describes your role') && !!form.querySelector('.wtf-error'));
const pickIn=(i)=>{const r=visibleQs()[0].querySelectorAll('input[type=radio]')[i]; r.checked=true; r.dispatchEvent(new w.Event('change',{bubbles:true}));};
pickIn(0);
setTimeout(()=>{
  t('picking an answer does not advance', label()[0].startsWith('Which best describes your role')); next.click();
  t('Next goes on after picking', label()[0].startsWith('About how many developers'));
  prev.click(); t('Back works', label()[0].startsWith('Which best describes your role'));
  // walk forward to the 30-days question by answering
  let guard=0;
  const step=()=>{ const q=visibleQs()[0]; if(!q) {next.click();return;} const r=q.querySelector('input[type=radio]:not([data-other-toggle])'); if(r){r.checked=true;r.dispatchEvent(new w.Event('change',{bubbles:true}));} next.click(); };
  while(!label()[0]?.startsWith('In the last 30 days') && guard++<30) step();
  t('reached the 30-days question', label()[0]?.startsWith('In the last 30 days'));
  const never=[...visibleQs()[0].querySelectorAll('input')].find(x=>x.value==='Never'); never.checked=true; never.dispatchEvent(new w.Event('change',{bubbles:true})); next.click();
  setTimeout(()=>{
    t('"Never" skips both follow-ups', label()[0]?.startsWith('Which best describes your Dev seats'));
    prev.click(); const once=[...visibleQs()[0].querySelectorAll('input')].find(x=>x.value==='Once'); once.checked=true; once.dispatchEvent(new w.Event('change',{bubbles:true})); next.click();
    setTimeout(()=>{
      t('"Once" shows follow-up', label()[0]?.startsWith('Think of the most recent time'));
      let g=0; while(sub.style.display==='none' && g++<30) step();
      t('last screen shows Submit', sub.style.display==='' && next.style.display==='none');
      console.log('   last:', label());
      t('progress at 100%', form.querySelector('.wtf-progress-fill').style.width==='100%');
      const el=form.querySelector('[name^="which_figma_plan"]').closest('.form-group');
      form.wtfShowElement(el); t('editor jump works', label()[0].startsWith('Which Figma plan'));
      console.log(`${ok} passed, ${fail} failed`);
    },400);
  },400);
},400);
