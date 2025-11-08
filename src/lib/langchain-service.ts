import { connectToMongoDB } from './mongodb';

// Mock analysis function for now
function simulateAnalysis(title: string, description: string) {
    // Simple keyword-based analysis
    const keywords = {
        suspicious: ['suspicious', 'strange', 'unusual', 'odd'],
        security: ['security', 'safety', 'risk', 'danger'],
        emergency: ['emergency', 'urgent', 'critical', 'immediate']
    };

    const text = (title + ' ' + description).toLowerCase();
    
    const hasSuspicious = keywords.suspicious.some(word => text.includes(word));
    const hasSecurity = keywords.security.some(word => text.includes(word));
    const hasEmergency = keywords.emergency.some(word => text.includes(word));

    let riskLevel: 'low' | 'medium' | 'high' | 'critical' = 'low';
    
    if (hasEmergency) riskLevel = 'critical';
    else if (hasSecurity) riskLevel = 'high';
    else if (hasSuspicious) riskLevel = 'medium';

    return {
        concerns: [
            'Automated analysis based on keywords',
            ...(hasSuspicious ? ['Suspicious activity detected'] : []),
            ...(hasSecurity ? ['Security concern identified'] : []),
            ...(hasEmergency ? ['Emergency situation detected'] : [])
        ],
        riskLevel,
        recommendations: [
            'Review video footage',
            'Update security protocols if needed',
            'Document any findings'
        ],
        confidence: 0.7 // Simulated confidence score
    };
}

export interface AnalysisResult {
    concerns: string[];
    riskLevel: 'low' | 'medium' | 'high' | 'critical';
    recommendations: string[];
    confidence: number;
}

export async function analyzeVideo(videoUrl: string): Promise<AnalysisResult> {
    try {
        // Get video data from mock MongoDB
        const { collection } = await connectToMongoDB();
        const videoData = await collection.findOne({ videoUrl });

        if (!videoData || !('title' in videoData)) {
            throw new Error('Video not found');
        }

        // Use simulated analysis with mock data
        const analysis = simulateAnalysis(
            videoData.title,
            videoData.description || 'No description provided'
        );

        // Update mock MongoDB with analysis results
        await collection.updateOne(
            { videoUrl },
            { 
                $set: {
                    status: 'analyzed',
                    analyzedAt: new Date(),
                    analysisResults: analysis
                }
            }
        );

        return analysis;
    } catch (error) {
        console.error('Video analysis error:', error);
        throw error;
    }
}

