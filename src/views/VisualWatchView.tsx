import React, { useRef, useState } from 'react';
import { AlertCircle, Upload } from 'lucide-react';
import {
  analyzeRgbaPixelsForHaze,
  validateImageUpload,
  type VisualHazeAnalysis,
} from '../domain/visualWatch';

export function VisualWatchView() {
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [analysis, setAnalysis] = useState<VisualHazeAnalysis | null>(null);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const runCanvasAnalysis = (img: HTMLImageElement) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const maxDim = 240;
    const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
    const w = Math.max(16, Math.round(img.width * scale));
    const h = Math.max(16, Math.round(img.height * scale));
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(img, 0, 0, w, h);
    const data = ctx.getImageData(0, 0, w, h).data;
    setAnalysis(analyzeRgbaPixelsForHaze(data, w, h));
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setError(null);
    const file = e.target.files?.[0];
    if (!file) return;

    const validation = validateImageUpload({
      type: file.type,
      size: file.size,
      name: file.name,
    });
    if (!validation.valid) {
      setError(validation.error ?? 'Invalid file.');
      setAnalysis(null);
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : null;
      if (!dataUrl) {
        setError('Could not read the selected image.');
        return;
      }
      const img = new Image();
      img.onload = () => {
        setPreviewUrl(dataUrl);
        runCanvasAnalysis(img);
      };
      img.onerror = () => {
        setError('The file could not be decoded as a valid image.');
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  };

  const runSyntheticSample = (mode: 'clear' | 'hazy') => {
    setError(null);
    const canvas = canvasRef.current;
    if (!canvas) return;
    const w = 240;
    const h = 150;
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Draw a simple skyline scene to demonstrate Dark Channel + Edge Contrast math offline
    const skyGrad = ctx.createLinearGradient(0, 0, 0, h);
    if (mode === 'clear') {
      skyGrad.addColorStop(0, '#0284C7');
      skyGrad.addColorStop(1, '#BAE6FD');
    } else {
      skyGrad.addColorStop(0, '#CBD5D1');
      skyGrad.addColorStop(1, '#E5E7EB');
    }
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, w, h);

    // Skyline blocks
    ctx.fillStyle = mode === 'clear' ? '#1E3A2F' : '#B7C0BC';
    const buildings = [
      [15, 75, 28, 75],
      [48, 55, 34, 95],
      [88, 65, 24, 85],
      [118, 45, 38, 105],
      [162, 68, 30, 82],
      [198, 58, 28, 92],
    ];
    for (const [bx, by, bw, bh] of buildings) {
      ctx.fillRect(bx ?? 0, by ?? 0, bw ?? 0, bh ?? 0);
    }

    if (mode === 'clear') {
      ctx.fillStyle = '#F8FAFC';
      for (let x = 52; x < 76; x += 8) {
        for (let y = 62; y < 120; y += 12) {
          ctx.fillRect(x, y, 4, 6);
        }
      }
    }

    const data = ctx.getImageData(0, 0, w, h).data;
    setPreviewUrl(canvas.toDataURL('image/png'));
    setAnalysis(analyzeRgbaPixelsForHaze(data, w, h));
  };

  return (
    <div className="space-y-6">
      <section className="bg-white border border-[#E2E8E5] rounded-xl p-6">
        <div className="text-xs text-[#4B5B56]">
          Optional Experimental Module · Client-Side Processing Only (No Photo Storage)
        </div>
        <h2 className="font-display text-2xl font-semibold text-[#11221C] mt-1">
          Visual Air Watch
        </h2>
        <p className="mt-1.5 text-sm text-[#4B5B56] max-w-3xl leading-relaxed">
          Explore visible haze and atmospheric contrast attenuation in outdoor sky or skyline photos using local Dark Channel Prior and edge-gradient analysis. Your image never leaves your browser.
        </p>

        <div
          role="note"
          className="mt-4 rounded-lg border border-[#FDE68A] bg-[#FFFBEB] p-4 flex items-start gap-3 text-xs text-[#92400E]"
        >
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <strong className="font-semibold">Important Scientific Limitation:</strong> Photographs can only indicate relative visible haze or fog. They <strong>cannot</strong> measure actual AQI, PM2.5, or PM10 concentrations. Always rely on calibrated monitoring stations (CPCB / SAFAR) for health decisions.
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-6 bg-white border border-[#E2E8E5] rounded-xl p-6 space-y-4">
          <h3 className="font-display text-base font-semibold text-[#11221C]">
            Upload Outdoor Photo or Test Sample
          </h3>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={handleFileChange}
            className="sr-only"
            id="visual-watch-upload"
          />

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#14532D] text-white text-xs font-medium hover:bg-[#166534] whitespace-nowrap"
            >
              <Upload className="h-4 w-4" aria-hidden="true" />
              <span>Choose Photo (JPEG / PNG / WebP · Max 5 MB)</span>
            </button>
          </div>

          <div className="pt-2 border-t border-[#EDF2EF]">
            <div className="text-xs text-[#4B5B56] mb-2">Or test with built-in skyline samples:</div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => runSyntheticSample('clear')}
                className="px-3 py-1.5 rounded-lg border border-[#CBD6D1] text-xs font-medium text-[#11221C] hover:bg-[#EFF4F1]"
              >
                Sample: Clear Skyline
              </button>
              <button
                type="button"
                onClick={() => runSyntheticSample('hazy')}
                className="px-3 py-1.5 rounded-lg border border-[#CBD6D1] text-xs font-medium text-[#11221C] hover:bg-[#EFF4F1]"
              >
                Sample: Dense Winter Haze
              </button>
            </div>
          </div>

          {error && (
            <div role="alert" className="rounded-lg border border-[#FCA5A5] bg-[#FEF2F2] p-3 text-xs text-[#991B1B]">
              {error}
            </div>
          )}

          {previewUrl && (
            <div className="pt-2">
              <img
                src={previewUrl}
                alt="Uploaded outdoor scene analyzed for relative visibility"
                referrerPolicy="no-referrer"
                className="w-full max-h-64 object-contain rounded-lg border border-[#E2E8E5] bg-[#F7F9F8]"
              />
            </div>
          )}

          <canvas ref={canvasRef} className="hidden" aria-hidden="true" />
        </section>

        <section className="lg:col-span-6 bg-white border border-[#E2E8E5] rounded-xl p-6">
          <h3 className="font-display text-base font-semibold text-[#11221C]">
            Relative Visibility Indicators (Non-AQI)
          </h3>

          {!analysis ? (
            <p className="mt-3 text-sm text-[#4B5B56]">
              Upload an outdoor skyline photograph or select a sample on the left to compute Dark Channel veil, edge contrast attenuation, and relative visual clarity.
            </p>
          ) : (
            <div className="mt-4 space-y-4">
              <div>
                <div className="text-xs text-[#4B5B56]">Visual haze observation</div>
                <div className="font-display text-2xl font-semibold text-[#11221C] mt-0.5">
                  {analysis.hazeIndicator}
                </div>
                <p className="mt-1.5 text-sm text-[#1F352D] leading-relaxed">
                  {analysis.explanation}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-4 pt-3 border-t border-[#EDF2EF]">
                <div>
                  <div className="text-xs text-[#5C6E68]">Relative Clarity Index</div>
                  <div className="font-mono tabular-nums text-xl font-semibold text-[#14532D] mt-0.5">
                    {analysis.relativeClarityScore} / 100
                  </div>
                </div>
                <div>
                  <div className="text-xs text-[#5C6E68]">Edge Contrast (Sobel Proxy)</div>
                  <div className="font-mono tabular-nums text-xl font-semibold text-[#0284C7] mt-0.5">
                    {analysis.edgeContrastIndex} / 100
                  </div>
                </div>
                <div>
                  <div className="text-xs text-[#5C6E68]">Dark Channel Mean</div>
                  <div className="font-mono tabular-nums text-lg font-semibold text-[#11221C] mt-0.5">
                    {analysis.darkChannelMean}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-[#5C6E68]">Color Saturation Mean</div>
                  <div className="font-mono tabular-nums text-lg font-semibold text-[#11221C] mt-0.5">
                    {analysis.saturationMean}
                  </div>
                </div>
              </div>

              <p className="pt-3 border-t border-[#EDF2EF] text-xs text-[#4B5B56] leading-relaxed">
                {analysis.scientificLimitation}
              </p>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
