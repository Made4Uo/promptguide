export class PromptEnhancer {
  constructor(providerManager, healthTracker, hallucinationDetector) {
    this.providerManager = providerManager;
    this.healthTracker = healthTracker;
    this.hallucinationDetector = hallucinationDetector;
  }

  async enhanceAndGenerate(userPrompt, options = {}) {
    const enhancedPrompt =
      options.enhance !== false
        ? this.enhancePrompt(userPrompt, options)
        : userPrompt;

    const result = await this.providerManager.generatePrompt(
      enhancedPrompt,
      options
    );

    console.log("🚜 Prompt Generation Result:", result);
    await this.healthTracker.recordRequest(result);

    if (!result.error && options.detectHallucinations) {
      result.hallucinationAnalysis =
        await this.hallucinationDetector.detectHallucinations(
          enhancedPrompt,
          result.text,
          {
            selfConsistencyCheck: options.selfConsistencyCheck || false,
            crossProviderCheck: options.crossProviderCheck || false,
            requireCitations: options.requireCitations || false,
            nWay: options.nWay || 3,
          }
        );
    }

    return {
      ...result,
      originalPrompt: userPrompt,
      enhancedPrompt: enhancedPrompt,
    };
  }

  enhancePrompt(userPrompt, options = {}) {
    if (!options.enhanceClarity) {
      let enhanced = userPrompt;
      if (options.requireCitations)
        enhanced = this.addCitationRequirement(enhanced);
      if (options.requireStructure)
        enhanced = this.addStructureRequirement(enhanced);
      return enhanced;
    }

    const promptType = this.detectPromptType(userPrompt);
    const template = this.selectTemplate(promptType, userPrompt);

    let enhanced = this.applyTemplate(userPrompt, template, options);

    if (options.requireCitations) {
      enhanced = this.addCitationRequirement(enhanced);
    }

    if (options.requireStructure) {
      enhanced = this.addStructureRequirement(enhanced);
    }

    return enhanced;
  }

  detectPromptType(prompt) {
    const lower = prompt.toLowerCase();

    if (/(imagine|pretend|act as|you are|roleplay|persona)/i.test(prompt)) {
      return "roleplay";
    }
    if (
      /(write|create|generate|compose) (code|function|script|program)/i.test(
        prompt
      )
    ) {
      return "coding";
    }
    if (/(analyze|evaluate|compare|assess|review)/i.test(prompt)) {
      return "analysis";
    }
    if (/(write|create|story|poem|article|essay|blog)/i.test(prompt)) {
      return "creative-writing";
    }
    if (/(explain|teach|how to|what is|describe)/i.test(prompt)) {
      return "educational";
    }
    if (/(plan|strategy|approach|steps|process)/i.test(prompt)) {
      return "planning";
    }

    return "general";
  }

  selectTemplate(type, prompt) {
    const templates = {
      roleplay: {
        name: "Structured Roleplay",
        sections: ["role", "goal", "context", "constraints", "output"],
      },
      coding: {
        name: "Technical Implementation",
        sections: [
          "task",
          "requirements",
          "constraints",
          "examples",
          "success-criteria",
        ],
      },
      analysis: {
        name: "Analytical Framework",
        sections: ["subject", "focus-areas", "depth", "output-format"],
      },
      "creative-writing": {
        name: "Creative Brief",
        sections: ["genre", "tone", "audience", "length", "constraints"],
      },
      educational: {
        name: "Learning-Focused",
        sections: ["topic", "depth", "audience-level", "examples", "format"],
      },
      planning: {
        name: "Strategic Planning",
        sections: ["goal", "scope", "constraints", "steps", "success-criteria"],
      },
      general: {
        name: "Structured Query",
        sections: ["task", "context", "requirements", "output"],
      },
    };

    return templates[type] || templates.general;
  }

  applyTemplate(prompt, template, options) {
    const extracted = this.extractPromptElements(prompt);

    let enhanced = `System: You are ${
      extracted.role || "a helpful AI assistant"
    }. Follow instructions exactly. If uncertain, say "I need {missing_info}".\n\n`;

    enhanced += `Task: ${extracted.task}\n\n`;

    if (extracted.context) {
      enhanced += `Context: ${extracted.context}\n\n`;
    }

    if (extracted.audience) {
      enhanced += `Audience: ${extracted.audience}\n\n`;
    }

    if (extracted.constraints.length > 0) {
      enhanced += `Constraints:\n${extracted.constraints
        .map((c) => `- ${c}`)
        .join("\n")}\n\n`;
    }

    if (options.requireStructure || extracted.outputFormat) {
      enhanced += `Output Format: ${
        extracted.outputFormat ||
        "Clear, structured response with sections and examples where appropriate"
      }\n\n`;
    }

    if (extracted.examples.length > 0) {
      enhanced += `Examples:\n${extracted.examples
        .map((e) => `- ${e}`)
        .join("\n")}\n\n`;
    }

    enhanced += `Success Criteria:\n`;
    if (extracted.successCriteria.length > 0) {
      enhanced += extracted.successCriteria.map((c) => `- ${c}`).join("\n");
    } else {
      enhanced += `- Addresses the core task completely\n`;
      enhanced += `- Provides clear, actionable information\n`;
      enhanced += `- Uses appropriate examples`;
    }

    return enhanced;
  }

  extractPromptElements(prompt) {
    const elements = {
      role: null,
      task: prompt,
      context: null,
      audience: null,
      constraints: [],
      outputFormat: null,
      examples: [],
      successCriteria: [],
    };

    const roleMatch = prompt.match(
      /(?:imagine|pretend|act as|you are|you're)\s+([^.!?\n]+)/i
    );
    if (roleMatch) {
      elements.role = roleMatch[1].trim();
      elements.task = prompt.replace(roleMatch[0], "").trim();
    }

    const pitchMatch = prompt.match(
      /(?:pitch|present|sell|promote)\s+(?:this|the|an?)\s+([^.!?\n]+)/i
    );
    if (pitchMatch) {
      elements.task = `Create a compelling pitch for ${pitchMatch[1].trim()}`;
      elements.context = `This is a persuasive presentation meant to convince the audience of the value proposition`;
      elements.outputFormat = `A structured pitch with hook, problem, solution, benefits, and call-to-action`;
      elements.successCriteria = [
        "Captures attention immediately",
        "Clearly articulates the problem and solution",
        "Uses concrete examples and evidence",
        "Maintains audience engagement throughout",
        "Ends with a clear call-to-action",
      ];
    }

    const audienceMatch = prompt.match(/(?:for|to|audience:)\s+([^.!?\n,]+)/i);
    if (audienceMatch) {
      elements.audience = audienceMatch[1].trim();
    }

    return elements;
  }

  addCitationRequirement(prompt) {
    const citationInstruction =
      "\n\nPlease provide citations or sources for any factual claims in your response.";
    return prompt + citationInstruction;
  }

  addStructureRequirement(prompt) {
    const structureInstruction =
      "\n\nPlease structure your response with clear sections and bullet points where appropriate.";
    return prompt + structureInstruction;
  }

  enhanceClarity(prompt) {
    if (prompt.length < 20) {
      return `Please provide a detailed response to: ${prompt}`;
    }

    const hasQuestion = /\?/.test(prompt);
    if (!hasQuestion && prompt.length < 50) {
      return `${prompt}\n\nPlease explain in detail.`;
    }

    return prompt;
  }

  addContextInfo(prompt, context) {
    return `Context: ${context}\n\nPrompt: ${prompt}`;
  }

  async analyzePromptQuality(prompt) {
    const analysis = {
      length: prompt.length,
      clarity: this.assessClarity(prompt),
      specificity: this.assessSpecificity(prompt),
      suggestions: [],
    };

    if (prompt.length < 20) {
      analysis.suggestions.push("Consider adding more detail to your prompt");
    }

    if (!this.hasQuestion(prompt) && !this.hasCommand(prompt)) {
      analysis.suggestions.push(
        "Consider phrasing as a question or clear instruction"
      );
    }

    if (this.hasManyNegations(prompt)) {
      analysis.suggestions.push(
        "Try using positive framing instead of negations"
      );
    }

    if (!this.hasContext(prompt) && prompt.length > 100) {
      analysis.suggestions.push("Consider adding context for better results");
    }

    return analysis;
  }

  assessClarity(prompt) {
    let score = 5;

    if (this.hasQuestion(prompt)) score += 2;
    if (this.hasCommand(prompt)) score += 1;
    if (prompt.length > 50) score += 1;
    if (this.hasManyNegations(prompt)) score -= 2;
    if (this.isAmbiguous(prompt)) score -= 2;

    return Math.max(1, Math.min(10, score));
  }

  assessSpecificity(prompt) {
    let score = 5;

    const specificWords = [
      "specific",
      "exactly",
      "precisely",
      "detailed",
      "particular",
    ];
    if (specificWords.some((word) => prompt.toLowerCase().includes(word)))
      score += 2;

    const vagueWords = ["something", "anything", "maybe", "kind of", "sort of"];
    if (vagueWords.some((word) => prompt.toLowerCase().includes(word)))
      score -= 2;

    if (prompt.split(" ").length > 20) score += 1;
    if (prompt.split(" ").length < 5) score -= 1;

    return Math.max(1, Math.min(10, score));
  }

  hasQuestion(prompt) {
    return (
      /\?/.test(prompt) ||
      /^(what|when|where|who|why|how|can|could|would|should|do|does|is|are)\b/i.test(
        prompt
      )
    );
  }

  hasCommand(prompt) {
    return /^(create|make|build|generate|write|explain|describe|list|summarize|analyze)\b/i.test(
      prompt
    );
  }

  hasManyNegations(prompt) {
    const negations = prompt.match(
      /\b(not|no|never|don't|doesn't|won't|can't|shouldn't)\b/gi
    );
    return negations && negations.length > 2;
  }

  hasContext(prompt) {
    const contextIndicators = [
      "because",
      "since",
      "given that",
      "considering",
      "in context of",
    ];
    return contextIndicators.some((indicator) =>
      prompt.toLowerCase().includes(indicator)
    );
  }

  isAmbiguous(prompt) {
    const ambiguousWords = [
      "it",
      "that",
      "this",
      "these",
      "those",
      "thing",
      "stuff",
    ];
    const words = prompt.toLowerCase().split(/\s+/);
    const ambiguousCount = words.filter((word) =>
      ambiguousWords.includes(word)
    ).length;
    return ambiguousCount > words.length * 0.1;
  }
}
