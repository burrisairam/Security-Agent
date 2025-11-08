import { createClient } from 'npm:@supabase/supabase-js@2.57.4';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Client-Info, Apikey',
};

interface ReportRequest {
  organizationId: string;
  title: string;
  reportType: 'annual' | 'quarterly' | 'monthly' | 'ad_hoc' | 'audit';
  periodStart: string;
  periodEnd: string;
  format: 'pdf' | 'excel' | 'csv';
  includeGaps?: boolean;
  includeChanges?: boolean;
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

    const reportRequest: ReportRequest = await req.json();

    const { data: userData } = await supabase
      .from('users')
      .select('organization_id, role')
      .eq('id', user.id)
      .single();

    if (!userData || userData.organization_id !== reportRequest.organizationId) {
      throw new Error('Access denied');
    }

    if (!['admin', 'compliance_officer'].includes(userData.role)) {
      throw new Error('Insufficient permissions');
    }

    const reportContent = await generateReportContent(supabase, reportRequest);

    const { data: report, error: reportError } = await supabase
      .from('compliance_reports')
      .insert({
        organization_id: reportRequest.organizationId,
        title: reportRequest.title,
        report_type: reportRequest.reportType,
        period_start: reportRequest.periodStart,
        period_end: reportRequest.periodEnd,
        format: reportRequest.format,
        status: 'completed',
        generated_by: user.id,
        content: reportContent,
      })
      .select()
      .single();

    if (reportError) throw reportError;

    const formattedReport = formatReport(reportContent, reportRequest.format);

    await supabase.from('audit_logs').insert({
      user_id: user.id,
      organization_id: reportRequest.organizationId,
      action: 'generate_report',
      entity_type: 'compliance_report',
      entity_id: report.id,
      changes: { report_type: reportRequest.reportType },
    });

    return new Response(
      JSON.stringify({
        success: true,
        report: {
          id: report.id,
          content: reportContent,
          formatted: formattedReport,
        },
      }),
      {
        headers: {
          ...corsHeaders,
          'Content-Type': 'application/json',
        },
      }
    );
  } catch (error) {
    console.error('Error in report-generator:', error);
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

async function generateReportContent(supabase: any, request: ReportRequest) {
  const { organizationId, periodStart, periodEnd, includeGaps, includeChanges } = request;

  const { data: org } = await supabase.from('organizations').select('name, industry').eq('id', organizationId).single();
  const { data: requirements } = await supabase.from('compliance_requirements').select(`*, regulations (title, reference_number, framework_id, regulatory_frameworks (name))`).eq('organization_id', organizationId);

  const total = requirements?.length || 0;
  const compliant = requirements?.filter(r => r.status === 'compliant').length || 0;
  const nonCompliant = requirements?.filter(r => r.status === 'non_compliant').length || 0;
  const complianceRate = total > 0 ? ((compliant / total) * 100).toFixed(1) : '0.0';

  const content: any = {
    metadata: { organization: org?.name || 'Unknown', industry: org?.industry || 'N/A', reportType: request.reportType, periodStart, periodEnd, generatedAt: new Date().toISOString() },
    summary: { total, compliant, nonCompliant, complianceRate: `${complianceRate}%` },
    requirements: requirements?.map(req => ({ framework: req.regulations?.regulatory_frameworks?.name, regulation: req.regulations?.title, status: req.status, riskLevel: req.risk_level })),
  };

  if (includeGaps) {
    const { data: gaps } = await supabase.from('compliance_gaps').select('*').eq('organization_id', organizationId);
    content.gaps = gaps;
  }

  return content;
}

function formatReport(content: any, format: string): string {
  if (format === 'csv') {
    let csv = 'Framework,Regulation,Status,Risk Level\n';
    content.requirements?.forEach((req: any) => {
      csv += `"${req.framework}","${req.regulation}",${req.status},${req.riskLevel}\n`;
    });
    return csv;
  }
  return JSON.stringify(content);
}
