import { createClient } from 'npm:@supabase/supabase-js@2.57.4';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Client-Info, Apikey',
};

interface ComplianceAssessment {
  organizationId: string;
  requirementId: string;
  status: 'compliant' | 'non_compliant' | 'in_progress' | 'not_applicable';
  notes?: string;
  evidence?: any[];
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

    const url = new URL(req.url);
    const action = url.pathname.split('/').pop();

    switch (action) {
      case 'assess':
        return await handleAssessment(req, supabase, user.id);
      case 'scan-gaps':
        return await handleGapScan(req, supabase, user.id);
      case 'dashboard':
        return await handleDashboard(req, supabase, user.id);
      default:
        throw new Error('Invalid action');
    }
  } catch (error) {
    console.error('Error in compliance-monitor:', error);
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

async function handleAssessment(req: Request, supabase: any, userId: string) {
  const assessment: ComplianceAssessment = await req.json();

  // Verify user has access to organization
  const { data: userData } = await supabase
    .from('users')
    .select('organization_id, role')
    .eq('id', userId)
    .single();

  if (!userData || userData.organization_id !== assessment.organizationId) {
    throw new Error('Access denied');
  }

  // Update requirement status
  const { data, error } = await supabase
    .from('compliance_requirements')
    .update({
      status: assessment.status,
      notes: assessment.notes,
      evidence: assessment.evidence || [],
      last_assessed: new Date().toISOString(),
    })
    .eq('id', assessment.requirementId)
    .select()
    .single();

  if (error) throw error;

  // If non-compliant, create or update gap record
  if (assessment.status === 'non_compliant') {
    const { data: existingGap } = await supabase
      .from('compliance_gaps')
      .select('id')
      .eq('requirement_id', assessment.requirementId)
      .eq('status', 'open')
      .maybeSingle();

    if (!existingGap) {
      await supabase.from('compliance_gaps').insert({
        organization_id: assessment.organizationId,
        requirement_id: assessment.requirementId,
        gap_description: `Non-compliance identified: ${assessment.notes || 'No details provided'}`,
        severity: data.risk_level,
        status: 'open',
      });

      // Create notification
      const { data: orgUsers } = await supabase
        .from('users')
        .select('id')
        .eq('organization_id', assessment.organizationId)
        .in('role', ['admin', 'compliance_officer']);

      if (orgUsers) {
        for (const user of orgUsers) {
          await supabase.from('notifications').insert({
            user_id: user.id,
            organization_id: assessment.organizationId,
            type: 'compliance_gap',
            title: 'New Compliance Gap Identified',
            message: `A compliance gap has been identified for requirement: ${data.regulation_id}`,
            priority: data.risk_level === 'critical' ? 'urgent' : 'high',
            related_entity_type: 'compliance_requirement',
            related_entity_id: assessment.requirementId,
          });
        }
      }
    }
  }

  // Log audit entry
  await supabase.from('audit_logs').insert({
    user_id: userId,
    organization_id: assessment.organizationId,
    action: 'compliance_assessment',
    entity_type: 'compliance_requirement',
    entity_id: assessment.requirementId,
    changes: { status: assessment.status },
  });

  return new Response(
    JSON.stringify({ success: true, data }),
    {
      headers: {
        ...corsHeaders,
        'Content-Type': 'application/json',
      },
    }
  );
}

async function handleGapScan(req: Request, supabase: any, userId: string) {
  const { organizationId } = await req.json();

  // Verify user access
  const { data: userData } = await supabase
    .from('users')
    .select('organization_id')
    .eq('id', userId)
    .single();

  if (!userData || userData.organization_id !== organizationId) {
    throw new Error('Access denied');
  }

  // Get all requirements for organization
  const { data: requirements } = await supabase
    .from('compliance_requirements')
    .select('*, regulations(*)')
    .eq('organization_id', organizationId);

  const gaps = [];
  const now = new Date();

  for (const req of requirements || []) {
    // Check for overdue assessments
    if (req.due_date && new Date(req.due_date) < now && req.status !== 'compliant') {
      gaps.push({
        type: 'overdue',
        severity: req.risk_level,
        requirement: req,
      });
    }

    // Check for non-compliant requirements
    if (req.status === 'non_compliant') {
      gaps.push({
        type: 'non_compliant',
        severity: req.risk_level,
        requirement: req,
      });
    }

    // Check for requirements not assessed in 90 days
    const lastAssessed = req.last_assessed ? new Date(req.last_assessed) : null;
    if (!lastAssessed || (now.getTime() - lastAssessed.getTime()) > 90 * 24 * 60 * 60 * 1000) {
      gaps.push({
        type: 'stale_assessment',
        severity: 'medium',
        requirement: req,
      });
    }
  }

  return new Response(
    JSON.stringify({
      success: true,
      gapsFound: gaps.length,
      gaps,
    }),
    {
      headers: {
        ...corsHeaders,
        'Content-Type': 'application/json',
      },
    }
  );
}

async function handleDashboard(req: Request, supabase: any, userId: string) {
  // Get user's organization
  const { data: userData } = await supabase
    .from('users')
    .select('organization_id')
    .eq('id', userId)
    .single();

  if (!userData) {
    throw new Error('User not found');
  }

  const orgId = userData.organization_id;

  // Get compliance statistics
  const { data: requirements } = await supabase
    .from('compliance_requirements')
    .select('status, risk_level')
    .eq('organization_id', orgId);

  const stats = {
    total: requirements?.length || 0,
    compliant: requirements?.filter(r => r.status === 'compliant').length || 0,
    non_compliant: requirements?.filter(r => r.status === 'non_compliant').length || 0,
    in_progress: requirements?.filter(r => r.status === 'in_progress').length || 0,
    critical: requirements?.filter(r => r.risk_level === 'critical').length || 0,
  };

  // Get open gaps
  const { data: gaps } = await supabase
    .from('compliance_gaps')
    .select('*')
    .eq('organization_id', orgId)
    .eq('status', 'open')
    .order('severity', { ascending: false })
    .limit(10);

  // Get recent changes
  const { data: recentChanges } = await supabase
    .from('regulation_changes')
    .select('*, regulations(title)')
    .eq('reviewed', false)
    .order('detected_at', { ascending: false })
    .limit(10);

  // Get unread notifications
  const { data: notifications } = await supabase
    .from('notifications')
    .select('*')
    .eq('user_id', userId)
    .eq('read', false)
    .order('created_at', { ascending: false })
    .limit(5);

  return new Response(
    JSON.stringify({
      success: true,
      dashboard: {
        stats,
        openGaps: gaps || [],
        unreviewedChanges: recentChanges || [],
        notifications: notifications || [],
      },
    }),
    {
      headers: {
        ...corsHeaders,
        'Content-Type': 'application/json',
      },
    }
  );
}
