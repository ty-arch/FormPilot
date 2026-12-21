import { Profiler } from 'react';
import FormEditor from './components/FormEditor';
import { readingClubConfig } from './schemas/readingClub';
import type { FormSchema } from './types/form';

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
  return <FormEditor key={readingClubConfig.id} initialSchema={readingClubConfig} />;
}
