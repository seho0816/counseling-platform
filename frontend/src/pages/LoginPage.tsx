import { useEffect, useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { HOME_PATH } from '../auth/paths';
import { checkServer } from '../api/healthApi';
import { InvalidCredentialsError } from '../api/authApi';
import { ApiError, describeApiError } from '../api/http';
import Brand from '../components/Brand';

type Tab = 'counselor' | 'admin' | 'client';

const TABS: Array<{ id: Tab; label: string }> = [
  { id: 'counselor', label: '상담사' },
  { id: 'client', label: '내담자' },
  { id: 'admin', label: '기관 관리자' },
];

/** 로그인 실패 문구: 비밀번호 오류는 그대로, 서버·보안 토큰 문제는 다음 행동을 알려준다. */
/** 로그인 실패 문구. 계정 정보가 틀린 경우와 사용 중지된 계정은 서버가 구분해 주지 않으므로 한 문구로 안내한다. */
const LOGIN_FAIL_COUNSELOR =
  '입력한 계정 정보가 올바르지 않거나 현재 이용할 수 없는 계정입니다.\n계정이 비활성화된 경우 기관 관리자에게 문의해 주세요.';
const LOGIN_FAIL_ADMIN =
  '입력한 계정 정보가 올바르지 않거나 현재 이용할 수 없는 계정입니다.\n관리자 계정 이용에 문제가 지속되면 시스템 운영 담당자에게 문의해 주세요.';

function describeLoginError(err: unknown, tab: Tab): string {
  if (err instanceof InvalidCredentialsError) return tab === 'admin' ? LOGIN_FAIL_ADMIN : LOGIN_FAIL_COUNSELOR;
  if (err instanceof ApiError) return describeApiError(err, '로그인하지 못했어요.');
  return err instanceof Error ? err.message : '로그인하지 못했어요. 잠시 후 다시 시도해 주세요.';
}

export default function LoginPage() {
  const { user, status, loginStaff, enterClient } = useAuth();
  const location = useLocation();

  const [tab, setTab] = useState<Tab>('counselor');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [alias, setAlias] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [server, setServer] = useState<'checking' | 'waking' | 'ok' | 'down'>('checking');

  // GET /api/health 로 서버가 켜져 있는지 확인한다. 배포 서버가 잠들어 있으면 깨어날 때까지 5초 간격으로 다시 확인한다(최대 약 1분).
  useEffect(() => {
    let cancelled = false;
    (async () => {
      for (let attempt = 0; attempt < 6; attempt += 1) {
        const result = await checkServer();
        if (cancelled) return;
        if (result === 'ok') {
          setServer('ok');
          return;
        }
        if (attempt === 5) break;
        setServer('waking');
        await new Promise((resolve) => setTimeout(resolve, 5000));
        if (cancelled) return;
      }
      setServer('down');
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // 서버 세션을 확인하는 동안에는 로그인 폼을 보여주지 않는다.
  if (status === 'loading') {
    return (
      <main className="center-screen" role="status">
        <p className="muted">로그인 상태를 확인하는 중이에요.</p>
      </main>
    );
  }

  // 이미 로그인했거나 방금 로그인했다면 역할에 맞는 첫 화면으로 보낸다.
  if (user) {
    const home = HOME_PATH[user.role];
    const base = `/${home.split('/')[1]}`; // 예: /admin, /counselor, /client
    const from = (location.state as { from?: string } | null)?.from;
    return <Navigate to={from && from.startsWith(base) ? from : home} replace />;
  }

  const selectTab = (next: Tab) => {
    setTab(next);
    setError('');
    setPassword('');
  };

  const handleStaffSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) {
      setError('이메일과 비밀번호를 모두 입력해 주세요.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      await loginStaff(email, password, tab as 'counselor' | 'admin');
    } catch (err) {
      setError(describeLoginError(err, tab));
      setBusy(false);
    }
  };

  const handleClientSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    await enterClient(alias);
  };


  return (
    <div className="login">
      <section className="login__intro" aria-label="서비스 소개">
        <Brand to="/login" />
        <div className="login__headline">
          <h1>상담 기록은 간편하게, 신청 전 안내는 친절하게</h1>
          <p>AI는 상담을 대신하지 않고 안내와 기록 요약만 도와요. 요약은 상담사가 확인한 뒤에만 저장돼요.</p>
        </div>
        <dl className="login__roles">
          <div>
            <dt>상담사</dt>
            <dd>담당 사례의 기록을 요약하고 사례 상태를 관리해요.</dd>
          </div>
          <div>
            <dt>내담자</dt>
            <dd>기관과 프로그램을 안내받고 상담 신청을 준비해요.</dd>
          </div>
          <div>
            <dt>기관 관리자</dt>
            <dd>계정, 권한, 접근 기록을 확인해요.</dd>
          </div>
        </dl>
      </section>

      <section className="login__panel" aria-label="로그인">
        <div className="login__card">
          <div className="tabs" role="tablist" aria-label="이용 유형">
            {TABS.map((t) => (
              <button
                key={t.id}
                id={`tab-${t.id}`}
                type="button"
                role="tab"
                className="tab"
                aria-selected={tab === t.id}
                aria-controls="login-form"
                onClick={() => selectTab(t.id)}
              >
                {t.label}
              </button>
            ))}
          </div>

          {tab === 'client' ? (
            <form id="login-form" className="form" role="tabpanel" aria-labelledby="tab-client" onSubmit={handleClientSubmit}>
              <p>내담자는 비밀번호 없이 신청 링크로 들어와요. 입력한 이름은 가명으로만 쓰여요.</p>
              <div className="field">
                <label className="field__label" htmlFor="alias">
                  사용할 이름(가명)
                </label>
                <input
                  id="alias"
                  className="field__input"
                  autoComplete="off"
                  placeholder="예: 하늘"
                  value={alias}
                  onChange={(e) => setAlias(e.target.value)}
                />
                <span className="field__hint">비워 두면 &lsquo;방문자&rsquo;로 들어가요.</span>
              </div>
              <button type="submit" className="btn btn--primary" disabled={busy}>
                {busy ? '입장하는 중이에요' : '상담 신청 시작하기'}
              </button>
            </form>
          ) : (
            <form
              id="login-form"
              className="form"
              role="tabpanel"
              aria-labelledby={`tab-${tab}`}
              onSubmit={handleStaffSubmit}
              noValidate
            >
              <div className="field">
                <label className="field__label" htmlFor="email">
                  이메일
                </label>
                <input
                  id="email"
                  type="email"
                  className="field__input"
                  autoComplete="username"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
              <div className="field">
                <label className="field__label" htmlFor="password">
                  비밀번호
                </label>
                <input
                  id="password"
                  type="password"
                  className="field__input"
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </div>

              {error ? (
                <p className="form-error" role="alert">
                  {error}
                </p>
              ) : null}

              <button type="submit" className="btn btn--primary" disabled={busy}>
                {busy ? '로그인하는 중이에요' : '로그인'}
              </button>

              {import.meta.env.DEV ? (
                <p className="dev-hint">
                  <span>개발용 안내</span>
                  <span>Spring Boot(localhost:8080)에 등록된 계정으로 로그인해요. 비밀번호는 팀에서 따로 전달받으세요.</span>
                </p>
              ) : null}
            </form>
          )}

          <p className="field__hint">
            상담을 받고 싶으신가요? 로그인 없이 <Link to="/apply">상담 신청</Link>을 할 수 있어요.
          </p>

          <p className="field__hint" role="status">
            서버 상태:{' '}
            {server === 'checking'
              ? '확인하는 중이에요'
              : server === 'waking'
                ? '서버가 깨어나는 중일 수 있어요. 잠시만 기다려 주세요(최대 1분).'
                : server === 'ok'
                  ? '연결됨'
                  : `연결되지 않았어요. 잠시 뒤 새로고침해 주세요.${import.meta.env.DEV ? ' 개발 중이라면 Spring Boot(localhost:8080)가 켜져 있는지 확인해 주세요.' : ''}`}
          </p>
        </div>
      </section>
    </div>
  );
}
