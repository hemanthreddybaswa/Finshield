import React,{useEffect,useRef,useState} from 'react'

export function SaveRun({kind,settings,disabled}){
 const dialog=useRef(null)
 const [busy,setBusy]=useState(false),[error,fail]=useState(false),[saved,mark]=useState('')
 const signature=JSON.stringify(settings)
 async function submit(e){
  e.preventDefault()
  const name=e.currentTarget.elements.titleInput.value.trim()
  if(!name)return
  setBusy(true);fail(false)
  try{
   const response=await fetch('/history',{method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({kind,name,settings})})
   if(!response.ok)throw Error()
   mark(signature);dialog.current.close()
  }catch{fail(true)}finally{setBusy(false)}
 }
 return <>
  <button type="button" className="btn primary" disabled={disabled||busy} onClick={()=>{
   fail(false)
   const input=dialog.current.querySelector('input')
   input.value=kind+' · '+settings.size+' banks'+(settings.bank_id?' · '+settings.bank_id:'')
   dialog.current.showModal();input.select()
  }}>{saved===signature?'Saved ✓':'Save run'}</button>
  <dialog className="m-auto p-6 rounded-2xl w-96 max-w-[92vw] backdrop:bg-slate-900/40" ref={dialog} aria-label="Save experiment" onCancel={e=>{if(busy)e.preventDefault()}}>
   <form onSubmit={submit} className="space-y-4">
    <h2 className="font-bold text-xl">Save to history</h2>
    <label className="block label">Experiment name<input className="field mt-2" type="text" required pattern=".*\S.*" name="titleInput" maxLength={80}/></label>
    <p className="muted">Settings and results are stored in the local server’s database.</p>
    {error&&<p role="alert">Could not save. Check the server and try again.</p>}
    <div className="flex justify-end gap-2"><button type="button" className="btn" disabled={busy} onClick={()=>dialog.current.close()}>Cancel</button>
     <button className="btn primary" disabled={busy}>{busy?'Saving…':'Save experiment'}</button></div>
   </form>
  </dialog>
 </>
}

const titles={size:'Banks',bank_id:'Bank',shock_amount:'Initial loss',price_drop:'Bond drop (%)',capital_support:'Capital support',
 max_drop:'Max bond drop (%)',threshold_pct:'Widespread threshold (%)',include_initial:'Allow initial bank',widespread_rate:'Widespread frequency',
 mean_failed:'Average failures',base_failures:'Mean failures at baseline',max_failed:'Worst failure count',p95_losses:'95th percentile loss'}
const currency=['shock_amount','capital_support','gross_losses','max_shock','budget','spent','loan_losses','mean_losses','max_losses','p95_losses']
function format(k,v){
 if(v===null)return 'Automatic'
 if(typeof v==='boolean')return v?'Yes':'No'
 if(k==='widespread_rate')return +(v*100).toFixed(3)+'%'
 if(currency.includes(k))return '₹'+v.toLocaleString('en-IN',{maximumFractionDigits:3})+' Cr'
 return String(v)
}

function Details({items}){
 const different=items.length===2&&JSON.stringify(items[0].settings)!==JSON.stringify(items[1].settings)
 return <section className="panel overflow-hidden mb-5">
  <div className="p-5"><h2 className="font-bold text-lg">{items.length===2?'Compare saved runs':'Saved results'}</h2>
   {different&&<p className="muted">Settings differ. Highlighted rows show what changed.</p>}
   {items[0].kind==='Sensitivity'&&<p className="muted">Each percentage shows average failures at that parameter change.</p>}
  </div>
  <div className="overflow-auto"><table className="w-full text-sm">
   <thead><tr><th>Measure</th>{items.map(r=><th key={r.id}>#{r.id} · {r.name}</th>)}</tr></thead>
   <tbody>{['summary','settings'].map(field=><React.Fragment key={field}>
    <tr className="bg-slate-100 font-bold"><td colSpan={items.length+1}>{field==='summary'?'Results':'Settings'}</td></tr>
    {[...new Set(items.flatMap(r=>Object.keys(r[field])))].map(k=>{
     const changed=items.length===2&&items[0][field][k]!==items[1][field][k]
     return <tr key={k} className={changed?'bg-blue-50 text-blue-900':''}>
      <td>{titles[k]||k.replaceAll('_',' ').replace(/^./,c=>c.toUpperCase())}</td>
      {items.map(r=><td key={r.id}>{k in r[field]?format(k,r[field][k]):'—'}</td>)}
     </tr>
    })}
   </React.Fragment>)}</tbody>
  </table></div>
 </section>
}

export default function History({restore}){
 const [rows,setRows]=useState(null),[chosen,select]=useState([]),[query,search]=useState(''),[kind,filter]=useState('')
 const [error,fail]=useState(''),[refresh,reload]=useState(0)
 useEffect(()=>{
  let active=true
  fetch('/history',{cache:'no-store'}).then(r=>{if(!r.ok)throw Error();return r.json()})
   .then(list=>{if(active)setRows(list)}).catch(()=>{if(active)fail('Unable to load history.')})
  return ()=>{active=false}
 },[refresh])
 async function remove(row){
  if(!window.confirm('Permanently delete “'+row.name+'” from history?'))return
  const r=await fetch('/history/'+row.id,{method:'DELETE'}).catch(()=>null)
  if(!r?.ok){fail('Unable to delete this entry.');return}
  setRows(prev=>prev.filter(x=>x.id!==row.id))
  select(prev=>prev.filter(x=>x.id!==row.id))
 }
 const visible=(rows||[]).filter(r=>(!kind||kind===r.kind)&&r.name.toLowerCase().includes(query.trim().toLowerCase()))
 function pick(row){
  const next=chosen.includes(row)?chosen.filter(x=>x!==row):[...chosen,row]
  select(next)
  if(next.length===2)window.scrollTo(0,0)
 }
 return <>
  <div className="row flex-wrap py-6"><div><h1 className="text-3xl font-bold tracking-tight">Experiment history</h1>
   <p className="muted mt-1">Select one saved run to inspect it or two of the same type to compare. Reopen runs the saved settings again.</p></div>
   {chosen.length>0&&<button className="btn" onClick={()=>select([])}>Clear selection</button>}
  </div>
  {error&&<p role="alert">{error} <button className="btn" onClick={()=>{fail('');select([]);reload(refresh+1)}}>Retry</button></p>}
  {chosen.length>0&&<Details items={chosen}/>}
  <section className="panel overflow-hidden">
   <div className="flex gap-3 p-4 flex-wrap"><input className="field max-w-xs" aria-label="Search history" placeholder="Search experiment names" value={query} onChange={e=>search(e.target.value)}/>
    <select className="field w-auto" aria-label="History type" value={kind} onChange={e=>{filter(e.target.value);select([])}}>
     <option value="">All experiments</option>{[...new Set((rows||[]).map(r=>r.kind))].map(v=><option key={v}>{v}</option>)}</select></div>
   {!visible.length?<p className="px-5 pb-6 muted">{!rows?'Loading…':rows.length?'No matching runs.':'No saved runs yet. Choose Save run on an experiment to keep it here.'}</p>:
    visible.map(r=><div key={r.id} className="row border-t border-slate-200 p-4 flex-wrap">
     <label className="flex gap-3 items-center min-w-0 cursor-pointer">
      <input type="checkbox" aria-label={'Select '+r.name} checked={chosen.includes(r)} onChange={()=>pick(r)}
       disabled={!chosen.includes(r)&&(chosen.length===2||!!chosen.length&&chosen[0].kind!==r.kind)}/>
      <span className="min-w-0"><b className="block [overflow-wrap:anywhere]">{r.name}</b>
       <span className="muted">#{r.id} · {r.kind} · {r.settings.size} banks · {new Date(r.created).toLocaleString()} · v{r.version}</span></span>
     </label>
     <div className="flex gap-2 flex-wrap"><button className="btn primary" onClick={()=>restore(r)}>Reopen</button>
      <a className="btn" href={'/history/'+r.id} download={'FinShield-'+r.id+'.json'}>Download JSON</a>
      <button className="btn text-rose-700" onClick={()=>remove(r)}>Delete</button></div>
    </div>)}
  </section>
 </>
}
