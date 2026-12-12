export async function register(){
if(process.env.NEXT_RUNTIME==='nodejs'){
const {purge}=await import('./lib/visits')
const {db}=await import('./lib/db')
const run=()=>Promise.all([purge(),db.session.deleteMany({where:{expires:{lt:new Date()}}})]).catch(()=>console.error('Неуспешно чистење'))
await run()
setInterval(run,3600000).unref()
}
}