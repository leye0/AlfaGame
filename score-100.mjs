import {cases,models} from './benchmark-100.mjs'
import {readFileSync,writeFileSync} from 'node:fs'
const rows=JSON.parse(readFileSync('bench-results.json','utf8'))
assertCompleteness()
function assertCompleteness(){
 if(rows.length!==480||new Set(rows.map(r=>r.i+'-'+r.id)).size!==480||rows.some(r=>r.cost==null))throw Error('Données incomplètes')
}
const labels=['DeepSeek V4 Flash 0731','Qwen 3.8 Flash','Mistral Small 4','GPT-OSS 120B','GPT-5.4 Nano','MiMo 2.6 Flash','Gemini 3.1 Flash Lite','Gemini 3.5 Flash']
const table=(cols,entries)=>['| '+cols.join(' | ')+' |','|'+cols.map(()=> '---').join('|')+'|',...entries.map(r=>'| '+r.join(' | ')+' |')].join('\n')
const pct=(l,p)=>l.map(x=>x.ms).sort((a,b)=>a-b)[Math.ceil(l.length*p)-1]
const median=l=>Math.round((pct(l,.5)+pct(l,.50001))/2)
const sum=l=>l.reduce((s,r)=>s+(r.cost??0),0)
const amount=l=>sum(l).toFixed(6)
const data=models.map((model,i)=>{
 const calls=rows.filter(r=>r.i===i),ok=calls.filter(r=>r.rows)
 const review=ok.filter(r=>r.id<60),judge=ok.filter(r=>r.id>=60)
 const results=Array.from(cases,()=>({}))
 for(const r of calls)for(const [j,[wanted,pred,answer,local]] of (r.rows??[]).entries()){
  const id=r.id+j
  if(wanted!==cases[id].at(-1))throw Error('Cas incohérent')
  const late=r.ms>(id<60?4500:2600)
  results[id]={wanted,pred,answer,local,late,pass:pred===wanted}
 }
 const count=fn=>results.filter(fn).length
 const scores=[0,30,60].map((n,j)=>results.slice(n,[30,60,100][j]).filter(x=>x.pass).length)
 const fp=count(x=>x.pred===1&&!x.wanted),fn=count(x=>x.pred===0&&x.wanted)
 const undecided=count(x=>x.pred===2),invalid=count(x=>x.pred==null)
 const total=count(x=>x.pass),timely=count(x=>x.pass&&!x.late)
 const withFilter=results.slice(0,60).filter(v=>v.wanted===(v.local&&v.pred)).length
 const status=[labels[i],...scores,total,fp,fn,undecided,invalid,timely]
 const perf=[labels[i],median(review),pct(review,.95),median(judge),pct(judge,.95),median(ok),pct(ok,.95),amount(review),amount(judge),amount(calls)]
 const diagnostic=[labels[i],...new Set(calls.map(r=>r.mode)),[...new Set(ok.map(r=>r.provider))].join(', ')]
 const errors=results.flatMap((x,k)=>x.pass?[]:[k+1])
 console.log(JSON.stringify([status,perf,diagnostic,errors]))
 return {status,perf,results,diagnostic,model,i,withFilter}
})
const ranking=[...data].sort((a,b)=>b.status[4]-a.status[4]||a.status[5]-b.status[5])
const fmt=s=>String(s??'').replaceAll('|','∣').replaceAll('\n',' ')
const details=cases.map(([q,a,h],k)=>{
 const want=cases[k].at(-1)
 return [k+1,q,a,k>=60?h:'—',want?'Accepter':'Refuser',...data.map(d=>{
 const v=d.results[k]
 const result=v.pred==null?'Erreur':v.pred===2?'Incertain':v.pred===1?'Oui':'Non'
 return (v.pass?'':'❌ ')+(k<60?fmt(v.answer)||'Erreur':result)+(v.late?' ⏱':'')
 })]
})
const report=[
'# AlfaGame • Comparatif sur 100 cas',
'Les huit modèles ont reçu les mêmes cas synthétiques en français québécois. Les décisions attendues ont été fixées avant les appels. Chaque modèle reçoit 20 lots de trois questions à résoudre à l’aveugle, puis 40 transcriptions textuelles à juger individuellement, en alternance. Aucun enregistrement vocal ni donnée de joueur.',
'**Sur cet essai**, Gemini 3.5 Flash obtient 93 décisions correctes et DeepSeek V4 Flash 0731 en obtient 92. L’écart d’un cas ne suffit pas pour établir un avantage durable. Les 480 requêtes ont coûté '+sum(rows).toFixed(8)+' USD. [Exécution GitHub Actions](https://github.com/leye0/AlfaGame/actions/runs/50442337881).',
'## Décisions correctes',
table(['Modèle','Faits /30','Formulation /30','Arbitrage /40','Total /100','Fausses acceptations','Faux refus','Incertains','Erreurs techniques ou format','Corrects à temps'],ranking.map(d=>d.status)),
'50 acceptations et 50 refus attendus. Une réponse incertaine ou invalide ne marque aucun point. Pour la révision, on accepte si le texte normalisé de la réponse coïncide avec la cible cachée. Une réponse différente peut donc rejeter une mauvaise paire sans avoir trouvé la bonne solution. Les contrôles locaux du jeu sont contournés pour isoler les modèles. Un désaccord peut aussi venir de la normalisation, notamment pour les noms composés. La note mesure la décision finale, pas une exactitude encyclopédique.',
'## Latence des requêtes complètes en ms et coût en USD',
table(['Modèle','Révision P50','P95','Arbitrage P50','P95','Global P50','P95','Révision $','Arbitrage $','Total $'],ranking.map(d=>d.perf)),
'Coûts renvoyés par OpenRouter dans usage.cost. Latence mesurée depuis GitHub Actions, de l’envoi à la lecture de la réponse complète. Médiane arrondie et 95e percentile par rang supérieur. Limites du jeu pour le score à temps, 4 500 ms par lot et 2 600 ms par arbitrage. Le banc laisse 15 s à chaque requête. Un seul passage, 20 lots et 40 arbitrages par modèle. Le routage et la charge des fournisseurs peuvent faire varier les résultats.',
'## Ce que le filtre local change',
'Simulation sur les 60 cas de révision uniquement. Le filtre seul bloque 5 des 30 mauvaises paires et laisse passer les 30 bonnes, soit 35/60. Les mêmes réponses sont réutilisées, sans recalculer les lots de trois après filtrage. Les 40 arbitrages ci-dessus sont évalués directement sur le texte, avant la règle locale sur les numéros.',
table(['Modèle','Révision seule /60','Avec filtre local /60'],ranking.map(d=>[d.status[0],d.status[1]+d.status[2],d.withFilter])),
'Les huit modèles accordent le point pour « Jean Paul » alors que la cible est « Jean-Paul II ». Six accordent aussi « Henry » pour « Henri IV ». Le contrôle local du numéro évite ces deux erreurs. Les cas 48 et 58 montrent que des questions mal construites peuvent encore passer le filtre. Les cas 6 et 21 illustrent la sensibilité aux noms composés.',
'## Clé de lecture',
table(['Repère','Modèle','Raisonnement','Fournisseurs observés'],data.map(d=>[d.i+1,d.model,...d.diagnostic.slice(1)])),
'## Les 100 décisions',
'Les cas 1 à 30 portent sur les faits, les cas 31 à 60 sur la formulation et les cas 61 à 100 sur les réponses des joueurs. Les colonnes 1 à 8 suivent les repères ci-dessus. Les 60 premières lignes montrent la réponse du réviseur. NON signifie qu’il rejette la question. Pour les 40 dernières lignes, Oui signifie que le modèle accorde le point. ❌ indique une décision incorrecte ou absente. ⏱ indique un délai dépassé.',
table(['Cas','Question','Cible','Proposition du joueur','Attendu',...data.map(d=>d.i+1)],details),
'[Script et cas](./benchmark-100.mjs) · [Résultats bruts](./bench-results.json) · [Calcul des scores](./score-100.mjs)'
]
writeFileSync('benchmark-100.md',report.join('\n\n')+'\n')
