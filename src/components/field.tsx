import Link from "next/link";

export const inputClass =
  "w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-base outline-none transition placeholder:text-slate-400 hover:border-slate-400 focus:border-primary focus:ring-2 focus:ring-primary/30 aria-invalid:border-red-400 aria-invalid:focus:ring-red-200";

export function Field({
  label,
  name,
  type = "text",
  errors,
  autoComplete,
  defaultValue,
  required = true,
  placeholder,
}: {
  label: string;
  name: string;
  type?: string;
  errors?: string[];
  autoComplete?: string;
  defaultValue?: string;
  required?: boolean;
  placeholder?: string;
}) {
  return (
    <div>
      <label htmlFor={name} className="mb-1 block text-sm font-medium text-slate-700">
        {label}
      </label>
      <input
        id={name}
        name={name}
        type={type}
        autoComplete={autoComplete}
        defaultValue={defaultValue}
        required={required}
        placeholder={placeholder}
        aria-invalid={errors ? true : undefined}
        className={inputClass}
      />
      <FieldErrors errors={errors} />
    </div>
  );
}

export function FieldErrors({ errors }: { errors?: string[] }) {
  return (
    <>
      {errors?.map((message) => (
        <p key={message} role="alert" className="mt-1 text-sm text-red-600">
          {message}
        </p>
      ))}
    </>
  );
}

export function AuthCard({ title, subtitle, children }: { title: string; subtitle?: string; children: React.ReactNode }) {
  return (
    <main id="main" className="flex flex-1 flex-col items-center justify-center bg-linear-to-b from-blue-50 to-slate-50 px-4 py-10">
      <Link href="/" className="mb-5 flex items-center gap-2 font-bold text-primary">
        <span aria-hidden="true" className="grid size-9 place-items-center rounded-lg bg-primary text-white">
          LT
        </span>
        Luyện thi THPT
      </Link>
      <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-md ring-1 ring-slate-200 sm:p-8">
        <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-slate-600">{subtitle}</p>}
        <div className="mt-6">{children}</div>
      </div>
    </main>
  );
}
