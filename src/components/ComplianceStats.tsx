interface ComplianceStatsProps {
  stats: {
    total: number;
    compliant: number;
    non_compliant: number;
    in_progress: number;
    critical: number;
  };
}

export function ComplianceStats({ stats }: ComplianceStatsProps) {
  const complianceRate = stats.total > 0 ? (stats.compliant / stats.total) * 100 : 0;
  const nonComplianceRate = stats.total > 0 ? (stats.non_compliant / stats.total) * 100 : 0;
  const inProgressRate = stats.total > 0 ? (stats.in_progress / stats.total) * 100 : 0;

  return (
    <div className="bg-white rounded-lg shadow-md p-6">
      <h2 className="text-lg font-semibold text-slate-900 mb-6">Compliance Overview</h2>

      <div className="space-y-6">
        <div>
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm font-medium text-slate-700">Compliant</span>
            <span className="text-sm font-semibold text-green-600">
              {stats.compliant} ({complianceRate.toFixed(1)}%)
            </span>
          </div>
          <div className="w-full bg-slate-200 rounded-full h-2">
            <div
              className="bg-green-500 h-2 rounded-full transition-all duration-500"
              style={{ width: `${complianceRate}%` }}
            ></div>
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm font-medium text-slate-700">Non-Compliant</span>
            <span className="text-sm font-semibold text-red-600">
              {stats.non_compliant} ({nonComplianceRate.toFixed(1)}%)
            </span>
          </div>
          <div className="w-full bg-slate-200 rounded-full h-2">
            <div
              className="bg-red-500 h-2 rounded-full transition-all duration-500"
              style={{ width: `${nonComplianceRate}%` }}
            ></div>
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm font-medium text-slate-700">In Progress</span>
            <span className="text-sm font-semibold text-yellow-600">
              {stats.in_progress} ({inProgressRate.toFixed(1)}%)
            </span>
          </div>
          <div className="w-full bg-slate-200 rounded-full h-2">
            <div
              className="bg-yellow-500 h-2 rounded-full transition-all duration-500"
              style={{ width: `${inProgressRate}%` }}
            ></div>
          </div>
        </div>

        {stats.critical > 0 && (
          <div className="mt-6 p-4 bg-red-50 border border-red-200 rounded-lg">
            <div className="flex items-center">
              <div className="flex-shrink-0">
                <svg
                  className="h-5 w-5 text-red-600"
                  viewBox="0 0 20 20"
                  fill="currentColor"
                >
                  <path
                    fillRule="evenodd"
                    d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z"
                    clipRule="evenodd"
                  />
                </svg>
              </div>
              <div className="ml-3">
                <h3 className="text-sm font-medium text-red-800">
                  {stats.critical} Critical Risk {stats.critical === 1 ? 'Item' : 'Items'}
                </h3>
                <p className="mt-1 text-xs text-red-700">
                  Immediate attention required for critical compliance items
                </p>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
