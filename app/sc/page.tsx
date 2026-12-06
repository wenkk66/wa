'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  ArrowLeft,
  Check,
  CheckCircle2,
  Copy,
  Download,
  Edit3,
  ExternalLink,
  FolderArchive,
  Link2,
  Lock,
  LogOut,
  Package,
  RefreshCw,
  Search,
  ShieldCheck,
  Smartphone,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { MediaItem } from '@/lib/storage';

const PRESET_CATEGORIES = [
  'Root与面具工具',
  '小米/红米(Xiaomi)',
  '华为/荣耀(Huawei)',
  'OPPO/一加/真我',
  'vivo/iQOO(Vivo)',
  '三星/谷歌/通用ADB',
  '远程控制(向日葵/ToDesk/RustDesk)',
  '官方线刷与救砖包',
];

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
  const cst = new Date(date.getTime() + 8 * 60 * 60 * 1000);
  const y = cst.getUTCFullYear();
  const m = String(cst.getUTCMonth() + 1).padStart(2, '0');
  const d = String(cst.getUTCDate()).padStart(2, '0');
  const hh = String(cst.getUTCHours()).padStart(2, '0');
  const mm = String(cst.getUTCMinutes()).padStart(2, '0');
  return `${y}/${m}/${d} ${hh}:${mm}`;
}

export default function AdminScPage() {
  const [token, setToken] = useState<string>('');
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  const [isCheckingAuth, setIsCheckingAuth] = useState<boolean>(true);

  // Login form state
  const [passcode, setPasscode] = useState<string>('');
  const [loginError, setLoginError] = useState<string>('');
  const [isLoggingIn, setIsLoggingIn] = useState<boolean>(false);

  // Active tab in admin console
  const [activeTab, setActiveTab] = useState<'upload' | 'link' | 'banner' | 'items'>('upload');

  // Media list & site banner
  const [items, setItems] = useState<MediaItem[]>([]);
  const [bannerTitle, setBannerTitle] = useState<string>('');
  const [bannerSubtitle, setBannerSubtitle] = useState<string>('');
  const [isLoadingItems, setIsLoadingItems] = useState<boolean>(false);
  const [isSavingBanner, setIsSavingBanner] = useState<boolean>(false);

  // File Upload state
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploadTitle, setUploadTitle] = useState<string>('');
  const [uploadCategory, setUploadCategory] = useState<string>('Root与面具工具');
  const [customCategory, setCustomCategory] = useState<string>('');
  const [uploadCaption, setUploadCaption] = useState<string>('');
  const [uploadProgress, setUploadProgress] = useState<number>(0);
  const [isUploading, setIsUploading] = useState<boolean>(false);
  const [uploadSuccessMsg, setUploadSuccessMsg] = useState<string>('');
  const [uploadErrorMsg, setUploadErrorMsg] = useState<string>('');

  // Link Form state
  const [linkUrl, setLinkUrl] = useState<string>('');
  const [linkTitle, setLinkTitle] = useState<string>('');
  const [linkCategory, setLinkCategory] = useState<string>('Root与面具工具');
  const [linkCustomCategory, setLinkCustomCategory] = useState<string>('');
  const [linkCaption, setLinkCaption] = useState<string>('');
  const [isSubmittingLink, setIsSubmittingLink] = useState<boolean>(false);
  const [linkSuccessMsg, setLinkSuccessMsg] = useState<string>('');
  const [linkErrorMsg, setLinkErrorMsg] = useState<string>('');

  // Banner status msg
  const [bannerMsg, setBannerMsg] = useState<{ text: string; type: 'success' | 'error' } | null>(null);

  // Filter & Search in items list
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [filterCategory, setFilterCategory] = useState<string>('全部');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Edit item modal state
  const [editingItem, setEditingItem] = useState<MediaItem | null>(null);
  const [editTitle, setEditTitle] = useState<string>('');
  const [editCategory, setEditCategory] = useState<string>('');
  const [editCaption, setEditCaption] = useState<string>('');
  const [editExternalUrl, setEditExternalUrl] = useState<string>('');
  const [isSavingEdit, setIsSavingEdit] = useState<boolean>(false);
  const [editError, setEditError] = useState<string>('');

  // Check stored token on mount
  useEffect(() => {
    let cancelled = false;

    async function verifyStoredToken() {
      const stored = localStorage.getItem('admin_token');
      if (!stored) {
        if (!cancelled) {
          setIsCheckingAuth(false);
        }
        return;
      }

      try {
        const resp = await fetch('/api/admin/auth', {
          headers: { Authorization: `Bearer ${stored}` },
        });
        const data = (await resp.json()) as { ok: boolean; authenticated?: boolean };
        if (!cancelled) {
          if (resp.ok && data.authenticated) {
            setToken(stored);
            setIsAuthenticated(true);
          } else {
            localStorage.removeItem('admin_token');
          }
        }
      } catch {
        // Network error
      } finally {
        if (!cancelled) {
          setIsCheckingAuth(false);
        }
      }
    }

    void verifyStoredToken();
    return () => {
      cancelled = true;
    };
  }, []);

  // Fetch items & banner when authenticated
  const loadDashboardData = useCallback(async () => {
    setIsLoadingItems(true);
    try {
      const [mediaResp, bannerResp] = await Promise.all([
        fetch('/api/media', { cache: 'no-store' }),
        fetch('/api/banner', { cache: 'no-store' }),
      ]);

      if (mediaResp.ok) {
        const mediaData = (await mediaResp.json()) as { ok: boolean; items?: MediaItem[] };
        if (mediaData.ok && Array.isArray(mediaData.items)) {
          setItems(mediaData.items);
        }
      }

      if (bannerResp.ok) {
        const bannerData = (await bannerResp.json()) as {
          ok: boolean;
          banner?: { title: string; subtitle: string };
        };
        if (bannerData.ok && bannerData.banner) {
          setBannerTitle(bannerData.banner.title || '');
          setBannerSubtitle(bannerData.banner.subtitle || '');
        }
      }
    } finally {
      setIsLoadingItems(false);
    }
  }, []);

  useEffect(() => {
    if (!isAuthenticated) return;
    let cancelled = false;

    async function loadInitial() {
      try {
        const [mediaResp, bannerResp] = await Promise.all([
          fetch('/api/media', { cache: 'no-store' }),
          fetch('/api/banner', { cache: 'no-store' }),
        ]);

        if (!cancelled) {
          if (mediaResp.ok) {
            const mediaData = (await mediaResp.json()) as { ok: boolean; items?: MediaItem[] };
            if (mediaData.ok && Array.isArray(mediaData.items)) {
              setItems(mediaData.items);
            }
          }

          if (bannerResp.ok) {
            const bannerData = (await bannerResp.json()) as {
              ok: boolean;
              banner?: { title: string; subtitle: string };
            };
            if (bannerData.ok && bannerData.banner) {
              setBannerTitle(bannerData.banner.title || '');
              setBannerSubtitle(bannerData.banner.subtitle || '');
            }
          }
        }
      } catch {
        // Network error
      }
    }

    void loadInitial();
    return () => {
      cancelled = true;
    };
  }, [isAuthenticated]);

  // Handle Login
  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!passcode.trim()) {
      setLoginError('请输入管理员密码。');
      return;
    }

    setIsLoggingIn(true);
    setLoginError('');

    try {
      const resp = await fetch('/api/admin/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passcode: passcode.trim() }),
      });
      const data = (await resp.json()) as { ok: boolean; token?: string; error?: string };

      if (!resp.ok || !data.ok || !data.token) {
        setLoginError(data.error || '密码验证失败，请重试。');
        return;
      }

      localStorage.setItem('admin_token', data.token);
      setToken(data.token);
      setIsAuthenticated(true);
      setPasscode('');
    } catch {
      setLoginError('请求失败，请检查网络连接。');
    } finally {
      setIsLoggingIn(false);
    }
  };

  // Handle Logout
  const handleLogout = () => {
    localStorage.removeItem('admin_token');
    setToken('');
    setIsAuthenticated(false);
  };

  // Handle File Upload with XMLHttpRequest to show live progress
  const handleFileUpload = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFile) {
      setUploadErrorMsg('请选择需要上传的文件。');
      return;
    }

    const finalCategory =
      uploadCategory === '自定义' ? customCategory.trim() || '其他' : uploadCategory;
    const finalTitle = uploadTitle.trim() || selectedFile.name;

    setIsUploading(true);
    setUploadProgress(0);
    setUploadErrorMsg('');
    setUploadSuccessMsg('');

    const formData = new FormData();
    formData.append('file', selectedFile);
    formData.append('title', finalTitle);
    formData.append('category', finalCategory);
    if (uploadCaption.trim()) {
      formData.append('caption', uploadCaption.trim());
    }

    const xhr = new XMLHttpRequest();
    xhr.open('POST', '/api/media');
    xhr.setRequestHeader('Authorization', `Bearer ${token}`);

    xhr.upload.onprogress = (evt) => {
      if (evt.lengthComputable) {
        const percent = Math.round((evt.loaded / evt.total) * 100);
        setUploadProgress(percent);
      }
    };

    xhr.onload = () => {
      setIsUploading(false);
      try {
        const data = JSON.parse(xhr.responseText) as {
          ok: boolean;
          error?: string;
          item?: MediaItem;
        };
        if (xhr.status >= 200 && xhr.status < 300 && data.ok) {
          setUploadSuccessMsg(`✅ 文件「${finalTitle}」上传成功！已实时展示在网站前端。`);
          setSelectedFile(null);
          setUploadTitle('');
          setUploadCaption('');
          setCustomCategory('');
          void loadDashboardData();
        } else {
          setUploadErrorMsg(data.error || `上传失败 (HTTP ${xhr.status})`);
        }
      } catch {
        setUploadErrorMsg(`服务器响应异常 (HTTP ${xhr.status})`);
      }
    };

    xhr.onerror = () => {
      setIsUploading(false);
      setUploadErrorMsg('上传网络中断，请检查网络连接后重试。');
    };

    xhr.send(formData);
  };

  // Handle Link Submission
  const handleLinkSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!linkUrl.trim()) {
      setLinkErrorMsg('请输入下载外链 URL。');
      return;
    }

    const finalCategory =
      linkCategory === '自定义' ? linkCustomCategory.trim() || '驱动链接' : linkCategory;
    const finalTitle = linkTitle.trim() || linkUrl.trim();

    setIsSubmittingLink(true);
    setLinkErrorMsg('');
    setLinkSuccessMsg('');

    try {
      const resp = await fetch('/api/media', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          externalUrl: linkUrl.trim(),
          title: finalTitle,
          category: finalCategory,
          caption: linkCaption.trim(),
        }),
      });

      const data = (await resp.json()) as { ok: boolean; error?: string };
      if (!resp.ok || !data.ok) {
        setLinkErrorMsg(data.error || '添加链接失败。');
        return;
      }

      setLinkSuccessMsg(`✅ 驱动/下载链接「${finalTitle}」已成功保存并展示在前端页面！`);
      setLinkUrl('');
      setLinkTitle('');
      setLinkCaption('');
      setLinkCustomCategory('');
      void loadDashboardData();
    } catch {
      setLinkErrorMsg('请求失败，请检查网络连接。');
    } finally {
      setIsSubmittingLink(false);
    }
  };

  // Handle Banner Save
  const handleSaveBanner = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSavingBanner(true);
    setBannerMsg(null);

    try {
      const resp = await fetch('/api/banner', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          title: bannerTitle.trim(),
          subtitle: bannerSubtitle.trim(),
        }),
      });
      const data = (await resp.json()) as { ok: boolean; error?: string };

      if (resp.ok && data.ok) {
        setBannerMsg({ text: '✅ 页面横幅标题与副标题已保存成功！', type: 'success' });
      } else {
        setBannerMsg({ text: data.error || '保存失败。', type: 'error' });
      }
    } catch {
      setBannerMsg({ text: '保存失败，请检查网络连接。', type: 'error' });
    } finally {
      setIsSavingBanner(false);
    }
  };

  // Handle Delete
  const handleDeleteItem = async (key: string, name: string) => {
    if (!window.confirm(`确定要删除资源「${name}」吗？删除后前端将不再展示。`)) {
      return;
    }

    try {
      const resp = await fetch(`/api/media/${encodeURIComponent(key)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = (await resp.json()) as { ok: boolean; error?: string };
      if (resp.ok && data.ok) {
        setItems((prev) => prev.filter((it) => it.key !== key));
      } else {
        alert(data.error || '删除失败。');
      }
    } catch {
      alert('请求超时或网络错误。');
    }
  };

  // Open Edit Modal
  const openEditModal = (item: MediaItem) => {
    setEditingItem(item);
    setEditTitle(item.title);
    setEditCategory(item.category);
    setEditCaption(item.caption);
    setEditExternalUrl(item.externalUrl || '');
    setEditError('');
  };

  // Save Edit
  const handleSaveEdit = async () => {
    if (!editingItem) return;
    setIsSavingEdit(true);
    setEditError('');

    try {
      const resp = await fetch(`/api/media/${encodeURIComponent(editingItem.key)}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          title: editTitle.trim(),
          category: editCategory.trim(),
          caption: editCaption.trim(),
          ...(editingItem.kind === 'link' ? { externalUrl: editExternalUrl.trim() } : {}),
        }),
      });

      const data = (await resp.json()) as { ok: boolean; item?: MediaItem; error?: string };
      if (resp.ok && data.ok && data.item) {
        setItems((prev) =>
          prev.map((it) => (it.key === editingItem.key ? (data.item as MediaItem) : it))
        );
        setEditingItem(null);
      } else {
        setEditError(data.error || '保存修改失败。');
      }
    } catch {
      setEditError('网络请求失败。');
    } finally {
      setIsSavingEdit(false);
    }
  };

  // Copy link
  const handleCopyLink = async (item: MediaItem) => {
    try {
      const fullUrl = item.externalUrl || `${window.location.origin}${item.downloadUrl}`;
      await navigator.clipboard.writeText(fullUrl);
      setCopiedKey(item.key);
      window.setTimeout(() => setCopiedKey(null), 1600);
    } catch {
      // blocked
    }
  };

  // Filtered items
  const filteredItems = items.filter((item) => {
    if (filterCategory !== '全部' && item.category !== filterCategory) return false;
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      item.title.toLowerCase().includes(q) ||
      item.originalName.toLowerCase().includes(q) ||
      item.category.toLowerCase().includes(q) ||
      item.caption.toLowerCase().includes(q) ||
      (item.externalUrl || '').toLowerCase().includes(q)
    );
  });

  const categoriesSet = Array.from(new Set(['全部', ...items.map((i) => i.category)]));

  if (isCheckingAuth) {
    return (
      <div className="min-h-screen bg-[#050505] text-zinc-100 flex items-center justify-center p-4">
        <div className="flex items-center gap-2.5 text-zinc-400 text-sm">
          <RefreshCw className="w-4 h-4 animate-spin text-[#F2B705]" />
          <span>正在检查管理员身份凭据...</span>
        </div>
      </div>
    );
  }

  // Login Screen
  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-[#050505] text-zinc-100 flex flex-col justify-center items-center p-4">
        <div className="w-full max-w-md bg-[#0D0D10] border border-zinc-800 rounded-2xl p-6 sm:p-8 shadow-2xl">
          <div className="flex items-center justify-between pb-4 border-b border-zinc-800">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-[#F2B705]/30 flex items-center justify-center text-[#F2B705]">
                <Lock className="w-5 h-5" />
              </div>
              <div>
                <h1 className="font-display text-lg font-semibold text-zinc-50">
                  管理员安全访问 (/sc)
                </h1>
                <p className="text-xs text-zinc-400">安卓 Root 与驱动下载管理后台</p>
              </div>
            </div>
            <Link
              href="/"
              className="text-xs text-zinc-400 hover:text-zinc-200 inline-flex items-center gap-1 transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>首页</span>
            </Link>
          </div>

          <form onSubmit={handleLogin} className="mt-6 space-y-4">
            <div>
              <label htmlFor="passcode-input" className="block text-xs font-medium text-zinc-300 mb-1.5">
                管理员密码 (ADMIN_PASSCODE)
              </label>
              <div className="relative">
                <input
                  id="passcode-input"
                  type="password"
                  value={passcode}
                  onChange={(e) => setPasscode(e.target.value)}
                  placeholder="请输入后台管理员密码..."
                  autoFocus
                  className="w-full px-3.5 py-2.5 text-sm bg-zinc-900 border border-zinc-700/80 rounded-xl text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-[#F2B705]"
                />
              </div>
              <p className="mt-2 text-[11px] text-zinc-500 leading-relaxed">
                提示：密码由环境变量 <code className="text-amber-400 font-mono">ADMIN_PASSCODE</code> 设定，或在首次未设置密码时认领。
              </p>
            </div>

            {loginError && (
              <div className="p-3 rounded-xl bg-red-950/40 border border-red-800/60 text-xs text-red-300 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 text-red-400" />
                <span>{loginError}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={isLoggingIn}
              className="w-full py-2.5 px-4 bg-[#F2B705] hover:bg-[#fbbf24] text-zinc-950 font-semibold text-sm rounded-xl transition-colors cursor-pointer flex items-center justify-center gap-2 disabled:opacity-60"
            >
              {isLoggingIn ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>验证中...</span>
                </>
              ) : (
                <>
                  <ShieldCheck className="w-4 h-4" />
                  <span>解锁进入管理后台</span>
                </>
              )}
            </button>
          </form>
        </div>
      </div>
    );
  }

  // Authenticated Admin Console
  return (
    <div className="min-h-screen bg-[#050505] text-zinc-50 flex flex-col">
      {/* Top Navbar */}
      <header className="border-b border-zinc-800/80 bg-[#0D0D10]/80 backdrop-blur-md sticky top-0 z-40">
        <div className="max-w-5xl w-full mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-xs text-zinc-400 hover:text-zinc-100 transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>网站首页</span>
            </Link>
            <span className="text-zinc-700">|</span>
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold px-2 py-0.5 rounded bg-amber-500/10 border border-[#F2B705]/40 text-[#F2B705]">
                /sc
              </span>
              <span className="text-xs sm:text-sm font-medium text-zinc-200">管理控制台</span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => void loadDashboardData()}
              disabled={isLoadingItems}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-zinc-300 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 rounded-lg transition-colors cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoadingItems ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">刷新</span>
            </button>

            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-red-400 bg-red-950/20 hover:bg-red-950/40 border border-red-800/40 rounded-lg transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>退出</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Container */}
      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-6 space-y-6">
        {/* Navigation Tabs */}
        <div className="flex flex-wrap gap-2 border-b border-zinc-800 pb-3">
          <button
            type="button"
            onClick={() => setActiveTab('upload')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-medium transition-colors cursor-pointer ${
              activeTab === 'upload'
                ? 'bg-[#F2B705] text-zinc-950 font-semibold shadow-md'
                : 'text-zinc-400 hover:text-zinc-100 bg-zinc-900 border border-zinc-800'
            }`}
          >
            <Upload className="w-4 h-4" />
            <span>直接上传大文件</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('link')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-medium transition-colors cursor-pointer ${
              activeTab === 'link'
                ? 'bg-[#F2B705] text-zinc-950 font-semibold shadow-md'
                : 'text-zinc-400 hover:text-zinc-100 bg-zinc-900 border border-zinc-800'
            }`}
          >
            <Link2 className="w-4 h-4" />
            <span>添加下载外链</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('banner')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-medium transition-colors cursor-pointer ${
              activeTab === 'banner'
                ? 'bg-[#F2B705] text-zinc-950 font-semibold shadow-md'
                : 'text-zinc-400 hover:text-zinc-100 bg-zinc-900 border border-zinc-800'
            }`}
          >
            <Edit3 className="w-4 h-4" />
            <span>页面横幅设置</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('items')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-medium transition-colors cursor-pointer ${
              activeTab === 'items'
                ? 'bg-[#F2B705] text-zinc-950 font-semibold shadow-md'
                : 'text-zinc-400 hover:text-zinc-100 bg-zinc-900 border border-zinc-800'
            }`}
          >
            <Package className="w-4 h-4" />
            <span>已发布资源管理 ({items.length})</span>
          </button>
        </div>

        {/* TAB 1: DIRECT FILE UPLOAD */}
        {activeTab === 'upload' && (
          <div className="bg-[#0D0D10] border border-zinc-800 rounded-2xl p-6 sm:p-8 space-y-6">
            <div>
              <h2 className="text-base sm:text-lg font-semibold text-zinc-50 flex items-center gap-2">
                <Upload className="w-5 h-5 text-[#F2B705]" />
                <span>直接上传大文件 (支持 APK / 刷机包 / 驱动压缩包)</span>
              </h2>
              <p className="mt-1 text-xs text-zinc-400">
                绕过 Telegram 官方 20MB 下载限制，通过浏览器直传至存储空间并在前端页面即刻展示。
              </p>
            </div>

            <form onSubmit={handleFileUpload} className="space-y-5">
              {/* Dropzone */}
              <div
                className={`border-2 border-dashed rounded-2xl p-6 text-center transition-colors cursor-pointer ${
                  selectedFile
                    ? 'border-[#F2B705] bg-amber-500/5'
                    : 'border-zinc-700/80 hover:border-zinc-500 bg-zinc-900/50'
                }`}
                onClick={() => document.getElementById('admin-file-picker')?.click()}
              >
                <input
                  id="admin-file-picker"
                  type="file"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) {
                      setSelectedFile(f);
                      if (!uploadTitle.trim()) {
                        setUploadTitle(f.name.replace(/\.[^/.]+$/, ''));
                      }
                    }
                  }}
                />
                {selectedFile ? (
                  <div className="space-y-2">
                    <CheckCircle2 className="w-8 h-8 text-[#F2B705] mx-auto" />
                    <p className="text-sm font-medium text-zinc-100">{selectedFile.name}</p>
                    <p className="text-xs text-zinc-400 font-mono-data">
                      {formatBytes(selectedFile.size)} · {selectedFile.type || '二进制文件'}
                    </p>
                    <p className="text-[11px] text-zinc-500">点击可重新选择文件</p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <Upload className="w-8 h-8 text-zinc-500 mx-auto" />
                    <p className="text-sm font-medium text-zinc-200">点击选择或拖拽文件到此处</p>
                    <p className="text-xs text-zinc-500">
                      支持 APK、ZIP、7Z、RAR、EXE、IMG、TAR 等任意格式文件
                    </p>
                  </div>
                )}
              </div>

              {/* Title & Category Inputs */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                    前端显示名称 / 标题 *
                  </label>
                  <input
                    type="text"
                    value={uploadTitle}
                    onChange={(e) => setUploadTitle(e.target.value)}
                    placeholder="如：Magisk 27.0 官方面具APK"
                    className="w-full px-3.5 py-2 text-xs bg-zinc-900 border border-zinc-700/80 rounded-xl text-zinc-100 focus:outline-none focus:border-[#F2B705]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                    品牌分类板块 *
                  </label>
                  <select
                    value={uploadCategory}
                    onChange={(e) => setUploadCategory(e.target.value)}
                    className="w-full px-3.5 py-2 text-xs bg-zinc-900 border border-zinc-700/80 rounded-xl text-zinc-100 focus:outline-none focus:border-[#F2B705]"
                  >
                    {PRESET_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                    <option value="自定义">✏️ 自定义品牌分类...</option>
                  </select>
                </div>
              </div>

              {uploadCategory === '自定义' && (
                <div>
                  <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                    自定义分类名称
                  </label>
                  <input
                    type="text"
                    value={customCategory}
                    onChange={(e) => setCustomCategory(e.target.value)}
                    placeholder="如：联想/摩托罗拉驱动"
                    className="w-full px-3.5 py-2 text-xs bg-zinc-900 border border-zinc-700/80 rounded-xl text-zinc-100 focus:outline-none focus:border-[#F2B705]"
                  />
                </div>
              )}

              {/* Caption */}
              <div>
                <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                  资源说明 / 备注 (可选)
                </label>
                <textarea
                  value={uploadCaption}
                  onChange={(e) => setUploadCaption(e.target.value)}
                  placeholder="如：适用安卓12~14，包含最新版面具模块支持及ROOT授权环境..."
                  rows={2}
                  className="w-full px-3.5 py-2 text-xs bg-zinc-900 border border-zinc-700/80 rounded-xl text-zinc-100 focus:outline-none focus:border-[#F2B705]"
                />
              </div>

              {/* Upload Progress */}
              {isUploading && (
                <div className="space-y-2">
                  <div className="flex justify-between text-xs font-mono-data text-zinc-400">
                    <span>正在上传至存储空间...</span>
                    <span>{uploadProgress}%</span>
                  </div>
                  <div className="w-full h-2 bg-zinc-800 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#F2B705] transition-all duration-150"
                      style={{ width: `${uploadProgress}%` }}
                    />
                  </div>
                </div>
              )}

              {uploadSuccessMsg && (
                <div className="p-3.5 rounded-xl bg-emerald-950/40 border border-emerald-800/60 text-xs text-emerald-300 flex items-center gap-2">
                  <Check className="w-4 h-4 shrink-0 text-emerald-400" />
                  <span>{uploadSuccessMsg}</span>
                </div>
              )}

              {uploadErrorMsg && (
                <div className="p-3.5 rounded-xl bg-red-950/40 border border-red-800/60 text-xs text-red-300 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 text-red-400" />
                  <span>{uploadErrorMsg}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={isUploading || !selectedFile}
                className="w-full py-2.5 px-4 bg-[#F2B705] hover:bg-[#fbbf24] text-zinc-950 font-semibold text-xs sm:text-sm rounded-xl transition-colors cursor-pointer flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {isUploading ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>上传中 ({uploadProgress}%)...</span>
                  </>
                ) : (
                  <>
                    <Upload className="w-4 h-4" />
                    <span>确认上传并发布到网站</span>
                  </>
                )}
              </button>
            </form>
          </div>
        )}

        {/* TAB 2: ADD EXTERNAL LINK */}
        {activeTab === 'link' && (
          <div className="bg-[#0D0D10] border border-zinc-800 rounded-2xl p-6 sm:p-8 space-y-6">
            <div>
              <h2 className="text-base sm:text-lg font-semibold text-zinc-50 flex items-center gap-2">
                <Link2 className="w-5 h-5 text-[#F2B705]" />
                <span>添加下载外链 (网盘/官方驱动链接/大体积ROM)</span>
              </h2>
              <p className="mt-1 text-xs text-zinc-400">
                适用于几百 MB 或数 GB 的官方完整线刷包、123网盘、蓝奏云、夸克等外部资源。
              </p>
            </div>

            <form onSubmit={handleLinkSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                  下载链接 URL (http:// 或 https://) *
                </label>
                <input
                  type="url"
                  value={linkUrl}
                  onChange={(e) => setLinkUrl(e.target.value)}
                  placeholder="https://www.123pan.com/s/xxxxxx 或官方驱动直链"
                  className="w-full px-3.5 py-2 text-xs bg-zinc-900 border border-zinc-700/80 rounded-xl text-zinc-100 focus:outline-none focus:border-[#F2B705]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                    显示名称 / 标题 * (标题可直接作为超链接展示)
                  </label>
                  <input
                    type="text"
                    value={linkTitle}
                    onChange={(e) => setLinkTitle(e.target.value)}
                    placeholder="如：小米官方线刷驱动合集"
                    className="w-full px-3.5 py-2 text-xs bg-zinc-900 border border-zinc-700/80 rounded-xl text-zinc-100 focus:outline-none focus:border-[#F2B705]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                    品牌分类板块 *
                  </label>
                  <select
                    value={linkCategory}
                    onChange={(e) => setLinkCategory(e.target.value)}
                    className="w-full px-3.5 py-2 text-xs bg-zinc-900 border border-zinc-700/80 rounded-xl text-zinc-100 focus:outline-none focus:border-[#F2B705]"
                  >
                    {PRESET_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                    <option value="自定义">✏️ 自定义品牌分类...</option>
                  </select>
                </div>
              </div>

              {linkCategory === '自定义' && (
                <div>
                  <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                    自定义分类名称
                  </label>
                  <input
                    type="text"
                    value={linkCustomCategory}
                    onChange={(e) => setLinkCustomCategory(e.target.value)}
                    placeholder="如：三星救砖包"
                    className="w-full px-3.5 py-2 text-xs bg-zinc-900 border border-zinc-700/80 rounded-xl text-zinc-100 focus:outline-none focus:border-[#F2B705]"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                  说明 / 提取码 (可选)
                </label>
                <textarea
                  value={linkCaption}
                  onChange={(e) => setLinkCaption(e.target.value)}
                  placeholder="如：提取码：8888，解压密码见压缩包内说明..."
                  rows={2}
                  className="w-full px-3.5 py-2 text-xs bg-zinc-900 border border-zinc-700/80 rounded-xl text-zinc-100 focus:outline-none focus:border-[#F2B705]"
                />
              </div>

              {linkSuccessMsg && (
                <div className="p-3.5 rounded-xl bg-emerald-950/40 border border-emerald-800/60 text-xs text-emerald-300 flex items-center gap-2">
                  <Check className="w-4 h-4 shrink-0 text-emerald-400" />
                  <span>{linkSuccessMsg}</span>
                </div>
              )}

              {linkErrorMsg && (
                <div className="p-3.5 rounded-xl bg-red-950/40 border border-red-800/60 text-xs text-red-300 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 text-red-400" />
                  <span>{linkErrorMsg}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={isSubmittingLink || !linkUrl.trim()}
                className="w-full py-2.5 px-4 bg-[#F2B705] hover:bg-[#fbbf24] text-zinc-950 font-semibold text-xs sm:text-sm rounded-xl transition-colors cursor-pointer flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {isSubmittingLink ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>保存中...</span>
                  </>
                ) : (
                  <>
                    <Link2 className="w-4 h-4" />
                    <span>保存外链并展示在前端</span>
                  </>
                )}
              </button>
            </form>
          </div>
        )}

        {/* TAB 3: BANNER SETTINGS */}
        {activeTab === 'banner' && (
          <div className="bg-[#0D0D10] border border-zinc-800 rounded-2xl p-6 sm:p-8 space-y-6">
            <div>
              <h2 className="text-base sm:text-lg font-semibold text-zinc-50 flex items-center gap-2">
                <Edit3 className="w-5 h-5 text-[#F2B705]" />
                <span>页面横幅标题与副标题设置</span>
              </h2>
              <p className="mt-1 text-xs text-zinc-400">
                可随时自定义网站顶部主标题和副标题。支持中文与个性化描述。
              </p>
            </div>

            <form onSubmit={handleSaveBanner} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                  页面横幅主标题
                </label>
                <input
                  type="text"
                  value={bannerTitle}
                  onChange={(e) => setBannerTitle(e.target.value)}
                  placeholder="如：安卓 Root 与国产品牌手机驱动下载站"
                  className="w-full px-3.5 py-2.5 text-xs sm:text-sm bg-zinc-900 border border-zinc-700/80 rounded-xl text-zinc-100 focus:outline-none focus:border-[#F2B705]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                  页面副标题 (可选)
                </label>
                <input
                  type="text"
                  value={bannerSubtitle}
                  onChange={(e) => setBannerSubtitle(e.target.value)}
                  placeholder="如：提供小米、华为、OPPO、vivo官方线刷驱动及远程控制工具下载"
                  className="w-full px-3.5 py-2.5 text-xs sm:text-sm bg-zinc-900 border border-zinc-700/80 rounded-xl text-zinc-100 focus:outline-none focus:border-[#F2B705]"
                />
              </div>

              {bannerMsg && (
                <div
                  className={`p-3.5 rounded-xl border text-xs flex items-center gap-2 ${
                    bannerMsg.type === 'success'
                      ? 'bg-emerald-950/40 border-emerald-800/60 text-emerald-300'
                      : 'bg-red-950/40 border-red-800/60 text-red-300'
                  }`}
                >
                  {bannerMsg.type === 'success' ? (
                    <Check className="w-4 h-4 shrink-0 text-emerald-400" />
                  ) : (
                    <AlertCircle className="w-4 h-4 shrink-0 text-red-400" />
                  )}
                  <span>{bannerMsg.text}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={isSavingBanner}
                className="py-2.5 px-6 bg-[#F2B705] hover:bg-[#fbbf24] text-zinc-950 font-semibold text-xs sm:text-sm rounded-xl transition-colors cursor-pointer flex items-center justify-center gap-2 disabled:opacity-60"
              >
                {isSavingBanner ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>保存中...</span>
                  </>
                ) : (
                  <>
                    <Check className="w-4 h-4" />
                    <span>保存横幅设置</span>
                  </>
                )}
              </button>
            </form>
          </div>
        )}

        {/* TAB 4: RESOURCE MANAGEMENT LIST */}
        {activeTab === 'items' && (
          <div className="bg-[#0D0D10] border border-zinc-800 rounded-2xl p-6 sm:p-8 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-base sm:text-lg font-semibold text-zinc-50 flex items-center gap-2">
                  <Package className="w-5 h-5 text-[#F2B705]" />
                  <span>已发布资源管理 ({items.length})</span>
                </h2>
                <p className="mt-1 text-xs text-zinc-400">
                  支持在线修改标题、更改品牌板块分类、修改下载外链或直接删除。
                </p>
              </div>

              <div className="relative w-full sm:w-60">
                <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="搜索资源名称..."
                  className="w-full pl-9 pr-3 py-1.5 text-xs bg-zinc-900 border border-zinc-700/80 rounded-xl text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-[#F2B705]"
                />
              </div>
            </div>

            {/* Category Filter */}
            {categoriesSet.length > 1 && (
              <div className="flex flex-wrap gap-1.5 pt-2">
                {categoriesSet.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setFilterCategory(cat)}
                    className={`px-3 py-1 text-xs rounded-lg transition-colors cursor-pointer ${
                      filterCategory === cat
                        ? 'bg-[#F2B705] text-zinc-950 font-semibold'
                        : 'bg-zinc-900 border border-zinc-800 text-zinc-300 hover:text-zinc-100'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            )}

            {filteredItems.length === 0 ? (
              <div className="py-12 text-center text-zinc-500 text-xs">
                <FolderArchive className="w-8 h-8 mx-auto mb-2 opacity-50" />
                <span>暂无符合条件的资源，可通过上方「直接上传大文件」或「添加下载外链」发布。</span>
              </div>
            ) : (
              <div className="divide-y divide-zinc-800/80 border border-zinc-800 rounded-xl overflow-hidden">
                {filteredItems.map((item) => {
                  const isLink = item.kind === 'link';
                  const extUrl = item.externalUrl;
                  const finalDownloadUrl = isLink && extUrl ? extUrl : item.downloadUrl;

                  return (
                    <div
                      key={item.key}
                      className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-zinc-900/40 transition-colors"
                    >
                      <div className="flex items-start gap-3 min-w-0 flex-1">
                        <div className="w-9 h-9 rounded-lg bg-zinc-900 border border-zinc-800 flex items-center justify-center shrink-0 mt-0.5">
                          {isLink ? (
                            <Link2 className="w-4 h-4 text-[#F2B705]" />
                          ) : (
                            <Package className="w-4 h-4 text-zinc-300" />
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-medium text-zinc-100 truncate max-w-full">
                              {item.title}
                            </span>
                            <span className="text-[11px] px-2 py-0.5 rounded bg-zinc-900 border border-zinc-800 text-zinc-300 shrink-0">
                              {item.category}
                            </span>
                          </div>
                          <p className="mt-1 text-xs text-zinc-500 font-mono-data truncate">
                            {isLink
                              ? `外链 · ${item.originalName} · ${formatDate(item.uploadedAt)}`
                              : `${formatBytes(item.size)} · ${item.originalName} · ${formatDate(item.uploadedAt)}`}
                          </p>
                          {item.caption && (
                            <p className="mt-1 text-xs text-zinc-400 truncate">{item.caption}</p>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                        <button
                          type="button"
                          onClick={() => void handleCopyLink(item)}
                          title="复制下载链接"
                          className="p-2 text-zinc-400 hover:text-zinc-100 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 rounded-lg transition-colors cursor-pointer"
                        >
                          {copiedKey === item.key ? (
                            <Check className="w-3.5 h-3.5 text-emerald-400" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={() => openEditModal(item)}
                          className="px-2.5 py-1.5 text-xs text-zinc-200 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 rounded-lg transition-colors cursor-pointer inline-flex items-center gap-1"
                        >
                          <Edit3 className="w-3 h-3 text-[#F2B705]" />
                          <span>编辑</span>
                        </button>

                        {isLink && extUrl ? (
                          <a
                            href={extUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="px-2.5 py-1.5 text-xs font-semibold text-zinc-950 bg-[#F2B705] hover:bg-[#fbbf24] rounded-lg transition-colors inline-flex items-center gap-1"
                          >
                            <ExternalLink className="w-3 h-3" />
                            <span>前往</span>
                          </a>
                        ) : (
                          <a
                            href={finalDownloadUrl}
                            download={item.originalName}
                            className="px-2.5 py-1.5 text-xs font-semibold text-zinc-950 bg-[#F2B705] hover:bg-[#fbbf24] rounded-lg transition-colors inline-flex items-center gap-1"
                          >
                            <Download className="w-3 h-3" />
                            <span>下载</span>
                          </a>
                        )}

                        <button
                          type="button"
                          onClick={() => void handleDeleteItem(item.key, item.title)}
                          className="p-2 text-red-400 hover:text-red-300 bg-red-950/20 hover:bg-red-950/40 border border-red-800/40 rounded-lg transition-colors cursor-pointer"
                          title="删除资源"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </main>

      {/* Edit Modal */}
      {editingItem && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="relative w-full max-w-lg bg-[#0D0D10] border border-zinc-800 rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-zinc-800">
              <h3 className="text-sm sm:text-base font-semibold text-zinc-100 flex items-center gap-2">
                <Edit3 className="w-4 h-4 text-[#F2B705]" />
                <span>编辑资源信息</span>
              </h3>
              <button
                type="button"
                onClick={() => setEditingItem(null)}
                className="w-7 h-7 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-400 hover:text-zinc-100 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-zinc-400 mb-1">显示名称</label>
                <input
                  type="text"
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-zinc-900 border border-zinc-700/80 rounded-xl text-zinc-100 focus:outline-none focus:border-[#F2B705]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-400 mb-1">品牌分类板块</label>
                <input
                  type="text"
                  value={editCategory}
                  onChange={(e) => setEditCategory(e.target.value)}
                  placeholder="如：小米/红米(Xiaomi)"
                  className="w-full px-3 py-2 text-xs bg-zinc-900 border border-zinc-700/80 rounded-xl text-zinc-100 focus:outline-none focus:border-[#F2B705]"
                />
              </div>

              {editingItem.kind === 'link' && (
                <div>
                  <label className="block text-xs font-medium text-zinc-400 mb-1">
                    下载外链 URL (http:// 或 https://)
                  </label>
                  <input
                    type="url"
                    value={editExternalUrl}
                    onChange={(e) => setEditExternalUrl(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-zinc-900 border border-zinc-700/80 rounded-xl text-zinc-100 focus:outline-none focus:border-[#F2B705]"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-zinc-400 mb-1">说明文本</label>
                <textarea
                  value={editCaption}
                  onChange={(e) => setEditCaption(e.target.value)}
                  rows={2}
                  className="w-full px-3 py-2 text-xs bg-zinc-900 border border-zinc-700/80 rounded-xl text-zinc-100 focus:outline-none focus:border-[#F2B705]"
                />
              </div>

              {editError && (
                <p className="text-xs text-red-400 flex items-center gap-1.5">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>{editError}</span>
                </p>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-zinc-800">
              <button
                type="button"
                onClick={() => setEditingItem(null)}
                className="px-3.5 py-1.5 text-xs text-zinc-400 hover:text-zinc-200 bg-zinc-900 rounded-lg transition-colors cursor-pointer"
              >
                取消
              </button>
              <button
                type="button"
                onClick={() => void handleSaveEdit()}
                disabled={isSavingEdit}
                className="px-4 py-1.5 text-xs font-semibold text-zinc-950 bg-[#F2B705] hover:bg-[#fbbf24] rounded-lg transition-colors cursor-pointer disabled:opacity-60"
              >
                {isSavingEdit ? '保存中...' : '保存修改'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
