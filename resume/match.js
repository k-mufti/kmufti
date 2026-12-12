// "Which resume?": paste a job posting (or send one with the bookmarklet) and get the resume to send,
// how well it covers the posting, and the words it's missing.
import { matchResumes } from './sort.js';
import { latestResumes, versionsOf, ready } from './desk.js';
import { poolWord } from './poolword.js';
import { addCaustic } from './caustics.js';

const $ = (s) => document.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const pct = (x) => Math.round(x * 100) + '%';
let onOpen = () => {};

poolWord($('.mt-title'));   // the heading's letters show the hero's pool

async function run(text) {
  await ready;
  const box = $('#matchResult');
  const resumes = latestResumes();
  box.hidden = false;
  if (!resumes.length) { box.innerHTML = `<p class="mt-empty">No resumes yet. Drop some on the page first.</p>`; return replay(box); }
  if (text.trim().length < 40) { box.innerHTML = `<p class="mt-empty">That’s too short to be a job posting.</p>`; return replay(box); }
  const { ranked, terms } = matchResumes(text, resumes);
  if (!terms) { box.innerHTML = `<p class="mt-empty">Couldn’t find any skills in that posting.</p>`; return replay(box); }
  const [best, ...rest] = ranked;
  const v = versionsOf(best.r).length;
  box.innerHTML = `
    <div class="mr-best">
      <button class="mr-paper" data-open="${best.r.id}"><img src="${best.r.thumb}" alt=""></button>
      <div class="mr-info">
        <span class="mr-kicker mono">SEND THIS ONE</span>
        <span class="mr-name">${esc(best.r.name)}</span>
        <span class="mr-pile mono">${esc(best.r.field)} › ${esc(best.r.sub)}${v > 1 ? ` · v${v}` : ''}</span>
        <span class="mr-score"><span class="mr-num">${pct(best.score)}</span><small class="mono">MATCH</small></span>
        <button class="duo-btn mono" data-open="${best.r.id}">OPEN IT</button>
      </div>
    </div>
    ${best.missing.length ? `<div class="mr-missing"><span class="mr-kicker mono">THE POSTING MENTIONS, YOUR RESUME DOESN’T</span>
      <div class="mr-chips">${best.missing.map((m) => `<span>${esc(m)}</span>`).join('')}</div></div>` : ''}
    ${rest.length ? `<div class="mr-also"><span class="mr-kicker mono">ALSO CLOSE</span>
      ${rest.slice(0, 3).map((x) => `<button data-open="${x.r.id}"><span>${esc(x.r.name)}</span><b class="mono">${pct(x.score)}</b><i class="mr-lane" style="--s:${x.score.toFixed(3)}"><canvas class="caustic" data-duo="1" aria-hidden="true"></canvas></i></button>`).join('')}</div>` : ''}`;
  poolWord(box.querySelector('.mr-num'));                        // the score is a window onto the pool
  box.querySelectorAll('.mr-lane canvas').forEach(addCaustic);   // each runner-up: a lane filled to its score
  box.onclick = (e) => {
    const b = e.target.closest('[data-open]');
    const r = b && resumes.find((x) => x.id === b.dataset.open);
    if (r) onOpen(r);
  };
  replay(box);
}
function replay(box) { box.classList.remove('in'); void box.offsetWidth; box.classList.add('in'); }

// ---------- the bookmarklet ----------
// On a job listing it grabs the posting (your highlighted text if you picked some, otherwise the main
// description on common job sites, otherwise the page), opens this site as a small side window
// and hands the text over with postMessage: no length limit, and nothing ends up in a URL.
function bookmarklet() {
  const site = location.origin + location.pathname;
  const code = `(()=>{
var O=${JSON.stringify(location.origin)},S=${JSON.stringify(site + '#match')};
var sel=String(getSelection()).trim(),t='';
if(sel.length>80)t=sel;else{var q=['.jobs-description__content','.jobs-description','.show-more-less-html__markup','#job-details','[data-automation-id="jobPostingDescription"]','.posting-page','.section-wrapper.page-full-width','.job__description','#content','[class*="jobDescription"]','[class*="job-description"]','main','article','[role=main]'];
for(var i=0;i<q.length&&!t;i++){var e=document.querySelector(q[i]);if(e&&e.innerText.trim().length>200)t=e.innerText;}}
t=(t||document.body.innerText).slice(0,40000);
var w=open(S,'whichresume','popup,width=480,height=820,left='+Math.max(0,screen.availWidth-500)+',top=40');
if(!w){alert('Allow pop-ups on this site to use Which resume?');return;}
var m={type:'which-resume',text:t,title:document.title,url:location.href},n=0;
var k=setInterval(function(){try{w.postMessage(m,O);}catch(x){}if(++n>60)clearInterval(k);},250);
addEventListener('message',function(e){if(e.origin===O&&e.data==='which-resume:got')clearInterval(k);});
})()`;
  return 'javascript:' + encodeURIComponent(code.replace(/\n/g, ''));
}

export function initMatch(open) {
  onOpen = open;
  const ta = $('#jobText');
  $('#matchBtn').addEventListener('click', () => run(ta.value));
  ta.addEventListener('keydown', (e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) run(ta.value); });

  const bm = $('#bookmarklet');
  bm.href = bookmarklet();
  bm.addEventListener('click', (e) => { e.preventDefault(); alert('Drag this button to your bookmarks bar. Then click it while you’re on a job listing.'); });

  // opened by the bookmarklet: a small window that only shows the match
  if (location.hash === '#match') {
    document.body.classList.add('popup');
    $('#desk').hidden = false;
    let last = '';
    addEventListener('message', (e) => {
      if (e.source !== window.opener || e.data?.type !== 'which-resume') return;
      e.source.postMessage('which-resume:got', e.origin);
      if (e.data.text === last) return;
      last = e.data.text;
      ta.value = e.data.text;
      const f = $('#matchFor');
      f.hidden = false; f.textContent = 'FOR: ' + (e.data.title || e.data.url || 'this listing');
      run(e.data.text);
    });
  }
}
