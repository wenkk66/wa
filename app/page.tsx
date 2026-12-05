import GalleryClient from '@/components/GalleryClient';
import { listMediaItems } from '@/lib/storage';

export default async function HomePage() {
  const isCloudflarePages = process.env.CLOUDFLARE_PAGES === '1';

  if (isCloudflarePages) {
    return <GalleryClient initialItems={[]} initialTotalBytes={0} />;
  }

  const { items, totalBytes } = await listMediaItems();

  return <GalleryClient initialItems={items} initialTotalBytes={totalBytes} />;
}
