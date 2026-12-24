/* Vendata Xtream - app MSX integrado ao painel. ES5.
 * Fluxo: o aparelho se identifica no painel (MAC + código de 6 dígitos). Quando o painel
 * ativa o aparelho, ele devolve a lista (URL Xtream). O app então lista categorias e canais.
 * O MAC e o código ficam guardados no aparelho; não há senha digitada na TV. */
(function(global){
"use strict";
var PLUGIN="https://player.vendatasistemas.com.br/msx-xtream/index.html?v=3";
var PANEL="https://player.vendatasistemas.com.br/api/device";
var APP_VERSION="MSX-Xtream 0.2.0";
var PER_PAGE=5;
/* Teste direto (sem o painel): preencha somente no pacote de teste, nunca no repositório. */
var DIRECT_LIST="";
/* Relay (repassador HTTPS -> HTTP). Ex.: https://relay.seudominio.com . Vazio = chamada direta ao fornecedor. */
var RELAY="";

/* Identidade do aparelho: MAC fixo (02:, endereço local) e código de 6 dígitos, guardados na primeira abertura. */
var DEVICE_KEY="vendata_device_v1";
function randBytes(n){var b=[],i,c=null,a;try{c=global.crypto||global.msCrypto;}catch(e){}
 if(c&&c.getRandomValues){a=new Uint8Array(n);c.getRandomValues(a);for(i=0;i<n;i++)b.push(a[i]);}
 else{for(i=0;i<n;i++)b.push(Math.floor(Math.random()*256));}
 return b;}
function hex2(n){var s=n.toString(16).toUpperCase();return s.length<2?"0"+s:s;}
function loadDevice(){
 var d=null,saved=false;
 try{var raw=global.localStorage.getItem(DEVICE_KEY);if(raw)d=JSON.parse(raw);}catch(e){d=null;}
 if(d&&/^02(:[0-9A-F]{2}){5}$/.test(d.mac)&&/^\d{6}$/.test(d.code))return {device:d,saved:true};
 d={mac:"02:"+randBytes(5).map(hex2).join(":"),code:String(100000+Math.floor(Math.random()*900000))};
 try{global.localStorage.setItem(DEVICE_KEY,JSON.stringify(d));saved=true;}catch(e){saved=false;}
 return {device:d,saved:saved};
}
var DEV=loadDevice();

var st={view:"home",page:0,cats:[],chans:[],catName:"",status:"checando",msg:"",expiry:"",playlist:"",busy:false,creds:null};

/* Lê scheme, host, usuário e senha da lista recebida do painel. */
function parseUrl(u){
 var m=/^(https?):\/\/([^\/?#]+)\/?([^?#]*)\?(.*)$/i.exec(String(u||"").trim());
 if(!m)return null;
 var q={},parts=m[4].split("&"),i,kv,k;
 for(i=0;i<parts.length;i++){kv=parts[i];k=kv.indexOf("=");
  if(k>0){try{q[decodeURIComponent(kv.slice(0,k))]=decodeURIComponent(kv.slice(k+1));}catch(e){return null;}}}
 if(!q.username||!q.password)return null;
 return {scheme:m[1].toLowerCase(),host:m[2],user:q.username,pass:q.password};
}
function api(p,extra){if(RELAY)return RELAY+(RELAY.indexOf(".php")>0?"?":"/player_api?")+"h="+encodeURIComponent(p.host)+"&username="+encodeURIComponent(p.user)+"&password="+encodeURIComponent(p.pass)+(extra||"");return p.scheme+"://"+p.host+"/player_api.php?username="+encodeURIComponent(p.user)+"&password="+encodeURIComponent(p.pass)+(extra||"");}
function clean(s,n){return String(s==null?"":s).replace(/[\u0000-\u001f]/g," ").slice(0,n||120);}
function action(id){return "content:request:interaction:"+id+"@"+PLUGIN;}
function go(id){global.TVXInteractionPlugin.executeAction(action(id));}
function reload(){global.TVXInteractionPlugin.executeAction("reload:content");}
function fmtDate(ts){try{var n=Number(ts);return n?new Date(n*1000).toISOString().slice(0,10):"";}catch(e){return "";}}

/* Garante uma única resposta por chamada, mesmo se a TV não disparar onload/onerror/ontimeout. */
function once(cb,ms){
 var done=false,t=null;
 function fin(r){if(done)return;done=true;if(t)clearTimeout(t);cb(r);}
 t=setTimeout(function(){fin({ok:false,status:0,error:"sem resposta em "+Math.round(ms/1000)+" s"});},ms);
 return fin;
}
function getJson(url,cb,headers){
 var x,fin=once(cb,20000);
 try{
  x=new XMLHttpRequest();x.open("GET",url,true);x.timeout=15000;
  if(headers){for(var h in headers){if(headers.hasOwnProperty(h))x.setRequestHeader(h,headers[h]);}}
  x.onload=function(){
   var j=null;try{j=JSON.parse(x.responseText);}catch(e){}
   if(x.status===200&&j!==null)return fin({ok:true,json:j,status:200});
   fin({ok:false,status:x.status,error:"HTTP "+x.status});
  };
  x.onerror=function(){fin({ok:false,status:0,error:"sem resposta (rede, certificado ou conteúdo misto)"});};
  x.ontimeout=function(){fin({ok:false,status:0,error:"tempo esgotado"});};
  x.send(null);
 }catch(e){fin({ok:false,status:0,error:"XHR indisponível"});}
}
/* POST para o painel com MAC e código nos cabeçalhos. */
function postJson(url,body,headers,cb){
 var x,fin=once(cb,20000);
 try{
  x=new XMLHttpRequest();x.open("POST",url,true);x.timeout=15000;
  x.setRequestHeader("Content-Type","application/json");
  for(var h in headers){if(headers.hasOwnProperty(h))x.setRequestHeader(h,headers[h]);}
  x.onload=function(){
   var j=null;try{j=JSON.parse(x.responseText);}catch(e){}
   if(x.status===200&&j!==null)return fin({ok:true,json:j,status:200});
   fin({ok:false,status:x.status,error:"HTTP "+x.status,json:j});
  };
  x.onerror=function(){fin({ok:false,status:0,error:"sem resposta do painel"});};
  x.ontimeout=function(){fin({ok:false,status:0,error:"tempo esgotado"});};
  x.send(JSON.stringify(body));
 }catch(e){fin({ok:false,status:0,error:"XHR indisponível"});}
}

/* 1) Identifica o aparelho no painel. Primeira chamada registra o aparelho como pendente. */
function checkPanel(){
 if(DIRECT_LIST){
  var dp=parseUrl(DIRECT_LIST);
  if(!dp){st.status="erro";st.msg="Lista direta inválida.";return reload();}
  st.expiry="";st.creds=dp;st.status="ativo";st.msg="Teste direto (sem painel)";reload();loadCategories();return;
 }
 st.busy=true;st.status="checando";st.msg="Conectando ao painel...";st.creds=null;reload();
 postJson(PANEL,{version:APP_VERSION},{"X-Vendata-Device":DEV.device.mac,"X-Vendata-Code":DEV.device.code},function(r){
  st.busy=false;
  if(r.status===429){st.status="erro";st.msg="Muitas tentativas. Aguarde alguns minutos e tente de novo.";return reload();}
  if(r.status===403){st.status="erro";st.msg="O painel não aceitou este aparelho (código incorreto). Procure o suporte.";return reload();}
  if(!r.ok){st.status="erro";st.msg="Painel indisponível: "+r.error+".";return reload();}
  var j=r.json||{};
  st.expiry=j.expiry?String(j.expiry):"";
  if(!j.active){st.status="inativo";st.msg="Aguardando ativação. Informe o MAC e o código ao suporte.";return reload();}
  var p=parseUrl(j.playlist);
  if(!p){st.status="erro";st.msg="A lista cadastrada no painel é inválida. Procure o suporte.";return reload();}
  st.playlist=j.playlist;st.creds=p;st.status="ativo";st.msg="Carregando categorias...";reload();
  loadCategories();
 });
}

/* 2) Com a lista do painel, carrega categorias do fornecedor. */
function loadCategories(){
 var p=st.creds;
 st.busy=true;reload();
 getJson(api(p,"&action=get_live_categories"),function(r){
  st.busy=false;
  if(!r.ok){st.status="erro";st.msg="Fornecedor não respondeu: "+r.error+".";return reload();}
  st.cats=Array.isArray(r.json)?r.json:[];st.page=0;
  st.msg=st.cats.length+" categorias"+(st.expiry?" • validade "+st.expiry:"");
  st.view="cats";go("cats");
 });
}
function openCat(i){
 var p=st.creds,c=st.cats[i];if(!p||!c)return;
 st.busy=true;st.msg="Carregando canais...";reload();
 getJson(api(p,"&action=get_live_streams&category_id="+encodeURIComponent(c.category_id)),function(r){
  st.busy=false;
  if(!r.ok){st.msg="Canais: "+r.error;return reload();}
  st.chans=Array.isArray(r.json)?r.json:[];st.catName=clean(c.category_name,60);st.page=0;st.msg="";st.view="chans";go("chans");
 });
}
function play(i){
 var p=st.creds,ch=st.chans[i];if(!p||!ch)return;
 var url=p.scheme+"://"+p.host+"/live/"+encodeURIComponent(p.user)+"/"+encodeURIComponent(p.pass)+"/"+encodeURIComponent(ch.stream_id)+".m3u8";
 try{global.TVXInteractionPlugin.executeAction("video:"+url,{playerLabel:clean(ch.name,60),properties:{}});}
 catch(e){st.msg="Falha ao acionar o player";reload();}
}

function control(id,lay,label,icon,act,data){var b={id:id,type:"control",layout:lay,label:clean(label,40),action:act};if(icon)b.icon="#43cdfa:"+icon;if(data)b.data=data;return b;}
function note(id,lay,h,t){return {id:id,type:"space",layout:lay,headline:clean(h,120),text:clean(t,240)};}
function page(title,items){return {headline:clean(title,120),extension:"Vendata",type:"pages",flag:"vx-"+st.view,refocus:true,pages:[{items:items}]};}
function pageCount(n){return Math.max(1,Math.ceil(n/PER_PAGE));}
function clampPage(n){var pages=pageCount(n);if(st.page>=pages)st.page=pages-1;if(st.page<0)st.page=0;return pages;}

/* Tela inicial: MAC, código e status do painel. Grid do MSX: x+w<=12, y+h<=6. */
function homePage(){
 var items=[],label,txt,ico;
 items.push(note("dev","0,0,12,1","MAC "+DEV.device.mac+"  •  código "+DEV.device.code,
   st.busy?"Aguarde...":(st.msg||"")));
 if(!DEV.saved)items.push(note("warn","0,1,12,1","Atenção","Não foi possível salvar o aparelho. O MAC e o código mudam ao reabrir o app."));
 label=st.status==="ativo"?"Ativo":st.status==="inativo"?"Aguardando ativação":st.status==="erro"?"Erro":"Conectando";
 items.push(note("st","0,2,12,1","Situação: "+label,st.expiry?"Validade: "+st.expiry:""));
 items.push(control("again","0,5,4,1","Atualizar","refresh","interaction:commit",{op:"check"}));
 if(st.status==="ativo")items.push(control("cats","4,5,4,1","Categorias","","interaction:commit",{op:"cats"}));
 return page("Vendata",items);
}
function catsPage(){
 var n=st.cats.length,pages=clampPage(n),items=[],i,r,start=st.page*PER_PAGE,end=Math.min(n,start+PER_PAGE);
 for(i=start,r=0;i<end;i++,r++){items.push(control("c"+i,"0,"+r+",12,1",(st.cats[i].category_name||"Categoria "+st.cats[i].category_id),"","interaction:commit",{op:"cat",i:i}));}
 if(!n)items.push(note("empty","0,0,12,1","Nenhuma categoria","O fornecedor não retornou categorias."));
 items.push(control("back","0,5,3,1","Início","arrow-back",action("home")));
 items.push(control("prev","3,5,3,1","Anterior","","interaction:commit",{op:"page",dir:-1}));
 items.push(control("next","6,5,3,1","Próxima","","interaction:commit",{op:"page",dir:1}));
 items.push(note("cnt","9,5,3,1",(st.page+1)+"/"+pages,n+" categorias"));
 return page("Categorias",items);
}
function chansPage(){
 var n=st.chans.length,pages=clampPage(n),items=[],i,r,start=st.page*PER_PAGE,end=Math.min(n,start+PER_PAGE);
 for(i=start,r=0;i<end;i++,r++){items.push(control("h"+i,"0,"+r+",12,1",st.chans[i].name||("Canal "+st.chans[i].stream_id),"play-arrow","interaction:commit",{op:"play",i:i}));}
 if(!n)items.push(note("empty","0,0,12,1","Nenhum canal","Esta categoria não tem canais."));
 items.push(control("back","0,5,3,1","Categorias","arrow-back",action("cats")));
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
 if(d.op==="check"&&!st.busy)return checkPanel();
 if(d.op==="cats"&&st.status==="ativo"){st.view="cats";return loadCategories();}
 if(d.op==="cat")return openCat(d.i);
 if(d.op==="play")return play(d.i);
 if(d.op==="page"){st.page=Math.max(0,st.page+(d.dir>0?1:-1));return reload();}
}

if(global.TVXPluginTools&&global.TVXPluginTools.onReady){
 global.TVXPluginTools.onReady(function(){
  global.TVXInteractionPlugin.setupHandler({init:function(){},ready:function(){},handleRequest:handleRequest,handleData:handleData,handleEvent:function(){}});
  global.TVXInteractionPlugin.init();
  checkPanel();
 });
}
}(typeof window!=="undefined"?window:this));
