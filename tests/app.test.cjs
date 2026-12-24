// Exercise the browser code without a browser, an account or external services.
const {test} = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');

function load() {
  const elements = {};
  function element(id) {
    return elements[id] ??= {innerHTML:'', value:'', scrollIntoView(){}};
  }
  const memory = new Map();
  const sandbox = {
    location: {protocol:'file:', hash:'#home'},
    document: {getElementById:element, querySelectorAll:()=>[element('last')]},
    localStorage: {getItem:k=>memory.get(k), setItem:(k,v)=>memory.set(k,v), removeItem:k=>memory.delete(k)},
    addEventListener(){}, scrollTo(){},
  };
  sandbox.window = sandbox;
  vm.createContext(sandbox);
  const run = code => vm.runInContext(code, sandbox);
  for (const f of ['resources.js','status.js','checklists.js','story.js','save.js','chat.js','app.js']) {
    run(fs.readFileSync(path.join(__dirname,'..',f),'utf8'));
  }
  run("Date.now=()=>Date.parse('2026-12-24T12:00:00+08:00');audit.sources={}");
  return {run, element};
}

test('guest pages use one assistant and never create empty cases',()=>{
  const {run}=load();
  assert.match(run('home()'),/小路/);
  assert.doesNotMatch(run('home()+docs()+notice()+track()'),/恩恩|橄欖|✦/);
  assert.equal(run('Object.keys(plans).length'),0);
  assert.match(run('thinking()'),/paws/);
  assert.match(run('journey(5)'),/未核准/);
  assert.doesNotMatch(run('journey(5)'),/已核准/);
});

test('save payload only includes explicit progress and skips unsaved pages',()=>{
  const {run}=load();
  const data=JSON.parse(run("ctx=['private'];letter='private';current='work';plan().stage=2;current='low';snapshot()"));
  assert.deepEqual(Object.keys(data),['plans','flags','current']);
  assert.equal(data.current,'work');
  assert.equal(data.plans.work.stage,2);
  assert.doesNotMatch(JSON.stringify(data),/private/);
});

test('multi-turn answers preserve employment and child needs',async()=>{
  const {run}=load();
  for(const s of ['我被裁員，還有孩子','我住臺北市','沒有','孩子一歲']) await run('ask('+JSON.stringify(s)+')');
  assert.equal(run('facts.job'),'no');
  assert.equal(run("topics.includes('work') && topics.includes('baby')"),true);
});
test('urgent needs come before paperwork',async()=>{
  const {run,element}=load();
  await run("ask('今天沒飯吃')");
  assert.match(element('screen').innerHTML,/tel:1957/);
  await run("ask('家暴威脅，我想找真人')");
  assert.match(element('screen').innerHTML,/tel:110/);
});
test('jurisdiction and expiry constrain recommendations',()=>{
  const {run}=load();
  assert.equal(run("area='其他縣市';toolset.search(['low','work']).length"),1);
  assert.equal(run("Date.now=()=>Date.parse('2027-01-01');toolset.search(['rent']).length"),0);
  assert.equal(run("Date.now=()=>Date.parse('2027-03-01');toolset.search(['work']).length"),0);
});
test('checklists keep separate state and address missing documents',()=>{
  const {run}=load();
  run('flags[0]=flags[1]=flags[2]=flags[3]=true;mark(0,2)');
  assert.match(run('docs()'),/無法安全聯繫|親屬資料/);
  assert.match(run('docs()'),/在學證明/);
  assert.match(run('docs()'),/收入證明/);
  assert.equal(run("current='work';Object.keys(plan().items).length"),0);
});
test('notice text is escaped and ambiguous dates do not set a deadline',()=>{
  const {run,element}=load();
  run("letter=' <img> 補件 115年1月2日、115年1月5日 免附學生證';parseNotice()");
  assert.match(element('analysis').innerHTML,/無法安全判讀/);
  assert.doesNotMatch(run('notice()'),/<img>/);
  assert.equal(run('plan().reminder'),'');
  run("letter='未核准';parseNotice()");
  assert.match(element('analysis').innerHTML,/救濟期限/);
});
test('handoff requires consent and only transmits edited summary',()=>{
  const {run,element}=load();
  element('summary').value='測試摘要';
  run('sendTicket()');
  assert.equal(run('ticket()'),null);
  element('consent').checked=true;
  run('sendTicket();claim()');
  element('answer').value='測試回覆';
  run('respond(true)');
  assert.equal(run('ticket().chat[0].text'),'測試回覆');
  assert.equal(run('ticket().text'),'測試摘要');
});
