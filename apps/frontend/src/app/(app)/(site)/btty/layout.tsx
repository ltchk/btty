import { BttyShell } from '@gitroom/frontend/components/btty/shell';
export default function Layout({ children }: { children: React.ReactNode }) {
  return <BttyShell>{children}</BttyShell>;
}
