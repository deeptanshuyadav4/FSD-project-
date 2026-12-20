// Chart.js wrappers (bonus: interactive charts). Only the pieces we use are registered.
import {
  ArcElement, BarElement, CategoryScale, Chart as ChartJS, Filler, Legend,
  LinearScale, LineElement, PointElement, Tooltip,
} from 'chart.js';
import { Bar, Doughnut, Line } from 'react-chartjs-2';

ChartJS.register(ArcElement, BarElement, CategoryScale, LinearScale, LineElement, PointElement, Tooltip, Legend, Filler);

const PALETTE = ['#4f46e5', '#0ea5e9', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#14b8a6', '#64748b'];

const baseOptions = {
  responsive: true,
  maintainAspectRatio: false,
  plugins: { legend: { display: false } },
  scales: {
    x: { grid: { display: false } },
    y: { beginAtZero: true, grid: { color: '#f1f5f9' }, ticks: { precision: 0 } },
  },
};

export function BarChart({ labels, data, label, color = '#4f46e5', money = false }) {
  const options = money
    ? {
        ...baseOptions,
        scales: { ...baseOptions.scales, y: { ...baseOptions.scales.y, ticks: { callback: (v) => `₹${(v / 1000).toFixed(0)}k` } } },
        plugins: { ...baseOptions.plugins, tooltip: { callbacks: { label: (c) => `₹${c.raw.toLocaleString('en-IN')}` } } },
      }
    : baseOptions;
  return (
    <div className="h-64">
      <Bar data={{ labels, datasets: [{ label, data, backgroundColor: color, borderRadius: 6, maxBarThickness: 40 }] }} options={options} />
    </div>
  );
}

export function LineChart({ labels, data, label, color = '#4f46e5' }) {
  return (
    <div className="h-64">
      <Line
        data={{
          labels,
          datasets: [{ label, data, borderColor: color, backgroundColor: `${color}22`, fill: true, tension: 0.35, pointRadius: 4 }],
        }}
        options={baseOptions}
      />
    </div>
  );
}

export function DoughnutChart({ labels, data }) {
  return (
    <div className="h-64">
      <Doughnut
        data={{ labels, datasets: [{ data, backgroundColor: PALETTE, borderWidth: 0 }] }}
        options={{ responsive: true, maintainAspectRatio: false, cutout: '65%', plugins: { legend: { position: 'bottom', labels: { boxWidth: 12 } } } }}
      />
    </div>
  );
}
