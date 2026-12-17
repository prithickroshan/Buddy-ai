"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Download, Image as ImageIcon, Loader2, Sparkles, Trash2, X } from "lucide-react";
import AppShell from "@/components/layout/AppShell";
import ImageGenModal from "@/components/chat/ImageGenModal";
import { useAuth } from "@/hooks/useAuth";
import { imagesApi } from "@/services/api";

const FILTERS = [
  { id: "all", label: "All" },
  { id: "generated", label: "Generated" },
  { id: "uploaded", label: "Uploaded" },
  { id: "camera", label: "Camera" },
];

export default function GalleryPage() {
  const router = useRouter();
  const { user, loading } = useAuth();
  const [images, setImages] = useState([]);
  const [filter, setFilter] = useState("all");
  const [fetching, setFetching] = useState(true);
  const [showGenModal, setShowGenModal] = useState(false);
  const [previewImg, setPreviewImg] = useState(null);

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
      if (previewImg?.id === id) setPreviewImg(null);
    } catch {}
  };

  const filteredImages = useMemo(() => {
    if (filter === "all") return images;
    return images.filter((img) => img.source_type === filter);
  }, [images, filter]);

  if (loading || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-buddy-bg text-sm text-buddy-muted">
        Loading Image Studio...
      </div>
    );
  }

  return (
    <AppShell
      title="Image Studio"
      subtitle="Generate images with your own provider keys and manage your private media library"
      actions={
        <button
          type="button"
          onClick={() => setShowGenModal(true)}
          className="inline-flex items-center gap-1.5 rounded-lg bg-buddy-accent px-3.5 py-1.5 text-xs font-semibold text-white shadow-buddy-sm transition-colors hover:bg-buddy-accentHover"
        >
          <Sparkles className="h-3.5 w-3.5" />
          Generate Image
        </button>
      }
    >
      <div className="space-y-6">
        {/* Filter Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-buddy-border pb-4">
          <div className="flex items-center gap-1.5">
            {FILTERS.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setFilter(f.id)}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                  filter === f.id
                    ? "bg-buddy-accent text-white"
                    : "border border-buddy-border bg-buddy-surface text-buddy-muted hover:text-buddy-text"
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
          <span className="font-mono text-xs text-buddy-subtle">
            {filteredImages.length} {filteredImages.length === 1 ? "image" : "images"}
          </span>
        </div>

        {fetching ? (
          <div className="flex items-center gap-2 text-sm text-buddy-muted">
            <Loader2 className="h-4 w-4 animate-spin" />
            Loading images...
          </div>
        ) : filteredImages.length === 0 ? (
          <div className="rounded-xl border border-dashed border-buddy-border bg-buddy-surface/50 p-12 text-center">
            <ImageIcon className="mx-auto mb-3 h-8 w-8 text-buddy-subtle" />
            <h2 className="text-base font-semibold text-buddy-text">No images in this view</h2>
            <p className="mt-1 text-xs text-buddy-muted">
              Generate an image using your connected provider or upload/capture one in chat.
            </p>
            <button
              type="button"
              onClick={() => setShowGenModal(true)}
              className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-buddy-accent px-4 py-2 text-xs font-semibold text-white hover:bg-buddy-accentHover"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Generate Image
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {filteredImages.map((img) => {
              const url = imagesApi.fileUrl(img.file_url);
              return (
                <div
                  key={img.id}
                  className="group overflow-hidden rounded-xl border border-buddy-border bg-buddy-surface transition-colors hover:border-buddy-accent/50"
                >
                  <button
                    type="button"
                    onClick={() => setPreviewImg(img)}
                    className="block w-full overflow-hidden bg-black text-left"
                  >
                    <img
                      src={url}
                      alt={img.prompt || "Buddy AI image"}
                      className="h-56 w-full object-cover transition-transform duration-200 group-hover:scale-[1.02]"
                    />
                  </button>
                  <div className="space-y-2.5 p-4">
                    <div className="flex items-center justify-between text-[11px] text-buddy-subtle">
                      <span className="rounded border border-buddy-border bg-buddy-card px-2 py-0.5 font-mono uppercase text-buddy-text">
                        {img.source_type}
                      </span>
                      <span className="font-mono">{img.image_dimensions || img.image_format}</span>
                    </div>
                    {img.prompt && (
                      <p className="line-clamp-2 text-xs leading-relaxed text-buddy-muted">
                        {img.prompt}
                      </p>
                    )}
                    <div className="flex items-center justify-end gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() =>
                          imagesApi
                            .download(img.file_url, `buddy-ai-${img.id}.${img.image_format || "png"}`)
                            .catch(() => {})
                        }
                        className="inline-flex items-center gap-1 rounded-lg border border-buddy-border bg-buddy-card px-2.5 py-1 text-xs text-buddy-text hover:bg-buddy-hover"
                      >
                        <Download className="h-3.5 w-3.5" />
                        Download
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(img.id)}
                        className="inline-flex items-center gap-1 rounded-lg border border-rose-500/30 px-2.5 py-1 text-xs text-rose-400 hover:bg-rose-500/10"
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
      </div>

      {/* Lightbox Modal */}
      {previewImg && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
          onClick={() => setPreviewImg(null)}
        >
          <div
            className="relative max-w-3xl overflow-hidden rounded-xl border border-buddy-border bg-buddy-surface shadow-buddy-lg"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-buddy-border px-4 py-3">
              <span className="truncate text-xs font-medium text-buddy-text">
                {previewImg.prompt || "Image Preview"}
              </span>
              <button
                type="button"
                onClick={() => setPreviewImg(null)}
                className="rounded-md p-1 text-buddy-muted hover:bg-buddy-hover hover:text-buddy-text"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <img
              src={imagesApi.fileUrl(previewImg.file_url)}
              alt={previewImg.prompt || "Preview"}
              className="max-h-[75vh] w-full bg-black object-contain"
            />
          </div>
        </div>
      )}

      <ImageGenModal
        isOpen={showGenModal}
        onClose={() => setShowGenModal(false)}
        onGenerated={() => loadImages()}
      />
    </AppShell>
  );
}
