let currentResponse = null;

document.addEventListener('DOMContentLoaded', async () => {
  await loadSettings();
  await updateHealthStatus();
  await updateProviderInfo();
  await updateConversationStats();
  
  setupEventListeners();
  
  setInterval(updateHealthStatus, 5000);
});

function setupEventListeners() {
  document.getElementById('generateBtn').addEventListener('click', generateResponse);
  document.getElementById('summarizeBtn').addEventListener('click', summarizeAndStartNew);
  document.getElementById('closeSummaryBtn').addEventListener('click', closeSummaryModal);
  document.getElementById('toggleEnhancedPrompt').addEventListener('click', toggleEnhancedPrompt);
  document.getElementById('enhancedPromptHeader').addEventListener('click', toggleEnhancedPrompt);
  
  document.getElementById('promptInput').addEventListener('input', debounce(analyzePromptQuality, 500));
  
  const checkboxes = ['enhanceClarity', 'detectHallucinations', 'requireCitations', 'selfConsistencyCheck'];
  checkboxes.forEach(id => {
    document.getElementById(id).addEventListener('change', saveSettings);
  });
}

function toggleEnhancedPrompt() {
  const content = document.getElementById('enhancedPromptContent');
  const button = document.getElementById('toggleEnhancedPrompt');
  
  if (content.style.display === 'none') {
    content.style.display = 'block';
    button.textContent = '▼';
  } else {
    content.style.display = 'none';
    button.textContent = '▶';
  }
}

async function loadSettings() {
  const settings = await chrome.storage.sync.get([
    'enhanceClarity',
    'detectHallucinations',
    'requireCitations',
    'selfConsistencyCheck'
  ]);
  
  document.getElementById('enhanceClarity').checked = settings.enhanceClarity !== false;
  document.getElementById('detectHallucinations').checked = settings.detectHallucinations !== false;
  document.getElementById('requireCitations').checked = settings.requireCitations || false;
  document.getElementById('selfConsistencyCheck').checked = settings.selfConsistencyCheck || false;
}

async function saveSettings() {
  await chrome.storage.sync.set({
    enhanceClarity: document.getElementById('enhanceClarity').checked,
    detectHallucinations: document.getElementById('detectHallucinations').checked,
    requireCitations: document.getElementById('requireCitations').checked,
    selfConsistencyCheck: document.getElementById('selfConsistencyCheck').checked
  });
}

async function generateResponse() {
  const prompt = document.getElementById('promptInput').value.trim();
  
  if (!prompt) {
    showError('Please enter a prompt');
    return;
  }

  const generateBtn = document.getElementById('generateBtn');
  generateBtn.disabled = true;
  generateBtn.textContent = 'Generating...';

  const options = {
    enhanceClarity: document.getElementById('enhanceClarity').checked,
    detectHallucinations: document.getElementById('detectHallucinations').checked,
    requireCitations: document.getElementById('requireCitations').checked,
    selfConsistencyCheck: document.getElementById('selfConsistencyCheck').checked
  };

  try {
    const response = await chrome.runtime.sendMessage({
      action: 'generatePrompt',
      prompt: prompt,
      options: options
    });

    if (response.success) {
      currentResponse = response.data;
      displayResponse(response.data);
      await updateConversationStats();
      
      if (response.data.hallucinationAnalysis) {
        chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
          if (tabs[0]) {
            chrome.tabs.sendMessage(tabs[0].id, {
              action: 'updateHallucination',
              data: response.data.hallucinationAnalysis
            }).catch(() => {});
          }
        });
      }
    } else {
      showError(response.error || 'Failed to generate response');
    }
  } catch (error) {
    showError(error.message);
  } finally {
    generateBtn.disabled = false;
    generateBtn.textContent = 'Generate Response';
  }
}

function displayResponse(data) {
  const responseSection = document.getElementById('responseSection');
  const responseText = document.getElementById('responseText');
  const responseMeta = document.getElementById('responseMeta');
  
  responseSection.style.display = 'block';
  
  if (data.enhancedPrompt && data.enhancedPrompt !== data.originalPrompt) {
    const enhancedSection = document.getElementById('enhancedPromptSection');
    const enhancedContent = document.getElementById('enhancedPromptContent');
    
    enhancedSection.style.display = 'block';
    enhancedContent.textContent = data.enhancedPrompt;
    enhancedContent.style.display = 'block';
  } else {
    document.getElementById('enhancedPromptSection').style.display = 'none';
  }
  
  if (data.error) {
    responseText.innerHTML = `<div class="error">Error: ${data.error}</div>`;
    responseMeta.textContent = '';
  } else {
    responseText.textContent = data.text;
    
    responseMeta.textContent = `${data.provider} • ${data.model} • ${data.latency}ms • ${data.tokenCount} tokens`;
    
    if (data.hallucinationAnalysis) {
      displayHallucinationWarnings(data.hallucinationAnalysis);
    } else {
      document.getElementById('hallucinationWarning').style.display = 'none';
    }
  }
}

function displayHallucinationWarnings(analysis) {
  const warningBox = document.getElementById('hallucinationWarning');
  const flagsDiv = document.getElementById('hallucinationFlags');
  
  if (analysis.flags && analysis.flags.length > 0) {
    warningBox.style.display = 'block';
    
    flagsDiv.innerHTML = analysis.flags.map(flag => `
      <div class="flag flag-${flag.severity}">
        <strong>${flag.type}:</strong> ${flag.message}
      </div>
    `).join('');
    
    if (analysis.overallScore < 0.5) {
      flagsDiv.innerHTML += `
        <div class="flag flag-critical">
          <strong>Overall Confidence:</strong> ${(analysis.overallScore * 100).toFixed(0)}% 
          - High risk of hallucination detected
        </div>
      `;
    }
  } else {
    warningBox.style.display = 'none';
  }
}

async function analyzePromptQuality() {
  const prompt = document.getElementById('promptInput').value.trim();
  
  if (!prompt || prompt.length < 3) {
    document.getElementById('qualityIndicator').style.display = 'none';
    return;
  }

  try {
    const response = await chrome.runtime.sendMessage({
      action: 'analyzePromptQuality',
      prompt: prompt
    });

    if (response.success) {
      displayQualityAnalysis(response.data);
    }
  } catch (error) {
    console.error('Quality analysis error:', error);
  }
}

function displayQualityAnalysis(analysis) {
  const indicator = document.getElementById('qualityIndicator');
  const fill = document.getElementById('qualityFill');
  const suggestions = document.getElementById('qualitySuggestions');
  
  indicator.style.display = 'block';
  
  const averageScore = (analysis.clarity + analysis.specificity) / 2;
  fill.style.width = `${averageScore * 10}%`;
  fill.className = 'quality-fill quality-' + getQualityLevel(averageScore);
  
  if (analysis.suggestions && analysis.suggestions.length > 0) {
    suggestions.innerHTML = '<strong>Suggestions:</strong><ul>' +
      analysis.suggestions.map(s => `<li>${s}</li>`).join('') +
      '</ul>';
  } else {
    suggestions.innerHTML = '<span class="quality-good">✓ Prompt looks good!</span>';
  }
}

function getQualityLevel(score) {
  if (score >= 7) return 'high';
  if (score >= 5) return 'medium';
  return 'low';
}

async function summarizeAndStartNew() {
  const summarizeBtn = document.getElementById('summarizeBtn');
  summarizeBtn.disabled = true;
  summarizeBtn.textContent = 'Summarizing...';

  try {
    const response = await chrome.runtime.sendMessage({
      action: 'summarizeAndStartNew',
      options: {}
    });

    if (response.success) {
      displaySummary(response.data.summary);
      document.getElementById('responseSection').style.display = 'none';
      document.getElementById('promptInput').value = '';
      await updateConversationStats();
    } else {
      showError(response.error || 'Failed to create summary');
    }
  } catch (error) {
    showError(error.message);
  } finally {
    summarizeBtn.disabled = false;
    summarizeBtn.textContent = '📝 Summarize & New Session';
  }
}

function displaySummary(summary) {
  const modal = document.getElementById('summaryModal');
  const summaryText = document.getElementById('summaryText');
  
  if (summary.text) {
    summaryText.innerHTML = `
      <p><strong>Summary:</strong></p>
      <p>${summary.text}</p>
      <p class="summary-meta">
        Conversation: ${summary.conversationLength} messages • 
        ${summary.totalTokens} tokens • 
        ${summary.provider}
      </p>
    `;
  } else {
    summaryText.innerHTML = `<p>${summary}</p>`;
  }
  
  modal.style.display = 'flex';
}

function closeSummaryModal() {
  document.getElementById('summaryModal').style.display = 'none';
}

async function updateHealthStatus() {
  try {
    const response = await chrome.runtime.sendMessage({
      action: 'getHealthStatus'
    });

    if (response.success) {
      const health = response.data;
      const indicator = document.getElementById('healthIndicator');
      const dot = indicator.querySelector('.health-dot');
      const text = indicator.querySelector('.health-text');
      
      dot.className = `health-dot health-${health.status}`;
      text.textContent = health.status.charAt(0).toUpperCase() + health.status.slice(1);
      
      if (health.issues.length > 0) {
        text.title = health.issues.join(', ');
      }
    }
  } catch (error) {
    console.error('Health status update error:', error);
  }
}

async function updateProviderInfo() {
  try {
    const response = await chrome.runtime.sendMessage({
      action: 'getCapabilities'
    });

    if (response.success) {
      const capabilities = response.data;
      const providerInfo = document.getElementById('providerInfo');
      providerInfo.textContent = `Provider: ${capabilities.selectedProvider}`;
    }
  } catch (error) {
    console.error('Provider info error:', error);
  }
}

async function updateConversationStats() {
  try {
    const response = await chrome.runtime.sendMessage({
      action: 'getConversationStats'
    });

    if (response.success) {
      const stats = response.data;
      const statsElement = document.getElementById('conversationStats');
      statsElement.textContent = `Conversation: ${stats.conversationLength} messages • ${stats.totalTokens} tokens`;
    }
  } catch (error) {
    console.error('Stats update error:', error);
  }
}

function showError(message) {
  const responseSection = document.getElementById('responseSection');
  const responseText = document.getElementById('responseText');
  
  responseSection.style.display = 'block';
  responseText.innerHTML = `<div class="error">❌ ${message}</div>`;
}

function debounce(func, wait) {
  let timeout;
  return function(...args) {
    clearTimeout(timeout);
    timeout = setTimeout(() => func.apply(this, args), wait);
  };
}