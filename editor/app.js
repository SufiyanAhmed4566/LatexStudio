import {pageLimitExceeded} from '../js/limits.js';
import {EditorView,basicSetup,EditorState,Compartment,keymap,indentWithTab,undo,redo,StreamLanguage,stex,oneDark,autocompletion} from '../vendor/editor.js';
import * as pdfjs from '../vendor/pdf.mjs';
const pdfWorker=new URL('./vendor/pdf.worker.min.mjs',document.baseURI).href;
import {zipSync,unzipSync,strToU8,strFromU8} from '../vendor/fflate.js';
import {templates} from '../js/templates.js';
import {icon} from '../js/icons.js';
import {LatexCompiler} from '../js/compiler.js';
import {ResumeStore,makeRecord,newId,downloadStem} from '../js/storage.js';
import {parseLatex,buildDocx,imageParagraph,xml} from '../js/word.js';

pdfjs.GlobalWorkerOptions.workerSrc=pdfWorker;
const $=s=>document.querySelector(s);
const $$=s=>[...document.querySelectorAll(s)];
$$('[data-icon]').forEach(el=>el.insertAdjacentHTML('afterbegin',icon(el.dataset.icon)));
const scope=new URL('.',document.baseURI).pathname;
const storageKey='tex-studio-active-v2:'+scope;
const resumeStore=new ResumeStore({name:'tex-studio-resumes-v2:'+scope});
let currentId=newId(),engineChoice='auto',saveSerial=0;
const compiler=new LatexCompiler();
let files=new Map([['main.tex',(templates.resume_times||templates.resume).source]]),activeFile='main.tex',mainFile='main.tex',projectName='My Resume',revision=0,pdfRevision=-1,pdfBytes=null,pdfDoc=null,compiling=null,recompile=false,autoTimer,saveTimer,zoom='fit',renderToken=0,fontSize=13,dark=false,loadingEditor=false,wordResult;
const textFile=name=>/\.(tex|bib|sty|cls|bst|csv|txt|def|cfg|fd|ltx|clo|map)$/i.test(name);
const safeName=name=>name.length<180&&!name.startsWith('/')&&!name.split('/').some(p=>p==='..'||p==='.'||!p)&&!/[\x00-\x1f\\<>:"|?*]/.test(name);
function showToast(message){$('#toast').textContent=message;$('#toast').classList.remove('hidden');clearTimeout(showToast.timer);showToast.timer=setTimeout(()=>$('#toast').classList.add('hidden'),4000);}
function savedState(text='Saved on this device',ok=true){$('#save-state').innerHTML=(ok?icon('check'):'')+xml(text);}
function modal(title,body){$('#modal-title').textContent=title;$('#modal-body').innerHTML=body;$('#modal').showModal();}
$('#modal-close').onclick=()=>$('#modal').close();$('#modal').onclick=e=>{if(e.target===$('#modal')){const r=e.target.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)e.target.close();}};
function download(data,name,type){const blob=data instanceof Blob?data:new Blob([data],{type});const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);}
function stem(){return downloadStem(projectName);}
function currentRecord(){return makeRecord({id:currentId,name:projectName,files,activeFile,mainFile,settings:{auto:$('#auto-compile').checked,fontSize,dark,engineChoice}});}
function writeDraft(){const record=currentRecord();localStorage.setItem(storageKey,JSON.stringify({...record,files:record.files.filter(([,d])=>typeof d==='string'),fileNames:[...files.keys()]}));return record;}
async function save(){
 const serial=saveSerial,id=currentId;
 try{const record=writeDraft();await resumeStore.put(record);if(id===currentId&&serial===saveSerial)savedState('Saved locally');return true;}
 catch{if(id===currentId)savedState('Not saved · download a backup',false);return false;}
}
function queueSave(){saveSerial++;savedState('Saving…',false);try{writeDraft();}catch{}clearTimeout(saveTimer);saveTimer=setTimeout(save,350);}
function useRecord(record){currentId=record.id;projectName=record.name||'My Resume';files=new Map(record.files);activeFile=record.activeFile;mainFile=record.mainFile;const prefs=record.settings||{};fontSize=prefs.fontSize||14;dark=!!prefs.dark;engineChoice=prefs.engineChoice||'auto';$('#auto-compile').checked=prefs.auto!==false;if(!files.has(mainFile))mainFile=[...files.keys()].find(n=>n.endsWith('.tex'))||'main.tex';if(!files.has(mainFile))files.set(mainFile,(templates.resume_times||templates.resume).source);if(!files.has(activeFile))activeFile=mainFile;}
async function restore(){
 try{
  const draft=JSON.parse(localStorage.getItem(storageKey)||'null');
  if(draft?.id){const previous=await resumeStore.get(draft.id);const merged=new Map(previous?.files||[]);if(draft.fileNames)for(const name of merged.keys())if(!draft.fileNames.includes(name))merged.delete(name);for(const entry of draft.files||[])merged.set(...entry);useRecord({...previous,...draft,files:[...merged]});return;}
  const saved=await resumeStore.list();if(saved.length){useRecord(saved[0]);return;}
  const old=JSON.parse(localStorage.getItem('tex-studio-project-v1')||'null');
  if(old){const restoredFiles=new Map(old.files||[]);try{const db=await new Promise((resolve,reject)=>{const req=indexedDB.open('tex-studio',1);req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});if(db.objectStoreNames.contains('project')){const all=await new Promise((resolve,reject)=>{const req=db.transaction('project').objectStore('project').get('files');req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});for(const [n,d]of all||[])if(typeof d!=='string')restoredFiles.set(n,d);}db.close();}catch{}useRecord({id:'legacy-v1',name:old.name,files:[...restoredFiles],mainFile:old.mainFile,activeFile:old.activeFile,settings:old});await resumeStore.put(currentRecord());}
 }catch{savedState('Storage is unavailable · keep a downloaded backup',false);}
}
await restore();
const incomingSample=new URL(location.href).searchParams.get('example');
let sampleMessage='';
if(incomingSample){
 try{
  const names=await (await fetch('./samples/index.json')).json();
  if(!Object.hasOwn(names,incomingSample))throw Error('Example unavailable. Choose a lesson from Learn.');
  const response=await fetch('./samples/'+incomingSample+'.tex');
  if(!response.ok)throw Error('Example unavailable. Try again later.');
  const source=await response.text();
  const all=await resumeStore.list();
  const existing=all.find(r=>r.files.length===1&&r.files[0][1]===source);
  const example=existing||makeRecord({name:names[incomingSample],files:new Map([['main.tex',source]])});
  if(!existing)await resumeStore.put(example);
  useRecord(example);
 }catch(e){sampleMessage=e.message;}
 history.replaceState(null,'',location.pathname);
}
if(innerWidth<=720)fontSize=Math.max(16,fontSize);
const themeCompartment=new Compartment(),fontCompartment=new Compartment();
const completions=['documentclass','usepackage','begin','end','section','subsection','textbf','textit','emph','item','frac','sqrt','sum','int','includegraphics','label','ref','cite','title','author','maketitle','tableofcontents','newpage','input','caption'];
const baseExtensions=[basicSetup,StreamLanguage.define(stex),EditorView.lineWrapping,keymap.of([indentWithTab,{key:'Mod-Enter',run:()=>{runCompile();return true;}},{key:'Mod-s',run:()=>{save().then(ok=>showToast(ok?'Saved locally.':'Download a backup. Local save failed.'));return true;}}]),autocompletion({override:[context=>{const m=context.matchBefore(/\\[A-Za-z]*/);if(!m)return null;return {from:m.from,options:completions.map(cmd=>({label:'\\'+cmd,type:'keyword'}))};}]}),themeCompartment.of(dark?oneDark:[]),fontCompartment.of(EditorView.theme({'.cm-scroller':{fontSize:fontSize+'px'}})),EditorView.contentAttributes.of({'aria-label':'LaTeX source',spellcheck:'false'}),EditorView.updateListener.of(update=>{
 if(update.selectionSet||update.docChanged){const pos=update.state.selection.main.head,line=update.state.doc.lineAt(pos);$('#cursor-position').textContent=`Ln ${line.number}, Col ${pos-line.from+1}`;}
 if(update.docChanged&&!loadingEditor){files.set(activeFile,update.state.doc.toString());markChanged();updateOutline();updateCount();}
 })];
const editor=new EditorView({state:EditorState.create({doc:typeof files.get(activeFile)==='string'?files.get(activeFile):'',extensions:baseExtensions}),parent:$('#editor')});
function setTheme(value){dark=value;document.documentElement.classList.toggle('dark',dark);editor.dispatch({effects:themeCompartment.reconfigure(dark?oneDark:[])});$('#theme-btn').innerHTML=icon(dark?'sun':'moon');$('#theme-btn').setAttribute('aria-label',dark?'Switch to light theme':'Switch to dark theme');}
setTheme(dark);$('#theme-btn').onclick=()=>{setTheme(!dark);queueSave();};
function markChanged(){revision++;$('#pdf-btn').disabled=true;queueSave();if(pdfDoc){$('#compile-status').innerHTML='<span class="status-dot"></span>Changes to compile';}clearTimeout(autoTimer);if($('#auto-compile').checked)autoTimer=setTimeout(runCompile,1000);}
function updateCount(){const s=typeof files.get(activeFile)==='string'?files.get(activeFile):'';const words=s.replace(/%[^\n]*/g,'').replace(/\\[a-zA-Z]+\*?(?:\[[^\]]*\])?/g,'').match(/[\p{L}\p{N}]+/gu)||[];$('#word-count').textContent=words.length+' words';}
function updateOutline(){
 const s=typeof files.get(activeFile)==='string'?files.get(activeFile):'';const matches=[...s.matchAll(/^[ \t]*\\(chapter|section|subsection|subsubsection)\*?\{([^}]+)\}/gm)];
 $('#outline').innerHTML=matches.length?'':'<span class="empty-outline">Your sections will appear here as you write.</span>';
 matches.forEach(m=>{const b=document.createElement('button');b.textContent=m[2];b.className=m[1].includes('sub')?'sub':'';b.onclick=()=>{editor.dispatch({selection:{anchor:m.index},effects:EditorView.scrollIntoView(m.index,{y:'center'})});editor.focus();setView(innerWidth<620?'editor':'split');};$('#outline').append(b);});
}
function updateTitle(){ $('#project-name').value=projectName;$('#project-label').textContent=projectName;document.title=projectName+' · Online LaTeX editor | My LaTeX Editor';}
function updateFiles(){
 $('#file-list').replaceChildren();
 for(const [name,data]of files){const row=document.createElement('div');row.className='file-row'+(name===activeFile?' active':'');const button=document.createElement('button');button.innerHTML=icon(textFile(name)?'file':'article')+'<span class="file-label"></span>';button.querySelector('span').textContent=name;button.title=name+(name===mainFile?' (main document)':'');button.onclick=()=>openFile(name);row.append(button);
 const del=document.createElement('button');del.className='delete-file';del.setAttribute('aria-label','Remove '+name);del.title='Remove file';del.innerHTML=icon('close');del.disabled=name===mainFile;del.onclick=()=>{files.delete(name);if(activeFile===name)openFile(mainFile);updateFiles();markChanged();};row.append(del);$('#file-list').append(row);}
 $('#active-file').textContent=activeFile;
}
let assetURL;
// Keep the editor configuration and history when switching source files.
const fileStates=new Map();
function showFileData(name,data){
 loadingEditor=true;if(assetURL){URL.revokeObjectURL(assetURL);assetURL=null;}
 if(typeof data==='string'){
  $('.editor-panel').classList.remove('asset-mode');editor.setState(fileStates.get(name)||EditorState.create({doc:data,extensions:baseExtensions}));editor.dispatch({effects:[themeCompartment.reconfigure(dark?oneDark:[]),fontCompartment.reconfigure(EditorView.theme({'.cm-scroller':{fontSize:fontSize+'px'}}))]});
  if(editor.state.doc.toString()!==data)editor.dispatch({changes:{from:0,to:editor.state.doc.length,insert:data}});
 }else{
  $('.editor-panel').classList.add('asset-mode');const el=document.createElement('div');el.id='asset-preview';el.className='asset-preview';const t=document.createElement('p');t.textContent=name+' · '+Math.ceil(data.byteLength/1024)+' KB';el.append(t);if(/\.(png|jpe?g)$/i.test(name)){assetURL=URL.createObjectURL(new Blob([data]));const img=document.createElement('img');img.src=assetURL;img.alt=name;el.prepend(img);}else{const p=document.createElement('p');p.textContent='This file is available to the LaTeX compiler.';el.append(p);}$('#editor').after(el);
 }
 loadingEditor=false;const pos=editor.state.selection.main.head,line=editor.state.doc.lineAt(pos);$('#cursor-position').textContent=`Ln ${line.number}, Col ${pos-line.from+1}`;
}
// Capture configured extensions, then switch documents without rebuilding the UI.
function openFile(name){if(typeof files.get(activeFile)==='string')fileStates.set(activeFile,editor.state);activeFile=name;$('#asset-preview')?.remove();showFileData(name,files.get(name));updateFiles();updateOutline();updateCount();queueSave();};
$('#project-name').oninput=e=>{projectName=e.target.value||'Untitled document';$('#project-label').textContent=projectName;document.title=projectName+' · Online LaTeX editor | My LaTeX Editor';queueSave();};
function setView(view){if(innerWidth<=720&&view==='split')view='editor';$('#main-workspace').dataset.view=view;$$('[data-mobile-view]').forEach(b=>b.classList.toggle('active',b.dataset.mobileView===view));$$('.view-tabs button').forEach(b=>b.classList.toggle('active',b.dataset.view===view));if(view!=='editor'&&pdfDoc)setTimeout(renderPDF,60);}
$$('.view-tabs button').forEach(b=>b.onclick=()=>setView(b.dataset.view));
function notice(message,error=false,busy=false){const el=$('#preview-notice');el.classList.toggle('hidden',!message);el.classList.toggle('error',error);el.innerHTML=(busy?'<span class="spinner"></span>':'')+`<span>${xml(message)}</span>`;}
async function runCompile(){
 clearTimeout(autoTimer);if(compiling){recompile=true;return compiling;}
 const currentRevision=revision;recompile=false;$('#compile-btn').disabled=true;$('#compile-btn').innerHTML='<span class="spinner"></span>Compiling';$('#pdf-btn').disabled=true;$('#compile-status').innerHTML='<span class="spinner"></span> Compiling…';notice(pdfDoc?'Updating your preview…':'Loading the LaTeX engine. The first preview may take a moment.',false,true);
 const snapshot=new Map(files);const start=performance.now();
 compiling=(async()=>{
  try{
   const result=await compiler.compile(snapshot,mainFile,2,engineChoice);$('#compile-log').textContent=result.log||'';
   if(result.status!==0||!result.pdf){const detail=(result.log||'').match(/!\s*(?:LaTeX Error: )?([^\n]+)/)?.[1]||'Check the compiler log for details.';throw new Error(detail);}
   if(currentRevision!==revision){recompile=true;return;}
   const bytes=new Uint8Array(result.pdf);const next=await pdfjs.getDocument({data:bytes.slice(),isEvalSupported:false,useSystemFonts:true}).promise;
   if(currentRevision!==revision){next.destroy();recompile=true;return;}
   if(pageLimitExceeded(next.numPages)){
    const count=next.numPages;next.destroy();renderToken++;pdfDoc?.destroy();pdfDoc=null;pdfBytes=null;pdfRevision=-1;
    $('#pdf-pages').replaceChildren();$('#page-count').textContent=count+' / 5 pages';
    throw Error('This document has '+count+' pages. Shorten it to 5 pages to preview or export. You can still download your source or ZIP.');
   }
   const old=pdfDoc;pdfDoc=next;pdfBytes=bytes;pdfRevision=currentRevision;old?.destroy();
   await renderPDF();notice('');$('#pdf-btn').disabled=false;const seconds=((performance.now()-start)/1000).toFixed(1);$('#compile-status').innerHTML=`<span class="status-dot success"></span>Compiled in ${seconds}s`;
   $('#page-count').textContent=`${pdfDoc.numPages} ${pdfDoc.numPages===1?'page':'pages'}`;$('#log-heading').textContent=/warning|Overfull|Underfull/i.test(result.log)?'Compiled · see typesetting warnings below':'Compilation successful';
  }catch(e){notice(e.message,true);$('#compile-status').innerHTML='<span class="status-dot error"></span>Compile error';$('#compile-log').textContent+='\n'+e.message;$('#log-heading').textContent='Compilation needs attention';}
  finally{$('#compile-btn').disabled=false;$('#compile-btn').innerHTML=icon('play')+'Compile';compiling=null;if(recompile||revision!==currentRevision){const requested=recompile;recompile=false;if(requested||$('#auto-compile').checked)setTimeout(runCompile,100);}}
 })();return compiling;
}
$('#compile-btn').onclick=()=>runCompile();$('#auto-compile').onchange=()=>{queueSave();clearTimeout(autoTimer);if($('#auto-compile').checked)runCompile();};
async function ensurePDF(){if(compiling)await compiling;if(!pdfBytes||pdfRevision!==revision)await runCompile();if(!pdfBytes||pdfRevision!==revision)throw new Error('Check the preview for errors or the five-page limit before downloading.');}
let renderTasks=[];
async function renderPDF(){
 if(!pdfDoc)return;const token=++renderToken;renderTasks.forEach(task=>task.cancel());renderTasks=[];const doc=pdfDoc;const wrap=$('#pdf-pages');wrap.replaceChildren();
 for(let i=1;i<=doc.numPages;i++){
  if(token!==renderToken)return;
  try{const page=await doc.getPage(i);const original=page.getViewport({scale:1});const available=Math.max(170,$('#preview-scroll').clientWidth-(innerWidth<620?26:48));const scale=zoom==='fit'?Math.min(1.3,available/original.width):zoom/100;const viewport=page.getViewport({scale});const dpr=Math.min(devicePixelRatio||1,2);const box=document.createElement('div');box.className='pdf-page';box.style.width=viewport.width+'px';box.style.height=viewport.height+'px';box.setAttribute('aria-label','PDF page '+i);const canvas=document.createElement('canvas');canvas.width=Math.floor(viewport.width*dpr);canvas.height=Math.floor(viewport.height*dpr);canvas.style.width=viewport.width+'px';canvas.style.height=viewport.height+'px';box.append(canvas);const label=document.createElement('span');label.className='pdf-page-label';label.textContent='PAGE '+i;box.append(label);if(token!==renderToken)return;wrap.append(box);const task=page.render({canvasContext:canvas.getContext('2d'),viewport,transform:[dpr,0,0,dpr,0,0]});renderTasks.push(task);await task.promise;}
  catch(e){if(e.name==='RenderingCancelledException'||token!==renderToken)return;showToast('Could not draw a page: '+e.message);}
 }
 $('#zoom-label').textContent=zoom==='fit'?'Fit':zoom+'%';
}
$('#zoom-in').onclick=()=>{zoom=Math.min(200,(zoom==='fit'?75:zoom)+25);renderPDF();};$('#zoom-out').onclick=()=>{zoom=Math.max(25,(zoom==='fit'?75:zoom)-25);renderPDF();};$('#zoom-fit').onclick=()=>{zoom='fit';renderPDF();};
let resizeTimer;new ResizeObserver(()=>{clearTimeout(resizeTimer);resizeTimer=setTimeout(()=>{if(zoom==='fit')renderPDF();},200);}).observe($('#preview-scroll'));
const handle=$('#resize-handle');handle.onpointerdown=e=>{handle.setPointerCapture(e.pointerId);const move=ev=>{const r=$('#panels').getBoundingClientRect();$('.editor-panel').style.width=Math.max(25,Math.min(75,(ev.clientX-r.left)/r.width*100))+'%';};handle.onpointermove=move;handle.onpointerup=()=>{handle.onpointermove=null;};};handle.onkeydown=e=>{if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();const w=$('.editor-panel').getBoundingClientRect().width/$('#panels').clientWidth*100;$('.editor-panel').style.width=Math.max(25,Math.min(75,w+(e.key==='ArrowRight'?3:-3)))+'%';}};
function toggleLog(open){$('#log-panel').classList.toggle('hidden',!open);$('#log-toggle').setAttribute('aria-expanded',String(open));}
$('#log-toggle').onclick=()=>toggleLog($('#log-panel').classList.contains('hidden'));$('#log-close').onclick=()=>toggleLog(false);
$('#undo-btn').onclick=()=>{undo(editor);editor.focus();};$('#redo-btn').onclick=()=>{redo(editor);editor.focus();};
const snippets={bold:s=>`\\textbf{${s||'bold text'}}`,italic:s=>`\\textit{${s||'italic text'}}`,section:s=>`\n\\section{${s||'New section'}}\n`,math:s=>`\n\\[\n  ${s||'E = mc^2'}\n\\]\n`,list:s=>`\n\\begin{itemize}\n  \\item ${s||'Your first point'}\n  \\item Another point\n\\end{itemize}\n`,table:()=>String.raw`
\begin{center}
\begin{tabular}{lc}
\hline
Column 1 & Column 2 \\
\hline
First & Second \\
\hline
\end{tabular}
\end{center}
`};
$$('[data-insert]').forEach(b=>b.onclick=()=>{if(typeof files.get(activeFile)!=='string'){showToast('Open a LaTeX file first.');return;}const s=editor.state.selection.main;const insert=snippets[b.dataset.insert](editor.state.sliceDoc(s.from,s.to));editor.dispatch({changes:{from:s.from,to:s.to,insert},selection:{anchor:s.from+insert.length}});editor.focus();});
$('#export-toggle').onclick=()=>{const open=$('#export-menu').classList.toggle('hidden')===false;$('#export-toggle').setAttribute('aria-expanded',String(open));};
document.addEventListener('click',e=>{if(!e.target.closest('.download-group')&&!e.target.closest('#mobile-export')){$('#export-menu').classList.add('hidden');$('#export-toggle').setAttribute('aria-expanded','false');}});
function expandedSource(name,seen=new Set()){
 if(seen.has(name))return '';seen.add(name);const source=files.get(name);if(typeof source!=='string')return '';
 return source.replace(/\\(?:input|include)\{([^}]+)\}/g,(m,n)=>{const parent=name.includes('/')?name.slice(0,name.lastIndexOf('/')+1):'';const options=[parent+n,parent+n+'.tex',n,n+'.tex'];const found=options.find(x=>files.has(x));return found?expandedSource(found,seen):m;});
}
async function exportFile(format){
 $('#export-menu').classList.add('hidden');$('#export-toggle').setAttribute('aria-expanded','false');
 try{
 if(format==='tex'){const name=activeFile.endsWith('.tex')?activeFile:mainFile;download(files.get(name),stem()+'.tex','text/plain;charset=utf-8');showToast('LaTeX source downloaded.');return;}
 if(format==='zip'){const entries=Object.fromEntries([...files].map(([name,data])=>[name,typeof data==='string'?strToU8(data):data]));entries['tex-studio-project.json']=strToU8(JSON.stringify({name:projectName,mainFile,activeFile,settings:{engineChoice}},null,2));download(zipSync(entries,{level:6}),stem()+'.zip','application/zip');showToast('Project backup downloaded.');return;}
 if(format==='word'){
  await ensurePDF();
  wordResult=parseLatex(expandedSource(mainFile));const warningMarkup=wordResult.warnings.length?`<p>These parts may need adjustment:</p><ul class="warning-list">${wordResult.warnings.map(w=>`<li>${xml(w)}</li>`).join('')}</ul>`:'';
  modal('Download editable Word',`<p>Headings, paragraphs, lists, basic tables and supported equations become editable in Microsoft Word.</p><div class="callout">Word uses its own page layout. Custom LaTeX styling, figures, complex macros and references may need adjustment. For the exact page appearance, choose <strong>Word · PDF layout</strong>.</div>${warningMarkup}<div class="modal-actions"><button class="btn" id="word-cancel">Cancel</button><button class="btn primary" id="word-download">Download .docx</button></div>`);
  $('#word-cancel').onclick=()=>$('#modal').close();$('#word-download').onclick=()=>{download(buildDocx({...wordResult,title:projectName}),stem()+'.docx','application/vnd.openxmlformats-officedocument.wordprocessingml.document');$('#modal').close();showToast('Editable Word document downloaded.');};return;
 }
 await ensurePDF();
 if(format==='pdf'){download(pdfBytes.slice(),stem()+'.pdf','application/pdf');showToast('PDF downloaded.');return;}
 if(format==='word-layout'){
  showToast('Preparing Word pages…');const doc=await pdfjs.getDocument({data:pdfBytes.slice(),isEvalSupported:false}).promise;const images=[],blocks=[];
  try{for(let i=1;i<=doc.numPages;i++){const page=await doc.getPage(i),vp=page.getViewport({scale:1.5}),canvas=document.createElement('canvas');canvas.width=Math.ceil(vp.width);canvas.height=Math.ceil(vp.height);await page.render({canvasContext:canvas.getContext('2d'),viewport:vp}).promise;const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));images.push(new Uint8Array(await blob.arrayBuffer()));blocks.push(imageParagraph(i-1,vp.width,vp.height));canvas.width=canvas.height=1;}download(buildDocx({blocks,images,title:projectName}),stem()+'-layout.docx','application/vnd.openxmlformats-officedocument.wordprocessingml.document');showToast('Word downloaded. Each page preserves the PDF appearance as an image.');}finally{doc.destroy();}
 }
 }catch(e){showToast(e.message);}
}
$('#pdf-btn').onclick=()=>exportFile('pdf');$$('[data-export]').forEach(b=>b.onclick=()=>exportFile(b.dataset.export));
async function activateRecord(record){
 clearTimeout(autoTimer);clearTimeout(saveTimer);revision++;pdfRevision=-1;fileStates.clear();useRecord(record);updateTitle();setTheme(dark);$('#asset-preview')?.remove();showFileData(activeFile,files.get(activeFile));updateFiles();updateOutline();updateCount();$('#pdf-btn').disabled=true;queueSave();runCompile();
}
async function makeResume(templateId,name){if(!await save())throw new Error('Chrome could not save the current resume. Download a backup before creating another.');const template=templates[templateId];const record=makeRecord({name:name.trim()||template.name,files:new Map([['main.tex',template.source]]),settings:{auto:true,fontSize,dark,engineChoice:'auto'}});await resumeStore.put(record);await activateRecord(record);$('#modal').close();}
$('#templates-btn').onclick=async()=>{
 if(!await save()){showToast('Please back up this project before opening a new one.');return;}
 if((await resumeStore.list()).length>=5){await showSaved();return;}
 modal('Create a document',`<p>Your current document stays in Saved. Choose a starting point.</p><div class="field"><label for="new-resume-name">Document name & download filename</label><input id="new-resume-name" value="" maxlength="100" placeholder="Project name"></div><div class="template-grid">${Object.entries(templates).map(([id,t])=>`<button class="template-card" data-template="${id}"><span class="template-symbol">${icon(t.icon)}</span><strong>${xml(t.name)}</strong><small>${xml(t.detail)}</small></button>`).join('')}</div>`);
 $$('[data-template]').forEach(b=>b.onclick=async()=>{b.disabled=true;try{await makeResume(b.dataset.template,$('#new-resume-name').value);}catch(e){showToast(e.message);b.disabled=false;}});
};
async function showSaved(){
 await save();const records=await resumeStore.list().catch(()=>[]);
 modal('Saved documents',`<p>${records.length} of 5 documents saved in this browser. Up to 5 PDF pages each. ${records.length>=5?'Back up and delete one to create another.':''}</p><div class="saved-resume-list">${records.map(r=>`<article class="saved-resume" data-resume-id="${xml(r.id)}"><button class="open-resume" data-open-resume="${xml(r.id)}"><span class="resume-card-icon">${icon('file')}</span><span><strong>${xml(r.name)}</strong><small>${r.id===currentId?'Open now · ':''}${xml(new Date(r.updatedAt).toLocaleString(undefined,{dateStyle:'medium',timeStyle:'short'}))}</small></span></button><button class="icon-btn" data-copy-resume="${xml(r.id)}" aria-label="Duplicate ${xml(r.name)}">${icon('plus')}</button><button class="icon-btn" data-delete-resume="${xml(r.id)}" aria-label="Delete ${xml(r.name)}">${icon('trash')}</button></article>`).join('')}</div><div class="modal-actions"><button class="btn" id="saved-backup">Back up this document</button><button class="btn primary" id="saved-new">New document</button></div><p class="storage-note">Clearing this website’s site data removes saved documents. Use a project ZIP backup to keep a separate copy.</p>`);
 if(records.length>=5){$('#saved-new').disabled=true;$$('[data-copy-resume]').forEach(b=>b.disabled=true);}
 $('#saved-backup').onclick=()=>exportFile('zip');$('#saved-new').onclick=()=>$('#templates-btn').click();
 $$('[data-open-resume]').forEach(b=>b.onclick=async()=>{const record=await resumeStore.get(b.dataset.openResume);if(record){await activateRecord(record);$('#modal').close();}});
 $$('[data-copy-resume]').forEach(b=>b.onclick=async()=>{const r=await resumeStore.get(b.dataset.copyResume);if(r){r.id=newId();r.name=r.name+' (copy)';r.updatedAt=Date.now();try{await resumeStore.put(r);}catch(e){showToast(e.message);}showSaved();}});
 $$('[data-delete-resume]').forEach(b=>b.onclick=async()=>{const record=await resumeStore.get(b.dataset.deleteResume);if(!record)return;modal('Delete saved document?',`<p>Delete <strong>${xml(record.name)}</strong> from this browser? A downloaded backup will stay on your device.</p><div class="modal-actions"><button class="btn" id="delete-cancel">Keep document</button><button class="btn danger" id="delete-confirm">Delete document</button></div>`);$('#delete-cancel').onclick=showSaved;$('#delete-confirm').onclick=async()=>{clearTimeout(saveTimer);if(record.id===currentId){const others=(await resumeStore.list()).filter(r=>r.id!==record.id);const next=others[0]||makeRecord({name:'My Resume',files:new Map([['main.tex',(templates.resume_times||templates.resume).source]])});await activateRecord(next);await save();}await resumeStore.remove(record.id);showSaved();};});
}
$('#saved-btn').onclick=showSaved;
$('#mobile-saved').onclick=showSaved;
async function importFiles(list){
 try{
 const incoming=new Map();for(const file of list){const data=new Uint8Array(await file.arrayBuffer());if(data.byteLength>25*1024*1024)throw new Error('Please keep each uploaded file under 25 MB.');if(file.name.endsWith('.zip')){const entries=unzipSync(data,{filter:entry=>entry.originalSize<=25*1024*1024});let total=0;for(const [name,bytes]of Object.entries(entries)){if(name.endsWith('/')||!safeName(name))continue;total+=bytes.length;if(total>80*1024*1024)throw new Error('The uncompressed project must be under 80 MB.');incoming.set(name,textFile(name)?strFromU8(bytes):bytes);}}else{if(!safeName(file.name))throw new Error('That filename is not supported.');incoming.set(file.name,textFile(file.name)?strFromU8(data):data);}}
 if(!incoming.size)throw new Error('No supported files were found.');
 const texFiles=[...incoming].filter(([n,d])=>n.endsWith('.tex')&&typeof d==='string');const newMain=texFiles.find(([,d])=>d.includes('\\documentclass'))?.[0];
 if(newMain){if(!await save())throw Error('Save a backup before importing.');let metadata;try{metadata=JSON.parse(typeof incoming.get('tex-studio-project.json')==='string'?incoming.get('tex-studio-project.json'):strFromU8(incoming.get('tex-studio-project.json')||new Uint8Array()));}catch{}incoming.delete('tex-studio-project.json');const root=incoming.has(metadata?.mainFile)&&metadata.mainFile.endsWith('.tex')?metadata.mainFile:newMain;
 const record=makeRecord({files:incoming,mainFile:root,activeFile:root,name:metadata?.name||root.split('/').at(-1).slice(0,-4),settings:{auto:true,fontSize,dark,engineChoice:metadata?.settings?.engineChoice||'auto'}});
 await resumeStore.put(record);await activateRecord(record);await save();showToast('Project opened.');return;}else{for(const [n,d]of incoming){files.set(n,d);fileStates.delete(n);}}
 openFile(newMain?mainFile:[...incoming.keys()][0]);updateFiles();markChanged();await save();if(newMain)runCompile();showToast(`${incoming.size} ${incoming.size===1?'file':'files'} opened.`);
 }catch(e){showToast(e.message);}
 $('#file-input').value='';
}
$('#upload-btn').onclick=()=>$('#file-input').click();$('#file-input').onchange=e=>importFiles([...e.target.files]);
$('#add-file').onclick=()=>{modal('Add a file',`<p>Upload an image, bibliography, LaTeX file or a whole project ZIP. A document with a <code>\\documentclass</code> command opens as a new resume; your current one stays saved.</p><button class="btn" id="choose-upload">Upload files</button><div class="field"><label for="new-filename">Or create an empty source file</label><input id="new-filename" value="notes.tex"></div><div class="modal-actions"><button class="btn primary" id="create-file">Create file</button></div>`);$('#choose-upload').onclick=()=>{$('#modal').close();$('#file-input').click();};$('#create-file').onclick=()=>{const name=$('#new-filename').value.trim();if(!safeName(name)||!textFile(name))return showToast('Use a valid filename such as notes.tex.');if(files.has(name))return showToast('A file with that name already exists.');files.set(name,'');openFile(name);markChanged();$('#modal').close();};};
$('#settings-btn').onclick=()=>{modal('Editor settings',`<div class="field"><label for="font-size">Code font size</label><select id="font-size">${[12,13,14,15,16,18,20].map(n=>`<option value="${n}" ${n===fontSize?'selected':''}>${n} px</option>`).join('')}</select></div><div class="field"><label for="main-file-select">Main document</label><select id="main-file-select">${[...files.keys()].filter(n=>n.endsWith('.tex')).map(n=>`<option value="${xml(n)}" ${n===mainFile?'selected':''}>${xml(n)}</option>`).join('')}</select></div><div class="field"><label for="compiler-select">Compiler</label><select id="compiler-select">${[["auto","Automatic (recommended)"],["pdflatex","pdfLaTeX"],["xelatex","XeLaTeX · fontspec / OpenType"]].map(([v,n])=>`<option value="${v}" ${v===engineChoice?"selected":""}>${n}</option>`).join("")}</select></div><p>Automatic mode selects XeLaTeX for fontspec templates. Bundled fonts work on every device. Fonts installed on your phone are not available to the compiler; upload their font files if needed.</p><div class="modal-actions"><button class="btn primary" id="apply-settings">Save settings</button></div>`);$('#apply-settings').onclick=()=>{fontSize=Number($('#font-size').value);editor.dispatch({effects:fontCompartment.reconfigure(EditorView.theme({'.cm-scroller':{fontSize:fontSize+'px'}}))});mainFile=$('#main-file-select').value;engineChoice=$('#compiler-select').value;markChanged();$('#modal').close();};};
function showHelp(){$('#editor-guide').showModal();}
$('#guide-mobile').onclick=showHelp;
$('#help-btn').onclick=showHelp;$('#shortcut-btn').onclick=()=>runCompile();

document.addEventListener('keydown',e=>{if(!e.defaultPrevented&&(e.ctrlKey||e.metaKey)&&e.key==='Enter'){e.preventDefault();runCompile();}if(e.key==='Escape'){$('#export-menu').classList.add('hidden');$('#export-toggle').setAttribute('aria-expanded','false');}});
window.addEventListener('pagehide',()=>{try{writeDraft();}catch{}save();});document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden'){try{writeDraft();}catch{}save();}});
compiler.onProgress=message=>notice(message,false,true);compiler.onEngine=engine=>{$$('.engine-label').forEach(el=>el.textContent=engine==='xelatex'?'XeLaTeX':'pdfLaTeX');};
$$('[data-mobile-view]').forEach(b=>b.onclick=()=>setView(b.dataset.mobileView));$('#mobile-export').onclick=()=>{$('#export-menu').classList.remove('hidden');$('#export-toggle').setAttribute('aria-expanded','true');};$('#mobile-settings').onclick=()=>$('#settings-btn').click();
function showFiles(){modal('Project files',`<div class="mobile-file-list">${[...files.keys()].map(n=>`<button class="btn" data-open-file="${xml(n)}">${icon('file')}${xml(n)}</button>`).join('')}</div><div class="modal-actions"><button class="btn" id="files-upload">Upload files</button><button class="btn primary" id="files-create">Add source file</button></div>`);$$('[data-open-file]').forEach(b=>b.onclick=()=>{openFile(b.dataset.openFile);setView('editor');$('#modal').close();});$('#files-upload').onclick=()=>{$('#modal').close();$('#file-input').click();};$('#files-create').onclick=()=>$('#add-file').click();}
$('#mobile-files-btn').onclick=showFiles;
function viewportHeight(){document.documentElement.style.setProperty('--viewport-height',(window.visualViewport?.height||innerHeight)+'px');}window.visualViewport?.addEventListener('resize',viewportHeight);window.addEventListener('orientationchange',viewportHeight);viewportHeight();if(innerWidth<=720)setView('editor');
updateTitle();updateFiles();updateOutline();updateCount();save();if(typeof files.get(activeFile)!=='string')showFileData(activeFile,files.get(activeFile));
runCompile();

$('#project-name').onkeydown=e=>{if(e.key==='Enter')e.target.blur();};
$('#project-name').onblur=()=>{projectName=$('#project-name').value.trim()||'Untitled document';updateTitle();queueSave();};
$('#active-file').onclick=()=>{
 const before=activeFile;
 const name=prompt('Rename source or asset. Keep its extension and update any references in your source.',before)?.trim();
 if(!name||name===before)return;
 if(!safeName(name)||name.split('.').at(-1)!==before.split('.').at(-1)||files.has(name)){showToast('Use an unused filename with the same extension.');return;}
 const data=files.get(before);files.delete(before);files.set(name,data);fileStates.delete(before);
 if(mainFile===before)mainFile=name;activeFile=name;updateFiles();markChanged();
};
if(sampleMessage)modal('Example could not open','<p>'+xml(sampleMessage)+'</p><p>Your existing document is still open. Use Saved to manage your projects.</p>');
