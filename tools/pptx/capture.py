import json,sys,io
from playwright.sync_api import sync_playwright
from PIL import Image
import os
OUT=os.environ.get('PP_OUT','/tmp/pp-work');BASE=os.environ.get('PP_BASE','http://localhost:8899');os.makedirs(OUT,exist_ok=True)
JS_EXTRACT=r"""
(sel)=>{
 const sec=document.querySelector(sel);const sr=sec.getBoundingClientRect();
 const walker=document.createTreeWalker(sec,NodeFilter.SHOW_TEXT);const nodes=[];
 while(walker.nextNode()){const n=walker.currentNode;if(n.textContent.trim()&&!['SCRIPT','STYLE','NOSCRIPT'].includes(n.parentElement.tagName)&&!n.parentElement.matches('.vm .n'))nodes.push(n)}
 const blocks=new Map();
 const eff=(el)=>{let o=1,e=el;while(e&&e!==document.body){const cs=getComputedStyle(e);o*=parseFloat(cs.opacity);if(cs.visibility==='hidden'||cs.display==='none')return 0;e=e.parentElement}return o};
 const rgb=(c)=>{const m=c.match(/rgba?\(([^)]+)\)/);if(!m)return null;const p=m[1].split(',').map(x=>parseFloat(x));if(p.length>3&&p[3]<.2)return null;return [p[0],p[1],p[2]].map(v=>Math.round(v).toString(16).padStart(2,'0')).join('').toUpperCase()};
 nodes.forEach(n=>{
  let pe=n.parentElement;if(pe.tagName==='X-T')pe=pe.parentElement;if(pe.closest('#nav,#lb,#plb,#dlb,#tip,.sr-only,[aria-hidden=true]'))return;
  if(eff(pe)<.5)return;
  let sp;if(pe.tagName==='X-T'){sp=pe}else{sp=document.createElement('x-t');sp.className='tx';n.parentNode.insertBefore(sp,n);sp.appendChild(n)}
  let b=sp.parentElement;while(b&&(getComputedStyle(b).display==='inline'||(b.closest('h1,h2,h3')&&!b.matches('h1,h2,h3'))))b=b.parentElement;
  if(!blocks.has(b))blocks.set(b,[]);blocks.get(b).push(sp);
 });
 const res=[];
 blocks.forEach((sps,b)=>{
  let x1=1e9,y1=1e9,x2=-1e9,y2=-1e9;const runs=[];
  sps.forEach(sp=>{const rs=sp.getClientRects();for(const r of rs){if(r.width<1)continue;x1=Math.min(x1,r.left);y1=Math.min(y1,r.top);x2=Math.max(x2,r.right);y2=Math.max(y2,r.bottom)}
   const pe=sp.parentElement,cs=getComputedStyle(pe);let col=rgb(cs.color);
   let e=pe;while(!col&&e&&e!==sec){const c2=getComputedStyle(e);if(c2.backgroundClip==='text'||c2.webkitBackgroundClip==='text'){col=(document.documentElement.dataset.theme==='light'&&e.closest('.stat'))?'2B2823':'D4A93C';break}e=e.parentElement}
   if(!col)col='D4A93C';
   const rr=[...sp.getClientRects()].filter(r=>r.width>1)[0]||{left:0,right:0,top:0};runs.push({L:rr.left,R:rr.right,T:rr.top,ib:getComputedStyle(pe).display.includes('inline-block'),t:sp.textContent.replace(/\s+/g,' '),c:col,hf:cs.fontFamily.includes('El Messiri'),b:parseInt(cs.fontWeight)>=600,fs:parseFloat(cs.fontSize)})});
  if(x2<0)return;
  const fs0=parseFloat(getComputedStyle(b).fontSize);if((y2-y1)<0.6*fs0){const br=b.getBoundingClientRect();y1=br.top;y2=br.bottom}
  const vert=b.classList.contains('apv')&&getComputedStyle(b).writingMode.startsWith('vertical');
  if(!vert&&(x2-x1)<fs0*1.2&&runs.map(r=>r.t).join('').trim().length>3)return;
  const bs=getComputedStyle(b);const fs=parseFloat(bs.fontSize);let lh=parseFloat(bs.lineHeight);if(isNaN(lh))lh=fs*1.4;
  res.push({x:x1-sr.left,y:y1-sr.top,w:x2-x1,h:y2-y1,runs,align:bs.textAlign,dir:bs.direction,fs:runs[0].fs,lh,vert,card:!!b.closest('.cd'),
   disp:bs.display});
 });
 const boxes=[];sec.querySelectorAll('*').forEach(e=>{const r=e.getBoundingClientRect();if(r.height>90&&r.height<620&&r.width>140&&r.width<sr.width*.99)boxes.push([r.top-sr.top,r.bottom-sr.top])});
 const docs=[...sec.querySelectorAll('[data-doc]')].map(e=>{const r=e.getBoundingClientRect();return {x:r.left-sr.left,y:r.top-sr.top,w:r.width,h:r.height,src:e.getAttribute('data-doc'),t:e.getAttribute('data-t')||''}});
 const vm=sec.querySelector('.vm');return {h:sr.height,w:sr.width,texts:res,boxes,docs,brk:vm?vm.getBoundingClientRect().top-sr.top-14:0};
}
"""
JS_HIDE=r"""
(on)=>{let st=document.getElementById('pph');if(!st){st=document.createElement('style');st.id='pph';st.textContent='html .stat b{background:none!important;-webkit-text-fill-color:#D4A93C!important;color:#D4A93C!important;text-shadow:none!important}html.pphide #nav,html.pphide .dots,html.pphide .hud,html.pphide #ihint,html.pphide #hero .hint,html.pphide #tip,html.pphide #prog,html.pphide [class*=cursor],html.pphide #cursor{display:none!important}';document.head.appendChild(st)}
 document.documentElement.classList.toggle('pphide',!!on)}
"""
S=2  # sharp text: it is part of the slide picture
# One flat background on every page: pure white, or one dark tone (PP_THEME=dark).
THEME=os.environ.get('PP_THEME','light');BG='#0E0B06' if THEME=='dark' else '#FFFFFF'
FLAT=("html,body,html #hero,html section,html footer,html .pp-slide{background:%s!important;box-shadow:none!important;border-color:transparent!important}"
      "html section::before,html section::after,html #hero::before,html #hero::after,html footer::before,html footer::after{background:none!important;box-shadow:none!important}"
      "html #glow,html .hv{display:none!important}") % BG
def cover(b):
    ink,gold,sym=('#F6EBCF','#D4A93C','symbol-light.svg') if THEME=='dark' else ('#2B2112','#B8860B','symbol-dark.svg')
    pg=b.new_page(viewport={'width':1920,'height':1080},device_scale_factor=S)
    pg.goto(BASE+'/index.html');pg.wait_for_timeout(1000)
    corners=''.join(f'<i style="{v}:44px;{h}:44px;border-{v}:2px solid {gold};border-{h}:2px solid {gold}"></i>' for v in ('top','bottom') for h in ('left','right'))
    pg.evaluate("h=>{document.open();document.write(h);document.close()}",f"""<!doctype html><html dir=rtl><meta charset=utf-8><style>
@font-face{{font-family:M;font-weight:700;src:url(fonts/messiri-arabic-700.woff2)}}
body{{margin:0;width:1920px;height:1080px;background:{BG};display:flex;flex-direction:column;align-items:center;justify-content:center}}
i{{position:absolute;width:64px;height:64px}}img{{height:250px}}u{{width:90px;height:2px;background:{gold};margin:48px 0 30px}}h1{{margin:0;font:700 46px M;color:{ink}}}</style>
{corners}<img src="img/{sym}"><u></u><h1>شركة معالي للاستشارات الهندسية</h1>""")
    pg.wait_for_timeout(2000);pg.screenshot(path=OUT+'/cover.jpg',quality=94,type='jpeg');pg.close()
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=swiftshader','--enable-unsafe-swiftshader'])
    pg=b.new_page(viewport={'width':1920,'height':1080},device_scale_factor=S)
    pg.add_init_script("try{localStorage.setItem('maale-theme','%s')}catch(e){}"%THEME)
    pg.goto(BASE+'/index.html');pg.add_style_tag(content=FLAT);pg.wait_for_timeout(6500)
    H=pg.evaluate("document.documentElement.scrollHeight")
    y=0
    while y<H:
        pg.evaluate(f"window.scrollTo(0,{y})");pg.wait_for_timeout(450);y+=500
    pg.wait_for_timeout(2500)

    n_el=pg.evaluate("""()=>{const all=[...document.querySelectorAll('#hero,#sec-about,section,.pp-slide')];const keep=all.filter(e=>!all.some(o=>o!==e&&o.contains(e)));keep.forEach((e,i)=>e.setAttribute('data-pp',i));return keep.length}""")
    SELS=[f'[data-pp="{i}"]' for i in range(n_el)]
    pg.evaluate("document.querySelectorAll('img[loading=lazy]').forEach(i=>i.loading='eager')");pg.wait_for_timeout(1500)
    slides=[];n=0
    for si,sel in enumerate(SELS):
        el=pg.locator(sel)
        is_hero=pg.evaluate(f"document.querySelector('{sel}').id==='hero'")
        nstates=pg.evaluate(f"""(()=>{{const s=document.querySelector('{sel}');const t=s.querySelector('#pgrid')?s.querySelectorAll('.ptabs button').length:0;if(t)return t;const a=s.querySelectorAll('.acc .ap').length;return a||1}})()""")
        for k in range(nstates):
            pg.evaluate("(on)=>document.documentElement.classList.remove('pphide')",0)
            if is_hero:
                pg.evaluate("window.__ppFull=true;window.scrollTo(0,0)");pg.wait_for_timeout(2500)
            else:
                el.scroll_into_view_if_needed()
            pg.wait_for_timeout(500)
            if nstates>1:
                pg.evaluate(f"""(()=>{{const s=document.querySelector('{sel}');const t=s.querySelector('#pgrid')?s.querySelectorAll('.ptabs button'):[];if(t.length){{t[{k}].click()}}else{{s.querySelectorAll('.acc .ap')[{k}].click()}}}})()""")
                pg.mouse.move(5,5);pg.wait_for_timeout(2600)
                pg.evaluate("document.querySelectorAll('img[loading=lazy]').forEach(i=>i.loading='eager')");pg.wait_for_timeout(600)
            d=pg.evaluate(JS_EXTRACT,sel)
            pg.evaluate(JS_HIDE,True);pg.wait_for_timeout(300)
            if is_hero:
                png=pg.screenshot(clip={'x':0,'y':0,'width':1920,'height':1080})
            else:
                png=el.screenshot()
            pg.evaluate(JS_HIDE,False)
            im=Image.open(io.BytesIO(png)).convert('RGB')
            if is_hero:im=im.crop((0,20*S,im.width,1060*S))  # same shape as the slide's gold frame
            H=im.height//S;texts=d['texts'];boxes=d['boxes']
            def ok_text(c):return not any(t['y']<c<t['y']+t['h'] for t in texts)
            def ok_box(c):return not any(a<c<b2 for a,b2 in boxes)
            start=0;bands=[]
            while start<H:
                brk=int(d.get('brk') or 0)
                if start<brk<H-500 and brk-start<=1300:end=brk
                elif H-start<=1400:end=H
                else:
                    end=None
                    for c in range(start+1080,start+500,-4):
                        if ok_text(c) and ok_box(c):end=c;break
                    if end is None:
                        for c in range(start+1080,start+500,-4):
                            if ok_text(c):end=c;break
                    if end is None:end=start+1080
                bands.append((start,end));start=end
            for (a,b2) in bands:
                n+=1;fn=f'{OUT}/s{n:02d}.jpg';crop=im.crop((0,a*S,im.width,b2*S))
                import numpy as np
                px=np.array(crop);flat=np.array([int(BG[i:i+2],16) for i in (1,3,5)])
                px[(abs(px.astype(int)-flat)).max(axis=2)<=3]=flat  # off-by-one tones would show as a box on the page
                crop=Image.fromarray(px)
                small=np.array(crop.resize((crop.width*2//3,crop.height*2//3),Image.LANCZOS))  # 2560px wide keeps the files light
                small[(abs(small.astype(int)-flat)).max(axis=2)<=3]=flat
                Image.fromarray(small).save(fn,quality=86,subsampling=0,optimize=True)
                cw,ch=crop.size;pts=[crop.getpixel((x,int(ch*k/40))) for x in (3,cw-4) for k in range(1,40)];pts=[tuple(sorted(p[i] for p in pts)[len(pts)//2] for i in range(3)) for _ in (0,)][0];bg='%02X%02X%02X'%pts;cw,ch=cw//S,ch//S
                tx=[dict(t,y=t['y']-a) for t in texts if a<=t['y']+t['h']/2<b2]
                cards=[dict(x=c['x'],y=c['y']-a,w=c['w'],h=c['h'],doc=c['src']) for c in d['docs'] if a<=c['y']+c['h']/2<b2]
                arr=np.asarray(crop.resize((cw//4,max(1,ch//4))).convert('RGB')).astype(int);dif=(abs(arr-np.array(pts))).max(axis=2)>14
                ys=np.where(dif.any(axis=1))[0];xs=np.where(dif.any(axis=0))[0]
                if len(ys) and len(xs):cb=[int(xs[0])*4,int(ys[0])*4,int(xs[-1]+1)*4,int(ys[-1]+1)*4]
                else:cb=[0,0,cw,ch]
                for t in tx:cb=[min(cb[0],t['x']),min(cb[1],t['y']),max(cb[2],t['x']+t['w']),max(cb[3],t['y']+t['h'])]
                slides.append({'img':fn,'h':b2-a,'bg':bg,'texts':tx,'sel':sel,'cards':cards,'cb':cb})
        if nstates>=1 and d['docs']:
            seen=set()
            for c in d['docs']:
                if c['src'] in seen:continue
                seen.add(c['src'])
                try:
                    di=Image.open(c['src']).convert('RGB');di.thumbnail((1400,1400));dn=f'{OUT}/doc_{len(seen):02d}.jpg';di.save(dn,quality=82,optimize=True)
                    slides.append({'doc':True,'key':c['src'],'title':c['t'],'img':dn,'w':di.width,'h':di.height,'back':sel})
                except Exception as ex:print('doc fail',c['src'],ex)
    cover(b)
    json.dump(slides,open(OUT+'/slides.json','w'),ensure_ascii=False)
    print(len(slides),[(s.get('sel'),s['h'],len(s.get('texts',[]))) for s in slides])
    b.close()
