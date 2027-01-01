import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { Button, Input, Modal, Empty, Alert } from 'antd';
import {
  PlusOutlined,
  SearchOutlined,
  ArrowRightOutlined,
  FileTextOutlined,
} from '@ant-design/icons';
import { readingClubConfig } from '../schemas/readingClub';
import { loadDraft, schemaKey, type LocalDraft } from '../utils/loadDraft';

function listDrafts() {
  const ids = new Set<string>();
  try {
    for (const key of Object.keys(localStorage)) {
      const id = /^formpilot:schema:(.+):v[23]$/.exec(key)?.[1];
      if (id && !/^perf-\d+$/.test(id)) ids.add(id);
    }
  } catch {
    return null;
  }
  ids.add(readingClubConfig.id);
  return Array.from(ids, (id) => {
    const initial =
      id === readingClubConfig.id ? readingClubConfig : { id, title: '未命名表单', fields: [] };
    const draft = loadDraft(initial);
    if (draft.status !== 'ready')
      return { id, title: '待恢复 · ' + id, count: null, status: '检查本地数据' };
    return {
      id,
      title: draft.schema.title,
      count: draft.schema.fields.length,
      status: draft.dirty
        ? '待同步'
        : draft.confirmedVersion
          ? '本地版本 v' + draft.confirmedVersion
          : '示例',
    };
  });
}
export default function Workspace() {
  const [items, setItems] = useState(listDrafts);
  const [search, setSearch] = useState('');
  const [title, setTitle] = useState('');
  const [open, setOpen] = useState(false);
  const [error, setError] = useState('');
  const navigate = useNavigate();
  useEffect(() => {
    const refresh = () => setItems(listDrafts());
    window.addEventListener('storage', refresh);
    window.addEventListener('pageshow', refresh);
    return () => {
      window.removeEventListener('storage', refresh);
      window.removeEventListener('pageshow', refresh);
    };
  }, []);
  function create() {
    if (!title.trim()) return;
    try {
      const id = crypto.randomUUID();
      const draft: LocalDraft = {
        schema: { id, title: title.trim(), fields: [] },
        dirty: true,
        confirmedVersion: 0,
      };
      localStorage.setItem(schemaKey(id), JSON.stringify(draft));
      navigate('/editor/' + id);
    } catch {
      setError('新建失败，请检查浏览器存储权限和可用空间。');
    }
  }
  const filtered = items?.filter((item) =>
    item.title.toLowerCase().includes(search.trim().toLowerCase()),
  );
  return (
    <>
      <section className="fp-intro">
        <div>
          <small>FORMPILOT / WORKSPACE</small>
          <h1>我的表单</h1>
          <p>继续编辑此浏览器中的草稿，或从空白表单开始。</p>
        </div>
        <Button
          type="primary"
          icon={<PlusOutlined />}
          onClick={() => {
            setOpen(true);
            setError('');
            setTitle('');
          }}
        >
          新建表单
        </Button>
      </section>
      <section className="fp-toolbar">
        <h2>
          全部表单 <span>{filtered?.length ?? 0}</span>
        </h2>
        <Input
          prefix={<SearchOutlined />}
          allowClear
          placeholder="搜索表单标题"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </section>
      {!items ? (
        <Alert type="warning" title="无法读取浏览器存储，请检查权限后刷新。" />
      ) : filtered?.length ? (
        <div className="fp-cards">
          {filtered.map((item) => (
            <Link key={item.id} to={'/editor/' + encodeURIComponent(item.id)}>
              <div>
                <FileTextOutlined />
                <small>{item.status}</small>
              </div>
              <h3>{item.title}</h3>
              <div>
                {item.count === null ? '查看恢复选项' : item.count + ' 个字段'}
                <ArrowRightOutlined />
              </div>
            </Link>
          ))}
        </div>
      ) : (
        <Empty description="没有匹配的表单" />
      )}
      <Modal
        title="新建表单"
        open={open}
        onCancel={() => setOpen(false)}
        onOk={create}
        okText="创建并编辑"
        okButtonProps={{ disabled: !title.trim() }}
      >
        <Input
          aria-label="表单标题"
          placeholder="请输入表单标题"
          value={title}
          maxLength={100}
          showCount
          onChange={(e) => setTitle(e.target.value)}
          onPressEnter={(e) => {
            if (!e.nativeEvent.isComposing) create();
          }}
        />
        {error && <p role="alert">{error}</p>}
      </Modal>
    </>
  );
}
