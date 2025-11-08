import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import {
  AlertTriangle,
  CheckCircle,
  Clock,
  TrendingUp,
  AlertCircle,
} from 'lucide-react';
import { ComplianceStats } from './ComplianceStats';
import { GapsList } from './GapsList';
import { RegulationChanges } from './RegulationChanges';
import { NotificationPanel } from './NotificationPanel';

interface DashboardData {
  stats: {
    total: number;
    compliant: number;
    non_compliant: number;
    in_progress: number;
    critical: number;
  };
  openGaps: any[];
  unreviewedChanges: any[];
  notifications: any[];
}

export function Dashboard() {
  const [loading, setLoading] = useState(true);
  const [dashboardData, setDashboardData] = useState<DashboardData | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    checkAuth();
  }, []);

  async function checkAuth() {
    try {
      const { data: { session } } = await supabase.auth.getSession();

      if (!session) {
        setError('Please log in to view the dashboard');
        setLoading(false);
        return;
      }

      await loadDashboardData();
    } catch (err) {
      console.error('Auth error:', err);
      setError('Authentication failed');
      setLoading(false);
    }
  }

  async function loadDashboardData() {
    try {
      const { data: { session } } = await supabase.auth.getSession();

      if (!session) {
        throw new Error('No session');
      }

      const apiUrl = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/compliance-monitor/dashboard`;

      const response = await fetch(apiUrl, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${session.access_token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({}),
      });

      const result = await response.json();

      if (result.success) {
        setDashboardData(result.dashboard);
      } else {
        throw new Error(result.error || 'Failed to load dashboard');
      }
    } catch (err) {
      console.error('Dashboard error:', err);
      setError(err instanceof Error ? err.message : 'Failed to load dashboard data');
    } finally {
      setLoading(false);
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-4 text-slate-600">Loading dashboard...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 flex items-center justify-center">
        <div className="bg-white rounded-lg shadow-lg p-8 max-w-md">
          <div className="flex items-center text-red-600 mb-4">
            <AlertCircle className="w-6 h-6 mr-2" />
            <h2 className="text-xl font-semibold">Error</h2>
          </div>
          <p className="text-slate-600">{error}</p>
        </div>
      </div>
    );
  }

  if (!dashboardData) {
    return null;
  }

  const complianceRate = dashboardData.stats.total > 0
    ? ((dashboardData.stats.compliant / dashboardData.stats.total) * 100).toFixed(1)
    : '0.0';

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-slate-900">Compliance Dashboard</h1>
          <p className="mt-2 text-slate-600">
            Monitor regulatory compliance, track gaps, and manage reporting
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          <StatCard
            title="Compliance Rate"
            value={`${complianceRate}%`}
            icon={<TrendingUp className="w-6 h-6" />}
            color="blue"
            subtitle={`${dashboardData.stats.compliant} of ${dashboardData.stats.total}`}
          />
          <StatCard
            title="Compliant"
            value={dashboardData.stats.compliant.toString()}
            icon={<CheckCircle className="w-6 h-6" />}
            color="green"
          />
          <StatCard
            title="Non-Compliant"
            value={dashboardData.stats.non_compliant.toString()}
            icon={<AlertTriangle className="w-6 h-6" />}
            color="red"
          />
          <StatCard
            title="In Progress"
            value={dashboardData.stats.in_progress.toString()}
            icon={<Clock className="w-6 h-6" />}
            color="yellow"
          />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
          <div className="lg:col-span-2">
            <ComplianceStats stats={dashboardData.stats} />
          </div>
          <div>
            <NotificationPanel notifications={dashboardData.notifications} />
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <GapsList gaps={dashboardData.openGaps} />
          <RegulationChanges changes={dashboardData.unreviewedChanges} />
        </div>
      </div>
    </div>
  );
}

interface StatCardProps {
  title: string;
  value: string;
  icon: React.ReactNode;
  color: 'blue' | 'green' | 'red' | 'yellow';
  subtitle?: string;
}

function StatCard({ title, value, icon, color, subtitle }: StatCardProps) {
  const colorClasses = {
    blue: 'bg-blue-500 text-blue-50',
    green: 'bg-green-500 text-green-50',
    red: 'bg-red-500 text-red-50',
    yellow: 'bg-yellow-500 text-yellow-50',
  };

  return (
    <div className="bg-white rounded-lg shadow-md p-6 hover:shadow-lg transition-shadow">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-sm font-medium text-slate-600">{title}</h3>
        <div className={`p-2 rounded-lg ${colorClasses[color]}`}>{icon}</div>
      </div>
      <p className="text-3xl font-bold text-slate-900">{value}</p>
      {subtitle && <p className="mt-1 text-sm text-slate-500">{subtitle}</p>}
    </div>
  );
}
