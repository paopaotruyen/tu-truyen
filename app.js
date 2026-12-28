'use strict';
const $ = id => document.getElementById(id);
let books = [], currentBook = null, currentChapter = null, editing = false, fontSize = 22;
let dbPromise;
function openDB(){
  if(!('indexedDB' in window)) return Promise.reject(new Error('Trình duyệt không hỗ trợ IndexedDB'));
  if(dbPromise) return dbPromise;
  dbPromise = new Promise((resolve,reject)=>{
    const req=indexedDB.open('TuTruyenDB',2);
    req.onupgradeneeded=()=>{const db=req.result;if(!db.objectStoreNames.contains('library'))db.createObjectStore('library')};
    req.onsuccess=()=>resolve(req.result); req.onerror=()=>reject(req.error||new Error('Không mở được bộ nhớ'));
  });
  return dbPromise;
}
async function persist(){
  const db=await openDB();
  await new Promise((resolve,reject)=>{const tx=db.transaction('library','readwrite');tx.objectStore('library').put(books,'books');tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error||new Error('Lưu bị hủy'))});
}
async function loadBooks(){
  try {const db=await openDB();const saved=await new Promise((resolve,reject)=>{const tx=db.transaction('library','readonly');const req=tx.objectStore('library').get('books');req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error)});
    if(Array.isArray(saved)) books=saved;
    else {try {const old=JSON.parse(localStorage.getItem('tuTruyenBooks')||'[]');books=Array.isArray(old)?old:[]}catch{books=[]} if(books.length) await persist();}
  } catch(err){console.error(err);alert('Không mở được bộ nhớ truyện: '+err.message)}
  renderBooks();
}
function show(id){['home','detail','reading'].forEach(x=>$(x).classList.toggle('hidden',x!==id))}
function showHome(){show('home');renderBooks()}
function showDetail(){show('detail');renderDetail()}
function uid(){return Math.random().toString(36).slice(2)+Date.now().toString(36)}
function getBook(){return books.find(b=>b.id===currentBook)}
function getChapter(){return getBook()?.chapters.find(c=>c.id===currentChapter)}
function renderBooks(){const q=$('search').value.toLowerCase();$('books').replaceChildren();const list=books.filter(b=>(b.title||'').toLowerCase().includes(q));if(!list.length){const e=document.createElement('div');e.className='empty';e.textContent='Chưa có truyện nào. Nhấn “Nhập truyện” để thêm bản dịch đầu tiên.';$('books').append(e);return}list.forEach(b=>{const d=document.createElement('button');d.className='book';d.innerHTML='<span class="cover">📖</span><strong class="bookname"></strong><span class="meta"></span>';d.querySelector('.bookname').textContent=b.title;d.querySelector('.meta').textContent=(b.chapters||[]).length+' chương · Mở thư viện';d.onclick=()=>{currentBook=b.id;showDetail()};$('books').append(d)})}
function renderDetail(){const b=getBook();if(!b)return;$('bookTitle').textContent=b.title;$('bookMeta').textContent=(b.chapters||[]).length+' chương';$('chapters').replaceChildren();if(!b.chapters?.length){$('chapters').textContent='Chưa có chương. Hãy thêm chương đầu tiên.';return}b.chapters.forEach(c=>{const d=document.createElement('div');d.className='chapter';const left=document.createElement('button');left.className='chapteropen';left.innerHTML='<b></b><span class="small"></span>';left.querySelector('b').textContent=c.title;left.querySelector('.small').textContent=(c.text||'').length.toLocaleString()+' ký tự';left.onclick=()=>openChapter(c.id);const menu=document.createElement('button');menu.textContent='⋯';menu.onclick=()=>chapterMenu(c.id);d.append(left,menu);$('chapters').append(d)})}
async function newBook(){const title=prompt('Tên truyện:');if(!title?.trim())return;books.push({id:uid(),title:title.trim(),chapters:[]});await persist();renderBooks()}
async function renameBook(){const b=getBook();if(!b)return;const title=prompt('Tên truyện',b.title);if(title?.trim()){b.title=title.trim();await persist();renderDetail()}}
async function deleteBook(){if(!confirm('Xóa truyện và toàn bộ chương?'))return;books=books.filter(b=>b.id!==currentBook);await persist();showHome()}
async function chapterMenu(id){const b=getBook(),c=b.chapters.find(x=>x.id===id);const a=prompt('Nhập 1 để đổi tên, 2 để xóa chương:');if(a==='1'){const t=prompt('Tên chương',c.title);if(t?.trim())c.title=t.trim()}else if(a==='2'&&confirm('Xóa chương này?'))b.chapters=b.chapters.filter(x=>x.id!==id);else return;await persist();renderDetail()}
function openChapter(id){currentChapter=id;const c=getChapter();$('chapterTitle').textContent=c.title;$('reader').textContent=c.text||'';$('editor').value=c.text||'';editing=false;$('reader').classList.remove('hidden');$('editor').classList.add('hidden');$('editToggle').textContent='✏️ Chỉnh sửa';show('reading');applyFont()}
function toggleEdit(){editing=!editing;$('reader').classList.toggle('hidden',editing);$('editor').classList.toggle('hidden',!editing);$('editToggle').textContent=editing?'📖 Xem trước':'✏️ Chỉnh sửa';if(!editing){$('reader').textContent=$('editor').value;saveChapter()}}
async function saveChapter(){const c=getChapter();if(!c)return;c.text=editing?$('editor').value:$('reader').textContent;try{await persist();$('saveState').textContent='Đã lưu trên thiết bị'}catch(e){$('saveState').textContent='Lỗi lưu: '+e.message}}
function applyFont(){$('reader').style.fontSize=fontSize+'px';$('editor').style.fontSize=Math.max(16,fontSize-2)+'px'}
function font(n){fontSize=Math.max(16,Math.min(40,fontSize+n));applyFont();localStorage.setItem('tuTruyenFont',fontSize)}
function moveChapter(n){saveChapter().then(()=>{const a=getBook().chapters,i=a.findIndex(c=>c.id===currentChapter),j=i+n;if(j>=0&&j<a.length)openChapter(a[j].id)})}
function prevChapter(){moveChapter(-1)} function nextChapter(){moveChapter(1)}
function openImport(bookId){$('importBook').value=bookId?getBook().title:'';$('importChapter').value='';$('fileInput').value='';$('importStatus').textContent='';$('modal').classList.remove('hidden');$('modalTitle').textContent=bookId?'Thêm chương':'Nhập truyện';$('modal').dataset.book=bookId||''}
function closeModal(){$('modal').classList.add('hidden')}
async function loadScript(src){return new Promise((res,rej)=>{const s=document.createElement('script');s.src=src;s.onload=res;s.onerror=()=>rej(new Error('Không tải được thư viện. Kiểm tra mạng.'));document.head.append(s)})}
async function readFile(f){const ext=f.name.split('.').pop().toLowerCase();if(ext==='txt')return f.text();if(ext==='docx'){if(!window.mammoth)await loadScript('https://cdnjs.cloudflare.com/ajax/libs/mammoth/1.8.0/mammoth.browser.min.js');return (await mammoth.extractRawText({arrayBuffer:await f.arrayBuffer()})).value}if(ext==='epub'){if(!window.JSZip)await loadScript('https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js');const z=await JSZip.loadAsync(await f.arrayBuffer());const container=await z.file('META-INF/container.xml').async('text');const opfPath=(container.match(/full-path="([^"]+)"/)||[])[1];if(!opfPath)throw new Error('EPUB thiếu package.opf');const opf=await z.file(opfPath).async('text');const xml=new DOMParser().parseFromString(opf,'text/xml');const manifest={};xml.querySelectorAll('manifest item').forEach(x=>manifest[x.getAttribute('id')]=x.getAttribute('href'));const ids=[...xml.querySelectorAll('spine itemref')].map(x=>x.getAttribute('idref'));const dir=opfPath.includes('/')?opfPath.slice(0,opfPath.lastIndexOf('/')+1):'';const parts=[];for(const id of ids){const file=z.file(dir+manifest[id]);if(file){const doc=new DOMParser().parseFromString(await file.async('text'),'text/html');parts.push(doc.body?.innerText||doc.documentElement.textContent)}}return parts.join('\n\n')}throw new Error('Định dạng chưa hỗ trợ')}
async function doImport(){const f=$('fileInput').files[0],title=$('importBook').value.trim(),ctitle=$('importChapter').value.trim();if(!title)return alert('Nhập tên truyện trước nhé');if(!f)return alert('Chọn file truyện nhé');$('importStatus').textContent='Đang đọc file...';try{const text=await readFile(f);let b=books.find(x=>x.id===$('modal').dataset.book)||books.find(x=>x.title===title);if(!b){b={id:uid(),title,chapters:[]};books.push(b)}b.chapters.push({id:uid(),title:ctitle||f.name.replace(/\.[^.]+$/,''),text});await persist();closeModal();renderBooks();if(!$('detail').classList.contains('hidden'))renderDetail();alert('Đã nhập chương thành công!')}catch(e){$('importStatus').textContent='Không đọc được file: '+e.message}}
function download(name,blob){const a=document.createElement('a');const url=URL.createObjectURL(blob);a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),2000)}
function safe(s){return s.replace(/[\\/:*?"<>|]/g,'_')}
function exportBook(type){const b=getBook();if(!b)return;const all=b.chapters.map(c=>c.title+'\n\n'+c.text).join('\n\n\n');if(type==='txt')download(safe(b.title)+'.txt',new Blob([all],{type:'text/plain;charset=utf-8'}));else if(type==='docx')exportDocx(b);else exportEpub(b)}
async function exportDocx(b){try{if(!window.docx)await loadScript('https://unpkg.com/docx@8.5.0/build/index.umd.js');const {Document,Packer,Paragraph,TextRun,HeadingLevel}=docx;const children=[];b.chapters.forEach(c=>{children.push(new Paragraph({text:c.title,heading:HeadingLevel.HEADING_1}));c.text.split('\n').forEach(p=>children.push(new Paragraph({children:[new TextRun(p)]})))});download(safe(b.title)+'.docx',await Packer.toBlob(new Document({sections:[{children}]})))}catch(e){alert('Xuất DOCX cần mạng. '+e.message)}}
function esc(s){return String(s).replace(/[&<>\"]/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[x]))}
async function exportEpub(b){try{if(!window.JSZip)await loadScript('https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js');const z=new JSZip();z.file('mimetype','application/epub+zip',{compression:'STORE'});z.folder('META-INF').file('container.xml','<?xml version="1.0"?><container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/></rootfiles></container>');const op=z.folder('OEBPS');let manifest='',spine='',nav='';b.chapters.forEach((c,i)=>{const id='c'+i,fn=id+'.xhtml',body=c.text.split(/\n\n+/).map(p=>'<p>'+esc(p).replace(/\n/g,'<br/>')+'</p>').join('');op.file(fn,'<?xml version="1.0" encoding="utf-8"?><html xmlns="http://www.w3.org/1999/xhtml"><head><title>'+esc(c.title)+'</title></head><body><h1>'+esc(c.title)+'</h1>'+body+'</body></html>');manifest+='<item id="'+id+'" href="'+fn+'" media-type="application/xhtml+xml"/>';spine+='<itemref idref="'+id+'"/>';nav+='<li><a href="'+fn+'">'+esc(c.title)+'</a></li>'});op.file('nav.xhtml','<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops"><head><title>Mục lục</title></head><body><nav epub:type="toc"><h1>'+esc(b.title)+'</h1><ol>'+nav+'</ol></nav></body></html>');manifest+='<item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>';op.file('content.opf','<?xml version="1.0"?><package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="bookid"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:identifier id="bookid">urn:uuid:'+uid()+'</dc:identifier><dc:title>'+esc(b.title)+'</dc:title><dc:language>vi</dc:language></metadata><manifest>'+manifest+'</manifest><spine>'+spine+'</spine></package>');const epubBlob=await z.generateAsync({type:'blob',mimeType:'application/epub+zip'});const epubFile=new File([epubBlob],safe(b.title)+'.epub',{type:'application/epub+zip'});if(navigator.share){try{await navigator.share({files:[epubFile],title:b.title,text:'Mở sách bằng Apple Books'});return}catch(shareError){if(shareError&&shareError.name==='AbortError')return;alert('Safari trên máy này chưa hỗ trợ gửi EPUB trực tiếp sang Sách. Mình đã không tự tải file xuống.');return}}alert('Trình duyệt chưa hỗ trợ chia sẻ tệp trực tiếp sang Sách. Hãy mở TỦ TRUYỆN bằng Safari.')}catch(e){alert('Xuất EPUB cần mạng. '+e.message)}}

function chapterText(c){return (c.title||'')+'\n\n'+(c.text||'')}
async function copyText(text){
 try{if(navigator.clipboard&&window.isSecureContext){await navigator.clipboard.writeText(text);return true}
 const x=document.createElement('textarea');x.value=text;x.style.position='fixed';x.style.opacity='0';document.body.append(x);x.select();const ok=document.execCommand('copy');x.remove();if(!ok)throw Error();return true}
 catch(e){alert('Không sao chép được. Hãy thử lại trên Safari.');return false}
}
async function shareText(text,title){
 if(navigator.share){try{await navigator.share({title:title||'Tủ Truyện',text});return}catch(e){if(e.name==='AbortError')return}}
 if(await copyText(text))alert('Đã sao chép. Mở Ghi chú và dán nội dung nhé.');
}
function splitForCopy(chapters,limit=300000){
 const full=(chapters||[]).map(c=>chapterText(c)).join('\n\n');
 const parts=[];let pos=0;
 while(pos<full.length){
  const maxEnd=Math.min(pos+limit,full.length);
  if(maxEnd===full.length){parts.push(full.slice(pos));break}
  const windowText=full.slice(pos,maxEnd);
  let cut=windowText.lastIndexOf('\n');
  if(cut<limit*.55){
   const sentenceMatches=[...windowText.matchAll(/[.!?。！？…]["'”’）】』」]*[ \t]*(?:\n|$)/g)];
   if(sentenceMatches.length)cut=sentenceMatches[sentenceMatches.length-1].index+sentenceMatches[sentenceMatches.length-1][0].length;
  }
  if(cut<limit*.55){
   const space=windowText.lastIndexOf(' ');
   if(space>limit*.55)cut=space+1;
  }
  if(cut<=0)cut=windowText.length;
  parts.push(full.slice(pos,pos+cut).replace(/\s+$/,''));
  pos+=cut;
  while(pos<full.length&&/^\s/.test(full[pos]))pos++;
 }
 return parts.length?parts:[''];
}
function showCopyParts(chapters,title){
 const parts=splitForCopy(chapters);let modal=$('copyModal');
 if(!modal){modal=document.createElement('div');modal.id='copyModal';modal.className='modal hidden';modal.innerHTML='<div class="dialog"><h3 id="copyTitle"></h3><p class="small">Bạn có thể sao chép nguyên truyện hoặc từng phần (tối đa 300.000 ký tự/phần).</p><button id="copyWholeNow">Sao chép toàn bộ truyện</button><div id="copyPartList"></div><button onclick="closeCopyParts()">Đóng</button></div>';document.body.append(modal)}
 $('copyTitle').textContent=title+' · '+parts.length+' phần';
 const wholeBtn=$('copyWholeNow');wholeBtn.onclick=async()=>{const b=getBook();if(!b)return;if(await copyText(wholeBookText(b)))alert('Đã sao chép toàn bộ truyện')};
 const list=$('copyPartList');list.replaceChildren();
 parts.forEach((part,i)=>{const row=document.createElement('div');row.className='panel';const label=document.createElement('div');label.textContent='Phần '+(i+1)+' · '+part.length.toLocaleString()+' ký tự';const cp=document.createElement('button');cp.textContent='Sao chép';cp.onclick=async()=>{if(await copyText(part))alert('Đã sao chép phần '+(i+1))};const sh=document.createElement('button');sh.textContent='Lưu vào Ghi chú';sh.onclick=()=>shareText(part,title+' · Phần '+(i+1));row.append(label,cp,sh);list.append(row)});
 modal.classList.remove('hidden');
}
function closeCopyParts(){$('copyModal')?.classList.add('hidden')}
function copyCurrentChapter(){const c=getChapter();if(c)showCopyParts([c],c.title)}
function wholeBookText(b){return (b.title||'')+'\n\n'+(b.chapters||[]).map(c=>chapterText(c)).join('\n\n\n')}
async function saveWholeBookToNotes(){
 const b=getBook();if(!b)return;
 const text=wholeBookText(b);
 if(!navigator.share){alert('Trình duyệt này chưa hỗ trợ chuyển trực tiếp. Hãy mở bằng Safari trên iPhone.');return}
 try{await navigator.share({title:b.title||'Tủ Truyện',text})}
 catch(e){if(e.name!=='AbortError')alert('Chưa mở được bảng chia sẻ. Bạn thử lại nhé.')}
}
async function copyWholeBookAll(){const b=getBook();if(b)await copyText(wholeBookText(b))}
function copyWholeBookParts(){const b=getBook();if(b)showCopyParts(b.chapters||[],b.title)}
function copyWholeBook(){
 const b=getBook();if(!b)return;
 let modal=$('copyChoiceModal');
 if(!modal){modal=document.createElement('div');modal.id='copyChoiceModal';modal.className='modal hidden';modal.innerHTML='<div class="dialog"><h3>Sao chép truyện</h3><p>Chọn cách sao chép:</p><button id="copyAllBtn">Sao chép toàn bộ truyện</button><button id="copyChunksBtn">Chia phần (tối đa 300.000 ký tự/phần)</button><button onclick="closeCopyChoice()">Đóng</button></div>';document.body.append(modal);
 $('copyAllBtn').onclick=()=>{closeCopyChoice();copyWholeBookAll()};
 $('copyChunksBtn').onclick=()=>{closeCopyChoice();const book=getBook();if(book)showCopyParts(book.chapters||[],book.title)};
 }
 modal.classList.remove('hidden');
}
function closeCopyChoice(){$('copyChoiceModal')?.classList.add('hidden')}
function copyChapterRange(){const b=getBook();if(!b)return;const n=b.chapters.length;const from=Number(prompt('Từ chương (1–'+n+')','1'));if(!Number.isInteger(from)||from<1||from>n)return;const to=Number(prompt('Đến chương ('+from+'–'+n+')',String(n)));if(!Number.isInteger(to)||to<from||to>n)return;showCopyParts(b.chapters.slice(from-1,to),b.title+' · Chương '+from+'–'+to)}
function searchAllChapters(){
 const b=getBook(),q=$('bookSearch')?.value.trim().toLocaleLowerCase('vi');const box=$('searchResults');if(!b||!box)return;box.replaceChildren();if(!q){box.classList.add('hidden');return}
 let count=0;const results=[];
 (b.chapters||[]).forEach((c,i)=>{const text=c.text||'',low=text.toLocaleLowerCase('vi');let pos=0;while((pos=low.indexOf(q,pos))!==-1){const start=Math.max(0,pos-65),end=Math.min(text.length,pos+q.length+100);results.push({c,i,pos,excerpt:(start?'…':'')+text.slice(start,end).replace(/\n/g,' ') +(end<text.length?'…':'')});pos+=Math.max(1,q.length);if(results.length>=250)break}});
 count=results.length;const heading=document.createElement('div');heading.className='small';heading.textContent=count+' kết quả'+(count>=250?' (đã giới hạn 250)':'');box.append(heading);
 results.forEach(r=>{const btn=document.createElement('button');btn.className='searchhit';const title=document.createElement('b');title.textContent=r.c.title;const excerpt=document.createElement('span');excerpt.textContent=r.excerpt;btn.append(title,excerpt);btn.onclick=()=>{openChapter(r.c.id);$('reader').dataset.search=q;highlightSearch(q)};box.append(btn)});box.classList.toggle('hidden',!count)
}
function highlightSearch(q){const el=$('reader'),text=el.textContent,low=text.toLocaleLowerCase('vi'),needle=q.toLocaleLowerCase('vi'),p=low.indexOf(needle);if(p>=0){const range=document.createRange(),walker=document.createTreeWalker(el,NodeFilter.SHOW_TEXT);let node,offset=0;while(node=walker.nextNode()){if(p>=offset&&p<offset+node.length){range.setStart(node,p-offset);range.setEnd(node,Math.min(node.length,p-offset+q.length));const sel=getSelection();sel.removeAllRanges();sel.addRange(range);break}offset+=node.length}}}

function exportLibrary(){download('tu-truyen-backup.json',new Blob([JSON.stringify(books)],{type:'application/json'}))}
function restoreLibrary(e){const f=e.target.files[0];if(!f)return;const r=new FileReader();r.onload=async()=>{try{const a=JSON.parse(r.result);if(!Array.isArray(a))throw new Error();books=a;await persist();renderBooks();alert('Đã khôi phục thư viện thành công')}catch{alert('File sao lưu không hợp lệ hoặc không lưu được')}};r.readAsText(f)}
window.addEventListener('DOMContentLoaded',()=>{fontSize=Number(localStorage.getItem('tuTruyenFont')||22);show('home');loadBooks();if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js').catch(err=>console.warn('Service worker:',err))});
