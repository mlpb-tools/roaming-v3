export function assess(course,page,answers) {
 const keys=page.questions,spec=page.roaming
 if(!Array.isArray(answers)||answers.length!==keys.length||keys.some((key,i)=>!course.questions[key].responses.some(r=>r.value===answers[i])))return null
 const hits=keys.map((key,i)=>course.questions[key].correctResponse.includes(answers[i]))
 if(spec.kind==='practice')return {hits}
 const score=hits.filter(Boolean).length
 const pairs=spec.pairs.map(g=>({...g,score:g.items.filter(id=>hits[keys.indexOf(id)]).length}))
 const missed=spec.required.filter(id=>!hits[keys.indexOf(id)])
 return {score,hits,pairs,missed,pass:score>=spec.min&&pairs.every(g=>g.score>0)&&!missed.length}
}
export function upgrade(r){
 if(!r||r.epocId!=='ROAMING-2026-REFONTE'||r.roSeries==='decisions-1')return r
 const set=r.statements||{},old=r.assessments||[]
 if(old.length||r.badges?.length||r.choices?.length){
 r.roLegacy={assessments:old,badges:r.badges,certificateShown:r.certificateShown,choices:r.choices,flags:r.flags,questions:set.questions,contents:set.contents,progress:r.progress}
 r.progress=0
 }
 r.assessments=[];r.choices=[];r.flags=[];r.certificateShown=false;r.badges=[]
 set.questions={};set.contents=Object.fromEntries(Object.entries(set.contents||{}).filter(([id])=>!old.some(a=>a.id===id)))
 r.statements={global:{},chapters:{},pages:{},...set};r.roSeries='decisions-1';r.roWork={};return r
}
export function commit(course,page,reading,answers){
 const result=assess(course,page,answers)
 if(!result)return false
 const id=page.id,work=reading.roWork[id]||(reading.roWork[id]={})
 const train=page.roaming.kind==='practice',prior=work.kept&&assess(course,page,work.kept)
 work.last=answers.slice();delete work.draft;work.runs=(work.runs||0)+1
 if(train||!prior||(!prior.pass&&result.pass)||(prior.pass===result.pass&&result.score>=prior.score))work.kept=answers.slice()
 const best=assess(course,page,work.kept)
 const entry={id,score:best.score||0,responses:work.kept.map(x=>[x])}
 const pos=reading.assessments.findIndex(e=>e.id===id)
 if(pos===-1)reading.assessments.push(entry);else reading.assessments.splice(pos,1,entry)
 const ss=reading.statements
 page.questions.forEach((key,i)=>{ss.questions[key]={attempted:true,passed:best.hits[i],scored:train?0:Number(best.hits[i])}})
 ss.contents[id]={...ss.contents[id],completed:true,scored:best.score||0}
 if(!train)ss.contents[id].passed=best.pass
 return true
}
const esc=text=>String(text).replace(/[&<>"']/g,s=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[s]))
export const route=(d,id)=>'#/epoc/play/'+d.id+'/'+Object.keys(d.chapters).find(ch=>d.chapters[ch].contents.includes(id))+'/content/'+id
export function activity(el,course,page,reading,store,assets,go){
 if(!el)return
 if(el.roPage===page.id){if(el.roRefresh)el.roRefresh();return}
 el.roPage=page.id
 const spec=page.roaming,train=spec.kind==='practice',final=spec.kind==='final'
 const mo=course.roaming.modules[spec.module-1],items=page.questions.map(x=>course.questions[x]),len=items.length
 const work=reading.roWork[page.id]||(reading.roWork[page.id]={})
 let at=work.draft?.at||0,choices=work.draft?.choices?.slice()||Array(len).fill(null)
 let mode=work.draft?'choose':work.last?'review':train?'choose':'intro'
 let writing=Promise.resolve()
 const save=()=>{writing=writing.then(()=>store.saveReadings()).catch(()=>{el.querySelector('.rp-warning').hidden=false})}
 const link=(target,text)=>'<a data-route="'+target+'" href="'+route(course,target)+'">'+esc(text)+'</a>'
 const main=(id,title,disabled=false)=>'<button type="button" class="rp-main" data-do="'+id+'" '+(disabled?'disabled':'')+'>'+esc(title)+'<span aria-hidden="true">→</span></button>'
 const minor=(id,text)=>'<button type="button" class="rp-link" data-do="'+id+'">'+esc(text)+'</button>'
 const ref=q=>link(q.roaming.refId,'Repère '+q.roaming.ref+' · '+course.contents[q.roaming.refId].title)
 const pin=q=>'<div class="rp-case"><img src="'+esc(assets+q.roaming.person.image)+'" alt=""><div><b>'+esc(q.roaming.person.name)+'</b><p>'+esc(q.roaming.context)+'</p></div></div>'
 const get=(q,a)=>q.responses.find(x=>x.value===a)
 function header(){
 const label=train?'Mise en situation':final?'Cas transversal':'Évaluation'
 const progress=train?spec.n+' / 3':mode==='choose'?'Décision '+(at+1)+' / '+len:mode==='review'?'Bilan':len+' décisions'
 return '<header><span><img src="'+esc(assets+'assets/rv65_picto_'+(final?'reperer':mo.slug)+'.svg')+'" alt="">'+(final?'ROAMING':'Module '+mo.id+' · '+mo.name)+'</span><b>'+label+'</b><small>'+progress+'</small></header>'
 }
 function intro(){
 return '<h2>Évaluer mes acquis</h2><p>'+esc(mo.goal)+'</p><div class="rp-sheet"><h3>'+(final?'Les quatre étapes du cas':'Compétences évaluées')+'</h3><ol>'+spec.pairs.map(g=>'<li>'+esc(g.title)+'</li>').join('')+'</ol></div><h3>Pour valider</h3><p>Réussissez au moins <b>'+spec.min+' décisions sur '+len+'</b>, avec une réussite au minimum par '+(final?'module':'compétence')+'. '+(spec.required.length?'La décision de sécurité doit être réussie.':'')+'</p><p class="rp-hint">Vous pouvez modifier vos choix avant de terminer. Le bilan et les explications s’affichent à la fin. Vous pourrez réessayer sans pénalité.</p>'+main('start','Commencer l’évaluation')
 }
 function choose(){
 const q=items[at],meta=q.roaming
 return (train?'<h2>'+esc(meta.gesture)+'</h2><p class="rp-focus">'+esc(spec.gesture)+'</p>':'<div class="rp-meter" aria-hidden="true">'+items.map((_,i)=>'<i class="'+(i===at?'here':choices[i]?'done':'')+'"></i>').join('')+'</div><h2>'+esc(meta.gesture)+'</h2>')+
 pin(q)+'<fieldset><legend>'+(train?'<small>Votre mission</small>':'')+esc(q.label)+'</legend>'+
 q.responses.map(v=>'<label><input type="radio" name="rp-'+page.id+'" value="'+v.value+'" '+(choices[at]===v.value?'checked':'')+'><span><strong aria-hidden="true">'+v.value+'</strong>'+esc(v.label)+'</span></label>').join('')+'</fieldset><div class="rp-nav">'+
 (at>0?minor('prev','← Précédent'):'')+main('submit',train?'Analyser ma décision':at===len-1?'Terminer l’évaluation':'Décision suivante',!choices[at])+'</div>'+
 (train?'<p class="rp-hint">Entraînement sans note</p>':'<p class="rp-hint">Choix enregistrés sur cet appareil · Analyse en fin d’évaluation</p>')
 }
 function analysis(q,answer,hit){
 const p=q.roaming
 return '<p class="rp-chosen"><b>Votre décision</b>'+esc(get(q,answer).label)+'</p><h3>Pourquoi ?</h3><p>'+esc(get(q,answer).feedback)+'</p>'+
 (!hit?'<div class="rp-note"><b>Démarche attendue</b><p>'+esc(get(q,q.correctResponse[0]).label)+'</p>'+(train?'':'<p>'+esc(p.why)+'</p>')+'</div>':'')+
 (train?'<p>'+esc(p.why)+'</p>':'')+'<h3>Le geste professionnel à retenir</h3><p>'+esc(p.key)+'</p><div class="rp-ref">'+ref(q)+'</div>'
 }
 function review(){
 const r=assess(course,page,work.last),kept=assess(course,page,work.kept)
 if(train){
 const q=items[0],hit=r.hits[0]
 return '<h2>Analyse de votre décision</h2><p class="rp-status">'+(hit?'✓ Démarche adaptée':q.roaming.id==='MS08'?'! Point de vigilance':'↺ Démarche à ajuster')+'</p>'+analysis(q,work.last[0],hit)+main('next','Poursuivre')+minor('restart','Refaire la mise en situation')
 }
 const again=kept.pass&&!r.pass,reasons=[]
 if(r.score<spec.min)reasons.push('Il faut au moins '+spec.min+' décisions justes sur '+len+'.')
 for(const g of r.pairs)if(!g.score)reasons.push('Aucune réussite pour « '+esc(g.title)+' ».')
 if(r.missed.length)reasons.push('La décision relative à la sécurité doit être reprise, quel que soit le total.')
 const msg=r.pass?'Le seuil est atteint et chaque '+(final?'module':'compétence')+' compte au moins une réussite.'+(spec.required.length?' La décision de sécurité est réussie.':''):reasons.join(' ')
 const missing=items.filter((_,i)=>!r.hits[i]).sort((a,b)=>Number(b.roaming.critical)-Number(a.roaming.critical))
 const back=missing.map(q=>'<li><b>'+esc(q.roaming.gesture)+'</b><p>'+esc(q.roaming.key)+'</p>'+ref(q)+link(q.roaming.trainingId,'Reprendre l’entraînement · '+course.contents[q.roaming.trainingId].title.slice(7))+'</li>').join('')
 const complete=course.roaming.modules.every(m=>reading.badges.includes(m.badge))
 return '<h2>'+(r.pass?(final?'Cas transversal validé':'Module validé'):'Acquis à consolider')+'</h2>'+
 '<div class="rp-score"><strong>'+r.score+'<small> / '+len+'</small></strong><div><b>Décisions justes · Essai '+work.runs+'</b><p>'+msg+'</p></div></div>'+
 (again||kept.score!==r.score?'<p class="rp-hint">'+(kept.pass?'Validation conservée. ':'')+'Score retenu pour le parcours : '+kept.score+'/'+len+'.</p>':'')+
 (complete?'<p class="rp-status">✓ Parcours terminé · 5 badges obtenus</p><a href="#/epoc/score/'+course.id+'">Accéder à mon attestation de suivi →</a>':final?'<p class="rp-hint">L’attestation de suivi nécessite les cinq badges.</p>':'')+
 '<h3>Bilan par '+(final?'module':'compétence')+'</h3><ul class="rp-pairs">'+r.pairs.map(g=>'<li><span><b>'+esc(g.title)+'</b><small>'+['À retravailler','À consolider','Acquis mobilisés dans l’évaluation'][g.score]+'</small></span><strong>'+g.score+'/2</strong></li>').join('')+'</ul>'+
 '<p class="rp-hint">Ce bilan porte sur les décisions prises ici. Il ne certifie pas la maîtrise du métier sur le terrain.</p>'+
 '<h3>Analyse des décisions</h3>'+items.map((q,i)=>'<details><summary><span aria-hidden="true">'+(r.hits[i]?'✓':'↺')+'</span><span>'+ (i+1)+' · '+esc(q.roaming.gesture)+'<small>'+(r.hits[i]?'Démarche adaptée':'À reprendre')+(q.roaming.critical?' · Sécurité':'')+'</small></span></summary><section><p>'+esc(q.roaming.context)+'</p><p><b>'+esc(q.label)+'</b></p>'+analysis(q,work.last[i],r.hits[i])+'</section></details>').join('')+
 (back?'<h3>À revoir en priorité</h3><ol class="rp-redo">'+back+'</ol>':'')+
 (mo.transfer?'<aside><b>Dans votre pratique · Non noté</b><p>'+esc(mo.transfer)+'</p><a href="Mon_portfolio_ROAMING.html" target="_blank" rel="noopener">Ouvrir mon portfolio ↗</a></aside>':'')+
 (r.pass?main('next','Poursuivre mon parcours'):main('review','Revoir les repères métiers'))+
 minor('restart','Recommencer l’évaluation')+
 (!r.pass&&kept.pass?minor('next','Poursuivre mon parcours'):'')+
 (final?'<div class="rp-ref"><a href="mes-resultats.html" target="_blank" rel="noopener">Consulter mes résultats ↗</a></div>':'')
 }
 function show(focus=true){
 el.innerHTML='<article class="rp-inner rp-'+mo.slug+'">'+header()+(mode==='choose'?choose():mode==='intro'?intro():review())+'<p class="rp-warning" role="alert" hidden>Enregistrement local indisponible. Gardez cette page ouverte.</p></article>'
 el.scrollTop=0
 if(focus){const h=el.querySelector('h2');h.tabIndex=-1;h.focus({preventScroll:true})}
 }
 function draft(){work.draft={at,choices:choices.slice()};save()}
 el.onchange=e=>{
 if(mode!=='choose'||e.target.type!=='radio')return
 choices[at]=e.target.value;el.querySelector('[data-do="submit"]').disabled=false;draft()
 }
 el.onclick=e=>{
 e.stopPropagation()
 const l=e.target.closest('a[data-route]')
 if(l&&!e.ctrlKey&&!e.metaKey){e.preventDefault();go(l.dataset.route,true);return}
 const btn=e.target.closest('button[data-do]')
 if(!btn||btn.disabled)return
 switch(btn.dataset.do){
 case 'start': case 'restart':at=0;choices=Array(len).fill(null);mode='choose';draft();break
 case 'prev':at=Math.max(0,at-1);draft();break
 case 'submit':
 if(!choices[at])return
 if(at<len-1){at++;draft();break}
 if(!commit(course,page,reading,choices)){at=choices.findIndex(x=>!x);if(at<0)at=0;break}
 store.checkBadges(reading);save();mode='review';break
 case 'review':go(el.querySelector('.rp-redo a').dataset.route,true);return
 case 'next':go(spec.next,false);return
 }
 show()
 }
 let previousBadges=reading.badges.length
 el.roRefresh=()=>{if(previousBadges!==reading.badges.length){previousBadges=reading.badges.length;if(mode==='review'&&!train)show(false)}}
 show(false)
}
