// 书签工具源码。工作台会把它压缩成 javascript: 链接，__HOME__ 换成工作台地址。
(function(){
var H='__HOME__';
function q(s,r){try{return (r||document).querySelector(s)}catch(e){return null}}
function tx(s,r){var e=q(s,r);return e?e.innerText.trim():''}
var host=location.host, ch=/zhipin/.test(host)?'boss':/liepin/.test(host)?'liepin':'other';
var sel=String(window.getSelection()).trim();
var jobs=[];
var detailJd=tx('.job-sec-text')||tx('.job-detail-section .text')||tx('.job-intro-container')||tx('[data-selector=job-intro-content]')||tx('.job-description')||tx('[class*=job-desc]');
var cards=[].slice.call(document.querySelectorAll('.job-card-wrapper,.job-card-box,.job-card-pc-container,.job-list-box li'));
if(cards.length>1&&!detailJd&&!sel){
  cards.forEach(function(c){
    var a=q('a[href*="job_detail"],a[href*="/job/"],a[href*="/a/"]',c);
    jobs.push({title:tx('.job-name,.job-title,.ellipsis-1',c),company:tx('.company-name,.boss-name,.company-name-text',c),city:tx('.job-area,.company-location,.job-dq-box',c),salary:tx('.salary,.job-salary',c),url:a?a.href.split('?')[0]:'',channel:ch});
  });
}else{
  var m=document.title.match(/「(.+?)招聘」_(.+?)招聘/)||[];
  jobs.push({title:tx('.job-banner .name h1')||tx('.job-title')||tx('.name-box .name')||m[1]||tx('h1'),
    company:tx('.sider-company .company-info a[ka=job-detail-company_custompage]')||tx('.company-info .name')||tx('.company-name')||tx('.company-info-container .name')||m[2]||'',
    city:tx('.text-city')||tx('.job-location')||tx('.job-properties span'),salary:tx('.job-banner .salary')||tx('.salary')||tx('.job-salary'),
    jd:sel||detailJd,url:location.href.split('?')[0],channel:ch});
}
jobs=jobs.filter(function(j){return j.title}).slice(0,60).map(function(j){j.jd=(j.jd||'').slice(0,2500);return j});
if(!jobs.length){alert('没认出岗位信息。打开岗位详情页再点，或者先选中岗位描述文字。');return}
window.open(H+'#add='+encodeURIComponent(JSON.stringify(jobs)),'_blank');
})();
