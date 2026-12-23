export function downloadStem(name){
 const clean=String(name||'').replace(/\.(?:pdf|docx?|tex|zip)$/i,'').replace(/[<>:"/\\|?*\x00-\x1f]/g,' ').replace(/\s+/g,' ').trim().slice(0,100).replace(/[. ]+$/,'');
 return clean||'My Resume';
}
export function newId(){return globalThis.crypto?.randomUUID?.()||'resume-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);}
export function makeRecord({id=newId(),name='My Resume',files,activeFile='main.tex',mainFile='main.tex',settings={}}){
 return {id,name:String(name||'My Resume').slice(0,100),files:[...files].map(([n,d])=>[n,typeof d==='string'?d:new Uint8Array(d)]),activeFile,mainFile,settings:{...settings},updatedAt:Date.now()};
}
export class ResumeStore {
 constructor({indexedDB=globalThis.indexedDB,name='tex-studio-resumes-v2'}={}){this.indexedDB=indexedDB;this.name=name;this.queue=Promise.resolve();}
 async open(){
  if(this.connection)return this.connection;
  return new Promise((resolve,reject)=>{const r=this.indexedDB.open(this.name,1);r.onupgradeneeded=()=>{r.result.createObjectStore('resumes',{keyPath:'id'});};r.onerror=()=>reject(r.error);r.onsuccess=()=>{this.connection=r.result;this.connection.onversionchange=()=>{this.connection.close();this.connection=null;};resolve(r.result);};});
 }
 async transaction(mode,callback){const db=await this.open();return new Promise((resolve,reject)=>{const tx=db.transaction('resumes',mode);let result;const req=callback(tx.objectStore('resumes'));if(req)req.onsuccess=()=>{result=req.result;};tx.oncomplete=()=>resolve(result);tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error||new Error('Five saved documents are allowed. Back up and delete one to make space.'));});}
 put(record){const snapshot=structuredClone(record);const work=this.queue.catch(()=>{}).then(()=>this.transaction('readwrite',s=>{
   const exists=s.getKey(snapshot.id);
   exists.onsuccess=()=>{
    if(exists.result!==undefined){s.put(snapshot);return;}
    const size=s.count();
    size.onsuccess=()=>{if(size.result>=5)s.transaction.abort();else s.put(snapshot);};
   };
  }));this.queue=work;return work;}
 async get(id){await this.queue.catch(()=>{});return this.transaction('readonly',s=>s.get(id));}
 async list(){await this.queue.catch(()=>{});const records=await this.transaction('readonly',s=>s.getAll());return records.sort((a,b)=>b.updatedAt-a.updatedAt);}
 remove(id){const work=this.queue.catch(()=>{}).then(()=>this.transaction('readwrite',s=>s.delete(id)));this.queue=work;return work;}
 close(){this.connection?.close();this.connection=null;}
}
