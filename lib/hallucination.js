export class HallucinationDetector {
  constructor(providerManager) {
    this.providerManager = providerManager;
    this.unverifiablePatterns = [
      /\b(exactly|precisely|definitely|certainly|absolutely)\s+\d+(\.\d+)?%/gi,
      /\b(everyone knows|it is well known|obviously|clearly)\b/gi,
      /\b(always|never|all|none|every)\b(?!\s+(time|day|week|month|year))/gi,
      /\b(the best|the worst|the most|the least)\b/gi,
      /\baccording to (recent )?studies\b/gi,
      /\bexperts (say|agree|believe)\b/gi,
    ];
  }

  async detectHallucinations(prompt, response, options = {}) {
    const detections = {
      unverifiableClaims: this.findUnverifiableClaims(response),
      selfConsistency: null,
      crossProviderVerification: null,
      citationsMissing: options.requireCitations
        ? this.checkCitations(response)
        : null,
      overallScore: 0,
      flags: [],
    };

    if (options.selfConsistencyCheck) {
      detections.selfConsistency = await this.selfConsistencyCheck(
        prompt,
        response,
        options.nWay || 3
      );
    }

    if (
      options.crossProviderCheck &&
      this.providerManager.getCapabilities().availableProviders.length > 1
    ) {
      detections.crossProviderVerification = await this.crossProviderCheck(
        prompt,
        response
      );
    }

    detections.overallScore = this.calculateHallucinationScore(detections);
    detections.flags = this.generateFlags(detections);

    return detections;
  }

  findUnverifiableClaims(text) {
    const claims = [];

    for (const pattern of this.unverifiablePatterns) {
      const matches = text.match(pattern);
      if (matches) {
        claims.push(
          ...matches.map((match) => ({
            text: match,
            type: "unverifiable_claim",
            severity: "medium",
          }))
        );
      }
    }

    const numericalClaims = text.match(/\b\d+(\.\d+)?%/g);
    if (numericalClaims && numericalClaims.length > 3) {
      claims.push({
        text: `${numericalClaims.length} numerical claims without sources`,
        type: "excessive_numerical_claims",
        severity: "high",
      });
    }

    return claims;
  }

  async selfConsistencyCheck(prompt, originalResponse, nWay = 3) {
    const responses = [originalResponse];

    try {
      for (let i = 1; i < nWay; i++) {
        const result = await this.providerManager.generatePrompt(prompt, {
          temperature: 0.8,
        });
        if (result.text && !result.error) {
          responses.push(result.text);
        }
      }

      if (responses.length < 2) {
        return {
          consistent: null,
          score: 0.5,
          reason: "Insufficient responses for comparison",
        };
      }

      const consistencyScore = this.compareResponses(responses);

      return {
        consistent: consistencyScore > 0.7,
        score: consistencyScore,
        responseCount: responses.length,
        variance: 1 - consistencyScore,
      };
    } catch (error) {
      return { consistent: null, score: 0.5, error: error.message };
    }
  }

  async crossProviderCheck(prompt, originalResponse) {
    const currentProvider = this.providerManager.selectedProvider;
    const availableProviders =
      this.providerManager.getCapabilities().availableProviders;

    const otherProviders = availableProviders.filter(
      (p) => p !== currentProvider
    );

    if (otherProviders.length === 0) {
      return { verified: null, reason: "No alternative providers available" };
    }

    try {
      this.providerManager.setProvider(otherProviders[0]);
      const result = await this.providerManager.generatePrompt(prompt);
      this.providerManager.setProvider(currentProvider);

      if (result.error) {
        return { verified: null, error: result.error };
      }

      const consistencyScore = this.compareResponses([
        originalResponse,
        result.text,
      ]);

      return {
        verified: consistencyScore > 0.6,
        score: consistencyScore,
        alternativeProvider: otherProviders[0],
        alternativeResponse: result.text.substring(0, 200),
      };
    } catch (error) {
      this.providerManager.setProvider(currentProvider);
      return { verified: null, error: error.message };
    }
  }

  compareResponses(responses) {
    if (responses.length < 2) return 0.5;

    const keywords = responses.map((r) => this.extractKeywords(r));
    const allKeywords = new Set(keywords.flat());

    const keywordVectors = keywords.map((kw) => {
      const vector = [];
      for (const keyword of allKeywords) {
        vector.push(kw.includes(keyword) ? 1 : 0);
      }
      return vector;
    });

    let totalSimilarity = 0;
    let comparisons = 0;

    for (let i = 0; i < keywordVectors.length; i++) {
      for (let j = i + 1; j < keywordVectors.length; j++) {
        totalSimilarity += this.cosineSimilarity(
          keywordVectors[i],
          keywordVectors[j]
        );
        comparisons++;
      }
    }

    return comparisons > 0 ? totalSimilarity / comparisons : 0.5;
  }

  extractKeywords(text) {
    const words = text
      .toLowerCase()
      .replace(/[^\w\s]/g, " ")
      .split(/\s+/)
      .filter((word) => word.length > 3);

    const stopWords = new Set([
      "that",
      "this",
      "with",
      "from",
      "have",
      "been",
      "were",
      "will",
      "your",
      "their",
    ]);
    return words.filter((word) => !stopWords.has(word));
  }

  cosineSimilarity(vecA, vecB) {
    let dotProduct = 0;
    let magnitudeA = 0;
    let magnitudeB = 0;

    for (let i = 0; i < vecA.length; i++) {
      dotProduct += vecA[i] * vecB[i];
      magnitudeA += vecA[i] * vecA[i];
      magnitudeB += vecB[i] * vecB[i];
    }

    magnitudeA = Math.sqrt(magnitudeA);
    magnitudeB = Math.sqrt(magnitudeB);

    if (magnitudeA === 0 || magnitudeB === 0) return 0;
    return dotProduct / (magnitudeA * magnitudeB);
  }

  checkCitations(text) {
    const citationPatterns = [
      /\[[\d,\s]+\]/g,
      /\([\w\s]+,\s*\d{4}\)/g,
      /https?:\/\/[^\s]+/g,
      /doi:\s*[\w.\/]+/gi,
    ];

    let hasCitations = false;
    for (const pattern of citationPatterns) {
      if (pattern.test(text)) {
        hasCitations = true;
        break;
      }
    }

    const paragraphs = text.split(/\n\n+/);
    const paragraphsWithoutCitations = paragraphs.filter((p) => {
      return (
        p.length > 100 && !citationPatterns.some((pattern) => pattern.test(p))
      );
    });

    return {
      hasCitations,
      citationCount: (text.match(/\[[\d,\s]+\]/g) || []).length,
      paragraphsWithoutCitations: paragraphsWithoutCitations.length,
      score: hasCitations ? 0.8 : 0.3,
    };
  }

  calculateHallucinationScore(detections) {
    let score = 1.0;

    if (detections.unverifiableClaims.length > 0) {
      score -= detections.unverifiableClaims.length * 0.1;
    }

    if (
      detections.selfConsistency &&
      detections.selfConsistency.score !== null
    ) {
      score *= detections.selfConsistency.score;
    }

    if (
      detections.crossProviderVerification &&
      detections.crossProviderVerification.score !== null
    ) {
      score *= 0.5 + detections.crossProviderVerification.score * 0.5;
    }

    if (
      detections.citationsMissing &&
      detections.citationsMissing.score !== null
    ) {
      score *= detections.citationsMissing.score;
    }

    return Math.max(0, Math.min(1, score));
  }

  generateFlags(detections) {
    const flags = [];

    if (detections.unverifiableClaims.length > 0) {
      flags.push({
        type: "unverifiable_claims",
        severity: "medium",
        message: `Found ${detections.unverifiableClaims.length} potentially unverifiable claim(s)`,
      });
    }

    if (detections.selfConsistency && detections.selfConsistency.score < 0.6) {
      flags.push({
        type: "inconsistent_responses",
        severity: "high",
        message: `Low self-consistency score: ${(
          detections.selfConsistency.score * 100
        ).toFixed(0)}%`,
      });
    }

    if (
      detections.crossProviderVerification &&
      !detections.crossProviderVerification.verified
    ) {
      flags.push({
        type: "cross_provider_mismatch",
        severity: "high",
        message: "Response differs significantly from alternative provider",
      });
    }

    if (
      detections.citationsMissing &&
      !detections.citationsMissing.hasCitations
    ) {
      flags.push({
        type: "missing_citations",
        severity: "low",
        message: "Response lacks citations or references",
      });
    }

    if (detections.overallScore < 0.5) {
      flags.push({
        type: "high_hallucination_risk",
        severity: "critical",
        message: `High risk of hallucination detected (score: ${(
          detections.overallScore * 100
        ).toFixed(0)}%)`,
      });
    }

    return flags;
  }
}
