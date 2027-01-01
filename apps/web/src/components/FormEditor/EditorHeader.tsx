interface EditorHeaderProps {
  title: string;
  isPreview: boolean;
  onChangePreview: () => void;
}

export default function EditorHeader({ title, isPreview, onChangePreview }: EditorHeaderProps) {
  return (
    <header className="editor-bar">
      <a href="/workspace" aria-label="返回工作台" style={{ textDecoration: 'none' }}>
        <strong className="schema-form__brand">FormPilot</strong>
      </a>
      <span>{title}</span>
      <button type="button" onClick={onChangePreview}>
        {isPreview ? '返回编辑' : '预览表单'}
      </button>
    </header>
  );
}
