/* Vendata Xtream Teste - app de teste para MSX. ES5. Não é produção.
 * A URL e a senha ficam só na memória do app (somem ao fechar). Nada é gravado. */
(function(global){
"use strict";
var PLUGIN="https://player.vendatasistemas.com.br/msx-xtream/index.html?v=1";
var LETTERS="abcdefghijklmnopqrstuvwxyz0123456789";
var UPPER="ABCDEFGHIJKLMNOPQRSTUVWXYZ";
var QUICK=["/","?","&","=",".","-","_",":"];
var ALLOWED=LETTERS+UPPER+QUICK.join("");
var PER_PAGE=5;
/* Identidade do aparelho: MAC fixo e código de 6 dígitos, guardados na primeira abertura.
 * MAC com bit de endereço local (02:), gerado aleatoriamente. Não usa prefixo de fabricante. */
var DEVICE_KEY="vendata_device_v1";
function randHex(){var b=[],i,c=null;try{c=global.crypto||global.msCrypto;}catch(e){}
 if(c&&c.getRandomValues){var a=new Uint8Array(5);c.getRandomValues(a);for(i=0;i<5;i++)b.push(a[i]);}
 else{for(i=0;i<5;i++)b.push(Math.floor(Math.random()*256));}
 return b;}
function hex2(n){var s=n.toString(16).toUpperCase();return s.length<2?"0"+s:s;}
function newDevice(){var r=randHex(),mac="02:"+r.map(hex2).join(":"),code=String(100000+Math.floor(Math.random()*900000));return {mac:mac,code:code};}
function loadDevice(){
 var d=null,saved=false;
 try{var raw=global.localStorage.getItem(DEVICE_KEY);if(raw){d=JSON.parse(raw);}}catch(e){d=null;}
 if(d&&/^02(:[0-9A-F]{2}){5}$/.test(d.mac)&&/^\d{6}$/.test(d.code))return {device:d,saved:true};
 d=newDevice();
 try{global.localStorage.setItem(DEVICE_KEY,JSON.stringify(d));saved=true;}catch(e){saved=false;}
 return {device:d,saved:saved};
}
var DEV=loadDevice();
var st={url:"",upper:false,view:"home",page:0,cats:[],chans:[],catName:"",msg:"",busy:false};

/* Mesma regra de xtream.ts: scheme, host, user e pass da URL digitada. */
function parseUrl(u){
 var m=/^(https?):\/\/([^\/?#]+)\/?([^?#]*)\?(.*)$/i.exec(String(u||"").trim());
 if(!m)return null;
 var q={},parts=m[4].split("&"),i,kv,k;
 for(i=0;i<parts.length;i++){kv=parts[i];k=kv.indexOf("=");
  if(k>0){try{q[decodeURIComponent(kv.slice(0,k))]=decodeURIComponent(kv.slice(k+1));}catch(e){return null;}}}
 if(!q.username||!q.password)return null;
 return {scheme:m[1].toLowerCase(),host:m[2],user:q.username,pass:q.password};
}
function api(p,extra){return p.scheme+"://"+p.host+"/player_api.php?username="+encodeURIComponent(p.user)+"&password="+encodeURIComponent(p.pass)+(extra||"");}
function clean(s,n){return String(s==null?"":s).replace(/[\u0000-\u001f]/g," ").slice(0,n||120);}
function action(id){return "content:request:interaction:"+id+"@"+PLUGIN;}
function go(id){global.TVXInteractionPlugin.executeAction(action(id));}
function reload(){global.TVXInteractionPlugin.executeAction("reload:content");}
function tail(v){v=String(v||"");return v.length>22?"…"+v.slice(-21):(v||"(vazio)");}

/* GET com cabeçalhos padrão. Retorna {ok, status, json} ou {ok:false, error}. */
function getJson(url,cb){
 var x;
 try{
  x=new XMLHttpRequest();x.open("GET",url,true);x.timeout=15000;
  x.onload=function(){
   var j=null;try{j=JSON.parse(x.responseText);}catch(e){}
   if(x.status===200&&j)return cb({ok:true,json:j});
   cb({ok:false,error:"HTTP "+x.status+(j?"":" sem JSON válido")});
  };
  x.onerror=function(){cb({ok:false,error:"falha de rede, CORS, conteúdo misto ou certificado"});};
  x.ontimeout=function(){cb({ok:false,error:"tempo esgotado"});};
  x.send(null);
 }catch(e){cb({ok:false,error:"XHR indisponível"});}
}

function connect(){
 var p=parseUrl(st.url);
 if(!p){st.msg="URL inválida. Use http://host/get.php?username=USUARIO&password=SENHA";st.view="home";return reload();}
 st.busy=true;st.msg="Conectando...";st.view="home";reload();
 getJson(api(p,""),function(r){
  if(!r.ok||!r.json.user_info||String(r.json.user_info.auth)!=="1"){
   st.busy=false;st.msg="Falha de autenticação: "+(r.error||"auth negado");return reload();
  }
  getJson(api(p,"&action=get_live_categories"),function(r2){
   st.busy=false;
   if(!r2.ok){st.msg="Categorias: "+r2.error;return reload();}
   st.cats=Array.isArray(r2.json)?r2.json:[];st.msg="";st.page=0;st.view="cats";go("cats");
  });
 });
}
function openCat(i){
 var p=parseUrl(st.url),c=st.cats[i];if(!p||!c)return;
 st.busy=true;st.msg="Carregando canais...";reload();
 getJson(api(p,"&action=get_live_streams&category_id="+encodeURIComponent(c.category_id)),function(r){
  st.busy=false;
  if(!r.ok){st.msg="Canais: "+r.error;return reload();}
  st.chans=Array.isArray(r.json)?r.json:[];st.catName=clean(c.category_name,60);st.page=0;st.msg="";st.view="chans";go("chans");
 });
}
function play(i){
 var p=parseUrl(st.url),ch=st.chans[i];if(!p||!ch)return;
 var url=p.scheme+"://"+p.host+"/live/"+encodeURIComponent(p.user)+"/"+encodeURIComponent(p.pass)+"/"+encodeURIComponent(ch.stream_id)+".m3u8";
 try{global.TVXInteractionPlugin.executeAction("video:"+url,{playerLabel:clean(ch.name,60),properties:{}});}
 catch(e){st.msg="Falha ao acionar o player";reload();}
}

function control(id,lay,label,icon,act,data){var b={id:id,type:"control",layout:lay,label:clean(label,40),action:act};if(icon)b.icon="#43cdfa:"+icon;if(data)b.data=data;return b;}
function note(id,lay,h,t){return {id:id,type:"space",layout:lay,headline:clean(h,120),text:clean(t,240)};}
function page(title,items){return {headline:clean(title,120),extension:"Vendata Xtream",type:"pages",flag:"vx-"+st.view,refocus:true,pages:[{items:items}]};}
function pageCount(n){return Math.max(1,Math.ceil(n/PER_PAGE));}
function clampPage(n){var pages=pageCount(n);if(st.page>=pages)st.page=pages-1;if(st.page<0)st.page=0;return pages;}

function homePage(){
 var items=[],i,k,label,src=LETTERS;
 items.push(note("hdr","0,0,12,1","MAC "+DEV.device.mac+" • código "+DEV.device.code,st.busy?"Aguarde...":(st.msg||"Digite a URL do painel: "+tail(st.url))));
 items.push(control("f_url","0,1,10,1","URL: "+tail(st.url),"","interaction:commit",{op:"noop"}));
 items.push(control("shift","10,1,2,1",st.upper?"abc":"ABC","","interaction:commit",{op:"shift"}));
 for(i=0;i<Math.min(src.length,36);i++){
  k=src.charAt(i);
  label=(!st.symbols&&st.upper&&/[a-z]/.test(k))?k.toUpperCase():k;
  items.push(control("k"+i,(i%12)+","+(2+Math.floor(i/12))+",1,1",label,"","interaction:commit",{op:"key",key:label}));
 }
 return page("Vendata Xtream Teste",items.concat(keyRow()));
}
/* Linha 5: símbolos da URL (0-7), apagar (8) e conectar (9-11). Grid do MSX: x+w<=12, y+h<=6. */
function keyRow(){
 var items=[],i;
 for(i=0;i<QUICK.length;i++){items.push(control("q"+i,i+",5,1,1",QUICK[i],"","interaction:commit",{op:"key",key:QUICK[i]}));}
 items.push(control("del","8,5,1,1","Apagar","backspace","interaction:commit",{op:"del"}));
 items.push(control("go","9,5,3,1","Conectar","play-arrow","interaction:commit",{op:"connect"}));
 return items;
}
function catsPage(){
 var n=st.cats.length,pages=clampPage(n),items=[],i,r,start=st.page*PER_PAGE,end=Math.min(n,start+PER_PAGE);
 for(i=start,r=0;i<end;i++,r++){items.push(control("c"+i,"0,"+r+",12,1",(st.cats[i].category_name||"Categoria "+st.cats[i].category_id),"","interaction:commit",{op:"cat",i:i}));}
 if(!n)items.push(note("empty","0,0,12,1","Nenhuma categoria","O painel não retornou categorias."));
 items.push(control("back","0,5,3,1","Voltar","arrow-back",action("home")));
 items.push(control("prev","3,5,3,1","Anterior","","interaction:commit",{op:"page",dir:-1}));
 items.push(control("next","6,5,3,1","Próxima","","interaction:commit",{op:"page",dir:1}));
 items.push(note("cnt","9,5,3,1",(st.page+1)+"/"+pages,n+" categorias"));
 return page("Categorias ("+n+")",items);
}
function chansPage(){
 var n=st.chans.length,pages=clampPage(n),items=[],i,r,start=st.page*PER_PAGE,end=Math.min(n,start+PER_PAGE);
 for(i=start,r=0;i<end;i++,r++){items.push(control("h"+i,"0,"+r+",12,1",st.chans[i].name||("Canal "+st.chans[i].stream_id),"play-arrow","interaction:commit",{op:"play",i:i}));}
 if(!n)items.push(note("empty","0,0,12,1","Nenhum canal","Esta categoria não tem canais."));
 items.push(control("back","0,5,3,1","Categorias",'arrow-back',action("cats")));
 items.push(control("prev","3,5,3,1","Anterior","","interaction:commit",{op:"page",dir:-1}));
 items.push(control("next","6,5,3,1","Próxima","","interaction:commit",{op:"page",dir:1}));
 items.push(note("cnt","9,5,3,1",(st.page+1)+"/"+pages,clean(st.catName,40)));
 return page("Canais: "+clean(st.catName,60),items);
}

function handleRequest(id,data,cb){
 if(id==="cats")return cb(catsPage());
 if(id==="chans")return cb(chansPage());
 st.view="home";return cb(homePage());
}
function handleData(data){
 var d=data&&data.data;if(!d||typeof d.op!=="string")return;
 if(d.op==="key"&&typeof d.key==="string"&&d.key.length===1&&ALLOWED.indexOf(d.key)>=0&&st.url.length<400){st.url+=d.key;return reload();}
 if(d.op==="del"){st.url=st.url.slice(0,-1);return reload();}
 if(d.op==="shift"){st.upper=!st.upper;return reload();}
 if(d.op==="connect"&&!st.busy){return connect();}
 if(d.op==="cat"){return openCat(d.i);}
 if(d.op==="play"){return play(d.i);}
 if(d.op==="page"){st.page=Math.max(0,st.page+(d.dir>0?1:-1));return reload();}
}

if(global.TVXPluginTools&&global.TVXPluginTools.onReady){
 global.TVXPluginTools.onReady(function(){
  global.TVXInteractionPlugin.setupHandler({init:function(){},ready:function(){},handleRequest:handleRequest,handleData:handleData,handleEvent:function(){}});
  global.TVXInteractionPlugin.init();
 });
}
}(typeof window!=="undefined"?window:this));
