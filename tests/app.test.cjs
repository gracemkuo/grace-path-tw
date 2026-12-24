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
    document: {getElementById:element, querySelectorAll:()=>[element('last')], documentElement:{classList:{toggle(){},contains:()=>false}}},
    localStorage: {getItem:k=>memory.get(k), setItem:(k,v)=>memory.set(k,v), removeItem:k=>memory.delete(k)},
    addEventListener(){}, scrollTo(){},
  };
  sandbox.window = sandbox;
  vm.createContext(sandbox);
  const run = code => vm.runInContext(code, sandbox);
  for (const f of ['data/resources.js','data/status.js','data/checklists.js','data/docguide.js','data/safety.js','data/fallback.js','data/topics.js','web/story.js','web/save.js','web/chat.js','web/feedback.js','web/applications.js','web/guide.js','web/app.js']) {
    run(fs.readFileSync(path.join(__dirname,'..',f),'utf8'));
  }
  run("Date.now=()=>Date.parse('2026-12-24T12:00:00+08:00');audit.sources={};resources.forEach(r=>r.checked='2026-12-24')");
  return {run, element};
}

test('guide links, inline instructions and storage advice match each edition',()=>{
  const {run,element}=load();
  for(const isPublic of [false,true]){
    if(isPublic) run("pages.about='理念';savePanel=devicePanel");
    run("location.hash='#guide';render()");
    const html=element('screen').innerHTML;
    assert.match(html,isPublic?/要，存到這台裝置/:/讀取進度/);
    assert.doesNotMatch(html,isPublic?/讀取進度/:/要，存到這台裝置/);
    for(const id of ['home','find','letter','track','human','audit']){
      assert.ok(html.includes('href="#'+id+'"'));
      run("location.hash='#"+id+"';render()");
      assert.match(element('screen').innerHTML,/class="page-help"/);
    }
  }
});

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
test('crisis wording matches the shared cases and shows the right hotline',async()=>{
  const cases=JSON.parse(fs.readFileSync(path.join(__dirname,'crisis_cases.json'),'utf8'));
  const tel={selfharm:/tel:1925/,danger:/tel:113/,basic:/tel:1957/};
  for(const [kind,texts] of Object.entries(cases)) for(const text of texts){
    const {run,element}=load();
    const found=JSON.parse(run('JSON.stringify(crisis('+JSON.stringify(text)+'))'));
    if(kind==='none'){assert.deepEqual(found,[],text);continue}
    assert.ok(found.includes(kind),text);
    await run('ask('+JSON.stringify(text)+')');
    assert.match(element('screen').innerHTML,tel[kind],text);
  }
});
test('common troubles find something to ask about',async()=>{
  for(const [text,id] of Object.entries({'爸爸中風了不知道怎麼辦':'care','助聽器補助':'aid','學貸還不出來':'loan','我失智的媽媽走丟過':'dementia','沒有錢買尿布奶粉':'food','瓦斯被停了':'urgent','電費繳不出來':'urgent','小孩發展遲緩':'earlytpe','老闆沒給薪水':'labor','想戒菸':'quit','得了癌症':null})){
    const {run,element}=load();
    await run('ask('+JSON.stringify(text)+')');
    if(id)assert.ok(run('topics').includes(id),text+' '+run('topics'));
    if(id)assert.match(element('screen').innerHTML,/可能相關的服務|resource-card lead/,text);
  }
});
test('the most relevant service shows its phone inside the reply',async()=>{
  const {run,element}=load();
  await run("ask('我住臺北市，想問法律問題')");
  let html=element('screen').innerHTML,reply=html.split('class="reply"')[1].split('class="area"')[0];
  assert.match(reply,/撥打 02-412-8518/);
  assert.doesNotMatch(html,/核對文件|可能相關的服務/);
  run('restart()');await run("ask('我住臺北市，房東說要告我')");
  html=element('screen').innerHTML;reply=html.split('class="reply"')[1].split('class="area"')[0];
  assert.match(reply,/lead"><h3>電話法律諮詢/);
  assert.match(html,/其他可能相關的服務/);
  run('restart()');await run("ask('我住臺北市，收到補件通知')");
  assert.doesNotMatch(element('screen').innerHTML,/resource-card lead/);
  // 還在問縣市時，先問完再推薦，不把好幾項塞在一起。
  run('restart()');await run("ask('我快繳不出房租了')");
  assert.doesNotMatch(element('screen').innerHTML,/resource-card lead/);
});
test('typed questions lead with a fitting service in and outside Taipei',async()=>{
  const cases=JSON.parse(fs.readFileSync(path.join(__dirname,'topic_cases.json'),'utf8'));
  const {run,element}=load(),known=new Set(run('resources.map(r=>r.id)'));
  for(const [,ids] of run('topicRules'))for(const id of ids.split(' '))assert.ok(known.has(id),id);
  for(const [text,want] of Object.entries(cases))for(const county of ['臺北市','高雄市']){
    run("location.hash='#home';page='home';restart();setArea('"+county+"')");
    await run('ask('+JSON.stringify(text)+')');
    const html=run("ctx.join('')"),before=html.split('resource-card')[0];
    const flag=/tel:1925/.test(before)?'SELF':/tel:113/.test(before)?'DANGER':/先處理今天的食物/.test(html)?'BASIC':/看不懂通知/.test(html)?'DOC':run('location.hash').endsWith('human')?'HUMAN':'';
    const name=html.match(/lead"><h3>([^<]+)/)?.[1]||html.match(/resource-card"><small>[^<]*<\/small><h3>([^<]+)/)?.[1];
    const got=flag||run('resources').find(r=>r.name===name)?.id||'NONE';
    assert.ok(want.includes(got),text+'（'+county+'）得到 '+got);
  }
  run('restart()');await run("ask('你好')");
  assert.match(element('screen').innerHTML,/撥打 1957/);
});
test('letters asking for money back show the repayment date',()=>{
  const {run}=load(),read=s=>JSON.parse(run('JSON.stringify(noticeFacts('+JSON.stringify(s)+'))'));
  const back=read('溢領補助款12000元，請於116年2月10日前繳回。');
  assert.equal(back.payback,true);assert.equal(back.due,'116年2月10日');
  assert.equal(read('台端溢領津貼，請於文到30日內繳還。').due,'文到30日內');
  for(const s of ['核定補助，如有溢領，應於30日內繳回。','無須繳回溢領款項。','請填妥回條後於3月1日前繳回。','經審核符合資格，每月核發5000元。',run('sample')])assert.equal(read(s).payback,false,s);
});
test('night answers do not rely on 1957 alone',async()=>{
  for(const [time,closed] of [['23:30',true],['07:59',true],['08:00',false],['21:59',false],['22:00',true]]){
    const {run,element}=load();
    run("Date.now=()=>Date.parse('2026-12-24T"+time+":00+08:00')");
    await run("ask('今天沒飯吃')");
    const html=element('screen').innerHTML;
    assert.equal(/現在還沒開/.test(html),closed,time);
    assert.match(html,/8 時到 22 時/);assert.match(html,/tel:110/);assert.match(html,/tel:119/);
  }
});
test('documents and progress follow the county, unless an item was chosen',async()=>{
  const {run}=load();
  const at=p=>run(p+'();current');
  assert.equal(at('docs'),'lownat');
  await run("ask('我住高雄，房租繳不出來')");
  assert.equal(at('docs'),'lownat');assert.equal(at('track'),'lownat');
  assert.doesNotMatch(run('docs()'),/臺北市低收入戶/);
  await run("ask('我住臺北市')");
  assert.equal(at('docs'),'low');
  await run("ask('其他縣市')");
  assert.equal(at('docs'),'lownat');
  run("selectPlan('work')");
  assert.equal(at('docs'),'work');
  run("plans={};selectPlan('low')");
  assert.equal(at('docs'),'low');
});
test('jurisdiction and expiry constrain recommendations',()=>{
  const {run}=load();
  const ids=x=>JSON.parse(run("JSON.stringify(toolset.search("+x+").map(r=>r.id))"));
  assert.deepEqual(ids("['low','mid']"),['low','mid']);
  run("area='其他縣市'");
  assert.deepEqual(ids("['low','mid','work','elder']"),['lownat','work','eldernat']);
  assert.deepEqual(ids("['rent']"),['rent']);
  run("Date.now=()=>Date.parse('2027-01-01')");
  assert.deepEqual(ids("['rent']"),['rent116']);
  assert.equal(run("Date.now=()=>Date.parse('2027-03-01');toolset.search(['work']).length"),0);
});
test('every county can be chosen and lists its own items first',()=>{
  const {run,element}=load();
  assert.equal(run('counties.length'),22);
  for(const [s,id] of [['我剛出獄找不到工作','aftercare'],['爸爸看病需要接送','fukang'],['家裡用呼吸器電費很貴','powernat'],['我繳不出電費','tzuchi'],['住院費付不出來','nanshan'],['沒有奶粉','ccra'],['我租不到房子，房東不租','rentmgr'],['我是街友','streetnat']])assert.ok(run('area="高雄市";toolset.search(toolset.classify('+JSON.stringify(s)+')).map(r=>r.id)').includes(id),s);assert.ok(!run('toolset.classify("房租太貴，請直接送件")').includes('fukang'));run('area="未確認"');
  assert.match(run('find()'),/>連江縣</);
  run("go('find');render();scope='高雄市';pickGroup('懷孕育兒')");
  const html=element('matches').innerHTML;
  assert.ok(html.indexOf('生育補助（高雄市）')<html.indexOf('全臺 ／'));
  assert.doesNotMatch(html,/臺北市 ／|臺中市 ／/);
  run("scope='僅全臺';filterList()");
  assert.doesNotMatch(element('matches').innerHTML,/（高雄市）/);
});
test('every home button leads to matching help, hotline or a person',async()=>{
  const {run,element}=load();
  const html=run('home()'),n=run('starters.length');
  assert.equal((html.match(/ask\(starters\[/g)||[]).length,n);
  assert.doesNotMatch(html,/undefined/);
  assert.equal(new Set(run('starters.map(x=>x[0])')).size,n);
  for(let i=0;i<n;i++){
    run('restart()');await run('ask(starters['+i+'][1])');
    if(run('location.hash').endsWith('human')){run("location.hash='#home'");continue}
    assert.match(element('screen').innerHTML,/resource-card|先處理今天的食物和住處|看不懂通知？從這裡開始/,run('starters['+i+'][0]'));
  }
});
test('hospital care, funeral, food and aid items follow the county',()=>{
  const {run}=load();
  const ids=(county,text)=>[...run('area='+JSON.stringify(county)+';(t=>toolset.nearby(toolset.search(t),t).map(r=>r.id))(toolset.classify('+JSON.stringify(text)+'))')];
  for(const c of run('counties.slice()')){
    const own=end=>run('resources.filter(r=>r.scope==='+JSON.stringify(c)+').map(r=>r.id)').filter(id=>end.test(id));
    for(const [text,end] of [['我要找食物銀行',/food$/],['我要買輪椅',/aidctr$/],['媽媽住院要請看護',/nurse(65)?$|ask$/],['家人過世，喪葬費付不出來',/funeral$|ask$|^funerallow$/]]){
      const got=ids(c,text).slice(0,4),want=own(end);
      assert.ok(want.length,c+text);assert.ok(want.some(id=>got.includes(id)),c+text+got);
    }
  }
  assert.equal(ids('高雄市','媽媽住院要請看護')[0],'khcgnurse');
  assert.ok(!ids('高雄市','媽媽住院要請看護').includes('nursenat'));
  assert.ok(ids('宜蘭縣','媽媽住院要請看護').includes('nursenat'));
  assert.ok(ids('臺北市','媽媽住院要請看護').includes('nurse'));
  assert.ok(ids('高雄市','家人過世').includes('cremfree'));
  assert.ok(!ids('高雄市','我失業了').some(id=>/food$|aidctr$|nurse|funeral$|ask$/.test(id)));
});
test('chat adds local items and asks which county',async()=>{
  const {run,element}=load();
  await run("ask('我懷孕了，住在台東')");
  assert.equal(run('area'),'臺東縣');
  assert.match(element('screen').innerHTML,/生育補助（臺東縣）/);
  run('restart()');
  await run("ask('我懷孕了')");await run("ask('其他縣市')");
  assert.equal(run('turn'),'county');
  await run("ask('我住嘉義市')");
  assert.equal(run('area'),'嘉義市');
  assert.match(element('screen').innerHTML,/生育補助（嘉義市）/);
});
test('people can browse by group and see who, amount and next step',()=>{
  const {run,element}=load();
  run("go('find');render();pickGroup('長者')");
  const html=element('matches').innerHTML;
  assert.match(html,/老農津貼/);assert.match(html,/誰可以問/);assert.match(html,/金額或內容/);
  assert.doesNotMatch(html,/育嬰留職停薪津貼/);
  assert.ok(run("resources.every(r=>r.group.split(' ').every(g=>groups.includes(g)))"));
  assert.ok(run("groups.slice(1).every(g=>resources.some(r=>r.group.split(' ').includes(g)))"));
  run("pickGroup('全部對象');q='116年中央擴大租金補貼';filterList()");
  assert.match(element('matches').innerHTML,/尚未開始/);
});
test('documents page covers the same counties and groups as the resource list',()=>{
  const {run}=load();
  assert.ok(run('preparable().length')>140);
  run("scope='高雄市';group='懷孕育兒';narrow()");
  assert.equal(run('current'),'khcgbirth');
  const html=run('docs()');
  assert.match(html,/生育補助（高雄市）/);assert.match(html,/懷孕或出生證明/);assert.match(html,/還沒有逐項核對/);
  assert.match(html,/tel:07-336-8333/);
  assert.doesNotMatch(html,/生育補助（臺中市）|設籍且實際住在臺北市/);
  run('mark(0,1)');
  assert.equal(run('Object.keys(plans).join()'),'khcgbirth');
  assert.ok(run("groups.filter(g=>!['全部對象','社福中心','心理支持','一般民眾','長者'].includes(g)).every(g=>docGuide.groups[g])"));
  assert.ok(run("resources.filter(canPrepare).every(r=>itemsFor(r.id).length>=4)"));
});
test('checklists keep separate state and address missing documents',()=>{
  const {run}=load();
  run("current='low'");run('flags[0]=flags[1]=flags[2]=flags[3]=true;mark(0,2)');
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


test('home does not say it will not auto-report',()=>{
  const {run}=load();
  assert.doesNotMatch(run('home()'),/不會自動通報/);
});

test('feedback links use only known pages and never transmit conversation or hash content',()=>{
  const {run}=load();
  const url=run("location.hash='#docs';ctx=['private'];feedbackUrl('資料錯誤')");
  assert.equal(new URL(url).pathname,'/gracemkuo/grace-path-tw/issues/new');
  assert.match(decodeURIComponent(url),/備文件/);
  assert.doesNotMatch(decodeURIComponent(url),/private/);
  assert.doesNotMatch(run("location.hash='#private';feedbackUrl('網站建議')"),/private/);
  assert.equal(run("localStorage.getItem('grace-path-feedback-v1')"),undefined);
});

test('resource cards and crisis notes carry status classes',async()=>{
  const {run,element}=load();
  assert.match(run("card(pick('help'))"),/resource-card/);
  await run("ask('今天沒飯吃')");
  assert.match(element('screen').innerHTML,/note danger/);
});

test('one application page keeps separate checklists and offers a script in place',()=>{
 const {run}=load()
 run("addPlans(['lownat','work','rent']);mark(0,2,'lownat');mark(0,1,'work')")
 assert.equal(run("Object.values(pages).includes('我的申請')"),true)
 assert.equal(run("plans.work.items[entries('work')[0]]"),1)
 assert.equal(run("plans.lownat.items[entries('lownat')[0]]"),2)
 const html=run("track()")
 assert.match(html,/不知道怎麼開口/)
 assert.match(html,/複製這段話/)
 assert.match(html,/href="tel:1957"/)
 assert.match(html,/我現在拿不到身分證明/)
 assert.match(run("scriptFor(entries('work')[1],'work')"),/書面說明/)
 assert.match(html,/一起準備的文件/)
 assert.equal(run("sharedGroups().some(([name])=>name==='申請表')"),false)
 assert.equal(run("plans.rent.items[entries('rent')[0]]"),undefined)
 run("location.hash='#docs';render()")
 assert.equal(run('page'),'track')
})
test('device persistence needs consent and excludes conversation and notice text',()=>{
 const {run}=load()
 run("ctx=['secret chat'];letter='secret letter';addPlans(['work','lownat']);mark(0,2,'work')")
 assert.equal(run('localStorage.getItem(deviceKey)'),undefined)
 run("remember=true;saveDevice();mark(0,1,'lownat')")
 assert.doesNotMatch(run("localStorage.getItem(deviceKey)"),/secret/)
 run("plans={};restoreDevice()")
 assert.equal(run("plans.work.items[entries('work')[0]]"),2)
 assert.equal(run("plans.lownat.items[entries('lownat')[0]]"),1)
 run("window.confirm=()=>true;changeStorage()")
 assert.equal(run("localStorage.getItem(deviceKey)"),undefined)
})
test('multi-issue chat suggests several options without starting applications',async()=>{
 const {run,element}=load()
 await run("ask('我失業了，房租繳不出來，媽媽住院')")
 // 先問縣市，再請人勾選
 assert.match(element('screen').innerHTML,/哪個縣市/)
 assert.doesNotMatch(element('screen').innerHTML,/幫我整理到我的申請/)
 assert.ok(element('screen').innerHTML.indexOf('哪個縣市')<element('screen').innerHTML.indexOf('>跳過<'))
 await run("ask('我住新北市')")
 assert.match(element('screen').innerHTML,/幫我整理到我的申請/)
 assert.match(element('screen').innerHTML,/value="work"/)
 assert.match(element('screen').innerHTML,/value="rent"/)
 assert.equal(run('Object.keys(plans).length'),0)
})
test('copy uses just the spoken words',async()=>{
 const {run}=load()
 await run("window.navigator={clipboard:{writeText:async s=>window.copied=s}}; copyGuide({parentElement:{querySelector:s=>s==='p'?{textContent:'您好，我想問'}:{}}})")
 assert.equal(run('copied'),'您好，我想問')
})

test('notices offer paper, text and phone without mixing sample and user tasks',()=>{
 const {run}=load()
 const html=run('notice()')
 for(const text of ['拍照讀公文','選擇公文照片','貼上或輸入文字','直接打電話'])assert.ok(html.includes(text))
 assert.doesNotMatch(html,/&lt;small|textarea/)
 assert.match(run("noticeMode='paper';paperTopic='missing';notice()"),/補哪些文件/)
 assert.match(run("noticeMode='call';notice()"),/tel:1957/)
 assert.doesNotMatch(run("noticeMode='example';notice()"),/newtask|textarea/)
 assert.equal(run('letter'),'')
 assert.equal(run('Object.keys(plans).length'),0)
})
test('saving is offered only after adding a case and can be declined',()=>{
 const {run}=load()
 assert.equal(run('devicePanel()'),'')
 assert.match(run("addPlans(['work']);devicePanel()"),/下次還要接著辦嗎/)
 assert.match(run('onlyNow=true;devicePanel()'),/這次不儲存/)
 assert.equal(run('localStorage.getItem(deviceKey)'),undefined)
})

test('notice separates issue dates from deadlines and follows a numbered list',()=>{
 const {run}=load()
 const result=run("noticeFacts('發文日期：民國115年12月1日。請於民國115年12月25日前補交下列文件。一、收入證明。二、戶籍謄本。')")
 assert.equal(result.due,'民國115年12月25日')
 assert.equal(result.needed.join(),'收入證明,戶籍謄本')
 assert.equal(run("noticeFacts('請於文到次日起10日內補正收入證明').due"),'文到次日起10日內')
 for(const x of ['請於2月30日前補件','請於3月1日前補件，4月2日前補交申請表','發文日期：116年2月1日。請補件。','不予核准，請於3月15日前補件']){
  assert.equal(run('noticeFacts('+JSON.stringify(x)+').due'),'',x)
 }
 assert.equal(run("noticeFacts('免附學生證，請於3月1日前補件').needed.length"),0)
 assert.equal(run("uncertainScan=true;noticeFacts(sample).due"),'')
})
test('photo entry points are separate, and home choices describe needs',()=>{
 const {run}=load()
 assert.match(run('notice()'),/capture="environment"/)
 assert.match(run('notice()'),/id="album"/)
 assert.doesNotMatch(run('home()'),/我是農民|我是新住民|我是漁民/)
 assert.match(run("card(pick('farmer'))"),/農/)
})

test('a late-submission warning is not a refusal, and exemptions stay per item',()=>{
 const {run}=load()
 const read=s=>JSON.parse(run('JSON.stringify(noticeFacts('+JSON.stringify(s)+'))'))
 const warning=read('請於115年12月30日前補正薪資證明及戶口名簿，逾期未補正者，不予受理。')
 assert.equal(warning.bad,false);assert.equal(warning.warned,true)
 assert.deepEqual(warning.needed,['薪資證明','戶口名簿']);assert.equal(warning.due,'115年12月30日')
 const exempt=read('請於文到7日內補送存摺封面影本，身分證免附。')
 assert.deepEqual(exempt.needed,['存摺封面']);assert.equal(exempt.due,'文到7日內')
 assert.equal(read('請於3月15日前補交，免附學生證').needed.length,0)
 for(const s of ['查台端逾期未補正，爰駁回申請。','台端逾期未補正，不予核准。','前經通知補正，逾期未補正，駁回申請。','因逾期未補正者，不予核發，業已結案。','所請不予核准。'])assert.equal(read(s).bad,true,s)
})
test('stale entries are not recommended but keep the phone number',async()=>{
 const {run,element}=load()
 run("Date.now=()=>Date.parse('2027-01-24T12:00:00+08:00')")
 assert.equal(run("toolset.search(['help']).length"),0)
 assert.match(run("card(pick('help'))"),/請先確認/)
 assert.match(run("card(pick('help'))"),/tel:1957/)
 assert.doesNotMatch(run("card(pick('work'))"),/加入我的申請/)
 await run("ask('我需要長照')")
 assert.match(element('screen').innerHTML,/還沒重新核對/)
 assert.match(element('screen').innerHTML,/href="tel:1966"/)
})
test('everyday wording finds help in the right place',async()=>{
 for(const [text,id] of [['家裡被火燒了','disaster'],['我想裝假牙','dentnat'],['我是外配','foreign'],['我住花蓮，生小孩有什麼補助','birth'],['我被詐騙了','fraud'],['想戒酒','alcohol'],['吃不下睡不著','calm']]){
  const {run}=load();await run('ask('+JSON.stringify(text)+')')
  assert.ok(run('topics').includes(id),text)
 }
 const {run}=load()
 assert.ok(!run("toolset.classify('我需要外籍看護')").includes('foreign'))
 await run("ask('我住新北板橋，生活費不夠')")
 assert.match(run('pick(topics[0]).name'),/板橋/)
 assert.equal(run("toolset.nearby(toolset.search(topics),topics).filter(r=>r.group.includes('社福中心')).length"),1)
})
test('the list shows a few results at a time',()=>{
 const {run,element}=load()
 run("location.hash='#find';render()")
 const count=()=>(element('matches').innerHTML.match(/<article class="resource-card"/g)||[]).length
 assert.equal(count(),12)
 run('showMore()');assert.equal(count(),24)
 run("pickGroup('榮民')");assert.ok(count()<=12)
})
test('every source is listed in plain words',()=>{
 const {run}=load()
 const html=run('monitor()')
 assert.doesNotMatch(html,/指紋|ValueError|HTTPError/)
 assert.equal((html.match(/<article>/g)||[]).length,run('new Set(resources.map(r=>r.url)).size'))
})
test('checklists come before the question about saving',()=>{
 const {run}=load()
 const html=run("savePanel=devicePanel;addPlans(['rent116','lownat','ltcpay']);track()")
 assert.ok(html.indexOf('準備文件')<html.indexOf('下次還要接著辦嗎'))
 for(const text of ['租賃契約影本','租約影本','照顧狀況筆記'])assert.ok(html.includes(text),text)
 assert.doesNotMatch(html,/還沒有逐項核對/)
})
test('feedback can go by email without any conversation',()=>{
 const {run}=load()
 const url=run("location.hash='#find';ctx=['private'];feedbackUrl('意見',true)")
 assert.ok(url.startsWith('mailto:eating1210kg@gmail.com?subject='))
 assert.match(decodeURIComponent(url),/查資源/)
 assert.doesNotMatch(decodeURIComponent(url),/private/)
})

// Public-build statistics: fixed names only, never user input or crisis calls.
function loadStats({code='demo',hostname='gracemkuo.github.io',nav={},counter={ok:false}}={}) {
  const sent=[], on={}, notes=[], fetched=[];
  const sandbox={
    fetch:async u=>{fetched.push(u);if(counter instanceof Error)throw counter;return counter},
    URL, URLSearchParams, page:'home', screen:{width:390},
    location:{hostname,host:hostname},
    navigator:{sendBeacon:u=>sent.push(new URL(u)),...nav},
    document:{
      referrer:'https://example.com/search?q=private',
      addEventListener:(type,fn)=>on[type]=fn,
      querySelector:()=>({insertAdjacentHTML:(_,html)=>notes.push(html)}),
    },
    addEventListener:(type,fn)=>on[type]=fn,
  };
  sandbox.window=sandbox;
  vm.createContext(sandbox);
  const source=fs.readFileSync(path.join(__dirname,'../public/stats.js'),'utf8');
  assert.match(source,/const statsCode='[a-z0-9-]*'/);
  vm.runInContext(source.replace(/const statsCode='[^']*'/,"const statsCode='"+code+"'"),sandbox);
  const click=selector=>on.click({target:{closest:s=>s===selector?{}:null}});
  return {sandbox,sent,on,notes,fetched,click};
}

test('statistics stay off without a site code, off the public host, or on a privacy signal',()=>{
  for(const o of [{code:''},{hostname:'localhost'},{nav:{doNotTrack:'1'}},{nav:{globalPrivacyControl:true}}]){
    const {sent,on,click,fetched}=loadStats(o);
    on.hashchange();click('a[href="tel:1957"]');
    assert.equal(sent.length,0);
    assert.equal(fetched.length,0);
  }
});

test('page views use known names once per visit and trim the referrer',()=>{
  const {sandbox,sent,on}=loadStats();
  assert.equal(sent.shift().searchParams.get('p'),'visit');
  assert.equal(sent[0].host,'demo.goatcounter.com');
  assert.equal(sent[0].searchParams.get('p'),'/home');
  assert.equal(sent[0].searchParams.get('r'),'https://example.com');
  on.hashchange();
  assert.equal(sent.length,1);
  for(const p of ['find','desk','我的證號']){sandbox.page=p;on.hashchange()}
  assert.deepEqual(sent.map(u=>u.searchParams.get('p')),['/home','/find']);
});

test('actions are counted but crisis and other calls never are',()=>{
  const {sent,on,click}=loadStats();
  sent.length=0;
  for(const n of ['1925','113','110','119','0212345678'])click('a[href="tel:'+n+'"]');
  on.change({target:{id:'answer',value:'private'}});
  on.change({target:{id:'album',files:[]}});
  assert.equal(sent.length,0);
  click('a[href="tel:1957"]');click('#screen a[target="_blank"]');click('button[onclick="openFeedback()"]');
  on.change({target:{id:'album',files:[{name:'private.jpg'}]}});
  assert.deepEqual(sent.map(u=>u.searchParams.get('p')),['call-1957','open-source','open-feedback','read-letter']);
  assert.ok(sent.every(u=>u.searchParams.get('e')==='true'));
  assert.doesNotMatch(sent.join(),/private/);
});

test('the footer shows visits only when a real number comes back',async()=>{
  const settle=()=>new Promise(r=>setImmediate(r));
  const good=loadStats({counter:{ok:true,json:async()=>({count:'1\u202f234'})}});
  await settle();
  assert.deepEqual(good.fetched,['https://demo.goatcounter.com/counter/visit.json']);
  assert.match(good.notes.join(),/累積來訪 1,234 人次/);
  good.sandbox.page='find';good.on.hashchange();
  assert.equal(good.sent.filter(u=>u.searchParams.get('p')==='visit').length,1);
  for(const counter of [{ok:false},new Error('offline'),{ok:true,json:async()=>({count:'0'})},{ok:true,json:async()=>({count:'<b>'})}]){
    const {notes}=loadStats({counter});
    await settle();
    assert.equal(notes.length,0);
  }
});
test('resource links handle downloads, inaccessible pages and certificate failures',()=>{
  const {run}=load();
  run("document.createElement=()=>({addEventListener(){},setAttribute(){},showModal(){this.open=true}});document.body={appendChild(el){window.popup=el}}");
  for(const r of run('resources')){
    const id=JSON.stringify(r.id);
    const html=run("sourceLink(pick("+id+"),'source',true)");
    if(!r.linkMode) assert.match(html,/href="https?:/);
    else if(r.linkMode==='pdf') assert.match(html,/PDF/);
    else if(r.linkMode==='rent') assert.match(html,/nlma.gov.tw/);
    else {
      assert.match(html,/showSource/);
      run("showSource("+id+")");
      assert.ok(run('popup.open'));
      assert.match(run('popup.innerHTML'),/tel:/);
      if(r.linkMode==='ssl') assert.doesNotMatch(run('popup.innerHTML'),/https:/);
    }
  }
});
