'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Image from 'next/image';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  Check,
  Copy,
  Download,
  FileText,
  FolderArchive,
  Image as ImageIcon,
  Maximize2,
  RefreshCw,
  Search,
  X,
} from 'lucide-react';
import type { MediaItem } from '@/lib/storage';

interface GalleryClientProps {
  initialItems: MediaItem[];
  initialTotalBytes: number;
}

type FilterType = 'all' | 'image' | 'file';

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const idx = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const value = bytes / Math.pow(1024, idx);
  return `${value >= 100 || idx === 0 ? value.toFixed(0) : value.toFixed(1)} ${units[idx]}`;
}

function formatDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat('zh-CN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

function getFileExt(name: string): string {
  const parts = name.split('.');
  if (parts.length < 2) return 'BIN';
  return parts[parts.length - 1].toUpperCase().slice(0, 6);
}

export default function GalleryClient({ initialItems, initialTotalBytes }: GalleryClientProps) {
  const prefersReducedMotion = useReducedMotion();

  const [items, setItems] = useState<MediaItem[]>(initialItems);
  const [totalBytes, setTotalBytes] = useState<number>(initialTotalBytes);
  const [filterType, setFilterType] = useState<FilterType>('all');
  const [activeCategory, setActiveCategory] = useState<string>('全部');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [hasLoadedEdge, setHasLoadedEdge] = useState<boolean>(initialItems.length > 0);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const [lightboxItem, setLightboxItem] = useState<MediaItem | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const fetchMedia = useCallback(async () => {
    setIsRefreshing(true);
    try {
      const resp = await fetch('/api/media', { cache: 'no-store' });
      if (!resp.ok) return;
      const data = (await resp.json()) as {
        ok: boolean;
        items?: MediaItem[];
        totalBytes?: number;
      };
      if (data.ok && Array.isArray(data.items)) {
        setItems(data.items);
        setTotalBytes(data.totalBytes ?? data.items.reduce((acc, item) => acc + item.size, 0));
      }
    } finally {
      setHasLoadedEdge(true);
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function syncMedia() {
      try {
        const resp = await fetch('/api/media', { cache: 'no-store' });
        if (!cancelled && resp.ok) {
          const data = (await resp.json()) as {
            ok: boolean;
            items?: MediaItem[];
            totalBytes?: number;
          };
          if (data.ok && Array.isArray(data.items)) {
            setItems(data.items);
            setTotalBytes(
              data.totalBytes ?? data.items.reduce((acc, item) => acc + item.size, 0)
            );
          }
        }
      } catch {
        // Keep initial SSR items if network fails
      } finally {
        if (!cancelled) {
          setHasLoadedEdge(true);
        }
      }
    }

    void syncMedia();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!lightboxItem) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setLightboxItem(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lightboxItem]);

  const categories = useMemo(() => {
    const unique = new Set<string>();
    for (const item of items) {
      if (item.category) unique.add(item.category);
    }
    return ['全部', ...Array.from(unique)];
  }, [items]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((item) => {
      if (filterType !== 'all' && item.kind !== filterType) return false;
      if (activeCategory !== '全部' && item.category !== activeCategory) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.originalName.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.caption.toLowerCase().includes(q)
      );
    });
  }, [items, filterType, activeCategory, searchQuery]);

  const handleCopyShareLink = async (item: MediaItem) => {
    try {
      const fullUrl = `${window.location.origin}${item.downloadUrl}`;
      await navigator.clipboard.writeText(fullUrl);
      setCopiedKey(item.key);
      window.setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      // Clipboard blocked
    }
  };

  return (
    <div id="top" className="min-h-screen flex flex-col bg-[#FAFAFA] text-zinc-950">
      {/* Top Bar Contract: 3 zones separated by gap-8 */}
      <header className="sticky top-0 z-30 bg-[#FAFAFA]/90 backdrop-blur-md border-b border-zinc-200">
        <div className="max-w-[1360px] mx-auto px-6 lg:px-10 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line Brand Wordmark */}
          <a
            href="#top"
            onClick={() => {
              setFilterType('all');
              setActiveCategory('全部');
              setSearchQuery('');
            }}
            className="font-display text-lg font-bold tracking-tight text-zinc-950 whitespace-nowrap shrink-0"
          >
            光影归档
          </a>

          {/* Zone 2: Clean Typography Filter Links */}
          <nav className="hidden md:flex items-center gap-7 text-sm font-medium">
            <button
              type="button"
              onClick={() => setFilterType('all')}
              className={`transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                filterType === 'all'
                  ? 'text-zinc-950 underline underline-offset-8 decoration-2 decoration-[#2563EB]'
                  : 'text-zinc-600 hover:text-zinc-950'
              }`}
            >
              全部作品
            </button>
            <button
              type="button"
              onClick={() => setFilterType('image')}
              className={`transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                filterType === 'image'
                  ? 'text-zinc-950 underline underline-offset-8 decoration-2 decoration-[#2563EB]'
                  : 'text-zinc-600 hover:text-zinc-950'
              }`}
            >
              高清影像
            </button>
            <button
              type="button"
              onClick={() => setFilterType('file')}
              className={`transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                filterType === 'file'
                  ? 'text-zinc-950 underline underline-offset-8 decoration-2 decoration-[#2563EB]'
                  : 'text-zinc-600 hover:text-zinc-950'
              }`}
            >
              文档附件
            </button>
          </nav>

          {/* Zone 3: 1 Primary Action */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => void fetchMedia()}
              disabled={isRefreshing}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-zinc-950 rounded-lg hover:bg-zinc-800 transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB]"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
              <span>{isRefreshing ? '同步中' : '刷新画廊'}</span>
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-[1360px] w-full mx-auto px-6 lg:px-10 py-10">
        {/* Clean Gallery Header & Controls */}
        <section aria-label="归档筛选与检索" className="pb-8 border-b border-zinc-200">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div>
              <h1
                className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-zinc-950"
                style={{ textWrap: 'balance' }}
              >
                公开影像与原件归档
              </h1>
              <p className="mt-2 text-xs text-zinc-500 font-mono-data">
                共 {items.length} 项文件 · 总体积 {formatBytes(totalBytes)} · 点击任意图片查看大图或下载原文件
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              {/* Mobile type tabs */}
              <div className="flex md:hidden items-center gap-1 p-1 bg-zinc-200/70 rounded-xl">
                <button
                  type="button"
                  onClick={() => setFilterType('all')}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    filterType === 'all' ? 'bg-white text-zinc-950 shadow-xs' : 'text-zinc-600'
                  }`}
                >
                  全部
                </button>
                <button
                  type="button"
                  onClick={() => setFilterType('image')}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    filterType === 'image' ? 'bg-white text-zinc-950 shadow-xs' : 'text-zinc-600'
                  }`}
                >
                  影像
                </button>
                <button
                  type="button"
                  onClick={() => setFilterType('file')}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    filterType === 'file' ? 'bg-white text-zinc-950 shadow-xs' : 'text-zinc-600'
                  }`}
                >
                  文件
                </button>
              </div>

              {categories.length > 2 && (
                <div className="flex flex-wrap items-center gap-1 p-1 bg-zinc-200/70 rounded-xl">
                  {categories.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setActiveCategory(cat)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                        activeCategory === cat
                          ? 'bg-white text-zinc-950 shadow-xs'
                          : 'text-zinc-600 hover:text-zinc-950'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              )}

              <div className="relative">
                <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="搜索标题、文件名或分类..."
                  aria-label="搜索归档文件"
                  className="pl-9 pr-3 py-2 text-xs bg-white border border-zinc-200 rounded-xl w-56 sm:w-64 text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:border-[#2563EB]"
                />
              </div>
            </div>
          </div>
        </section>

        {/* Gallery Grid */}
        <section aria-label="作品展示网格" className="pt-8">
          {!hasLoadedEdge && items.length === 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {[0, 1, 2].map((skeleton) => (
                <div
                  key={skeleton}
                  className="bg-white border border-zinc-200 rounded-2xl overflow-hidden animate-pulse"
                >
                  <div className="aspect-[4/3] bg-zinc-200" />
                  <div className="p-5 space-y-3">
                    <div className="h-3 w-32 bg-zinc-200 rounded" />
                    <div className="h-5 w-48 bg-zinc-200 rounded" />
                  </div>
                </div>
              ))}
            </div>
          ) : filteredItems.length === 0 ? (
            <div className="border border-zinc-200 rounded-2xl bg-white py-20 px-6 text-center">
              <FolderArchive className="w-8 h-8 text-zinc-400 mx-auto" />
              <h2 className="mt-4 text-base font-semibold text-zinc-900">暂无匹配的文件</h2>
              <p className="mt-1.5 text-sm text-zinc-500">
                {searchQuery || filterType !== 'all' || activeCategory !== '全部'
                  ? '请尝试清除搜索关键词或切换筛选条件。'
                  : '管理员上传图片或文件后，将自动在此处展示并提供下载。'}
              </p>
              {(searchQuery || filterType !== 'all' || activeCategory !== '全部') && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setFilterType('all');
                    setActiveCategory('全部');
                  }}
                  className="mt-5 px-4 py-2 text-xs font-medium text-zinc-900 bg-zinc-100 hover:bg-zinc-200 rounded-lg transition-colors cursor-pointer"
                >
                  显示全部内容
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredItems.map((item, idx) => {
                const isBentoLead = idx === 0 && filteredItems.length >= 4;
                const isImage = item.kind === 'image' && !failedImages[item.key];
                const ext = getFileExt(item.originalName);

                return (
                  <article
                    key={item.key}
                    className={`flex flex-col bg-white border border-zinc-200 rounded-2xl overflow-hidden transition-colors hover:border-zinc-300 ${
                      isBentoLead ? 'md:col-span-2' : ''
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setLightboxItem(item)}
                      className={`relative w-full overflow-hidden bg-zinc-100 text-left cursor-pointer group focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-[#2563EB] ${
                        isBentoLead ? 'aspect-[16/9]' : 'aspect-[4/3]'
                      }`}
                    >
                      {isImage ? (
                        <Image
                          src={item.url}
                          alt={item.title}
                          fill
                          sizes={
                            isBentoLead
                              ? '(max-width: 768px) 100vw, 66vw'
                              : '(max-width: 768px) 100vw, 33vw'
                          }
                          referrerPolicy="no-referrer"
                          onError={() =>
                            setFailedImages((prev) => ({
                              ...prev,
                              [item.key]: true,
                            }))
                          }
                          className="object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                        />
                      ) : (
                        <div className="w-full h-full flex flex-col items-center justify-center p-6 bg-zinc-50 text-zinc-700">
                          <FileText className="w-10 h-10 text-zinc-400" />
                          <span className="mt-3 font-mono-data text-sm font-semibold text-zinc-800">
                            {ext} 文件归档
                          </span>
                          <span className="mt-1 text-xs text-zinc-500 max-w-[260px] truncate">
                            {item.originalName}
                          </span>
                        </div>
                      )}
                    </button>

                    <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                      <div>
                        <div className="flex flex-wrap items-center gap-1.5 text-xs text-zinc-500 font-mono-data">
                          <span className="font-sans text-zinc-700 font-medium">{item.category}</span>
                          <span aria-hidden="true">·</span>
                          <span>{ext}</span>
                          <span aria-hidden="true">·</span>
                          <span>{formatBytes(item.size)}</span>
                          <span aria-hidden="true">·</span>
                          <span>{formatDate(item.uploadedAt)}</span>
                        </div>

                        <h2 className="mt-2 font-display text-lg font-semibold text-zinc-950 line-clamp-1">
                          {item.title}
                        </h2>

                        {item.caption && (
                          <p className="mt-1 text-sm text-zinc-600 line-clamp-2 leading-relaxed">
                            {item.caption}
                          </p>
                        )}
                      </div>

                      <div className="pt-3 border-t border-zinc-100 flex items-center justify-between gap-3">
                        <button
                          type="button"
                          onClick={() => setLightboxItem(item)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-zinc-700 hover:text-zinc-950 hover:bg-zinc-100 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
                        >
                          <Maximize2 className="w-3.5 h-3.5" />
                          <span>大图详情</span>
                        </button>

                        <a
                          href={item.downloadUrl}
                          download={item.originalName}
                          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB]"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>下载原文件</span>
                        </a>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </main>

      <footer className="border-t border-zinc-200 bg-white mt-12">
        <div className="max-w-[1360px] mx-auto px-6 lg:px-10 py-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-zinc-500">
          <span>光影归档 · 公开影像浏览与原件下载</span>
          <a href="#top" className="hover:text-zinc-900 transition-colors">
            返回顶部
          </a>
        </div>
      </footer>

      {/* Fullscreen Lightbox Modal */}
      <AnimatePresence>
        {lightboxItem && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: prefersReducedMotion ? 0 : 0.18 }}
            className="fixed inset-0 z-50 bg-zinc-950/90 backdrop-blur-sm flex items-center justify-center p-4 sm:p-8"
            onClick={() => setLightboxItem(null)}
            role="dialog"
            aria-modal="true"
            aria-label={lightboxItem.title}
          >
            <motion.div
              initial={prefersReducedMotion ? false : { opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={prefersReducedMotion ? undefined : { opacity: 0, scale: 0.98 }}
              transition={{ duration: prefersReducedMotion ? 0 : 0.18 }}
              onClick={(e) => e.stopPropagation()}
              className="relative w-full max-w-5xl bg-white rounded-2xl overflow-hidden border border-zinc-200 grid grid-cols-1 lg:grid-cols-12 max-h-[90vh]"
            >
              <button
                type="button"
                onClick={() => setLightboxItem(null)}
                aria-label="关闭大图预览"
                className="absolute top-4 right-4 z-10 w-10 h-10 rounded-full bg-zinc-950/80 text-white hover:bg-zinc-950 flex items-center justify-center cursor-pointer transition-colors"
              >
                <X className="w-4 h-4" />
              </button>

              <div className="lg:col-span-8 relative bg-zinc-950 flex items-center justify-center min-h-[320px] sm:min-h-[460px] lg:min-h-[540px] max-h-[60vh] lg:max-h-[90vh] overflow-hidden">
                {lightboxItem.kind === 'image' && !failedImages[lightboxItem.key] ? (
                  <Image
                    src={lightboxItem.url}
                    alt={lightboxItem.title}
                    fill
                    sizes="(max-width: 1024px) 100vw, 66vw"
                    referrerPolicy="no-referrer"
                    className="object-contain p-2"
                  />
                ) : (
                  <div className="p-10 text-center text-zinc-200 flex flex-col items-center">
                    <ImageIcon className="w-12 h-12 text-zinc-500" />
                    <p className="mt-4 font-mono-data text-sm">{lightboxItem.originalName}</p>
                    <p className="mt-1 text-xs text-zinc-400">
                      {lightboxItem.contentType} · {formatBytes(lightboxItem.size)}
                    </p>
                  </div>
                )}
              </div>

              <div className="lg:col-span-4 p-6 sm:p-7 flex flex-col justify-between bg-white overflow-y-auto">
                <div>
                  <p className="text-xs text-zinc-500 font-mono-data">
                    {lightboxItem.category} · {getFileExt(lightboxItem.originalName)}
                  </p>
                  <h3 className="mt-2 font-display text-xl font-bold text-zinc-950">
                    {lightboxItem.title}
                  </h3>
                  {lightboxItem.caption && (
                    <p className="mt-3 text-sm text-zinc-600 leading-relaxed">{lightboxItem.caption}</p>
                  )}

                  <dl className="mt-6 pt-5 border-t border-zinc-200 space-y-3 text-xs">
                    <div className="flex justify-between gap-4">
                      <dt className="text-zinc-500">原始文件名</dt>
                      <dd className="font-mono-data text-zinc-900 truncate max-w-[180px]">
                        {lightboxItem.originalName}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-4">
                      <dt className="text-zinc-500">文件体积</dt>
                      <dd className="font-mono-data text-zinc-900">{formatBytes(lightboxItem.size)}</dd>
                    </div>
                    <div className="flex justify-between gap-4">
                      <dt className="text-zinc-500">发布时间</dt>
                      <dd className="font-mono-data text-zinc-900">{formatDate(lightboxItem.uploadedAt)}</dd>
                    </div>
                  </dl>
                </div>

                <div className="mt-8 space-y-2.5">
                  <a
                    href={lightboxItem.downloadUrl}
                    download={lightboxItem.originalName}
                    className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-xl transition-colors"
                  >
                    <Download className="w-4 h-4" />
                    <span>下载原始文件 ({formatBytes(lightboxItem.size)})</span>
                  </a>
                  <button
                    type="button"
                    onClick={() => void handleCopyShareLink(lightboxItem)}
                    className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 text-xs font-medium text-zinc-700 bg-zinc-100 hover:bg-zinc-200 rounded-xl transition-colors cursor-pointer"
                  >
                    {copiedKey === lightboxItem.key ? (
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    <span>
                      {copiedKey === lightboxItem.key ? '已复制直链下载地址' : '复制直链下载地址'}
                    </span>
                  </button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
