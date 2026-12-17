'use client';
import {FormEvent,useEffect,useState} from 'react';
import {Check,CheckSquare,ExternalLink,ListChecks,Plus,RefreshCw,Trash2,X} from 'lucide-react';
import type {ReviewItem,ReviewStatus} from '@/lib/review';

function instagramUrl(username:string) {
  return `https://www.instagram.com/${encodeURIComponent(username)}/`;
}

export function LiveReviewQueue() {
  const [items,setItems]=useState<ReviewItem[]>([]);
  const [username,setUsername]=useState('');
  const [selected,setSelected]=useState<string[]>([]);
  const [working,setWorking]=useState(false);
  const [loading,setLoading]=useState(true);
  const [message,setMessage]=useState('');
  const [reviewOpen,setReviewOpen]=useState(false);
  const pending=items.filter(x=>x.review_status==='pending');
  const selectedPending=pending.filter(x=>selected.includes(x.id));
  const active=selectedPending[0];

  useEffect(()=>{
    let alive=true;
    (async()=>{
      try {
        const res=await fetch('/api/review',{cache:'no-store'});
        const data=await res.json();
        if(!res.ok) throw new Error(data.error||'Unable to load queue.');
        if(alive)setItems(data.items);
      } catch(e) {if(alive)setMessage(e instanceof Error?e.message:'Unable to load queue.');}
      finally {if(alive)setLoading(false);}
    })();
    return()=>{alive=false;};
  },[]);

  async function add(e:FormEvent<HTMLFormElement>) {
    e.preventDefault();setWorking(true);setMessage('');
    try {
      const res=await fetch('/api/review',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({username})});
      const data=await res.json();
      if(!res.ok)throw new Error(data.error||'Cannot add username.');
      setItems(current=>[data.item,...current]);setUsername('');
    }catch(e){setMessage(e instanceof Error?e.message:'Cannot add username.');}
    finally{setWorking(false);}
  }
  async function update(item:ReviewItem,status:ReviewStatus) {
    setWorking(true);setMessage('');
    try {
      const res=await fetch('/api/review',{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:item.id,status})});
      const data=await res.json();
      if(!res.ok)throw new Error(data.error||'Update failed.');
      setItems(current=>current.map(x=>x.id===item.id?data.item:x));
      setSelected(current=>current.filter(id=>id!==item.id));
    }catch(e){setMessage(e instanceof Error?e.message:'Update failed.');}
    finally{setWorking(false);}
  }
  async function remove(item:ReviewItem) {
    if(!confirm(`Remove @${item.username} from the private review queue?`))return;
    setWorking(true);setMessage('');
    try {
      const res=await fetch('/api/review',{method:'DELETE',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:item.id})});
      const data=await res.json();
      if(!res.ok)throw new Error(data.error||'Delete failed.');
      setItems(current=>current.filter(x=>x.id!==item.id));
      setSelected(current=>current.filter(id=>id!==item.id));
    }catch(e){setMessage(e instanceof Error?e.message:'Delete failed.');}
    finally{setWorking(false);}
  }

  return <section className="panel queue-page live-review">
    <div className="panel-title-row">
      <div><span className="small-label">NO META CONNECTION REQUIRED</span><h2>Private review queue</h2>
      <p>Save usernames you already know, then review each profile yourself. This does not detect non-followers.</p></div>
      <div className="queue-count">{pending.length} pending</div>
    </div>
    <form className="live-review-add" onSubmit={add}>
      <label htmlFor="manual-username">Add an Instagram profile for manual review</label>
      <div className="live-review-fields"><input id="manual-username" required maxLength={31} autoComplete="off" placeholder="@username" value={username} onChange={e=>setUsername(e.target.value)}/>
      <button className="button button-primary" type="submit" disabled={working}><Plus size={16}/> Add profile</button></div>
    </form>
    <p className="live-review-warning">Entries are your own shortlist, not automatically verified Instagram follower relationships. Marking reviewed does not unfollow anyone.</p>
    {message&&<p className="live-review-error" role="alert">{message}</p>}
    {loading?<div className="empty-state"><RefreshCw size={24}/><p>Loading private queue...</p></div>:<>
      {items.length>0?<>
        <div className="live-review-tools">
          <label><input type="checkbox" disabled={pending.length===0} checked={pending.length>0&&pending.every(x=>selected.includes(x.id))}
            onChange={e=>setSelected(e.target.checked?pending.map(x=>x.id):[])}/> Select all pending</label>
          <span>{selectedPending.length} selected</span>
        </div>
        <div className="queue-records">
          {items.map(item=><div key={item.id} className="queue-record live-review-record">
            <input type="checkbox" aria-label={`Select ${item.username}`} disabled={item.review_status!=='pending'} checked={selected.includes(item.id)}
              onChange={e=>setSelected(current=>e.target.checked?[...current,item.id]:current.filter(x=>x!==item.id))}/>
            <div className="user-avatar avatar-lilac">@</div><div className="user-info"><strong>@{item.username}</strong>
              <small>{item.review_status==='pending'?'Not yet reviewed':item.review_status==='reviewed'?'Manually reviewed':'Skipped'}</small></div>
            <span className={`queue-status ${item.review_status==='reviewed'?'reviewed':item.review_status==='skipped'?'skipped':''}`}>{item.review_status}</span>
            <a className="icon-button" href={instagramUrl(item.username)} target="_blank" rel="noopener noreferrer" aria-label={`Open Instagram profile ${item.username}`}><ExternalLink size={17}/></a>
            {item.review_status!=='pending'&&<button className="icon-button" type="button" disabled={working} onClick={()=>update(item,'pending')} title="Return to pending"><RefreshCw size={16}/></button>}
            <button className="icon-button" type="button" disabled={working} onClick={()=>remove(item)} title="Remove from queue" aria-label={`Remove ${item.username}`}><Trash2 size={16}/></button>
          </div>)}
        </div>
        <div className="live-review-footer"><button type="button" className="button button-primary" disabled={selectedPending.length===0||working} onClick={()=>setReviewOpen(true)}><ListChecks size={17}/> Guided mass review ({selectedPending.length})</button></div>
      </>:<div className="empty-state"><CheckSquare size={32}/><h3>Empty review queue</h3><p>Type a username above to add it to your private shortlist.</p></div>}
    </>}
    {reviewOpen&&<div className="modal-overlay" role="presentation"><div className="modal" role="dialog" aria-modal="true" aria-label="Guided manual review">
      <button className="modal-close icon-button" onClick={()=>setReviewOpen(false)} aria-label="Close review"><X size={20}/></button>
      <div className="modal-symbol"><ListChecks size={25}/></div><span className="small-label">GUIDED MANUAL REVIEW</span>
      <h2>{active?`@${active.username}`:'Review completed'}</h2>
      {active?<><p className="modal-description">Open Instagram and decide whether to unfollow there. This website cannot perform or verify the action.</p>
        <div className="queue-progress"><span>Selected accounts remaining</span><strong>{selectedPending.length}</strong></div>
        <a className="button button-primary modal-action" href={instagramUrl(active.username)} target="_blank" rel="noopener noreferrer">Open Instagram profile <ExternalLink size={17}/></a>
        <div className="modal-secondary"><button type="button" className="button button-outline" disabled={working} onClick={()=>update(active,'skipped')}>Skip</button>
        <button type="button" className="button button-outline" disabled={working} onClick={()=>update(active,'reviewed')}><Check size={16}/> Mark reviewed</button></div>
      </>:<><p className="modal-description">All selected profiles have been reviewed or skipped. No unfollows were performed by FollowScope.</p>
        <button className="button button-primary modal-action" onClick={()=>setReviewOpen(false)}>Close</button></>}
    </div></div>}
  </section>;
}
