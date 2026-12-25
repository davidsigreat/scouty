/**
 * A script for the top of every page, run before anything shows. The server can't know which teams a
 * visitor starred, so this tells the styles how many there are, and the home page keeps that much room
 * for My Teams. Otherwise everything below would jump down when they appear.
 */
export function myTeamsScript(): string {
  return `(function(){try{
var n=Math.min(10,JSON.parse(localStorage.getItem("scouty:my-teams")||"[]").length),e=document.documentElement;
if(n>0){e.dataset.myTeams=n;e.style.setProperty("--my-rows",n);e.style.setProperty("--my-rows-md",Math.ceil(n/2))}
}catch(e){}})()`;
}
