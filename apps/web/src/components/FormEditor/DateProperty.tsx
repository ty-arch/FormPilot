import { useState } from 'react';
import type { ChangeProperty, EditableField } from '../../types/form';

type DatePropertyProps = EditableField<'date'> & {
  onChange: ChangeProperty<'date'>;
};

export default function DateProperty({ min, max, onChange }: DatePropertyProps) {
  const [notice, setNotice] = useState('');

  const handleChange = (key: 'min' | 'max', input: HTMLInputElement) => {
    if (input.validity.badInput) return;
    if (!input.validity.valid || input.value.length > 10) {
      setNotice('未保存此次修改。请使用四位年份，最小日期不能晚于最大日期。');
      return;
    }
    setNotice('');
    onChange(key, input.value || undefined);
  };

  return (
    <>
      <label htmlFor="editor-date-min">最小日期</label>
      <input
        id="editor-date-min"
        type="date"
        value={min ?? ''}
        max={max}
        onChange={(e) => handleChange('min', e.currentTarget)}
      />
      <label htmlFor="editor-date-max">最大日期</label>
      <input
        id="editor-date-max"
        type="date"
        value={max ?? ''}
        min={min}
        onChange={(e) => handleChange('max', e.currentTarget)}
      />
      {notice && (
        <p className="schema-form__error" role="alert">
          {notice}
        </p>
      )}
    </>
  );
}
