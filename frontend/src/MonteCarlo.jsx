import {SaveRun} from './History'
import React,{useEffect,useState} from 'react'
import {money} from './Network'

function exportTrials({settings,trials}){
 const fields=[...Object.keys(settings),...Object.keys(trials[0])]
 const lines=trials.map(t=>[...Object.values(settings),...Object.values(t)].join(','))
 const link=document.createElement('a')
 link.href=URL.createObjectURL(new Blob([[fields.join(','),...lines].join('\r\n')],{type:'text/csv'}))
 link.download='FinShield-trials-'+settings.size+'-'+settings.seed+'.csv'
 link.click()
 setTimeout(()=>URL.revokeObjectURL(link.href),1000)
}

function Histogram({title,values,max,color}){
 const width=Math.ceil((max+1)/6)
 const bins=Array.from({length:Math.ceil((max+1)/width)},(_,i)=>{
  const from=i*width,to=Math.min(max,from+width-1)
  return {label:from===to?from:from+'–'+to,count:0}
 })
 for(const value of values)bins[Math.floor(value/width)].count++
 const peak=Math.max(...bins.map(b=>b.count))
 return <section className="panel p-5">
  <h2 className="font-bold">{title}</h2>
  <p className="muted mb-4">Number of trials per range</p>
  {bins.map(b=><div key={b.label} className="flex items-center gap-2 text-xs my-3">
   <span className="w-24">{b.label}</span>
   <div className="flex-1 h-3 bg-slate-100 rounded"><div className="h-full rounded" style={{background:color,width:100*b.count/peak+'%'}}/></div>
   <b className="w-10 text-right">{b.count}</b>
  </div>)}
 </section>
}

function Outcomes({report,replay}){
 const {settings:s,summary:r,trials}=report
 const [sort,order]=useState('failed')
 const [page,go]=useState(0)
 const sorted=[...trials].sort((a,b)=>b[sort]-a[sort]||b.gross_losses-a.gross_losses||a.trial-b.trial)
 const digits=v=>v.toLocaleString('en-IN',{maximumFractionDigits:2})
 const metrics=[
  ['Average failures',digits(r.mean_failed),'Worst run: '+r.max_failed+' of '+s.size],
  ['Widespread failure',digits(100*r.widespread_rate)+'%',r.widespread_count+' of '+s.runs+' trials'],
  ['Mean gross loss',money(+r.mean_losses.toFixed(2)),'Maximum: '+money(r.max_losses)],
  ['95th percentile',money(r.p95_losses),'Gross losses per trial']
 ]
 return <div className="min-w-0 space-y-4">
  <div className="grid grid-cols-2 xl:grid-cols-4 gap-3">
   {metrics.map(([label,v,detail])=><div className="panel p-4" key={label}>
    <p className="label">{label}</p><strong className="block text-xl my-2">{v}</strong><p className="text-xs text-slate-500">{detail}</p>
   </div>)}
  </div>
  <p className="text-sm text-slate-600" role="status"><b>{s.runs.toLocaleString('en-IN')} trials · {s.size} banks · Seed {s.seed}</b> — Widespread means at least {r.threshold_banks} banks fail ({s.threshold_pct}% threshold).</p>
  <div className="grid lg:grid-cols-2 gap-4">
   <Histogram title="Banks that failed" values={trials.map(t=>t.failed)} max={s.size} color="#ce4657"/>
   <Histogram title="Gross losses (₹ crore)" values={trials.map(t=>t.gross_losses)} max={r.max_losses} color="#2c65c9"/>
  </div>
  <section className="panel overflow-hidden">
   <div className="row flex-wrap p-4"><h2 className="font-bold">Trial explorer</h2>
    <select aria-label="Sort trials" className="field w-auto" value={sort} onChange={e=>{order(e.target.value);go(0)}}>
     <option value="failed">Most failures</option><option value="gross_losses">Highest losses</option>
    </select>
   </div>
   <div className="overflow-auto"><table className="text-sm w-full"><thead><tr>{['Trial','Bank','Shock','Bond drop','Failed','Gross losses','Scenario'].map(t=><th key={t}>{t}</th>)}</tr></thead>
    <tbody>{sorted.slice(page*10,page*10+10).map(t=><tr key={t.trial}>
     <td>#{t.trial}</td><td>{t.bank_id}</td><td>{money(t.shock_amount)}</td><td>{t.price_drop}%</td>
     <td className={t.widespread?'text-rose-700 font-bold':''}>{t.failed}</td><td>{money(t.gross_losses)}</td>
     <td><button className="text-blue-700 font-semibold" aria-label={'Open trial '+t.trial} onClick={()=>replay(t)}>Open →</button></td>
    </tr>)}</tbody>
   </table></div>
   <div className="row p-4"><button className="btn" disabled={!page} onClick={()=>go(page-1)}>Previous</button>
    <span className="muted">{page+1} / {Math.ceil(s.runs/10)}</span>
    <button className="btn" disabled={(page+1)*10>=s.runs} onClick={()=>go(page+1)}>Next</button></div>
  </section>
 </div>
}

export default function MonteCarlo({size,replay,saved}){
 const [settings,set]=useState(saved||{size,runs:1000,seed:42,max_shock:180,max_drop:size===4?0:20,threshold_pct:50})
 const [report,show]=useState(null),[error,fail]=useState(false),[retry,again]=useState(0)
 const valid=Object.values(settings).every(x=>x!==''&&Number.isInteger(x))&&settings.seed>=0&&settings.seed<=2147483647
 const change=patch=>{set({...settings,...patch});show(null);fail(false)}
 useEffect(()=>{
  if(!valid)return
  let active=true
  const controller=new AbortController()
  const timer=setTimeout(async()=>{
   const timeout=setTimeout(()=>controller.abort(),45000)
   try{
    const response=await fetch('/monte-carlo',{method:'POST',signal:controller.signal,headers:{'Content-Type':'application/json'},body:JSON.stringify(settings)})
    if(!response.ok)throw Error()
    const result=await response.json()
    if(active)show(result)
   }catch{if(active)fail(true)}finally{clearTimeout(timeout)}
  },350)
  return ()=>{active=false;clearTimeout(timer);controller.abort()}
 },[settings,retry,valid])
 return <>
  <div className="row flex-wrap py-6">
   <div><h1 className="text-3xl font-bold tracking-tight">Monte Carlo simulation</h1>
   <p className="muted mt-1">Random shocks on one fixed network, without support. These frequencies describe synthetic trials only.</p></div>
   <div className="flex gap-2 flex-wrap"><SaveRun kind="Monte Carlo" settings={report?.settings} disabled={!report}/><button className="btn" disabled={!report} onClick={()=>exportTrials(report)}>Export trials CSV</button></div>
  </div>
  <div className="grid gap-5 md:grid-cols-[240px_minmax(0,1fr)] xl:grid-cols-[275px_minmax(0,1fr)]">
   <aside className="panel p-5 space-y-4 self-start">
    <h2 className="text-lg font-bold">Experiment settings</h2>
    <label className="block label">Bank count<select className="field mt-1" value={settings.size} onChange={e=>change({size:+e.target.value,max_drop:+e.target.value===4?0:settings.size===4?20:settings.max_drop})}>
     {Array.from({length:97},(_,i)=><option key={i} value={i+4}>{i+4} banks</option>)}</select></label>
    <label className="block label">Trials<select className="field mt-1" value={settings.runs} onChange={e=>change({runs:+e.target.value})}>
     {[100,500,1000,2500,5000].map(v=><option key={v} value={v}>{v.toLocaleString('en-IN')}</option>)}</select></label>
    <label className="block label">Random seed<input className="field mt-1" type="number" min="0" max="2147483647" value={settings.seed} onChange={e=>change({seed:e.target.value===''?'':+e.target.value})}/></label>
    {[['max_shock','Max initial loss',300,5],['max_drop','Max bond drop',100,1],['threshold_pct','Widespread threshold',100,1]].map(([k,label,max,step])=>
     <label className="block label" key={k}><span className="row mb-2">{label}<b className="text-blue-700">{k==='max_shock'?money(settings[k]):settings[k]+'%'}</b></span>
     <input aria-label={label} type="range" min={k==='threshold_pct'?1:0} max={max} step={step} disabled={settings.size===4&&k==='max_drop'} value={settings[k]} onChange={e=>change({[k]:+e.target.value})}/></label>)}
    <p className="muted border-t border-slate-200 pt-4">Each trial independently picks a bank and draws uniformly from zero to each maximum in ₹5 crore and 1% steps. The seed repeats the draws. Settings update automatically.</p>
   </aside>
   {!valid?<p role="alert">Enter a whole seed from 0 to 2147483647.</p>:error?<div role="alert">Unable to run the experiment. <button className="btn" onClick={()=>{fail(false);again(retry+1)}}>Retry</button></div>:report?<Outcomes report={report} replay={t=>replay(t,settings.size)}/>:<p role="status">Running {settings.runs} trials…</p>}
  </div>
 </>
}
