import { createClient } from 'npm:@supabase/supabase-js@2.57.4';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Client-Info, Apikey',
};

interface ParseRequest {
  documentText: string;
  frameworkId: string;
  frameworkName: string;
}

interface ParsedRegulation {
  title: string;
  referenceNumber: string;
  content: string;
  interpretation: string;
  obligationType: 'mandatory' | 'recommended' | 'optional';
  category: string;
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

    const { documentText, frameworkId, frameworkName }: ParseRequest = await req.json();

    if (!documentText || !frameworkId) {
      throw new Error('Missing required fields: documentText, frameworkId');
    }

    // Parse the document into structured regulations
    const regulations = parseRegulatoryDocument(documentText, frameworkName);

    // Store parsed regulations in database
    const insertedRegulations = [];
    for (const regulation of regulations) {
      const { data, error } = await supabase
        .from('regulations')
        .insert({
          framework_id: frameworkId,
          title: regulation.title,
          reference_number: regulation.referenceNumber,
          content: regulation.content,
          interpretation: regulation.interpretation,
          obligation_type: regulation.obligationType,
          category: regulation.category,
          effective_date: new Date().toISOString().split('T')[0],
        })
        .select()
        .single();

      if (error) {
        console.error('Error inserting regulation:', error);
        continue;
      }

      insertedRegulations.push(data);
    }

    // Update framework last_updated timestamp
    await supabase
      .from('regulatory_frameworks')
      .update({ last_updated: new Date().toISOString() })
      .eq('id', frameworkId);

    return new Response(
      JSON.stringify({
        success: true,
        regulationsCount: insertedRegulations.length,
        regulations: insertedRegulations,
      }),
      {
        headers: {
          ...corsHeaders,
          'Content-Type': 'application/json',
        },
      }
    );
  } catch (error) {
    console.error('Error in regulatory-parser:', error);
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

function parseRegulatoryDocument(
  documentText: string,
  frameworkName: string
): ParsedRegulation[] {
  const regulations: ParsedRegulation[] = [];

  // Split document into sections based on common patterns
  const sections = documentText.split(/\n(?=Article|Section|Chapter|\d+\.)/i);

  for (const section of sections) {
    if (section.trim().length < 50) continue;

    const lines = section.trim().split('\n');
    const firstLine = lines[0];

    // Extract reference number and title
    const refMatch = firstLine.match(/(Article|Section|Chapter)?\s*(\d+[\w\.]*)/i);
    const referenceNumber = refMatch ? refMatch[0] : 'N/A';

    const title = firstLine.replace(referenceNumber, '').trim() || `${frameworkName} ${referenceNumber}`;

    const content = section.trim();

    // Generate interpretation
    const interpretation = generateInterpretation(content, frameworkName);

    // Determine obligation type
    const obligationType = determineObligationType(content);

    // Categorize regulation
    const category = categorizeRegulation(content);

    regulations.push({
      title,
      referenceNumber,
      content,
      interpretation,
      obligationType,
      category,
    });
  }

  return regulations;
}

function generateInterpretation(content: string, frameworkName: string): string {
  const lowerContent = content.toLowerCase();

  let interpretation = `This ${frameworkName} requirement `;

  if (lowerContent.includes('must') || lowerContent.includes('shall') || lowerContent.includes('required')) {
    interpretation += 'mandates that organizations ';
  } else if (lowerContent.includes('should') || lowerContent.includes('recommended')) {
    interpretation += 'recommends that organizations ';
  } else {
    interpretation += 'suggests that organizations ';
  }

  if (lowerContent.includes('data') || lowerContent.includes('personal information')) {
    interpretation += 'implement proper data protection and privacy controls. ';
  }
  if (lowerContent.includes('security') || lowerContent.includes('protect')) {
    interpretation += 'establish security measures and safeguards. ';
  }
  if (lowerContent.includes('report') || lowerContent.includes('notify') || lowerContent.includes('disclosure')) {
    interpretation += 'maintain reporting and disclosure procedures. ';
  }
  if (lowerContent.includes('record') || lowerContent.includes('document')) {
    interpretation += 'maintain appropriate records and documentation. ';
  }
  if (lowerContent.includes('training') || lowerContent.includes('awareness')) {
    interpretation += 'provide training and awareness programs. ';
  }

  interpretation += 'Compliance should be verified through regular assessments and documented evidence.';

  return interpretation;
}

function determineObligationType(content: string): 'mandatory' | 'recommended' | 'optional' {
  const lowerContent = content.toLowerCase();

  if (
    lowerContent.includes('must') ||
    lowerContent.includes('shall') ||
    lowerContent.includes('required') ||
    lowerContent.includes('mandatory')
  ) {
    return 'mandatory';
  }

  if (lowerContent.includes('should') || lowerContent.includes('recommended')) {
    return 'recommended';
  }

  return 'optional';
}

function categorizeRegulation(content: string): string {
  const lowerContent = content.toLowerCase();

  if (
    lowerContent.includes('data') ||
    lowerContent.includes('privacy') ||
    lowerContent.includes('personal information')
  ) {
    return 'data_privacy';
  }

  if (lowerContent.includes('financial') || lowerContent.includes('accounting') || lowerContent.includes('audit')) {
    return 'financial';
  }

  if (lowerContent.includes('security') || lowerContent.includes('cybersecurity')) {
    return 'security';
  }

  if (lowerContent.includes('operational') || lowerContent.includes('process')) {
    return 'operational';
  }

  if (lowerContent.includes('governance') || lowerContent.includes('policy')) {
    return 'governance';
  }

  if (lowerContent.includes('risk')) {
    return 'risk_management';
  }

  return 'general';
}
