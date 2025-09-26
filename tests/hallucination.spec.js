import { HallucinationDetector } from '../lib/hallucination.js';

class MockProviderManager {
  constructor() {
    this.selectedProvider = 'mock';
    this.responses = [];
  }

  async generatePrompt(prompt, options) {
    if (this.responses.length > 0) {
      return { text: this.responses.shift(), error: null };
    }
    return { text: 'Mock response', error: null };
  }

  getCapabilities() {
    return {
      availableProviders: ['mock', 'mock2']
    };
  }

  setProvider(name) {
    this.selectedProvider = name;
  }
}

describe('Hallucination Detection', () => {
  let detector;
  let mockProviderManager;

  beforeEach(() => {
    mockProviderManager = new MockProviderManager();
    detector = new HallucinationDetector(mockProviderManager);
  });

  describe('Unverifiable Claims', () => {
    it('should detect unverifiable percentage claims', () => {
      const text = 'This is exactly 99.5% accurate and definitely the best solution.';
      const claims = detector.findUnverifiableClaims(text);
      
      expect(claims.length).toBeGreaterThan(0);
      expect(claims.some(c => c.type === 'unverifiable_claim')).toBe(true);
    });

    it('should detect absolutes without context', () => {
      const text = 'This always works and never fails.';
      const claims = detector.findUnverifiableClaims(text);
      
      expect(claims.length).toBeGreaterThan(0);
    });

    it('should detect superlatives', () => {
      const text = 'This is the best approach and the most efficient method.';
      const claims = detector.findUnverifiableClaims(text);
      
      expect(claims.length).toBeGreaterThan(0);
    });

    it('should detect appeals to authority without sources', () => {
      const text = 'According to recent studies, experts agree this is effective.';
      const claims = detector.findUnverifiableClaims(text);
      
      expect(claims.length).toBeGreaterThan(0);
    });

    it('should flag excessive numerical claims', () => {
      const text = '10% improvement, 20% faster, 30% cheaper, 40% better, 50% more efficient.';
      const claims = detector.findUnverifiableClaims(text);
      
      const excessiveClaim = claims.find(c => c.type === 'excessive_numerical_claims');
      expect(excessiveClaim).toBeDefined();
    });
  });

  describe('Citation Checking', () => {
    it('should detect missing citations', () => {
      const text = 'This is a long paragraph with many factual claims but no sources or references to back them up.';
      const result = detector.checkCitations(text);
      
      expect(result.hasCitations).toBe(false);
      expect(result.score).toBeLessThan(0.5);
    });

    it('should recognize bracket citations', () => {
      const text = 'This claim is supported by research [1, 2].';
      const result = detector.checkCitations(text);
      
      expect(result.hasCitations).toBe(true);
      expect(result.citationCount).toBe(1);
    });

    it('should recognize URL citations', () => {
      const text = 'According to https://example.com/research this is true.';
      const result = detector.checkCitations(text);
      
      expect(result.hasCitations).toBe(true);
    });

    it('should recognize DOI citations', () => {
      const text = 'Research shows doi:10.1000/xyz123 that this works.';
      const result = detector.checkCitations(text);
      
      expect(result.hasCitations).toBe(true);
    });
  });

  describe('Self-Consistency Check', () => {
    it('should detect high consistency', async () => {
      mockProviderManager.responses = [
        'The answer is 42.',
        'The answer is 42.',
        'The answer is 42.'
      ];
      
      const result = await detector.selfConsistencyCheck('What is the answer?', 'The answer is 42.', 3);
      
      expect(result.consistent).toBe(true);
      expect(result.score).toBeGreaterThan(0.7);
    });

    it('should detect low consistency', async () => {
      mockProviderManager.responses = [
        'The capital is Paris.',
        'The capital is Berlin.',
        'The capital is Madrid.'
      ];
      
      const result = await detector.selfConsistencyCheck('What is the capital?', 'The capital is London.', 3);
      
      expect(result.score).toBeLessThan(0.7);
    });
  });

  describe('Response Comparison', () => {
    it('should calculate high similarity for identical responses', () => {
      const responses = ['The sky is blue.', 'The sky is blue.', 'The sky is blue.'];
      const score = detector.compareResponses(responses);
      
      expect(score).toBeGreaterThan(0.9);
    });

    it('should calculate low similarity for different responses', () => {
      const responses = [
        'The capital of France is Paris.',
        'Tokyo is the largest city in Japan.',
        'Python is a programming language.'
      ];
      const score = detector.compareResponses(responses);
      
      expect(score).toBeLessThan(0.3);
    });
  });

  describe('Hallucination Score Calculation', () => {
    it('should return high score for clean response', () => {
      const detections = {
        unverifiableClaims: [],
        selfConsistency: { score: 0.9 },
        crossProviderVerification: { score: 0.85 },
        citationsMissing: { score: 0.9 }
      };
      
      const score = detector.calculateHallucinationScore(detections);
      expect(score).toBeGreaterThan(0.7);
    });

    it('should return low score for problematic response', () => {
      const detections = {
        unverifiableClaims: [{ type: 'test' }, { type: 'test' }, { type: 'test' }],
        selfConsistency: { score: 0.4 },
        crossProviderVerification: { score: 0.3 },
        citationsMissing: { score: 0.2 }
      };
      
      const score = detector.calculateHallucinationScore(detections);
      expect(score).toBeLessThan(0.5);
    });
  });

  describe('Flag Generation', () => {
    it('should generate flags for unverifiable claims', () => {
      const detections = {
        unverifiableClaims: [{ type: 'test' }],
        overallScore: 0.8
      };
      
      const flags = detector.generateFlags(detections);
      expect(flags.some(f => f.type === 'unverifiable_claims')).toBe(true);
    });

    it('should generate critical flag for low overall score', () => {
      const detections = {
        unverifiableClaims: [],
        overallScore: 0.3
      };
      
      const flags = detector.generateFlags(detections);
      expect(flags.some(f => f.type === 'high_hallucination_risk')).toBe(true);
      expect(flags.find(f => f.type === 'high_hallucination_risk').severity).toBe('critical');
    });

    it('should generate flag for inconsistent responses', () => {
      const detections = {
        unverifiableClaims: [],
        selfConsistency: { score: 0.5 },
        overallScore: 0.6
      };
      
      const flags = detector.generateFlags(detections);
      expect(flags.some(f => f.type === 'inconsistent_responses')).toBe(true);
    });
  });
});