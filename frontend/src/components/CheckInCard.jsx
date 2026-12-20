import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import api, { errorMessage } from '../api/axios';
import { formatHours, formatTime } from '../utils/format';
import { Icon } from './ui';

// Card with a live clock and Check in / Check out buttons.
// `onChange` is called after a successful action so the parent can refresh.
export default function CheckInCard({ onChange }) {
  const [record, setRecord] = useState(undefined); // undefined = loading
  const [now, setNow] = useState(new Date());
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api.get('/attendance/today').then((r) => setRecord(r.data)).catch(() => setRecord(null));
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  const act = async (type) => {
    setBusy(true);
    try {
      const { data } = await api.post(`/attendance/${type}`);
      setRecord(data);
      toast.success(type === 'checkin' ? 'Checked in. Have a good day!' : `Checked out after ${formatHours(data.hours)}`);
      onChange?.();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  // Time worked so far (live) while checked in
  const elapsed = record?.checkIn && !record.checkOut ? (now - new Date(record.checkIn)) / 3600000 : record?.hours || 0;

  return (
    <div className="card flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center">
      <div className="flex items-center gap-4">
        <div className="rounded-lg bg-indigo-50 p-3 text-indigo-600"><Icon name="clock" className="h-7 w-7" /></div>
        <div>
          <p className="text-2xl font-semibold text-slate-900 tabular-nums">
            {now.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
          </p>
          <p className="text-sm text-slate-500">
            {record === undefined && 'Loading…'}
            {record === null && 'You have not checked in today'}
            {record?.checkIn && !record.checkOut && `Checked in at ${formatTime(record.checkIn)} · ${formatHours(elapsed)} so far`}
            {record?.checkOut && `${formatTime(record.checkIn)} – ${formatTime(record.checkOut)} · ${formatHours(record.hours)} worked`}
          </p>
        </div>
      </div>
      <div>
        {record === null && <button type="button" className="btn-success" disabled={busy} onClick={() => act('checkin')}>Check in</button>}
        {record?.checkIn && !record.checkOut && <button type="button" className="btn-danger" disabled={busy} onClick={() => act('checkout')}>Check out</button>}
        {record?.checkOut && <span className="text-sm font-medium text-emerald-600">Done for today ✓</span>}
      </div>
    </div>
  );
}
