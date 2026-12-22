import {zipSync,strToU8} from '../vendor/fflate.js';
import {temml,mml2omml} from '../vendor/word-math.js';
export const xml = s => String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
export function stripComments(s){return s.replace(/(^|[^\\])(?:\\\\)*%[^\n]*/g,m=>m.slice(0,m.indexOf('%')));}
export function group(s,pos){
 while(/\s/.test(s[pos]||'')&&pos<s.length)pos++;
 if(s[pos]!=='{')return {value:'',end:pos};
 const start=++pos;let depth=1;
 for(;pos<s.length;pos++){if(s[pos]==='\\'){pos++;continue;}if(s[pos]==='{')depth++;if(s[pos]==='}'&&!--depth)return {value:s.slice(start,pos),end:pos+1};}
 return {value:s.slice(start),end:pos};
}
const textRun=(text,style={})=>`<w:r><w:rPr>${style.bold?'<w:b/>':''}${style.italic?'<w:i/>':''}${style.code?'<w:rFonts w:ascii="Consolas" w:hAnsi="Consolas"/>':''}${style.color?`<w:color w:val="${xml(style.color)}"/>`:''}</w:rPr><w:t xml:space="preserve">${xml(text)}</w:t></w:r>`;
const sym={LaTeX:'LaTeX',TeX:'TeX',today:new Date().toLocaleDateString('en-GB',{day:'numeric',month:'long',year:'numeric'}),ldots:'…',dots:'…',textendash:'–',textemdash:'—',copyright:'©',textbackslash:'\\',textasciitilde:'~',textasciicircum:'^',quad:'  ',qquad:'    ',hfill:'    '};
function math(tex,warnings,display=false){
 try{
  const mml=temml.renderToString(tex.replace(/\\label\{[^}]*\}/g,''),{displayMode:display,throwOnError:true,trust:false});
  const omml=mml2omml(mml);
  return omml.replace(/^<\?xml[^>]*>/,'');
 }catch(e){warnings.add('Some equations could not be converted; their LaTeX source is included in the Word file.');return textRun(tex,{code:true});}
}
export function inline(s,warnings=new Set(),style={}){
 let out='',buf='';const flush=()=>{if(buf){out+=textRun(buf.replace(/---/g,'—').replace(/--/g,'–').replace(/``|''/g,'"').replace(/~/g,' '),style);buf='';}};
 for(let i=0;i<s.length;){
  if(s[i]==='$'){
   flush();let end=i+1;while(end<s.length&&(s[end]!=='$'||s[end-1]==='\\'))end++;
   if(end<s.length){out+=math(s.slice(i+1,end),warnings);i=end+1;continue;}buf+='$';i++;continue;
  }
  if(s.slice(i,i+2)==='\\('){flush();let end=s.indexOf('\\)',i+2);if(end>=0){out+=math(s.slice(i+2,end),warnings);i=end+2;continue;}}
  if(s[i]==='{'){flush();const g=group(s,i);out+=inline(g.value,warnings,style);i=g.end;continue;}
  if(s[i]==='}') {i++;continue;}
  if(s[i]!=='\\'){buf+=s[i++];continue;}
  flush();i++;
  if(s[i]==='\\'){out+='<w:r><w:br/></w:r>';i++;if(s[i]==='['){const e=s.indexOf(']',i);i=e>=0?e+1:i;}continue;}
  if(/[{}%$&#_ ]/.test(s[i]||'')){buf+=s[i++];continue;}
  const m=/^[A-Za-z]+\*?/.exec(s.slice(i));if(!m){i++;continue;}const cmd=m[0];i+=cmd.length;
  if(cmd in sym){buf+=sym[cmd];continue;}
  if(['textbf','textit','emph','texttt','textrm','textsf','textnormal','underline','mbox','text','textsuperscript','textsubscript'].includes(cmd)){
   const g=group(s,i);out+=inline(g.value,warnings,{...style,bold:cmd==='textbf'||style.bold,italic:['textit','emph'].includes(cmd)||style.italic,code:cmd==='texttt'||style.code});i=g.end;continue;
  }
  if(['bfseries','itshape','ttfamily'].includes(cmd)){style={...style,[{bfseries:'bold',itshape:'italic',ttfamily:'code'}[cmd]]:true};continue;}
  if(['LARGE','Large','large','small','footnotesize','normalsize','centering','noindent','raggedright'].includes(cmd))continue;
  if(cmd==='href'){const g=group(s,i),h=group(s,g.end);out+=inline(h.value,warnings,style)+textRun(` (${g.value})`,style);i=h.end;continue;}
  if(cmd==='url'){const g=group(s,i);out+=textRun(g.value,style);i=g.end;continue;}
  if(['label','vspace','hspace'].includes(cmd)){const g=group(s,i);i=g.end;continue;}
  if(['ref','eqref','cite','footnote'].includes(cmd)){const g=group(s,i);out+=textRun(cmd==='footnote'?` (${g.value})`:`[${g.value}]`,style);i=g.end;warnings.add('References are kept as labels; Word does not recalculate LaTeX references.');continue;}
  if(cmd==='includegraphics'){
   if(s[i]==='['){let e=s.indexOf(']',i);i=e>=0?e+1:i;}const g=group(s,i);i=g.end;out+=textRun(`[Image: ${g.value}]`);warnings.add('Images use a filename placeholder in editable Word. Choose “Word · PDF layout” to preserve images and exact layout.');continue;
  }
  warnings.add(`Unsupported command \\${cmd} may need adjustment in Word.`);
  out+=textRun(`\\${cmd}`,style);
 }
 flush();return out;
}
const p=(content,style='',center=false)=>`<w:p><w:pPr>${style?`<w:pStyle w:val="${style}"/>`:''}${center?'<w:jc w:val="center"/>':''}<w:spacing w:after="160"/></w:pPr>${content}</w:p>`;
export function parseLatex(source){
 const warnings=new Set();let src=stripComments(source);const meta={};
 for(const key of ['title','author','date']){const m=new RegExp('\\\\'+key+'\\s*\\{').exec(src);if(m)meta[key]=group(src,m.index+m[0].length-1).value;}
 const match=/\\begin\{document\}/.exec(src);if(match)src=src.slice(match.index+match[0].length).split('\\end{document}')[0];
 else warnings.add('No document environment was found. The whole source was converted.');
 const blocks=[];let para='';const add=()=>{if(para.trim())blocks.push(p(inline(para.trim().replace(/\s*\n\s*/g,' '),warnings)));para='';};
 let i=0;const list=[];let centered=false;
 while(i<src.length){
  const rem=src.slice(i);
  let m;
  if((m=/^\\(chapter|section|subsection|subsubsection|paragraph)(\*)?\s*/.exec(rem))){add();const g=group(src,i+m[0].length);blocks.push(p(inline(g.value,warnings),{chapter:'Heading1',section:'Heading1',subsection:'Heading2',subsubsection:'Heading3',paragraph:'Heading3'}[m[1]]));i=g.end;continue;}
  if(rem.startsWith('\\maketitle')){add();if(meta.title)blocks.push(p(inline(meta.title,warnings),'Title',true));if(meta.author)blocks.push(p(inline(meta.author,warnings),'Subtitle',true));if(meta.date!=='' )blocks.push(p(inline(meta.date??'\\today',warnings),'',true));i+=10;continue;}
  if((m=/^\\(?:newpage|clearpage|pagebreak)\b/.exec(rem))){add();blocks.push(p('<w:r><w:br w:type="page"/></w:r>'));i+=m[0].length;continue;}
  if(rem.startsWith('\\tableofcontents')){add();blocks.push(p(textRun('Contents'),'Heading1'));blocks.push(p(textRun('Update the table of contents in Word after editing.')));warnings.add('The Word contents page must be recreated or updated in Word.');i+=16;continue;}
  if((m=/^\\begin\{(equation\*?|align\*?|gather\*?|displaymath)\}/.exec(rem))){add();const end=`\\end{${m[1]}}`;let e=src.indexOf(end,i+m[0].length);if(e<0)e=src.length;let tex=src.slice(i+m[0].length,e);if(m[1].startsWith('align'))tex=`\\begin{aligned}${tex}\\end{aligned}`;blocks.push(p(math(tex,warnings,true),'',true));i=e+end.length;continue;}
  if(rem.startsWith('\\[')||rem.startsWith('$$')){add();let opener=rem.slice(0,2),closer=opener==='$$'?'$$':'\\]';let e=src.indexOf(closer,i+2);if(e<0)e=src.length;blocks.push(p(math(src.slice(i+2,e),warnings,true),'',true));i=e+2;continue;}
  if((m=/^\\begin\{(?:tabular|tabularx|longtable)\}/.exec(rem))){
   add();let q=i+m[0].length;const g=group(src,q);q=g.end;if(rem.startsWith('\\begin{tabularx}'))q=group(src,q).end;
   let e=src.indexOf('\\end{',q);if(e<0)e=src.length;
   const rows=src.slice(q,e).replace(/\\(?:toprule|midrule|bottomrule|hline)\b/g,'').replace(/\\cline\{[^}]*\}/g,'').split(/\\\\(?:\[[^\]]*\])?/).map(x=>x.trim()).filter(Boolean);
   blocks.push(`<w:tbl><w:tblPr><w:tblW w:w="5000" w:type="pct"/><w:tblBorders>${['top','left','bottom','right','insideH','insideV'].map(x=>`<w:${x} w:val="single" w:sz="4" w:color="D1D5DB"/>`).join('')}</w:tblBorders></w:tblPr>${rows.map((row,n)=>`<w:tr>${row.split(/(?<!\\)&/).map(cell=>`<w:tc><w:tcPr><w:tcW w:w="0" w:type="auto"/>${n===0?'<w:shd w:fill="EFF6FF"/>':''}</w:tcPr>${p(inline(cell.trim(),warnings,{bold:n===0}))}</w:tc>`).join('')}</w:tr>`).join('')}</w:tbl>`);
   const end=/^\\end\{[^}]+\}/.exec(src.slice(e));i=e+(end?.[0].length||0);continue;
  }
  if((m=/^\\(begin|end)\{(itemize|enumerate|center|abstract|quote|figure|table)\}(?:\[[^\]]*\])?/.exec(rem))){
   add();const start=m[1]==='begin',env=m[2];if(['itemize','enumerate'].includes(env)){if(start)list.push({type:env,n:0});else list.pop();}
   if(env==='center')centered=start;
   if(env==='abstract'&&start)blocks.push(p(textRun('Abstract',{bold:true}),'',true));
   i+=m[0].length;continue;
  }
  if((m=/^\\item(?:\[([^\]]*)\])?\s*/.exec(rem))){add();const l=list.at(-1);if(l)l.n++;para=(m[1]||(l?.type==='enumerate'?`${l.n}.`:'•'))+' ';i+=m[0].length;continue;}
  if(rem.startsWith('\n\n')||rem.startsWith('\\par\n')){add();i+=rem.startsWith('\n')?2:5;continue;}
  para+=src[i++];
 }
 add();return {blocks,warnings:[...warnings],meta};
}
const NS='xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:m="http://schemas.openxmlformats.org/officeDocument/2006/math" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"';
export function buildDocx({blocks,title='Document',images=[]}){
 const sect='<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1417" w:right="1417" w:bottom="1417" w:left="1417"/></w:sectPr>';
 const doc=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document ${NS}><w:body>${blocks.join('')}${sect}</w:body></w:document>`;
 const styles=`<?xml version="1.0" encoding="UTF-8"?><w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Cambria" w:hAnsi="Cambria"/><w:sz w:val="22"/></w:rPr></w:rPrDefault></w:docDefaults>${[['Normal',22],['Title',40],['Subtitle',26],['Heading1',30],['Heading2',26],['Heading3',24]].map(([name,size])=>`<w:style w:type="paragraph" w:styleId="${name}"${name==='Normal'?' w:default="1"':''}><w:name w:val="${name}"/><w:basedOn w:val="Normal"/><w:pPr>${name.startsWith('Heading')?`<w:keepNext/><w:outlineLvl w:val="${Number(name.at(-1))-1}"/>`:''}</w:pPr><w:rPr><w:sz w:val="${size}"/>${name.startsWith('Heading')?'<w:b/>':''}</w:rPr></w:style>`).join('')}</w:styles>`;
 const files={
 '[Content_Types].xml':strToU8(`<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>`),
 '_rels/.rels':strToU8('<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>'),
 'word/document.xml':strToU8(doc),'word/styles.xml':strToU8(styles),
 'word/_rels/document.xml.rels':strToU8(`<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="styles" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>${images.map((_,i)=>`<Relationship Id="image${i+1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/page${i+1}.png"/>`).join('')}</Relationships>`),
 'docProps/core.xml':strToU8(`<?xml version="1.0"?><cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>${xml(title)}</dc:title><dc:creator>TeX Studio</dc:creator></cp:coreProperties>`)
 };
 images.forEach((bytes,i)=>files[`word/media/page${i+1}.png`]=bytes);
 return zipSync(files,{level:6});
}
export function imageParagraph(index,width,height){
 const w=5760000,h=Math.round(w*height/width);
 return `<w:p><w:pPr><w:spacing w:before="0" w:after="0"/>${index>0?'<w:pageBreakBefore/>':''}</w:pPr><w:r><w:drawing><wp:inline><wp:extent cx="${w}" cy="${h}"/><wp:docPr id="${index+1}" name="Page ${index+1}"/><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic><pic:nvPicPr><pic:cNvPr id="${index+1}" name="Page ${index+1}"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="image${index+1}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${w}" cy="${h}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>`;
}
