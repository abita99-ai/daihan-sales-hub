import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Copy,
  Download,
  FileArchive,
  HelpCircle,
  Layers,
  PlayCircle,
  VideoOff,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useHub } from '../context/HubContext';
import { ProductSeries } from '../types';
import { downloadImagesZip, downloadSingleImage, getEmbedVideoUrl } from '../utils/download';
import { speakDualAccentTwice, speakEnglish, stopSpeaking } from '../utils/tts';

interface Props {
  series: ProductSeries;
  onBack: () => void;
  onBackToTop?: () => void;
}

export const ProductStudyView: React.FC<Props> = ({ series, onBack, onBackToTop }) => {
  const { categories, recordEvent } = useHub();
  // Default first tab is Overview per 4.3.3
  const [tab, setTab] = useState<'overview' | 'video' | 'faq'>('overview');
  const [copied, setCopied] = useState(false);
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [downloadingZip, setDownloadingZip] = useState(false);

  const categoryName = categories.find((c) => c.id === series.categoryId)?.name || '';
  const embedUrl = getEmbedVideoUrl(series.videoUrl);

  useEffect(() => {
    recordEvent(series.id, 'view_series');
    return () => stopSpeaking();
  }, [series.id]);

  // Auto-play FAQ audio (2x: US Female then Indian Male) when entering FAQ tab
  useEffect(() => {
    if (tab !== 'faq' || series.faqs.length === 0) {
      stopSpeaking();
      setSpeakingId(null);
      return;
    }
    const firstFaq = series.faqs[0];
    const spoken = `Question: ${firstFaq.question} Answer: ${firstFaq.answer}`;
    setSpeakingId(firstFaq.id);
    speakDualAccentTwice(spoken, () => setSpeakingId(null));
    return () => stopSpeaking();
  }, [tab, series.id]);

  const handleCopyOverview = async () => {
    const text = [
      series.name,
      series.tagline,
      '',
      ...series.overviewBullets.map((b) => `• ${b}`),
      '',
      'Models:',
      ...series.models.map((m) => `- ${m.model} (${m.articleNo}): ${m.keySpec}`),
    ].join('\n');
    await navigator.clipboard.writeText(text);
    setCopied(true);
    recordEvent(series.id, 'copy_overview');
    setTimeout(() => setCopied(false), 2000);
  };

  const handleFaqSpeak = (id: string, question: string, answer: string) => {
    if (speakingId === id) {
      stopSpeaking();
      setSpeakingId(null);
      return;
    }
    setSpeakingId(id);
    speakDualAccentTwice(`Question: ${question} Answer: ${answer}`, () => setSpeakingId(null));
  };

  const handleZipDownload = async () => {
    setDownloadingZip(true);
    try {
      await downloadImagesZip(series.id, series.images);
      recordEvent(series.id, 'download_images');
    } finally {
      setDownloadingZip(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              stopSpeaking();
              onBack();
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white border border-slate-300 hover:bg-slate-100 text-sm font-bold text-slate-800 transition"
          >
            <ArrowLeft className="w-4 h-4" /> Back
          </button>
          {onBackToTop && (
            <button
              type="button"
              onClick={() => {
                stopSpeaking();
                onBackToTop();
              }}
              className="inline-flex items-center px-3 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs sm:text-sm font-semibold text-slate-700 transition"
            >
              All 13 Groups
            </button>
          )}
        </div>
        <div className="min-w-0">
          <div className="text-xs sm:text-sm font-semibold text-sky-700">{categoryName}</div>
          <h2 className="text-xl sm:text-2xl font-bold text-slate-900">{series.name}</h2>
          <p className="text-sm text-slate-600">{series.tagline}</p>
        </div>
      </div>

      {/* Tab Order: Overview -> Video -> FAQ & Script */}
      <div className="grid grid-cols-3 gap-2 bg-white p-1.5 rounded-2xl border border-slate-200">
        <button
          type="button"
          onClick={() => setTab('overview')}
          className={`flex items-center justify-center gap-1.5 py-3 rounded-xl text-sm sm:text-base font-bold transition ${
            tab === 'overview' ? 'bg-[#0f2942] text-white' : 'text-slate-600 hover:bg-slate-50'
          }`}
        >
          <Layers className="w-4 h-4" /> Overview
        </button>
        <button
          type="button"
          onClick={() => setTab('video')}
          className={`flex items-center justify-center gap-1.5 py-3 rounded-xl text-sm sm:text-base font-bold transition ${
            tab === 'video' ? 'bg-[#0f2942] text-white' : 'text-slate-600 hover:bg-slate-50'
          }`}
        >
          <PlayCircle className="w-4 h-4" /> Video
        </button>
        <button
          type="button"
          onClick={() => setTab('faq')}
          className={`flex items-center justify-center gap-1.5 py-3 rounded-xl text-sm sm:text-base font-bold transition ${
            tab === 'faq' ? 'bg-[#0f2942] text-white' : 'text-slate-600 hover:bg-slate-50'
          }`}
        >
          <HelpCircle className="w-4 h-4" /> FAQ & Script
        </button>
      </div>

      {/* 1. Overview Tab (2 Real Catalog Images + Key Specs) */}
      {tab === 'overview' && (
        <div className="space-y-5">
          {/* 2 Representative Catalog Photos */}
          {series.images.length > 0 && (
            <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-base font-bold text-slate-900">
                    2026 Catalog Representative Photos ({Math.min(2, series.images.length)})
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-500">
                    Clean catalog product images for marketing & customer proposals
                  </p>
                </div>
                <button
                  type="button"
                  disabled={downloadingZip}
                  onClick={handleZipDownload}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-semibold transition disabled:opacity-50"
                >
                  <FileArchive className="w-4 h-4" />
                  {downloadingZip ? 'Packaging ZIP...' : 'Download All (ZIP)'}
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {series.images.slice(0, 2).map((img, i) => {
                  const src = img.url || img.dataUrl || `data:image/svg+xml;utf8,${encodeURIComponent(img.svg || '')}`;
                  return (
                    <div key={i} className="border border-slate-200 rounded-xl overflow-hidden bg-white">
                      <div className="h-56 flex items-center justify-center p-3 bg-white">
                        <img src={src} alt={img.label} className="max-h-full max-w-full object-contain" />
                      </div>
                      <div className="p-3 flex items-center justify-between bg-slate-50 border-t border-slate-100">
                        <span className="text-sm font-semibold text-slate-700">{img.label}</span>
                        <button
                          type="button"
                          onClick={() => downloadSingleImage(img)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 text-xs font-semibold"
                        >
                          <Download className="w-3.5 h-3.5" /> Save
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Core Specs & Models */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-base sm:text-lg font-bold text-slate-900">Key Specifications (Marketing Ready)</h3>
              <button
                type="button"
                onClick={handleCopyOverview}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-sky-700 hover:bg-sky-800 text-white text-sm font-semibold transition"
              >
                {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                {copied ? 'Copied!' : 'Copy All Text'}
              </button>
            </div>
            <ul className="space-y-2.5">
              {series.overviewBullets.map((b, i) => (
                <li key={i} className="flex items-start gap-2.5 text-base text-slate-800 leading-relaxed">
                  <span className="w-2 h-2 rounded-full bg-sky-600 mt-2.5 shrink-0" />
                  <span>{b}</span>
                </li>
              ))}
            </ul>

            <div className="pt-4 border-t border-slate-100">
              <h4 className="text-xs sm:text-sm font-bold text-slate-600 uppercase tracking-wider mb-2.5">
                Models & Article Numbers
              </h4>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500">
                      <th className="py-2 pr-3">Model</th>
                      <th className="py-2 pr-3">Article / Ref</th>
                      <th className="py-2">Key Specification</th>
                    </tr>
                  </thead>
                  <tbody>
                    {series.models.map((m, i) => (
                      <tr key={i} className="border-b border-slate-100">
                        <td className="py-2.5 pr-3 font-bold text-slate-900 font-mono">{m.model}</td>
                        <td className="py-2.5 pr-3 text-sky-800 font-mono">{m.articleNo}</td>
                        <td className="py-2.5 text-slate-700">{m.keySpec}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 2. Video Tab (Blank/empty state if no matching YouTube video) */}
      {tab === 'video' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-5">
          {embedUrl ? (
            <>
              <div
                className="aspect-video w-full rounded-xl overflow-hidden bg-slate-900"
                onMouseEnter={() => recordEvent(series.id, 'play_video')}
              >
                <iframe
                  src={embedUrl}
                  title={series.name}
                  className="w-full h-full"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
                  allowFullScreen
                />
              </div>
              {series.videoScript && (
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs sm:text-sm font-bold text-slate-700 uppercase tracking-wider">
                      Video Script & Subtitles
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        if (speakingId === 'video-script') {
                          stopSpeaking();
                          setSpeakingId(null);
                        } else {
                          setSpeakingId('video-script');
                          speakEnglish(series.videoScript, () => setSpeakingId(null));
                        }
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-100 hover:bg-sky-200 text-sky-800 text-xs sm:text-sm font-semibold transition"
                    >
                      {speakingId === 'video-script' ? (
                        <>
                          <VolumeX className="w-4 h-4" /> Stop Audio
                        </>
                      ) : (
                        <>
                          <Volume2 className="w-4 h-4" /> Listen (TTS)
                        </>
                      )}
                    </button>
                  </div>
                  <p className="text-base text-slate-700 leading-relaxed">{series.videoScript}</p>
                </div>
              )}
            </>
          ) : (
            <div className="py-16 text-center space-y-2 text-slate-500">
              <VideoOff className="w-10 h-10 mx-auto text-slate-400" />
              <div className="text-base font-semibold text-slate-700">
                No official YouTube product video linked for this subgroup.
              </div>
              <p className="text-sm text-slate-500">
                Admins can attach a YouTube or Vimeo URL anytime in Admin CMS.
              </p>
            </div>
          )}
        </div>
      )}

      {/* 3. FAQ & Script Tab (Auto-play 2x: US Female -> Indian Male + Korean Translation) */}
      {tab === 'faq' && (
        <div className="space-y-4">
          <div className="bg-sky-50 border border-sky-200 rounded-xl px-4 py-3 text-sm text-sky-900 flex flex-wrap items-center justify-between gap-2">
            <span>
              <strong>Auto-Play Active:</strong> Plays 2× automatically (1st: US Female, 2nd: Indian Male).
            </span>
            {speakingId && (
              <button
                type="button"
                onClick={() => {
                  stopSpeaking();
                  setSpeakingId(null);
                }}
                className="px-3 py-1 rounded-lg bg-sky-700 text-white text-xs font-bold"
              >
                Stop Audio
              </button>
            )}
          </div>

          {series.faqs.map((faq) => {
            const isPlaying = speakingId === faq.id;
            return (
              <div key={faq.id} className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="text-base sm:text-lg font-bold text-[#0f2942]">Q. {faq.question}</div>
                    {faq.questionKo && (
                      <div className="text-sm sm:text-base text-slate-500 font-medium">{faq.questionKo}</div>
                    )}
                  </div>
                  <button
                    type="button"
                    title="Play 2× (US Female + Indian Male)"
                    onClick={() => handleFaqSpeak(faq.id, faq.question, faq.answer)}
                    className={`p-2.5 rounded-xl shrink-0 transition ${
                      isPlaying ? 'bg-sky-600 text-white' : 'bg-sky-50 text-sky-700 hover:bg-sky-100'
                    }`}
                  >
                    {isPlaying ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
                  </button>
                </div>

                <div className="bg-slate-50 rounded-xl p-4 border border-slate-100 space-y-2">
                  <p className="text-base text-slate-800 leading-relaxed">
                    <span className="font-bold text-emerald-700 mr-1.5">A.</span>
                    {faq.answer}
                  </p>
                  {faq.answerKo && (
                    <p className="text-sm sm:text-base text-slate-600 leading-relaxed pt-2 border-t border-slate-200/70">
                      <span className="font-bold text-sky-700 mr-1.5">[한글]</span>
                      {faq.answerKo}
                    </p>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
