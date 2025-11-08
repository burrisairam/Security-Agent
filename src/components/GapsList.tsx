import { AlertTriangle } from 'lucide-react';

interface Gap {
  id: string;
  gap_description: string;
  severity: 'critical' | 'high' | 'medium' | 'low';
  status: string;
  identified_at: string;
  target_resolution_date: string | null;
}

interface GapsListProps {
  gaps: Gap[];
}

export function GapsList({ gaps }: GapsListProps) {
  const severityColors = {
    critical: 'bg-red-100 text-red-800 border-red-300',
    high: 'bg-orange-100 text-orange-800 border-orange-300',
    medium: 'bg-yellow-100 text-yellow-800 border-yellow-300',
    low: 'bg-blue-100 text-blue-800 border-blue-300',
  };

  return (
    <div className="bg-white rounded-lg shadow-md p-6">
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-lg font-semibold text-slate-900">Open Compliance Gaps</h2>
        <span className="bg-red-100 text-red-800 text-xs font-medium px-2.5 py-0.5 rounded-full">
          {gaps.length}
        </span>
      </div>

      {gaps.length === 0 ? (
        <div className="text-center py-8">
          <div className="mx-auto w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mb-3">
            <svg
              className="w-8 h-8 text-green-600"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M5 13l4 4L19 7"
              />
            </svg>
          </div>
          <p className="text-slate-600 font-medium">No open compliance gaps</p>
          <p className="text-sm text-slate-500 mt-1">Great job maintaining compliance!</p>
        </div>
      ) : (
        <div className="space-y-3 max-h-96 overflow-y-auto">
          {gaps.map((gap) => (
            <div
              key={gap.id}
              className="border border-slate-200 rounded-lg p-4 hover:shadow-md transition-shadow"
            >
              <div className="flex items-start justify-between mb-2">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-red-600 flex-shrink-0 mt-0.5" />
                  <span
                    className={`text-xs font-medium px-2 py-1 rounded border ${
                      severityColors[gap.severity]
                    }`}
                  >
                    {gap.severity.toUpperCase()}
                  </span>
                </div>
              </div>
              <p className="text-sm text-slate-700 mb-2">{gap.gap_description}</p>
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span>
                  Identified: {new Date(gap.identified_at).toLocaleDateString()}
                </span>
                {gap.target_resolution_date && (
                  <span>
                    Target: {new Date(gap.target_resolution_date).toLocaleDateString()}
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
