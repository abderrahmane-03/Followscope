'use client';
import {FormEvent,useState} from 'react';
import {ArrowLeft,ArrowRight,CheckCircle2,Instagram,LockKeyhole,Mail,ShieldCheck} from 'lucide-react';
import Link from 'next/link';
import {createBrowserSupabase} from '@/lib/supabase-browser';

export default function LoginPage(){
  const [email,setEmail]=useState('');
  const [message,setMessage]=useState('');
  const [loading,setLoading]=useState(false);
  async function submit(e:FormEvent){
    e.preventDefault(); setLoading(true);setMessage('');
    try {
      const supabase=createBrowserSupabase();
      const {error}=await supabase.auth.signInWithOtp({email,options:{emailRedirectTo:`${window.location.origin}/auth/callback`}});
      setMessage(error?error.message:'Check your inbox for your secure sign-in link.');
    } catch {setMessage('Supabase is not configured. Follow the project README to set it up.');}
    finally {setLoading(false);}
  }
  return <div className="login-shell">
    <div className="login-card">
      <Link href="/" className="back-link"><ArrowLeft size={16}/> Dashboard</Link>
      <div className="brand-mark big-mark"><Instagram size={30}/></div>
      <span className="eyebrow">FOLLOW SCOPE / SECURE ACCESS</span>
      <h1>Welcome back.</h1>
      <p className="login-subtitle">Sign in to your private workspace. Instagram connection happens separately through Meta authorization.</p>
      <form onSubmit={submit} className="login-form">
        <label htmlFor="email">Your email address</label>
        <div className="login-input"><Mail size={18}/><input id="email" type="email" autoComplete="email" placeholder="you@example.com" value={email} required onChange={e=>setEmail(e.target.value)}/></div>
        <button className="button button-primary login-submit" type="submit" disabled={loading}> {loading?'Sending link…':'Send secure sign-in link'} <ArrowRight size={17}/></button>
      </form>
      {message&&<p className="login-message"><CheckCircle2 size={16}/>{message}</p>}
      <div className="login-divider"/>
      <div className="login-perks"><span><ShieldCheck size={16}/> Private by design</span><span><LockKeyhole size={16}/> No Instagram password collected</span></div>
      <Link href="/demo" className="demo-link">Explore the interactive demo instead <ArrowRight size={15}/></Link>
    </div>
  </div>;
}
