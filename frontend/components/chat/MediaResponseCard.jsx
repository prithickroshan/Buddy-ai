"use client";

import { useState } from "react";
import { Download, ExternalLink, Globe, Loader2, Play } from "lucide-react";
import { imagesApi } from "@/services/api";

export function GeneratedImageCard({ image }) {
  const [downloading, setDownloading] = useState(false);
  const [imgLoaded, setImgLoaded] = useState(false);

  if (!image) return null;
  const url = imagesApi.fileUrl(image.file_url);
  const ext = image.image_format || "png";

  const handleDownload = async () => {
    setDownloading(true);
    try {
      await imagesApi.download(image.file_url, `buddy-ai-${image.id}.${ext}`);
    } catch {
      window.open(url, "_blank", "noopener,noreferrer");
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="mt-2 overflow-hidden rounded-xl border border-buddy-border bg-buddy-bg p-2.5">
      <div className="relative overflow-hidden rounded-lg bg-black">
        {!imgLoaded && (
          <div className="flex h-56 w-full items-center justify-center bg-slate-900/80 text-xs text-slate-400">
            <Loader2 className="mr-2 h-4 w-4 animate-spin text-sky-400" />
            Loading image...
          </div>
        )}
        <a href={url} target="_blank" rel="noopener noreferrer" title="Open full size">
          <img
            src={url}
            alt={image.prompt || "Generated image"}
            onLoad={() => setImgLoaded(true)}
            className={`max-h-80 w-full rounded-lg object-contain transition-opacity ${
              imgLoaded ? "opacity-100" : "h-0 opacity-0"
            }`}
          />
        </a>
      </div>
      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
        <div className="flex items-center gap-2">
          <span>Saved to Image Gallery</span>
          {image.image_dimensions && (
            <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] text-slate-300">
              {image.image_dimensions}
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={handleDownload}
          disabled={downloading}
          className="inline-flex items-center gap-1 rounded-lg bg-sky-500/15 px-2.5 py-1 font-medium text-sky-300 hover:bg-sky-500/25 disabled:opacity-50"
        >
          {downloading ? <Loader2 className="h-3 w-3 animate-spin" /> : <Download className="h-3 w-3" />}
          Download
        </button>
      </div>
    </div>
  );
}

export default function MediaResponseCard({ media }) {
  if (!media) return null;

  if (media.generated_image) {
    return <GeneratedImageCard image={media.generated_image} />;
  }

  if (media.items?.length > 0) {
    return (
      <div className="mt-2 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        {media.items.map((item, idx) => (
          <a
            key={idx}
            href={item.source_url || item.url}
            target="_blank"
            rel="noopener noreferrer"
            className="group overflow-hidden rounded-xl border border-buddy-border bg-buddy-bg"
          >
            <img
              src={item.url}
              alt={item.title || "Image result"}
              className="h-44 w-full object-cover transition group-hover:scale-105"
            />
            <div className="flex items-center justify-between px-2.5 py-1.5 text-[11px] text-slate-300">
              <span className="truncate">{item.title}</span>
              <ExternalLink className="h-3 w-3 shrink-0 text-slate-400" />
            </div>
          </a>
        ))}
      </div>
    );
  }

  if (media.preview?.ok) {
    const p = media.preview;
    return (
      <a
        href={p.url}
        target="_blank"
        rel="noopener noreferrer"
        className="mt-2 block overflow-hidden rounded-xl border border-buddy-border bg-buddy-bg p-3 hover:border-sky-400"
      >
        <div className="flex items-center gap-2 text-xs font-semibold text-sky-300">
          <Globe className="h-4 w-4" />
          <span className="truncate">{p.title}</span>
        </div>
        {p.description && <p className="mt-1 text-xs text-slate-400">{p.description}</p>}
        {p.image_url && (
          <img src={p.image_url} alt={p.title} className="mt-2 max-h-48 w-full rounded-lg object-cover" />
        )}
      </a>
    );
  }

  if (media.videos?.length > 0) {
    return (
      <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
        {media.videos.map((v) => (
          <a
            key={v.video_id}
            href={v.url}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-2.5 rounded-xl border border-buddy-border bg-buddy-bg p-2 hover:border-sky-400"
          >
            {v.thumbnail_url && (
              <img src={v.thumbnail_url} alt={v.title} className="h-14 w-20 rounded object-cover" />
            )}
            <div className="min-w-0 flex-1 text-xs">
              <div className="truncate font-semibold text-white">{v.title}</div>
              <div className="flex items-center gap-1 text-[11px] text-slate-400">
                <Play className="h-3 w-3 text-rose-400" />
                {v.channel}
              </div>
            </div>
          </a>
        ))}
      </div>
    );
  }

  return null;
}
