const assert=require('node:assert/strict')
const root=process.env.TEST_URL||'http://127.0.0.1:3081'
async function test(){
let cookie=''
async function api(op,fields={},status=200){
const r=await fetch(root+'/api',{method:'POST',headers:{cookie,'x-demo':'1'},body:JSON.stringify({op,...fields})})
assert.equal(r.status,status)
if(r.headers.has('set-cookie'))cookie=r.headers.get('set-cookie').split(';')[0]
return r.json()
}
assert.deepEqual(await api('init'),{guest:true})
await api('doctor',{code:'101'},401)
await api('login',{key:'p1'},400)
await api('login',{email:'petar@example.com',password:'Pacient!01'})
const patient=await api('init')
assert.deepEqual(Object.keys(patient),['patient'])
assert.equal(patient.patient.name,'Петар Николов')
await api('list',{},403)
assert.deepEqual(await api('doctor',{code:'999'}),{doctor:null})
const {doctor}=await api('doctor',{code:'101'})
assert.deepEqual(Object.keys(doctor).sort(),['city','clinic','name'])
await api('logout')
assert.deepEqual(await api('init'),{guest:true})
await api('login',{email:'lekar101@example.com',password:'Lekar!101'})
assert.deepEqual(Object.keys(await api('init')),['doctor'])
await api('logout')
console.log('Privacy checks OK')
}test()