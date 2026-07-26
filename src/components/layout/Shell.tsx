import { NavLink, Outlet } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { EnvironmentBadge } from './EnvironmentBadge';
import { PersonaSwitcher } from './PersonaSwitcher';

const NAV_ITEMS = [
  { to: '/', label: 'Overview' },
  { to: '/live-tracking', label: 'Live Tracking' },
  { to: '/performance', label: 'AI Performance' },
  { to: '/hitl', label: 'Human-in-the-Loop' },
  { to: '/quarantine', label: 'Quarantine' },
  { to: '/technical-health', label: 'Technical Health' },
  { to: '/maturity', label: 'Agent Maturity' },
  { to: '/governance', label: 'Governance & Evidence' },
  { to: '/tree', label: 'Pipeline Topology' },
  { to: '/documentation', label: 'Documentation' },
  { to: '/ai-threats', label: 'AI Threats' },
];

export function Shell() {
  return (
    <div className="flex min-h-screen flex-col bg-muted/30">
      <header className="border-b bg-background no-print">
        <div className="flex items-center justify-between px-6 py-3">
          <div className="flex items-center gap-3">
            <span className="text-sm font-semibold">Multi-Agent HITL Observability Dashboard</span>
            <EnvironmentBadge />
          </div>
          <PersonaSwitcher />
        </div>
        <nav className="flex gap-1 overflow-x-auto px-6 pb-2">
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              className={({ isActive }) =>
                cn(
                  'whitespace-nowrap rounded-md px-3 py-1.5 text-sm font-medium transition-colors',
                  isActive ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-accent',
                )
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>
      </header>
      <main className="flex-1 px-6 py-6">
        <Outlet />
      </main>
    </div>
  );
}
