import type { ChangeProperty } from '../../types/form';

interface InputPropertyProps {
  placeholder?: string;
  maxLength?: number;
  onChange: ChangeProperty<'input'>;
}

export default function InputProperty({ placeholder, maxLength, onChange }: InputPropertyProps) {
  const handleChangeMaxlength = (e: React.ChangeEvent<HTMLInputElement, HTMLInputElement>) => {
    let isNumberRight = true;
    const num = Number(e.currentTarget.value);
    if (e.currentTarget.value) {
      if (!Number.isInteger(num) || num <= 0) {
        isNumberRight = false;
      }
    } else {
      isNumberRight = false;
    }
    onChange('maxLength', isNumberRight ? num : undefined);
  };
  return (
    <>
      <label htmlFor="editor-placeholder">占位提示</label>
      <input
        id="editor-placeholder"
        type="text"
        value={placeholder ?? ''}
        onChange={(e) => onChange('placeholder', e.currentTarget.value)}
      />

      <label htmlFor="editor-max-length">最大长度</label>
      <input
        id="editor-max-length"
        type="number"
        placeholder="不限制"
        value={maxLength ?? ''}
        min={1}
        step={1}
        onChange={handleChangeMaxlength}
      />
    </>
  );
}
