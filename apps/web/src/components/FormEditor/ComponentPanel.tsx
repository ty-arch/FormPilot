import type { FormField } from '../../types/form';
import createField from '../../utils/createField';

const compList: Array<{ type: FormField['type']; label: string }> = [
  {
    type: 'input',
    label: '输入框',
  },
  {
    type: 'select',
    label: '选择器',
  },
  {
    type: 'date',
    label: '日期选择器',
  },
];

interface ComponentPanelProps {
  onAddFormField: (field: FormField) => void;
}

export default function ComponentPanel({ onAddFormField }: ComponentPanelProps) {
  return (
    <aside className="editor-panel library">
      <h2>组件库</h2>
      {compList.map(({ type, label }) => (
        <button
          key={type}
          type="button"
          onClick={() => {
            onAddFormField(createField(type));
          }}
        >
          <span aria-hidden="true">{{ input: 'T', select: '⌄', date: '日' }[type]}</span>
          {label}
        </button>
      ))}
    </aside>
  );
}
