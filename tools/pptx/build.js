const pptxgen=require('pptxgenjs');const fs=require('fs');
const WORK=process.env.PP_OUT||'/tmp/pp-work';const OUTF=process.argv[2]||'Maale-Company-Profile.pptx';
const slides=JSON.parse(fs.readFileSync(WORK+'/slides.json','utf8')).filter(s=>s.doc||!(s.texts.length===0&&s.h<300));
const pres=new pptxgen();pres.layout='LAYOUT_WIDE';pres.rtlMode=true;pres.title='معالي للاستشارات الهندسية';pres.author='معالي';
const PX=144; // 1920px = 13.333in
const idx={};slides.forEach((s,i)=>{if(s.doc)idx[s.key]=i+1});
const trustIdx=slides.findIndex(s=>s.cards&&s.cards.length)+1;
slides.forEach((s,i)=>{
  if(s.doc){
    const sl=pres.addSlide();sl.background={color:'110C07'};
    sl.addText(s.title||'وثيقة',{x:0.6,y:0.25,w:12.1,h:0.7,fontFace:'Arial',fontSize:26,bold:true,color:'F4ECDC',align:'right',rtlMode:true,lang:'ar-SA',margin:0,isTextBox:true,valign:'middle'});
    const aw=12.1,ah=5.7;const sc=Math.min(aw/s.w,ah/s.h);const w=s.w*sc,h=s.h*sc;
    sl.addImage({path:s.img,x:(13.333-w)/2,y:1.1+(ah-h)/2,w,h,altText:s.title||'وثيقة'});
    sl.addText('رجوع إلى الاعتمادات',{x:0.6,y:7.0,w:3,h:0.35,fontFace:'Arial',fontSize:12,color:'D4A93C',align:'left',margin:0,isTextBox:true,rtlMode:true,hyperlink:{slide:trustIdx,tooltip:'رجوع'}});
    return;
  }

  const sl=pres.addSlide();sl.background={color:s.bg};
  const sc=Math.min(1,1080/s.h);const hIn=s.h/PX*sc, off=Math.max(0,(7.5-hIn)/2), offX=(13.333-13.333*sc)/2;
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
});
pres.writeFile({fileName:OUTF}).then(()=>console.log('done',slides.length));
