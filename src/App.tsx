import { useState, useEffect } from 'react';
import { VideoUpload } from './components/VideoUpload';
import { AnalyticsDashboard } from './components/AnalyticsDashboard';
import { icons } from 'lucide-react';

const { Video, BarChart3 } = icons;

function App() {
  console.log('App component rendering');
  // Default session so app opens without login/signup (not used directly here)
  const [loading] = useState(false);
  const [currentView, setCurrentView] = useState<'upload' | 'analytics'>('upload');

  // Add debug logging
  useEffect(() => {
    console.log('App mounted');
    return () => console.log('App unmounted');
  }, []);

  // No account management in this simplified app

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-4 text-slate-600">Loading...</p>
        </div>
      </div>
    );
  }

  // Always render app — login/signup removed

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100">
      <nav className="bg-white shadow-md border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center">
              <div className="flex-shrink-0">
                <h1 className="text-xl font-bold text-slate-900">Campus Safety System</h1>
              </div>
              <div className="ml-10 flex items-baseline space-x-4">
                <button
                  onClick={() => setCurrentView('upload')}
                  className={`px-3 py-2 rounded-md text-sm font-medium flex items-center ${
                    currentView === 'upload'
                      ? 'bg-blue-100 text-blue-700'
                      : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <Video className="w-4 h-4 mr-2" />
                  Upload Video
                </button>
                <button
                  onClick={() => setCurrentView('analytics')}
                  className={`px-3 py-2 rounded-md text-sm font-medium flex items-center ${
                    currentView === 'analytics'
                      ? 'bg-blue-100 text-blue-700'
                      : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <BarChart3 className="w-4 h-4 mr-2" />
                  Analytics
                </button>
              </div>
            </div>
          </div>
        </div>
      </nav>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {currentView === 'upload' ? <VideoUpload /> : <AnalyticsDashboard />}
      </div>
    </div>
  );
}

export default App;
