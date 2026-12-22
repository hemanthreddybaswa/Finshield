import React,{useEffect,useState} from 'react'
import {createRoot} from 'react-dom/client'
import Network,{money} from './Network'
import History,{SaveRun} from './History'
import Sensitivity from './Sensitivity'
import MonteCarlo from './MonteCarlo'
import Intervention from './Intervention'
import Ranking from './Ranking'
import './style.css'

const initial={size:20,bank_id:'B02',shock_amount:120,price_drop:0,capital_support:0,recipient:''}
const idsFor=size=>size===4?['A','B','C','D']:Array.from({length:size},(_,i)=>'B'+String(i+1).padStart(2,'0'))
const icons={
 shield:'M12 2 3 6v6q1 6 9 10 8-4 9-10V6z M6 12h3l2-4 3 8 2-4h2',
 controls:'M3 7h4m4 0h10M3 17h10m4 0h4M7 5h4v4H7zM13 15h4v4h-4z',
 reset:'M4 4v6h6M4 10a8 8 0 1 1 1 7',
 bank:'M2 9l10-6 10 6zM5 12v6m5-6v6m4-6v6m5-6v6M2 21h20',
 loss:'M3 5l7 7 4-4 7 9m-7 0h7v-7',
 waves:'M3 12h4l3-8 4 16 3-8h4',
 save:'M12 2 3 6v6q1 6 9 10 8-4 9-10V6z M8 12l3 3 5-6',
 download:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5'
}
function Icon({name,size=18}){return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={icons[name]}/></svg>}

function Range({label,value,max,onChange,unit='Cr',disabled=false}){
 return <label className="block"><span className="row label mb-2">{label}<span className="text-blue-700 bg-blue-50 py-1 px-2 rounded-md">{unit==='Cr'?money(value):value+'%'}</span></span>
 <input type="range" aria-label={label} min="0" max={max} step={unit==='Cr'?5:1} value={value} disabled={disabled} onChange={e=>onChange(+e.target.value)}/>
 <span className="row text-xs text-slate-500"><span>0</span><span>{max} {unit}</span></span></label>
}

function Controls({params,set,reset}){
 const [expanded,toggle]=useState(false)
 const ids=idsFor(params.size),demo=params.size===4
 const change=(key,value)=>set({...params,[key]:value})
 const noLender=demo&&params.bank_id==='D'&&!params.recipient
 return <aside className="panel p-5 self-start controls">
  <div className="row"><h2 className="flex items-center gap-2 font-bold text-lg"><Icon name="controls"/>Scenario</h2><button className="flex items-center gap-1 text-blue-700 text-sm font-semibold" onClick={reset}><Icon name="reset" size={15}/> Reset</button>
  <button className="btn md:hidden" aria-expanded={expanded} onClick={()=>toggle(!expanded)}>{expanded?'Close':'Edit'}</button></div>
  <p className="md:hidden muted mt-2">{params.size} banks · {params.bank_id} · {money(params.shock_amount)} shock</p>
  <div className={'mt-5 space-y-5 '+(expanded?'block':'hidden md:block')}>
  <label className="label block">Network size<select className="field mt-2" value={params.size} onChange={e=>{const size=+e.target.value;set({...initial,size,bank_id:size===4?'A':'B02'})}}>
  {[4,20,50,100].map(n=><option key={n} value={n}>{n} banks · {({4:'Demo',20:'Standard',50:'Advanced',100:'Stress test'})[n]}</option>)}<optgroup label="Custom size">{Array.from({length:97},(_,i)=>i+4).filter(n=>![4,20,50,100].includes(n)).map(n=><option key={n} value={n}>{n} banks</option>)}</optgroup></select></label>
  <label className="block label">Initial bank<select className="field mt-2" value={params.bank_id} onChange={e=>set({...params,bank_id:e.target.value,capital_support:e.target.value==='D'&&!params.recipient?0:params.capital_support})}>{ids.map(id=><option key={id} value={id}>Bank {id}</option>)}</select></label>
  <Range label="Initial loss" max={300} value={params.shock_amount} onChange={v=>change('shock_amount',v)}/>
  <Range label="Bond price drop" unit="%" max={100} disabled={demo} value={params.price_drop} onChange={v=>change('price_drop',v)}/>
  {demo&&<p className="muted">The four-bank example has no bonds.</p>}
  <div className="border-t border-slate-200 pt-5 space-y-4"><h3 className="font-bold">Intervention</h3>
  <label className="label block">Support recipient<select className="field mt-2" value={params.recipient} onChange={e=>set({...params,recipient:e.target.value,capital_support:params.bank_id==='D'&&!e.target.value?0:params.capital_support})}><option value="">Largest direct lender</option>{ids.map(id=><option value={id} key={id}>Bank {id}</option>)}</select></label>
  <Range label="Capital support" max={200} disabled={noLender} value={params.capital_support} onChange={v=>change('capital_support',v)}/>
  <p className="muted">{noLender?'Bank D has no lender. Select a recipient to add support.':'Support is applied once, before defaults spread.'}</p></div>
  </div></aside>
}

function Results({snapshot}){
 const {result,params}=snapshot
 const {assisted:a,baseline:b,failures_prevented:saved}=result
 return <div className="min-w-0">
 <dl className="outcomes" aria-label="Final results">
  <div><dt>Failed banks</dt><dd style={{color:a.failed_banks?'#bb3445':'#00735c'}}>{a.failed_banks}<small> / {params.size}</small></dd></div>
  <div><dt>Gross losses</dt><dd>{money(a.gross_losses)}</dd></div>
  <div><dt>Cascade rounds</dt><dd>{a.cascade_rounds}</dd></div>
  <div><dt>Failures prevented</dt><dd>{saved}</dd></div>
 </dl>
 <div className="comparison"><b>Final outcome</b><span>{params.capital_support?
  <>{b.failed_banks} failures without support → {a.failed_banks} with {money(params.capital_support)} for {result.recipient}.</>:
  <>{b.failed_banks} failures without support · {money(params.shock_amount)} initial loss + {money(a.gross_losses-params.shock_amount)} in loan and bond losses.</>}</span></div>
 <Network {...snapshot}/>
 </div>
}

async function get(path,signal,payload){
 const res=await fetch(path,{signal,...(payload?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)}:{})})
 if(!res.ok)throw Error('Request failed ('+res.status+')')
 return res.json()
}
function download(snapshot){
 const url=URL.createObjectURL(new Blob([JSON.stringify(snapshot,null,2)],{type:'application/json'}))
 const link=document.createElement('a');link.download='FinShield-'+snapshot.params.bank_id+'.json';link.href=url;link.click();setTimeout(()=>URL.revokeObjectURL(url),1000)
}
function App(){
 const [params,set]=useState(initial),[snapshot,show]=useState(null),[error,fail]=useState(false)
 const [view,navigate]=useState('Simulator')
 const [experimentStarted,start]=useState(false)
 function replayTrial(t,size){
  set({...initial,size,bank_id:t.bank_id,shock_amount:t.shock_amount,price_drop:t.price_drop})
  navigate('Simulator')
  window.scrollTo(0,0)
 }
 const [budget,change]=useState(100),[include,allow]=useState(false)
 const [rankingSize,rank]=useState(null)
 function loadDefault(row){
  set({...initial,size:rankingSize,bank_id:row.bank_id,shock_amount:row.shock_amount})
  navigate('Simulator')
  window.scrollTo(0,0)
 }
 const [mcRestore,setMc]=useState(null),[sweepRestore,setSweep]=useState(null)
 function restore(row){
  const s=row.settings
  if(row.kind==='Simulator')set({...s,recipient:s.recipient||''})
  if(row.kind==='Risk ranking')rank(s.size)
  if(row.kind==='Interventions'){
   const {budget,include_initial,...shock}=s
   set({...initial,...shock});change(budget);allow(include_initial)
  }
  if(row.kind==='Monte Carlo'){setMc({...row,nonce:Date.now()});start(true)}
  if(row.kind==='Sensitivity')setSweep(s)
  navigate(row.kind)
  window.scrollTo(0,0)
 }
 const pending=snapshot?.params!==params
 useEffect(()=>{
  const controller=new AbortController()
  let active=true
  fail(false)
  const timer=setTimeout(async()=>{
   const timeout=setTimeout(()=>controller.abort(),15000)
   try{
    const [graph,result]=await Promise.all([get('/network?size='+params.size,controller.signal),get('/intervention',controller.signal,{...params,recipient:params.recipient||null})])
    if(active)show({params,graph,result})
   }catch{if(active)fail(true)}finally{clearTimeout(timeout)}
  },140)
  return ()=>{active=false;clearTimeout(timer);controller.abort()}
 },[params])
 return <>
 <header className="masthead"><div className="wrap mast-inner">
 <div className="brand"><svg aria-hidden="true" width="34" height="34" viewBox="0 0 36 36" fill="none">
 <path d="M3 4h30v11c0 9-8 15-15 18C11 30 3 24 3 15Z" fill="#76adff"/>
 <path d="M10 23V11h16M10 17h11" stroke="#0b1d38" strokeWidth="3.2"/></svg>FinShield</div>
 <nav aria-label="Dashboard" className="navstrip">
  {['Simulator','Risk ranking','Interventions','Monte Carlo','Sensitivity','History'].map(name=>
   <button key={name} className="navitem"
    aria-pressed={view===name} onClick={()=>{
     if(name==='Risk ranking'&&view!==name)rank(params.size)
     if(name==='Monte Carlo')start(true)
     if(name==='Sensitivity'&&view!==name)setSweep(null)
     navigate(name)
    }}>{name}</button>)}
 </nav>
 <a className="doclink" href="/docs" target="_blank" rel="noreferrer">API docs ↗</a>
 </div></header>
 <main className="wrap pb-10">
 {experimentStarted&&<div hidden={view!=='Monte Carlo'}><MonteCarlo key={mcRestore?.nonce} saved={mcRestore?.settings} size={params.size} replay={replayTrial}/></div>}
 {view==='History'?<History restore={restore}/>:view==='Sensitivity'?<Sensitivity saved={sweepRestore} size={params.size}/>:view==='Monte Carlo'?null:view==='Interventions'?<Intervention params={params} {...{budget,change,include,allow}}/>:view==='Risk ranking'?<Ranking key={rankingSize} size={rankingSize} resize={rank} open={loadDefault}/>:<>
 <div className="row py-6 flex-wrap"><div><h1 className="text-3xl font-bold tracking-tight">Contagion simulator</h1><p className="muted mt-1" role="status">{error?'Connection error':pending?'Calculating scenario…':'FastAPI connected · Synthetic data · Amounts in ₹ crore'}</p></div>
 <div className="flex gap-2 flex-wrap"><SaveRun kind="Simulator" settings={{...params,recipient:params.recipient||null}} disabled={pending||error}/><button onClick={()=>download(snapshot)} disabled={pending||error} className="btn"><Icon name="download"/> Export JSON</button></div></div>
 <div className="sim-shell">
 <Controls params={params} set={set} reset={()=>set({...initial})}/>
 {error?<div role="alert" className="panel p-6 self-start">Unable to reach the simulation API. Check the server. <button className="btn" onClick={()=>set({...params})}>Retry</button></div>:snapshot?<div inert={pending} className={pending?'opacity-50 min-w-0':'min-w-0'}><Results key={JSON.stringify(snapshot.params)} snapshot={snapshot}/></div>:<div className="panel p-10">Loading the financial network…</div>}
 </div>
 </>}
 <footer className="muted mt-6">Educational simulation · Amounts in ₹ crore. A bank fails below zero capital and is distressed at 0–25% of opening capital. Gross losses include initial and bond losses plus all loan write-offs at zero recovery. They can count losses across multiple banks.</footer>
 </main></>
}
createRoot(document.getElementById('root')).render(<App/>)
