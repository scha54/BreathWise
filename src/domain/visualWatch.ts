export const ALLOWED_IMAGE_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB

export interface FileValidationResult {
  valid: boolean;
  error?: string;
}

export function validateImageUpload(file: { type: string; size: number; name: string }): FileValidationResult {
  if (!ALLOWED_IMAGE_MIME_TYPES.includes(file.type as (typeof ALLOWED_IMAGE_MIME_TYPES)[number])) {
    return {
      valid: false,
      error: 'Unsupported file format. Please upload a JPEG, PNG, or WebP photograph.',
    };
  }
  if (file.size <= 0) {
    return {
      valid: false,
      error: 'The selected file is empty.',
    };
  }
  if (file.size > MAX_IMAGE_BYTES) {
    return {
      valid: false,
      error: 'File exceeds the 5 MB safety limit. Please choose a smaller photograph.',
    };
  }
  return { valid: true };
}

export interface VisualHazeAnalysis {
  hazeIndicator: 'Clear Visibility' | 'Light Visible Haze' | 'Moderate Visible Haze' | 'Dense Visible Haze';
  darkChannelMean: number; // 0..1 (higher => hazier / brighter minimum channel)
  edgeContrastIndex: number; // 0..100 (higher => sharper edges / clearer visibility)
  saturationMean: number; // 0..1 (lower saturation often accompanies atmospheric veil)
  relativeClarityScore: number; // 0..100 visual clarity heuristic (NOT AQI!)
  explanation: string;
  scientificLimitation: string;
}

/**
 * Pure pixel-buffer computer-vision analysis (OpenCV Dark Channel Prior & Sobel-style gradient approximation).
 * Runs entirely in-browser without uploading user photos to persistent server storage.
 */
export function analyzeRgbaPixelsForHaze(
  rgba: Uint8ClampedArray,
  width: number,
  height: number
): VisualHazeAnalysis {
  const totalPixels = Math.max(1, width * height);
  let darkChannelSum = 0;
  let saturationSum = 0;
  let gradientSum = 0;
  let gradientCount = 0;

  const gray = new Float32Array(totalPixels);

  for (let i = 0; i < totalPixels; i++) {
    const idx = i * 4;
    const r = (rgba[idx] ?? 0) / 255;
    const g = (rgba[idx + 1] ?? 0) / 255;
    const b = (rgba[idx + 2] ?? 0) / 255;

    const minC = Math.min(r, g, b);
    const maxC = Math.max(r, g, b);
    darkChannelSum += minC;
    saturationSum += maxC > 0.001 ? (maxC - minC) / maxC : 0;
    gray[i] = 0.299 * r + 0.587 * g + 0.114 * b;
  }

  // Approximate edge contrast via horizontal/vertical finite differences (Sobel magnitude proxy)
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const p = y * width + x;
      const gx = Math.abs((gray[p + 1] ?? 0) - (gray[p - 1] ?? 0));
      const gy = Math.abs((gray[p + width] ?? 0) - (gray[p - width] ?? 0));
      gradientSum += gx + gy;
      gradientCount += 1;
    }
  }

  const darkChannelMean = Number((darkChannelSum / totalPixels).toFixed(3));
  const saturationMean = Number((saturationSum / totalPixels).toFixed(3));
  const rawGradient = gradientCount > 0 ? gradientSum / gradientCount : 0;
  const edgeContrastIndex = Math.min(100, Math.round(rawGradient * 420));

  // Combine contrast, saturation, and inverse dark-channel veil into a 0..100 visual clarity index
  const veilPenalty = Math.min(1, darkChannelMean * 1.25);
  const relativeClarityScore = Math.max(
    5,
    Math.min(
      98,
      Math.round(edgeContrastIndex * 0.45 + (1 - veilPenalty) * 35 + saturationMean * 25)
    )
  );

  let hazeIndicator: VisualHazeAnalysis['hazeIndicator'];
  let explanation: string;

  if (relativeClarityScore >= 68) {
    hazeIndicator = 'Clear Visibility';
    explanation =
      'Strong edge contrast and low atmospheric veil suggest relatively clear visual visibility in this frame.';
  } else if (relativeClarityScore >= 48) {
    hazeIndicator = 'Light Visible Haze';
    explanation =
      'Moderate contrast with mild atmospheric veil suggests light visible haze, mist, or overcast lighting.';
  } else if (relativeClarityScore >= 30) {
    hazeIndicator = 'Moderate Visible Haze';
    explanation =
      'Reduced distant edge sharpness and elevated minimum-channel brightness indicate noticeable visual haze or fog.';
  } else {
    hazeIndicator = 'Dense Visible Haze';
    explanation =
      'Low edge contrast and strong bright veil across channels suggest dense visible haze, fog, or smog obscuration.';
  }

  return {
    hazeIndicator,
    darkChannelMean,
    edgeContrastIndex,
    saturationMean,
    relativeClarityScore,
    explanation,
    scientificLimitation:
      'Photographs cannot determine actual AQI, PM2.5, or PM10 concentrations. Fog, humidity, camera exposure, and backlighting can mimic smog—and harmful ultrafine pollution can exist even on clear-looking days. Always rely on verified monitoring stations.',
  };
}
