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
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useHub } from '../context/HubContext';
import { ProductSeries } from '../types';
import { downloadImagesZip, downloadSingleImage, getEmbedVideoUrl } from '../utils/download';
import { speakEnglish, stopSpeaking } from '../utils/tts';

interface Props {
  series: ProductSeries;
  onBack: () => void;
}

export const ProductStudyView: React.FC<Props> = ({ series, onBack }) => {
  const { categories, recordEvent } = useHub();
  const [tab, setTab] = useState<'video' | 'overview' | 'faq'>('video');
  const [copied, setCopied] = useState(false);
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [downloadingZip, setDownloadingZip] = useState(false);

  const categoryName = categories.find((c) => c.id === series.categoryId)?.name || '';
  const embedUrl = getEmbedVideoUrl(series.videoUrl);

  useEffect(() => {
    recordEvent(series.id, 'view_series');
    return () => stopSpeaking();
  }, [series.id]);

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

  const handleSpeak = (id: string, text: string) => {
    if (speakingId === id) {
      stopSpeaking();
      setSpeakingId(null);
      return;
    }
    setSpeakingId(id);
    speakEnglish(text, () => setSpeakingId(null));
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
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => {
            stopSpeaking();
            onBack();
          }}
          className="p-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-100 transition"
        >
          <ArrowLeft className="w-4 h-4 text-slate-700" />
        </button>
        <div className="min-w-0">
          <div className="text-xs font-semibold text-sky-700">{categoryName}</div>
          <h2 className="text-lg sm:text-xl font-bold text-slate-900 truncate">{series.name}</h2>
          <p className="text-xs text-slate-500">{series.tagline}</p>
        </div>
      </div>

      {/* Study Mode Tabs */}
      <div className="grid grid-cols-3 gap-2 bg-white p-1.5 rounded-2xl border border-slate-200">
        <button
          type="button"
          onClick={() => setTab('video')}
          className={`flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition ${
            tab === 'video' ? 'bg-[#0f2942] text-white' : 'text-slate-600 hover:bg-slate-50'
          }`}
        >
          <PlayCircle className="w-4 h-4" /> Video
        </button>
        <button
          type="button"
          onClick={() => setTab('overview')}
          className={`flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition ${
            tab === 'overview' ? 'bg-[#0f2942] text-white' : 'text-slate-600 hover:bg-slate-50'
          }`}
        >
          <Layers className="w-4 h-4" /> Overview
        </button>
        <button
          type="button"
          onClick={() => setTab('faq')}
          className={`flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition ${
            tab === 'faq' ? 'bg-[#0f2942] text-white' : 'text-slate-600 hover:bg-slate-50'
          }`}
        >
          <HelpCircle className="w-4 h-4" /> FAQ & Script
        </button>
      </div>

      {/* 1. Video Tab */}
      {tab === 'video' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-6 space-y-5">
          {embedUrl ? (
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
          ) : (
            <div className="aspect-video rounded-xl bg-slate-100 flex items-center justify-center text-sm text-slate-500">
              No video link configured yet. Add one in Admin CMS.
            </div>
          )}

          <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                3–5 Min Video Script & Subtitles
              </span>
              <button
                type="button"
                onClick={() => handleSpeak('video-script', series.videoScript)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-100 hover:bg-sky-200 text-sky-800 text-xs font-semibold transition"
              >
                {speakingId === 'video-script' ? (
                  <>
                    <VolumeX className="w-3.5 h-3.5" /> Stop Audio
                  </>
                ) : (
                  <>
                    <Volume2 className="w-3.5 h-3.5" /> Listen (TTS)
                  </>
                )}
              </button>
            </div>
            <p className="text-sm text-slate-700 leading-relaxed">{series.videoScript}</p>
          </div>
        </div>
      )}

      {/* 2. Overview Tab (Marketing Copy + Max 4 Images ZIP Download, No Price) */}
      {tab === 'overview' && (
        <div className="space-y-5">
          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-slate-900">Key Specifications (Marketing Ready)</h3>
              <button
                type="button"
                onClick={handleCopyOverview}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-sky-700 hover:bg-sky-800 text-white text-xs font-semibold transition"
              >
                {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? 'Copied!' : 'Copy All Text'}
              </button>
            </div>
            <ul className="space-y-2">
              {series.overviewBullets.map((b, i) => (
                <li key={i} className="flex items-start gap-2.5 text-sm text-slate-700">
                  <span className="w-1.5 h-1.5 rounded-full bg-sky-600 mt-2 shrink-0" />
                  <span>{b}</span>
                </li>
              ))}
            </ul>

            <div className="pt-3 border-t border-slate-100">
              <h4 className="text-xs font-bold text-slate-600 uppercase tracking-wider mb-2">
                Models & Article Numbers
              </h4>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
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
                        <td className="py-2 pr-3 font-bold text-slate-900 font-mono">{m.model}</td>
                        <td className="py-2 pr-3 text-sky-800 font-mono">{m.articleNo}</td>
                        <td className="py-2 text-slate-700">{m.keySpec}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* High-Res Marketing Images (Max 4, Watermark-Free, Individual + ZIP) */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Marketing Images ({Math.min(4, series.images.length)} / 4)
                </h3>
                <p className="text-xs text-slate-500">Watermark-free high-res PNG assets for local card news & flyers</p>
              </div>
              <button
                type="button"
                disabled={downloadingZip || series.images.length === 0}
                onClick={handleZipDownload}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold transition disabled:opacity-50"
              >
                <FileArchive className="w-4 h-4" />
                {downloadingZip ? 'Packaging ZIP...' : 'Download All (ZIP)'}
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {series.images.slice(0, 4).map((img, i) => {
                const src = img.dataUrl || `data:image/svg+xml;utf8,${encodeURIComponent(img.svg || '')}`;
                return (
                  <div key={i} className="border border-slate-200 rounded-xl overflow-hidden bg-slate-50">
                    <img src={src} alt={img.label} className="w-full h-44 object-cover" />
                    <div className="p-2.5 flex items-center justify-between bg-white border-t border-slate-100">
                      <span className="text-xs font-semibold text-slate-700">{img.label}</span>
                      <button
                        type="button"
                        onClick={() => downloadSingleImage(img)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-medium"
                      >
                        <Download className="w-3.5 h-3.5" /> Save PNG
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* 3. FAQ & Script Tab (with top-right Speaker TTS Icon) */}
      {tab === 'faq' && (
        <div className="space-y-3">
          {series.faqs.map((faq) => {
            const isPlaying = speakingId === faq.id;
            return (
              <div key={faq.id} className="bg-white rounded-2xl border border-slate-200 p-5 space-y-2.5">
                <div className="flex items-start justify-between gap-3">
                  <div className="text-sm font-bold text-[#0f2942]">Q. {faq.question}</div>
                  <button
                    type="button"
                    title="Listen to Native English Answer (TTS)"
                    onClick={() => handleSpeak(faq.id, faq.answer)}
                    className={`p-2 rounded-xl shrink-0 transition ${
                      isPlaying
                        ? 'bg-sky-600 text-white'
                        : 'bg-sky-50 text-sky-700 hover:bg-sky-100'
                    }`}
                  >
                    {isPlaying ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                  </button>
                </div>
                <p className="text-sm text-slate-700 leading-relaxed bg-slate-50 rounded-xl p-3.5 border border-slate-100">
                  <span className="font-bold text-emerald-700 mr-1">A.</span>
                  {faq.answer}
                </p>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
