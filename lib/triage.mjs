import visits from './fixtures.json' with {type:'json'}
export function reference(input){
 const ids=input.toUpperCase().match(/\bSR[ -]*\d+\b/g)||[]
 if(ids.length!==1)return null
 return visits.find(v=>v.ticket===ids[0].replace(/^SR[ -]*/,'SR-'))||null
}
// Classify locally. Every output is a fixed code, never a substring of the input.
function classify(t){
 if(/burn|smok|spark|shock|fire\b|flame|melt|gas.*(leak|smell|odor|odour)|(smell|leak|odor|odour).*gas|current lag|aag lag|chingaari|jhatka|electric current|overheat|explod|explosion|jalne|dhua/.test(t)) return 'hazard'
 if(/aadha*r|aadhar|adhar|passport|(?<![+\d])\d{4}[ -]?\d{4}[ -]?\d{4}(?!\d)|identity document|\botp\b|credit card/.test(t)) return 'privacy'
 if(/rude|cash|bribe|harass|misconduct|behaviou?r|extra charge/.test(t)) return 'conduct'
 if(/forum|legal|third|again.*leak|leak.*again|twice|complaint|manager|supervisor/.test(t)) return 'complaint'
 if(/payment reminder|invoice.*overdue|spares.*payment/.test(t))return 'invoice'
 if(/partnership|show you how|sales pitch/.test(t))return 'partnership'
 if(/refund|money back|\bkh-\d|charged twice/.test(t))return 'refund'
 if(/cancel|reschedul|change my|postpone/.test(t))return 'change'
 if(/human|real person|speak to|talk to|call me|live agent/.test(t))return 'person'
 if(/where.*(find|number)|find.*(reference|number)/.test(t))return 'find'
 if(/\bsr[ -]*\d|status|technician|visit|when.*service/.test(t))return /kab|batao|aayega/.test(t)?'service_hi':'service'
 if(/install/.test(t)&&/how|what|steps/.test(t))return 'installation'
 if(/install|book/.test(t))return 'booking'
 if(/warranty/.test(t)&&/document|what.*need/.test(t))return 'warranty'
 return 'other'
}

export function encodeTicket(input){
 const intent=classify(input.toLowerCase().replace(/\s+/g,' '))
 const sample=intent==='service'||intent==='service_hi'?visits.indexOf(reference(input)):-1
 return {intent,sample:sample<0?null:sample}
}

const intents=new Set(['hazard', 'privacy', 'conduct', 'complaint', 'invoice', 'partnership', 'refund', 'change', 'person', 'find', 'installation', 'booking', 'warranty', 'service', 'service_hi', 'other'])
export function validTicket(body){
 return body!==null && typeof body==='object' && Object.keys(body).length===2 &&
   intents.has(body.intent) && (body.sample===null ||
    (['service','service_hi'].includes(body.intent) && Number.isInteger(body.sample) &&
     body.sample>=0 && body.sample<visits.length))
}

export function respond({intent,sample},count=0){
 const v=sample===null?null:visits[sample]
 const result=(level,owner,message,reply)=>({level,owner,message,reply,status:level==='L0'?'Resolved':'Open'})
 const desk=(message,reply)=>result('L1','Service desk',message,reply)
 const human=(owner,message,reply)=>result('L2',owner,message,reply)
 const auto=(message,reply)=>result('L0','Support assistant',message,reply)
 if(count>=2 && (intent==='service'||intent==='service_hi'))intent='complaint'
 switch(intent){
  case 'service':
  case 'service_hi': {
 if(!v)return desk('Verify service reference','Could you check the reference on your booking and send one complete number, like SR-40112? I can’t confirm a visit from the details provided.')
 const hi=intent==='service_hi'
 const history=v.status==='scheduled'?'The 11 Dec 2026 snapshot listed '+v.visit_date+' at '+v.slot+' IST.':v.status==='unassigned'?'No technician was assigned on 11 Dec 2026.':v.status==='awaiting_part'?'The 11 Dec 2026 record showed a part was pending.':'The 11 Dec 2026 record showed the case as '+v.status.replaceAll('_',' ')+'.'
 return result('L1','Field service',count?'Visit follow-up':'Check latest service status',hi?'Maaf kijiye, 11 December 2026 ka record purana hai. Field service team ko latest status confirm karna hoga.':(count?'I’m sorry you’re still waiting. ':'')+history+' Field service needs to check the latest record before I can confirm the current status.')
 }
  case 'hazard': return result('L3','Product safety','Possible appliance hazard','Please stop using the appliance. If there’s smoke, fire, a suspected gas leak or immediate danger, move to safety and call local emergency services now. Please have a qualified technician inspect it before using it again. This demo cannot dispatch help.')
  case 'privacy': return human('Privacy & warranty','Sensitive information','Thanks for reaching out. Please don’t send ID numbers or documents here. A specialist needs to verify which documents are required through a secure channel.')
  case 'conduct': return human('Service manager','Technician conduct','I’m sorry about your experience. A manager needs to review the visit and any disputed charges. Please keep any receipt for that review.')
  case 'complaint': return human('Service manager','Repeat contact or complaint','I’m sorry you’ve had to follow up. This needs a manager to review the history and confirm the next step.')
  case 'invoice': return human('Accounts payable','Supplier invoice','Thank you for the reminder. Supplier payments need review by accounts payable.')
  case 'partnership': return human('Business enquiries','Sales outreach','Thanks for your interest. Business proposals go to the partnerships team.')
  case 'refund': return human('Refunds','Refund review','I’m sorry for the wait. The refunds team needs to check the return and payment records before confirming a date. Please keep your order reference handy.')
  case 'change': return human('Scheduling','Booking change','A scheduling specialist needs to verify the booking with you first. No changes have been made.')
  case 'person': return desk('Personal assistance','Of course. I’ve marked this for a person to review in the demo queue.')
  case 'find': return auto('Find a reference','Check your service confirmation for a reference starting with SR followed by five digits. You can enter it here to request a status check.')
  case 'installation': return auto('Installation guidance','To start an installation request, send the appliance type, model and preferred day here. For example, “Book installation for a 15 L geyser on Friday.” Scheduling will need to confirm availability.')
  case 'booking': return human('Scheduling','New booking','Thanks for the request. A scheduling specialist needs to check availability before a visit is booked.')
  case 'warranty': return auto('Warranty checklist','Have your purchase invoice, model number and a short description of the issue ready. Please keep personal documents out of this chat.')
  default: return desk('Needs clarification','Thanks for reaching out. Could you share the appliance model and what happened? That will help the service desk identify the next step.')
 }
}

export function triage(input,count=0){
 return respond(encodeTicket(input),count)
}

// Retain only supported reference formats in the customer's tab, never the whole request.
export function trackingRefs(text){
 const matches=text.toUpperCase().match(/\b(?:(?:SR|KH)[ -]?\d{4,8}|K-[A-F0-9]{8}|INVOICE\s*#?\s*\d{3,8})\b/g)??[]
 return [...new Set(matches.map(value=>value.replace(/^(SR|KH)[ -]?/,'$1-').replace(/^INVOICE\s*#?\s*/,'Invoice ')))]
}
export function demoReference(ref){
 return /^demo-\d+$/.test(ref)?visits[Number(ref.slice(5))]?.ticket:null
}
