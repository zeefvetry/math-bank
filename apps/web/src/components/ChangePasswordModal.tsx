import { Modal } from '../pages/admin/shared';
import { ChangePasswordForm } from './ChangePasswordForm';

export function ChangePasswordModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  if (!open) return null;
  return (
    <Modal
      title="修改密码"
      subtitle="修改后其他设备上的登录会失效，当前设备保持登录。"
      onClose={onClose}
      widthClass="max-w-md"
    >
      <ChangePasswordForm />
    </Modal>
  );
}
