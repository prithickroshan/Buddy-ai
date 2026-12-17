"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Download, Image as ImageIcon, Loader2, Sparkles, Trash2 } from "lucide-react";
import BuddyLogo from "@/components/ui/BuddyLogo";
import ImageGenModal from "@/components/chat/ImageGenModal";
import { useAuth } from "@/hooks/useAuth";
import { imagesApi } from "@/services/api";

export default function GalleryPage() {
  const router = useRouter();
  const { user, loading } = useAuth();
  const [images, setImages] = useState([]);
  const [fetching, setFetching] = useState(true);
  const [showGenModal, setShowGenModal] = useState(false);

  useEffect(() => {
    if (!loading && !user) {
      router.replace("/login");
    }
  }, [loading, user, router]);

  const loadImages = useCallback(async () => {
    if (!user) return;
    setFetching(true);
    try {
      const list = await imagesApi.list();
      setImages(list);
    } catch {
    } finally {
      setFetching(false);
    }
  }, [user]);

  useEffect(() => {
    loadImages();
  }, [loadImages]);

  const handleDelete = async (id) => {
    try {
      await imagesApi.remove(id);
      setImages((prev) => prev.filter((img) => img.id !== id));
    } catch {}
  };

  if (loading || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-buddy-bg text-sm text-slate-400">
        Loading gallery...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-buddy-bg text-slate-100">
      <header className="border-b border-buddy-border bg-buddy-surface/80 px-6 py-4">
        <div className="mx-auto flex max-w-6xl items-center justify-between">
          <BuddyLogo />
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setShowGenModal(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-sky-500 px-3.5 py-2 text-xs font-semibold text-white hover:bg-sky-400"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Generate Image
            </button>
            <Link
              href="/chat"
              className="inline-flex items-center gap-1.5 rounded-xl border border-buddy-border px-3.5 py-2 text-xs text-slate-300 hover:bg-slate-800"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Chat
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 py-8">
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-white">Image History &amp; Gallery</h1>
          <p className="mt-1 text-xs text-slate-400">
            Private to your account. View, download, or delete your generated and uploaded images.
          </p>
        </div>

        {fetching ? (
          <div className="flex items-center gap-2 text-sm text-slate-400">
            <Loader2 className="h-4 w-4 animate-spin" />
            Loading images...
          </div>
        ) : images.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-buddy-border bg-buddy-card/50 p-10 text-center">
            <ImageIcon className="mx-auto mb-3 h-8 w-8 text-sky-400" />
            <h2 className="text-base font-semibold text-white">No images yet</h2>
            <p className="mt-1 text-xs text-slate-400">
              Generate an image or upload/capture one in chat to see it here.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {images.map((img) => {
              const url = imagesApi.fileUrl(img.file_url);
              return (
                <div
                  key={img.id}
                  className="overflow-hidden rounded-2xl border border-buddy-border bg-buddy-card"
                >
                  <a href={url} target="_blank" rel="noopener noreferrer">
                    <img
                      src={url}
                      alt={img.prompt || "Buddy AI image"}
                      className="h-56 w-full bg-black object-cover"
                    />
                  </a>
                  <div className="p-4 space-y-2">
                    <div className="flex items-center justify-between text-[11px] text-slate-400">
                      <span className="rounded-full bg-sky-500/15 px-2 py-0.5 uppercase text-sky-300">
                        {img.source_type}
                      </span>
                      <span>{img.image_dimensions || img.image_format}</span>
                    </div>
                    {img.prompt && (
                      <p className="line-clamp-2 text-xs text-slate-200">{img.prompt}</p>
                    )}
                    <div className="flex items-center justify-end gap-2 pt-2">
                      <button
                        type="button"
                        onClick={() =>
                          imagesApi
                            .download(img.file_url, `buddy-ai-${img.id}.${img.image_format || "png"}`)
                            .catch(() => {})
                        }
                        className="inline-flex items-center gap-1 rounded-lg border border-buddy-border px-2.5 py-1 text-xs text-slate-200 hover:bg-slate-800"
                      >
                        <Download className="h-3.5 w-3.5" />
                        Download
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(img.id)}
                        className="inline-flex items-center gap-1 rounded-lg border border-rose-500/30 px-2.5 py-1 text-xs text-rose-300 hover:bg-rose-500/10"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Delete
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>

      <ImageGenModal
        isOpen={showGenModal}
        onClose={() => setShowGenModal(false)}
        onGenerated={() => loadImages()}
      />
    </div>
  );
}
