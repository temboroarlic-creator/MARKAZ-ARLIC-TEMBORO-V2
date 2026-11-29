(function(){
  "use strict";
  const ROOT=document.getElementById("root");
  if(!ROOT)return;
  const CFG=window.MARKAZ_LIBRARY_CONFIG||{};
  const ADMIN_URL=/^https:\/\/script\.google\.com\//.test(CFG.adminUrl||"")?CFG.adminUrl:"";
  const CATALOG_URL=/^https:\/\/script\.google\.com\//.test(CFG.catalogUrl||"")?CFG.catalogUrl:"";
  const CATALOG_CACHE="markaz_katalog_drive_v1";
  let activeView="public";
  let refs=[], categories=[], settings={title:"Kumpulan Referensi Mengajar",description:"Pusat bahan ajar, modul, buku, dan referensi pembelajaran Markaz Lughoh Temboro.",layout:"grid"};
  let activeCategory="all", searchTerm="", toastTimer=null, sourceNote="";
  const $=(sel,base=document)=>base.querySelector(sel);
  const esc=(v)=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const icon=(name)=>({
    book:'<svg class="mdl-icon" viewBox="0 0 24 24"><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v17H6.5A2.5 2.5 0 0 1 4 17.5zM4 6h13M8 8.5h8M8 12h8"/></svg>',
    pdf:'<svg class="mdl-icon" viewBox="0 0 24 24"><path d="M6 3h8l5 5v13H6zM14 3v5h5M8 15h2a1.5 1.5 0 0 0 0-3H8v6m5 0v-6h1.5a3 3 0 0 1 0 6H13m5-6v6m0-6h3m-3 3h2"/></svg>',
    close:'<svg class="mdl-icon" viewBox="0 0 24 24"><path d="m6 6 12 12M18 6 6 18"/></svg>',
    search:'<svg class="mdl-icon" viewBox="0 0 24 24"><circle cx="10.8" cy="10.8" r="6.8"/><path d="m16 16 5 5"/></svg>',
    upload:'<svg class="mdl-icon" viewBox="0 0 24 24"><path d="M12 16V3m-5 5 5-5 5 5M4 15v5h16v-5"/></svg>',
    settings:'<svg class="mdl-icon" viewBox="0 0 24 24"><path d="M12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7Z"/><path d="m19.4 15 .1.1 1.1.9-1.5 2.6-1.4-.5a7.8 7.8 0 0 1-1.5.9l-.2 1.5h-3l-.3-1.5a7.8 7.8 0 0 1-1.5-.9l-1.4.5-1.5-2.6 1.1-.9a7.5 7.5 0 0 1 0-1.8l-1.1-.9 1.5-2.6 1.4.5a7.8 7.8 0 0 1 1.5-.9l.3-1.5h3l.2 1.5a7.8 7.8 0 0 1 1.5.9l1.4-.5 1.5 2.6-1.1.9a7.5 7.5 0 0 1 0 1.8Z"/></svg>',
    star:'<svg class="mdl-icon" viewBox="0 0 24 24"><path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-3-5.6 3 1.1-6.2L3 9.6l6.2-.9z"/></svg>',
    list:'<svg class="mdl-icon" viewBox="0 0 24 24"><path d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01"/></svg>',
    grid:'<svg class="mdl-icon" viewBox="0 0 24 24"><rect x="3" y="3" width="8" height="8" rx="2"/><rect x="13" y="3" width="8" height="8" rx="2"/><rect x="3" y="13" width="8" height="8" rx="2"/><rect x="13" y="13" width="8" height="8" rx="2"/></svg>',
    logout:'<svg class="mdl-icon" viewBox="0 0 24 24"><path d="M10 4H5v16h5M14 8l4 4-4 4m4-4H9"/></svg>',
    folder:'<svg class="mdl-icon" viewBox="0 0 24 24"><path d="M3 6a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg>'
  }[name]||"");
  function toast(message){
    let el=$("#mdl-toast");
    if(!el){el=document.createElement("div");el.id="mdl-toast";el.className="mdl-toast";document.body.appendChild(el);}
    el.textContent=message;el.classList.add("show");clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove("show"),2600);
  }
  function bytes(n){if(!n)return"Ukuran belum tersedia";const units=["B","KB","MB","GB"];let i=0,v=n;while(v>=1024&&i<3){v/=1024;i++;}return v.toFixed(i?1:0)+" "+units[i];}
  function dateLabel(v){try{return new Intl.DateTimeFormat("id-ID",{day:"numeric",month:"short",year:"numeric"}).format(new Date(v));}catch{return"";}}
  // Huruf Arab (dan harakatnya) dipertahankan agar ID buku/kategori tidak kosong atau bentrok.
  function slugify(v){return String(v||"").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").normalize("NFC").replace(/[^\p{L}\p{M}\p{N}]+/gu,"-").replace(/^-|-$/g,"");}
  // ---- Sumber buku: katalog Google Drive (Apps Script). Cadangan: salinan terakhir, lalu data/books.json ----
  const GH_CACHE="markaz_books_gh_v1";
  async function discoverGithub(repo){
    // Tambahan: PDF yang baru diunggah ke folder books/ tapi belum didaftarkan tetap muncul (hanya di *.github.io / bila githubRepo diisi).
    try{
      let slug=(repo||"").trim();
      if(!slug&&/\.github\.io$/.test(location.hostname)){
        const owner=location.hostname.split(".")[0];
        const first=location.pathname.split("/").filter(Boolean)[0];
        slug=owner+"/"+(first&&!/\.html?$/.test(first)?first:owner+".github.io");
      }
      if(!slug)return [];
      let items=null;
      try{const c=JSON.parse(localStorage.getItem(GH_CACHE)||"null");if(c&&c.repo===slug&&Date.now()-c.t<600000)items=c.items;}catch(e){}
      if(!items){
        const ctl=new AbortController();const timer=setTimeout(()=>ctl.abort(),4000);
        const res=await fetch("https://api.github.com/repos/"+slug+"/contents/books",{signal:ctl.signal,headers:{Accept:"application/vnd.github+json"}});
        clearTimeout(timer);
        if(!res.ok)return [];
        const data=await res.json();
        items=(Array.isArray(data)?data:[]).filter(f=>f.type==="file"&&/\.pdf$/i.test(f.name)).map(f=>({name:f.name,path:f.path,size:f.size}));
        try{localStorage.setItem(GH_CACHE,JSON.stringify({repo:slug,t:Date.now(),items}));}catch(e){}
      }
      return items;
    }catch(e){return [];}
  }
  function driveId(v){
    if(!v)return "";const s=String(v).trim();
    const m=s.match(/\/d\/([A-Za-z0-9_-]{10,})/)||s.match(/[?&]id=([A-Za-z0-9_-]{10,})/);
    return m?m[1]:(/^[A-Za-z0-9_-]{10,}$/.test(s)?s:"");
  }
  function coverUrl(v){
    const id=/(drive|docs)\.google\.com/.test(v||"")||/^[A-Za-z0-9_-]{25,}$/.test(v||"")?driveId(v):"";
    return id?"https://drive.google.com/thumbnail?id="+id+"&sz=w600":String(v||"");
  }
  async function fetchCatalog(){
    const ctl=new AbortController();const timer=setTimeout(()=>ctl.abort(),10000);
    try{
      const res=await fetch(CATALOG_URL,{signal:ctl.signal,cache:"no-store"});
      if(!res.ok)throw new Error("Katalog tidak dapat dihubungi.");
      const j=await res.json();
      if(!j||j.ok!==true||!Array.isArray(j.books))throw new Error("Jawaban katalog tidak sesuai.");
      try{localStorage.setItem(CATALOG_CACHE,JSON.stringify({url:CATALOG_URL,data:j}));}catch(e){}
      return j;
    }finally{clearTimeout(timer);}
  }
  async function loadBookData(){
    sourceNote="";
    if(CATALOG_URL){
      try{return {data:await fetchCatalog(),fromDrive:true};}catch(e){
        try{
          const c=JSON.parse(localStorage.getItem(CATALOG_CACHE)||"null");
          if(c&&c.url===CATALOG_URL){sourceNote="Katalog Drive belum dapat dihubungi. Menampilkan daftar yang terakhir tersimpan.";return {data:c.data,fromDrive:true};}
        }catch(_){}
        sourceNote="Katalog Drive belum dapat dihubungi. Menampilkan daftar cadangan.";
      }
    }
    const res=await fetch("data/books.json",{cache:"no-cache"});
    if(!res.ok)throw new Error("File data/books.json tidak ditemukan.");
    return {data:await res.json(),fromDrive:false};
  }
  async function loadLibrary(){
    const {data:j,fromDrive}=await loadBookData();
    if(j.settings)settings={...settings,...j.settings};
    const baseName=p=>{const n=String(p||"").split("/").pop();try{return decodeURIComponent(n).toLowerCase();}catch(e){return n.toLowerCase();}};
    const used=new Set();
    const unique=id=>{let out=id,n=2;while(used.has(out))out=id+"-"+(n++);used.add(out);return out;};
    // Entri tanpa link file yang sah (mis. link folder) dilewati.
    const list=(j.books||[]).filter(b=>b&&(b.file||driveId(b.drive))&&b.published!==false).map((b,i)=>({
      id:unique(String(b.id||slugify(b.title||b.file||b.drive)||("buku-"+i))),
      title:b.title||String(b.file||("Buku "+(i+1))).split("/").pop().replace(/\.pdf$/i,"").replace(/[_-]+/g," "),
      description:b.description||"",
      category_id:slugify(b.category||"Umum")||"umum",category:{name:b.category||"Umum"},
      marhalah:b.marhalah||"",subject:b.subject||"",cover_url:coverUrl(b.cover),
      file_path:b.file||"",drive_id:driveId(b.drive),ftype:String(b.type||String(b.file||"pdf").split(".").pop()||"pdf").toLowerCase(),file_size:Number(b.size)||0,is_featured:!!b.featured,sort_order:Number(b.order)||0
    }));
    // Pencarian otomatis folder books/ hanya untuk mode cadangan, agar buku yang disembunyikan admin tidak muncul lagi.
    if(!fromDrive){
      const known=new Set(list.map(r=>baseName(r.file_path)));
      const found=await discoverGithub(settings.githubRepo);
      found.forEach(f=>{
        if(known.has(f.name.toLowerCase()))return;
        list.push({id:unique("gh-"+f.name),title:f.name.replace(/\.pdf$/i,"").replace(/[_-]+/g," "),description:"",
          category_id:"umum",category:{name:"Umum"},marhalah:"",subject:"",cover_url:"",drive_id:"",ftype:"pdf",
          file_path:f.path.split("/").map(encodeURIComponent).join("/"),file_size:f.size||0,is_featured:false,sort_order:9999});
      });
    }
    list.sort((a,b)=>(b.is_featured-a.is_featured)||(a.sort_order-b.sort_order)||a.title.localeCompare(b.title,"id"));
    refs=list;
    const names=[...(j.categories||[]),...list.map(r=>r.category.name)];
    const seen=new Set();categories=[];
    names.forEach(n=>{const s=slugify(n);if(s&&!seen.has(s)){seen.add(s);categories.push({id:s,name:n});}});
    if(activeCategory!=="all"&&!seen.has(activeCategory))activeCategory="all";
  }
  function ensureShell(){
    if($("#mdl-backdrop"))return;
    const el=document.createElement("div");
    el.id="mdl-backdrop";el.className="mdl-backdrop";el.hidden=true;
    el.innerHTML='<section class="mdl-window" role="dialog" aria-modal="true" aria-label="Markaz Digital Library"><header class="mdl-header"><div class="mdl-brand"><div class="mdl-brand-mark">'+icon("book")+'</div><div><div class="mdl-brand-title">MARKAZ DIGITAL LIBRARY</div><div class="mdl-brand-sub">Pusat Referensi Mengajar · Markaz Lughoh Temboro</div></div></div><div class="mdl-header-actions">'+(ADMIN_URL?'<button class="mdl-btn mdl-btn-soft" data-action="admin-login" type="button">Superadmin</button>':"")+'<button class="mdl-icon-btn" data-action="close" type="button" aria-label="Tutup">'+icon("close")+'</button></div></header><main class="mdl-content" id="mdl-content"></main><footer class="mdl-footer">Markaz Lughoh Temboro · Digital Library · Akses referensi publik</footer></section>';
    document.body.appendChild(el);
    el.addEventListener("click",handleClick);
    el.addEventListener("input",handleInput);
    el.addEventListener("change",handleChange);
    el.addEventListener("keydown",e=>{if(e.key==="Escape")closeLibrary();});
    el.addEventListener("click",e=>{if(e.target===el)closeLibrary();});
  }
  function openLibrary(){
    ensureShell();activeView="public";activeCategory="all";searchTerm="";
    const el=$("#mdl-backdrop");el.hidden=false;document.body.style.overflow="hidden";
    document.documentElement.classList.add("mdl-page-open");placePage();
    requestAnimationFrame(()=>{el.classList.add("mdl-open");placePage();});
    renderPublic();
  }
  // Mode halaman: area Referensi berada di antara header aplikasi dan menu bawah (keduanya tetap terlihat).
  function placePage(){
    const el=$("#mdl-backdrop");if(!el)return;
    const hdr=$("header.sticky",ROOT),dock=$(".ios-glass-dock",ROOT);
    const top=hdr?Math.max(0,Math.round(hdr.getBoundingClientRect().bottom)):0;
    const bottom=dock?Math.max(0,Math.round(window.innerHeight-dock.getBoundingClientRect().top)):0;
    el.style.setProperty("--mdl-top",top+"px");el.style.setProperty("--mdl-bottom",bottom+"px");
  }
  function closeLibrary(){
    const el=$("#mdl-backdrop");if(!el)return;
    el.classList.remove("mdl-open");document.body.style.overflow="";
    document.documentElement.classList.remove("mdl-page-open");
    el.hidden=true;
  }
  function modalContent(){return $("#mdl-content");}
  function renderPublic(){
    activeView="public";
    const c=modalContent();if(!c)return;
    c.innerHTML='<div class="mdl-intro"><div><div class="mdl-eyebrow">MARKAZ DIGITAL LIBRARY</div><h2 class="mdl-h2">'+esc(settings.title)+'</h2><div class="mdl-subtitle">'+esc(settings.description)+'</div></div><div class="mdl-header-actions"><button class="mdl-btn mdl-btn-soft" data-action="layout-grid" title="Tampilan kartu">'+icon("grid")+'</button><button class="mdl-btn mdl-btn-soft" data-action="layout-list" title="Tampilan daftar">'+icon("list")+'</button></div></div><div class="mdl-search-row"><input class="mdl-search" id="mdl-search" type="search" placeholder="Cari judul, kategori, mata pelajaran..." value="'+esc(searchTerm)+'"></div><div class="mdl-filter-row" id="mdl-filters"><button class="mdl-chip active" data-category="all">Semua referensi</button></div><div id="mdl-public-status"></div><div id="mdl-public-results" class="mdl-ref-grid"></div>';
    $("#mdl-public-status",c).innerHTML='<div class="mdl-empty">Memuat daftar buku...</div>';
    loadLibrary().then(()=>{const s=$("#mdl-public-status",c);if(s)s.innerHTML=sourceNote?'<div class="mdl-notice">'+esc(sourceNote)+'</div>':"";drawPublic();}).catch(err=>{
      const s=$("#mdl-public-status",c);
      if(s)s.innerHTML='<div class="mdl-notice"><strong>Daftar buku belum dapat dimuat.</strong>'+esc(err.message||"Periksa koneksi internet.")+'</div>';
      drawPublic();
    });
  }
  function syncHomeBanner(){
    const title=$(".mdl-home-title",ROOT),desc=$(".mdl-home-desc",ROOT);
    if(title)title.textContent=settings.title||"Kumpulan Referensi Mengajar";
    if(desc)desc.textContent=settings.description||"Pusat bahan ajar, modul, buku, dan referensi pembelajaran Markaz Lughoh Temboro.";
  }
  function drawPublic(){
    const c=modalContent();if(!c||activeView!=="public")return;
    syncHomeBanner();
    const filter=$("#mdl-filters",c);
    if(filter){
      filter.innerHTML='<button class="mdl-chip '+(activeCategory==="all"?"active":"")+'" data-category="all">Semua referensi</button>'+categories.map(cat=>'<button class="mdl-chip '+(activeCategory===cat.id?"active":"")+'" data-category="'+esc(cat.id)+'">'+esc(cat.name)+'</button>').join("");
    }
    const q=searchTerm.toLowerCase();
    const list=refs.filter(r=>(activeCategory==="all"||r.category_id===activeCategory)&&[r.title,r.description,r.marhalah,r.subject,r.category?.name].join(" ").toLowerCase().includes(q));
    const out=$("#mdl-public-results",c);if(!out)return;
    out.className="mdl-ref-"+(settings.layout==="list"?"list":"grid");
    if(!list.length){
      out.innerHTML='<div class="mdl-empty" style="grid-column:1/-1">'+"Belum ada buku di kategori ini."+'</div>';
      return;
    }
    out.addEventListener("error",e=>{if(e.target.tagName==="IMG")e.target.remove();},true); // cover gagal dimuat -> ikon
    out.innerHTML=list.map(r=>'<article class="mdl-ref-card"><div class="mdl-ref-cover">'+(r.cover_url?icon("pdf")+'<img src="'+esc(r.cover_url)+'" alt="" loading="lazy" referrerpolicy="no-referrer" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover">':icon("pdf"))+(r.is_featured?'<span class="mdl-tag" style="position:absolute;right:9px;top:9px">'+icon("star")+' Unggulan</span>':"")+'</div><div class="mdl-ref-body"><div class="mdl-ref-title">'+esc(r.title)+'</div><div class="mdl-ref-meta"><span class="mdl-tag">'+esc(r.category?.name||"Umum")+'</span>'+(r.marhalah?'<span>'+esc(r.marhalah)+'</span>':"")+'<span>'+bytes(r.file_size)+'</span></div><div class="mdl-ref-desc">'+esc(r.description||"Dokumen referensi pembelajaran.")+'</div><div class="mdl-ref-actions"><button class="mdl-btn mdl-btn-primary" data-action="preview" data-id="'+esc(r.id)+'">'+icon("book")+(r.ftype&&r.ftype!=="pdf"?" Buka":" Baca PDF")+'</button><button class="mdl-btn mdl-btn-soft" data-action="download" data-id="'+esc(r.id)+'">Unduh</button></div></div></article>').join("");
  }
  function previewRef(id,download){
    const ref=refs.find(r=>r.id===id);if(!ref)return;
    const drive=ref.drive_id;
    const url=drive?"https://drive.google.com/file/d/"+drive+"/preview":ref.file_path;
    const openUrl=drive?"https://drive.google.com/file/d/"+drive+"/view":url;
    if(download){
      if(drive){window.open("https://drive.google.com/uc?export=download&id="+drive,"_blank","noopener");return;}
      const a=document.createElement("a");a.href=url;a.download=(ref.title||"buku")+"."+(ref.ftype||"pdf");document.body.appendChild(a);a.click();a.remove();return;
    }
    activeView="preview";
    modalContent().innerHTML='<div class="mdl-intro"><div><div class="mdl-eyebrow">PRATINJAU DOKUMEN</div><h2 class="mdl-h2">'+esc(ref.title)+'</h2><div class="mdl-subtitle">'+esc(ref.category?.name||"Referensi")+' · '+bytes(ref.file_size)+'</div></div><div class="mdl-header-actions"><a class="mdl-btn mdl-btn-soft" href="'+esc(openUrl)+'" target="_blank" rel="noopener">Buka di tab baru</a><button class="mdl-btn mdl-btn-soft" data-action="download" data-id="'+esc(id)+'">Unduh</button><button class="mdl-btn mdl-btn-soft" data-action="back-public">Kembali</button></div></div><iframe class="mdl-pdf-view" title="Pratinjau dokumen" src="'+esc(url)+'"></iframe>';
  }
  // Tidak ada kolom password di situs: password hanya diketik di halaman resmi Google.
  function renderAdminLogin(){
    const c=modalContent();if(!c||!ADMIN_URL)return;
    activeView="login";
    const google="https://accounts.google.com/AccountChooser?continue="+encodeURIComponent(ADMIN_URL);
    c.innerHTML='<div class="mdl-login-wrap"><div class="mdl-login-mark">'+icon("settings")+'</div><div class="mdl-eyebrow">AREA TERBATAS</div><h2 class="mdl-h2">Login Superadmin</h2><p class="mdl-subtitle" style="margin-bottom:18px">Hanya akun superadmin yang dapat membuka panel. Pilih akun di halaman Google; password diketik di sana.</p><a class="mdl-btn mdl-btn-primary" style="width:100%;justify-content:center;text-decoration:none" href="'+esc(google)+'" target="_blank" rel="noopener">Masuk dengan Google</a><button class="mdl-btn mdl-btn-soft" type="button" style="width:100%;margin-top:12px" data-action="back-public">Kembali ke referensi</button></div>';
  }
  function handleClick(e){
    const btn=e.target.closest("[data-action],[data-category]");if(!btn)return;
    if(btn.hasAttribute("data-category")){activeCategory=btn.getAttribute("data-category");drawPublic();return;}
    const action=btn.dataset.action,id=btn.dataset.id;
    if(action==="close")closeLibrary();
    else if(action==="back-public")renderPublic();
    else if(action==="admin-login")renderAdminLogin();
    else if(action==="layout-grid"||action==="layout-list"){settings.layout=action==="layout-list"?"list":"grid";drawPublic();}
    else if(action==="preview")previewRef(id,false);
    else if(action==="download")previewRef(id,true);
  }
  function handleInput(e){
    if(e.target.id==="mdl-search"){searchTerm=e.target.value;drawPublic();const input=$("#mdl-search");if(input){input.focus();input.setSelectionRange(searchTerm.length,searchTerm.length);}}
  }
  function handleChange(e){
    if(e.target.id==="mdl-search"){searchTerm=e.target.value;drawPublic();}
  }
  function mountHomeAndNav(){
    const dock=$(".ios-glass-dock-inner",ROOT);
    if(dock&&!$('[data-mdl-open]',dock)){
      const b=document.createElement("button");b.type="button";b.className="ios-glass-item mdl-nav-button";b.dataset.mdlOpen="1";b.title="Kumpulan Referensi Mengajar";b.setAttribute("aria-label","Referensi");
      b.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 4h14v16H5zM8 8h8M8 12h8M8 16h5"/></svg><span>Referensi</span>';
      dock.appendChild(b);
    }
    const homeBtn=$('.ios-glass-dock [aria-label="Beranda"].active',ROOT);
    if(homeBtn){
      const main=$(".ios-app-shell > main.relative.flex-1.overflow-hidden",ROOT);
      const inner=main&&$("div.relative.mx-auto.flex",main);
      const grid=inner&&$("div.grid.w-full",inner);
      if(grid&&!$(".mdl-home-section",inner)){
        const section=document.createElement("section");section.className="mdl-home-section";
        section.innerHTML='<div class="mdl-home-card"><div class="mdl-home-card-main"><div class="mdl-kicker">'+icon("book")+' DIGITAL KNOWLEDGE CENTER</div><h2 class="mdl-home-title">Kumpulan Referensi Mengajar</h2><p class="mdl-home-desc">Pusat bahan ajar, modul, buku, dan referensi pembelajaran Markaz Lughoh Temboro. Temukan dokumen yang dibutuhkan dalam satu tempat.</p></div><div class="mdl-home-actions"><button type="button" class="mdl-btn mdl-btn-primary" data-mdl-open>'+icon("book")+' Buka Perpustakaan</button>'+(ADMIN_URL?'<button type="button" class="mdl-btn mdl-btn-soft" data-mdl-admin>'+icon("settings")+' Superadmin</button>':"")+'</div></div>';
        grid.insertAdjacentElement("afterend",section);
        section.querySelector("[data-mdl-admin]")?.addEventListener("click",()=>{openLibrary();renderAdminLogin();});
      }
    }
  }
  const observer=new MutationObserver(()=>mountHomeAndNav());
  observer.observe(ROOT,{childList:true,subtree:true});
  document.addEventListener("click",e=>{
    if(e.target.closest("[data-mdl-open]"))openLibrary();
  });
  // Menu lain di navigasi/header ditekan -> tutup Referensi, lalu halaman tujuan tampil seperti biasa.
  document.addEventListener("click",e=>{
    const el=$("#mdl-backdrop");if(!el||el.hidden)return;
    const nav=e.target.closest(".ios-glass-dock .ios-glass-item");
    const head=e.target.closest("#root header.sticky button");
    if((nav&&!nav.matches("[data-mdl-open]"))||(head&&!head.matches(".mz-tema-hdrbtn")))closeLibrary();
  },true);
  window.addEventListener("resize",placePage);
  if(window.visualViewport)window.visualViewport.addEventListener("resize",placePage);
  new MutationObserver(placePage).observe(document.documentElement,{attributes:true,attributeFilter:["data-tema","data-huruf"]});
  window.MARKAZ_DIGITAL_LIBRARY={open:openLibrary,version:"3.0.0",mode:CATALOG_URL?"drive":"cadangan"};
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",mountHomeAndNav,{once:true});
  else mountHomeAndNav();
})();
