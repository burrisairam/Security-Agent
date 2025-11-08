import { useState } from 'react';
import { Upload, Film, CheckCircle, AlertCircle, Loader } from 'lucide-react';
import { insertVideo } from '../lib/mongodb';
import { analyzeVideo } from '../lib/langchain-service';

export function VideoUpload() {
  const [uploading, setUploading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    file: null as File | null,
  });

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!formData.file) {
      setError('Please select a video file');
      return;
    }

    setUploading(true);
    setError(null);
    setSuccess(false);

    try {
      // Skip authentication check since we're running without auth
      // Create object URL for the uploaded file
      const videoUrl = URL.createObjectURL(formData.file);
      
      // Store video information in MongoDB
      const result = await insertVideo({
        videoUrl,
        title: formData.title,
        description: formData.description || undefined
      });

      if (!result.acknowledged) {
        throw new Error('Failed to save video information');
      }

      // Start LangChain analysis
      try {
        await analyzeVideo(videoUrl);
      } catch (analysisError) {
        console.error('Analysis error:', analysisError);
        // Continue even if analysis fails - don't block the upload
      }

      setSuccess(true);
      setFormData({ title: '', description: '', file: null });

      const fileInput = document.getElementById('video-file') as HTMLInputElement;
      if (fileInput) fileInput.value = '';

      setTimeout(() => setSuccess(false), 5000);
    } catch (err) {
      console.error('Upload error:', err);
      setError(err instanceof Error ? err.message : 'Upload failed');
    } finally {
      setUploading(false);
    }
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 100 * 1024 * 1024) {
        setError('File size must be less than 100MB');
        return;
      }
      setFormData({ ...formData, file });
      setError(null);
    }
  }

  return (
    <div className="bg-white rounded-xl shadow-lg p-8">
      <div className="flex items-center mb-6">
        <div className="p-3 bg-blue-100 rounded-lg mr-4">
          <Film className="w-6 h-6 text-blue-600" />
        </div>
        <div>
          <h2 className="text-2xl font-bold text-slate-900">Upload Video</h2>
          <p className="text-slate-600">Submit campus security footage for AI analysis</p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-2">
            Video Title
          </label>
          <input
            type="text"
            required
            value={formData.title}
            onChange={(e) =>
              setFormData({ ...formData, title: e.target.value })
            }
            className="w-full px-4 py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            placeholder="e.g., Main Entrance - Evening Shift"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700 mb-2">
            Description (Optional)
          </label>
          <textarea
            value={formData.description}
            onChange={(e) =>
              setFormData({ ...formData, description: e.target.value })
            }
            rows={3}
            className="w-full px-4 py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-none"
            placeholder="Add any relevant details about the video..."
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700 mb-2">
            Video File
          </label>
          <div className="border-2 border-dashed border-slate-300 rounded-lg p-8 text-center hover:border-blue-500 transition-colors">
            <input
              type="file"
              id="video-file"
              accept="video/*"
              onChange={handleFileChange}
              className="hidden"
              required
            />
            <label htmlFor="video-file" className="cursor-pointer">
              <Upload className="w-12 h-12 mx-auto mb-4 text-slate-400" />
              <p className="text-sm font-medium text-slate-700 mb-1">
                {formData.file ? formData.file.name : 'Click to upload video'}
              </p>
              <p className="text-xs text-slate-500">
                MP4, AVI, MOV up to 100MB
              </p>
            </label>
          </div>
        </div>

        {error && (
          <div className="flex items-start p-4 bg-red-50 border border-red-200 rounded-lg">
            <AlertCircle className="w-5 h-5 text-red-600 mr-3 flex-shrink-0 mt-0.5" />
            <p className="text-sm text-red-700">{error}</p>
          </div>
        )}

        {success && (
          <div className="flex items-start p-4 bg-green-50 border border-green-200 rounded-lg">
            <CheckCircle className="w-5 h-5 text-green-600 mr-3 flex-shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-medium text-green-900">Upload Successful!</p>
              <p className="text-xs text-green-700 mt-1">
                Video is being analyzed by AI. Check the analytics dashboard for results.
              </p>
            </div>
          </div>
        )}

        <button
          type="submit"
          disabled={uploading || !formData.file}
          className="w-full bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 text-white font-semibold py-3 px-6 rounded-lg transition-all flex items-center justify-center shadow-md hover:shadow-lg"
        >
          {uploading ? (
            <>
              <Loader className="w-5 h-5 mr-2 animate-spin" />
              Uploading & Processing...
            </>
          ) : (
            <>
              <Upload className="w-5 h-5 mr-2" />
              Upload Video
            </>
          )}
        </button>
      </form>

      <div className="mt-6 p-4 bg-blue-50 rounded-lg">
        <h3 className="text-sm font-semibold text-blue-900 mb-2">
          AI Analysis Information
        </h3>
        <ul className="text-xs text-blue-700 space-y-1">
          <li>• Videos are automatically analyzed for suspicious activities</li>
          <li>• Detection includes: drinking, smoking, fighting, vandalism, theft</li>
          <li>• Processing typically takes 2-5 minutes</li>
          <li>• Results appear in the Analytics Dashboard</li>
        </ul>
      </div>
    </div>
  );
}
