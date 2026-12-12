import {db} from "../lib/db"
import {timeline} from "../lib/timeline"
import {purge} from "../lib/visits"
import {decide} from "../lib/outcomes"
import {free} from "../lib/slots"
import assert from "node:assert/strict"
async function test(){
assert(process.env.DATABASE_URL?.endsWith('/test-accounts.db')&&process.env.HISTORY_URL?.endsWith('/test-history.db'))
const patientId=9,doctorId=10
async function book(tag:string){
return db.appointment.create({data:{patientId,doctorId,slot:(await free(doctorId,patientId)).at(-1)!,urgent:false,form:{create:{symptoms:"Тест",details:tag,drugs:"лекови-тест"}},report:{create:{status:"Демо",body:"private-ai"}}}})
}
const a=await book("history-test-cancel")
decide(doctorId,a.id,{kind:"cancel",note:"тест порака"})
const b=await book("history-test-archive")
await db.appointment.update({where:{id:b.id},data:{archived:new Date(Date.now()-31*86400000)}})
await purge()
assert.equal(await db.appointment.count({where:{id:{in:[a.id,b.id]}}}),0)
const rows=await timeline(patientId)
for(const tag of ['history-test-archive','history-test-cancel'])assert.equal(rows.filter(r=>r.fields['Опис']===tag).length,1)
assert(!JSON.stringify(rows).includes('private-ai'))
assert(!JSON.stringify(await timeline(1)).includes('history-test'))
assert(rows.every((v,i)=>!i||v.at<=rows[i-1].at))
console.log('timeline persistence, order, isolation OK')
}
test()