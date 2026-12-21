import {maskPII,maskSensitive} from './mask.mjs'
import {encodeTicket,validTicket} from './triage.mjs'

// The browser and server share this vocabulary. Unknown words never enter the model input.
const words=new Set((
  'i my we you your the a an for of to is was it and or on at after before from in not no never do did how can could what when where why will please tell me need want help '+
  'service ticket status booked booking appointment scheduled schedule confirm confirmed repair fixed local locally technician engineer arrived arrival come coming called still nobody waiting wait late delayed missed today tomorrow yesterday date time slot update visit visits follow following up again earlier mail third second first twice repeated same issue problem '+
  'ac fridge refrigerator freezer washer washing machine leaking leak pipe water microwave geyser mixer grinder dishwasher chimney fan appliance air fryer purifier cooling heating stopped broken working start off display parts replace replaced defective warranty claim documents attaching attached invoice purchase proof installation install new bought book cancel cancellation change reschedule postpone '+
  'refund refunded returned return back money courier pickup picked order payment overdue reminder supplier compressor spares accounts partnership platform sales proposal volume '+
  'rude behaviour behavior misconduct threatened asked demanded bribe paid pay cash extra charge charged charges overcharged fee policy manager complaint disappointed consumer forum legal escalation supervisor fraud harassment receipt '+
  'burnt burning burn smell smells plastic smoke smoking sparks spark fire shock electric current gas hot overheating safe unsafe use unplugged emergency danger injury flames melted explosion '+
  'aadhaar aadhar pan passport identity otp card sensitive document privacy phone email address bank account details kab hoga batao aayega mera hai nahi kal se kar rahe hain '+
  '[ticket] [order] [id] [amount] [phone] [email] [person] [address]'
).split(' '))

function filteredContext(text){
 const tokens=maskPII(maskSensitive(text)).toLowerCase().replace(/\[([a-z]+)_\d+\]/g,'[$1]').match(/\[[a-z]+\]|[\p{L}\p{M}\p{N}_]+/gu)??[]
 return tokens.filter(word=>words.has(word)).slice(0,120).join(' ')
}
export function encodeRequest(text){
 return {...encodeTicket(text),context:filteredContext(text)}
}
export function validRequest(body){
 if(validTicket(body))return true
 if(typeof body?.context!=='string'||body.context.length>1600)return false
 const {context,...codes}=body
 const tokens=context.split(' ')
 return validTicket(codes) && (!context || (tokens.length<=120 && tokens.every(word=>words.has(word))))
}
export function decisionRequest(context){
 return {
  // Reapply masking at the provider boundary even after request validation.
  model:'gemini-decision-2',
  // Existing placeholders separate fields after punctuation was removed on device.
  input:context.split(/(\[[a-z]+\])/g).map(filteredContext).filter(Boolean).join(' '),
  questions:{
   owner:{type:'choice',instructions:'Choose the main support team from the filtered customer words. Prioritize danger, sensitive documents and complaints over ordinary service. Bracketed tokens are redactions.',criteria:{
    safety:'Danger from an appliance.',
    privacy:'Personal identity documents or sensitive credentials.',
    manager:'Misconduct, repeat repair failure or formal complaint.',
    refunds:'Return or refund review.',
    service:'Technician ETA, repair status or visit confirmation, including Hinglish.',
    scheduling:'Cancel, change or request a new appointment.',
    information:'How-to question, installation guidance or general warranty checklist.',
    accounts:'Vendor payment reminder.',
    business:'Partnership or sales outreach.',
    other:'Unclear or unrelated.'
   }},
   safety:{type:'noul',instructions:'Is there an appliance safety hazard?'},
   finance:{type:'noul',instructions:'Does a payment, extra charge or refund need investigation?'},
   conduct:{type:'noul',instructions:'Is technician misconduct alleged?'},
   service:{type:'noul',instructions:'Does field service need to investigate a repair or technician visit?'},
   privacy:{type:'noul',instructions:'Are government identity documents or sensitive financial credentials involved?'},
   legal:{type:'noul',instructions:'Is there a threat of legal action or consumer forum escalation?'}
  }
 }
}
