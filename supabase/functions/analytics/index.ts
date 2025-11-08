import { createClient } from 'npm:@supabase/supabase-js@2.57.4';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Client-Info, Apikey',
};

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

    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      throw new Error('Missing authorization header');
    }

    const { data: { user }, error: authError } = await supabase.auth.getUser(
      authHeader.replace('Bearer ', '')
    );

    if (authError || !user) {
      throw new Error('Unauthorized');
    }

    // Check if user is admin or host
    const { data: userData } = await supabase
      .from('users')
      .select('role')
      .eq('id', user.id)
      .single();

    if (!userData || !['admin', 'host'].includes(userData.role)) {
      throw new Error('Access denied. Admin or host role required.');
    }

    const url = new URL(req.url);
    const action = url.searchParams.get('action') || 'dashboard';

    if (action === 'mark-resolved') {
      return await handleMarkResolved(req, supabase, user.id);
    }

    // Get dashboard analytics
    const analytics = await getDashboardAnalytics(supabase);

    return new Response(
      JSON.stringify({
        success: true,
        analytics,
      }),
      {
        headers: {
          ...corsHeaders,
          'Content-Type': 'application/json',
        },
      }
    );
  } catch (error) {
    console.error('Error in analytics:', error);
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

async function getDashboardAnalytics(supabase: any) {
  // Get total videos
  const { count: totalVideos } = await supabase
    .from('videos')
    .select('*', { count: 'exact', head: true });

  // Get total events
  const { count: totalEvents } = await supabase
    .from('events')
    .select('*', { count: 'exact', head: true });

  // Get critical events
  const { count: criticalEvents } = await supabase
    .from('events')
    .select('*', { count: 'exact', head: true })
    .eq('severity', 'critical');

  // Get pending events (events without resolved response)
  const { data: allEvents } = await supabase
    .from('events')
    .select('id');

  const { data: resolvedEvents } = await supabase
    .from('responses')
    .select('event_id')
    .eq('resolved', true);

  const resolvedEventIds = new Set(resolvedEvents?.map((r: any) => r.event_id) || []);
  const pendingEvents = allEvents?.filter((e: any) => !resolvedEventIds.has(e.id)).length || 0;

  // Get resolved count
  const { count: resolvedCount } = await supabase
    .from('responses')
    .select('*', { count: 'exact', head: true })
    .eq('resolved', true);

  // Get hosts who viewed problems
  const { data: responses } = await supabase
    .from('responses')
    .select('responded_by')
    .not('responded_by', 'is', null);

  const uniqueHosts = new Set(responses?.map((r: any) => r.responded_by) || []).size;

  // Get incident breakdown by type
  const { data: incidentsByType } = await supabase
    .from('events')
    .select('incident_type');

  const incidentTypeCount: Record<string, number> = {};
  incidentsByType?.forEach((event: any) => {
    incidentTypeCount[event.incident_type] = (incidentTypeCount[event.incident_type] || 0) + 1;
  });

  // Get recent events
  const { data: recentEvents } = await supabase
    .from('events')
    .select(`
      *,
      videos (
        title,
        uploaded_by,
        users (
          full_name
        )
      )
    `)
    .order('detected_at', { ascending: false })
    .limit(10);

  // Get performance trends (last 7 days)
  const { data: dailyStats } = await supabase
    .from('analytics_summary')
    .select('*')
    .order('date', { ascending: false })
    .limit(7);

  // Get severity breakdown
  const { data: eventsBySeverity } = await supabase
    .from('events')
    .select('severity');

  const severityCount: Record<string, number> = {};
  eventsBySeverity?.forEach((event: any) => {
    severityCount[event.severity] = (severityCount[event.severity] || 0) + 1;
  });

  return {
    summary: {
      totalVideos: totalVideos || 0,
      totalEvents: totalEvents || 0,
      criticalEvents: criticalEvents || 0,
      pendingAlerts: pendingEvents,
      activeSensors: totalVideos || 0,
      highRiskPredictions: criticalEvents || 0,
      resolvedCases: resolvedCount || 0,
      hostsViewed: uniqueHosts,
    },
    incidentsByType: incidentTypeCount,
    severityBreakdown: severityCount,
    recentEvents: recentEvents || [],
    performanceTrends: dailyStats?.reverse() || [],
  };
}

async function handleMarkResolved(req: Request, supabase: any, userId: string) {
  const { eventId, notes } = await req.json();

  if (!eventId) {
    throw new Error('Missing eventId');
  }

  // Insert or update response
  const { data, error } = await supabase
    .from('responses')
    .insert({
      event_id: eventId,
      responded_by: userId,
      action_taken: 'resolved',
      notes: notes || 'Marked as resolved',
      resolved: true,
    })
    .select()
    .single();

  if (error) throw error;

  // Update analytics
  await supabase.rpc('update_analytics_summary');

  return new Response(
    JSON.stringify({
      success: true,
      response: data,
    }),
    {
      headers: {
        ...corsHeaders,
        'Content-Type': 'application/json',
      },
    }
  );
}
