/** Labelled input with an inline error message. Pass `as="select"` or `as="textarea"` for other controls. */
export default function FormField({ label, name, error, as: Tag = 'input', children, ...props }) {
  return (
    <label className={`field ${error ? 'field-error' : ''}`}>
      <span>{label}</span>
      <Tag name={name} id={name} aria-invalid={Boolean(error)} {...props}>{children}</Tag>
      {error && <small>{error}</small>}
    </label>
  );
}
