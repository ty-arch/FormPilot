import { useState } from 'react';
import type { ChangeProperty, SelectOption } from '../../types/form';
import { createOption } from '../../utils/createField';

interface SelectPropertyProps {
  dropdown?: boolean;
  options: SelectOption[];
  placeholder?: string;
  onChange: ChangeProperty<'select'>;
}

export default function SelectProperty({
  dropdown = true,
  options,
  placeholder,
  onChange,
}: SelectPropertyProps) {
  const [draft, setDraft] = useState<SelectOption | null>(null);

  const handleRename = (value: string, label: string) => {
    if (
      !label.trim() ||
      options.some((item) => item.value !== value && item.label.trim() === label.trim())
    ) {
      setDraft({ value, label });
      return;
    }
    setDraft(null);
    onChange(
      'options',
      options.map((item) => (item.value === value ? { ...item, label } : item)),
    );
  };

  const handleAdd = () => {
    const labels = new Set(options.map((item) => item.label.trim()));
    let index = options.length + 1;
    while (labels.has(`选项 ${index}`)) index++;
    onChange('options', [...options, createOption(`选项 ${index}`)]);
  };

  const handleDelete = (value: string) => {
    if (options.length <= 1) return;
    onChange(
      'options',
      options.filter((item) => item.value !== value),
    );
  };

  return (
    <>
      {dropdown && (
        <>
          <label htmlFor="editor-select-placeholder">占位提示</label>
          <input
            id="editor-select-placeholder"
            value={placeholder ?? ''}
            onChange={(e) => onChange('placeholder', e.currentTarget.value)}
          />
        </>
      )}
      <fieldset className="option-list">
        <legend>{dropdown ? '下拉选项' : '选项'}</legend>
        {options.map(({ value, label }, index) => (
          <div key={value} className="option-row">
            <input
              aria-label={`选项 ${index + 1}`}
              value={draft?.value === value ? draft.label : label}
              aria-invalid={draft?.value === value}
              onChange={(e) => handleRename(value, e.currentTarget.value)}
              onBlur={() => setDraft(null)}
            />
            <button
              type="button"
              aria-label={`删除选项 ${index + 1}`}
              disabled={options.length <= 1}
              onClick={() => handleDelete(value)}
            >
              删除
            </button>
          </div>
        ))}
        {draft && (
          <p className="schema-form__error" role="alert">
            名称不能为空或重复，离开输入框将恢复上次有效名称。
          </p>
        )}
        {options.length === 1 && <p>至少保留一个选项</p>}
        <button type="button" className="option-add" onClick={handleAdd}>
          ＋ 添加选项
        </button>
      </fieldset>
    </>
  );
}
