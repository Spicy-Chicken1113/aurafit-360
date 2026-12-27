window.AuraFit = window.AuraFit || {};

(function () {
  function isConfigured() {
    const s = window.AuraFit.Store.state.settings;
    return Boolean(s && s.geminiApiKey && s.geminiApiKey.trim().length > 10);
  }

  function dataUrlToInlinePart(dataUrl) {
    if (!dataUrl || typeof dataUrl !== 'string') return null;
    const match = dataUrl.match(/^data:([^;]+);base64,(.+)$/);
    if (!match) return null;
    return {
      inline_data: {
        mime_type: match[1],
        data: match[2]
      }
    };
  }

  async function callGemini(promptText, imagesDataUrls, expectJson) {
    const s = window.AuraFit.Store.state.settings;
    const apiKey = (s.geminiApiKey || '').trim();
    const model = s.geminiModel || 'gemini-helium';
    if (!apiKey) throw new Error('Gemini API key not configured');

    const parts = [{ text: promptText }];
    (imagesDataUrls || []).forEach(url => {
      const part = dataUrlToInlinePart(url);
      if (part) parts.push(part);
    });

    const body = {
      contents: [{ parts }],
      generationConfig: {
        temperature: 0.4
      }
    };

    if (expectJson) {
      body.generationConfig.responseMimeType = 'application/json';
    }

    const endpoint = 'https://generativelanguage.googleapis.com/v1beta/models/' +
      encodeURIComponent(model) + ':generateContent?key=' + encodeURIComponent(apiKey);

    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      throw new Error('Gemini API HTTP ' + res.status + (errText ? ': ' + errText.slice(0, 140) : ''));
    }

    const json = await res.json();
    const text = json?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) throw new Error('Empty response from Gemini');

    if (expectJson) {
      try {
        return JSON.parse(text);
      } catch (_) {
        const cleaned = text.replace(/```json|```/g, '').trim();
        return JSON.parse(cleaned);
      }
    }
    return text;
  }

  window.AuraFit.Gemini = {
    isConfigured,
    callGemini
  };
})();
