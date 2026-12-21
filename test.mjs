import assert from 'node:assert/strict'
import {triage,reference} from './lib/triage.mjs'
assert.equal(triage('How do I book installation?').level,'L0')
assert.equal(triage('Refund and burning smell').level,'L3')
assert.equal(triage('status SR-40112',2).owner,'Service manager')
assert.equal(reference('sr 40133').ticket,'SR-40133')
assert.equal(reference('SR-4011'),null)
assert.equal(triage('Please cancel SR-40126').owner,'Scheduling')
assert.equal(triage('Warranty documents Aadhaar').level,'L2')
for(const m of ['I can smell gas near the geyser','smell of gas in kitchen','current lag raha hai','aag lag gayi'])assert.equal(triage(m).level,'L3')
assert.ok(!JSON.stringify(triage('Aadhaar 1111 2222 3333')).includes('1111'))

import {encodeTicket,validTicket} from './lib/triage.mjs'
const privateMessage='Please check SR-40112 for Priya Sharma, phone 9876543210, Aadhaar 1111 2222 3333'
const encoded=encodeTicket(privateMessage)
assert.deepEqual(Object.keys(encoded).sort(),['intent','sample'])
assert.equal(typeof encoded.intent,'string')
assert.equal(encoded.sample,null)
assert.ok(Number.isInteger(encodeTicket('status SR-40112').sample))
assert.equal(encodeTicket('status SR-40112').sample,encodeTicket('status sr 40112').sample)
assert.ok(validTicket(encoded))
const noReference=encodeTicket('Please book installation for Priya Sharma')
assert.equal(noReference.sample,null)
assert.deepEqual(Object.keys(noReference).sort(),['intent','sample'])
assert.ok(!JSON.stringify(noReference).includes('Priya Sharma'))
assert.ok(validTicket(noReference))
for(const personal of [privateMessage,'Priya Sharma','9876543210','1111 2222 3333','SR-40112'])assert.ok(!JSON.stringify(encoded).includes(personal))
assert.equal(validTicket({...encoded,message:privateMessage}),false)
assert.equal(validTicket({...encoded,extra:true}),false)
assert.equal(validTicket({...encoded,sample:1.5}),false)
assert.equal(validTicket({intent:privateMessage,sample:null}),false)
assert.equal(validTicket(privateMessage),false)

import {maskPII} from './lib/mask.mjs'
import {decisionRequest} from './lib/decision-preview.mjs'
const complaint='My name is Priya Sharma. The technician demanded ₹500 in cash on ticket SR-40112. Call me on 90000 12345.'
assert.equal(maskPII(complaint),'My name is [PERSON_1]. The technician demanded [AMOUNT_1] in cash on ticket [TICKET_1]. Call me on [PHONE_1].')
assert.equal(maskPII('SR-40112 SR-40112 SR-40113'), '[TICKET_1] [TICKET_1] [TICKET_2]')
assert.equal(maskPII('SR-40113'), '[TICKET_1]')
assert.equal(maskPII('My name is Priya Sharma and I need a refund.'),'My name is [PERSON_1] and I need a refund.')
for(const value of ['name@example.com','+91 90000 11223','KH-77821','ABCDE1234Z','4521 8890 1234','123456789012','1234 5678 9012 3456','person@upi','https://example.com/abc','１２３４５６７８９０１２']){
 assert(!/\d{4}|@|example|person/.test(maskPII(value)),value)
}
assert.equal(maskPII('I am waiting for a technician.'),'I am waiting for a technician.')
assert(!/priya|sharma|\d{3}/i.test(decisionRequest(complaint).input))
assert.equal(decisionRequest('address is new service road').input,'address is [address]')
assert.deepEqual(encodeTicket(complaint),{intent:'conduct',sample:null})
assert.equal(maskPII('My account number is 12345678901'),'My account number is [ID_1]')
assert.equal(maskPII('My address is 42 MG Road, Bengaluru, 560001.'),'My address is [ADDRESS_1].')
assert.equal(maskPII('OTP:123456'),'OTP:[ID_1]')
assert.equal(maskPII('Mera naam hai priya sharma. SR ४०११२'),'Mera naam hai [PERSON_1]. [TICKET_1]')
assert.equal(maskPII('Acme Cooling Pvt Ltd.'),'[ORGANISATION_1].')

import {encodeRequest,validRequest} from './lib/decision-preview.mjs'
import {routeTicket} from './lib/route-ticket.mjs'
const req=encodeRequest(complaint)
assert(validRequest(req))
assert(!/priya|sharma|\d{3}/i.test(JSON.stringify(req)))
assert(!validRequest({...req,context:'secret@example.com'}))
assert(!validRequest({...req,message:complaint}))
assert(validRequest(encoded))
assert.equal((await routeTicket(req,0,'test',async()=>{throw new Error()})).routing.engine,'Rules')
const mock=(choice,confidence,flags={})=>async(url,options)=>{
 assert.equal(options.redirect,'manual')
 assert.equal(JSON.parse(options.body).model,'gemini-decision-2')
 const answers={owner:{choice,confidence}}
 for(const q of ['safety','finance','conduct','service','privacy','legal'])answers[q]={noul:flags[q]??0.01}
 return Response.json({answers,usage:{total_input_tokens:500}})
}
const routed=await routeTicket(req,0,'test',mock('manager',0.95,{finance:0.9,conduct:0.99}))
assert.equal(routed.owner,'Service manager')
assert(routed.routing.teams.includes('Finance')&&routed.routing.teams.includes('Compliance'))
assert.equal(routed.routing.costUSD,0.00005)
assert.equal((await routeTicket(encodeRequest('burning microwave'),0,'test',mock('information',1))).level,'L3')
assert.equal((await routeTicket(encodeRequest('how to install'),0,'test',mock('information',0.4))).level,'L1')
assert.equal((await routeTicket(encodeRequest('my payment was taken'),0,'test',mock('refunds',0.95))).owner,'Refunds')
const urgent=await routeTicket(encodeRequest('third visit leaking'),0,'test',mock('manager',.9,{safety:.7}))
assert(urgent.level==='L3'&&urgent.routing.teams.includes('Service manager'))
const how=await routeTicket(encodeRequest('How do I book installation?'),0,'test',mock('scheduling',.5))
assert( how.status==='Open'&&how.reply.includes('preferred day'))

assert.equal(decisionRequest(req.context).input,req.context)
const addressBody={intent:'other',sample:null,context:'address is new service'}
assert(validRequest(addressBody))
let forwarded
await routeTicket(addressBody,0,'test',async(url,options)=>{
 forwarded=JSON.parse(options.body).input
 return mock('other',.9)(url,options)
})
assert.equal(forwarded,'address is [address]')

import {trackingRefs,demoReference} from './lib/triage.mjs'
const tracked='Contact 90000 12345 about sr 40112, SR-40112, KH-77821 and invoice 2291. Previous K-1234ABCD.'
assert.deepEqual(trackingRefs(tracked),['SR-40112','KH-77821','Invoice 2291','K-1234ABCD'])
assert(!/40112|77821|2291|1234abcd|90000/i.test(JSON.stringify(encodeRequest(tracked))))
assert.equal(demoReference('demo-'+encodeRequest('SR-40112 status').sample),'SR-40112')
const danger=encodeRequest('My address is 42 MG Road. There was an appliance explosion.')
assert(decisionRequest(danger.context).input.includes('explosion'))
assert.equal(danger.intent,'hazard')

import {maskSensitive} from './lib/mask.mjs'
const staffText='My name is Priya Sharma. Call +91 90000 11223 or priya@example.com. SR-40112, order KH-77821, invoice 2291, ₹500. Address is 12 MG Road.'
assert.equal(maskSensitive(staffText),staffText)
for(const secret of ['4521 8890 1234','452188901234','४५२१-८८९०-१२३४','4521\u200b8890\u200b1234','4521–8890–1234','ABCDE1234Z','A1234567','4111 1111 1111 1111']){
 assert.equal(maskSensitive(secret),'••••')
}
for(const pair of ['OTP: 123456','CVV 425','Account no. 1234567890','Password: refund payment','UPI PIN is 3214']){
 assert(maskSensitive(pair).endsWith('••••'),pair)
}
const mixed=staffText+' Aadhaar 4521 8890 1234.'
assert.equal(maskSensitive(mixed),staffText+' Aadhaar ••••.')
assert(!/sharma|priya|\d{3}|example/i.test(JSON.stringify(encodeRequest(mixed))))
assert(!encodeRequest('Password: refund payment').context.includes('refund'))
assert.equal(encodeRequest('Refund, call +919000011223').intent,'refund')
assert.equal(maskSensitive('Password secret123'),'Password ••••')
assert.equal(maskSensitive('4521\n8890\n1234'),'••••')
for(const value of ['OTP code is 123456','CVV number is 425','acct 1234567890','Aadhaar: 1234 5678 9O12','Aadhaar 1234/5678/9012','Aadhaar 1234_5678_9012']){
 assert(!/\d/.test(maskSensitive(value)),value)
}
assert.equal(maskSensitive('Password: demo123. My name is Priya Sharma.'),'Password: ••••. My name is Priya Sharma.')
