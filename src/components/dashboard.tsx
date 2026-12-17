'use client';

import {useMemo,useState} from 'react';
import {useRouter} from 'next/navigation';
import Link from 'next/link';
import {
  Activity,ArrowDownLeft,ArrowDownRight,ArrowRight,ArrowUpRight,BarChart3,Check,CheckCheck,
  CheckCircle2,ChevronDown,ChevronLeft,ChevronRight,Clock3,Download,ExternalLink,
  Filter,HeartHandshake,Info,Instagram,LayoutDashboard,ListChecks,LockKeyhole,Menu,
  MoreHorizontal,RefreshCw,Search,Settings,ShieldCheck,SlidersHorizontal,Sparkles,
  TrendingUp,Unplug,UserCheck,UserMinus,UserRound,Users,UsersRound,X,AlertCircle,
  type LucideIcon
} from 'lucide-react';
import type {AccountRecord} from '@/lib/accounts';
import {LiveReviewQueue} from './live-review-queue';
import {RelationshipSyncStatus} from './relationship-sync-status';

type DisplayMode='demo'|'live';
type Section='overview'|'nonfollowers'|'fans'|'mutual'|'queue'|'sync'|'settings';
type DisplayUser={username:string;name:string;bio:string;shade:string;relation:'nonfollowers'|'fans'|'mutual'};
const sampleUsers:DisplayUser[]=[
  {username:'studio.meridian',name:'Meridian Studio',bio:'Creative studio · Design',shade:'lilac',relation:'nonfollowers'},
  {username:'thevisualclub',name:'The Visual Club',bio:'Photography & art direction',shade:'sage',relation:'nonfollowers'},
  {username:'mode.frame',name:'Mode / Frame',bio:'Editorial & style',shade:'apricot',relation:'nonfollowers'},
  {username:'atelier.archive',name:'Atelier Archive',bio:'Fashion / Editorial',shade:'blue',relation:'nonfollowers'},
  {username:'agency.north',name:'North Agency',bio:'Creative talent network',shade:'rose',relation:'nonfollowers'},
  {username:'light.and.form',name:'Light & Form',bio:'Visual storytelling',shade:'amber',relation:'nonfollowers'},
  {username:'daily.direction',name:'Daily Direction',bio:'Art, style and objects',shade:'indigo',relation:'nonfollowers'},
  {username:'portrait.house',name:'Portrait House',bio:'Fashion portraiture',shade:'sage',relation:'nonfollowers'},
  {username:'editorial.mood',name:'Editorial Mood',bio:'Visual inspiration',shade:'apricot',relation:'fans'},
  {username:'frame.collective',name:'Frame Collective',bio:'Film & photography',shade:'indigo',relation:'fans'},
  {username:'modern.muse',name:'Modern Muse',bio:'Runway / campaign',shade:'rose',relation:'mutual'},
  {username:'style.department',name:'Style Department',bio:'Menswear editorials',shade:'blue',relation:'mutual'}
];
const NAV:{id:Section;label:string;icon:LucideIcon}[]=[
  {id:'overview',label:'Overview',icon:LayoutDashboard},
  {id:'nonfollowers',label:'Not following back',icon:UserMinus},
  {id:'fans',label:'Followers you don\'t follow',icon:ArrowDownLeft},
  {id:'mutual',label:'Mutual connections',icon:HeartHandshake},
  {id:'queue',label:'Unfollow review queue',icon:ListChecks},
  {id:'sync',label:'Sync readiness',icon:RefreshCw},
  {id:'settings',label:'Settings',icon:Settings}
];
function initials(name:string){return name.split(/\s+/).map(s=>s[0]||'').slice(0,2).join('').toUpperCase();}
function formatCount(count:number|null|undefined){return typeof count==='number'?new Intl.NumberFormat('en-US').format(count):'—';}
function since(date:string|null|undefined){if(!date)return 'Never';const d=new Date(date);return Number.isNaN(d.getTime())?'Unknown':new Intl.DateTimeFormat('en-US',{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'}).format(d);}
function openProfile(name:string){window.open(`https://www.instagram.com/${encodeURIComponent(name)}/`,'_blank','noopener,noreferrer');}

export function Dashboard({mode,setup,account,userEmail,history,notice}:{
  mode:DisplayMode;setup:{supabase:boolean;meta:boolean};account:AccountRecord|null;
  userEmail:string|null;history:{recorded_at:string;followers_count:number|null}[];notice:string|null;
}) {
  const router=useRouter();
  const isDemo=mode==='demo';
  const [section,setSection]=useState<Section>('overview');
  const [mobileNav,setMobileNav]=useState(false);
  const [query,setQuery]=useState('');
  const [selected,setSelected]=useState<string[]>([]);
  const [queued,setQueued]=useState<string[]>([]);
  const [reviewed,setReviewed]=useState<string[]>([]);
  const [skipped,setSkipped]=useState<string[]>([]);
  const [queueOpen,setQueueOpen]=useState(false);
  const [queueIndex,setQueueIndex]=useState(0);
  const [syncing,setSyncing]=useState(false);
  const [syncMessage,setSyncMessage]=useState('');
  const [disconnecting,setDisconnecting]=useState(false);

  const relation:DisplayUser['relation']=section==='fans'?'fans':section==='mutual'?'mutual':'nonfollowers';
  const fullList=isDemo?sampleUsers.filter(a=>a.relation===relation):[];
  const visible=useMemo(()=>fullList.filter(x=>(x.username+' '+x.name).toLowerCase().includes(query.toLowerCase())),[fullList,query]);
  const allSelected=visible.length>0 && visible.every(x=>selected.includes(x.username));
  const activeQueue=queued.filter(x=>!reviewed.includes(x)&&!skipped.includes(x));
  const activeQueueIndex=Math.min(queueIndex,Math.max(activeQueue.length-1,0));
  const activeUser=activeQueue[activeQueueIndex];
  const canSync=!!account && !syncing;
  const connectorLink= !setup.supabase?'/login': !userEmail?'/login' : !setup.meta?'#setup':'/api/instagram/connect';
  const noticeText:Record<string,string>={
    setup_required:'The Meta/Supabase credentials are not configured yet.',
    instagram_connected:'Instagram connected successfully. Profile counts are available; username lists remain unavailable.',
    instagram_connection_failed:'Instagram connection failed. Check your Meta app credentials, redirect URI and app tester access.',
    access_restricted:'This is a private workspace. Sign in with the owner email configured on the server.',
    invalid_oauth_state:'Connection interrupted: OAuth state check failed. Please try again.',
    instagram_declined:'Instagram permission request was declined.',
    login_required:'Please sign in again before connecting Instagram.'
  };
  function navTo(next:Section){setSection(next);setQuery('');setSelected([]);setMobileNav(false);}
  function toggleUser(name:string){setSelected(s=>s.includes(name)?s.filter(x=>x!==name):[...s,name]);}
  function queueSelection(){setQueued(s=>Array.from(new Set([...s,...selected])));setQueueIndex(0);setQueueOpen(true);setSelected([]);}
  function reviewActive(outcome:'reviewed'|'skipped'){
    if(!activeUser)return;
    if(outcome==='reviewed')setReviewed(s=>[...s,activeUser]);else setSkipped(s=>[...s,activeUser]);
    setQueueIndex(0);
  }
  async function syncNow(){
    if(!canSync)return;
    setSyncing(true);setSyncMessage('');
    try{
      const r=await fetch('/api/instagram/sync',{method:'POST'});const data=await r.json();
      if(!r.ok)throw Error(data.error||'Sync failed');
      setSyncMessage('Profile counts updated. Full follower lists are not available from Meta.');
      router.refresh();
    }catch(e){setSyncMessage(e instanceof Error?e.message:'Sync failed');}
    finally{setSyncing(false);}
  }
  async function disconnect(){
    if(!confirm('Disconnect Instagram and permanently delete locally stored account data and history?'))return;
    setDisconnecting(true);
    try {const r=await fetch('/api/instagram/disconnect',{method:'POST'});if(!r.ok)throw Error('Could not disconnect');router.refresh();}
    catch {setSyncMessage('Could not disconnect. Try again.');}
    finally{setDisconnecting(false);}
  }
  async function signOut(){
    try{const {createBrowserSupabase}=await import('@/lib/supabase-browser');await createBrowserSupabase().auth.signOut();router.refresh();}
    catch{setSyncMessage('Could not sign out.');}
  }
  function exportList(){
    if(!isDemo||visible.length===0)return;
    const csv=['username,name,relationship',...visible.map(a=>[a.username,a.name,a.relation].map(v=>'"'+v.replaceAll('"','""')+'"').join(','))].join('\r\n');
    const blob=new Blob([csv],{type:'text/csv;charset=utf-8;'});
    const link=document.createElement('a');link.href=URL.createObjectURL(blob);link.download=`followscope-demo-${relation}.csv`;link.click();URL.revokeObjectURL(link.href);
  }

  return <div className="app-shell">
    {mobileNav&&<button className="nav-backdrop" aria-label="Close navigation" onClick={()=>setMobileNav(false)}/>}
    <aside className={`sidebar ${mobileNav?'sidebar-open':''}`}>
      <Link href="/" className="logo" onClick={()=>setMobileNav(false)}>
        <span className="logo-mark"><Instagram size={22} strokeWidth={2.2}/></span>
        <span className="logo-type">follow<span>scope</span><small>STUDIO / ANALYTICS</small></span>
      </Link>
      <div className="side-category">WORKSPACE</div>
      <nav className="side-nav" aria-label="Main navigation">
        {NAV.map(({id,label,icon:Icon})=><button type="button" key={id} onClick={()=>navTo(id)} className={`nav-item ${section===id?'nav-active':''}`}><Icon size={19} strokeWidth={1.8}/><span>{label}</span>{id==='queue'&&activeQueue.length>0&&<b className="nav-counter">{activeQueue.length}</b>}</button>)}
      </nav>
      <div className="sidebar-bottom">
        <div className="sidebar-safety"><span className="safety-icon"><ShieldCheck size={19}/></span><strong>Privacy first</strong><p>No Instagram password is requested or stored by FollowScope.</p></div>
        <div className="side-divider"/>
        <div className="side-user"><div className="side-user-avatar"><UserRound size={20}/></div><div><strong>{account?`@${account.username}`:isDemo?'Demo workspace':userEmail?'Your workspace':'Not signed in'}</strong><small>{isDemo?'Preview only':account?'Instagram Creator':userEmail||'Private analytics'}</small></div><MoreHorizontal size={18}/></div>
      </div>
    </aside>

    <main className="main-content">
      <header className="topbar">
        <div className="topbar-left"><button className="mobile-menu icon-button" onClick={()=>setMobileNav(true)} aria-label="Open navigation"><Menu size={22}/></button><span className="breadcrumb">Workspace</span><ChevronRight size={15} className="breadcrumb-chevron"/><span className="breadcrumb-current">{NAV.find(n=>n.id===section)?.label}</span></div>
        <div className="topbar-actions"><span className="topbar-private"><LockKeyhole size={13}/> PRIVATE WORKSPACE</span>{isDemo?<span className="mode-pill demo-pill"><span/> Demo data</span>:account?<span className="mode-pill connected-pill"><span/> Connected</span>:<span className="mode-pill idle-pill"><span/> Not connected</span>}<span className="profile-dot">{account?initials(account.display_name||account.username):'FS'}</span></div>
      </header>

      <div className="content-wrap">
        {isDemo&&<div className="demo-banner"><Sparkles size={17}/><span><strong>Interactive preview</strong> — all accounts and numbers below are fictional. No Instagram actions are performed.</span><Link href="/">Exit demo <ArrowRight size={15}/></Link></div>}
        {notice&&noticeText[notice]&&<div className={`status-banner ${notice==='instagram_connected'?'status-good':'status-warn'}`}><Info size={18}/>{noticeText[notice]}</div>}
        {syncMessage&&<div className="status-banner status-warn"><Info size={18}/>{syncMessage}<button onClick={()=>setSyncMessage('')} aria-label="Dismiss"><X size={16}/></button></div>}

        <div className="page-intro"><div><div className="eyebrow"><span className="eyebrow-dot"/> CREATOR INTELLIGENCE</div><h1>{section==='sync'?'Data synchronization.':section==='settings'?'Your workspace settings.':section==='queue'?'Unfollow review queue.':section==='overview'?'Your circle, in focus.':section==='nonfollowers'?'Not following you back.':section==='mutual'?'Your mutual connections.':'Your one-way followers.'}</h1><p>{section==='sync'?'Transparent data access and validation status.':section==='settings'?'Account settings and data privacy controls.':section==='queue'?'A deliberate workflow. You stay in control of every action.':'Understand your audience and make more intentional connections.'}</p></div><div className="header-buttons"><Link href={isDemo?'/':'/demo'} className="button button-outline"><Sparkles size={16}/>{isDemo?'Go to workspace':'Explore demo'}</Link>{section!=='settings'&&(!setup.meta&&!isDemo?<button className="button button-primary" onClick={()=>navTo('queue')}><ListChecks size={16}/> Open review queue</button>:<button className="button button-primary" disabled={!canSync} onClick={syncNow}><RefreshCw size={16} className={syncing?'spin':''}/>{syncing?'Syncing…':'Sync metrics'}</button>)}</div></div>

        {section==='sync'? <RelationshipSyncStatus demo={isDemo}/> : section==='settings'? <section className="settings-section">
          <div className="panel settings-panel"><div className="panel-heading"><div className="section-icon"><Instagram size={20}/></div><div><h3>Instagram connection</h3><p>Connect an eligible Creator or Business account through Meta.</p></div></div>
            <div className="settings-line"><span>Connection status</span><strong>{account?'Connected':isDemo?'Preview only':'Not connected'}</strong></div>
            <div className="settings-line"><span>Username</span><strong>{account?`@${account.username}`:'—'}</strong></div>
            <div className="settings-line"><span>Last profile sync</span><strong>{since(account?.last_count_sync)}</strong></div>
            <div className="settings-line"><span>Follower username lists</span><strong className="red-text">Unavailable through official API</strong></div>
            <div className="settings-actions">{(setup.meta||isDemo)&&<Link href={connectorLink} className="button button-primary"><Instagram size={16}/>{account?'Reconnect Instagram':'Connect Instagram'}</Link>}{account&&<button className="button button-outline danger-border" disabled={disconnecting} onClick={disconnect}><Unplug size={16}/>{disconnecting?'Disconnecting…':'Disconnect & delete data'}</button>}</div>
            {!setup.meta&&!isDemo&&<p className="settings-note">Meta is optional for this version. Your private login and manual review queue work independently of Meta.</p>}
          </div>
          <div className="panel settings-panel"><div className="panel-heading"><div className="section-icon"><ShieldCheck size={20}/></div><div><h3>Privacy & capabilities</h3><p>Transparent boundaries for Instagram relationship access.</p></div></div><div className="privacy-stack"><div><CheckCircle2 size={18}/><span>Private owner-only Supabase review queue</span></div><div><CheckCircle2 size={18}/><span>Account metrics require a separately configured Meta integration</span></div><div><AlertCircle size={18}/><span>No unofficial scraping or stored Instagram session cookies</span></div><div><AlertCircle size={18}/><span>Unfollows are performed manually on Instagram</span></div></div>
          </div>
          {userEmail&&<button className="button button-outline" onClick={signOut}>Sign out of FollowScope</button>}
        </section> : <>
          {section==='overview'&&<><div className="welcome-strip"><div className="welcome-glow"/><div className="welcome-content"><span><Sparkles size={14}/> MADE FOR CREATORS</span><h2>Your audience.<br/><em>Your perspective.</em></h2><p>Your private space to understand how your Instagram network changes.</p><Link className="welcome-link" href={isDemo?'/':'/demo'}>{isDemo?'Explore workspace':'Take a product tour'} <ArrowRight size={16}/></Link></div><div className="welcome-art" aria-hidden="true"><div className="halo halo-1"/><div className="halo halo-2"/><div className="halo halo-3"/><div className="floating-badge fb-1"><UserCheck size={20}/></div><div className="floating-badge fb-2"><UsersRound size={22}/></div><div className="floating-badge fb-3"><HeartHandshake size={17}/></div></div></div>
          <section className="section-area"><div className="section-title-row"><div><h2>Account overview</h2><p>Numbers at a glance</p></div><span className="small-muted">{isDemo?'DEMONSTRATION DATA':account?`Last updated ${since(account.last_count_sync)}`:'AWAITING CONNECTION'}</span></div>
          <div className="stat-grid">
            <Stat icon={Users} iconClass="violet" label="Followers" value={formatCount(isDemo?2450:account?.followers_count)} meta={isDemo?'+8.2% this month':'Profile metric'} mini="up"/>
            <Stat icon={ArrowUpRight} iconClass="cyan" label="Following" value={formatCount(isDemo?1180:account?.following_count)} meta={isDemo?'Accounts you follow':'Profile metric'} mini="flat"/>
            <Stat icon={UserMinus} iconClass="pink" label="Not following back" value={isDemo?'186':'—'} meta={isDemo?'Sample comparison':'Identity data unavailable'} mini="none"/>
            <Stat icon={HeartHandshake} iconClass="gold" label="Mutuals" value={isDemo?'994':'—'} meta={isDemo?'Two-way connections':'Identity data unavailable'} mini="none"/>
          </div></section></>}

          {section==='queue'? !isDemo?<LiveReviewQueue/> : <section className="panel queue-page"><div className="panel-title-row"><div><span className="small-label">GUIDED WORKFLOW</span><h2>Review queue</h2><p>Selected profiles to review manually on Instagram.</p></div><div className="queue-count">{activeQueue.length} pending</div></div>{queued.length>0?<><div className="queue-records">{queued.map(name=><div key={name} className="queue-record"><div className="user-avatar avatar-lilac">{initials(name.replaceAll('.',' '))}</div><div className="user-info"><strong>@{name}</strong><small>{reviewed.includes(name)?'Reviewed manually':skipped.includes(name)?'Skipped':'Awaiting review'}</small></div><span className={`queue-status ${reviewed.includes(name)?'reviewed':skipped.includes(name)?'skipped':''}`}>{reviewed.includes(name)?'Reviewed':skipped.includes(name)?'Skipped':'Pending'}</span><button className="icon-button" onClick={()=>openProfile(name)} aria-label={`Open ${name}`}><ExternalLink size={17}/></button></div>)}</div><button className="button button-primary" disabled={activeQueue.length===0} onClick={()=>{setQueueIndex(0);setQueueOpen(true);}}>Continue review <ArrowRight size={16}/></button></>:<div className="empty-state"><ListChecks size={35}/><h3>Nothing queued yet</h3><p>Go to the non-followers list, select accounts, and add them to your guided review queue.</p><button className="button button-outline" onClick={()=>navTo('nonfollowers')}>Go to non-followers <ArrowRight size={16}/></button></div>}</section> : <div className={`content-grid ${section==='overview'?'':'full-list-layout'}`}>
            <section className="panel relationships-panel">
              <div className="panel-title-row"><div><span className="small-label">YOUR CONNECTIONS</span><h2>{section==='fans'?'Followers you don’t follow':section==='mutual'?'Mutual followers':'Not following you back'}</h2><p>{isDemo?'Explore fictional sample profiles for the UI demo.':'Real follower username lists are not available. The manual review queue is independent of Meta.'}</p></div><span className="count-badge">{isDemo?fullList.length:'—'} accounts</span></div>
              <div className="list-toolbar"><div className="search-field"><Search size={18}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search by name or username" aria-label="Search accounts"/></div><button className="button button-subtle" onClick={exportList} disabled={!isDemo||visible.length===0} title="Export visible demo results to CSV"><Download size={16}/> Export</button></div>
              {fullList.length>0 ? <><div className="list-columns"><label className="select-all"><input type="checkbox" checked={allSelected} onChange={()=>setSelected(allSelected?selected.filter(name=>!visible.some(x=>x.username===name)):Array.from(new Set([...selected,...visible.map(x=>x.username)])))}/><span>ACCOUNT</span></label><span>RELATIONSHIP</span><span>ACTION</span></div><div className="users-list">{visible.map(user=><div className="user-row" key={user.username}><div className="user-col"><input className="row-checkbox" type="checkbox" checked={selected.includes(user.username)} onChange={()=>toggleUser(user.username)} aria-label={`Select @${user.username}`}/><div className={`user-avatar avatar-${user.shade}`}>{initials(user.name)}</div><div className="user-info"><strong>{user.name}</strong><small>@{user.username}</small></div></div><span className={`relationship-tag ${relation==='nonfollowers'?'tag-nonfollower':relation==='fans'?'tag-fan':'tag-mutual'}`}><span/>{relation==='nonfollowers'?'Not following back':relation==='fans'?'Follows you':'Mutual'}</span><button className="button button-open" onClick={()=>openProfile(user.username)} title="Open Instagram to unfollow manually">Unfollow on IG <ExternalLink size={15}/></button></div>)}</div>{visible.length===0&&<div className="no-search">No results matching “{query}”.</div>}<div className="list-footer"><span>Showing {visible.length} of {fullList.length} demo profiles</span><button className="button button-review" disabled={selected.length===0} onClick={queueSelection}><ListChecks size={16}/> Mass unfollow review ({selected.length})</button></div></> : <div className="unavailable-state"><div className="unavailable-icon"><LockKeyhole size={27}/></div><h3>Relationship data isn't available</h3><p>Meta's official Creator API provides counts, not complete follower and following username lists. FollowScope won't fabricate accounts or run unsupported scraping.</p><div className="unavailable-actions"><Link href="/demo" className="button button-outline"><Sparkles size={16}/> Try the demo</Link><button className="button button-primary" onClick={()=>navTo('queue')}>Open manual review queue <ArrowRight size={15}/></button></div></div>}
            </section>
            {section==='overview'&&<aside className="insight-col"><section className="panel insight-panel"><div className="insight-heading"><div className="insight-icon"><Activity size={19}/></div><MoreHorizontal size={20}/></div><div className="small-label">FOLLOWER GROWTH</div><div className="insight-num">{isDemo?'+8.2%':'—'}{isDemo&&<span className="change-pill"><TrendingUp size={13}/> +8.2%</span>}</div><p>{isDemo?'Upward trend in this illustrative month.':'Your growth trend will appear after several count synchronizations.'}</p><Sparkline demo={isDemo} history={history}/><div className="chart-labels"><span>START</span><span>NOW</span></div></section>
              <section className="panel sync-panel"><div className="sync-heading"><div className="sync-square"><RefreshCw size={20}/></div><div><h3>Sync status</h3><p>{isDemo?'Demo • no account attached':account?`Last count sync: ${since(account.last_count_sync)}`:'Instagram not connected'}</p></div></div><div className="sync-row"><span><CheckCircle2 size={15}/> Account profile</span><strong>{isDemo?'Demo':account?.status==='connected'?'Available':account?.status==='reauth_required'?'Reconnect':'Pending'}</strong></div><div className="sync-row"><span><AlertCircle size={15}/> Follower username lists</span><strong className="red-text">Unavailable</strong></div><div className="sync-row"><span><Clock3 size={15}/> Automatic count sync</span><strong>{account?'Daily job':'Pending setup'}</strong></div><Link href={isDemo?'/':'/demo'} className="sync-more">{isDemo?'Go to setup':'View sample dashboard'} <ArrowRight size={15}/></Link></section></aside>}
          </div>}
        </>}
        <footer className="footer"><span>© 2026 FollowScope · Private workspace</span><span><ShieldCheck size={14}/> Built with privacy in mind</span></footer>
      </div>
    </main>
    {queueOpen&&<div className="modal-overlay" role="presentation" onMouseDown={e=>{if(e.target===e.currentTarget)setQueueOpen(false)}}><div className="modal" role="dialog" aria-modal="true" aria-label="Guided unfollow queue"><button className="modal-close icon-button" aria-label="Close review queue" onClick={()=>setQueueOpen(false)}><X size={21}/></button><div className="modal-symbol"><ListChecks size={25}/></div><span className="small-label">MANUAL ACCOUNT REVIEW</span><h2>{activeUser?'Review this account':'Review complete'}</h2>{activeUser?<><p className="modal-description">Open the Instagram profile and choose whether to unfollow there. FollowScope cannot perform or verify the unfollow automatically.</p><div className="queue-progress"><span>Remaining to review</span><strong>{activeQueue.length}</strong></div><div className="queue-profile"><span className="user-avatar avatar-lilac">{initials(activeUser.replaceAll('.',' '))}</span><div><strong>@{activeUser}</strong><small>Profile opens in Instagram</small></div></div><button className="button button-primary modal-action" onClick={()=>openProfile(activeUser)}>Open Instagram profile <ExternalLink size={18}/></button><div className="modal-secondary"><button className="button button-outline" onClick={()=>reviewActive('skipped')}>Skip</button><button className="button button-outline" onClick={()=>reviewActive('reviewed')}><Check size={16}/> Mark reviewed</button></div></>:<><p className="modal-description">All selected accounts have been reviewed or skipped. No Instagram unfollows were performed by FollowScope.</p><button className="button button-primary modal-action" onClick={()=>{setQueueOpen(false);navTo('queue');}}>Close & view queue</button></>}</div></div>}
  </div>;
}

function Stat({icon:Icon,iconClass,label,value,meta,mini}:{icon:LucideIcon;iconClass:string;label:string;value:string;meta:string;mini:'up'|'flat'|'none'}){
  return <div className="stat-card"><div className="stat-head"><div className={`stat-icon ${iconClass}`}><Icon size={20} strokeWidth={1.9}/></div><span className="stat-hint"><MoreHorizontal size={18}/></span></div><div className="stat-value">{value}</div><div className="stat-label">{label}</div><div className="stat-bottom"><span className="stat-dot"/>{meta}</div></div>;
}
function Sparkline({demo,history}:{demo:boolean;history:{recorded_at:string;followers_count:number|null}[]}){
  const values=demo?[2220,2232,2224,2278,2284,2271,2315,2300,2340,2335,2380,2410,2450]:history.map(x=>x.followers_count).filter((x):x is number=>x!==null);
  if(values.length<2)return <div className="chart-empty"><BarChart3 size={27}/><span>Not enough data yet</span></div>;
  const w=340,h=125,pad=8,min=Math.min(...values),max=Math.max(...values),range=Math.max(max-min,1);
  const points=values.map((v,i)=>`${pad+(i/(values.length-1))*(w-2*pad)},${h-pad-((v-min)/range)*(h-2*pad)}`);
  const line=`M ${points.join(' L ')}`;
  const area=`${line} L ${w-pad},${h} L ${pad},${h} Z`;
  return <svg className="sparkline" viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" aria-label="Follower count trend"><defs><linearGradient id="line-fill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#7968f5" stopOpacity="0.24"/><stop offset="100%" stopColor="#7968f5" stopOpacity="0"/></linearGradient></defs><path d={area} fill="url(#line-fill)"/><path d={line} fill="none" stroke="#7565f8" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke"/></svg>;
}
