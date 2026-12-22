import {SaveRun} from './History'
import React,{useState,useEffect} from 'react'
import {money} from './Network'

function exportRanking(rows,size){
 const columns=['rank','bank_id','additional_failures','loan_losses','direct_exposure','lenders','cascade_rounds','shock_amount','affected_bank_ids']
 const lines=rows.map(row=>columns.map(k=>Array.isArray(row[k])?row[k].join(' '):row[k]).join(','))
 const url=URL.createObjectURL(new Blob([[columns.join(','),...lines].join('\r\n')],{type:'text/csv'}))
 const link=document.createElement('a')
 link.href=url
 link.download='FinShield-ranking-'+size+'.csv'
 link.click()
 setTimeout(()=>URL.revokeObjectURL(url),1000)
}

export default function Ranking({size,resize,open}){
 const [rows,setRows]=useState([]),[failed,fail]=useState(false)
 const [attempt,retry]=useState(0),[selected,select]=useState(0)
 useEffect(()=>{
  const controller=new AbortController()
  const timeout=setTimeout(()=>controller.abort(),15000)
  let active=true
  fail(false)
  fetch('/risk-ranking?size='+size,{signal:controller.signal})
   .then(response=>{if(!response.ok)throw Error();return response.json()})
   .then(data=>{if(active)setRows(data.ranking)})
   .catch(()=>{if(active)fail(true)})
   .finally(()=>clearTimeout(timeout))
  return ()=>{active=false;controller.abort();clearTimeout(timeout)}
 },[size,attempt])
 const bank=rows[selected]
 return <>
  <div className="row py-6 flex-wrap">
   <div><h1 className="text-3xl font-bold tracking-tight">Systemic risk ranking</h1>
    <p className="muted mt-1">Each bank fails once in a separate simulation. No support or bond price drop is applied.</p></div>
   <div className="flex gap-2 flex-wrap">
    <select className="field w-auto" aria-label="Ranking network size" value={size} onChange={e=>resize(+e.target.value)}>
     {Array.from({length:97},(_,i)=><option key={i} value={i+4}>{i+4} banks</option>)}
    </select>
    <div className="flex gap-2 flex-wrap"><SaveRun kind="Risk ranking" settings={{size}} disabled={!bank}/><button className="btn" disabled={!bank} onClick={()=>exportRanking(rows,size)}>Export CSV</button></div>
   </div>
  </div>
  {failed?<div role="alert" className="panel p-6">Could not load rankings. <button className="btn" onClick={()=>retry(attempt+1)}>Retry</button></div>:!bank?<p role="status">Testing {size} defaults…</p>:
   <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_330px]">
    <aside className="panel p-5 lg:col-start-2 lg:row-start-1 self-start">
     <div className="row"><h2 className="text-xl font-bold">Bank {bank.bank_id}</h2><span className="rounded-full px-3 py-1 text-sm font-semibold bg-blue-50 text-blue-700">Rank {bank.rank} of {size}</span></div>
     <p className="mt-5 text-3xl font-bold text-rose-700">{bank.additional_failures}</p>
     <p className="muted">Additional bank failures</p>
     <dl className="my-5 space-y-3 text-sm">
      {[['Direct lenders',bank.lenders],['Loans owed by '+bank.bank_id,money(bank.direct_exposure)],['Network loan losses',money(bank.loan_losses)],['Default rounds',bank.cascade_rounds]].map(([label,value])=>
       <div className="row" key={label}><dt>{label}</dt><dd className="font-bold">{value}</dd></div>)}
     </dl>
     <h3 className="label">Other banks that fail</h3>
     <p className="muted mt-1 mb-5 max-h-32 overflow-auto">{bank.affected_bank_ids.join(', ')||'None'}</p>
     <button className="btn primary w-full" onClick={()=>open(bank)}>Simulate {bank.bank_id} default →</button>
     <p className="muted mt-3">The simulator adds the {money(bank.shock_amount)} starting shock to loan losses, giving {money(bank.shock_amount+bank.loan_losses)} in gross losses.</p>
    </aside>
    <section className="panel min-w-0 overflow-hidden lg:col-start-1 lg:row-start-1">
     <div className="p-5"><h2 className="text-lg font-bold">Impact of each default</h2>
      <p className="muted mt-1">Ranked by additional failures, then by loan losses. Equal results share a rank. Select a bank to explore its impact.</p></div>
     <div className="overflow-auto max-h-[570px]">
      <table className="w-full text-sm" aria-label="Systemic risk ranking">
       <thead><tr><th>Rank</th><th>Bank</th><th>Additional failures</th><th>Loan losses</th><th>Direct lenders</th></tr></thead>
       <tbody>{rows.map((row,i)=><tr key={row.bank_id} className={selected===i?'bg-blue-50 cursor-pointer':'hover:bg-slate-50 cursor-pointer'} onClick={()=>select(i)}>
        <td>#{row.rank}</td>
        <td><button className="font-bold text-blue-700 underline underline-offset-4" aria-pressed={selected===i} onClick={()=>select(i)}>{row.bank_id}</button></td>
        <td><div className="flex items-center gap-4 justify-end"><div className="w-24 rounded bg-slate-200 h-2"><div className="bg-rose-500 rounded h-2" style={{width:100*row.additional_failures/Math.max(1,rows[0].additional_failures)+'%'}}/></div><strong className="w-5">{row.additional_failures}</strong></div></td>
        <td>{money(row.loan_losses)}</td><td>{row.lenders}</td>
       </tr>)}</tbody>
      </table>
     </div>
    </section>
   </div>}
   <p className="muted mt-5">Each initial loss exceeds opening capital by ₹5 crore. Rankings measure the consequences of a default, not its probability. All amounts are in ₹ crore.</p>
 </>
}
