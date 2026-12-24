/** The site's earlier addresses, oldest first. People who open one are sent to the current one. */
export const OLD_ORIGINS = ["https://scouty-omega.vercel.app", "https://alliance-scope.vercel.app"];
export const NEW_ORIGIN = "https://alliancescope.app";

/**
 * A script for the top of every page, run before anything shows.
 *
 * On an old address it opens the same page on the next one, so the oldest goes through the second on its way here.
 * Browsers keep saved data separately for each address, so it passes the data along after the "#", which browsers never
 * send to a server. Going one step at a time means teams unstarred on the second address don't come back from the first.
 *
 * On the address it arrives at, it saves that data, once per browser. Later visits through an old link would otherwise
 * bring back teams that were unstarred since. The exception is data that has just reached the second address from the
 * first ("fresh"), which is new here too. It only accepts data from the address before, so other sites can't make a link
 * that changes someone's stars.
 *
 * It does nothing on localhost and preview deployments, and the old addresses' API keeps answering as before.
 */
export function movedScript(origins = [...OLD_ORIGINS, NEW_ORIGIN]): string {
  return `(function(){
var at=${JSON.stringify(origins)},mark="#moved=",done="scouty:moved",stars="scouty:my-teams",l=location;
var ours=/^scouty:(my-teams|(frc|ftc):cols|picks:[\\w-]{1,40})$/;
var n=at.indexOf(l.origin),from=at[n-1],to=at[n+1],hash=l.hash,fresh=false;
if(n<0)return;
if(from&&hash.indexOf(mark)===0){
  var sent=null;
  try{sent=JSON.parse(decodeURIComponent(hash.slice(mark.length)))}catch(e){}
  hash=sent&&typeof sent.hash==="string"&&sent.hash.charAt(0)==="#"?sent.hash:"";
  history.replaceState(null,"",l.pathname+l.search+hash);
  try{
    if(sent&&sent.data&&document.referrer.indexOf(from+"/")===0&&(sent.fresh===true||!localStorage.getItem(done))){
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
      fresh=true;
    }
  }catch(e){}
}
if(to){
  try{
    var data={},any=false;
    for(var i=0;i<localStorage.length;i++){var k=localStorage.key(i);if(ours.test(k)){data[k]=localStorage.getItem(k);any=true}}
    if(any)hash=mark+encodeURIComponent(JSON.stringify({data:data,hash:hash,fresh:fresh}));
  }catch(e){}
  l.replace(to+l.pathname+l.search+hash);
}
})()`;
}
