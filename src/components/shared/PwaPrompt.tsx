import { useEffect } from 'react';
import { registerSW } from 'virtual:pwa-register';
import { toast } from 'sonner';

export function PwaPrompt() {
  useEffect(() => {
    const updateSW = registerSW({
      immediate: true,
      onNeedRefresh() {
        toast.info('Đã có phiên bản mới của EV Master!', {
          description: 'Nhấn cập nhật để tải giao diện & tính năng mới nhất.',
          duration: Infinity,
          action: {
            label: 'Cập nhật ngay',
            onClick: () => updateSW(true)
          }
        });
      },
      onOfflineReady() {
        toast.success('EV Master đã sẵn sàng hoạt động ngoại tuyến (PWA).', {
          duration: 3000
        });
      }
    });
  }, []);

  return null;
}
