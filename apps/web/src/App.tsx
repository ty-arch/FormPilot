import { Component, lazy, Suspense, Profiler } from 'react';
import { BrowserRouter, Routes, Route, useParams, Link } from 'react-router';
import './pages/pages.css';
import FormEditor from './components/FormEditor';
import { readingClubConfig } from './schemas/readingClub';
import type { FormSchema } from './types/form';

function createPages() {
  return {
    Admin: lazy(() => import('./pages/Admin')),
    PublicForm: lazy(() => import('./pages/PublicForm')),
  };
}

// React.lazy 会缓存失败的 Promise。仅在用户主动重试时更换组件引用。
class PageRoutes extends Component {
  state = { failed: false, ...createPages() };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    const { failed, Admin, PublicForm } = this.state;
    if (failed) {
      return (
        <main className="fp-center">
          <h1>页面加载失败</h1>
          <p role="alert">请检查网络后重试。如果网站刚刚更新，请刷新以获取最新版本。</p>
          <div className="fp-recovery-actions">
            <button onClick={() => this.setState({ failed: false, ...createPages() })}>重试</button>
            <button onClick={() => window.location.reload()}>刷新页面</button>
          </div>
        </main>
      );
    }
    return (
      <Suspense fallback={<p className="fp-center">正在加载…</p>}>
        <Routes>
          <Route path="/editor/:formId" element={<EditorPage />} />
          <Route path="/f/:formId" element={<PublicForm />} />
          <Route path="/demo" element={<PublicForm demo />} />
          <Route path="*" element={<Admin />} />
        </Routes>
      </Suspense>
    );
  }
}

function EditorPage() {
  const { formId } = useParams();
  if (!formId || !formId.trim()) return <Link to="/">返回工作台</Link>;
  return (
    <FormEditor
      key={formId}
      initialSchema={
        formId === readingClubConfig.id
          ? readingClubConfig
          : { id: formId, title: '未命名表单', fields: [] }
      }
    />
  );
}

const size = import.meta.env.DEV ? Number(new URLSearchParams(location.search).get('perf')) : 0;
const sample: FormSchema | null = [100, 500, 1000].includes(size)
  ? {
      id: `perf-${size}`,
      title: `性能实验 · ${size} 个字段`,
      fields: Array.from({ length: size }, (_, i) => ({
        id: `sample-${i + 1}`,
        type: 'input' as const,
        label: `测试字段 ${i + 1}`,
        placeholder: '请输入内容',
        required: false,
      })),
    }
  : null;

export default function App() {
  if (import.meta.env.DEV && sample) {
    return (
      <Profiler
        id="FormEditor"
        onRender={(_, phase, duration, __, start) => {
          performance.measure(`FormEditor · ${phase}`, { start, duration });
        }}
      >
        <FormEditor initialSchema={sample} />
      </Profiler>
    );
  }
  return (
    <BrowserRouter>
      <PageRoutes />
    </BrowserRouter>
  );
}
