const fs=require("node:fs"),path=require("node:path")
require("@next/env").loadEnvConfig(process.cwd())
const paths=[process.env.DATABASE_URL,process.env.HISTORY_URL].map(url=>{
 if(!url?.startsWith("file:"))throw Error("Expected two SQLite URLs")
 return path.resolve(__dirname,url.slice(5).split("?")[0])
})
if(paths[0]===paths[1])throw Error("Use separate databases")
for(const file of paths){fs.mkdirSync(path.dirname(file),{recursive:true});fs.closeSync(fs.openSync(file,"a"))}