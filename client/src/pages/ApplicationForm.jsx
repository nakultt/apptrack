import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { createApplication, getApplication, updateApplication } from '../api/applications';
import { parseError } from '../api/client';
import FormField from '../components/FormField';
import Spinner from '../components/Spinner';
import { STATUSES, STATUS_LABELS, toDateInput } from '../utils/format';

const EMPTY = {
  company: '', role: '', status: 'wishlist', location: '', jobUrl: '',
  salary: '', appliedOn: '', followUpOn: '', notes: '',
};

/** Client-side checks for instant feedback. The API validates again; its errors are shown too. */
function validate(form) {
  const errs = {};
  if (!form.company.trim()) errs.company = 'Company is required';
  if (!form.role.trim()) errs.role = 'Role is required';
  if (form.jobUrl && !/^https?:\/\/\S+\.\S+/.test(form.jobUrl)) errs.jobUrl = 'Enter a full URL starting with http:// or https://';
  if (form.salary !== '' && (Number.isNaN(Number(form.salary)) || Number(form.salary) < 0)) errs.salary = 'Enter a positive number';
  return errs;
}

// Empty optional fields become null so the API can clear them on edit.
const toPayload = (form) => ({
  ...form,
  company: form.company.trim(),
  role: form.role.trim(),
  salary: form.salary === '' ? null : Number(form.salary),
  appliedOn: form.appliedOn || null,
  followUpOn: form.followUpOn || null,
});

export default function ApplicationForm() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();

  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(isEdit);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isEdit) return;
    getApplication(id)
      .then((a) => setForm({
        ...EMPTY,
        ...Object.fromEntries(Object.keys(EMPTY).map((k) => [k, a[k] ?? ''])),
        appliedOn: toDateInput(a.appliedOn),
        followUpOn: toDateInput(a.followUpOn),
      }))
      .catch((err) => setMessage(parseError(err).message))
      .finally(() => setLoading(false));
  }, [id, isEdit]);

  const onChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
    setErrors({ ...errors, [e.target.name]: undefined });
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    const errs = validate(form);
    setErrors(errs);
    setMessage('');
    if (Object.keys(errs).length) return;

    setSaving(true);
    try {
      const payload = toPayload(form);
      await (isEdit ? updateApplication(id, payload) : createApplication(payload));
      navigate('/applications');
    } catch (err) {
      const { message: msg, fields } = parseError(err);
      setMessage(msg);
      setErrors(fields);
      setSaving(false);
    }
  };

  if (loading) return <Spinner />;

  const field = (name) => ({ name, value: form[name], onChange, error: errors[name] });

  return (
    <>
      <div className="page-head">
        <h1>{isEdit ? 'Edit application' : 'New application'}</h1>
      </div>

      <form className="card form" onSubmit={onSubmit} noValidate>
        {message && <div className="alert alert-error">{message}</div>}

        <div className="form-grid">
          <FormField label="Company *" {...field('company')} placeholder="e.g. Frigga Cloud Labs" />
          <FormField label="Role *" {...field('role')} placeholder="e.g. Software Developer Intern" />
          <FormField label="Status" as="select" {...field('status')}>
            {STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABELS[s]}</option>)}
          </FormField>
          <FormField label="Location" {...field('location')} placeholder="e.g. Remote / Bengaluru" />
          <FormField label="Job posting URL" type="url" {...field('jobUrl')} placeholder="https://…" />
          <FormField label="Stipend / salary (per month)" type="number" min="0" {...field('salary')} />
          <FormField label="Applied on" type="date" {...field('appliedOn')} />
          <FormField label="Follow up on" type="date" {...field('followUpOn')} />
        </div>
        <FormField label="Notes" as="textarea" rows={5} {...field('notes')} placeholder="Contacts, interview rounds, prep notes…" maxLength={2000} />

        <div className="form-actions">
          <Link to="/applications" className="btn">Cancel</Link>
          <button className="btn btn-primary" disabled={saving}>{saving ? 'Saving…' : isEdit ? 'Save changes' : 'Add application'}</button>
        </div>
      </form>
    </>
  );
}
