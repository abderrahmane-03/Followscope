import {Dashboard} from '@/components/dashboard';
export default function Demo(){
  return <Dashboard mode="demo" setup={{supabase:false,meta:false}} account={null} userEmail={null} history={[]} notice={null}/>;
}
