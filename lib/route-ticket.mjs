import {respond} from './triage.mjs'
import {decisionRequest} from './decision-preview.mjs'

const divisions={safety:'Product safety',finance:'Finance',conduct:'Compliance',service:'Field service',privacy:'Privacy & warranty',legal:'Legal'}
const owners={safety:'hazard',privacy:'privacy',manager:'complaint',refunds:'refund',service:'service',scheduling:'booking',accounts:'invoice',business:'partnership'}
const probability=n=>Number.isFinite(n)&&n>=0&&n<=1

export async function routeTicket(body,count,key,send=(url,options)=>globalThis.fetch(url,options)){
 const start=Date.now()
 const base=respond(body,count)
 const choose=intent=>respond({...body,intent},count)
 const flags=new Set()
 const words=body.context||''
 if(/consumer forum|legal/.test(words))flags.add('Legal')
 if(/cash|bribe|misconduct/.test(words))flags.add('Compliance')
 if(/extra.*cash|refund|overcharged/.test(words)&&body.intent!=='refund')flags.add('Finance')
 const routing={engine:'Rules',confidence:null,ms:0,tokens:0,costUSD:0,prediction:null}
 function finish(ticket,reason){
  flags.delete(ticket.owner)
  if(ticket.owner==='Refunds'||ticket.owner==='Accounts payable')flags.delete('Finance')
  return {...ticket,routing:{...routing,reason,teams:[...flags],ms:Date.now()-start}}
 }
 if(!words||!key)return finish(base,words?'Model unavailable or demo limit reached':'No filtered context')
 try{
  const request=decisionRequest(words)
  const response=await send('https://generativelanguage.googleapis.com/v1beta/decisions',{
   method:'POST',headers:{'Content-Type':'application/json','x-goog-api-key':key},
   body:JSON.stringify(request),signal:AbortSignal.timeout(4000),redirect:'manual'
  })
  if(!response.ok)return finish(base,'Rules fallback · HTTP '+response.status)
  if(!response.headers.get('content-type')?.includes('json'))return finish(base,'Unexpected provider format')
  const {answers,usage}=await response.json()
  if(!answers?.owner)return finish(base,'Missing prediction')
  const {choice,confidence}=answers.owner
  if(!Object.hasOwn(request.questions.owner.criteria,choice)||!probability(confidence)||
    Object.keys(divisions).some(k=>!probability(answers[k]?.noul)))return finish(base,'Incomplete model result')
  const tokens=Number.isSafeInteger(usage?.total_input_tokens)?usage.total_input_tokens:0
  Object.assign(routing,{engine:'Gemini Decision 2 + rules',prediction:choice,confidence,tokens,costUSD:tokens*0.10/1e6})
  for(const [key,team] of Object.entries(divisions))if(answers[key].noul>=0.75)flags.add(team)
  if(base.level==='L3'||answers.safety.noul>=0.5||choice==='safety'){
   if(base.level==='L2')flags.add(base.owner)
   return finish(choose('hazard'),'Safety priority')
  }
  if(base.level==='L2')return finish(base,'Specialist review required')
  if(answers.privacy.noul>=0.75)return finish(choose('privacy'),'Sensitive documents')
  if(answers.conduct.noul>=0.75)return finish(choose('conduct'),'Conduct review')
  if(confidence<0.7||choice==='other'){
   if(base.level!=='L0')return finish(base,'Uncertain classification · human review')
   const review=choose('other')
   if(['scheduling','information','service'].includes(choice)&&body.intent==='installation'){
    review.message='Installation guidance · review requested'
    review.reply=base.reply+' I’ve also flagged this request for review in the demo queue.'
   }
   return finish(review,'Uncertain classification · human review')
  }
  if(choice==='information'&&base.level==='L0'&&!flags.size)return finish(base,'Matched guidance')
  if(choice==='service'&&['service','service_hi'].includes(body.intent))return finish(base,'Verify current record')
  if(choice==='scheduling'&&body.intent==='installation'&&!flags.has('Compliance')&&!flags.has('Finance'))
   return finish(base,'Installation guidance only')
  if(choice==='scheduling'&&/cancel|reschedule|change/.test(words))return finish(choose('change'),'Booking review')
  if((body.intent==='other'||base.level==='L0'||['manager','refunds','privacy'].includes(choice))&&owners[choice])
   return finish(choose(owners[choice]),'Model routing · human review')
  return finish(base.level==='L0'?choose('other'):base,'Service desk review')
 }catch(error){
  const reason=error?.name==='TimeoutError'?'Decision timed out':
   /illegal invocation/i.test(error?.message)?'Worker binding error':
   /not allowed|blocked|egress/i.test(error?.message)?'Provider access restricted':
   error?.name==='SyntaxError'?'Invalid provider JSON':
   error?.name==='TypeError'?'Provider connection failed':'Model unavailable'
  return finish(base,reason)
 }
}
