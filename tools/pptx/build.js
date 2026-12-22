const pptxgen=require('pptxgenjs');const fs=require('fs');
const WORK=process.env.PP_OUT||'/tmp/pp-work';const OUTF=process.argv[2]||'Maale-Company-Profile.pptx';
const slides=JSON.parse(fs.readFileSync(WORK+'/slides.json','utf8')).filter(s=>s.doc||!(s.texts.length===0&&s.h<300));
const pres=new pptxgen();pres.layout='LAYOUT_WIDE';pres.rtlMode=true;pres.title='معالي للاستشارات الهندسية';pres.author='معالي';
const PX=144; // 1920px = 13.333in
const idx={};slides.forEach((s,i)=>{if(s.doc)idx[s.key]=i+1});
const trustIdx=slides.findIndex(s=>s.cards&&s.cards.length)+1;
const FK=0.9,GOLD='D4A93C';
const SYM_DARK=require('path').resolve(__dirname,'../../img/symbol-dark.png'),SYM_LIGHT=require('path').resolve(__dirname,'../../img/symbol-light.png');
function frame(sl,n,N,dark){
  const ink=dark?'F4ECDC':'2B2112',g=dark?GOLD:'B8860B',soft=dark?'B9A67B':'8A6D1E';
  const line=(x,y,w,h,c,nm)=>sl.addShape(pres.ShapeType.rect,{x,y,w,h,fill:{color:c||g},line:{color:c||g,width:0},objectName:nm||'frame-line'});
  const I=0.3,L=0.26,T=0.012;
  [[I,I,1,1],[13.333-I,I,-1,1],[I,7.5-I,1,-1],[13.333-I,7.5-I,-1,-1]].forEach((c,k)=>{
    line(c[2]>0?c[0]:c[0]-L,c[3]>0?c[1]:c[1]-T,L,T,g,'corner-h-'+k);
    line(c[2]>0?c[0]:c[0]-T,c[3]>0?c[1]:c[1]-L,T,L,g,'corner-v-'+k)});
  sl.addImage({path:dark?SYM_LIGHT:SYM_DARK,x:12.2,y:0.52,w:0.42,h:0.689,altText:'شعار معالي'});
  sl.addText([{text:String(n).padStart(2,'0'),options:{fontSize:15,color:g}},{text:'  /  '+String(N).padStart(2,'0'),options:{fontSize:8,color:soft}}],{x:10.9,y:6.74,w:1.8,h:0.3,fontFace:'Arial',align:'right',valign:'middle',margin:0,isTextBox:true,objectName:'frame-page'});
  line(12.2,7.06,0.5,0.012,g,'frame-page-rule');
  sl.addText('شركة معالي للاستشارات الهندسية',{x:4.67,y:6.93,w:4,h:0.22,fontFace:'Arial',fontSize:9,bold:true,color:ink,align:'center',valign:'middle',rtlMode:true,lang:'ar-SA',margin:0,isTextBox:true,objectName:'frame-name'});
  line(3.9,7.04,0.8,0.008,g,'frame-orn-l');line(8.63,7.04,0.8,0.008,g,'frame-orn-r');
}
slides.forEach((s,i)=>{
  if(s.doc){
    const sl=pres.addSlide();sl.background={color:'FFFFFF'};frame(sl,i+1,slides.length,false);
    sl.addText(s.title||'وثيقة',{x:0.6,y:1.4,w:12.1,h:0.55,fontFace:'Arial',fontSize:26,bold:true,color:'2B2112',align:'right',rtlMode:true,lang:'ar-SA',margin:0,isTextBox:true,valign:'middle'});
    const aw=11.6,ah=4.6;const sc=Math.min(aw/s.w,ah/s.h);const w=s.w*sc,h=s.h*sc;
    sl.addShape(pres.ShapeType.rect,{x:(13.333-w)/2-0.04,y:2.05+(ah-h)/2-0.04,w:w+0.08,h:h+0.08,fill:{color:'FFFFFF'},line:{color:'D9CFB8',width:0.75},objectName:'doc-border'});
    sl.addImage({path:s.img,x:(13.333-w)/2,y:2.05+(ah-h)/2,w,h,altText:s.title||'وثيقة'});
    sl.addText('رجوع إلى الاعتمادات',{x:0.62,y:6.55,w:3,h:0.3,fontFace:'Arial',fontSize:12,color:'B8860B',align:'left',margin:0,isTextBox:true,rtlMode:true,hyperlink:{slide:trustIdx,tooltip:'رجوع'}});
    return;
  }

  const sl=pres.addSlide();sl.background={color:s.bg};
  let sc=Math.min(1,1080/s.h)*FK;
  const cbOK=i>0&&s.cb;
  if(cbOK){sc=Math.min(sc,6.15*PX/(s.cb[3]-s.cb[1]),12.3*PX/(s.cb[2]-s.cb[0]))}
  const hIn=s.h/PX*sc;let off=Math.max(0,(6.8-hIn)/2),offX=(13.333-13.333*sc)/2;
  if(cbOK){const k=sc/PX;off=3.6-((s.cb[1]+s.cb[3])/2)*k;offX=6.6665-((s.cb[0]+s.cb[2])/2)*k}
  sl.addImage({path:s.img,x:offX,y:off,w:13.333*sc,h:hIn,altText:'تصميم القسم'});
  (function(){const T=s.texts;for(let i=T.length-1;i>=0;i--){const u=T[i];if(u.vert)continue;
    const host=T.find((t,j)=>j!==i&&!t.vert&&t.runs.length>=2&&Math.abs(t.y-u.y)<12&&Math.abs(t.h-u.h)<12&&u.x>t.x&&u.x+u.w<t.x+t.w&&u.w<t.w*0.6);
    if(!host)continue;
    let at=host.runs.findIndex(r=>r.L<u.x+u.w/2);if(at<0)at=host.runs.length;
    const nr=u.runs.map(r=>Object.assign({},r,{L:u.x,R:u.x+u.w}));host.runs.splice(at,0,...nr);T.splice(i,1)}})();
  s.texts.forEach((t,k)=>{
    if(t.vert){const cx=(t.x+t.w/2)/PX*sc+offX,cy=(t.y+t.h/2)/PX*sc+off,L=t.h/PX*sc+0.3,W=t.w/PX*sc+0.1;
      sl.addText(t.runs.map(r=>r.t).join('').trim(),{x:cx-L/2,y:cy-W/2,w:L,h:W,rotate:90,margin:0,align:'center',valign:'middle',rtlMode:true,lang:'ar-SA',wrap:false,fit:'none',isTextBox:true,fontFace:'Arial',fontSize:Math.max(7,t.runs[0].fs*0.5*sc),bold:true,color:t.runs[0].c,objectName:'text-vert-'+(k+1)});return}
    const lines=Math.max(1,Math.round(t.h/t.lh));const single=lines===1;
    
    let x=t.x/PX*sc+offX,w=t.w/PX*sc,y=t.y/PX*sc+off,h=t.h/PX*sc;
    const slackW=single?w*0.16+0.1:(t.card?w*0.12+0.06:w*0.08+0.05);
    let align;
    if(single||t.align==='center')align='center';else align=(t.align==='left'||(t.align==='start'&&t.dir==='ltr')||(t.align==='end'&&t.dir==='rtl'))?'left':'right';
    if(align==='center'){x-=slackW/2}else if(align==='right'){x-=slackW}
    w+=slackW;
    const needSp=(a,r)=>{if(/\s$/.test(a.t)||/^\s/.test(r.t))return false;if(Math.abs(r.T-a.T)>t.fs*.5)return true;const g=Math.min(Math.abs(a.L-r.R),Math.abs(r.L-a.R));return g>t.fs*0.12&&a!==r&&a.t.length>0};
    const same=t.runs.length>1&&t.runs.every(r=>r.c===t.runs[0].c&&Math.abs(r.fs-t.runs[0].fs)<.5);
    const runsSrc=same?[Object.assign({},t.runs[0],{t:t.runs.map((r,j)=>(j?(needSp(t.runs[j-1],r)?' ':''):'')+r.t).join(''),b:t.runs.every(r=>r.b)})]:t.runs;
    const runs=runsSrc.map((r,j)=>({text:(j===0?r.t.replace(/^\s+/,''):(needSp(runsSrc[j-1],r)?' ':'')+r.t)+'',options:{color:r.c,bold:r.b,fontSize:Math.max(7,r.fs*(r.fs>=36?0.44:0.5)*sc*(t.card?0.88:1)),fontFace:'Arial'}}));
    runs[runs.length-1].text=runs[runs.length-1].text.replace(/\s+$/,'');
    sl.addText(runs,{x,y,w,h:Math.max(h,0.2),margin:0,align,valign:single?'middle':'top',rtlMode:true,lang:'ar-SA',wrap:!single,fit:'none',isTextBox:true,lineSpacingMultiple:single?1:Math.min(1.6,Math.max(.9,(t.lh/t.fs)/1.17)),objectName:'text-'+(k+1)});
  });
  (s.cards||[]).forEach(c=>{const t=idx[c.doc];if(!t)return;sl.addShape(pres.ShapeType.rect,{x:c.x/PX*sc+offX,y:c.y/PX*sc+off,w:c.w/PX*sc,h:c.h/PX*sc,fill:{color:'FFFFFF',transparency:100},line:{color:'FFFFFF',transparency:100,width:0},hyperlink:{slide:t,tooltip:'عرض الوثيقة'}})});

  frame(sl,i+1,slides.length,false);
});
pres.writeFile({fileName:OUTF}).then(()=>console.log('done',slides.length));
