import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { parseError } from '../api/client';
import FormField from '../components/FormField';
import planeImg from '../assets/hero/plane-cutout.webp';
import planeBackImg from '../assets/hero/plane-depth-cutout.webp';

const FEATURES = [
  'Track every role from wishlist to offer',
  'Get reminded before a follow-up slips',
  'See your response rate at a glance',
];

// Sample rows shown in the hero card, so visitors see what the app does before signing up.
const PREVIEW = [
  { company: 'Atlassian', role: 'Frontend Intern', status: 'applied' },
  { company: 'Stripe', role: 'SWE Intern', status: 'interview' },
  { company: 'Zerodha', role: 'Backend Intern', status: 'offer' },
];

/**
 * Subtle mouse parallax: every child of `rootRef` with a `data-depth` attribute moves
 * against the pointer, more for larger depths. Uses the CSS `translate` property so it
 * doesn't clash with `transform` in the entrance animations.
 * Skipped on touch screens and when the user prefers reduced motion.
 */
function useParallax(rootRef) {
  useEffect(() => {
    const root = rootRef.current;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
    const fine = window.matchMedia('(pointer: fine)');
    if (!root || reduce.matches || !fine.matches) return undefined;

    const layers = [...root.querySelectorAll('[data-depth]')];
    let frame = 0;
    const onMove = (e) => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const x = e.clientX / window.innerWidth - 0.5;
        const y = e.clientY / window.innerHeight - 0.5;
        layers.forEach((el) => {
          const d = Number(el.dataset.depth) * 100;
          el.style.translate = `${(-x * d).toFixed(1)}px ${(-y * d).toFixed(1)}px`;
        });
      });
    };
    window.addEventListener('pointermove', onMove);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('pointermove', onMove);
      layers.forEach((el) => { el.style.translate = ''; });
    };
  }, [rootRef]);
}

/** One page for both login and register; `mode` decides which fields and endpoint are used. */
export default function AuthPage({ mode }) {
  const isRegister = mode === 'register';
  const { user, login, register, loginAsGuest } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const pageRef = useRef(null);

  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [guestLoading, setGuestLoading] = useState(false);

  useParallax(pageRef);

  // Already logged in (or just logged in): go back to the page that sent us here, or home.
  if (user) return <Navigate to={location.state?.from?.pathname || '/'} replace />;

  const onChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
    setErrors({ ...errors, [e.target.name]: undefined });
  };

  const validate = () => {
    const errs = {};
    if (isRegister && !form.name.trim()) errs.name = 'Name is required';
    if (!/^\S+@\S+\.\S+$/.test(form.email)) errs.email = 'Enter a valid email';
    if (isRegister && (form.password.length < 8 || !/\d/.test(form.password))) {
      errs.password = 'At least 8 characters, including a number';
    }
    if (!isRegister && !form.password) errs.password = 'Password is required';
    return errs;
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    const errs = validate();
    setErrors(errs);
    setMessage('');
    if (Object.keys(errs).length) return;

    setSubmitting(true);
    try {
      const { name, email, password } = form;
      await (isRegister ? register({ name, email, password }) : login({ email, password }));
      navigate(location.state?.from?.pathname || '/', { replace: true });
    } catch (err) {
      const { message: msg, fields } = parseError(err);
      setMessage(msg);
      setErrors(fields);
    } finally {
      setSubmitting(false);
    }
  };

  const onGuest = async () => {
    setMessage('');
    setGuestLoading(true);
    try {
      await loginAsGuest();
      navigate(location.state?.from?.pathname || '/', { replace: true });
    } catch (err) {
      setMessage(parseError(err).message);
      setGuestLoading(false);
    }
  };

  const busy = submitting || guestLoading;

  return (
    <div className="auth-page" ref={pageRef}>
      <div className="auth-backdrop" aria-hidden="true" />

      <header className="auth-nav">
        <Link to="/login" className="brand" aria-label="AppTrack home"><span className="brand-mark">A</span>AppTrack</Link>
        <Link to={isRegister ? '/login' : '/register'} className="btn btn-outline">
          {isRegister ? 'Log in' : 'Create account'}
        </Link>
      </header>

      <main className="auth-main">
        <section className="auth-intro">
          <p className="eyebrow"><span className="eyebrow-dot" />Job &amp; internship tracker</p>
          <p className="display" aria-hidden="true">
            Land <em>the</em> <span className="display-hot">offer.</span>
          </p>
          <p className="lead">
            AppTrack keeps every application, status and follow-up in one calm place, so you can spend your time preparing instead of searching your inbox.
          </p>
          <ul className="feature-list">
            {FEATURES.map((f) => <li key={f}>{f}</li>)}
          </ul>

          {/* Product card: navy panel, the paper plane flying out of its top edge, and sample rows */}
          <div className="showcase" aria-hidden="true">
            <div className="showcase-glow" />
            <img className="showcase-plane-back" src={planeBackImg} alt="" data-depth="0.01" />
            <ul className="showcase-rows">
              {PREVIEW.map((r) => (
                <li key={r.company}>
                  <span className="showcase-company">{r.company}</span>
                  <span className="showcase-role">{r.role}</span>
                  <span className={`badge badge-${r.status}`}>{r.status[0].toUpperCase() + r.status.slice(1)}</span>
                </li>
              ))}
            </ul>
            <div className="showcase-plane" data-depth="0.03">
              <img src={planeImg} alt="" />
            </div>
          </div>
        </section>

        <section className="auth-card" id="auth-form">
          <h1>{isRegister ? 'Create your account' : 'Welcome back'}</h1>
          <p className="muted">
            {isRegister ? 'Start tracking your applications in under a minute.' : 'Log in to see where your job search stands.'}
          </p>

          {message && <div className="alert alert-error" role="alert">{message}</div>}

          <form onSubmit={onSubmit} noValidate>
            {isRegister && (
              <FormField label="Name" name="name" value={form.name} onChange={onChange} error={errors.name} autoComplete="name" />
            )}
            <FormField label="Email" name="email" type="email" value={form.email} onChange={onChange} error={errors.email} autoComplete="email" />
            <FormField
              label="Password" name="password" type="password" value={form.password} onChange={onChange} error={errors.password}
              autoComplete={isRegister ? 'new-password' : 'current-password'}
            />
            <button className="btn btn-primary btn-block" disabled={busy}>
              {submitting ? 'Please wait…' : isRegister ? 'Create account' : 'Log in'}
            </button>
          </form>

          <div className="auth-divider"><span>or</span></div>
          <button type="button" className="btn btn-block btn-guest" onClick={onGuest} disabled={busy}>
            {guestLoading ? 'Setting things up…' : 'Continue without an account'}
          </button>
          <p className="guest-note">Try it now. Guest data stays until you log out.</p>

          <p className="auth-switch">
            {isRegister ? 'Already have an account? ' : 'New here? '}
            <Link to={isRegister ? '/login' : '/register'}>{isRegister ? 'Log in' : 'Create an account'}</Link>
          </p>
        </section>
      </main>
    </div>
  );
}
