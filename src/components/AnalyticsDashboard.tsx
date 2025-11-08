import { useEffect, useState } from 'react';
import { getRecentVideos, VideoDocument, connectToMongoDB } from '../lib/mongodb';
import {
  Activity,
  AlertTriangle,
  Bell,
  TrendingUp,
  Video,
  Eye,
  CheckCircle2,
  BarChart3,
} from 'lucide-react';

interface Analytics {
  summary: {
    totalVideos: number;
    totalEvents: number;
    criticalEvents: number;
    pendingAlerts: number;
    activeSensors: number;
    highRiskPredictions: number;
    resolvedCases: number;
    hostsViewed: number;
  };
  incidentsByType: Record<string, number>;
  severityBreakdown: Record<string, number>;
  recentEvents: any[];
}

export function AnalyticsDashboard() {
  const [loading, setLoading] = useState(true);
  const [analytics, setAnalytics] = useState<Analytics | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [userRole, setUserRole] = useState<string>('user');

  useEffect(() => {
    loadAnalytics();
    checkUserRole();
  }, []);

  async function checkUserRole() {
    // Always set as admin in demo mode
    setUserRole('admin');
  }

  async function loadAnalytics() {
    try {
      const recentVideos = await getRecentVideos(10);
      
      const analyzedCount = recentVideos.filter(v => v.status === 'analyzed').length;
      const analyzingCount = recentVideos.filter(v => v.status === 'analyzing').length;
      
      const analyticData = {
        summary: {
          totalVideos: recentVideos.length,
          totalEvents: analyzedCount,
          criticalEvents: 0,
          pendingAlerts: analyzingCount,
          activeSensors: 1,
          highRiskPredictions: 0,
          resolvedCases: analyzedCount,
          hostsViewed: analyzedCount
        },
        incidentsByType: {
          'uploaded': recentVideos.length,
          'analyzing': analyzingCount,
          'analyzed': analyzedCount
        },
        severityBreakdown: {
          'low': analyzingCount,
          'medium': 0,
          'high': 0,
          'critical': 0
        },
        recentEvents: recentVideos.map(video => ({
          id: video._id?.toString() || '',
          incident_type: video.status,
          videos: { title: video.title },
          severity: 'low',
          confidence: 1,
          detected_at: video.uploadedAt
        }))
      };
      setAnalytics(analyticData);
    } catch (err) {
      console.error('Analytics error:', err);
      setError(err instanceof Error ? err.message : 'Failed to load analytics');
    } finally {
      setLoading(false);
    }
  }

  async function handleMarkResolved(eventId: string) {
    try {
      const { collection } = await connectToMongoDB();
      await collection.updateOne(
        { _id: eventId },
        { $set: { status: 'analyzed', analyzedAt: new Date() } }
      );
      await loadAnalytics();
    } catch (err) {
      console.error('Mark resolved error:', err);
      alert('Failed to mark as resolved');
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-4 text-slate-600">Loading analytics...</p>
        </div>
      </div>
    );
  }

  if (error || !analytics) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 flex items-center justify-center">
        <div className="bg-white rounded-lg shadow-lg p-8 max-w-md">
          <AlertTriangle className="w-12 h-12 text-red-600 mx-auto mb-4" />
          <h2 className="text-xl font-semibold text-slate-900 text-center mb-2">
            Access Denied
          </h2>
          <p className="text-slate-600 text-center">
            {error || 'You need admin or host privileges to view analytics'}
          </p>
        </div>
      </div>
    );
  }

  const { summary } = analytics;

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 py-8 px-4">
      <div className="max-w-7xl mx-auto">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-slate-900">Analytics Dashboard</h1>
          <p className="text-slate-600 mt-1">Campus Safety Monitoring & Insights</p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          <StatCard
            icon={<Activity className="w-6 h-6" />}
            label="Active Sensors"
            value={summary.activeSensors}
            color="blue"
          />
          <StatCard
            icon={<AlertTriangle className="w-6 h-6" />}
            label="Critical Events"
            value={summary.criticalEvents}
            color="red"
          />
          <StatCard
            icon={<Bell className="w-6 h-6" />}
            label="Pending Alerts"
            value={summary.pendingAlerts}
            color="yellow"
          />
          <StatCard
            icon={<TrendingUp className="w-6 h-6" />}
            label="High Risk Predictions"
            value={summary.highRiskPredictions}
            color="orange"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          <MetricCard label="Total Videos Uploaded" value={summary.totalVideos} icon={<Video />} />
          <MetricCard label="Total Malicious Incidents" value={summary.totalEvents} icon={<AlertTriangle />} />
          <MetricCard label="Hosts Viewed Problems" value={summary.hostsViewed} icon={<Eye />} />
          <MetricCard label="Solved Cases" value={summary.resolvedCases} icon={<CheckCircle2 />} />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
          <div className="bg-white rounded-xl shadow-lg p-6">
            <h3 className="text-lg font-semibold text-slate-900 mb-4 flex items-center">
              <BarChart3 className="w-5 h-5 mr-2 text-blue-600" />
              Incident Types
            </h3>
            <PieChart data={analytics.incidentsByType} />
          </div>

          <div className="bg-white rounded-xl shadow-lg p-6">
            <h3 className="text-lg font-semibold text-slate-900 mb-4">
              Solved vs Pending Issues
            </h3>
            <BarChart
              data={[
                { label: 'Resolved', value: summary.resolvedCases, color: 'bg-green-500' },
                { label: 'Pending', value: summary.pendingAlerts, color: 'bg-yellow-500' },
              ]}
            />
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-lg p-6">
          <h3 className="text-lg font-semibold text-slate-900 mb-4">Recent Events</h3>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-slate-200">
                  <th className="text-left py-3 px-4 text-sm font-medium text-slate-700">Type</th>
                  <th className="text-left py-3 px-4 text-sm font-medium text-slate-700">Video</th>
                  <th className="text-left py-3 px-4 text-sm font-medium text-slate-700">Severity</th>
                  <th className="text-left py-3 px-4 text-sm font-medium text-slate-700">Confidence</th>
                  <th className="text-left py-3 px-4 text-sm font-medium text-slate-700">Time</th>
                  {['admin', 'host'].includes(userRole) && (
                    <th className="text-left py-3 px-4 text-sm font-medium text-slate-700">Action</th>
                  )}
                </tr>
              </thead>
              <tbody>
                {analytics.recentEvents.slice(0, 10).map((event) => (
                  <tr key={event.id} className="border-b border-slate-100 hover:bg-slate-50">
                    <td className="py-3 px-4">
                      <span className="text-sm font-medium text-slate-900 capitalize">
                        {event.incident_type}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-sm text-slate-600">
                      {event.videos?.title || 'Unknown'}
                    </td>
                    <td className="py-3 px-4">
                      <SeverityBadge severity={event.severity} />
                    </td>
                    <td className="py-3 px-4 text-sm text-slate-600">
                      {(event.confidence * 100).toFixed(0)}%
                    </td>
                    <td className="py-3 px-4 text-sm text-slate-600">
                      {new Date(event.detected_at).toLocaleDateString()}
                    </td>
                    {['admin', 'host'].includes(userRole) && (
                      <td className="py-3 px-4">
                        <button
                          onClick={() => handleMarkResolved(event.id)}
                          className="text-xs bg-green-100 hover:bg-green-200 text-green-700 px-3 py-1 rounded-full font-medium transition-colors"
                        >
                          ✓ Mark Done
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}

function StatCard({ icon, label, value, color }: { icon: React.ReactNode; label: string; value: number; color: 'blue' | 'red' | 'yellow' | 'orange' }) {
  const colorClasses = {
    blue: 'bg-blue-500',
    red: 'bg-red-500',
    yellow: 'bg-yellow-500',
    orange: 'bg-orange-500',
  };

  return (
    <div className="bg-white rounded-xl shadow-lg p-6">
      <div className="flex items-center justify-between mb-3">
        <div className={`p-3 rounded-lg ${colorClasses[color]} text-white`}>{icon}</div>
      </div>
      <p className="text-3xl font-bold text-slate-900">{value}</p>
      <p className="text-sm text-slate-600 mt-1">{label}</p>
    </div>
  );
}

function MetricCard({ label, value, icon }: any) {
  return (
    <div className="bg-white rounded-xl shadow-md p-6 hover:shadow-lg transition-shadow">
      <div className="flex items-center justify-between mb-2">
        <div className="text-blue-600">{icon}</div>
      </div>
      <p className="text-2xl font-bold text-slate-900">{value}</p>
      <p className="text-sm text-slate-600 mt-1">{label}</p>
    </div>
  );
}

function PieChart({ data }: { data: Record<string, number> }) {
  const entries = Object.entries(data);
  const total = entries.reduce((sum, [, value]) => sum + value, 0);

  if (total === 0) {
    return <p className="text-slate-500 text-center py-8">No data available</p>;
  }

  const colors = ['#3b82f6', '#ef4444', '#f59e0b', '#10b981', '#8b5cf6', '#ec4899'];

  return (
    <div className="space-y-3">
      {entries.map(([key, value], index) => {
        const percentage = ((value / total) * 100).toFixed(1);
        return (
          <div key={key}>
            <div className="flex items-center justify-between mb-1">
              <span className="text-sm font-medium text-slate-700 capitalize">{key}</span>
              <span className="text-sm text-slate-600">{value} ({percentage}%)</span>
            </div>
            <div className="w-full bg-slate-200 rounded-full h-2">
              <div
                className="h-2 rounded-full"
                style={{ width: `${percentage}%`, backgroundColor: colors[index % colors.length] }}
              ></div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

function BarChart({ data }: { data: Array<{ label: string; value: number; color: string }> }) {
  const maxValue = Math.max(...data.map(d => d.value), 1);

  return (
    <div className="space-y-4">
      {data.map((item) => {
        const percentage = (item.value / maxValue) * 100;
        return (
          <div key={item.label}>
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm font-medium text-slate-700">{item.label}</span>
              <span className="text-sm text-slate-600">{item.value}</span>
            </div>
            <div className="w-full bg-slate-200 rounded-full h-8">
              <div
                className={`${item.color} h-8 rounded-full flex items-center justify-center text-white text-sm font-medium`}
                style={{ width: `${Math.max(percentage, 10)}%` }}
              >
                {item.value > 0 && item.value}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

function SeverityBadge({ severity }: { severity: string }) {
  const classes = {
    low: 'bg-blue-100 text-blue-800',
    medium: 'bg-yellow-100 text-yellow-800',
    high: 'bg-orange-100 text-orange-800',
    critical: 'bg-red-100 text-red-800',
  };

  return (
    <span className={`text-xs font-medium px-2.5 py-1 rounded-full ${classes[severity as keyof typeof classes]}`}>
      {severity.toUpperCase()}
    </span>
  );
}
