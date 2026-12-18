/* =========================================================================
   Agent Portfolio v5 — per the "Agent Portfolio Revamp" sheet.
   Product tabs: Borrow · CC · EDI · EDL (case count in brackets).
   TC:  Cases (UUID-level, filters, search, sort, pagination) + Summary (summary matrix).
   TL:  Performance Summary + Waiver Summary, one row per TC.
   Sup: Performance Summary + Waiver Summary, one row per TL.
   EDI: daily-instalment book → DPD bands; Daily Summary + MTD Summary (DPD-wise average).
   Data: team shape and case counts are real (6 Nov – 5 Dec 2026 cycle, coded). ₹ / rates scaled per case from
   window.PF_DATA (portfolio-data.js, real masked, 20 Nov 2026). EDI daily, waiver, names/phones/dates are generated.
   ========================================================================= */
(function(){
const D0 = window.PF_DATA;
const LAST = 20;
const BKT_LOAN = ['Bkt 0','Bkt 1','Bkt 2','Bkt 3','Bkt 4','Bkt 5','Bkt 6','Bkt 6+'];
const BKT_EDL = ['SMA 0','SMA 1','SMA 2','SS 1','SS 2','SS 3','180+'];
const DPD_EDI = ['DPD 1–2','DPD 3–6','DPD 7–15','DPD 16–30','DPD 30+'];  /* as in EDI MIS */
/* CC due dates — share of CC cases by bill due day, 6 Nov – 5 Dec 2026 cycle (top 7 days). Filter offers 1–31 */
const CC_CYC = [['Due 1',.06],['Due 5',.35],['Due 9',.14],['Due 10',.04],['Due 15',.05],['Due 18',.21],['Due 28',.15]];
const CC_DUE = CC_CYC.map(([l])=>+l.slice(4));
const ord = d => d+(d%10===1&&d!==11?'st':d%10===2&&d!==12?'nd':d%10===3&&d!==13?'rd':'th');
/* CC: each TL's team works 2 due dates (all its TCs on the same 2); the supervisor covers 5 */
const CC_TL_DUE = {L:[5,18], N:[1,5], M:[9,28]};
const ccShare = d => (CC_CYC.find(([l])=>+l.slice(4)===d)||[0,.05])[1];
const F0 = () => ({bkt:'', multi:'', outcome:'', disp:'', tag:'', posb:'', ap:'', fu:null, paid:null, due:[]});
const PM = {
  borrow:{label:'Borrow', color:'#2563EB', kind:'loan', bkts:BKT_LOAN, start:6, cyc:'Cycle 6 Nov → 5 Dec'},
  cc:{label:'CC', color:'#059669', kind:'cc', bkts:BKT_LOAN, start:1, cyc:'Month from 1 Nov'},
  edi:{label:'EDI', color:'#D97706', kind:'edi', bkts:DPD_EDI, start:1, cyc:'Month from 1 Nov · daily allocation'},
  edl:{label:'EDL', color:'#7C3AED', kind:'edl', bkts:BKT_EDL, start:6, cyc:'Cycle 6 Nov → 5 Dec'},
};

/* ---------- seeded helpers (illustrative fields) ---------- */
function rng(seed){ return function(){ seed|=0; seed=seed+0x6D2B79F5|0; let t=Math.imul(seed^seed>>>15,1|seed); t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; }; }
const hash = s => { let h=2166136261; for(const ch of String(s)) h=Math.imul(h^ch.charCodeAt(0),16777619)>>>0; return h; };
const hr = (s,salt) => (hash(s+'|'+salt)%10000)/10000;
const FN=['Rahul','Priya','Amit','Sneha','Vikas','Pooja','Arjun','Neha','Rohit','Kavya','Sandeep','Anjali','Manoj','Divya','Suresh','Meera','Imran','Farah','Karthik','Lakshmi'];
const LN=['Sharma','Patel','Reddy','Nair','Khan','Singh','Iyer','Das','Joshi','Gupta','Kumar','Rao'];
const maskName = u => `${FN[hash(u+'f')%FN.length]} ${LN[hash(u+'l')%LN.length]}`;
const phone4 = u => String(6+hash(u+'p0')%4) + String(100000000+hash(u+'p')%900000000).slice(1).padStart(9,'0');

/* ---------- Team shape: real, 6 Nov – 5 Dec 2026 cycle (allocation_tele_calling via Superset) ----------
   Supervisor → TL → TC counts, TCs with no TL, TCs and cases per bucket are real. People are coded, not named.
   ₹ amounts, resolution and PTP / connected rates are scaled per case from the earlier real masked pull (portfolio-data.js). */
const SHAPE = {
  borrow:{ sups:[
      {id:'S5', tls:[['K',20]], direct:1},
      {id:'S2', tls:[['D',13],['E',14]], direct:2},
      {id:'S3', tls:[['F',9],['G',12]], direct:0},
      {id:'S4', tls:[['H',13],['I',2],['J',16]], direct:3},
      {id:'S1', tls:[['A',15],['B',10],['C',10]], direct:3}],
    bk:[['Bkt 0',20,10983],['Bkt 1',22,6136],['Bkt 2',18,5653],['Bkt 3',20,6054],['Bkt 4',17,5422],['Bkt 5',14,4594],['Bkt 6',10,3979],['Bkt 6+',34,36054]] },
  cc:{ sups:[{id:'S5', tls:[['L',10],['N',9],['M',9]], direct:0}],
    bk:[['Bkt 0',28,11120],['Bkt 1',3,1071],['Bkt 2',2,15],['Bkt 3',2,16],['Bkt 4',2,12],['Bkt 5',2,5]] },
  edi:{ sups:[{id:'S3', tls:[['G',2]], direct:1},{id:'S4', tls:[['I',1]], direct:0}], cases:{G01:376, G02:305, S3D1:61, I01:1} },
  edl:{ sups:[{id:'S6', tls:[['N',13],['O',12],['P',9],['Q',7],['R',6]], direct:3},{id:'S7', tls:[], direct:1}],
    /* Bkt 0–5 → SMA 0–2, SS 1–3; Bkt 6 + 6+ → 180+ */
    bk:[['SMA 0',13,819],['SMA 1',14,780],['SMA 2',17,1911],['SS 1',30,60913],['SS 2',4,8],['SS 3',5,6],['180+',37,2816]] },
};
const hexId = R => Math.floor(R()*0xffffffff).toString(16).padStart(8,'0');
function teamCodes(sh){
  const tls=[], tcs={}, order=[];
  sh.sups.forEach(s=>{ s.tls.forEach(([id,n])=>{ tls.push({id, sup:s.id, tcs:n}); for(let i=1;i<=n;i++){ const c=id+String(i).padStart(2,'0'); tcs[c]={tl:id, sup:s.id, b:{}}; order.push(c); } });
    for(let i=1;i<=s.direct;i++){ const c=s.id+'D'+i; tcs[c]={tl:null, sup:s.id, b:{}}; order.push(c); } });
  return {tls, tcs, order};
}
/* per-case economics and resolution per bucket, from the old real pull; missing buckets borrow the nearest lower one */
function econOf(p, old){
  const mb = b => p==='edl' ? b.replace(' - ',' ') : b, al={}, rs={}, dayW={};
  Object.values(old.tcs).forEach(t=>Object.entries(t.b).forEach(([b,v])=>al[mb(b)]=add(al[mb(b)],v)));
  Object.values(old.res||{}).forEach(bb=>Object.entries(bb).forEach(([b,days])=>Object.entries(days).forEach(([d,v])=>{ rs[mb(b)]=add(rs[mb(b)],v); dayW[d]=nz(dayW[d])+nz(v[0]); })));
  const out={}; let last=null;
  const BK=PM[p].bkts;
  BK.forEach((b,i)=>{
    const a=al[b], r=rs[b];
    if(a && a[0]){ const n=a[0]; const rn=r?nz(r[0]):0;
      last={i, pos:a[1]/n, od:a[2]/n, one:a[3]/n, paid:a[4]/n, rr: Math.max(.02, rn/n), rpos: rn? r[1]/rn : a[1]/n,
            sp: rn? [nz(r[2])/rn, nz(r[3])/rn] : [.6,.3]}; out[b]=last; }
    else if(last){ const g=i-last.i; out[b]=Object.assign({}, last, {od:last.od*(1+.25*g), rr:Math.max(.02,last.rr*Math.pow(.6,g))}); }
  });
  BK.forEach(b=>{ if(!out[b]) out[b]=out[Object.keys(out)[0]]; });
  let conn=0, ptp=0, n=0; Object.entries(old.snap||{}).forEach(([c,days])=>{ const s=days[LAST]; if(s){ conn+=nz(s.s[0]); ptp+=nz(s.s[1]); } n+=Object.values(old.tcs[c]?.b||{}).reduce((x,v)=>x+v[0],0); });
  return {bk:out, dayW, cr: n? conn/n : .28, pr: n? ptp/n : .02};
}
function buildTeam(p){
  const sh=SHAPE[p], old=D0[p], P=PM[p], R=rng(hash(p)+11), cc=p==='cc';
  const {tls, tcs, order} = teamCodes(sh);
  if(cc) Object.values(tcs).forEach(t=>{ const ds=CC_TL_DUE[t.tl]||[5,18], tw=ds.reduce((x,d)=>x+ccShare(d),0); t.due=ds.map(d=>[d, ccShare(d)/tw]); });
  const E0 = econOf(p, old), econ=E0.bk;
  let ptr=0;
  sh.bk.forEach(([b,n,total])=>{
    const pick=[]; for(let i=0;i<n;i++){ pick.push(order[ptr%order.length]); ptr++; }
    const w=pick.map(()=>.55+R()*.9), ws=w.reduce((a,x)=>a+x,0), e=econ[b], j=()=>.85+R()*.3;
    pick.forEach((c,i)=>{ const k=Math.max(1,Math.round(total*w[i]/ws)); tcs[c].b[b]=[k, k*e.pos*j(), k*e.od*j(), k*e.one*j(), k*e.paid*j()]; });
  });
  const days=[]; for(let d=P.start; d<=LAST; d++) days.push(d);
  const dw0=days.map(d=>nz(E0.dayW[d])+.5), dws=dw0.reduce((a,x)=>a+x,0), dw=dw0.map(x=>x/dws);
  const res={}, snap={};
  Object.entries(tcs).forEach(([c,t])=>{
    res[c]={}; snap[c]={}; let cases=0;
    Object.entries(t.b).forEach(([b,v])=>{ cases+=v[0]; const e=econ[b]; const n=Math.round(v[0]*Math.min(.95,e.rr*(.7+R()*.6))); if(!n) return; res[c][b]={}; let left=n;
      days.forEach((d,i)=>{ let x = i===days.length-1 ? left : Math.min(left, Math.round(n*dw[i]*(.6+R()*.8))); left-=x; if(x<=0) return;
        const pos=x*e.rpos*(.85+R()*.3), a=Math.round(x*e.sp[0]);
        res[c][b][d] = cc ? [x,pos,a,x-a] : (()=>{ const nm=Math.min(x-a,Math.round(x*e.sp[1])); return [x,pos,a,nm,x-a-nm]; })(); }); });
    const cr=E0.cr*(.75+R()*.5), pr=E0.pr*(.6+R()*.8);
    days.forEach((d,i)=>{ const f=Math.pow((i+1)/days.length,.7); snap[c][d]={c:{}, s:[Math.round(cases*cr*f), Math.round(cases*pr*(.7+.3*f)),0,0]}; });
  });
  /* persona TC = TC under a TL whose case count is nearest the product median */
  const tot = c => Object.values(tcs[c].b).reduce((x,v)=>x+v[0],0);
  const withTL = order.filter(c=>tcs[c].tl && tot(c)>0), sorted=withTL.map(tot).sort((a,b)=>a-b), med=sorted[Math.floor(sorted.length/2)];
  const pc = withTL.reduce((best,c)=>Math.abs(tot(c)-med)<Math.abs(tot(best)-med)?c:best, withTL[0]);
  /* persona case list: the old real sample rows, resampled to the persona's real case count and buckets */
  const pb=[]; Object.entries(tcs[pc].b).forEach(([b,v])=>{ for(let i=0;i<v[0];i++) pb.push(b); });
  const R2=rng(hash(p)+5), src=old.rows;
  const rows = pb.map((b,i)=>{ const r=src[i%src.length].slice(); r[0]=hexId(R2); r[1]=b; return r; });
  return {start:P.start, days, tls, tcs, res, snap, persona:[pc, tcs[pc].tl, tcs[pc].sup], rows, rowsTotal:rows.length};
}

/* ---------- EDI: real team shape and cycle case counts; daily DPD-band numbers are generated ---------- */
(function genEDI(){
  const R=rng(42), sh=SHAPE.edi, {tls, tcs} = teamCodes(sh), daily={};
  const share=[.3,.24,.2,.14,.12], avgPos=[62000,59000,55000,51000,46000], rate=[.38,.26,.15,.08,.035];
  Object.keys(tcs).forEach(c=>{ const cyc=sh.cases[c]||0; daily[c]={};
    for(let d=1; d<=LAST; d++){ daily[c][d]={}; DPD_EDI.forEach((b,k)=>{ const a=Math.round(cyc*.35*share[k]*(.85+R()*.3)); const pos=a*avgPos[k]*(.9+R()*.2); const res=Math.round(a*rate[k]*(.6+R()*.8));
      daily[c][d][b]=[a, pos, res, res*avgPos[k]*(.85+R()*.3), Math.round(a*(.08+R()*.1)), Math.round(a*(.32+R()*.22))]; }); } });
  const pc='G01', persona=[pc,'G','S3'], rows=[], R2=rng(7);
  const dpdOf = k => [[1,2],[3,6],[7,15],[16,30],[31,90]][k];
  DPD_EDI.forEach((b,k)=>{ const n=daily[pc][LAST][b][0]; for(let i=0;i<n;i++){ const [lo,hi]=dpdOf(k); const dpd=lo+Math.floor(R2()*(hi-lo+1)); const emi=Math.round((300+R2()*1200)/10)*10;
    rows.push([hexId(R2),dpd,R2()<rate[k]?'PAID':'FWD',Math.round(avgPos[k]*(.5+R2())),emi*dpd,emi,['kirana','self-employed','salaried','merchant'][Math.floor(R2()*4)]]); } });
  D0.edi = {tls, tcs, daily, persona, rows, rowsTotal: rows.length};
})();

/* ---------- state ---------- */
const S = { fold:new Set(), role:'tc', product:'borrow', tab:'cases', drillTC:null, drillTL:null, sel:null, sort:{k:null,d:-1}, q:'', page:1, per:10, pop:null, from:6, to:LAST,
  f:F0() };

/* ---------- formatting ---------- */
const nz = v => (v==null||isNaN(v)) ? 0 : v;
const fI = v => v==null||isNaN(v) ? '—' : Math.round(v).toLocaleString('en-IN');
const fR = v => { if(v==null||isNaN(v)) return '—'; const a=Math.abs(v); if(a>=1e7) return '₹'+(v/1e7).toFixed(2)+'Cr'; if(a>=1e5) return '₹'+(v/1e5).toFixed(2)+'L'; if(a>=1e3) return '₹'+(v/1e3).toFixed(1)+'K'; return '₹'+Math.round(v); };
const fRF = v => v==null||isNaN(v) ? '—' : '₹'+Math.round(v).toLocaleString('en-IN');
const fP = v => v==null||!isFinite(v) ? '—' : (v*100).toFixed(1)+'%';
const esc = s => String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const add = (a,b) => a ? a.map((x,i)=>nz(x)+nz(b[i])) : b.map(nz);
const scl = (a,w) => a ? a.map(x=>nz(x)*w) : null;
const dl = d => d==null ? '—' : d<=0 ? `${d+31} Oct` : `${d} Nov`;
const rangeLbl = () => S.from===S.to ? dl(S.to) : `${S.from}–${S.to} Nov`;
const isFull = () => S.from===meta().start && S.to===LAST;
const MUT = s => `<span class="mut">${s||'—'}</span>`;
const amtPct = (amt,den) => amt==null ? MUT() : `${fR(amt)}<span class="sub">${fP(den?amt/den:null)}</span>`;

/* ---------- data helpers ---------- */
const meta = () => PM[S.product];
const data = () => D0[S.product];
const kind = () => meta().kind;
const isEDI = () => kind()==='edi';
const allCodes = () => Object.keys(data().tcs).sort();
const tlOf = c => data().tcs[c].tl;
const supOf = c => data().tcs[c].sup;
const mySup = () => data().persona[2];
const supCodes = () => allCodes().filter(c=>supOf(c)===mySup());
const myTLs = () => data().tls.filter(t=>t.sup===mySup());
const directCodes = () => supCodes().filter(c=>!tlOf(c));
const codesOfTL = tl => allCodes().filter(c=>tlOf(c)===tl);
function nameMap(){ const D=data(); if(D._nm) return D._nm;
  /* numbered within each supervisor: TL1, TL2 … and TC1, TC2 … (TCs in TL order, no-TL TCs last) */
  const tl={}, tc={}, nTL={}, nTC={};
  (D.tls||[]).forEach(t=>{ nTL[t.sup]=(nTL[t.sup]||0)+1; tl[t.id]=nTL[t.sup]; });
  const codes=Object.keys(D.tcs).sort((a,b)=>{ const ta=D.tcs[a].tl, tb=D.tcs[b].tl; const x=ta?tl[ta]:1e3, y=tb?tl[tb]:1e3; return x-y || a.localeCompare(b,undefined,{numeric:true}); });
  codes.forEach(c=>{ const sp=D.tcs[c].sup; nTC[sp]=(nTC[sp]||0)+1; tc[c]=nTC[sp]; }); return D._nm={tl,tc}; }
const tcLabel = c => `TC${nameMap().tc[c]||c}`;
const tlLabel = t => t ? `TL${nameMap().tl[t]||t}` : 'No TL';
const unitTC = n => `${n} ${n===1?'TC':'TCs'}`;

function view(){
  const D=data();
  if(S.drillTC) return {mode:'tc', codes:[S.drillTC], tl:tlOf(S.drillTC)};
  if(S.role==='tc') return {mode:'tc', codes:[D.persona[0]], tl:D.persona[1]};
  if(S.role==='tl' || S.drillTL){ const tl=S.drillTL||D.persona[1]; return {mode:'tl', tl, codes:filtSel(codesOfTL(tl))}; }
  return {mode:'sup', codes:filtSel(supCodes())};
}
function filtSel(codes){ return S.sel ? codes.filter(c=>S.sel.has(c)) : codes; }
function scopeCodes(){ const D=data(); if(S.role==='tl' || S.drillTL) return codesOfTL(S.drillTL||D.persona[1]); return supCodes(); }
const defTab = mode => mode==='tc' ? 'cases' : (isEDI()? 'daily' : 'perf');

/* ---------- aggregation: Borrow / CC / EDL ---------- */
function M(codes){
  const D=data(), P=meta(), cc=P.kind==='cc', edl=P.kind==='edl', f=S.from, t=S.to;
  const bk={}, rb={}; let base=null, res=null, ptpE=0, contacted=0, ptp=0;
  codes.forEach(c=>{
    Object.entries(D.tcs[c].b).forEach(([b,v])=>{ bk[b]=add(bk[b],v); base=add(base,v); });
    Object.entries((D.res||{})[c]||{}).forEach(([b,days])=>Object.entries(days).forEach(([d,v])=>{ d=+d; if(d<f||d>t) return; rb[b]=add(rb[b],v); res=add(res,v); }));
    const sn=((D.snap||{})[c]||{})[t]; if(sn){ contacted+=nz(sn.s[0]); ptp+=nz(sn.s[1]); }
  });
  base = base || [0,0,0,0,0]; res = res || (cc?[0,0,0,0]:[0,0,0,0,0]);
  return {codes, bk, resBk:rb, base, res, cases:base[0], pos:base[1], ptp, conn: contacted};
}
/* CC: due-date filter (summary) — each TC counts only its share on the selected due dates */
const TAGS = ['Willing to pay','Financial difficulty','Dispute','Skip','Settlement request','Unwilling'];
const POSB = [['lt25','< ₹25K',0,25e3],['25-50','₹25K – 50K',25e3,5e4],['50-1l','₹50K – 1L',5e4,1e5],['1-2l','₹1L – 2L',1e5,2e5],['gt2l','> ₹2L',2e5,Infinity]];
const FUNNEL = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 5h18l-7 8v6l-4-2v-4z"/></svg>';
const dueSel = () => kind()==='cc' && S.f.due.length ? S.f.due : null;
function MW(codes){
  const sel=dueSel(); if(!sel) return M(codes);
  const out={codes, bk:{}, resBk:{}, base:null, res:null, cases:0, pos:0, ptp:0, conn:0};
  codes.forEach(c=>{ const w=(data().tcs[c].due||[]).reduce((x,[d,ww])=>sel.includes(d)?x+ww:x,0); if(!w) return; const m=M([c]);
    Object.keys(m.bk).forEach(b=>{ out.bk[b]=add(out.bk[b],scl(m.bk[b],w)); });
    Object.keys(m.resBk).forEach(b=>{ out.resBk[b]=add(out.resBk[b],scl(m.resBk[b],w)); });
    out.base=add(out.base,scl(m.base,w)); out.res=add(out.res,scl(m.res,w)); out.ptp+=nz(m.ptp)*w; out.conn+=nz(m.conn)*w; });
  out.base=out.base||[0,0,0,0,0]; out.res=out.res||[0,0,0,0]; out.cases=out.base[0]; out.pos=out.base[1]; out.ptp=Math.round(out.ptp); out.conn=Math.round(out.conn);
  return out;
}
function MB(codes){
  const m=MW(codes); if(!S.sb.length) return m;
  const out={codes, bk:{}, resBk:{}, base:null, res:null};
  S.sb.forEach(b=>{ if(m.bk[b]){ out.bk[b]=m.bk[b]; out.base=add(out.base,m.bk[b]); } if(m.resBk[b]){ out.resBk[b]=m.resBk[b]; out.res=add(out.res,m.resBk[b]); } });
  out.base=out.base||[0,0,0,0,0]; out.res=out.res||(kind()==='cc'?[0,0,0,0]:[0,0,0,0,0]);
  const w = m.cases? out.base[0]/m.cases : 0;
  return Object.assign(out,{cases:out.base[0], pos:out.base[1], ptp:Math.round(nz(m.ptp)*w), conn:m.conn==null?null:Math.round(m.conn*w)});
}
const ediSel = src => (S.sb.length? S.sb : DPD_EDI).reduce((x,b)=>add(x,src[b]),null) || [0,0,0,0,0,0];
const dueNote = () => { const sel=dueSel(); return sel ? ` · due ${sel.slice().sort((a,b)=>a-b).map(ord).join(', ')}` : ''; };
/* one Performance Summary line: b = allocation array, r = resolution array */
function perfVals(b,r,ptp,conn){
  const cc=kind()==='cc'; b=b||[0,0,0,0,0]; r=r||(cc?[0,0,0,0]:[0,0,0,0,0]);
  const share = n => r[0]? r[1]*n/r[0] : 0;
  return cc ? {cases:b[0], pos:b[1], resPos:r[1], mdPos:share(r[2]), fdPos:share(r[3]), stPos:null, ptp, conn}
            : {cases:b[0], pos:b[1], resPos:r[1], stPos:share(r[2]), rnPos:share(nz(r[3])+nz(r[4])), ptp, conn};
}
/* Flows vs Recovery: Borrow / CC Bkt 0–3 = flows, Bkt 4+ = recovery; EDL SMA 0–2 = flows, SS 1+ = recovery */
const isRec = b => S.product!=='edi' && meta().bkts.indexOf(b) >= (S.product==='edl'?3:4);
const REC_RATE = .5; /* dummy: recovered amount = 50% of resolved POS in recovery buckets */
function frSplit(m, only){
  const o={resPos:0, fPos:0, recAmt:0, rPos:0};
  Object.keys(m.bk).forEach(b=>{ if(only && b!==only) return; const pos=nz(m.bk[b][1]), res=nz((m.resBk[b]||[])[1]);
    if(isRec(b)){ o.rPos+=pos; o.recAmt+=res*REC_RATE; } else { o.fPos+=pos; o.resPos+=res; } });
  return o;
}
/* waiver: illustrative — waiver fields are not in the MIS pull (live: cops-svc waivers) */
function wvVals(r,key){ r=r||[0,0]; const cases=Math.round(nz(r[0])*.18), amt=nz(r[1])*.028, pen=amt*(.08+hr(key,'wv')*.3); return {wc:cases, wa:amt, wp:pen, wpct: amt? (amt-pen)/amt : null}; }

/* ---------- aggregation: EDI ---------- */
function E(codes, day){ const out={}; let tot=[0,0,0,0,0,0]; DPD_EDI.forEach(b=>{ let a=[0,0,0,0,0,0]; codes.forEach(c=>{ a=add(a,data().daily[c][day][b]); }); out[b]=a; tot=add(tot,a); }); out.Total=tot; return out; }
function EMI(codes){ const n=S.to-S.from+1; const out={}; for(let d=S.from; d<=S.to; d++){ const e=E(codes,d); Object.keys(e).forEach(k=>out[k]=add(out[k],e[k])); } Object.keys(out).forEach(k=>out[k]=out[k].map(x=>x/n)); return out; }
const ediVals = a => ({cases:a[0], pos:a[1], resPos:a[3], ptp:a[4], conn:a[5]});

/* case count for a product in the current role scope (product tab badge) */
function productCount(p){
  const keep={product:S.product, drillTC:S.drillTC, drillTL:S.drillTL, sel:S.sel};
  if(p!==S.product){ S.drillTC=null; S.drillTL=null; S.sel=null; } S.product=p; const D=data(), v=view(); let n;
  if(p==='edi') n = E(v.codes, LAST).Total[0];
  else if(v.mode==='tc' && v.codes[0]===D.persona[0]) n = D.rowsTotal;
  else n = v.codes.reduce((s,c)=>s+Object.values(D.tcs[c].b).reduce((x,a)=>x+a[0],0),0);
  Object.assign(S,keep); return n;
}

/* ---------- column definitions (summary matrices) ---------- */
function perfCols(){
  const k=kind();
  if(k==='edi') return [
    {k:'cases', l:'Allocated Cases', i:'pf.cases', f:v=>fI(v.cases)},
    {k:'pos', l:'Allocated POS', i:'pf.pos', f:v=>fR(v.pos)},
    {k:'resPos', l:'Resolved POS', i:'pf.edires', f:v=>amtPct(v.resPos,v.pos)},
    {k:'ptp', l:'Active PTPs', i:'pf.ptp', f:v=>fI(v.ptp)},
    {k:'conn', l:'Connected', i:'pf.contacted', f:v=>fI(v.conn)}];
  const c = [
    {k:'cases', l:'Allocated Cases', i:'pf.cases', f:v=>fI(v.cases)},
    {k:'pos', l:'Allocated POS', i:'pf.pos', f:v=>fR(v.pos)},
    {k:'resPos', l:'Resolved POS', i:'pf.posres', f:v=>v.fPos? amtPct(v.resPos,v.fPos) : MUT()},
    {k:'recAmt', l:'Recovered Amount', i:'pf.recamt', f:v=>v.rPos? amtPct(v.recAmt,v.rPos) : MUT()}];
  if(k==='cc') c.push({k:'mdPos', l:'Min Due', i:'pf.mindue', f:v=>amtPct(v.mdPos,v.pos)},{k:'fdPos', l:'Full Due', i:'pf.fulldue', f:v=>amtPct(v.fdPos,v.pos)},{k:'stPos', l:'STAB', i:'pf.ccstab', f:v=>amtPct(v.stPos,v.pos)});
  else c.push({k:'stPos', l:'STAB POS', i:'pf.stblpos', f:v=>amtPct(v.stPos,v.pos)},{k:'rnPos', l:'Rollback + NORM POS', i:'pf.rbnormpos', f:v=>amtPct(v.rnPos,v.pos)});
  c.push({k:'ptp', l:'Active PTPs', i:'pf.ptp', f:v=>fI(v.ptp)},{k:'conn', l:'MTD Connected', i:'pf.contacted', f:v=>v.conn==null?MUT():fI(v.conn)});
  return c;
}
const WV_COLS = [
  {k:'wc', l:'Collected Cases', i:'pf.wvcases', f:v=>fI(v.wc)},
  {k:'wa', l:'Collectable Amount (LP + LI)', i:'pf.wvamt', f:v=>fR(v.wa)},
  {k:'wp', l:'Penal Collected', i:'pf.wvpen', f:v=>fR(v.wp)},
  {k:'wpct', l:'Waiver %', i:'pf.wvpct', f:v=>fP(v.wpct)}];

/* generic matrix table. rows: [{label, v, cls, onclick}] ; sortable = sort rows of cls 'row' */
function matrix(firstCol, cols, rows, sortable){
  const sk=S.sort.k, sd=S.sort.d;
  let body=rows;
  if(sortable && sk){ const fixed=rows.filter(r=>r.cls==='tot'), rest=rows.filter(r=>r.cls!=='tot'); rest.sort((a,b)=>((nz(a.v[sk])-nz(b.v[sk]))*sd)); body=fixed.concat(rest); }
  const th = cols.map(c=>sortable
    ? `<th class="r sort ${sk===c.k?'sorted':''}" onclick="pf.sort('${c.k}')">${c.l}${c.i?' '+ib(c.i):''}<span class="ar">${sk===c.k?(sd>0?'▲':'▼'):'⇅'}</span></th>`
    : `<th class="r">${c.l}${c.i?' '+ib(c.i):''}</th>`).join('');
  const fc=[].concat(firstCol), lab=r=>[].concat(r.label);
  return `<div class="pf-scroll"><table class="pf-t ${fc.length>1?'pf-grp':''}"><thead><tr>${fc.map((h,i)=>`<th class="${i?'':'stk'}">${h}</th>`).join('')}${th}${sortable?'<th></th>':''}</tr></thead><tbody>${
    body.map(r=>`<tr class="${r.cls||''}" ${r.onclick?`onclick="${r.onclick}" style="cursor:pointer"`:''}>${lab(r).map((l,i)=>`<td class="${i?'':'stk'}">${l}</td>`).join('')}${cols.map(c=>`<td class="r">${c.f(r.v)}</td>`).join('')}${sortable?`<td>${r.onclick?'<span class="pf-go">›</span>':''}</td>`:''}</tr>`).join('')
  }</tbody></table></div>`;
}
const card = (title, hint, inner) => `<div class="pf-card"><div class="pf-card-h"><h3>${title}</h3></div>${inner}</div>`;
const bk = s => `<span class="pf-bk">${esc(s)}</span>`;
const TOT = '<b style="font-weight:500">Total</b>';

/* ---------- top-level render ---------- */
function render(){
  const root=document.getElementById('pfRoot'); if(!root) return;
  const v=view();
  if(!validTab(v)) S.tab=defTab(v.mode);
  let body;
  if(v.mode==='tc') body = S.tab==='summary' ? tcSummary(v) : cases(v);
  else body = S.tab==='disp' ? dispSummary(v) : teamSummary(v);
  root.innerHTML = head(v) + productTabs() + subTabs(v) + `<div class="pf-body">${body}</div>`;
  decorateCols();
  const u=document.getElementById('pfUser'); const D=data();
  if(u) u.innerHTML = `<span class="avatar"></span>${S.role==='tc'? tcLabel(D.persona[0]) : S.role==='tl'? tlLabel(D.persona[1]) : 'Supervisor '+D.persona[2]}`;
}
window.pfRender = render;
function validTab(v){ const ok = v.mode==='tc' ? ['cases','summary'] : (isEDI()? ['daily','mtd','disp'] : ['perf','waiver','disp']); return ok.includes(S.tab); }

/* ---------- header ---------- */
function head(v){
  const D=data();
  let sub, crumbs='';
  if(v.mode==='tc') sub = S.drillTC ? `${tcLabel(v.codes[0])} · ${v.tl? tlLabel(v.tl) : 'reports to Supervisor '+supOf(v.codes[0])}` : 'Collection agent dashboard';
  else if(v.mode==='tl') sub = `Team lead dashboard · ${tlLabel(v.tl)} · ${unitTC(codesOfTL(v.tl).length)}`;
  else { const dn=directCodes().length; sub = `Supervisor dashboard · ${myTLs().length} ${myTLs().length===1?'TL':'TLs'} · ${unitTC(supCodes().length)}${dn?` (${dn} with no TL)`:''}`; }
  if(S.drillTC || S.drillTL){
    const parts=[`<a onclick="pf.home()">${S.role==='sup' ? 'All TLs' : 'My Team'}</a>`];
    if(S.role==='sup' && (S.drillTL||tlOf(S.drillTC))){ const tl=S.drillTL||tlOf(S.drillTC); parts.push(S.drillTC? `<a onclick="pf.drillTL('${tl}')">${tlLabel(tl)}</a>` : `<span>${tlLabel(tl)}</span>`); }
    if(S.drillTC) parts.push(`<span>${tcLabel(S.drillTC)}</span>`);
    crumbs = `<div class="pf-crumb">${parts.join('<span>/</span>')}</div>`;
  }
  const roles = `<div class="pf-roles" title="Prototype: switch the logged-in role"><span class="lbl">VIEW AS</span>${['tc','tl','sup'].map(r=>`<button class="${S.role===r?'on':''}" onclick="pf.role('${r}')">${{tc:'TC',tl:'TL',sup:'Supervisor'}[r]}</button>`).join('')}</div>`;
  const selN = S.sel? S.sel.size : 0;
  const selBtn = v.mode!=='tc' ? `<div class="pf-dd"><button class="pf-ddbtn ${selN?'dark':''}" onclick="pf.pop(event,'sel')">${selN? `${selN} selected <span class="cnt">${selN}</span>` : `Select TCs`}<span class="chev"></span></button>${S.pop==='sel'? selPop():''}</div>` : '';
  const info = `<div class="pf-dd"><button class="pf-ddbtn dark" onclick="pf.pop(event,'info')">Additional Info<span class="chev"></span></button>${S.pop==='info'? infoPop():''}</div>`;
  return `<div class="pf-head"><div class="pf-title"><div class="pf-ico">${ICON}</div><div>${crumbs}<h2>My Portfolio - Collection</h2><p>${esc(sub)}</p></div></div><div class="pf-head-r">${roles}${selBtn}${info}</div></div>`;
}
const ICON = `<svg width="22" height="22" viewBox="0 0 24 24" fill="none"><g fill="#5B4FE8"><rect x="10.6" y="1.5" width="2.8" height="7" rx="1.4"/><rect x="10.6" y="15.5" width="2.8" height="7" rx="1.4" opacity=".55"/><rect x="1.5" y="10.6" width="7" height="2.8" rx="1.4" opacity=".75"/><rect x="15.5" y="10.6" width="7" height="2.8" rx="1.4" opacity=".9"/><rect x="4.2" y="4.2" width="2.8" height="6" rx="1.4" transform="rotate(-45 5.6 7.2)" opacity=".6"/><rect x="17" y="13.8" width="2.8" height="6" rx="1.4" transform="rotate(-45 18.4 16.8)" opacity=".8"/></g></svg>`;
const CAL = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>`;
const SEARCH = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#9CA3AF" stroke-width="2.2"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>`;

function productTabs(){
  return `<div class="pf-ptabs" role="tablist" aria-label="Product">${Object.entries(PM).map(([k,p])=>
    `<button class="${S.product===k?'on':''}" onclick="pf.product('${k}')"><span class="dot" style="background:${p.color}"></span>${p.label} <span class="c">(${fI(productCount(k))})</span></button>`).join('')}</div>`;
}
function subTabs(v){
  const list = v.mode==='tc' ? [['cases','Cases'],['summary','Summary']] : (isEDI()? [['daily','Daily Summary'],['mtd','MTD Summary'],['disp','Disposition Summary']] : [['perf','Performance Summary'],['waiver','Waiver Summary'],['disp','Disposition Summary']]);
  const lbl = isEDI() ? (S.from===S.to? `Day ${dl(S.to)}` : `MTD ${rangeLbl()} · day ${dl(S.to)}`) : `${rangeLbl()}${isFull()?' · Full cycle':''}`;
  const dbtn = `<div class="pf-dd"><button class="pf-ddbtn dark pf-datebtn ${isFull()?'':'act'}" onclick="pf.pop(event,'date')">${CAL} ${lbl}<span class="chev"></span></button>${S.pop==='date'? datePop():''}</div>`;
  return `<div class="pf-tabs"><div class="tl">${list.map(([k,l])=>`<button class="pf-tab ${S.tab===k?'on':''}" onclick="pf.tab('${k}')">${l}</button>`).join('')}</div>
    <div class="pf-tabs-r">${v.mode!=='tc' && S.tab==='disp' ? duBtn(v) : ''}${v.mode!=='tc' && !isEDI() ? sbBtn() : ''}${kind()==='cc' && S.tab!=='cases' ? dueBtn(true) : ''}${v.mode!=='tc' ? `<button class="pf-btn sm" onclick="downloadAllocation()">⤓ Allocation file</button>` : ''}</div></div>`;
}
function selPop(){
  const on=c=>!S.sel||S.sel.has(c); let body='';
  if(S.role==='sup' && !S.drillTL){ const box=c=>`<label><input type="checkbox" data-c="${c}" ${on(c)?'checked':''}> ${tcLabel(c)}</label>`; myTLs().forEach(t=>{ body+=`<div class="grp">${tlLabel(t.id)}</div>` + codesOfTL(t.id).map(box).join(''); }); if(directCodes().length) body+=`<div class="grp">No TL (reports to supervisor)</div>`+directCodes().map(box).join(''); }
  else body = scopeCodes().map(c=>`<label><input type="checkbox" data-c="${c}" ${on(c)?'checked':''}> ${tcLabel(c)}</label>`).join('');
  return `<div class="pf-pop" onclick="event.stopPropagation()" id="pfSelPop"><h4>Show TCs</h4>${body}<div class="acts"><button class="pf-btn sm" onclick="pf.selAll()">Clear</button><button class="pf-btn sm pri" onclick="pf.selApply()">Apply</button></div></div>`;
}
function infoPop(){
  return `<div class="pf-pop" onclick="event.stopPropagation()" style="width:340px">
   <h4>Data in this prototype</h4>
   <p><b>Real (6 Nov – 5 Dec 2026 cycle):</b> supervisor → TL → TC structure, TCs with no TL, TCs and cases per bucket, cases per TC, CC due-date mix. People are coded, not named.</p>
   <p><b>CC due dates (prototype rule):</b> each TL team works 2 due dates (TL L: 5th, 18th · TL N: 1st, 5th · TL M: 9th, 28th); the supervisor covers 5. TL L is split into L + N to show this.</p>
   <p><b>Scaled from real per-case figures:</b> ₹ amounts, resolution, PTPs, connected (Borrow, CC, EDL). Shown as of <b>20 Nov 2026</b>.</p>
   <p><b>Illustrative</b> (generated, for layout only): EDI daily numbers, waiver figures, names, phones, disposition / last-paid dates.</p>
   <h4>Sources (live)</h4><p>Collections MIS (Borrow, CC, EDI), bank_collections_mis (EDL), collection_note, tele_call_log, cops-svc waivers.</p></div>`;
}
function datePop(){
  const P=meta(), st=P.start;
  const pre = isEDI()
    ? [[`Today (${dl(LAST)})`,LAST,LAST],[`Yesterday (${dl(LAST-1)})`,LAST-1,LAST-1],['MTD',st,LAST]]
    : [['Full cycle',st,LAST],[`Today (${dl(LAST)})`,LAST,LAST],[`Yesterday (${dl(LAST-1)})`,LAST-1,LAST-1],['Last 7 days',Math.max(st,LAST-6),LAST]];
  const iso = d => `2026-11-${String(d).padStart(2,'0')}`;
  return `<div class="pf-pop" onclick="event.stopPropagation()" style="width:290px" id="pfDatePop">
    <h4>${isEDI()?'Daily = end date · MTD = average over the range':'Resolution period'}</h4>
    <div class="pf-presets">${pre.map(([l,a,b])=>`<button class="pf-fc ${S.from===a&&S.to===b?'on':''}" onclick="pf.range(${a},${b})">${l}</button>`).join('')}</div>
    <h4>Custom</h4>
    <div class="pf-dates"><label>From<input type="date" id="pfFrom" min="${iso(st)}" max="${iso(LAST)}" value="${iso(S.from)}"></label><label>To<input type="date" id="pfTo" min="${iso(st)}" max="${iso(LAST)}" value="${iso(S.to)}"></label></div>
    <div class="acts"><span class="pf-hint">Data ${dl(st)} – ${dl(LAST)}</span><button class="pf-btn sm pri" onclick="pf.rangeApply()">Apply</button></div></div>`;
}

/* ---------- TC: Summary tab ---------- */
function tcSummary(v){
  const code=v.codes[0], scope=tcLabel(code);
  if(isEDI()){
    const day=E(v.codes,S.to), mtd=EMI(v.codes);
    const rows = src => DPD_EDI.map(b=>({label:bk(b), v:ediVals(src[b])})).concat([{label:TOT, cls:'tot', v:ediVals(src.Total)}]);
    return card('Daily Performance Summary', `${scope} · DPD-wise (as per MIS) · ${dl(S.to)}`, matrix('DPD', perfCols(), rows(day)))
         + card('MTD Performance Summary', `${scope} · DPD-wise daily average · ${dl(S.from)} – ${dl(S.to)}`, matrix('DPD', perfCols(), rows(mtd)), 'MTD = average of the daily values over the selected dates.');
  }
  const m=MW(v.codes), P=meta();
  const bkts = P.bkts.filter(b=>m.bk[b] && m.bk[b][0]>=.5);
  const sh = b => m.cases? nz(m.bk[b][0])/m.cases : 0;
  const pr=[], wr=[];
  bkts.forEach(b=>{
    const w=sh(b), ptp=Math.round(nz(m.ptp)*w), conn=m.conn==null?null:Math.round(m.conn*w);
    pr.push({label:bk(b), v:Object.assign(perfVals(m.bk[b],m.resBk[b],ptp,conn), frSplit(m,b))}); wr.push({label:bk(b), v:wvVals(m.resBk[b],code+b)});
  });
  pr.push({label:TOT, cls:'tot', v:Object.assign(perfVals(m.base,m.res,m.ptp,m.conn), frSplit(m))});
  wr.push({label:TOT, cls:'tot', v:wvVals(m.res,code)});
  const lvl = 'bucket level + overall'+dueNote();
  return card('Performance Summary', `${scope} · ${lvl} · resolved ${rangeLbl()}`, matrix('Bucket', perfCols(), pr))
       + card('Waiver Summary', `${scope} · ${lvl} · illustrative`, matrix('Bucket', WV_COLS, wr), 'Waiver % = (Collectable − Penal Collected) ÷ Collectable.');
}
/* ---------- Disposition Summary (TL / Supervisor): allocated users + POS by last disposition ---------- */
const DISP_BASE = {PTP:.2, RNR:.3, NC:.12, CB:.08, Voicemail:.05, Paid:.08, 'No disposition':.17};
const dispList = () => Object.keys(DISP_BASE).filter(d=>d!=='Voicemail' || kind()==='cc');
function dispOf(code){ /* users and POS of one TC split by disposition (dummy shares, stable per TC) */
  let n, pos;
  if(isEDI()){ const t=ediSel(E([code],LAST)); n=t[0]; pos=t[1]; } else { const m=MB([code]); n=m.cases; pos=m.pos; }
  const L=dispList(), w=L.map(d=>DISP_BASE[d]*(.6+.8*hr(code,'d'+d))), sw=w.reduce((a,b)=>a+b,0);
  const out={}; L.forEach((d,i)=>{ out[d]={users:n*w[i]/sw, pos:pos*w[i]/sw*(.85+.3*hr(code,'p'+d))}; }); return out;
}
/* units of the current TL / Supervisor scope: TL view → TCs; Supervisor view → TLs + TCs with no TL */
function unitsOf(v){
  const sup=v.mode==='sup';
  return sup ? myTLs().map(t=>({id:t.id, codes:v.codes.filter(c=>tlOf(c)===t.id)})).filter(u=>u.codes.length)
                 .concat(v.codes.filter(c=>!tlOf(c)).map(c=>({id:c, codes:[c], direct:true})))
             : v.codes.map(c=>({id:c, codes:[c]}));
}
const unitName = (u,sup) => sup && !u.direct ? tlLabel(u.id) : tcLabel(u.id);
function duBtn(v){
  const sup=v.mode==='sup', units=unitsOf(v), on=S.du.filter(id=>units.some(u=>u.id===id)), nm=sup?'TL':'TC';
  const lbl = !on.length? 'All' : on.length<=2? on.map(id=>unitName(units.find(u=>u.id===id),sup)).join(', ') : `${on.length} selected`;
  const pop = S.pop==='du' ? `<div class="pf-pop pf-drpop pf-pop-r pf-sbpop" onclick="event.stopPropagation()" id="pfDuPop"><h4>${nm}</h4>
     ${units.map(u=>`<label><input type="checkbox" value="${esc(u.id)}" ${on.includes(u.id)?'checked':''}>${esc(unitName(u,sup))}</label>`).join('')}
     <div class="acts"><button class="pf-btn sm" onclick="pf.duSet([])">Clear</button><button class="pf-btn sm pri" onclick="pf.duApply()">Apply</button></div></div>` : '';
  return `<div class="pf-dd"><button class="pf-flt pf-fltbtn ${on.length?'on':''}" onclick="pf.pop(event,'du')"><span>${nm}</span><b>${esc(lbl)}</b><span class="chev"></span></button>${pop}</div>`;
}
function dispSummary(v){
  const units=unitsOf(v), sel=S.du.filter(id=>units.some(u=>u.id===id));
  const codes = sel.length ? units.filter(u=>sel.includes(u.id)).flatMap(u=>u.codes) : v.codes;
  const L=dispList(), per={}; codes.forEach(c=>per[c]=dispOf(c));
  const agg = d => codes.reduce((a,c)=>({users:a.users+per[c][d].users, pos:a.pos+per[c][d].pos}),{users:0,pos:0});
  const rows = L.map(d=>({d, v:agg(d)})).filter(r=>r.v.users>=.5);
  const tot = rows.reduce((a,r)=>({users:a.users+r.v.users, pos:a.pos+r.v.pos}),{users:0,pos:0});
  const sk=S.sort.k, sd=S.sort.d; if(sk==='users'||sk==='pos') rows.sort((a,b)=>(a.v[sk]-b.v[sk])*sd);
  const cols = [
    {k:'users', l:'Allocated Users', f:x=>`${fI(Math.round(x.users))}<span class="sub">${fP(tot.users? x.users/tot.users : null)}</span>`},
    {k:'pos', l:'Allocated POS', f:x=>`${fR(x.pos)}<span class="sub">${fP(tot.pos? x.pos/tot.pos : null)}</span>`}];
  const th = cols.map(c=>`<th class="r sort ${sk===c.k?'sorted':''}" onclick="pf.sort('${c.k}')">${c.l}<span class="ar">${sk===c.k?(sd>0?'▲':'▼'):'⇅'}</span></th>`).join('');
  const out = [{lab:'<b>Overall</b>', v:tot, cls:'tot'}].concat(rows.map(r=>({lab:bk(r.d), v:r.v})));
  const table = `<div class="pf-scroll"><table class="pf-t pf-dispt"><thead><tr><th class="stk">Last Disposition</th>${th}</tr></thead><tbody>${
    out.map(r=>`<tr class="${r.cls||''}"><td class="stk">${r.lab}</td>${cols.map(c=>`<td class="r">${c.f(r.v)}</td>`).join('')}</tr>`).join('')
  }</tbody></table></div>`;
  return card('Disposition Summary', '', table);
}
function teamSummary(v){
  const sup = v.mode==='sup', edi=isEDI();
  const units = sup ? myTLs().map(t=>({id:t.id, codes:v.codes.filter(c=>tlOf(c)===t.id)})).filter(u=>u.codes.length)
                        .concat(v.codes.filter(c=>!tlOf(c)).map(c=>({id:c, codes:[c], direct:true})))
                    : v.codes.map(c=>({id:c, codes:[c]}));
  const uLab = u => unitName(u,sup);
  const click = u => sup && !u.direct ? `pf.drillTL('${u.id}')` : `pf.drillTC('${u.id}')`;
  const who = sup ? 'TL' : 'TC';
  const waiver = S.tab==='waiver', cols = waiver ? WV_COLS : perfCols();
  const val = (codes,key) => {
    if(edi){ const a=ediSel(S.tab==='daily'? E(codes,S.to) : EMI(codes)); return a[0]>=.5 ? ediVals(a) : null; }
    const m=MB(codes); if(m.cases<.5) return null;
    return waiver ? wvVals(m.res,key) : Object.assign(perfVals(m.base,m.res,m.ptp,m.conn), frSplit(m));
  };
  const sk=S.sort.k, sd=S.sort.d;
  if(edi){ /* EDI: DPD band → TC / TL, band total rows (collapsible) */
    const src = codes => S.tab==='daily'? E(codes,S.to) : EMI(codes);
    const bv = (codes,b) => { const a=src(codes)[b]; return a && a[0]>=.5 ? ediVals(a) : null; };
    const out=[{cells:['<b>Overall</b>', ''], v:ediVals(src(v.codes).Total), cls:'tot'}];
    DPD_EDI.forEach(b=>{
      const tv=bv(v.codes,b); if(!tv) return; const shut=S.fold.has(b);
      out.push({cells:[`<span class="pf-fold">${shut?'▸':'▾'}</span>${bk(b)}`, '<b>Total</b>'], v:tv, cls:'gtot', onclick:`pf.fold('${b}')`, fold:1});
      if(shut) return;
      let rs=units.map(u=>({u, v:bv(u.codes,b)})).filter(r=>r.v); if(sk) rs.sort((x,y)=>(nz(x.v[sk])-nz(y.v[sk]))*sd);
      rs.forEach(r=>out.push({cells:[`<span class="mut">${esc(b)}</span>`, uLab(r.u)], v:r.v, onclick:click(r.u)}));
    });
    const th = cols.map(c=>`<th class="r sort ${sk===c.k?'sorted':''}" onclick="pf.sort('${c.k}')">${c.l}${c.i?' '+ib(c.i):''}<span class="ar">${sk===c.k?(sd>0?'▲':'▼'):'⇅'}</span></th>`).join('');
    const table = `<div class="pf-scroll"><table class="pf-t pf-grp"><thead><tr><th class="stk">DPD</th><th>${who}</th>${th}<th></th></tr></thead><tbody>${
      out.map(r=>`<tr class="${r.cls||''}" ${r.onclick?`onclick="${r.onclick}" style="cursor:pointer"`:''}>${r.cells.map((c,i)=>`<td class="${i===0?'stk':''}">${c}</td>`).join('')}${cols.map(c=>`<td class="r">${c.f(r.v)}</td>`).join('')}<td>${r.onclick&&!r.fold?'<span class="pf-go">›</span>':''}</td></tr>`).join('')
    }</tbody></table></div>`;
    return card(S.tab==='daily' ? 'Daily Performance Summary' : 'MTD Performance Summary', '', table);
  }
  let rs = units.map(u=>({u, v:val(u.codes,u.id)})).filter(r=>r.v);
  if(sk) rs.sort((x,y)=>(nz(x.v[sk])-nz(y.v[sk]))*sd);
  const overall = val(v.codes,'T') || (edi? ediVals([0,0,0,0,0,0]) : perfVals(null,null,0,0));
  const out = [{cells:['<b>Overall</b>'], v:overall, cls:'tot'}]
    .concat(rs.map(r=>({cells:[uLab(r.u)], v:r.v, onclick:click(r.u)})));
  const th = cols.map(c=>`<th class="r sort ${sk===c.k?'sorted':''}" onclick="pf.sort('${c.k}')">${c.l}${c.i?' '+ib(c.i):''}<span class="ar">${sk===c.k?(sd>0?'▲':'▼'):'⇅'}</span></th>`).join('');
  const table = `<div class="pf-scroll"><table class="pf-t"><thead><tr><th class="stk">${who}</th>${th}<th></th></tr></thead><tbody>${
    out.map(r=>`<tr class="${r.cls||''}" ${r.onclick?`onclick="${r.onclick}" style="cursor:pointer"`:''}>${r.cells.map((c,i)=>`<td class="${i===0?'stk':''}">${c}</td>`).join('')}${cols.map(c=>`<td class="r">${c.f(r.v)}</td>`).join('')}<td>${r.onclick?'<span class="pf-go">›</span>':''}</td></tr>`).join('')
  }</tbody></table></div>`;
  const title = edi ? (S.tab==='daily' ? 'Daily Performance Summary' : 'MTD Performance Summary') : waiver ? 'Waiver Summary' : 'Performance Summary';
  return card(title, '', table);
}

/* ---------- TC: Cases tab ---------- */
const OUTCOMES = {loan:['FWD','STAB','RB','NORM'], edl:['FWD','STAB','RB','NORM'], cc:['FWD','STAB','Min Due','Full Paid'], edi:['FWD','PAID']};
const dnum = s => s ? parseInt(s,10) : null;
const dueOf = u => { const ds=data().tcs[data().persona[0]].due||[[5,1]]; let x=hr(u,'due'); for(const [d,w] of ds){ if(x<w) return d; x-=w; } return ds[0][0]; };
/* normalise raw rows to one case object per UUID */
function caseRows(){
  const D=data(), k=kind(), code=D.persona[0];
  if(S._cache && S._cache.p===S.product) return S._cache.rows;
  const rows = D.rows.map(r=>{
    const u=String(r[0]).replace(/[^0-9a-z]/gi,''), c={uuid:r[0], name:maskName(u), ph:phone4(u)};
    const disp = d => d && d!=='—' && d!=='No disposition' ? d : null;
    if(k==='loan'){ Object.assign(c,{bucket:r[1], outcome:({STBL:'STAB'})[r[3]]||r[3], pos:r[5], od:r[4], profile:r[6], disp:disp(r[9]), fu:dnum(r[10]), multi:!!r[13]}); }
    else if(k==='cc'){ const o={UNPAID:'FWD',PARTIAL_PAID:'FWD',MINDUE_PAID:'Min Due',PAID:'Full Paid'}[r[3]]||r[3];
      Object.assign(c,{bucket:r[1], outcome:o, billed:r[4], pos:r[6], mindue:r[5], stab:Math.round(r[5]*(.45+hr(u,'st')*.3)), profile:r[7], disp:disp(r[9]), fu:dnum(r[10]), multi:!!r[13],
        biz: hr(u,'bz')<.82?'Consumer':'Business', sec: hr(u,'sc')<.9?'Unsecured':'Secured', due: dueOf(u)}); }
    else if(k==='edl'){ Object.assign(c,{bucket:r[1], outcome:({Stable:'STAB',Norm:'NORM'})[r[5]]||r[5], pos:r[3], od:r[4], profile:r[6], disp: r[7]&&r[5]==='FWD'?'PTP':null, fu:dnum(r[7]), multi:false}); }
    else { Object.assign(c,{dpd:r[1], outcome:r[2], pos:r[3], od:r[4], emi:r[5], profile:r[6], disp:['RNR','PTP','CB','NC','PTP','PAID'][hash(u)%6], fu: hr(u,'fu')<.45? 14+Math.floor(hr(u,'fd')*14) : null, multi: hr(u,'m')<.1}); }
    c.dispDate = c.disp ? Math.max(meta().start, LAST-Math.floor(hr(u,'dd')*12)) : null;
    c.tag = TAGS[hash(u+'tg')%TAGS.length];
    c.ap = hr(u,'ap')<.55;
    if(c.dpd!=null) c.maxdpd = c.dpd + (hr(u,'mx')<.4 ? 0 : Math.ceil(hr(u,'mv')*20));
    /* Active PTP: PTP disposition on day T stays active till T+1 (Bkt 0 / SMA 0) or T+2 (other buckets, EDI) */
    c.ptp = c.disp==='PTP' && c.outcome==='FWD' && c.dispDate!=null && LAST <= c.dispDate + ((c.bucket==='Bkt 0'||c.bucket==='SMA 0')?1:2);
    c.paid = c.outcome!=='FWD' ? meta().start+Math.floor(hr(u,'lp')*(LAST-meta().start+1)) : (hr(u,'np')<.6 ? -Math.floor(hr(u,'lo')*25) : null);
    return c; });
  S._cache={p:S.product, rows}; return rows;
}
function caseCols(){
  const k=kind(), dash=MUT();
  const uuid = {k:'uuid', l:'UUID', f:c=>`<a class="pf-uuid" onclick="openProfile()" title="Open user profile">${esc(c.uuid)}</a>`};
  const ph = {k:'ph', l:'User Phone', f:c=>`<span class="mono">${c.ph}</span>`};
  const out = {k:'outcome', l:'Outcome', i:'pf.flow', f:c=>flowChip(c.outcome)};
  const amt = (key,l,i) => ({k:key, l, i, r:1, s:1, f:c=>c[key]==null?dash:fRF(c[key])});
  const dt = (key,l,i) => ({k:key, l, i, s:1, f:c=>c[key]==null?dash:dl(c[key])});
  const tail = [{k:'disp', l:'Last Disposition', i:'pf.cat', f:c=>catChip(c.disp)}, dt('dispDate','Last Disposition Date','pf.dispdate'), dt('fu','Follow-up Date','pf.fu')];
  const paid = dt('paid','Last Paid Date','pf.lpd');
  if(k==='cc') return [uuid,ph,out,amt('billed','Total Billed Amount','pf.rba'),amt('pos','POS','pf.pos'),amt('mindue','Min Due Amount','pf.mda'),amt('stab','Stab Amount','pf.ccstabamt'),
    {k:'profile',l:'Profile Type',f:c=>esc(c.profile)},...tail,paid,{k:'biz',l:'Business / Consumer',f:c=>esc(c.biz)},{k:'sec',l:'Secured / Unsecured',f:c=>esc(c.sec)}];
  if(k==='edi') return [uuid,{k:'dpd',l:'DPD',r:1,s:1,f:c=>fI(c.dpd)},{k:'maxdpd',l:'Max DPD',r:1,s:1,f:c=>fI(c.maxdpd)},ph,out,amt('pos','POS','pf.pos'),amt('od','Overdue Amount','pf.od'),amt('emi','EMI Amount','pf.ediemi'),{k:'ap',l:'Autopay',f:c=>c.ap?'True':'False'},
    {k:'profile',l:'Profile Type',f:c=>esc(c.profile)},...tail,paid];
  return [uuid,ph,out,amt('pos','POS','pf.pos'),amt('od','Overdue Amount','pf.od'),
    {k:'profile',l:k==='edl'?'Product Type':'Profile Type',i:k==='edl'?'pf.edlprod':'',f:c=>`<span class="mut">${esc(c.profile)}</span>`},...tail,paid];
}
const caseBkt = c => kind()==='edi' ? (c.dpd<=2?'DPD 1–2':c.dpd<=6?'DPD 3–6':c.dpd<=15?'DPD 7–15':c.dpd<=30?'DPD 16–30':'DPD 30+') : c.bucket;
function caseFilter(c){
  const q=S.q.trim().toLowerCase(), f=S.f;
  if(q){ const digits=q.replace(/\D/g,''); const hit = String(c.uuid).toLowerCase().includes(q) || c.name.toLowerCase().includes(q) || (digits.length>=2 && c.ph.includes(digits)); if(!hit) return false; }
  if(f.multi && (f.multi==='multi') !== c.multi) return false;
  if(f.bkt && caseBkt(c)!==f.bkt) return false;
  if(f.outcome && c.outcome!==f.outcome) return false;
  if(f.disp && (c.disp||'none')!==f.disp) return false;
  if(f.tag && c.tag!==f.tag) return false;
  if(f.ap && (f.ap==='true')!==c.ap) return false;
  if(f.posb){ const b=POSB.find(x=>x[0]===f.posb); if(!(c.pos>=b[2] && c.pos<b[3])) return false; }
  for(const k of ['fu','paid']){ const r=f[k]; if(!r) continue; if(r==='none'){ if(c[k]!=null) return false; continue; } if(c[k]==null || c[k]<r.a || c[k]>r.b) return false; }
  if(kind()==='cc' && f.due.length && !f.due.includes(c.due)) return false;
  return true;
}
function cases(v){
  const D=data(), code=v.codes[0], cols=caseCols();
  const isMine = code===D.persona[0];
  const isE=kind()==='edi', rows=caseRows();
  const OPT = {
    bkt: [isE?'DPD band':'Bucket', (isE?DPD_EDI:meta().bkts).filter(b=>rows.some(c=>caseBkt(c)===b)).map(b=>[b,b])],
    outcome: ['Outcome', OUTCOMES[kind()].map(o=>[o,o])],
    multi: ['Multi-allocation', [['multi','Multi'],['single','Single']]],
    disp: ['Last Disposition', [...new Set(rows.map(c=>c.disp||'none'))].sort().map(d=>[d,d==='none'?'Not set':d])],
    tag: ['Collection tag', TAGS.map(t=>[t,t])],
    posb: ['POS Band', POSB.map(b=>[b[0],b[1]])],
    ap: ['Autopay', [['true','True'],['false','False']]] };
  const sel = key => { const [label,opts]=OPT[key]; return `<label class="pf-flt ${S.f[key]?'on':''}"><span>${label}</span><select onchange="pf.filt('${key}',this.value)"><option value="">All</option>${opts.map(([val,l])=>`<option value="${esc(val)}" ${S.f[key]===val?'selected':''}>${esc(l)}</option>`).join('')}</select></label>`; };
  const more = ['multi','disp','tag','posb'].concat(isE?['ap']:[]);
  const nMore = more.filter(k=>S.f[k]).length;
  const morePop = S.pop==='more' ? `<div class="pf-pop pf-morepop" onclick="event.stopPropagation()">${more.map(k=>{ const [label,opts]=OPT[k];
      return `<label class="pf-mf"><span>${label}</span><select onchange="pf.filt('${k}',this.value)"><option value="">All</option>${opts.map(([val,l])=>`<option value="${esc(val)}" ${S.f[k]===val?'selected':''}>${esc(l)}</option>`).join('')}</select></label>`; }).join('')}
      <div class="acts"><button class="pf-btn sm" onclick="pf.clearMore()">Clear</button><button class="pf-btn sm pri" onclick="pf.pop(event,'more')">Done</button></div></div>` : '';
  /* active-filter chips */
  const chips = [];
  Object.keys(OPT).forEach(k=>{ if(!S.f[k] || (k==='ap'&&!isE)) return; const [label,opts]=OPT[k]; chips.push([k, `${label}: ${(opts.find(o=>o[0]===S.f[k])||[0,S.f[k]])[1]}`]); });
  if(kind()==='cc' && S.f.due.length) chips.push(['due', `Due date: ${S.f.due.slice().sort((a,b)=>a-b).join(', ')}`]);
  ['fu','paid'].forEach(k=>{ if(S.f[k]) chips.push([k, `${k==='fu'?'Follow-up':'Last paid'}: ${drLabel(S.f[k])}`]); });
  const tools = `<div class="pf-tools">
     <div class="pf-search">${SEARCH}<input placeholder="Search name, UUID or mobile" value="${esc(S.q)}" oninput="pf.q(this.value)"></div>
     ${sel('bkt')}${sel('outcome')}
     ${kind()==='cc'? dueBtn() : ''}
     ${dateBtn('fu','Follow-up')}
     ${dateBtn('paid','Last paid')}
     <div class="pf-dd"><button class="pf-flt pf-fltbtn ${nMore?'on':''}" onclick="pf.pop(event,'more')">${FUNNEL}<b>More filters${nMore?` · ${nMore}`:''}</b><span class="chev"></span></button>${morePop}</div></div>
     ${chips.length? `<div class="pf-chips">${chips.map(([k,t])=>`<span class="pf-chip">${esc(t)}<button onclick="pf.unf('${k}')" aria-label="Remove">×</button></span>`).join('')}<button class="pf-chipclr" onclick="pf.clearF()">Clear all</button></div>` : ''}`;
  let body;
  if(!isMine){
    body = `<div class="pf-empty"><b>Case list loads from the live API</b>The prototype carries the case list for ${tcLabel(D.persona[0])} only.<br><br><button class="pf-btn" onclick="pf.tab('summary')">See ${tcLabel(code)}’s summary</button></div>`;
  } else {
    let fr = caseRows().filter(caseFilter);
    if(S.sort.k){ const k=S.sort.k, d=S.sort.d; fr = fr.slice().sort((a,b)=>{ const x=a[k], y=b[k]; if(x==null&&y==null) return 0; if(x==null) return 1; if(y==null) return -1; return (x-y)*d; }); }
    const per=S.per, pages=Math.max(1,Math.ceil(fr.length/per)); if(S.page>pages) S.page=pages;
    const pr = fr.slice((S.page-1)*per, S.page*per);
    const th = c => c.s ? `<th class="${c.r?'r':''} sort ${S.sort.k===c.k?'sorted':''}" onclick="pf.sort('${c.k}')">${c.l}${c.i?' '+ib(c.i):''}<span class="ar">${S.sort.k===c.k?(S.sort.d>0?'▲':'▼'):'⇅'}</span></th>`
                        : `<th class="${c.r?'r':''} ${c.k==='uuid'?'stk':''}">${c.l}${c.i?' '+ib(c.i):''}</th>`;
    const lo = fr.length? (S.page-1)*per+1 : 0, hi=Math.min(fr.length, S.page*per);
    const win = []; for(let i=Math.max(1,S.page-2); i<=Math.min(pages,S.page+2); i++) win.push(i);
    body = `<div class="pf-scroll"><table class="pf-t flat"><thead><tr>${cols.map(th).join('')}</tr></thead>
      <tbody>${pr.length? pr.map(c=>`<tr>${cols.map(col=>`<td class="${col.r?'r':''} ${col.k==='uuid'?'stk':''}">${col.f(c)}</td>`).join('')}</tr>`).join('') : `<tr><td colspan="${cols.length}"><div class="pf-empty"><b>No matching cases</b>Change the filters or search.</div></td></tr>`}</tbody></table></div>
      <div class="pf-pager"><span><b>${lo}–${hi}</b> of <b>${fr.length}</b> </span>
      <div class="pg"><button onclick="pf.page(-1)" ${S.page<=1?'disabled':''}>‹</button>${win.map(i=>`<button class="${S.page===i?'on':''}" onclick="pf.page(0,${i})">${i}</button>`).join('')}<button onclick="pf.page(1)" ${S.page>=pages?'disabled':''}>›</button></div>
      <select onchange="pf.per(+this.value)">${[10,25,50].map(n=>`<option value="${n}" ${S.per===n?'selected':''}>${n} / page</option>`).join('')}</select></div>`;
  }
  const n = isMine ? D.rowsTotal : (isEDI()? E([code],LAST).Total[0] : M([code]).cases);
  return `<div class="pf-card"><div class="pf-card-h"><h3>Assigned Cases (${fI(n)})</h3><button class="pf-btn sm" onclick="downloadPortfolio()">⤓ Download</button></div>${tools}${body}</div>`;
}
/* CC due-date multiselect (1–31) */
function sbBtn(){
  const L=isEDI()? DPD_EDI : meta().bkts, on=S.sb, nm=isEDI()?'DPD band':'Bucket';
  const lbl = !on.length? 'All' : on.length<=2? on.join(', ') : `${on.length} selected`;
  const pop = S.pop==='sb' ? `<div class="pf-pop pf-drpop pf-pop-r pf-sbpop" onclick="event.stopPropagation()" id="pfSbPop"><h4>${nm}</h4>
     ${L.map(b=>`<label><input type="checkbox" value="${esc(b)}" ${on.includes(b)?'checked':''}>${esc(b)}</label>`).join('')}
     <div class="acts"><button class="pf-btn sm" onclick="pf.sbSet([])">Clear</button><button class="pf-btn sm pri" onclick="pf.sbApply()">Apply</button></div></div>` : '';
  return `<div class="pf-dd"><button class="pf-flt pf-fltbtn ${on.length?'on':''}" onclick="pf.pop(event,'sb')"><span>${nm}</span><b>${esc(lbl)}</b><span class="chev"></span></button>${pop}</div>`;
}
function dueBtn(big){
  const on=S.f.due, lbl = !on.length? 'All' : on.length<=3? on.slice().sort((a,b)=>a-b).join(', ') : `${on.length} dates`;
  const pop = S.pop==='due' ? `<div class="pf-pop pf-drpop ${big?'pf-pop-r':''}" onclick="event.stopPropagation()" id="pfDuePop"><h4>Due date (day of month)</h4>
     <div class="pf-duegrid">${Array.from({length:31},(_,i)=>i+1).map(d=>`<label class="${on.includes(d)?'on':''}"><input type="checkbox" value="${d}" ${on.includes(d)?'checked':''} onchange="this.parentNode.classList.toggle('on',this.checked)">${d}</label>`).join('')}</div>
     <div class="acts"><button class="pf-btn sm" onclick="pf.dueSet([])">Clear</button><button class="pf-btn sm pri" onclick="pf.dueApply()">Apply</button></div></div>` : '';
  return `<div class="pf-dd"><button class="pf-flt pf-fltbtn ${on.length?'on':''}" onclick="pf.pop(event,'due')"><span>Due date</span><b>${lbl}</b><span class="chev"></span></button>${pop}</div>`;
}
/* date range filter (calendar range picker) */
const isoOf = d => d<=0 ? `2026-10-${String(d+31).padStart(2,'0')}` : d>30 ? `2026-12-${String(d-30).padStart(2,'0')}` : `2026-11-${String(d).padStart(2,'0')}`;
function isoNum(v){ if(!v) return null; const [y,m,d]=v.split('-').map(Number); if(y!==2026) return m? (y<2026? -99 : 99) : null; return m===11? d : m===10? d-31 : m===12? d+30 : (m<10? -99 : 99); }
function drLabel(r){ if(!r) return 'All'; if(r==='none') return 'Not set'; const a=r.a<=-99?null:r.a, b=r.b>=99?null:r.b; if(a!=null&&b!=null) return a===b? dl(a) : `${dl(a)} – ${dl(b)}`; return a!=null? `from ${dl(a)}` : `till ${dl(b)}`; }
function dateBtn(k,label){
  const r=S.f[k], st=meta().start;
  const pre = k==='fu'
    ? [[`Today`,LAST,LAST],['Next 7 days',LAST+1,LAST+7],['Missed',st,LAST-1]]
    : [['This cycle',st,LAST],['Last 7 days',LAST-6,LAST],['Before this cycle',-99,st-1]];
  const pop = S.pop==='dr:'+k ? `<div class="pf-pop pf-drpop" onclick="event.stopPropagation()">
     <h4>${label}</h4>
     <div class="pf-presets">${pre.map(([l,a,b])=>`<button class="pf-fc ${r&&r.a===a&&r.b===b?'on':''}" onclick="pf.dr('${k}',${a},${b})">${l}</button>`).join('')}<button class="pf-fc ${r==='none'?'on':''}" onclick="pf.dr('${k}','none')">${k==='fu'?'Not set':'Never paid'}</button></div>
     <h4>Custom range</h4>
     <div class="pf-dates"><label>From<input type="date" id="pfDrA" value="${r&&r!=='none'&&r.a>-99?isoOf(r.a):''}"></label><label>To<input type="date" id="pfDrB" value="${r&&r!=='none'&&r.b<99?isoOf(r.b):''}"></label></div>
     <div class="acts"><button class="pf-btn sm" onclick="pf.dr('${k}',null)">Clear</button><button class="pf-btn sm pri" onclick="pf.drApply('${k}')">Apply</button></div></div>` : '';
  return `<div class="pf-dd"><button class="pf-flt pf-fltbtn ${r?'on':''}" onclick="pf.pop(event,'dr:${k}')"><span>${label}</span>${CAL}<b>${drLabel(r)}</b><span class="chev"></span></button>${pop}</div>`;
}
function flowChip(f){ const s=String(f||''); const map={FWD:'fwd',STAB:'stbl',NORM:'norm',RB:'rb','Min Due':'mindue','Full Paid':'paid',PAID:'paid'}; return `<span class="pf-ch ${map[s]||'cat'}">${esc(s.toUpperCase())}</span>`; }
function catChip(c){ if(!c) return MUT(); return `<span class="pf-ch ${c==='PTP'?'ptp':'cat'}">${esc(c)}</span>`; }

/* ---------- info tooltips ---------- */
Object.assign(INFO, {
  'pf.cases':{t:'Allocated Cases', f:'Cases allocated to the agent (one row per customer). Borrow: current_month_collections_mis · CC: current_month_collections_mis_cc · EDL: bank_collections_mis · EDI: EDI MIS, allocated that day.'},
  'pf.pos':{t:'POS', f:'Principal outstanding, ₹. EDL: principal_outstanding.'},
  'pf.od':{t:'Overdue Amount', f:'Total overdue to clear the bucket. Borrow: MIS emi · EDL: total_overdue · EDI: EMI × DPD.'},
  'pf.posres':{t:'Resolved POS', f:'Flow buckets only (Borrow / CC Bkt 0–3, EDL SMA 0–2). POS of cases that left FWD and are still resolved. % of flow allocated POS.'},
  'pf.recamt':{t:'Recovered Amount', f:'Recovery buckets only (Borrow / CC Bkt 4+, EDL SS 1+). Amount collected. % of recovery allocated POS.'},
  'pf.stblpos':{t:'STAB POS', f:'POS of resolved cases now STAB (paid 1 EMI, bucket held). % of allocated POS.', n:'Live: monthlyPOSAmount.stable (agent-summary).'},
  'pf.rbnormpos':{t:'Rollback + NORM POS', f:'POS of resolved cases now RB or NORM. % of allocated POS.', n:'Live: monthlyPOSAmount.rollback + normalized.'},
  'pf.mindue':{t:'Min Due', f:'POS of CC cases resolved as MINDUE_PAID. % of allocated POS.'},
  'pf.fulldue':{t:'Full Due', f:'POS of CC cases resolved as PAID (full bill). % of allocated POS.'},
  'pf.ccstab':{t:'STAB (CC)', f:'POS of CC cases that paid the stab amount (bucket held, not min due).', n:'Not in the current CC MIS — BE to add a STAB flag.'},
  'pf.ccstabamt':{t:'Stab Amount', f:'Amount the CC customer must pay to hold the current bucket.', n:'Illustrative in prototype.'},
  'pf.rba':{t:'Total Billed Amount', f:'CC statement amount (remaining_bill_amount).'},
  'pf.mda':{t:'Min Due Amount', f:'CC min_due_amount.'},
  'pf.ptp':{t:'Active PTPs', f:'Cases still FWD with a PTP disposition on day T. Active till T+1 in Bkt 0 / SMA 0, T+2 in other buckets. Dropped after that.'},
  'pf.contacted':{t:'MTD Connected', f:'Distinct customers with ≥1 contact disposition (PTP, CB, PAID, RTP, DISPUTE …) from cycle start to end date.'},
  'pf.edires':{t:'Resolved POS (EDI)', f:'POS of cases that paid the day’s instalment (FWD → PAID). Daily: that day · MTD: daily average.'},
  'pf.ediemi':{t:'EMI Amount', f:'Daily instalment amount (EDI).'},
  'pf.wvcases':{t:'Collected Cases', f:'Cases with an approved waiver AND payment received in the cycle.'},
  'pf.wvamt':{t:'Collectable Amount (b)', f:'Late penalty (LP) + late interest (LI) outstanding on those cases at approval.'},
  'pf.wvpen':{t:'Penal Collected (c)', f:'LP + LI actually collected on those cases.'},
  'pf.wvpct':{t:'Waiver %', f:'(b − c) ÷ b — share of LP + LI given up.'},
  'pf.due':{t:'Due Date', f:'Due date of the allocated CC bill.'},
  'pf.flow':{t:'Outcome', f:'Borrow / EDL: FWD · STAB · RB · NORM\nCC: FWD · STAB · Min Due · Full Paid\nEDI: FWD · PAID'},
  'pf.cat':{t:'Last Disposition', f:'Latest TC disposition category (collection_note.category_code). Renamed from “Category”.'},
  'pf.dispdate':{t:'Last Disposition Date', f:'created_at of the latest disposition (lastDispositionUpdate).', n:'Illustrative in prototype.'},
  'pf.fu':{t:'Follow-up Date', f:'Next follow-up / PTP date set by the agent.'},
  'pf.lpd':{t:'Last Paid Date', f:'Date of the customer’s latest successful repayment.', n:'Illustrative in prototype.'},
  'pf.edlprod':{t:'Product Type', f:'EDL product_name (edl_inventory / edl_migrated …).'},
});

/* ---------- actions ---------- */
const reset = () => { S.du=[]; S.sb=[]; S.fold=new Set(); S.drillTC=null; S.drillTL=null; S.sel=null; S.sort={k:null,d:-1}; S.q=''; S.page=1; S.pop=null; S.f=F0(); };
window.pf = {
  role(r){ S.role=r; reset(); S.tab=defTab(r==='tc'?'tc':'x'); render(); },
  product(p){ S.product=p; reset(); S._cache=null; S.from=meta().start; S.to=LAST; S.tab=defTab(view().mode); render(); },
  tab(t){ S.tab=t; S.pop=null; S.sort={k:null,d:-1}; render(); },
  home(){ if(S.drillTL) S.sel=null; S.drillTC=null; S.drillTL=null; S.q=''; S.tab=defTab('x'); render(); },
  drillTL(t){ S.drillTL=t; S.drillTC=null; S.sel=null; S.q=''; S.sort={k:null,d:-1}; render(); window.scrollTo({top:0,behavior:'smooth'}); },
  drillTC(c){ S.drillTC=c; S.tab= c===data().persona[0]?'cases':'summary'; S.q=''; S.page=1; S.sort={k:null,d:-1}; render(); window.scrollTo({top:0,behavior:'smooth'}); },
  fold(b){ S.fold.has(b)? S.fold.delete(b) : S.fold.add(b); render(); },
  sort(k){ if(S.sort.k===k) S.sort.d*=-1; else { S.sort.k=k; S.sort.d=-1; } S.page=1; render(); },
  filt(k,val){ S.f[k]=val; S.page=1; render(); },
  clearF(){ S.f=F0(); S.page=1; render(); },
  clearMore(){ ['multi','disp','tag','posb','ap'].forEach(k=>S.f[k]=''); S.page=1; render(); },
  unf(k){ S.f[k] = k==='due'? [] : (k==='fu'||k==='paid')? null : ''; S.page=1; render(); },
  duSet(a){ S.du=a; S.pop=null; render(); },
  duApply(){ pf.duSet([...document.querySelectorAll('#pfDuPop input:checked')].map(i=>i.value)); },
  sbSet(a){ S.sb=a; S.pop=null; render(); },
  sbApply(){ pf.sbSet([...document.querySelectorAll('#pfSbPop input:checked')].map(i=>i.value)); },
  dueSet(a){ S.f.due=a; S.pop=null; S.page=1; render(); },
  dueApply(){ pf.dueSet([...document.querySelectorAll('#pfDuePop input:checked')].map(i=>+i.value)); },
  dr(k,a,b){ S.f[k] = a==='none' ? 'none' : (a==null ? null : {a,b}); S.pop=null; S.page=1; render(); },
  drApply(k){ const g=id=>isoNum((document.getElementById(id)||{}).value); let a=g('pfDrA'), b=g('pfDrB'); if(a==null&&b==null){ toast('Pick a from or to date'); return; } if(a==null) a=-99; if(b==null) b=99; if(a>b) [a,b]=[b,a]; pf.dr(k,a,b); },
  per(n){ S.per=n; S.page=1; render(); },
  q(val){ S.q=val; S.page=1; const pos=document.activeElement&&document.activeElement.selectionStart; render(); const el=document.querySelector('#pfRoot .pf-search input'); if(el){ el.focus(); try{el.setSelectionRange(pos,pos);}catch(e){} } },
  page(d,abs){ S.page = abs || S.page+d; if(S.page<1) S.page=1; render(); },
  pop(e,k){ e.stopPropagation(); S.pop = S.pop===k? null : k; render(); },
  selAll(){ S.sel=null; S.pop=null; render(); },
  selApply(){ const boxes=[...document.querySelectorAll('#pfSelPop input[type=checkbox]')]; const on=boxes.filter(b=>b.checked).map(b=>b.dataset.c); if(!on.length){ toast('Select at least one'); return; } S.sel = on.length===boxes.length? null : new Set(on); S.pop=null; render(); },
  range(a,b){ S.from=a; S.to=b; S.pop=null; render(); },
  rangeApply(){ const st=meta().start; const rd = id => { const v=(document.getElementById(id)||{}).value||''; return v.slice(0,7)==='2026-11'? parseInt(v.slice(8,10),10) : NaN; };
    let a=rd('pfFrom'), b=rd('pfTo'); if(isNaN(a)||isNaN(b)){ toast(`Pick dates between ${dl(st)} and ${dl(LAST)}`); return; } if(a>b) [a,b]=[b,a];
    S.from=Math.min(LAST,Math.max(st,a)); S.to=Math.min(LAST,Math.max(st,b)); S.pop=null; render(); },
};
document.addEventListener('click', e=>{ if(S.pop && !e.target.closest('.pf-pop')){ S.pop=null; render(); } });
document.addEventListener('keydown', e=>{ if(e.key==='Escape' && S.pop){ S.pop=null; render(); } });

/* ---------- download: the table on screen (cases → all filtered rows) ---------- */
window.downloadPortfolio = function(){
  const v=view(); let rows, name;
  const strip = h => String(h).replace(/<[^>]+>/g,' ').replace(/\s+/g,' ').trim().replace(/,/g,'');
  if(v.mode==='tc' && S.tab==='cases'){
    if(v.codes[0]!==data().persona[0]){ toast('Case list download comes from the live API'); return; }
    const cols=caseCols(); rows=[cols.map(c=>c.l)].concat(caseRows().filter(caseFilter).map(c=>cols.map(col=>strip(col.f(c)))));
    name=`cases_${S.product}_${v.codes[0]}.csv`;
  } else {
    const t=document.querySelectorAll('#pfRoot table.pf-t'); rows=[]; t.forEach(tb=>{ tb.querySelectorAll('tr').forEach(tr=>rows.push([...tr.children].map(td=>strip(td.innerHTML)))); rows.push([]); });
    name=`${v.mode}_${S.tab}_${S.product}_${S.from}-${S.to}nov.csv`;
  }
  const blob=new Blob([rows.map(r=>r.join(',')).join('\n')],{type:'text/csv'}); const url=URL.createObjectURL(blob);
  const a=document.createElement('a'); a.href=url; a.download=name; a.click(); URL.revokeObjectURL(url);
  toast(`Downloaded ${name}`);
};

/* ---------- allocation file (TL / Supervisor): one row per allocated case in scope ---------- */
window.downloadAllocation = function(){
  const v=view(), D=data(), edi=isEDI(), cc=kind()==='cc', due=dueSel();
  const head=['UUID', edi?'DPD band':'Bucket'].concat(cc?['Due date']:[]).concat(['POS','TC','TL','Supervisor','Allocation date']);
  const rows=[head]; const ad=dl(meta().start);
  v.codes.forEach(c=>{
    let parts;
    if(edi){ const e=E([c],LAST); parts=DPD_EDI.map(b=>[b,e[b]]); } else parts=Object.entries(D.tcs[c].b);
    parts.forEach(([b,a])=>{
      if(S.sb.length && !S.sb.includes(b)) return; const n=Math.round(nz(a&&a[0])), avg=n? nz(a[1])/n : 0;
      for(let i=0;i<n;i++){
        const u=(hash(c+b+i)>>>0).toString(16).padStart(8,'0').slice(0,8);
        let dd=null; if(cc){ const ds=D.tcs[c].due||[]; dd = ds.length? ds[hash(u)%ds.length][0] : null; if(due && !due.includes(dd)) continue; }
        rows.push([u,b].concat(cc?[dd?ord(dd):'']:[]).concat([Math.round(avg*(.6+.8*hr(u,'ps'))), tcLabel(c), tlOf(c)? tlLabel(tlOf(c)) : '', supOf(c), ad]));
      }
    });
  });
  const name=`allocation_${S.product}_${v.mode==='sup'?mySup():v.tl}.csv`;
  const blob=new Blob([rows.map(r=>r.join(',')).join('\n')],{type:'text/csv'}); const url=URL.createObjectURL(blob);
  const a=document.createElement('a'); a.href=url; a.download=name; a.click(); URL.revokeObjectURL(url);
  toast(`Downloaded ${name} · ${fI(rows.length-1)} cases`);
};

/* ---------- resizable columns: drag the right edge of any header; widths kept across re-renders ---------- */
const COLW = {};
const tblKey = t => { const card=t.closest('.pf-card'), h=card&&card.querySelector('.pf-card-h h3'); return `${S.role}|${S.product}|${h?h.textContent.trim():''}`; };
function freeze(t){ /* switch a table to fixed layout at its current column widths */
  if(t.dataset.fixed) return; const ths=[...t.querySelectorAll('thead th')], ws=ths.map(th=>th.getBoundingClientRect().width);
  ths.forEach((th,i)=>th.style.width=ws[i]+'px'); t.style.tableLayout='fixed'; t.style.width=ws.reduce((a,b)=>a+b,0)+'px'; t.style.minWidth='0'; t.dataset.fixed=1; }
function decorateCols(){
  document.querySelectorAll('#pfRoot table.pf-t').forEach(t=>{
    const tk=tblKey(t), saved=COLW[tk], ths=[...t.querySelectorAll('thead th')];
    if(saved){ freeze(t); ths.forEach((th,i)=>{ if(saved[i]) th.style.width=saved[i]+'px'; }); t.style.width=ths.reduce((a,th)=>a+parseFloat(th.style.width||0),0)+'px'; }
    ths.forEach((th,i)=>{
      if(th.querySelector('.pf-rz')) return;
      const h=document.createElement('span'); h.className='pf-rz'; th.appendChild(h);
      h.addEventListener('mousedown', e=>{
        e.preventDefault(); e.stopPropagation(); freeze(t); const x0=e.clientX, w0=parseFloat(th.style.width), tw0=parseFloat(t.style.width); document.body.classList.add('pf-resizing');
        const mv = ev => { const w=Math.max(48, Math.round(w0+ev.clientX-x0)); th.style.width=w+'px'; t.style.width=(tw0+w-w0)+'px'; (COLW[tk]=COLW[tk]||{})[i]=w; };
        const up = () => { document.removeEventListener('mousemove',mv); document.removeEventListener('mouseup',up); document.body.classList.remove('pf-resizing');
          const swallow = ev => { ev.stopPropagation(); ev.preventDefault(); }; th.addEventListener('click', swallow, {capture:true, once:true}); setTimeout(()=>th.removeEventListener('click', swallow, {capture:true}), 0); };
        document.addEventListener('mousemove',mv); document.addEventListener('mouseup',up);
      });
      h.addEventListener('click', e=>e.stopPropagation());
      h.addEventListener('dblclick', e=>{ e.stopPropagation(); delete COLW[tk]; render(); }); /* double-click: reset widths */
    });
  });
}

['borrow','cc','edl'].forEach(p=>{ D0[p]=buildTeam(p); });
render();
})();
