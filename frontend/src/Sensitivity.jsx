import {SaveRun} from './History'
import React,{useEffect,useState} from 'react'

const factors={capital:'Increase opening capital',exposure:'Reduce loan amounts',bonds:'Reduce bond holdings'}
const num=v=>v.toLocaleString('en-IN',{maximumFractionDigits:2})
const pct=v=>num(100*v)+'%'
const cash=v=>'₹'+num(v)+' Cr'
const label=v=>v===0?'Base':(v>0?'+':'')+v+'%'
const metrics={
 mean_failed:['Average failures',num],
 mean_losses:['Average gross loss',cash],
 widespread_rate:['Widespread failure',pct],
 p95_losses:['95th percentile loss',cash]
}

function download({settings,levels}){
 const fields=[...Object.keys(settings),...Object.keys(levels[0])]
 const rows=levels.map(row=>[...Object.values(settings),...Object.values(row)].join(','))
 const link=document.createElement('a')
 link.href=URL.createObjectURL(new Blob([[fields.join(','),...rows].join('\r\n')],{type:'text/csv'}))
 link.download='FinShield-sensitivity-'+settings.parameter+'-'+settings.seed+'.csv'
 link.click()
 setTimeout(()=>URL.revokeObjectURL(link.href),1000)
}

function Comparison({report}){
 const {settings:s,levels}=report
 const [metric,choose]=useState('mean_failed'),[index,select]=useState(2)
 const base=levels[0],row=levels[index],format=metrics[metric][1]
 const peak=Math.max(...levels.map(r=>r[metric]))||1
 const cards=[
  ['Average failures',num(row.mean_failed),num(base.mean_failed)],
  ['Average gross loss',cash(row.mean_losses),cash(base.mean_losses)],
  ['Widespread failure',pct(row.widespread_rate),pct(base.widespread_rate)]
 ]
 return <div className="min-w-0 space-y-4">
  <section className="panel p-5">
   <div className="row flex-wrap"><h2 className="text-lg font-bold">{factors[s.parameter]}</h2>
    <select className="field w-auto max-w-full" aria-label="Chart metric" value={metric} onChange={e=>choose(e.target.value)}>
     {Object.entries(metrics).map(([id,[name]])=><option key={id} value={id}>{name}</option>)}
    </select>
   </div>
   <p role="status" className="muted mt-1">{num(s.runs)} paired trials per level · {s.size} banks · Seed {s.seed}</p>
   <div className="mt-4 space-y-1">
    {levels.map((r,i)=><button key={i} aria-pressed={i===index} aria-label={'Compare '+label(r.change_pct)}
     className={'flex items-center gap-2 sm:gap-4 rounded-lg w-full p-2 text-sm '+(index===i?'bg-blue-50 text-blue-800 font-bold':'hover:bg-slate-50')}
     onClick={()=>select(i)}>
     <span className="w-12 text-left">{label(r.change_pct)}</span>
     <span className="flex-1 bg-slate-100 rounded h-5"><span className="block rounded h-full" style={{width:100*r[metric]/peak+'%',background:i===0?'#64748b':index===i?'#1d53b5':'#769cdb'}}/></span>
     <span className="w-24 text-right">{format(r[metric])}</span>
    </button>)}
   </div>
   <p className="muted mt-3">Select a bar to compare it with the original network. Widespread failure means at least {row.threshold_banks} banks fail.</p>
  </section>
  <h2 className="font-bold">{label(row.change_pct)} · {factors[s.parameter]}</h2>
  <div className="grid sm:grid-cols-3 gap-3">
   {cards.map(([title,value,start])=><div key={title} className="panel p-4"><div className="label">{title}</div><b className="block text-xl my-1">{value}</b><span className="muted">Base {start}</span></div>)}
  </div>
  <section className="panel p-5">
   <h2 className="font-bold">How often did the outcome change?</h2>
   <div className="flex rounded-full overflow-hidden h-3 my-4" aria-hidden="true">
    {['#00735c','#cbd5e1','#bb3445'].map((color,i)=><span key={color} style={{background:color,width:pct([row.fewer_failures,row.unchanged,row.more_failures][i]/s.runs)}}/>)}
   </div>
   <div className="flex gap-x-6 gap-y-1 flex-wrap text-sm"><span><b className="text-teal-700">{num(row.fewer_failures)}</b> fewer failures</span><span><b>{num(row.unchanged)}</b> same count</span><span><b className="text-rose-700">{num(row.more_failures)}</b> more failures</span></div>
   <p className="muted mt-3">Each count represents trials compared with the same shock at baseline. The worst trial at this level had {row.max_failed} failures.</p>
  </section>
 </div>
}

export default function Sensitivity({size,saved}){
 const [settings,set]=useState(saved||{size,parameter:'capital',runs:1000,seed:42,max_shock:180,max_drop:size===4?0:20,threshold_pct:50})
 const [report,show]=useState(null),[error,fail]=useState(false)
 const valid=Number.isInteger(settings.seed)&&settings.seed>=0&&settings.seed<=2147483647
 const change=patch=>{show(null);fail(false);set({...settings,...patch})}
 useEffect(()=>{
  if(!valid)return
  let active=true
  const controller=new AbortController()
  const timer=setTimeout(async()=>{
   const timeout=setTimeout(()=>controller.abort(),60000)
   try{
    const response=await fetch('/sensitivity',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(settings),signal:controller.signal})
    if(!response.ok)throw Error()
    const data=await response.json()
    if(active)show(data)
   }catch{if(active)fail(true)}finally{clearTimeout(timeout)}
  },350)
  return ()=>{active=false;clearTimeout(timer);controller.abort()}
 },[settings,valid])
 return <>
  <div className="row py-6 flex-wrap"><div><h1 className="text-3xl font-bold tracking-tight">Sensitivity analysis</h1>
   <p className="muted mt-1">Change one network property and replay the same shocks at six levels, without rescue aid.</p></div>
   <div className="flex gap-2 flex-wrap"><SaveRun kind="Sensitivity" settings={report?.settings} disabled={!report}/><button disabled={!report} className="btn" onClick={()=>download(report)}>Export comparison CSV</button></div>
  </div>
  <div className="grid gap-5 md:grid-cols-[250px_minmax(0,1fr)] xl:grid-cols-[290px_minmax(0,1fr)]">
   <aside className="panel self-start p-5 space-y-4">
    <h2 className="font-bold text-lg">Experiment settings</h2>
    <label className="label block">Parameter<select aria-label="Parameter" className="field mt-1" value={settings.parameter} onChange={e=>change({parameter:e.target.value})}>
     {Object.entries(factors).map(([k,v])=><option key={k} value={k} disabled={k==='bonds'&&settings.size===4}>{v}</option>)}</select></label>
    <label className="label block">Network size<select aria-label="Sensitivity network size" className="field mt-1" value={settings.size} onChange={e=>{
     const n=+e.target.value
     change({size:n,parameter:n===4&&settings.parameter==='bonds'?'capital':settings.parameter,max_drop:n===4?0:settings.size===4?20:settings.max_drop})
    }}>{Array.from({length:97},(_,i)=><option value={i+4} key={i}>{i+4} banks</option>)}</select></label>
    <label className="label block">Trials per level<select className="field mt-1" aria-label="Trials per level" value={settings.runs} onChange={e=>change({runs:+e.target.value})}>{[100,500,1000].map(n=><option key={n} value={n}>{num(n)}</option>)}</select></label>
    <label className="label block">Random seed<input aria-label="Sensitivity seed" type="number" min="0" max="2147483647" className="field mt-1" value={settings.seed} onChange={e=>change({seed:e.target.value===''?'':+e.target.value})}/></label>
    {[['max_shock','Max initial loss',300,5],['max_drop','Max bond drop',100,1],['threshold_pct','Widespread threshold',100,1]].map(([key,title,max,step])=>
     <label key={key} className="label block"><span className="row mb-2">{title}<b className="text-blue-700">{key==='max_shock'?cash(settings[key]):settings[key]+'%'}</b></span>
      <input type="range" aria-label={title} disabled={settings.size===4&&key==='max_drop'} value={settings[key]} min={key==='threshold_pct'?1:0} max={max} step={step} onChange={e=>change({[key]:+e.target.value})}/></label>)}
    <p className="muted border-t border-slate-200 pt-3">{settings.size===4?'The four-bank example has no bonds. ':''}All banks or loans are scaled equally before each shock. The model excludes funding costs and reinvestment.</p>
   </aside>
   {!valid?<p role="alert">Use a whole seed from 0 to 2147483647.</p>:error?<p role="alert">Experiment unavailable. <button className="btn" onClick={()=>change({})}>Retry</button></p>:report?<Comparison report={report}/>:<p role="status">Running {num(settings.runs*6)} simulations…</p>}
  </div>
 </>
}
