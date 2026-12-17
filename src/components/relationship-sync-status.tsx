'use client';

import {useEffect,useState} from 'react';
import {AlertCircle,CheckCircle2,Database,LockKeyhole,RefreshCw,ShieldCheck} from 'lucide-react';

type SyncReport = {
  automaticSyncEnabled:boolean;
  reason:string;
  lastState:string;
  lastErrorCode:string|null;
  lastAttemptAt:string|null;
  lastCompleteAt:string|null;
  snapshot:{provider:string;followersTotal:number;followingTotal:number;capturedAt:string}|null;
};

export function RelationshipSyncStatus({demo}:{demo:boolean}) {
  const [report,setReport]=useState<SyncReport|null>(null);
  const [loading,setLoading]=useState(!demo);
  const [error,setError]=useState('');
  useEffect(()=>{
    if (demo) return;
    let alive=true;
    (async()=>{
      try {
        const response=await fetch('/api/relationship-sync/status',{cache:'no-store'});
        const payload=await response.json();
        if(!response.ok)throw new Error(payload.error||'Sync status not available');
        if(alive)setReport(payload);
      } catch(e) {if(alive)setError(e instanceof Error?e.message:'Could not check the sync status');}
      finally {if(alive)setLoading(false);}
    })();
    return ()=>{alive=false;};
  },[demo]);

  return <section className="panel relationship-status-panel" aria-label="Relationship list sync status">
    <div className="panel-title-row"><div>
      <span className="small-label">FOLLOWSCOPE V0.3</span>
      <h2>Relationship data readiness</h2>
      <p>The automatic follower-list connector is disabled until a provider is proven authorized and complete.</p>
    </div><span className="count-badge">No live provider</span></div>
    <div className="relationship-status-body">
      <div className="sync-gate"><LockKeyhole size={21}/><div><strong>Automatic username sync: Disabled</strong><p>No Instagram password, cookies, scraper, or unverified provider is connected.</p></div></div>
      <div className="readiness-grid">
        <div><CheckCircle2 size={19}/><strong>Ready: validation engine</strong><p>Checks every page, cursor, unique username, and declared total.</p></div>
        <div><CheckCircle2 size={19}/><strong>Ready: private storage</strong><p>Stores both validated sides in one server-only transaction when enabled.</p></div>
        <div><AlertCircle size={19}/><strong>Missing: permitted list provider</strong><p>No verified provider supplies complete followers and following lists.</p></div>
        <div><ShieldCheck size={19}/><strong>Safe by design</strong><p>Partial data cannot be labeled as a complete follower comparison.</p></div>
      </div>
      {demo ? <p className="relationship-status-note">Demo mode: no private data is accessed and no provider is contacted.</p>
      : loading ? <p className="relationship-status-note"><RefreshCw size={15}/> Checking private database status…</p>
      : error ? <p className="relationship-status-error" role="alert">{error}. If needed, apply migration 0003 in Supabase.</p>
      : <div className="relationship-status-summary"><Database size={18}/>
        <div><strong>{report?.snapshot?'Last fully validated snapshot':'No verified follower-list snapshots yet'}</strong>
        <p>{report?.snapshot?`${report.snapshot.followersTotal.toLocaleString()} followers · ${report.snapshot.followingTotal.toLocaleString()} following · ${new Date(report.snapshot.capturedAt).toLocaleString()}`:'Existing manual review items are not evidence of follow relationships.'}</p>
        </div></div>}
      {report?.lastState==='failed'&&<p className="relationship-status-error" role="alert">Last provider sync failed: {report.lastErrorCode||'unknown_error'}. The most recent complete snapshot has not been overwritten.</p>}
      <p className="relationship-status-note">Official Meta account metrics are separate from username lists. Guided review of your own shortlist remains available in the Unfollow Review Queue.</p>
    </div>
  </section>;
}
