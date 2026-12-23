import {pageLimitExceeded} from '../js/limits.js';
import {downloadStem} from '../js/storage.js';
const el=id=>document.getElementById(id),mode=document.querySelector('[data-tool]').dataset.tool;
const src=el('src'),run=el('run'),status=el('status'),out=el('output'),link=el('get');
let compiler,epoch=0,url;
function reset(){
 epoch++;out.replaceChildren();status.textContent='';link.hidden=true;
 if(url)URL.revokeObjectURL(url);
}
src.oninput=reset;
function updateName(){
 if(link.dataset.ext)link.download=downloadStem(el('filename').value.trim()||'Document')+'.'+link.dataset.ext;
}
if(el('filename'))el('filename').oninput=updateName;
function offer(data,ext,type){
 url=URL.createObjectURL(data instanceof Blob?data:new Blob([data],{type}));
 link.href=url;link.dataset.ext=ext;link.hidden=false;link.textContent='Download '+ext.toUpperCase();updateName();
}
if(el('upload'))el('upload').onchange=async e=>{
 const file=e.target.files[0];if(!file)return;
 if(file.size>5000000){status.textContent='Select a text file under 5 MB.';return;}
 src.value=await file.text();if(el('filename'))el('filename').value=downloadStem(file.name);
 reset();status.textContent='Opened '+file.name+' · '+src.value.split('\n').length+' lines';
};
if(el('symbols'))for(const symbol of ['alpha','beta','pi','theta','sum','int','infty','leq','geq','neq','times','pm','sqrt{}','frac{}{}']){
 const b=document.createElement('button');b.textContent=({alpha:'α',beta:'β',pi:'π',theta:'θ',sum:'∑',int:'∫',infty:'∞',leq:'≤',geq:'≥',neq:'≠',times:'×',pm:'±','sqrt{}':'√','frac{}{}':'a/b'})[symbol];
 b.title='\\'+symbol;b.onclick=()=>{reset();const start=src.selectionStart;src.setRangeText(b.title+' ',start,src.selectionEnd,'end');src.focus();if(symbol.includes('{'))src.selectionEnd=src.selectionStart=start+symbol.indexOf('{')+2;};el('symbols').append(b);
}
run.onclick=async()=>{
 reset();const id=epoch;let doc;
 try{
  if(!src.value.trim())throw Error('Add some LaTeX first.');
  if(mode==='tex-viewer'){src.select();try{await navigator.clipboard.writeText(src.value);status.textContent='Source copied.';}catch{status.textContent='Source selected. Use Copy on your device.';}return;}
  const eq=!!el('symbols');
  const source=eq?'\\documentclass{article}\n\\usepackage[paperwidth=16cm,paperheight=5cm,margin=4mm]{geometry}\n\\usepackage{amsmath,amssymb}\n\\pagestyle{empty}\n\\begin{document}\n\\['+src.value+'\\]\n\\end{document}':src.value;
  run.disabled=true;status.textContent='Compiling in this tab. The first run downloads the engine and packages.';
  const {LatexCompiler}=await import('../js/compiler.js');
  compiler??=new LatexCompiler();
  const pdf=await import('../vendor/pdf.mjs');
  pdf.GlobalWorkerOptions.workerSrc=new URL('../vendor/pdf.worker.min.mjs',import.meta.url).href;
  const result=await compiler.compile(new Map([['main.tex',source]]),'main.tex',2,'auto');
  if(id!==epoch)return;
  if(result.status!==0||!result.pdf)throw Error(result.log?.match(/!\s*([^\n]+)/)?.[1]||'Unable to compile. Check the log in the full editor.');
  const bytes=new Uint8Array(result.pdf);
  doc=await pdf.getDocument({data:bytes.slice(),isEvalSupported:false,useSystemFonts:true}).promise;
  if(id!==epoch)return;
  if(pageLimitExceeded(doc.numPages))throw Error('Shorten the document to five pages or fewer.');
  status.textContent='Compiled · '+doc.numPages+(doc.numPages===1?' page':' pages');
  if(mode==='latex-to-pdf'){offer(bytes,'pdf','application/pdf');return;}
  if(mode==='latex-to-word'){
   const {parseLatex,buildDocx}=await import('../js/word.js');
   if(id!==epoch)return;
   const parsed=parseLatex(source);
   offer(buildDocx({...parsed,title:el('filename').value}),'docx','application/vnd.openxmlformats-officedocument.wordprocessingml.document');
   status.textContent+=' · Check layout and equations in Word. '+parsed.warnings.join(' ');return;
  }
  if(mode==='latex-to-text'){
   let text='';
   for(let i=1;i<=doc.numPages;i++){
    const data=await (await doc.getPage(i)).getTextContent();
    text+=data.items.map(t=>(t.str||'')+(t.hasEOL?'\n':'')).join('')+'\n\n';
   }
   if(id!==epoch)return;
   const area=document.createElement('textarea');area.readOnly=true;area.rows=7;area.setAttribute('aria-label','Extracted text');area.value=text;out.append(area);
   offer(text,'txt','text/plain;charset=utf-8');return;
  }
  const page=await doc.getPage(1),canvas=document.createElement('canvas'),viewport=page.getViewport({scale:2});
  if(viewport.width*viewport.height>15000000||Math.max(viewport.height,viewport.width)>8200)throw Error('Choose a smaller page size.');
  canvas.width=Math.ceil(viewport.width);canvas.height=Math.ceil(viewport.height);
  await page.render({canvasContext:canvas.getContext('2d'),viewport,background:'white'}).promise;
  if(id!==epoch)return;
  out.append(canvas);
  if(!eq){const jpg=mode==='latex-to-jpg',blob=await new Promise(resolve=>canvas.toBlob(resolve,jpg?'image/jpeg':'image/png',.95));if(!blob)throw Error('Unable to create image.');if(id===epoch)offer(blob,jpg?'jpg':'png',blob.type);}
 }catch(e){if(id===epoch)status.textContent=e.message;}
 finally{run.disabled=false;doc?.destroy();}
};
