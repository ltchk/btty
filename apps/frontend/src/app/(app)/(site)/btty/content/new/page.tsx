import { SocialEditor } from '@gitroom/frontend/components/btty/content-editor';
export const metadata = { title: 'Создать публикацию · Бэтти' };
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ format?: string }>;
}) {
  const { format } = await searchParams;
  return <SocialEditor initialFormat={format} />;
}
