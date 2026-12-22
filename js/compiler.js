import {unzipSync} from '../vendor/fflate.js';
export function chooseEngine(source,requested='auto'){
 if(requested!=='auto')return requested;
 return /\\(?:usepackage(?:\[[^\]]*\])?\{[^}]*\b(?:fontspec|unicode-math)\b|setmainfont|setsansfont|setmonofont|newfontfamily)|\\documentclass(?:\[[^\]]*\])?\{awesome-cv\}|%!\s*TEX\s+program\s*=\s*xelatex/i.test(source)?'xelatex':'pdflatex';
}
class EngineWorker {
 constructor(name){this.name=name;this.missing=new Set();this.loadedBundles=new Set();}
 async load(){
  if(this.ready)return;if(this.loading)return this.loading;
  this.loading=new Promise((resolve,reject)=>{
   const worker=new Worker(new URL(`./engine/${this.name}.js?v=2.1.0`,document.baseURI));this.worker=worker;
   const fail=error=>{clearTimeout(timer);this.close();reject(error instanceof Error?error:new Error(String(error)));};
   const timer=setTimeout(()=>fail('The compiler did not load. Check your connection and try again.'),120000);
   worker.onerror=e=>{if(this.worker!==worker)return;const error=new Error(e.message||'The compiler stopped. Please compile again.');if(!this.ready)fail(error);else{const pending=this.pending;this.close();pending?.reject(error);}};
   worker.onmessage=e=>{if(this.worker!==worker)return;const d=e.data;if(d.cmd==='missing'){this.missing.add(d.name);return;}if(!this.ready){if(d.result==='ok'){clearTimeout(timer);this.ready=true;resolve();}else fail('Could not start the LaTeX engine.');return;}if(d.cmd==='compile'&&this.pending){const p=this.pending;this.pending=null;clearTimeout(p.timer);p.resolve({...d,missing:[...this.missing]});}};
  });return this.loading;
 }
 send(cmd,data={}){this.worker.postMessage({cmd,...data});}
 async run(cmd){await this.load();this.missing.clear();return new Promise((resolve,reject)=>{const limit=this.name==='swiftlatexpdftex'?60000:120000;const timer=setTimeout(()=>{this.close();reject(new Error('Compilation took too long. Large font-heavy resumes may need more memory or a simpler layout.'));},limit);this.pending={resolve,reject,timer};this.send(cmd);});}
 register(id,files,converter=false){if(this.loadedBundles.has(id))return;const selected=converter?Object.fromEntries(Object.entries(files).filter(([n])=>!/\.(?:fmt|sty|cls|clo|ltx|tex|fd)$/i.test(n))):files;this.send('loadbundle',{files:selected});this.loadedBundles.add(id);}
 write(files,mainFile,format){this.send('flushcache');if(format)this.send('writefile',{url:format[0],src:format[1]});const dirs=new Set();for(const [name,data]of files){const parts=name.split('/');parts.pop();let dir='';for(const part of parts){dir=dir?`${dir}/${part}`:part;if(!dirs.has(dir)){this.send('mkdir',{url:dir});dirs.add(dir);}}this.send('writefile',{url:name,src:data});}this.send('setmainfile',{url:mainFile});}
 close(){if(this.pending)clearTimeout(this.pending.timer);this.pending=null;if(this.worker){this.worker.onmessage=null;this.worker.onerror=null;this.worker.terminate();}this.worker=null;this.ready=false;this.loading=null;this.loadedBundles.clear();}
}
export class LatexCompiler {
 constructor(){this.parts=new Map();this.engines=new Map();}
 async manifest(){if(!this.index){const r=await fetch(new URL('./engine/bundles.json',document.baseURI),{cache:'no-cache'});if(!r.ok)throw new Error('Compiler package index is missing. Upload the full engine folder.');this.index=await r.json();}return this.index;}
 async part(id){if(this.parts.has(id))return this.parts.get(id);const index=await this.manifest();const entry=index.bundles[id];if(!entry)throw new Error('Unknown compiler package bundle: '+id);this.onProgress?.('Loading '+entry.label+'…');const r=await fetch(new URL('./engine/'+entry.file+'?v='+entry.sha256.slice(0,12),document.baseURI));if(!r.ok)throw new Error('Could not load '+entry.file+'. Upload the complete engine folder.');const data=unzipSync(new Uint8Array(await r.arrayBuffer()));this.parts.set(id,data);return data;}
 async getWorker(kind){const name={pdflatex:'swiftlatexpdftex',xelatex:'swiftlatexxetex',converter:'swiftlatexdvipdfm'}[kind];let worker=this.engines.get(kind);if(!worker){worker=new EngineWorker(name);this.engines.set(kind,worker);}await worker.load();return worker;}
 async register(worker,id,converter=false){worker.register(id,await this.part(id),converter);}
 async missingBundles(result){const index=await this.manifest();const groups=new Set();for(const name of result.missing||[]){const base=name.split('/').at(-1);for(const n of [base,...['.tfm','.sty','.cls','.tex','.def','.fd','.pfb','.enc','.map','.otf','.ttf','.cfg'].map(ext=>base+ext)]){if(index.files[n]){groups.add(index.files[n]);break;}}}return [...groups];}
 async compile(files,mainFile,passes=2,requested='auto'){
  const source=[...files].filter(([n,d])=>n.endsWith('.tex')&&typeof d==='string').map(([,d])=>d).join('\n');
  // A contents list can move sections after the first pass inserts its entries.
  const passesNeeded=/\\(?:tableofcontents|listoffigures|listoftables)\b/.test(source)?Math.max(3,passes):passes;
  const engine=chooseEngine(source,requested);this.engine=engine;this.onEngine?.(engine);
  if(this.lastEngine&&this.lastEngine!==engine){for(const worker of this.engines.values())worker.close();this.engines.clear();}this.lastEngine=engine;
  const index=await this.manifest(),worker=await this.getWorker(engine);
  await this.register(worker,'base');await this.register(worker,'resume');
  // Preload the usual resume font families together, avoiding failed font-probe passes.
  const presets=[[/\\(?:documentclass(?:\[[^\]]*\])?\{moderncv\})/i,['font-lm','font-tex-gyre','font-fontawesome']], [/\b(?:mathptmx|times)\b/i,['font-times','font-symbol','font-rsfs']], [/\bhelvet\b/i,['font-helvetic']], [/\bfontawesome5\b/i,['font-fontawesome5']], [/\bfontawesome\b/i,['font-fontawesome']], [/\bnewtx(?:text|math)?\b/i,['font-newtx']], [/\bmathpazo\b/i,['font-palatino','font-mathpazo']], [/\b(?:lmodern)\b/i,['font-lm']]];
  const preload=new Set();for(const [pattern,groups]of presets)if(pattern.test(source))for(const group of groups)for(const id of index.groups[group]||[])preload.add(id);
  for(const id of preload)await this.register(worker,id);

  if(engine==='xelatex'){
   await this.register(worker,'xetex');
   // Preload requested named fonts before the engine builds its font family index.
   const wanted=new Set(index.defaultXeBundles||[]);const lower=source.toLowerCase();
   for(const [family,groups]of Object.entries(index.fontFamilies||{}))if(lower.includes(family.toLowerCase()))for(const id of groups)wanted.add(id);
   for(const id of wanted)await this.register(worker,id);
  }
  const formatName=engine==='xelatex'?'swiftlatexxetex.fmt':'swiftlatexpdftex.fmt';const format=[formatName,this.parts.get(engine==='xelatex'?'xetex':'base')[formatName]];
  let result;
  for(let attempt=0;attempt<12;attempt++){
   worker.write(files,mainFile,format);
   for(let i=0;i<passesNeeded;i++){result=await worker.run('compilelatex');if(result.status!==0)break;}
   this.onLog?.(result.log,result.status);if(result.status===0)break;
   const ids=(await this.missingBundles(result)).filter(id=>!worker.loadedBundles.has(id));
   if(!ids.length)break;if(/Engine crashed/i.test(result.log||'')){const previous=[...worker.loadedBundles];worker.close();await worker.load();for(const id of previous)await this.register(worker,id);}for(const id of ids)await this.register(worker,id);
  }
  if(result.status!==0||engine==='pdflatex'){if(result.status!==0&&/Engine crashed/i.test(result.log||''))worker.close();return {...result,engine};}
  const converter=await this.getWorker('converter');for(const id of worker.loadedBundles)await this.register(converter,id,true);
  const xdvName=mainFile.replace(/\.tex$/i,'.xdv');const converterFiles=new Map(files);converterFiles.set(xdvName,new Uint8Array(result.pdf));
  let converted;
  for(let attempt=0;attempt<6;attempt++){
   converter.write(converterFiles,xdvName);converted=await converter.run('compilepdf');if(converted.status===0)break;
   const ids=(await this.missingBundles(converted)).filter(id=>!converter.loadedBundles.has(id));if(!ids.length)break;for(const id of ids)await this.register(converter,id,true);
  }
  return {...converted,log:result.log+'\n'+converted.log,engine};
 }
 close(){for(const worker of this.engines.values())worker.close();this.engines.clear();}
}
