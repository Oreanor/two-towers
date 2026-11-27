import Button from './Button';

type Props = {
  cancelLabel: string;
  confirmLabel: string;
  onCancel: () => void;
  onConfirm: () => void;
  confirmVariant?: 'primary' | 'danger';
};

export default function ModalActions({
  cancelLabel,
  confirmLabel,
  onCancel,
  onConfirm,
  confirmVariant = 'primary',
}: Props) {
  return (
    <div className="flex w-full gap-2.5">
      <Button variant="ghost" className="flex-1" onClick={onCancel}>
        {cancelLabel}
      </Button>
      <Button variant={confirmVariant} className="flex-1" onClick={onConfirm}>
        {confirmLabel}
      </Button>
    </div>
  );
}
