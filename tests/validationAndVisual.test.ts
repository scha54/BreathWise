import { describe, expect, it } from 'vitest';
import { validateStructuredAiResponse } from '../server/services/geminiService';
import {
  MAX_IMAGE_BYTES,
  analyzeRgbaPixelsForHaze,
  validateImageUpload,
} from '../src/domain/visualWatch';

describe('Structured Gemini Output Validation & Visual Air Watch Security', () => {
  it('accepts valid structured Gemini JSON responses (including fenced JSON)', () => {
    const validPayload = JSON.stringify({
      summary: 'Today’s air quality is Severe (448 AQI). Keep your child’s play indoors and skip outdoor runs.',
      emergencyNotice: null,
      recommendations: [
        {
          title: 'Move morning run indoors',
          priority: 'critical',
          category: 'Exercise',
          action: 'Swap your outdoor run for a 25-minute indoor mobility circuit.',
          rationale: 'Aerobic breathing during Severe smog draws PM2.5 deeper into airways.',
          context_factors: ['Outdoor runner', 'Severe CPCB AQI (448)'],
          recommended_time: '06:30 – 07:15',
          expected_benefit: 'Avoids peak dawn particulate intake.',
          cost_level: 'free',
          assumptions: ['Indoor space is free of cooking smoke.'],
          limitations: ['Indoor air without HEPA still contains some ambient PM2.5.'],
          supporting_data: 'CPCB AQI 448 (Severe) · PM2.5 368 µg/m³ · DEMO',
        },
      ],
      followUpSuggestions: ['How do I ventilate safely without an air purifier?'],
    });

    const direct = validateStructuredAiResponse(validPayload);
    expect(direct.valid).toBe(true);
    expect(direct.data?.recommendations).toHaveLength(1);

    const fenced = validateStructuredAiResponse(`\`\`\`json\n${validPayload}\n\`\`\``);
    expect(fenced.valid).toBe(true);
  });

  it('rejects malformed JSON and incomplete schemas safely', () => {
    expect(validateStructuredAiResponse('not valid json {')).toMatchObject({ valid: false });
    expect(validateStructuredAiResponse('')).toMatchObject({ valid: false });
    expect(
      validateStructuredAiResponse(JSON.stringify({ summary: 'Too short', recommendations: [] }))
    ).toMatchObject({ valid: false });
  });

  it('enforces file upload type and size security constraints for Visual Air Watch', () => {
    expect(
      validateImageUpload({ type: 'image/jpeg', size: 1024 * 500, name: 'sky.jpg' }).valid
    ).toBe(true);
    expect(
      validateImageUpload({ type: 'image/svg+xml', size: 1024, name: 'xss.svg' }).valid
    ).toBe(false);
    expect(
      validateImageUpload({ type: 'application/pdf', size: 1024, name: 'doc.pdf' }).valid
    ).toBe(false);
    expect(
      validateImageUpload({ type: 'image/png', size: MAX_IMAGE_BYTES + 1, name: 'huge.png' }).valid
    ).toBe(false);
    expect(
      validateImageUpload({ type: 'image/png', size: 0, name: 'empty.png' }).valid
    ).toBe(false);
  });

  it('distinguishes high-contrast clear pixels from uniform hazy pixels and always attaches non-AQI limitation', () => {
    const w = 16;
    const h = 16;
    // Uniform hazy gray pixels
    const hazy = new Uint8ClampedArray(w * h * 4);
    for (let i = 0; i < w * h; i++) {
      hazy[i * 4] = 215;
      hazy[i * 4 + 1] = 218;
      hazy[i * 4 + 2] = 216;
      hazy[i * 4 + 3] = 255;
    }

    // High-contrast blue/dark checkerboard scene
    const clear = new Uint8ClampedArray(w * h * 4);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const idx = (y * w + x) * 4;
        const dark = (x + y) % 2 === 0;
        clear[idx] = dark ? 15 : 20;
        clear[idx + 1] = dark ? 40 : 140;
        clear[idx + 2] = dark ? 35 : 230;
        clear[idx + 3] = 255;
      }
    }

    const hazyResult = analyzeRgbaPixelsForHaze(hazy, w, h);
    const clearResult = analyzeRgbaPixelsForHaze(clear, w, h);

    expect(clearResult.relativeClarityScore).toBeGreaterThan(hazyResult.relativeClarityScore);
    expect(hazyResult.scientificLimitation).toMatch(/cannot determine actual AQI/i);
  });
});
