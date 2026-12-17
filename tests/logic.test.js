const { JSDOM } = require('jsdom');
const fs = require('fs');
const src = __dirname + '/../src/';
const dom = new JSDOM('<!DOCTYPE html><body><div id="out"></div></body>', { runScripts: 'outside-only' });
const w = dom.window;
const posts = [];
w.fetch = async (url, opts) => { posts.push({ url, body: opts.body.toString() }); return {}; };
w.HTMLElement.prototype.scrollIntoView = () => {};
for (const f of ['helpers.js','rules.js','syntax.js','wtf-validation.js'])
  w.eval(fs.readFileSync(src+f,'utf8') + (f==='rules.js'?';window.syntaxRules=syntaxRules':'') + (f==='syntax.js'?';window.WTFScriptEngine=WTFScriptEngine':''));
const md = fs.readFileSync(__dirname + '/handoff-survey.wtf','utf8');
const html = new w.WTFScriptEngine(w.syntaxRules).parse(md);
const d = w.document; d.getElementById('out').innerHTML = html;
const form = d.querySelector('form');
w.WTFValidation.init(form);
let ok = 0, fail = 0;
const t = (name, cond) => { cond ? ok++ : fail++; console.log((cond?'PASS ':'FAIL ')+name); };
const cond = d.querySelector('.wtf-cond');
t('form has split + endpoints', form.dataset.wtfSplit==='true' && form.getAttribute('data-endpoint-contact').startsWith('PASTE-THE-CONTACT'));
t('6 steps', d.querySelectorAll('.wtf-step').length===6);
t('cond refers to the 30-days question', cond.dataset.ifField.startsWith('in_the_last_30_days'));
t('cond hidden before answer', cond.hidden && cond.querySelector('input').disabled);
const pick = (name, val) => { const r=[...form.querySelectorAll(`[name="${name}"]`)].find(x=>x.value===val); r.checked=true; r.dispatchEvent(new w.Event('change',{bubbles:true})); };
const q = cond.dataset.ifField;
pick(q,'Once'); t('cond shown after "Once"', !cond.hidden && !cond.querySelector('input').disabled);
pick(q,'Never'); t('cond hidden after "Never"', cond.hidden && cond.querySelector('input').disabled);
pick(q,"I don't know"); t('cond hidden after "I don\'t know"', cond.hidden);
// shuffle
const grp = d.querySelector('.checkbox-group[data-shuffle]');
const labels = [...grp.querySelectorAll('.check-item label')].map(l=>l.textContent);
t('pinned options stay last', labels.slice(-2).join('|')==="I don't know|Other");
t('checkbox values are labels', grp.querySelector('input').value !== 'on');
// fill all required radios with first option, then submit
const names = new Set([...form.querySelectorAll('input[type=radio][required]')].map(r=>r.name));
names.forEach(n => { if (n!==q) pick(n, form.querySelector(`[name="${n}"]`).value); });
pick(q,'2–3 times'); pick(cond.querySelector('input').name, 'Less than 2 hours');
form.querySelector('[name^="email_address"]').value = 'test@example.com';
form.querySelector('.wtf-store input[type=checkbox]').checked = true;
form.dispatchEvent(new w.Event('submit',{cancelable:true}));
setTimeout(() => {
  t('two posts', posts.length===2);
  const main = posts.find(p=>p.url.includes('ANSWERS')), contact = posts.find(p=>p.url.includes('CONTACT'));
  t('answers have no email/consent', main && !main.body.includes('example.com') && !main.body.includes('follow'));
  t('contact has only email + consent', contact && /^email_address[^&]*&follow-up=/.test(contact.body) && contact.body.split('&').length===2);
  t('skip-logic answer included when shown', main.body.includes('Less+than+2+hours'));
  t('thanks shown', !!d.querySelector('.wtf-thanks'));
  console.log(contact && contact.body); console.log(`${ok} passed, ${fail} failed`);
}, 50);
