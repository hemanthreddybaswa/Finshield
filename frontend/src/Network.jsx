import cytoscape from 'cytoscape'
import React,{useState,useEffect,useRef} from 'react'
export const colors={Healthy:'#00735c',Distressed:'#965300',Failed:'#bb3445'}
export const status=(value,start)=>value<0?'Failed':value<=start*.25?'Distressed':'Healthy'
export const money=v=>'₹'+v.toLocaleString('en-IN')+' Cr'

function positions(n,portrait=false){
 if(portrait&&n===20)return positions(n).map(([x,y])=>[y,(x-70)*.71])
 if(portrait&&n===4)return [[60,60],[60,190],[60,320],[60,450]]
 if(portrait){
  const columns=Math.ceil(Math.sqrt(n*.68))
  return Array.from({length:n},(_,i)=>{
   const row=Math.floor(i/columns),col=row%2?columns-1-i%columns:i%columns
   return [col*82,row*80]
  })
 }
 if(n===4)return [[105,140],[325,140],[545,140],[765,140]]
 // The seeded 20-bank layout separates the two major lending branches.
 if(n===20)return [[290,55],[134,169],[74,68],[176,17],[433,17],[260,157],[399,207],[266,246],[110,278],[193,369],[434,358],[616,377],[810,349],[731,244],[539,200],[699,132],[833,135],[842,26],[669,19],[502,85]]
 const cols=Math.ceil(Math.sqrt(n*1.65))
 return Array.from({length:n},(_,i)=>{
  const row=Math.floor(i/cols),col=row%2?cols-1-i%cols:i%cols
  return [(col+.5)*870/cols,45+row*(n>30?68:87)]
 })
}
export default function Network({graph,result,params}){
 const ids=Object.keys(graph.nodes),n=ids.length
 const rounds=result.assisted.rounds,last=rounds.length-1
 const [step,setStep]=useState(last),[playing,play]=useState(false)
 const [focus,inspect]=useState(params.bank_id),[mode,filter]=useState(n>20?'Selected bank':'All loans')
 const frame=rounds[step],capital=frame.capital
 const [chart,toggle]=useState(false)
 const jump=i=>{play(false);setStep(i)}
 const states=ids.map(id=>status(capital[id],graph.nodes[id].capital))
 const current=status(capital[focus],graph.nodes[focus].capital)
 const grant=result.recipient===focus?result.capital_support:0
 const opening=graph.nodes[focus].capital
 const loss=opening+grant-capital[focus]
 const firstFailure=rounds.findIndex(f=>f.new.includes(focus))
 useEffect(()=>{
  if(!playing)return
  if(step===last){play(false);return}
  const timer=setTimeout(()=>setStep(step+1),1150)
  return ()=>clearTimeout(timer)
 },[playing,step,last])
 const loans=graph.links.filter(([l,b])=>l===focus||b===focus)
 const select=id=>{inspect(id);if(n>20)filter('Selected bank')}
 return <>
 <section className="panel overflow-hidden stage">
  <div className="mapbar">
   <div className="switcher"><button aria-pressed={!chart} onClick={()=>toggle(false)}>Network</button><button aria-pressed={chart} onClick={()=>toggle(true)}>Losses by round</button></div>
   <span className="muted">{n} banks · {graph.links.length} loans</span>
   <select hidden={chart} aria-label="Filter connections" className="field w-auto" value={mode} onChange={e=>filter(e.target.value)}>{['All loans','Losses only','Selected bank'].map(m=><option key={m}>{m}</option>)}</select>
  </div>
  <div hidden={chart}><Graph graph={graph} capital={capital} previous={rounds[step-1]?.capital} focus={focus} mode={mode} shock={params.bank_id} select={select} visible={!chart}/></div>
  {chart&&<LossChart rounds={rounds} step={step} jump={jump} shock={params.shock_amount}/>}
  <div className="legend">{Object.keys(colors).map(k=><span key={k}><i style={{background:colors[k]}}/>{states.filter(x=>x===k).length} {k.toLowerCase()}</span>)}<span className="ml-auto">◎ Shock · {params.bank_id}</span></div>
  <div className="transport">
   <div className="row">
    <button disabled={!last} className="btn primary min-w-24" onClick={()=>{if(step===last)setStep(0);play(!playing)}}>{playing?'Ⅱ Pause':'▶ Replay'}</button>
    <input aria-label="Simulation round" type="range" min="0" max={last} disabled={!last} value={step} onChange={e=>jump(+e.target.value)}/>
    <strong className="text-sm whitespace-nowrap">{step===last?'Stable':'Round '+(step+1)+' / '+last}</strong>
   </div>
   <div className="muted mt-2 flex gap-2 justify-between flex-wrap" aria-live="polite"><span>{frame.new.length?'New failures: '+frame.new.join(', '):'No further failures.'}</span><span>Gross losses so far: {money(frame.losses)}.</span></div>
  </div>
 </section>
 <section className="panel mt-4 p-5"><div className="row flex-wrap"><h2 className="font-bold">Bank details</h2>
 <select className="field w-auto" aria-label="Inspect bank" value={focus} onChange={e=>select(e.target.value)}>{ids.map(b=><option key={b}>{b}</option>)}</select></div>
 <p className="mt-2 font-semibold">{focus} · {money(capital[focus])} remaining <span style={{color:colors[current]}}> · {current}{current==='Failed'?' in round '+(firstFailure+1):''}</span></p>
 <div className="ledger">{[['Opening capital',opening],['Support',grant],['Losses',-loss],['Remaining',capital[focus]]].map(([label,val])=>
  <div key={label}><span>{label}</span><b>{val<0?'−':''}{money(Math.abs(val))}</b><div><i style={{width:100*Math.abs(val)/Math.max(opening,loss,opening+grant,1)+'%',background:val<0?'#ce4657':'#007e69'}}/></div></div>)}</div>
 <div className="loanlist">{loans.map(([l,b,w])=><button key={l+b} onClick={()=>select(l===focus?b:l)}>{l===focus?'Lent to '+b:'Owes '+l} · {money(w)}{rounds[step-1]?.capital[b]<0?' · Written off':''}</button>)}</div></section>
 <section className="panel mt-4 overflow-hidden"><h2 className="p-5 font-bold">Capital by bank · {step===last?'Stable':'Round '+(step+1)}</h2>
 <div className="overflow-auto max-h-96"><table className="w-full text-sm"><thead><tr>{['Bank','Opening','Bonds','Support','Remaining','Status'].map(t=><th key={t}>{t}</th>)}</tr></thead>
 <tbody>{ids.map(id=>{const node=graph.nodes[id],state=status(capital[id],node.capital)
 return <tr key={id}><td><button className="text-blue-700 font-semibold" onClick={()=>select(id)}>{id}</button></td><td>{money(node.capital)}</td><td>{money(node.bonds)}</td><td>{money(result.recipient===id?result.capital_support:0)}</td><td>{money(capital[id])}</td><td style={{color:colors[state]}}>{state}</td></tr>})}</tbody></table></div></section>
 </>
}

function LossChart({rounds,step,jump,shock}){
 const items=rounds.map((frame,i)=>({...frame,delta:frame.losses-(rounds[i-1]?.losses||0)}))
 const max=Math.max(...items.map(f=>f.delta),1)
 return <div className="loss-chart">
  <div className="row"><h3>New losses by round</h3><span>₹ crore</span></div>
  <div className="loss-rows">{items.map((f,i)=><button key={i} onClick={()=>jump(i)} aria-pressed={step===i}>
   <span>{i===items.length-1?(items.length===1?'Shock':'Settlement'):'Round '+(i+1)}</span>
   <span className="track"><i style={{width:100*f.delta/max+'%',background:i===0?'#8dbdff':'#ff8791'}}/></span>
   <b>{f.delta.toLocaleString('en-IN')}</b>
  </button>)}</div>
  <p>{step===0?'Initial shock '+money(shock)+' · Bond losses '+money(items[0].delta-shock):'Write-offs from '+rounds[step-1].new.join(', ')+' · '+money(items[step].delta)}</p>
 </div>
}

function Graph({graph,capital,previous,focus,mode,shock,select,visible}){
 const host=useRef(null),instance=useRef(null),onSelect=useRef(select),portrait=useRef(false)
 const [loan,pick]=useState(null),[zoom,setZoom]=useState(100)
 const ids=Object.keys(graph.nodes),n=ids.length
 const [labels,showLabels]=useState(n===4)
 onSelect.current=select
 function fit(cy){
  if(!cy.width()||!cy.height())return
  cy.fit(cy.nodes(),portrait.current?19:32)
  if(cy.zoom()>1.4)cy.zoom(1.4).center(cy.nodes())
 }
 function reset(){
  const cy=instance.current,points=positions(n,portrait.current)
  cy.nodes().positions((node,i)=>({x:points[i][0],y:points[i][1]}))
  fit(cy)
 }
 function scale(factor){
  const cy=instance.current
  cy.zoom({level:Math.min(4,Math.max(.15,cy.zoom()*factor)),renderedPosition:{x:cy.width()/2,y:cy.height()/2}})
 }
 // The application stores lender -> borrower. Draw the direction losses travel.
 useEffect(()=>{
  portrait.current=host.current.clientWidth<520
  const points=positions(n,portrait.current)
  const cy=cytoscape({
   container:host.current,layout:{name:'preset',fit:false},
   minZoom:.15,maxZoom:4,boxSelectionEnabled:false,autounselectify:true,
   elements:[
    ...ids.map((id,i)=>({data:{id},position:{x:points[i][0],y:points[i][1]}})),
    ...graph.links.map(([target,source,w],i)=>({data:{id:'loan'+i,source,target,w,amount:money(w)}}))
   ],
   style:[
    {selector:'node',style:{label:'data(id)','text-valign':'center','font-family':'Segoe UI, sans-serif','font-size':n>30?13:16,'font-weight':700,width:n>30?42:50,height:n>30?42:50,'border-width':2,'overlay-opacity':0}},
    ...Object.entries(colors).map(([name,color])=>({selector:'node.'+name,style:{color:name==='Healthy'?'#d2fff3':'#231321','border-color':{Healthy:'#57d6b7',Failed:'#ffabb1',Distressed:'#ffe4a7'}[name],'background-color':{Healthy:'#10484b',Failed:'#ff8791',Distressed:'#ffd177'}[name]}})),
    {selector:'node.shock',style:{'underlay-shape':'ellipse','underlay-color':'#ffffff','underlay-padding':3,'underlay-opacity':1}},
    {selector:'node.focus',style:{'overlay-shape':'ellipse','overlay-color':'#ffffff','overlay-opacity':.16,'overlay-padding':11}},
    {selector:'edge',style:{'curve-style':'bezier','target-arrow-shape':'triangle','line-color':'#526f98','target-arrow-color':'#8aa5ce',width:'mapData(w,20,90,1.1,2.4)','arrow-scale':.95,'font-size':13,'text-background-color':'#ffffff','text-background-opacity':.96,'text-background-padding':3,color:'#304460'}},
    {selector:'edge.arc',style:{'curve-style':'unbundled-bezier','control-point-distances':95,'control-point-weights':.5}},
    {selector:'edge.loss',style:{'line-color':'#ff8998','target-arrow-color':'#ff8998',width:'mapData(w,20,90,1.8,4)',color:'#a22940','z-index':4}},
    {selector:'edge.dim',style:{opacity:.32}},
    {selector:'edge.amount, edge.picked',style:{label:'data(amount)'}},
    {selector:'edge.picked',style:{width:4,'overlay-color':'#fff','overlay-opacity':.14,'overlay-padding':5,opacity:1,'z-index':10}},
    {selector:'edge.hidden',style:{display:'none'}}
   ]
  })
  instance.current=cy
  cy.on('zoom',()=>setZoom(Math.round(cy.zoom()*100)))
  cy.on('tap','node',e=>{pick(null);onSelect.current(e.target.id())})
  cy.on('tap','edge',e=>pick(e.target.data()))
  cy.on('tap',e=>{if(e.target===cy)pick(null)})
  cy.on('mouseover','node,edge',()=>{host.current.style.cursor='pointer'})
  cy.on('mouseout','node,edge',()=>{host.current.style.cursor='grab'})
  const observer=new ResizeObserver(()=>{
   if(!host.current?.clientWidth)return
   const next=host.current.clientWidth<520
   cy.resize()
   if(next!==portrait.current){portrait.current=next;reset()}
   else fit(cy)
  })
  observer.observe(host.current)
  fit(cy)
  return ()=>{observer.disconnect();cy.destroy();instance.current=null}
 },[graph])
 useEffect(()=>{if(visible){instance.current.resize();fit(instance.current)}},[visible])
 useEffect(()=>{pick(null)},[mode,focus])
 useEffect(()=>{
  const cy=instance.current
  cy.batch(()=>{
   cy.nodes().forEach(node=>{
    const id=node.id()
    node.classes([status(capital[id],graph.nodes[id].capital),id===shock?'shock':'',id===focus?'focus':''].join(' '))
   })
   cy.edges().forEach(edge=>{
    const {source,target,id}=edge.data()
    const hit=previous?.[source]<0
    const linked=source===focus||target===focus
    const hide=(mode==='Selected bank'&&!linked)||(mode==='Losses only'&&!hit)
    edge.classes([n===20&&source==='B15'&&target==='B02'?'arc':'',hide?'hidden':'',hit?'loss':'',labels?'amount':'',loan?.id===id?'picked':'',n>20&&mode==='All loans'&&!linked&&!hit?'dim':''].join(' '))
   })
  })
 },[graph,capital,previous,shock,focus,mode,loan,labels])
 return <>
  <div className="map relative">
   <div ref={host} className="w-full cursor-grab" style={{height:n===4?230:n>30?500:400}} role="img" aria-label={'Interactive loan network of '+n+' banks'}/>
   <div className="zoomtools">
    <button className="btn" aria-label="Zoom in" onClick={()=>scale(1.25)}>+</button>
    <button className="btn" aria-label="Zoom out" onClick={()=>scale(.8)}>−</button>
    <button className="btn" title="Fit all banks" onClick={()=>fit(instance.current)}>Fit</button>
   </div>
   <div className="readout" aria-live="polite"><b>{focus}</b> · {money(capital[focus])} · {status(capital[focus],graph.nodes[focus].capital)}</div>
  </div>
  <div className="graph-tools">
   <span className="font-semibold text-slate-600">{zoom}%</span>
   <label className="flex items-center gap-2"><input type="checkbox" checked={labels} onChange={e=>showLabels(e.target.checked)}/> Loan amounts</label>
   <button className="text-blue-700 font-semibold" onClick={reset}>Reset layout</button>
  </div>
  <div className="graph-note" aria-live="polite">
   {loan?<span><b>{loan.source} owes {loan.target} {loan.amount}</b> · {previous?.[loan.source]<0?'Written off':capital[loan.source]<0?'Loss due next round':'Outstanding'}</span>:<span>Arrows point to lenders. Red lines show write-offs. Select a bank or loan to inspect it.</span>}
  </div>
 </>
}
