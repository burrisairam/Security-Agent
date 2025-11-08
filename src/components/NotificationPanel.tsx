import { Bell, AlertCircle, FileText, Clock } from 'lucide-react';

interface Notification {
  id: string;
  type: 'regulation_change' | 'compliance_gap' | 'report_due' | 'deadline';
  title: string;
  message: string;
  priority: 'urgent' | 'high' | 'normal' | 'low';
  read: boolean;
  created_at: string;
}

interface NotificationPanelProps {
  notifications: Notification[];
}

export function NotificationPanel({ notifications }: NotificationPanelProps) {
  const getIcon = (type: Notification['type']) => {
    switch (type) {
      case 'regulation_change':
        return <FileText className="w-4 h-4" />;
      case 'compliance_gap':
        return <AlertCircle className="w-4 h-4" />;
      case 'report_due':
        return <FileText className="w-4 h-4" />;
      case 'deadline':
        return <Clock className="w-4 h-4" />;
      default:
        return <Bell className="w-4 h-4" />;
    }
  };

  const getPriorityColor = (priority: Notification['priority']) => {
    switch (priority) {
      case 'urgent':
        return 'text-red-600 bg-red-50';
      case 'high':
        return 'text-orange-600 bg-orange-50';
      case 'normal':
        return 'text-blue-600 bg-blue-50';
      case 'low':
        return 'text-slate-600 bg-slate-50';
    }
  };

  return (
    <div className="bg-white rounded-lg shadow-md p-6">
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-lg font-semibold text-slate-900">Notifications</h2>
        <Bell className="w-5 h-5 text-slate-400" />
      </div>

      {notifications.length === 0 ? (
        <div className="text-center py-8">
          <div className="mx-auto w-16 h-16 bg-slate-100 rounded-full flex items-center justify-center mb-3">
            <Bell className="w-8 h-8 text-slate-400" />
          </div>
          <p className="text-slate-600 font-medium">No new notifications</p>
          <p className="text-sm text-slate-500 mt-1">You're all caught up!</p>
        </div>
      ) : (
        <div className="space-y-3 max-h-96 overflow-y-auto">
          {notifications.map((notification) => (
            <div
              key={notification.id}
              className={`border border-slate-200 rounded-lg p-3 ${
                !notification.read ? 'bg-blue-50' : ''
              }`}
            >
              <div className="flex items-start gap-3">
                <div className={`p-2 rounded ${getPriorityColor(notification.priority)}`}>
                  {getIcon(notification.type)}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-slate-900 mb-1">
                    {notification.title}
                  </p>
                  <p className="text-xs text-slate-600 mb-2">{notification.message}</p>
                  <p className="text-xs text-slate-400">
                    {new Date(notification.created_at).toLocaleDateString()}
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
