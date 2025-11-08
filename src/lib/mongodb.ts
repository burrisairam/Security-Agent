import { AnalysisResult } from './langchain-service';

export interface VideoDocument {
  _id?: string;
  videoUrl: string;
  uploadedAt: Date;
  analyzedAt?: Date;
  status: 'uploaded' | 'analyzing' | 'analyzed';
  title: string;
  description?: string;
  analysisResults?: AnalysisResult;
}

// Mock MongoDB interface for browser environment
class MockCollection {
  private documents: VideoDocument[] = [];

  async insertOne(doc: Omit<VideoDocument, '_id'>) {
    const newDoc = { ...doc, _id: Math.random().toString(36).substr(2, 9) };
    this.documents.push(newDoc as VideoDocument);
    return { acknowledged: true };
  }

  async findOne(query: Partial<VideoDocument>) {
    return this.documents.find(doc => 
      Object.entries(query).every(([key, value]) => doc[key as keyof VideoDocument] === value)
    ) || null;
  }

  find() {
    return {
      sort: () => ({
        limit: (n: number) => ({
          toArray: async () => [...this.documents]
            .sort((a, b) => b.uploadedAt.getTime() - a.uploadedAt.getTime())
            .slice(0, n)
        })
      })
    };
  }

  async updateOne(query: Partial<VideoDocument>, update: { $set: Partial<VideoDocument> }) {
    const index = this.documents.findIndex(doc => 
      Object.entries(query).every(([key, value]) => doc[key as keyof VideoDocument] === value)
    );
    if (index !== -1) {
      this.documents[index] = {
        ...this.documents[index],
        ...update.$set
      };
    }
    return { acknowledged: true };
  }
}

const mockCollection = new MockCollection();

export async function connectToMongoDB() {
  console.log('Using mock MongoDB for browser environment');
  return {
    db: {} as any,
    collection: mockCollection
  };
}

export async function insertVideo(videoData: Omit<VideoDocument, 'uploadedAt' | 'status' | '_id'>) {
  const { collection } = await connectToMongoDB();
  
  const document: Omit<VideoDocument, '_id'> = {
    ...videoData,
    uploadedAt: new Date(),
    status: 'uploaded'
  };

  const result = await collection.insertOne(document);
  return result;
}

export async function updateVideoStatus(videoUrl: string, status: VideoDocument['status']) {
  const { collection } = await connectToMongoDB();
  
  const update: Partial<VideoDocument> = {
    status,
    ...(status === 'analyzed' ? { analyzedAt: new Date() } : {})
  };

  const result = await collection.updateOne(
    { videoUrl },
    { $set: update }
  );
  
  return result;
}

export async function getRecentVideos(limit = 10) {
  const { collection } = await connectToMongoDB();
  
  const videos = await collection
    .find()
    .sort()
    .limit(limit)
    .toArray();
    
  return videos;
}