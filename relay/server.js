/* Vendata relay: repassa apenas chamadas JSON da API Xtream para hosts permitidos.
 * Fala HTTP com o fornecedor e responde em HTTP(S) para o app. Sem dependências.
 * Não registra usuário, senha nem a query nos logs. Só aceita os hosts de ALLOWED_HOSTS. */
"use strict";
var http=require("http");
var https=require("https");
var url=require("url");

var PORT=parseInt(process.env.PORT||"8080",10);
var ALLOWED_HOSTS=(process.env.ALLOWED_HOSTS||"").split(",").map(function(s){return s.trim().toLowerCase();}).filter(Boolean);
var ALLOWED_ORIGIN=process.env.ALLOWED_ORIGIN||"https://player.vendatasistemas.com.br";
var UPSTREAM_TIMEOUT=15000;
var MAX_BYTES=5*1024*1024;
var ACTIONS=["get_live_categories","get_live_streams","get_vod_categories","get_series_categories"];

/* Limite simples por IP: 120 chamadas por minuto. */
var hits={};
function limited(ip){
 var now=Math.floor(Date.now()/60000),k=ip+":"+now;
 hits[k]=(hits[k]||0)+1;
 Object.keys(hits).forEach(function(x){if(x.split(":").pop()!=String(now))delete hits[x];});
 return hits[k]>120;
}
function send(res,code,body,extra){
 var h={"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store","Access-Control-Allow-Origin":ALLOWED_ORIGIN,"Vary":"Origin","X-Content-Type-Options":"nosniff"};
 for(var k in extra||{})h[k]=extra[k];
 res.writeHead(code,h);res.end(typeof body==="string"?body:JSON.stringify(body));
}
function hostAllowed(h){return ALLOWED_HOSTS.indexOf(String(h||"").toLowerCase())>=0;}

var server=http.createServer(function(req,res){
 var u=url.parse(req.url,true),ip=req.socket.remoteAddress||"?";
 if(req.method==="OPTIONS"){return send(res,204,"",{"Access-Control-Allow-Methods":"GET","Access-Control-Max-Age":"600"});}
 if(req.method!=="GET")return send(res,405,{error:"method"});
 if(u.pathname==="/health")return send(res,200,{ok:true,hosts:ALLOWED_HOSTS.length});
 if(u.pathname!=="/player_api")return send(res,404,{error:"not found"});
 if(limited(ip))return send(res,429,{error:"rate limit"});
 var q=u.query,host=q.h;
 if(!hostAllowed(host))return send(res,403,{error:"host"});
 if(!q.username||!q.password)return send(res,400,{error:"credentials"});
 var action=q.action||"";
 if(action&&ACTIONS.indexOf(action)<0)return send(res,400,{error:"action"});
 var qs="username="+encodeURIComponent(q.username)+"&password="+encodeURIComponent(q.password);
 if(action)qs+="&action="+encodeURIComponent(action);
 if(q.category_id&&/^[0-9]{1,9}$/.test(q.category_id))qs+="&category_id="+q.category_id;
 var lib=http;
 var up=lib.get({host:host.split(":")[0],port:host.indexOf(":")>0?parseInt(host.split(":")[1],10):80,path:"/player_api.php?"+qs,
  headers:{"User-Agent":"Vendata-Relay/1.0","Accept":"application/json"},timeout:UPSTREAM_TIMEOUT},function(r){
  var size=0,chunks=[];
  r.on("data",function(c){size+=c.length;if(size>MAX_BYTES){r.destroy();return send(res,502,{error:"too large"});}chunks.push(c);});
  r.on("end",function(){
   if(res.headersSent)return;
   var text=Buffer.concat(chunks).toString("utf8");
   if(r.statusCode!==200)return send(res,502,{error:"upstream HTTP "+r.statusCode});
   send(res,200,text);
  });
 });
 up.on("timeout",function(){up.destroy();if(!res.headersSent)send(res,504,{error:"upstream timeout"});});
 up.on("error",function(){if(!res.headersSent)send(res,502,{error:"upstream unreachable"});});
});
server.listen(PORT,function(){console.log("relay on "+PORT+" hosts="+ALLOWED_HOSTS.length);});
module.exports=server;
