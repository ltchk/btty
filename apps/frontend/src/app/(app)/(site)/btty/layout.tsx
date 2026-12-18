import { BttyShell } from '@gitroom/frontend/components/btty/ui';
export default function Layout({ children }: { children: React.ReactNode }) {
  return <BttyShell>{children}</BttyShell>;
}
