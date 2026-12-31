let retry=document.getElementById('retry')
retry.onclick=()=>location.reload()
const stuck=setTimeout(failure,45000)
function failure(){
 const stage=document.getElementById('stage')
 if(stage){stage.textContent='加载未完成，请检查网络';retry.hidden=false}
}
import('./app.js?v=2.5').then(app=>app.start()).catch(e=>{console.error(e);failure()}).finally(()=>clearTimeout(stuck))
