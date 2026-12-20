/** The site's address before it was renamed. People who open it are sent to the new one. */
export const OLD_ORIGIN = "https://scouty-omega.vercel.app";
export const NEW_ORIGIN = "https://alliance-scope.vercel.app";

/**
 * A script for the top of every page, run before anything shows.
 *
 * On the old address it opens the same page on the new one. Browsers keep saved data separately for each address, so
 * it passes the data along after the "#", which browsers never send to a server.
 *
 * On the new address it saves that data, once per browser. Later visits through an old link would otherwise bring back
 * teams that were unstarred since. It only accepts data from the old address, so other sites can't make a link that
 * changes someone's stars.
 *
 * It does nothing on localhost and preview deployments, and the old address's API keeps answering as before.
 */
export function movedScript(from = OLD_ORIGIN, to = NEW_ORIGIN): string {
  return `(function(){
var from=${JSON.stringify(from)},to=${JSON.stringify(to)},mark="#moved=",done="scouty:moved",stars="scouty:my-teams",l=location;
var ours=/^scouty:(my-teams|(frc|ftc):cols|picks:[\\w-]{1,40})$/;
if(l.origin===from){
  var hash=l.hash;
  try{
    var data={},any=false;
    for(var i=0;i<localStorage.length;i++){var k=localStorage.key(i);if(ours.test(k)){data[k]=localStorage.getItem(k);any=true}}
    if(any)hash=mark+encodeURIComponent(JSON.stringify({data:data,hash:l.hash}));
  }catch(e){}
  l.replace(to+l.pathname+l.search+hash);
}else if(l.origin===to&&l.hash.indexOf(mark)===0){
  var sent=null;
  try{sent=JSON.parse(decodeURIComponent(l.hash.slice(mark.length)))}catch(e){}
  var back=sent&&typeof sent.hash==="string"&&sent.hash.charAt(0)==="#"?sent.hash:"";
  history.replaceState(null,"",l.pathname+l.search+back);
  try{
    if(sent&&sent.data&&document.referrer.indexOf(from+"/")===0&&!localStorage.getItem(done)){
      Object.keys(sent.data).forEach(function(k){
        var v=sent.data[k],cur=localStorage.getItem(k);
        if(!ours.test(k)||typeof v!=="string")return;
        if(k===stars&&cur){
          try{
            var list=JSON.parse(cur);
            JSON.parse(v).forEach(function(t){if(list.indexOf(t)<0)list.push(t)});
            localStorage.setItem(k,JSON.stringify(list.slice(0,10)));
          }catch(e){}
        }else if(!cur)localStorage.setItem(k,v);
      });
      localStorage.setItem(done,"1");
    }
  }catch(e){}
}
})()`;
}
