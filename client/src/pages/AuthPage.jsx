import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { parseError } from '../api/client';
import FormField from '../components/FormField';
import planeImg from '../assets/hero/plane-cutout.webp';
import planeBackImg from '../assets/hero/plane-depth-cutout.webp';

/** Random positions for the drifting paper specks. Built once per mount, so re-renders don't move them. */
function makeSpecks(count) {
  return Array.from({ length: count }, () => {
    const r = Math.random();
    return {
      left: `${Math.random() * 100}%`,
      top: `${Math.random() * 100}%`,
      size: `${1.5 + r * 4}px`,
      opacity: 0.15 + r * 0.45,
      blur: r > 0.75 ? '1.5px' : '0px',
      delay: `${-Math.random() * 18}s`,
    };
  });
}

/**
 * Mouse parallax: every child of `rootRef` with a `data-depth` attribute is shifted
 * against the pointer, by more the larger its depth. Uses the CSS `translate` property
 * so it doesn't fight the `transform` used by the entrance animations.
 * Skipped for touch screens and when the user prefers reduced motion.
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
  const { user, login, register } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const heroRef = useRef(null);
  const [specks] = useState(() => makeSpecks(44));

  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useParallax(heroRef);

  if (user) return <Navigate to="/" replace />;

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

  // The round badge jumps to the form and focuses its first field (on mobile the form is below the hero).
  const focusForm = (e) => {
    e.preventDefault();
    const first = document.getElementById(isRegister ? 'name' : 'email');
    first?.focus({ preventScroll: true });
    first?.closest('.auth-card')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  return (
    <div className="auth-page" ref={heroRef}>
      {/* z0: background light, grain and specks */}
      <div className="hero-bg" aria-hidden="true">
        <div className="hero-beam" />
        <div className="hero-glow" />
        <div className="hero-grain" />
        <div className="hero-specks">
          {specks.map((s, i) => (
            <i key={i} style={{ left: s.left, top: s.top, width: s.size, height: s.size, opacity: s.opacity, filter: `blur(${s.blur})`, animationDelay: s.delay }} />
          ))}
        </div>
      </div>

      {/* z4: nav */}
      <header className="hero-nav">
        <Link to="/login" className="hero-logo" aria-label="AppTrack home">AppTrack</Link>
        <Link to={isRegister ? '/login' : '/register'} className="hero-pill">
          {isRegister ? 'Log in' : 'Create account'} <span aria-hidden="true">→</span>
        </Link>
      </header>

      <div className="hero-stage">
        {/* z1: the headline. Decorative, so screen readers get the card's h1 instead. */}
        <div className="hero-headline-wrap" data-depth="0.015">
          <p className="hero-headline" aria-hidden="true">
            <span className="hl-word">Land</span>
            <span className="hl-connector">the</span>
            <span className="hl-word hl-hot">Offer</span>
          </p>
        </div>

        {/* z2: back plane (blurred, small) and hero plane with contact shadow */}
        <div className="hero-plane-back" data-depth="0.012" aria-hidden="true">
          <img src={planeBackImg} alt="" />
        </div>
        <div className="hero-subject" data-depth="0.045" aria-hidden="true">
          <div className="hero-shadow" />
          <img className="hero-plane" src={planeImg} alt="" />
        </div>

        {/* z3: depth sandwich. An identical copy of the headline where only "the" is visible,
            so the small italic word sits in front of the plane while LAND / OFFER stay behind it. */}
        <div className="hero-headline-wrap hero-headline-front" data-depth="0.015" aria-hidden="true">
          <p className="hero-headline">
            <span className="hl-word">Land</span>
            <span className="hl-connector">the</span>
            <span className="hl-word hl-hot">Offer</span>
          </p>
        </div>

        {/* z3: micro-labels and badge */}
        <p className="hero-tag hero-tag-tl">Applied · Interview · Offer</p>
        <p className="hero-tag hero-tag-bl">Never miss a<br />follow-up</p>
        <a href="#auth-form" className="hero-badge" onClick={focusForm} data-depth="0.03" aria-label="Start tracking">
          <span>Start<br />tracking</span>
        </a>
      </div>

      {/* Form card: right side on desktop, below the hero on mobile */}
      <section className="auth-card" id="auth-form">
        <div className="brand brand-lg"><span className="brand-mark">A</span>AppTrack</div>
        <h1>{isRegister ? 'Create your account' : 'Welcome back'}</h1>
        <p className="muted">Keep every job and internship application in one place.</p>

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
          <button className="btn btn-primary btn-block" disabled={submitting}>
            {submitting ? 'Please wait…' : isRegister ? 'Create account' : 'Log in'}
          </button>
        </form>

        <p className="auth-switch">
          {isRegister ? 'Already have an account? ' : 'New here? '}
          <Link to={isRegister ? '/login' : '/register'}>{isRegister ? 'Log in' : 'Create an account'}</Link>
        </p>
      </section>
    </div>
  );
}
