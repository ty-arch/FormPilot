interface EditorHeaderProps {
  title: string;
  isPreview: boolean;
  onChangePreview: () => void;
}

export default function EditorHeader({ title, isPreview, onChangePreview }: EditorHeaderProps) {
  return (
    <header className="editor-bar">
      <strong className="schema-form__brand">FormPilot</strong>
      <span>{title}</span>
      <button type="button" onClick={onChangePreview}>
        {isPreview ? '返回编辑' : '预览表单'}
      </button>
    </header>
  );
}
