const byId=id=>document.getElementById(id);
byId('menu').onclick=()=>byId('menu').setAttribute('aria-expanded',byId('nav').classList.toggle('show'));
for(const b of document.querySelectorAll('[data-demo]'))b.onclick=()=>{
 for(const el of document.querySelectorAll('[data-demo]')){
  el.setAttribute('aria-pressed',b===el);byId(el.dataset.demo).hidden=el!==b;
 }
};
for(const copyButton of document.querySelectorAll('[data-copy]')){
if(copyButton)copyButton.onclick=async()=>{
 const source=byId(copyButton.dataset.copy||'source');
 try{await navigator.clipboard.writeText(source.textContent);copyButton.textContent='Copied';}
 catch{const r=document.createRange();r.selectNodeContents(source);getSelection().removeAllRanges();getSelection().addRange(r);copyButton.textContent='Selected · copy now';}
 setTimeout(()=>copyButton.textContent=copyButton.dataset.copy?'Copy changes':'Copy code',2200);
};
}
const search=byId('search');
let index;
if(search)search.oninput=async()=>{
 const q=search.value.toLowerCase().trim(), matches=byId('matches');
 let count=0;
 const check=s=>q.split(/\s+/).every(word=>s.toLowerCase().includes(word));
 if(matches){
  matches.replaceChildren();matches.hidden=!q;byId('popular').hidden=!!q;
  byId('result-title').textContent=q?'Search results':'Where to start';
  if(q){
   try{index??=await (await fetch('assets/search.json')).json();}catch{byId('found').textContent='Search unavailable. Browse the sections above.';return;}
   if(q!==search.value.toLowerCase().trim())return;
   matches.replaceChildren();
   for(const item of index.filter(item=>check(item.join(' ')))){
    const a=document.createElement('a');a.className='card';a.href=item[0];
    for(const [tag,t]of [['small',item[2]],['strong',item[1]],['p',item[3]]]){
     const el=document.createElement(tag);el.textContent=t;a.append(el);
    }
    matches.append(a);count++;
   }
  }
 }else{
  for(const card of document.querySelectorAll('.card')){card.hidden=!check(card.textContent+' '+card.getAttribute('href'));if(!card.hidden)count++;}
 }
 byId('found').textContent=q?(count?count+' found':'No matches. Try a different word.'):'';
};
