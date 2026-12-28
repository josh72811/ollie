const http=require('node:http'),fs=require('node:fs')
const file=__dirname+'/Ollie.html'
http.createServer((req,res)=>{
 if(req.url!=='/'&&req.url!=='/Ollie.html'){res.writeHead(404);return res.end()}
 res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'})
 fs.createReadStream(file).pipe(res)
}).listen(5193,process.argv[2]||'127.0.0.1')
