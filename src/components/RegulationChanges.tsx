import { FileText, AlertCircle } from 'lucide-react';

interface RegulationChange {
  id: string;
  change_type: 'amendment' | 'new' | 'deprecated' | 'clarification';
  change_summary: string | null;
  detected_at: string;
  reviewed: boolean;
  regulations?: {
    title: string;
  };
}

interface RegulationChangesProps {
  changes: RegulationChange[];
}

export function RegulationChanges({ changes }: RegulationChangesProps) {
  const changeTypeColors = {
    amendment: 'bg-blue-100 text-blue-800',
    new: 'bg-green-100 text-green-800',
    deprecated: 'bg-red-100 text-red-800',
    clarification: 'bg-yellow-100 text-yellow-800',
  };

  return (
    <div className="bg-white rounded-lg shadow-md p-6">
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-lg font-semibold text-slate-900">Regulation Changes</h2>
        <span className="bg-blue-100 text-blue-800 text-xs font-medium px-2.5 py-0.5 rounded-full">
          {changes.length} Unreviewed
        </span>
      </div>

      {changes.length === 0 ? (
        <div className="text-center py-8">
          <div className="mx-auto w-16 h-16 bg-slate-100 rounded-full flex items-center justify-center mb-3">
            <FileText className="w-8 h-8 text-slate-400" />
          </div>
          <p className="text-slate-600 font-medium">No unreviewed changes</p>
          <p className="text-sm text-slate-500 mt-1">All regulation updates are reviewed</p>
        </div>
      ) : (
        <div className="space-y-3 max-h-96 overflow-y-auto">
          {changes.map((change) => (
            <div
              key={change.id}
              className="border border-slate-200 rounded-lg p-4 hover:shadow-md transition-shadow"
            >
              <div className="flex items-start gap-3 mb-2">
                <AlertCircle className="w-4 h-4 text-blue-600 flex-shrink-0 mt-0.5" />
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-2">
                    <span
                      className={`text-xs font-medium px-2 py-1 rounded ${
                        changeTypeColors[change.change_type]
                      }`}
                    >
                      {change.change_type.toUpperCase()}
                    </span>
                  </div>
                  <p className="text-sm font-medium text-slate-900 mb-1">
                    {change.regulations?.title || 'Regulation Update'}
                  </p>
                  {change.change_summary && (
                    <p className="text-sm text-slate-600 mb-2">{change.change_summary}</p>
                  )}
                  <p className="text-xs text-slate-500">
                    Detected: {new Date(change.detected_at).toLocaleDateString()}
                  </p>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
