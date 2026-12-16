import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { ErrorBanner, Spinner } from '../components/Common.jsx';

export default function ServiceTechnicianDashboard() {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [tickets, setTickets] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [problems, setProblems] = useState([]);
  const [maintenance, setMaintenance] = useState([]);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    const results = await Promise.allSettled([
      api.get('/tickets'),
      api.get('/tasks'),
      api.get('/problems'),
      api.get('/maintenance'),
    ]);
    const [ticketResult, taskResult, problemResult, maintenanceResult] = results;
    if (ticketResult.status === 'fulfilled') setTickets(ticketResult.value.data.data || []);
    if (taskResult.status === 'fulfilled') setTasks(taskResult.value.data.data || []);
    if (problemResult.status === 'fulfilled') setProblems(problemResult.value.data.data || []);
    if (maintenanceResult.status === 'fulfilled') setMaintenance(maintenanceResult.value.data.data || []);

    const failures = results.filter((result) => result.status === 'rejected');
    if (failures.length) setError(failures[0].reason?.response?.data?.message || 'One or more technician dashboard sections could not be loaded.');
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  const openTickets = tickets.filter((ticket) => !['resolved', 'closed'].includes(ticket.status));
  const openTasks = tasks.filter((task) => !['completed', 'cancelled'].includes(task.status));
  const openProblems = problems.filter((problem) => !['resolved', 'closed'].includes(problem.status));
  const openMaintenance = maintenance.filter((record) => record.status !== 'Completed');

  const metrics = [
    { label: 'Open tickets', value: openTickets.length, detail: 'Service requests needing attention', to: '/tickets', tone: 'metric-dot-blue' },
    { label: 'Active tasks', value: openTasks.length, detail: 'Assigned operational work', to: '/tasks', tone: 'metric-dot-teal' },
    { label: 'Open problems', value: openProblems.length, detail: 'Recurring incidents under investigation', to: '/problems', tone: 'metric-dot-amber' },
    { label: 'Maintenance', value: openMaintenance.length, detail: 'Hardware work awaiting completion', to: '/maintenance', tone: 'metric-dot-slate' },
  ];

  return (
    <div className="space-y-6">
      <section className="dashboard-intro">
        <div>
          <div className="dashboard-eyebrow">Service operations</div>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight text-ink sm:text-4xl">Technician workspace</h1>
          <p className="mt-2 max-w-xl text-sm leading-6 text-muted">{user?.name ? `Good to see you, ${user.name}.` : 'Manage'} tickets, tasks, problems, and maintenance work from this dashboard.</p>
        </div>
        <button type="button" onClick={load} className="btn-outline text-xs">↻ Refresh</button>
      </section>

      <ErrorBanner message={error} />
      {loading ? <Spinner label="LOADING SERVICE WORK" /> : (
        <>
          <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {metrics.map((metric) => (
              <Link key={metric.label} to={metric.to} className="dashboard-card block transition hover:-translate-y-0.5">
                <div className="flex items-start justify-between gap-3"><span className="text-sm font-medium text-muted">{metric.label}</span><span className={`metric-dot ${metric.tone}`} /></div>
                <div className="mt-4 text-3xl font-semibold tracking-tight text-ink">{metric.value}</div>
                <div className="mt-2 text-xs text-muted">{metric.detail}</div>
              </Link>
            ))}
          </section>

          <section className="grid gap-5 xl:grid-cols-2">
            <div className="dashboard-panel overflow-hidden">
              <div className="border-b border-line px-5 py-4"><h2 className="text-base font-semibold text-ink">Open tickets</h2></div>
              {openTickets.length ? <div className="divide-y divide-line">{openTickets.slice(0, 8).map((ticket) => <Link key={ticket._id} to="/tickets" className="flex items-center justify-between gap-3 px-5 py-3 hover:bg-[#f8fafb]"><div><strong className="text-sm text-ink">{ticket.number} · {ticket.title}</strong><div className="text-xs text-muted">{ticket.category}</div></div><span className="status-pill status-pill-warn">{ticket.status.replace('_', ' ')}</span></Link>)}</div> : <p className="px-5 py-6 text-sm text-muted">No open tickets.</p>}
            </div>
            <div className="dashboard-panel overflow-hidden">
              <div className="border-b border-line px-5 py-4"><h2 className="text-base font-semibold text-ink">Active tasks</h2></div>
              {openTasks.length ? <div className="divide-y divide-line">{openTasks.slice(0, 8).map((task) => <Link key={task._id} to="/tasks" className="flex items-center justify-between gap-3 px-5 py-3 hover:bg-[#f8fafb]"><div><strong className="text-sm text-ink">{task.title}</strong><div className="text-xs text-muted">{task.priority} priority</div></div><span className="status-pill">{task.status.replace('_', ' ')}</span></Link>)}</div> : <p className="px-5 py-6 text-sm text-muted">No active tasks.</p>}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
