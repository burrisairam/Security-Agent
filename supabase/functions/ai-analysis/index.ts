import { createClient } from 'npm:@supabase/supabase-js@2.57.4';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Client-Info, Apikey',
};

interface AIAnalysisRequest {
  videoId: string;
  filePath: string;
}

interface DetectedEvent {
  incidentType: string;
  confidence: number;
  timestampInVideo: number;
  boundingBox: { x: number; y: number; width: number; height: number };
  severity: string;
  description: string;
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, {
      status: 200,
      headers: corsHeaders,
    });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    const { videoId, filePath }: AIAnalysisRequest = await req.json();

    if (!videoId || !filePath) {
      throw new Error('Missing required fields: videoId, filePath');
    }

    // Update video status to processing
    await supabase
      .from('videos')
      .update({ status: 'processing' })
      .eq('id', videoId);

    // Simulate AI analysis (in production, this would call YOLOv8/OpenCV)
    const detectedEvents = await performAIAnalysis(filePath);

    // Insert detected events into database
    const eventsToInsert = detectedEvents.map(event => ({
      video_id: videoId,
      incident_type: event.incidentType,
      confidence: event.confidence,
      timestamp_in_video: event.timestampInVideo,
      bounding_box: event.boundingBox,
      severity: event.severity,
      description: event.description,
    }));

    if (eventsToInsert.length > 0) {
      const { error: insertError } = await supabase
        .from('events')
        .insert(eventsToInsert);

      if (insertError) {
        console.error('Error inserting events:', insertError);
      }
    }

    // Update video status to completed
    await supabase
      .from('videos')
      .update({
        status: 'completed',
        processed_at: new Date().toISOString(),
      })
      .eq('id', videoId);

    // Update analytics summary
    await supabase.rpc('update_analytics_summary');

    return new Response(
      JSON.stringify({
        success: true,
        videoId,
        eventsDetected: detectedEvents.length,
        events: detectedEvents,
      }),
      {
        headers: {
          ...corsHeaders,
          'Content-Type': 'application/json',
        },
      }
    );
  } catch (error) {
    console.error('Error in ai-analysis:', error);

    // Try to mark video as failed
    try {
      const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
      const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
      const supabase = createClient(supabaseUrl, supabaseKey);
      const { videoId } = await req.json();
      if (videoId) {
        await supabase
          .from('videos')
          .update({ status: 'failed' })
          .eq('id', videoId);
      }
    } catch (e) {
      console.error('Failed to update video status:', e);
    }

    return new Response(
      JSON.stringify({
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
      }),
      {
        status: 400,
        headers: {
          ...corsHeaders,
          'Content-Type': 'application/json',
        },
      }
    );
  }
});

// Simulated AI analysis function
// In production, this would integrate with YOLOv8, OpenCV, or similar
async function performAIAnalysis(filePath: string): Promise<DetectedEvent[]> {
  // Simulate processing time
  await new Promise(resolve => setTimeout(resolve, 2000));

  const incidents = [
    { type: 'drinking', severity: 'medium', desc: 'Person drinking alcohol detected' },
    { type: 'smoking', severity: 'low', desc: 'Smoking activity detected' },
    { type: 'fighting', severity: 'critical', desc: 'Physical altercation detected' },
    { type: 'vandalism', severity: 'high', desc: 'Property damage activity detected' },
    { type: 'theft', severity: 'high', desc: 'Suspicious theft behavior detected' },
    { type: 'suspicious', severity: 'medium', desc: 'Suspicious behavior pattern detected' },
  ];

  // Randomly generate 0-3 incidents
  const numIncidents = Math.floor(Math.random() * 4);
  const detectedEvents: DetectedEvent[] = [];

  for (let i = 0; i < numIncidents; i++) {
    const incident = incidents[Math.floor(Math.random() * incidents.length)];
    detectedEvents.push({
      incidentType: incident.type,
      confidence: 0.7 + Math.random() * 0.3, // 0.7 to 1.0
      timestampInVideo: Math.floor(Math.random() * 300), // 0-300 seconds
      boundingBox: {
        x: Math.floor(Math.random() * 800),
        y: Math.floor(Math.random() * 600),
        width: 100 + Math.floor(Math.random() * 200),
        height: 100 + Math.floor(Math.random() * 200),
      },
      severity: incident.severity,
      description: incident.desc,
    });
  }

  return detectedEvents;
}
