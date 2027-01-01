import { Button, ConfigProvider, Form, Input, Result } from 'antd';
import zhCN from 'antd/locale/zh_CN';
import { Link, Routes, Route } from 'react-router';
import Workspace from './Workspace';
function Account({ register = false }: { register?: boolean }) {
  const title = register ? '注册' : '登录';
  return (
    <section className="fp-account">
      <h1>{title} FormPilot</h1>
      <p>界面演示 · 暂未接入账号服务，请勿输入真实密码。</p>
      <Form layout="vertical" autoComplete="off" disabled>
        <Form.Item label="邮箱">
          <Input placeholder="name@example.com" />
        </Form.Item>
        <Form.Item label="密码">
          <Input.Password placeholder="至少 8 位字符" />
        </Form.Item>
        {register && (
          <Form.Item label="确认密码">
            <Input.Password />
          </Form.Item>
        )}
        <Button block type="primary">
          {title}（暂未开放）
        </Button>
      </Form>
      <Link to={register ? '/login' : '/register'}>
        {register ? '已有账号，去登录' : '创建账号'}
      </Link>
    </section>
  );
}
export default function Admin() {
  return (
    <ConfigProvider
      locale={zhCN}
      theme={{
        token: {
          colorPrimary: '#4f46d8',
          borderRadius: 10,
          controlHeight: 42,
          colorText: '#202440',
          fontFamily: 'system-ui, Microsoft YaHei, sans-serif',
        },
      }}
    >
      <div className="fp-admin">
        <header>
          <nav>
            <Link className="schema-form__brand" to="/">
              FormPilot
            </Link>
            <Link to="/workspace">工作台</Link>
            <Link to="/demo">体验填写</Link>
            <Link to="/login">登录</Link>
          </nav>
        </header>
        <main>
          <Routes>
            <Route path="/" element={<Workspace />} />
            <Route path="/workspace" element={<Workspace />} />
            <Route path="/login" element={<Account />} />
            <Route path="/register" element={<Account register />} />
            <Route
              path="*"
              element={
                <Result
                  status="404"
                  title="404"
                  subTitle="没有找到这个页面"
                  extra={<Link to="/">返回工作台</Link>}
                />
              }
            />
          </Routes>
        </main>
      </div>
    </ConfigProvider>
  );
}
