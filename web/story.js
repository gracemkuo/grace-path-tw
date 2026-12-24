// Each articulated part shares the original illustration's 1536 × 1024 coordinates.
function companions(){
  const parts=[
    // The rotating layer extends under the stationary coat at both ends of the swing.
    ['tail','M747 480L810 444H959V722L788 706Q749 580 747 480Z',785,570,
     'M785 440H960V725L798 705Q820 600 785 506Z'],
    ['wing','M1000 162Q1060 92 1074 88L1115 0H1220V214H1090L1015 195Z',1012,173],
    ['leftBloom','M82 757H215L175 890H128Z',161,878],
    ['rightBloom','M845 772H956L926 896H847L818 840Z',890,886],
    ['farBloom','M1375 777H1468V897H1366L1345 842Z',1373,889]
  ]
  const art='<image href="companions.png" width="1536" height="1024"/>'
  const layers=parts.map(([id,d,x,y])=>'<clipPath id="'+id+'"><path d="'+d+'"/></clipPath><g class="joint '+id+'" style="transform-origin:'+x+'px '+y+'px"><g clip-path="url(#'+id+')">'+art+'</g></g>').join('')
  return '<div class="friends"><svg viewBox="0 0 1536 1024" role="img" aria-label="小路和小羊、白鴿在花草間陪著你">'+
   '<clipPath id="still"><path clip-rule="evenodd" d="M0 0H1536V1024H0Z '+parts.map(p=>p[4]||p[1]).join(' ')+'"/></clipPath>'+
   layers+'<g clip-path="url(#still)">'+art+'</g>'+
   '<g class="blink" fill="#df8b36"><ellipse cx="300" cy="280" rx="24" ry="21"/><ellipse cx="388" cy="294" rx="15" ry="18"/><path d="M278 278q21 22 42 4M375 292q10 18 24 5" stroke="#472515" stroke-width="6" stroke-linecap="round" fill="none"/></g></svg></div>'
}
function chatPortrait(role){
  const dog=role==='reply'
  const crop=dog?'65 92 472 472':'959 275 416 416'
  return '<span class="speaker"><svg aria-hidden="true" class="portrait" viewBox="'+crop+'"><image href="companions.png" width="1536" height="1024"/></svg>'+(dog?'小路':'你')+'</span>'
}
function trail(){
  return '<svg class="trail" aria-hidden="true" viewBox="0 0 1100 76"><path d="M4 43Q150 -5 340 43T730 39T1090 35" fill="none" stroke="#cb8f59" stroke-width="3" stroke-linecap="round" stroke-dasharray="3 14"/></svg>'
}
function icon(i){
  const shapes=['M3 14L16 3l13 11M7 12v16h18V12M13 28V18h6v10','M4 10V8l20-4v6M4 10h24v17H4zM28 15h-9v7h9M22 18h1','M12 3h8v9h9v8h-9v9h-8v-9H3v-8h9z','M16 28S2 19 3 10Q6 0 16 8Q26 0 29 10Q30 19 16 28Z','M6 28V9a6 6 0 0 1 12 0M21 28V17m-5 5 5-5 6 5','M4 10h24v17H4zM11 10V5h10v5M4 17h24M15 17v3h2v-3','M3 7h26v19H3zM3 7l13 11L29 7','M4 5h24v17H15l-8 6v-6H4zM10 13h1m5 0h1m5 0h1','M3 15h26a13 12 0 0 1-26 0ZM11 10q-3-3 0-6M17 10q-3-3 0-6','M3 7v20M3 22h26v5M29 22v-5q0-4-5-4H13v9M8 17a2 2 0 1 0 0-4a2 2 0 1 0 0 4','M11 4v13h10l4 9h3M11 10h8M9 14a8 8 0 1 0 11 10','M16 29V16M16 16q-9-2-8-11q4 0 8 5q4-5 8-5q1 9-8 11M16 25q-6 0-7-5M16 25q6 0 7-5']
  return '<svg class="topic" viewBox="0 0 32 32" aria-hidden="true"><path d="'+shapes[i]+'"/></svg>'
}
function thinking(){
  const paw='<svg viewBox="0 0 28 25" width="19" aria-hidden="true"><ellipse cx="14" cy="17" rx="8" ry="6"/><circle cx="4" cy="11" r="3"/><circle cx="10" cy="5" r="3"/><circle cx="18" cy="5" r="3"/><circle cx="24" cy="11" r="3"/></svg>'
  return '小路正在查福利資料<span class="paws">'+paw.repeat(3)+'</span>'
}
function journey(stage){
  // A pause or rejection is never displayed as an approval.
  const index=[0,1,2,3,4,4,0][stage]
  const labels=['準備','送件','補件','審查','結果']
  const length=[0,24,50,76,100][index]
  const path='M20 50 Q70 0 120 50 T220 50 T320 50 T420 50'
  return '<div class="journey"><svg aria-hidden="true" viewBox="0 0 440 100"><path d="'+path+'" stroke="#ead6bc"/><path class="walk" pathLength="100" stroke-dasharray="'+length+' 100" d="'+path+'" stroke="var(--rust)"/>'+
   labels.map((_,i)=>'<circle cx="'+(20+i*100)+'" cy="50" r="'+(i===index?14:8)+'" fill="'+(i<=index?'var(--rust)':'#ead6bc')+'"/>').join('')+
   '</svg><div>'+labels.map((s,i)=>'<span '+(i===index?'aria-current="step"':'')+'>'+(i===index?stages[stage]:s)+'</span>').join('')+'</div></div>'
}
function celebrate(i){
  const box=document.querySelectorAll('.docs article input[type=checkbox]')[i]
  if(!box)return
  box.closest('label').insertAdjacentHTML('beforeend','<span class="bloom" aria-hidden="true">✓ ❀</span>')
  box.focus({preventScroll:true})
}
