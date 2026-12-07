import { useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import ViewportPages from '../../components/ViewportPages';
import { appointmentsApi } from '../../utils/api';
import { to12h } from '../../utils/formatTime';
import PhoneNumber from '../../components/PhoneNumber'

const FILTERS = [
  ['Requested', 'New requests'],
  ['Confirmed', 'Confirmed'],
  ['Cancelled', 'Cancelled'],
  ['', 'All'],
];

const STATUS_STYLE = {
  Requested: 'bg-[#FFF4E0] text-[#6B4100]',
  Confirmed: 'bg-[#E7F4EC] text-[#14532D]',
  Cancelled: 'bg-surface-2 text-muted',
  Completed: 'bg-surface-2 text-navy-800',
};

const formatDate = (iso) =>
  new Date(`${iso}T00:00:00`).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });

const AdminAppointments = () => {
  const [filter, setFilter] = useState('Requested');
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState(null);
  const [selectedId, setSelectedId] = useState('');

  // Changing the filter or pressing Refresh bumps reloadKey, which re-runs the effect below
  const [reloadKey, setReloadKey] = useState(0);

  const reload = () => {
    setLoading(true);
    setError('');
    setReloadKey((k) => k + 1);
  };

  const changeFilter = (value) => {
    setFilter(value);
    setSelectedId('');
    reload();
  };

  useEffect(() => {
    let alive = true;
    appointmentsApi.getAll(filter)
      .then((list) => { if (alive) setRows(list); })
      .catch(() => { if (alive) setError('Could not load appointments. Check that the API is running.'); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [filter, reloadKey]);

  const setStatus = async (id, status) => {
    setBusyId(id);
    try {
      await appointmentsApi.updateStatus(id, status);
      reload();
    } catch {
      setError('Could not update that appointment.');
    } finally {
      setBusyId(null);
    }
  };

  const appointment = rows.find((row) => String(row.id) === selectedId) ?? rows[0];
  return <section className="compact-page admin-appointments">
    <div className="page-heading admin-heading"><h1>Appointments</h1><button type="button" onClick={reload} className="btn-outline bg-white"><RefreshCw size={18} aria-hidden />Refresh</button></div>
    <ViewportPages label="Appointments" items={[
      <label key="filter">Status filter<select className="input" value={filter} onChange={(event) => changeFilter(event.target.value)}>{FILTERS.map(([value, label]) => <option key={label} value={value}>{label}</option>)}</select></label>,
      ...(loading ? [<p key="loading" role="status">Loading appointments…</p>] : rows.length === 0 ? [<p key="empty">No appointments here yet.</p>] : [
        <label key="appointment">Appointment<select className="input" value={String(appointment.id)} onChange={(event) => setSelectedId(event.target.value)}>{rows.map((row) => <option key={row.id} value={row.id}>{formatDate(row.date)} · {to12h(row.time)} · {row.patientName}</option>)}</select></label>,
        <div key="patient" className="information-card"><h2>{appointment.patientName}</h2><p>{formatDate(appointment.date)} · {to12h(appointment.time)}</p></div>,
        <PhoneNumber key="phone" href={`tel:${appointment.phone}`} className="text-link" plainClassName="">{appointment.phone}</PhoneNumber>,
        <div key="visit" className="information-card"><h2>{appointment.visitType === 'NewPatient' ? 'New patient' : 'Follow-up'}</h2><p>{appointment.serviceTitle ?? 'Not specified'}</p></div>,
        <span key="status" className={`appointment-status ${STATUS_STYLE[appointment.status] ?? ''}`}>{appointment.status}</span>,
        ...(['Requested', 'Confirmed'].includes(appointment.status) ? [<div key="actions" className="inline-actions">
          {appointment.status === 'Requested' && <button type="button" disabled={busyId === appointment.id} onClick={() => setStatus(appointment.id, 'Confirmed')} className="btn-navy">Confirm</button>}
          <button type="button" disabled={busyId === appointment.id} onClick={() => setStatus(appointment.id, 'Cancelled')} className="btn-outline">Cancel</button>
        </div>] : []),
      ]),
      ...(error ? [<p key="error" role="alert" className="form-error">{error}</p>] : []),
    ]} />
  </section>;
};

export default AdminAppointments;
