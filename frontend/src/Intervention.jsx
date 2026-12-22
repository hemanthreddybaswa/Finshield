import {SaveRun} from './History'
import React,{useEffect,useState} from 'react'
import {money,status} from './Network'

function save(data){
 const link=document.createElement('a')
 link.href=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}))
 link.download='FinShield-plan-'+data.scenario.bank_id+'.json'
 link.click()
 setTimeout(()=>URL.revokeObjectURL(link.href),1000)
}

export default function Intervention({params,budget,change,include,allow}){
 const [report,show]=useState(null),[error,fail]=useState(false),[retry,again]=useState(0)
 const {size,bank_id,shock_amount,price_drop}=params
 const valid=budget!==''&&Number.isInteger(+budget)&&+budget>=0&&+budget<=1000000
 useEffect(()=>{
  show(null);fail(false)
  if(!valid)return
  const controller=new AbortController()
  let active=true
  const scenario={size,bank_id,shock_amount,price_drop,budget:+budget,include_initial:include}
  const timer=setTimeout(async()=>{
   const timeout=setTimeout(()=>controller.abort(),30000)
   try{
    const response=await fetch('/optimize',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(scenario),signal:controller.signal})
    if(!response.ok)throw Error()
    const results=await response.json()
    if(active)show({scenario,...results})
   }catch{if(active)fail(true)}finally{clearTimeout(timeout)}
  },250)
  return ()=>{active=false;clearTimeout(timer);controller.abort()}
 },[size,bank_id,shock_amount,price_drop,budget,include,valid,retry])
 return <>
  <div className="row py-6 flex-wrap"><div>
   <h1 className="text-3xl font-bold tracking-tight">Intervention optimizer</h1>
   <p className="muted mt-1">Compare capital grants under the same shock and spending limit.</p>
  </div><div className="flex gap-2 flex-wrap"><SaveRun kind="Interventions" settings={report?.scenario} disabled={!report}/><button className="btn" disabled={!report} onClick={()=>save(report)}>Export plan</button></div></div>
  <div className="grid gap-5 md:grid-cols-[260px_minmax(0,1fr)] xl:grid-cols-[295px_minmax(0,1fr)]">
   <aside className="panel self-start p-5 space-y-5">
    <h2 className="font-bold text-lg">Rescue budget</h2>
    <label className="label block">Budget (₹ crore)
     <input className="field mt-2" type="number" min="0" max="1000000" step="1" value={budget} onChange={e=>change(e.target.value)}/>
    </label>
    <div className="flex gap-2">{[30,100,200].map(v=><button className={'btn flex-1 '+(+budget===v?'primary':'')} key={v} onClick={()=>change(v)}>₹{v}</button>)}</div>
    <label className="flex gap-2 text-sm items-start"><input type="checkbox" className="mt-1" checked={include} onChange={e=>allow(e.target.checked)}/>Allow support for the initial bank ({bank_id})</label>
    <div className="border-t border-slate-200 pt-4">
     <h3 className="font-bold mb-3">Current shock</h3>
     <dl className="text-sm space-y-2">{[['Network',size+' banks'],['Initial bank',bank_id],['Initial loss',money(shock_amount)],['Bond price drop',price_drop+'%']].map(([k,v])=><div key={k} className="row"><dt>{k}</dt><dd className="font-semibold">{v}</dd></div>)}</dl>
     <p className="muted mt-4">Change the shock in Simulator. This comparison replaces any manual support with a new plan.</p>
    </div>
   </aside>
   {!valid?<p role="alert">Enter a whole number from 0 to 1,000,000.</p>:error?<div role="alert">Unable to calculate the plan. <button className="btn" onClick={()=>again(retry+1)}>Retry</button></div>:report?<Plan report={report}/>:<p role="status">Testing capital allocations…</p>}
  </div>
 </>
}

function Plan({report}){
 const {baseline,random_mean,targeted,saved,unused,trials}=report
 const grants=Object.entries(targeted.grants)
 return <div className="min-w-0 space-y-4">
  <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
   {[['Failures prevented',saved.length],['Capital used',money(targeted.spent)],['Unused budget',money(unused)],['Write-offs avoided',money(baseline.losses-targeted.losses)]].map(([label,value])=>
    <div className="panel p-4" key={label}><p className="label">{label}</p><strong className="block text-2xl mt-2">{value}</strong></div>)}
  </div>
  <section className="panel overflow-hidden">
   <h2 className="font-bold text-lg p-5">Strategy comparison</h2>
   <div className="overflow-auto"><table className="w-full text-sm"><thead><tr><th>Strategy</th><th>Capital used</th><th>Failed banks</th><th>Gross losses</th></tr></thead>
    <tbody>{[['No support',baseline],['Random average',random_mean],['Targeted',targeted]].map(([name,row])=>
     <tr key={name} className={row===targeted?'bg-teal-50 text-teal-800 font-semibold':''}><td>{name}</td><td>{money(row.spent)}</td>
     <td><div className="flex items-center justify-end gap-3"><div className="bg-slate-200 rounded h-2 w-24"><div className="bg-rose-500 rounded h-2" style={{width:100*row.failed/Math.max(1,baseline.failed)+'%'}}/></div><span className="w-12">{row.failed}</span></div></td><td>{money(row.losses)}</td></tr>)}</tbody>
   </table></div>
   <p className="muted p-5">The random average uses {trials} draws with the same grant amounts and eligibility rules. Fractional failures are averages.</p>
  </section>
  <section className="panel overflow-hidden">
   <h2 className="font-bold text-lg p-5">Targeted grants</h2>
   {grants.length?<div className="overflow-auto max-h-80"><table className="w-full text-sm"><thead><tr><th>Recipient</th><th>Grant</th><th>Final capital</th><th>Status</th></tr></thead>
    <tbody>{grants.map(([id,amount])=><tr key={id}><td className="font-bold">{id}</td><td>{money(amount)}</td><td>{money(targeted.capital[id])}</td><td>{status(targeted.capital[id],report.opening[id])}</td></tr>)}</tbody>
   </table></div>:<p className="px-5 muted">{baseline.failed===0?'No banks fail without support.':'No eligible single grant prevents a failure within this budget.'}</p>}
   <div className="p-5 space-y-2 text-sm"><p><b>Saved banks</b> · {saved.join(', ')||'None'}</p><p><b>Still failed</b> · {targeted.failed_ids.join(', ')||'None'}</p></div>
  </section>
  <p className="muted">Each step selects the grant that leaves the fewest failures, then the lowest gross losses, then the lowest cost. This greedy method can miss better combinations. A bank at zero capital survives but remains distressed.</p>
 </div>
}
