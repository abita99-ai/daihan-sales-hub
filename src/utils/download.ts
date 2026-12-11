import JSZip from 'jszip';
import * as XLSX from 'xlsx';
import { AnalyticsEvent, ProductImage } from '../types';

async function imageToBlob(img: ProductImage): Promise<{ name: string; blob: Blob }> {
  if (img.url) {
    const res = await fetch(img.url);
    return { name: img.filename, blob: await res.blob() };
  }
  if (img.dataUrl) {
    const res = await fetch(img.dataUrl);
    return { name: img.filename, blob: await res.blob() };
  }
  const svgStr = img.svg || '';
  return { name: img.filename, blob: new Blob([svgStr], { type: 'image/svg+xml' }) };
}

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export async function downloadSingleImage(img: ProductImage): Promise<void> {
  const { name, blob } = await imageToBlob(img);
  triggerDownload(blob, name);
}

export async function downloadImagesZip(seriesId: string, images: ProductImage[]): Promise<void> {
  const zip = new JSZip();
  for (const img of images.slice(0, 2)) {
    const { name, blob } = await imageToBlob(img);
    zip.file(name, blob);
  }
  const content = await zip.generateAsync({ type: 'blob' });
  triggerDownload(content, `${seriesId}_catalog_images.zip`);
}

export function exportAnalyticsToExcel(events: AnalyticsEvent[]): void {
  const rows = events.map((e) => ({
    Timestamp: e.createdAt,
    User: e.userName,
    Email: e.userEmail,
    Tier: e.tier,
    Country: e.country,
    Series: e.seriesName,
    Action: e.eventType,
  }));
  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Learning Analytics');
  XLSX.writeFile(wb, 'daihan_sales_hub_analytics.xlsx');
}

export function getEmbedVideoUrl(rawUrl: string): string | null {
  if (!rawUrl) return null;
  const ytMatch = rawUrl.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([A-Za-z0-9_-]{6,})/);
  if (ytMatch) {
    return `https://www.youtube.com/embed/${ytMatch[1]}?rel=0`;
  }
  const vimeoMatch = rawUrl.match(/vimeo\.com\/(\d+)/);
  if (vimeoMatch) {
    return `https://player.vimeo.com/video/${vimeoMatch[1]}`;
  }
  return rawUrl;
}
