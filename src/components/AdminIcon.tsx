type Name = 'overview' | 'projects' | 'activity' | 'tools' | 'arrow' | 'refresh' | 'shield' | 'search';
const paths: Record<Name,string> = {
 overview:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
 projects:'M3 6.5h7l2 2h9v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z M3 6.5v-1a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2v1',
 activity:'M3 12h4l2-6 4 12 2-6h6', tools:'M12 3 4 6v5c0 5 3.5 8.3 8 10 4.5-1.7 8-5 8-10V6l-8-3z M9 12l2 2 4-4',
 arrow:'M5 12h14 M14 7l5 5-5 5', refresh:'M20 7v5h-5 M4 17v-5h5 M5.6 8a7 7 0 0 1 12-2L20 12 M4 12l2.4 6a7 7 0 0 0 12-2',
 shield:'M12 3 4 6v5c0 5 3.5 8.3 8 10 4.5-1.7 8-5 8-10V6l-8-3z M9 12l2 2 4-4',
 search:'M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16z M17 17l4 4',
};
export default function AdminIcon({name,className='h-4 w-4'}:{name:Name;className?:string}) {
 return <svg aria-hidden="true" className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d={paths[name]}/></svg>;
}
